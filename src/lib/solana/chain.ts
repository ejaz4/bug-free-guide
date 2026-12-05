/**
 * On-chain operations against Solana devnet (ENV.rpcUrl), built on @solana/kit.
 *
 * Set EXPO_PUBLIC_MOCK_CHAIN=1 to swap in an in-memory mock for offline demos.
 *
 * Transactions are sent with sendTransaction and confirmed by polling
 * getSignatureStatuses (no websocket subscriptions, which keeps React Native happy).
 */
import {
  AccountRole,
  address,
  appendTransactionMessageInstructions,
  createSolanaRpc,
  createTransactionMessage,
  getBase58Decoder,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  lamports,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type Address,
  type Instruction,
  type Signature as KitSignature,
} from "@solana/kit";
import { getAddMemoInstruction } from "@solana-program/memo";
import { getTransferSolInstruction } from "@solana-program/system";
import {
  TOKEN_PROGRAM_ADDRESS,
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  getTransferCheckedInstruction,
} from "@solana-program/token";
import { ENV, USDC_MINT } from "@/config";
import { assetOf } from "./assets";
import { toBaseUnits } from "./url";
import { getSigner, MAIN_WALLET_ID } from "./wallet";
import type { Balances, Base58Address, ParsedPaymentUrl, ReferenceLookup, Signature } from "./types";

/** True when the in-memory mock is active (EXPO_PUBLIC_MOCK_CHAIN=1). */
export const MOCK_CHAIN = process.env.EXPO_PUBLIC_MOCK_CHAIN === "1";

/** Which wallet pays. `walletId` loads its signer; `from` is its address. */
export type PayOptions = { walletId?: string; from?: Base58Address };

const rpc = createSolanaRpc(ENV.rpcUrl);
const LAMPORTS_PER_SOL = 1_000_000_000;
/** Enough SOL for a fee plus, if needed, rent for the recipient's USDC account. */
const MIN_SOL_FOR_USDC_TRANSFER = 0.0025;
const MIN_SOL_FOR_FEE = 0.00001;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Real implementation
// ---------------------------------------------------------------------------

async function realGetBalances(owner: Base58Address): Promise<Balances> {
  const [sol, tokens] = await Promise.all([
    rpc.getBalance(address(owner), { commitment: "confirmed" }).send(),
    rpc
      .getTokenAccountsByOwner(address(owner), { mint: address(USDC_MINT) }, { encoding: "jsonParsed", commitment: "confirmed" })
      .send()
      .catch((e: any) => {
        // A missing mint (e.g. a reset devnet) shouldn't hide the SOL balance.
        console.warn("[balances] USDC lookup failed:", e?.message ?? e);
        return { value: [] as { account: { data: unknown } }[] };
      }),
  ]);
  let usdc = 0;
  for (const { account } of tokens.value) {
    const info = (account.data as any)?.parsed?.info;
    usdc += Number(info?.tokenAmount?.uiAmountString ?? 0);
  }
  return { sol: Number(sol.value) / LAMPORTS_PER_SOL, usdc };
}

/** Add the Solana Pay reference as a read-only, non-signer account on the transfer. */
function withReference<T extends Instruction>(ix: T, reference?: string): T {
  if (!reference) return ix;
  return { ...ix, accounts: [...(ix.accounts ?? []), { address: address(reference), role: AccountRole.READONLY }] };
}

async function confirm(signature: KitSignature, lastValidBlockHeight: bigint) {
  const started = Date.now();
  while (Date.now() - started < 60_000) {
    const { value } = await rpc.getSignatureStatuses([signature]).send();
    const status = value[0];
    if (status?.err) throw new Error("The network rejected this payment.");
    if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") return;
    const height = await rpc.getBlockHeight({ commitment: "confirmed" }).send();
    if (height > lastValidBlockHeight) throw new Error("The payment expired before it confirmed. Try again.");
    await sleep(800);
  }
  throw new Error("Still waiting for the network. Check your activity in a moment.");
}

function friendlySendError(e: any): Error {
  const text = JSON.stringify(e?.context ?? {}) + " " + String(e?.message ?? e);
  if (/insufficient funds|0x1\b|custom program error: 0x1/i.test(text)) return new Error("Not enough money on this card.");
  if (/no record of a prior credit|AccountNotFound|InvalidAccountForFee/i.test(text)) return new Error("This card has no SOL for fees. Get devnet SOL from the card's details.");
  if (/blockhash not found/i.test(text)) return new Error("The network was busy. Try again.");
  return new Error(e?.message ? `Payment failed: ${e.message}` : "Payment failed.");
}

