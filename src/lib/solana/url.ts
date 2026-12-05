/**
 * Solana Pay transfer-request URLs, hand-written (no @solana/pay).
 * Spec: https://docs.solanapay.com/spec#specification-transfer-request
 *
 * Pure TS, no RN or Kit imports, so it runs under jest/node as-is.
 */
import type { ParsedPaymentUrl, PaymentUrlParams } from "./types";

export class PaymentUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentUrlError";
  }
}

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const AMOUNT_RE = /^\d+(\.\d+)?$/;

/** True if `s` is base58 and decodes to exactly 32 bytes. */
export function isBase58Pubkey(s: string): boolean {
  if (typeof s !== "string" || s.length < 32 || s.length > 44) return false;
  let n = 0n;
  for (const ch of s) {
    const v = BASE58_ALPHABET.indexOf(ch);
    if (v === -1) return false;
    n = n * 58n + BigInt(v);
  }
  let bytes = 0;
  while (n > 0n) {
    n >>= 8n;
    bytes++;
  }
  let leadingZeros = 0;
  while (leadingZeros < s.length && s[leadingZeros] === "1") leadingZeros++;
  return bytes + leadingZeros === 32;
}

/** Validates a Solana Pay amount string ("1", "0.25"; not ".5", "1e3", "-1"). */
export function isValidAmount(amount: string): boolean {
  return AMOUNT_RE.test(amount) && Number(amount) > 0;
}

/** "1.5" with 6 decimals -> 1500000n. Throws if there are more decimals than the token has. */
export function toBaseUnits(amount: string, decimals: number): bigint {
  if (!AMOUNT_RE.test(amount)) throw new PaymentUrlError(`Invalid amount "${amount}"`);
  const [whole, frac = ""] = amount.split(".");
  if (frac.length > decimals) {
    throw new PaymentUrlError(`Amount "${amount}" has more than ${decimals} decimals`);
  }
  return BigInt(whole + frac.padEnd(decimals, "0"));
}

function assertPubkey(value: string, field: string) {
  if (!isBase58Pubkey(value)) throw new PaymentUrlError(`Invalid ${field}: "${value}"`);
}

function assertAmount(value: string) {
  if (!isValidAmount(value)) throw new PaymentUrlError(`Invalid amount: "${value}"`);
}

/**
 * Build a Solana Pay transfer-request URL.
 * Every value is percent-encoded with encodeURIComponent. Empty/undefined fields are omitted.
 * Field order matches the shared contract.
 */
export function buildPaymentUrl(params: PaymentUrlParams): string {
  const { recipient, amount, splToken, reference, label, message, memo } = params;
  assertPubkey(recipient, "recipient");
  if (amount !== undefined && amount !== "") assertAmount(amount);
  if (splToken) assertPubkey(splToken, "spl-token");
  if (reference) assertPubkey(reference, "reference");

  const query: string[] = [];
  const add = (key: string, value: string | undefined) => {
    if (value !== undefined && value !== "") query.push(`${key}=${encodeURIComponent(value)}`);
  };
  add("amount", amount);
  add("spl-token", splToken);
  add("reference", reference);
  add("label", label);
  add("message", message);
  add("memo", memo);

  return `solana:${recipient}${query.length ? `?${query.join("&")}` : ""}`;
}

/**
 * Parse and validate a Solana Pay transfer-request URL.
 * Accepts `+` or `%20` for spaces. Takes the first `reference` if several are present.
 * Throws PaymentUrlError on anything malformed, and on transaction requests (solana:https://…).
 */
export function parsePaymentUrl(input: string): ParsedPaymentUrl {
  const raw = (input ?? "").trim();
  if (!/^solana:/i.test(raw)) throw new PaymentUrlError("Not a solana: URL");

  const rest = raw.slice("solana:".length);
  const q = rest.indexOf("?");
  const path = q === -1 ? rest : rest.slice(0, q);
  const queryString = q === -1 ? "" : rest.slice(q + 1).split("#")[0];

  let recipient: string;
  try {
    recipient = decodeURIComponent(path);
  } catch {
    throw new PaymentUrlError("Malformed recipient");
  }
  if (/^https?:/i.test(recipient)) {
    throw new PaymentUrlError("Transaction requests (solana:https://…) aren't supported");
  }
  assertPubkey(recipient, "recipient");

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(queryString);
  } catch {
    throw new PaymentUrlError("Malformed query string");
  }
  const get = (key: string) => {
    const v = params.get(key);
    return v === null || v === "" ? undefined : v;
  };

  const amount = get("amount");
  if (amount !== undefined) assertAmount(amount);

  const splToken = get("spl-token");
  if (splToken !== undefined) assertPubkey(splToken, "spl-token");

  const references = params.getAll("reference").filter(Boolean);
  references.forEach((r) => assertPubkey(r, "reference"));

  const result: ParsedPaymentUrl = { recipient };
  if (amount !== undefined) result.amount = amount;
  if (splToken !== undefined) result.splToken = splToken;
  if (references[0]) result.reference = references[0];
  const label = get("label");
  const message = get("message");
  const memo = get("memo");
  if (label !== undefined) result.label = label;
  if (message !== undefined) result.message = message;
  if (memo !== undefined) result.memo = memo;
  return result;
}
