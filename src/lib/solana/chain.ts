/**
 * On-chain operations. Everything here is MOCKED so the UI works end to end.
 * TODO(teammate): replace each body with the real Kit implementation in its JSDoc,
 * keeping the signatures; then set MOCK_CHAIN = false.
 *
 * Useful packages (npm i): @solana-program/token, @solana-program/memo,
 * @solana-program/system. RPC: createSolanaRpc(ENV.rpcUrl).
 */
import { getBase58Decoder } from "@solana/kit";
import { assetOf } from "./assets";
import type {
  Balances,
  Base58Address,
  ParsedPaymentUrl,
  ReferenceLookup,
  Signature,
} from "./types";

/** UI shows a "mock chain" badge while this is true. */
export const MOCK_CHAIN = true;

// ---------------------------------------------------------------------------
// Mock state (in memory, per device)
// ---------------------------------------------------------------------------
const mock = {
  /** per-address mock balances, seeded on first sight */
  balances: new Map<string, Balances>(),
  /** references this device has paid, so findByReference sees them instantly */
  paid: new Map<string, { signature: Signature; payer: Base58Address }>(),
  /** first time each reference was polled, for the auto-pay simulation */
  firstSeen: new Map<string, number>(),
};

function mockBalances(address: string): Balances {
  let b = mock.balances.get(address);
  if (!b) {
    let h = 0;
    for (const ch of address) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    // deterministic per address, so every reload shows the same demo balances
    b = { sol: 0.5 + (h % 40) / 10, usdc: 40 + (h % 46000) / 100 };
    mock.balances.set(address, b);
  }
  return b;
}

/** In mock mode, an unpaid reference flips to "paid" this long after it's first polled. */
export const MOCK_AUTO_PAY_MS = 8_000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function fakeSignature(): Signature {
  return getBase58Decoder().decode(crypto.getRandomValues(new Uint8Array(64)));
}

function fakeAddress(): Base58Address {
  return getBase58Decoder().decode(crypto.getRandomValues(new Uint8Array(32)));
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

/**
 * SOL and devnet-USDC balances for `address`.
 *
 * Real implementation:
 *  - sol:  rpc.getBalance(address).send() -> lamports / 1e9
 *  - usdc: rpc.getTokenAccountsByOwner(address, { mint: USDC_MINT }, { encoding: "jsonParsed" })
 *          and sum `account.data.parsed.info.tokenAmount.uiAmount` (0 if none).
 */
export async function getBalances(address: Base58Address): Promise<Balances> {
  await sleep(300);
  return { ...mockBalances(address) };
}

/** Which wallet pays. `from` is its address; `walletId` lets the real impl load its signer. */
export type PayOptions = { walletId?: string; from?: Base58Address };

/**
 * Pay a parsed Solana Pay URL from this device's wallet. Resolves once confirmed.
 * Asset = assetOf(parsed): "USDC" (spl-token = USDC mint) or "SOL" (no spl-token).
 *
 * Real implementation, SOL:
 *  - getTransferSolInstruction({ source: signer, destination: parsed.recipient,
 *      amount: lamports(toBaseUnits(parsed.amount, 9)) }) from @solana-program/system,
 *    append the reference as a READONLY account, plus the memo instruction; then steps 4-5 below.
 *
 * Real implementation, USDC (6 decimals):
 *  1. signer = await getSigner(opts.walletId)   // the selected card's wallet
 *  2. source ATA = findAssociatedTokenPda({ owner: signer.address, mint, tokenProgram })
 *     dest ATA   = findAssociatedTokenPda({ owner: parsed.recipient, mint, tokenProgram })
 *  3. instructions:
 *     - getCreateAssociatedTokenIdempotentInstruction for dest ATA (recipient may be new)
 *     - getAddMemoInstruction({ memo: parsed.memo }) if memo
 *     - getTransferCheckedInstruction({ source, mint, destination, authority: signer,
 *         amount: toBaseUnits(parsed.amount, 6), decimals: 6 })
 *       then append { address: parsed.reference, role: AccountRole.READONLY } to its accounts
 *  4. pipe(createTransactionMessage({ version: 0 }), setFeePayerSigner, setLifetimeUsingBlockhash,
 *     appendInstructions) -> signTransactionMessageWithSigners -> sendAndConfirmTransactionFactory
 *  5. return { signature: getSignatureFromTransaction(tx) }
 * Throw a readable Error on insufficient funds / missing ATA / RPC failure.
 */
export async function payUrl(parsed: ParsedPaymentUrl, opts: PayOptions = {}): Promise<{ signature: Signature }> {
  await sleep(1_200);
  const amount = Number(parsed.amount ?? 0);
  const asset = assetOf(parsed);
  if (!asset) throw new Error("Unsupported token");
  const b = mockBalances(opts.from ?? "default");
  if (asset === "USDC") {
    if (amount > b.usdc) throw new Error("Not enough USDC on this card");
    b.usdc = Math.round((b.usdc - amount) * 1e6) / 1e6;
  } else if (amount + 0.000005 > b.sol) {
    throw new Error("Not enough SOL on this card");
  } else {
    b.sol -= amount;
  }
  b.sol = Math.round((b.sol - 0.000005) * 1e9) / 1e9;
  // credit the recipient too, so a second local card sees it arrive
  const r = mockBalances(parsed.recipient);
  if (asset === "USDC") r.usdc = Math.round((r.usdc + amount) * 1e6) / 1e6;
  else r.sol += amount;
  const signature = fakeSignature();
  if (parsed.reference) mock.paid.set(parsed.reference, { signature, payer: fakeAddress() });
  return { signature };
}

/**
 * Has a payment carrying `reference` landed?
 *
 * Real implementation:
 *  - sigs = await rpc.getSignaturesForAddress(reference, { limit: 1 }).send()
 *  - none -> { status: "pending" }
 *  - else  -> fetch the tx (rpc.getTransaction(sig, { maxSupportedTransactionVersion: 0,
 *     encoding: "jsonParsed" })), check it's confirmed and err == null, optionally validate
 *     the USDC transfer amount/recipient, payer = accountKeys[0]
 *     -> { status: "paid", signature, payer }
 */
export async function findByReference(reference: Base58Address): Promise<ReferenceLookup> {
  const local = mock.paid.get(reference);
  if (local) return { status: "paid", ...local };

  const first = mock.firstSeen.get(reference) ?? Date.now();
  mock.firstSeen.set(reference, first);
  if (Date.now() - first < MOCK_AUTO_PAY_MS) return { status: "pending" };

  const hit = { signature: fakeSignature(), payer: fakeAddress() };
  mock.paid.set(reference, hit);
  return { status: "paid", ...hit };
}

/**
 * Request devnet SOL for gas.
 *
 * Real implementation: rpc.requestAirdrop(address, lamports(BigInt(sol * 1e9))).send(),
 * then poll getSignatureStatuses until confirmed. The public faucet is rate-limited;
 * on failure, tell the user to use https://faucet.solana.com.
 * Devnet USDC: https://faucet.circle.com (Solana Devnet).
 */
export async function requestAirdrop(
  address: Base58Address,
  sol = 1,
): Promise<{ signature: Signature }> {
  await sleep(800);
  mockBalances(address).sol += sol;
  return { signature: fakeSignature() };
}
