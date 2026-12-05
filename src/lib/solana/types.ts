/**
 * Shared types for lib/solana. The UI depends only on these + the functions
 * exported from ./index.ts, so implementations can be swapped freely.
 */

/** Base58-encoded 32-byte public key. */
export type Base58Address = string;

/** Base58-encoded transaction signature. */
export type Signature = string;

/**
 * Solana Pay transfer request fields (shared contract — do not change).
 * solana:<recipient>?amount=&spl-token=&reference=&label=&message=&memo=
 */
export type PaymentUrlParams = {
  /** Wallet that receives the funds (NOT the token account). */
  recipient: Base58Address;
  /** Decimal string in token units, e.g. "4.5". No exponent, no sign, <= token decimals. */
  amount?: string;
  /** Mint of the SPL token. Omit for native SOL. We always send devnet USDC. */
  splToken?: Base58Address;
  /** Unique pubkey added to the transfer as a read-only key so the payment can be found. */
  reference?: Base58Address;
  /** Merchant / requester name shown to the payer. */
  label?: string;
  /** Description shown to the payer. */
  message?: string;
  /** Order id; must end up in an SPL Memo instruction in the transaction. */
  memo?: string;
};

export type ParsedPaymentUrl = PaymentUrlParams;

export type Balances = {
  /** SOL, as a float. Display only. */
  sol: number;
  /** USDC, as a float. Display only. */
  usdc: number;
};

export type PaymentStatus = "pending" | "paid";

export type ReferenceLookup = {
  status: PaymentStatus;
  signature?: Signature;
  /** Wallet that paid (fee payer / transfer authority). */
  payer?: Base58Address;
};