const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

/** Decimals and owning token program (classic or Token-2022) of any SPL mint. */
async function mintInfo(mint: Address): Promise<{ decimals: number; program: Address }> {
  const { value } = await rpc.getAccountInfo(mint, { encoding: "jsonParsed", commitment: "confirmed" }).send();
  const decimals = (value?.data as any)?.parsed?.info?.decimals;
  if (!value || typeof decimals !== "number") throw new Error("That token doesn't exist on devnet.");
  const owner = String(value.owner);
  if (owner !== TOKEN_PROGRAM_ADDRESS && owner !== TOKEN_2022_PROGRAM) throw new Error("That isn't an SPL token.");
  return { decimals, program: address(owner) };
}

/** UI balance of `mint` held by `owner` (sum of its token accounts). */
async function tokenBalance(owner: Address, mint: Address): Promise<number> {
  const { value } = await rpc.getTokenAccountsByOwner(owner, { mint }, { encoding: "jsonParsed", commitment: "confirmed" }).send();
  return value.reduce((sum, { account }) => sum + Number((account.data as any)?.parsed?.info?.tokenAmount?.uiAmountString ?? 0), 0);
}

async function realPayUrl(parsed: ParsedPaymentUrl, opts: PayOptions): Promise<{ signature: Signature }> {
  const asset = assetOf(parsed);
  if (!parsed.amount) throw new Error("This request has no amount.");

  const signer = await getSigner(opts.walletId ?? MAIN_WALLET_ID);
  const recipient = address(parsed.recipient);
  const amount = Number(parsed.amount);
  const sol = Number((await rpc.getBalance(signer.address, { commitment: "confirmed" }).send()).value) / LAMPORTS_PER_SOL;

  const instructions: Instruction[] = [];
  if (parsed.memo) instructions.push(getAddMemoInstruction({ memo: parsed.memo }));

  if (asset === "SOL") {
    if (sol < amount + MIN_SOL_FOR_FEE) throw new Error("Not enough SOL on this card.");
    const transfer = getTransferSolInstruction({ source: signer, destination: recipient, amount: lamports(toBaseUnits(parsed.amount, 9)) });
    instructions.push(withReference(transfer, parsed.reference));
  } else {
    // Any SPL token (USDC or otherwise): read its decimals and program from the mint.
    const mint = address(parsed.splToken!);
    const { decimals, program } = await mintInfo(mint);
    if ((await tokenBalance(signer.address, mint)) < amount) throw new Error(asset === "USDC" ? "Not enough USDC on this card." : "Not enough of that token on this card.");
    if (sol < MIN_SOL_FOR_USDC_TRANSFER) throw new Error("This card needs a little devnet SOL for fees.");
    const [source] = await findAssociatedTokenPda({ owner: signer.address, mint, tokenProgram: program });
    const [destination] = await findAssociatedTokenPda({ owner: recipient, mint, tokenProgram: program });
    instructions.push(getCreateAssociatedTokenIdempotentInstruction({ payer: signer, ata: destination, owner: recipient, mint, tokenProgram: program }));
    const transfer = getTransferCheckedInstruction(
      { source, mint, destination, authority: signer, amount: toBaseUnits(parsed.amount, decimals), decimals },
      { programAddress: program },
    );
    instructions.push(withReference(transfer, parsed.reference));
  }

  const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: "confirmed" }).send();
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(signer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  );
  const signed = await signTransactionMessageWithSigners(message);
  const signature = getSignatureFromTransaction(signed);

  try {
    await rpc
      .sendTransaction(getBase64EncodedWireTransaction(signed), { encoding: "base64", preflightCommitment: "confirmed" })
      .send();
  } catch (e) {
    throw friendlySendError(e);
  }
  await confirm(signature, blockhash.lastValidBlockHeight);
  return { signature };
}

async function realFindByReference(reference: Base58Address): Promise<ReferenceLookup> {
  const sigs = await rpc.getSignaturesForAddress(address(reference), { limit: 1, commitment: "confirmed" }).send();
  const hit = sigs[0];
  if (!hit || hit.err) return { status: "pending" };
  let payer: string | undefined;
  try {
    const tx = await rpc
      .getTransaction(hit.signature, { maxSupportedTransactionVersion: 0, encoding: "json", commitment: "confirmed" })
      .send();
    payer = (tx?.transaction.message.accountKeys?.[0] as Address | undefined) ?? undefined;
  } catch {}
  return { status: "paid", signature: hit.signature, payer };
}

