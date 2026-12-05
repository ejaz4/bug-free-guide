/**
 * On-chain settlement for the transit demo: a real devnet SOL transfer
 * (integer lamports throughout) with the charge id in a memo, plus
 * confirmation polling and receipt verification.
 *
 * Unlike lib/solana/chain.ts (which is intentionally mocked — see its own
 * header), this talks to devnet for real. It needs devnet SOL in the rider's
 * wallet (Settings -> Airdrop) to actually send.
 */
import {
  address,
  createSolanaRpc,
  createTransactionMessage,
  appendTransactionMessageInstructions,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  getSignatureFromTransaction,
  getBase64EncodedWireTransaction,
  lamports as toLamports,
  type KeyPairSigner,
} from "@solana/kit";
import { getTransferSolInstruction } from "@solana-program/system";
import { getAddMemoInstruction } from "@solana-program/memo";
import { ENV, CLUSTER } from "@/config";
import type { Base58Address, Signature } from "../solana/types";

if (CLUSTER !== "devnet") {
  // Defence in depth for the "devnet only" rule: refuse to even build the
  // module's RPC client against anything else.
  throw new Error("lib/transit/chain.ts is devnet-only; CLUSTER must be \"devnet\"");
}

const rpc = createSolanaRpc(ENV.rpcUrl);

export type PayChargeResult = { signature: Signature };

/**
 * Transfer `lamports` of SOL from `signer` to `operator`, with `memo`
 * (the charge id) attached so the transfer can be tied back to a specific
 * charge on-chain (see protocol.ts's ChargeMessage.reference).
 *
 * Throws a readable Error on insufficient funds, an invalid address, or an
 * RPC/send failure — callers (the rider screen) surface e.message as-is.
 */
export async function payCharge(
  signer: KeyPairSigner,
  operator: Base58Address,
  lamports: number,
  memo: string,
): Promise<PayChargeResult> {
  if (!Number.isInteger(lamports) || lamports <= 0) {
    throw new Error(`Invalid fare: ${lamports} lamports`);
  }

  const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();

  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (tx) => setTransactionMessageFeePayerSigner(signer, tx),
    (tx) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, tx),
    (tx) =>
      appendTransactionMessageInstructions(
        [
          getAddMemoInstruction({ memo }),
          getTransferSolInstruction({
            source: signer,
            destination: address(operator),
            amount: toLamports(BigInt(lamports)),
          }),
        ],
        tx,
      ),
  );

  const signedTransaction = await signTransactionMessageWithSigners(message);
  const signature = getSignatureFromTransaction(signedTransaction);
  const wireTransaction = getBase64EncodedWireTransaction(signedTransaction);

  await rpc.sendTransaction(wireTransaction, { encoding: "base64", preflightCommitment: "confirmed" }).send();

  return { signature };
}

export type ConfirmationStatus = "pending" | "confirmed" | "finalized" | "failed" | "not_found";

/** One poll of a signature's status. Never throws on a transient RPC hiccup; returns "pending" instead. */
export async function pollSignatureStatus(signature: Signature): Promise<ConfirmationStatus> {
  try {
    const { value } = await rpc.getSignatureStatuses([signature as never]).send();
    const status = value[0];
    if (!status) return "not_found";
    if (status.err) return "failed";
    if (status.confirmationStatus === "finalized") return "finalized";
    if (status.confirmationStatus === "confirmed") return "confirmed";
    return "pending";
  } catch {
    return "pending";
  }
}

/**
 * Poll until `signature` reaches confirmed or finalized (or fails / times
 * out). This is what the validator screen calls after reading a receipt —
 * it is the "wait for the transaction signature to reach confirmed or
 * finalized status" step from the integration spec.
 */
export async function waitForConfirmation(
  signature: Signature,
  { timeoutMs = 30_000, intervalMs = 1_500 }: { timeoutMs?: number; intervalMs?: number } = {},
): Promise<ConfirmationStatus> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const status = await pollSignatureStatus(signature);
    if (status === "confirmed" || status === "finalized" || status === "failed") return status;
    if (Date.now() >= deadline) return "pending";
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

export type VerifiedReceipt = {
  signature: Signature;
  payer: Base58Address;
  recipient: Base58Address;
  lamports: number;
  memo: string | null;
};

/**
 * Decode the confirmed transaction for `signature` and check it is in fact
 * the transfer this charge expects: right program, right recipient, right
 * amount, and (if present) the memo matches `expectedMemo`.
 *
 * This is the check lib/solana/chain.ts#findByReference explicitly does NOT
 * do yet (see its JSDoc) — the transit validator must not treat "a signature
 * exists" as "this charge was paid". Throws a readable Error describing
 * exactly what didn't match, so the validator can show it and refuse entry.
 */
export async function verifyReceipt(
  signature: Signature,
  expected: { operator: Base58Address; lamports: number; memo: string },
): Promise<VerifiedReceipt> {
  const tx = await rpc
    .getTransaction(signature as never, { maxSupportedTransactionVersion: 0, encoding: "jsonParsed" })
    .send();
  if (!tx) throw new Error("Transaction not found (not yet confirmed?)");
  if (tx.meta?.err) throw new Error(`Transaction failed on-chain: ${JSON.stringify(tx.meta.err)}`);

  const instructions =
    (tx.transaction.message as unknown as { instructions?: readonly unknown[] }).instructions ?? [];
  const parsedTransfer = instructions
    .map((ix) => ix as { program?: string; parsed?: { type?: string; info?: Record<string, unknown> } })
    .find((ix) => ix.program === "system" && ix.parsed?.type === "transfer");
  if (!parsedTransfer?.parsed?.info) throw new Error("No SOL transfer instruction in this transaction");

  const info = parsedTransfer.parsed.info as { source: string; destination: string; lamports: number };
  if (info.destination !== expected.operator) {
    throw new Error(`Paid to the wrong address: ${info.destination}`);
  }
  if (info.lamports !== expected.lamports) {
    throw new Error(`Wrong amount: got ${info.lamports} lamports, expected ${expected.lamports}`);
  }

  const memoIx = instructions
    .map((ix) => ix as { program?: string; parsed?: unknown })
    .find((ix) => ix.program === "spl-memo");
  const memo = typeof memoIx?.parsed === "string" ? memoIx.parsed : null;
  if (memo !== expected.memo) {
    throw new Error(`Memo doesn't match this charge (got ${JSON.stringify(memo)})`);
  }

  return {
    signature,
    payer: info.source,
    recipient: info.destination,
    lamports: info.lamports,
    memo,
  };
}
