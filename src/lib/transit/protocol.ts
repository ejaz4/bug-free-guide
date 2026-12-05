/**
 * NFC message contract between a transit rider's phone and a validator's phone.
 *
 * Pure TS, no RN/Kit imports, so it runs under jest/node as-is (same convention
 * as lib/solana/url.ts).
 *
 * Three message kinds travel over the same NFC Type 4 tag / NDEF Text record,
 * one direction per tap:
 *   1. CREDENTIAL  rider -> validator   (tap-in: "this wallet wants to ride")
 *   2. CHARGE      validator -> rider   (tap-out: "here's what you owe")
 *   3. RECEIPT     rider -> validator   (after payment: "I paid, here's the signature")
 *
 * SECURITY NOTE (see TRANSIT_INTEGRATION.md): none of these messages are signed.
 * A credential is just a claimed address, and a receipt is just a claimed
 * signature — the validator must independently verify both on-chain (see
 * lib/transit/chain.ts#verifyReceipt, which checks the transfer's recipient,
 * amount and memo) rather than trusting the payload. This module only
 * guarantees *shape* and basic replay/expiry hygiene, not authenticity.
 */
import type { Base58Address, Signature } from "../solana/types";

export const PROTOCOL_VERSION = 1;

/** How long a credential or charge is valid for after it's minted, in ms. */
export const MESSAGE_TTL_MS = 2 * 60 * 1000;

export class ProtocolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProtocolError";
  }
}

type Envelope<K extends string, B> = { v: number; kind: K; nonce: string; ts: number } & B;

export type CredentialMessage = Envelope<
  "credential",
  {
    /** Rider's wallet address. Claimed, not yet verified — see note above. */
    rider: Base58Address;
  }
>;

export type ChargeMessage = Envelope<
  "charge",
  {
    /** Opaque id the validator uses to correlate this charge with its local trip record. */
    chargeId: string;
    /** Fare, in integer lamports — never a float SOL amount (see TRANSIT_INTEGRATION.md). */
    lamports: number;
    /** Wallet that should receive the fare. */
    operator: Base58Address;
    entryStation: string;
    exitStation: string;
  }
>;

export type ReceiptMessage = Envelope<
  "receipt",
  {
    chargeId: string;
    signature: Signature;
  }
>;

export type TransitMessage = CredentialMessage | ChargeMessage | ReceiptMessage;

function randomNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function baseFields() {
  return { v: PROTOCOL_VERSION, nonce: randomNonce(), ts: Date.now() };
}

export function buildCredential(rider: Base58Address): CredentialMessage {
  return { ...baseFields(), kind: "credential", rider };
}

export function buildCharge(fields: Omit<ChargeMessage, "v" | "kind" | "nonce" | "ts">): ChargeMessage {
  return { ...baseFields(), kind: "charge", ...fields };
}

export function buildReceipt(fields: Omit<ReceiptMessage, "v" | "kind" | "nonce" | "ts">): ReceiptMessage {
  return { ...baseFields(), kind: "receipt", ...fields };
}

export function encodeMessage(msg: TransitMessage): string {
  return JSON.stringify(msg);
}

/**
 * Parse and validate an NFC payload. Throws ProtocolError on malformed JSON,
 * an unknown/missing kind, a version mismatch, or an expired message
 * (replay/staleness guard — see MESSAGE_TTL_MS).
 */
export function decodeMessage(raw: string, now = Date.now()): TransitMessage {
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    throw new ProtocolError("Not valid JSON");
  }
  if (typeof obj !== "object" || obj === null) throw new ProtocolError("Not an object");
  const m = obj as Record<string, unknown>;

  if (m.v !== PROTOCOL_VERSION) throw new ProtocolError(`Unsupported protocol version: ${m.v}`);
  if (typeof m.nonce !== "string" || !m.nonce) throw new ProtocolError("Missing nonce");
  if (typeof m.ts !== "number" || !Number.isFinite(m.ts)) throw new ProtocolError("Missing timestamp");
  if (now - m.ts > MESSAGE_TTL_MS) throw new ProtocolError("Message expired");
  if (m.ts - now > 5_000) throw new ProtocolError("Message timestamp is in the future");

  switch (m.kind) {
    case "credential": {
      if (typeof m.rider !== "string" || !m.rider) throw new ProtocolError("Missing rider address");
      return m as CredentialMessage;
    }
    case "charge": {
      if (typeof m.chargeId !== "string" || !m.chargeId) throw new ProtocolError("Missing chargeId");
      if (typeof m.lamports !== "number" || !Number.isInteger(m.lamports) || m.lamports < 0) {
        throw new ProtocolError("lamports must be a non-negative integer");
      }
      if (typeof m.operator !== "string" || !m.operator) throw new ProtocolError("Missing operator");
      if (typeof m.entryStation !== "string" || !m.entryStation) throw new ProtocolError("Missing entryStation");
      if (typeof m.exitStation !== "string" || !m.exitStation) throw new ProtocolError("Missing exitStation");
      return m as ChargeMessage;
    }
    case "receipt": {
      if (typeof m.chargeId !== "string" || !m.chargeId) throw new ProtocolError("Missing chargeId");
      if (typeof m.signature !== "string" || !m.signature) throw new ProtocolError("Missing signature");
      return m as ReceiptMessage;
    }
    default:
      throw new ProtocolError(`Unknown message kind: ${String(m.kind)}`);
  }
}

/**
 * Nonces this device has already acted on, so a replayed tap (same tag read
 * twice, or an attacker re-broadcasting a captured message) is rejected.
 * In-memory only — reset on app restart. Not a substitute for on-chain
 * verification, just a speed bump against double-processing.
 */
export function createNonceLedger(maxSize = 500) {
  const seen = new Set<string>();
  return {
    /** Returns true the first time `nonce` is seen, false on every repeat. */
    admit(nonce: string): boolean {
      if (seen.has(nonce)) return false;
      seen.add(nonce);
      if (seen.size > maxSize) {
        const oldest = seen.values().next().value;
        if (oldest !== undefined) seen.delete(oldest);
      }
      return true;
    },
  };
}