async function realRequestAirdrop(owner: Base58Address, sol = 1): Promise<{ signature: Signature }> {
  let signature: KitSignature;
  try {
    signature = await rpc.requestAirdrop(address(owner), lamports(BigInt(Math.round(sol * LAMPORTS_PER_SOL))), { commitment: "confirmed" }).send();
  } catch (e: any) {
    const m = String(e?.message);
    throw new Error(/410/.test(m) ? "Devnet airdrops now come from faucet.solana.com" : /429|rate|limit/i.test(m) ? "The devnet faucet is busy" : "Airdrop failed");
  }
  const started = Date.now();
  while (Date.now() - started < 45_000) {
    const { value } = await rpc.getSignatureStatuses([signature]).send();
    if (value[0]?.err) throw new Error("Airdrop failed");
    if (value[0]?.confirmationStatus === "confirmed" || value[0]?.confirmationStatus === "finalized") return { signature };
    await sleep(1000);
  }
  return { signature };
}

// ---------------------------------------------------------------------------
// Mock implementation (EXPO_PUBLIC_MOCK_CHAIN=1)
// ---------------------------------------------------------------------------

const mock = { balances: new Map<string, Balances>(), paid: new Map<string, { signature: Signature; payer: Base58Address }>(), firstSeen: new Map<string, number>() };
const fakeSig = () => getBase58Decoder().decode(crypto.getRandomValues(new Uint8Array(64)));
const fakeAddr = () => getBase58Decoder().decode(crypto.getRandomValues(new Uint8Array(32)));
function mockBalances(a: string): Balances {
  let b = mock.balances.get(a);
  if (!b) {
    let h = 0;
    for (const ch of a) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    b = { sol: 0.5 + (h % 40) / 10, usdc: 40 + (h % 46000) / 100 };
    mock.balances.set(a, b);
  }
  return b;
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

/** SOL and devnet-USDC balances for `owner` (floats, display only). */
export async function getBalances(owner: Base58Address): Promise<Balances> {
  if (!MOCK_CHAIN) return realGetBalances(owner);
  await sleep(300);
  return { ...mockBalances(owner) };
}

/**
 * Pay a parsed Solana Pay URL from the selected card's wallet; resolves once confirmed.
 * SOL: system transfer. USDC: idempotent create of the recipient's token account, then
 * transferChecked. The reference rides on the transfer as a read-only key; the memo
 * (order id) goes in an SPL Memo instruction before it.
 */
export async function payUrl(parsed: ParsedPaymentUrl, opts: PayOptions = {}): Promise<{ signature: Signature }> {
  if (!MOCK_CHAIN) return realPayUrl(parsed, opts);
  await sleep(1_200);
  const amount = Number(parsed.amount ?? 0);
  const b = mockBalances(opts.from ?? "default");
  if (assetOf(parsed) === "SOL") b.sol -= amount;
  else b.usdc = Math.round((b.usdc - amount) * 1e6) / 1e6;
  const signature = fakeSig();
  if (parsed.reference) mock.paid.set(parsed.reference, { signature, payer: fakeAddr() });
  return { signature };
}

/** Has a payment carrying `reference` landed? Returns the signature and payer when it has. */
export async function findByReference(reference: Base58Address): Promise<ReferenceLookup> {
  if (!MOCK_CHAIN) return realFindByReference(reference);
  const local = mock.paid.get(reference);
  if (local) return { status: "paid", ...local };
  const first = mock.firstSeen.get(reference) ?? Date.now();
  mock.firstSeen.set(reference, first);
  if (Date.now() - first < 8_000) return { status: "pending" };
  const hit = { signature: fakeSig(), payer: fakeAddr() };
  mock.paid.set(reference, hit);
  return { status: "paid", ...hit };
}

/** Request devnet SOL for fees. The public faucet is rate-limited; fall back to faucet.solana.com. */
export async function requestAirdrop(owner: Base58Address, sol = 1): Promise<{ signature: Signature }> {
  if (!MOCK_CHAIN) return realRequestAirdrop(owner, sol);
  await sleep(800);
  mockBalances(owner).sol += sol;
  return { signature: fakeSig() };
}
