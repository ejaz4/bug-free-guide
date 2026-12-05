// Wire format carried as a single NDEF Text record.
//
//   receiver (HCE tag)  ──read──▶  payer (reader)     PaymentRequest
//   receiver (HCE tag)  ◀─write──  payer (reader)     PaymentResponse
//
// No chain, no signing — just the request/response round trip.

export const PROTOCOL_VERSION = 1;

export type PaymentRequest = {
  v: typeof PROTOCOL_VERSION;
  kind: "swipe.req";
  id: string;
  amount: string;
  currency: string;
  payee: string;
  memo?: string;
  ts: number;
};

export type PaymentStatus = "approved" | "declined";

export type PaymentResponse = {
  v: typeof PROTOCOL_VERSION;
  kind: "swipe.res";
  id: string; // echoes PaymentRequest.id
  status: PaymentStatus;
  ts: number;
};

export type SwipeMessage = PaymentRequest | PaymentResponse;

export function newId(): string {
  let id = "";
  for (let i = 0; i < 16; i++) id += Math.floor(Math.random() * 16).toString(16);
  return id;
}

export function createRequest(
  input: Pick<PaymentRequest, "amount" | "currency" | "payee" | "memo">,
): PaymentRequest {
  return {
    v: PROTOCOL_VERSION,
    kind: "swipe.req",
    id: newId(),
    amount: input.amount,
    currency: input.currency.toUpperCase(),
    payee: input.payee,
    ...(input.memo ? { memo: input.memo } : {}),
    ts: Date.now(),
  };
}

export function createResponse(id: string, status: PaymentStatus): PaymentResponse {
  return { v: PROTOCOL_VERSION, kind: "swipe.res", id, status, ts: Date.now() };
}

export function encode(msg: SwipeMessage): string {
  return JSON.stringify(msg);
}

/** Returns null for anything that isn't a well-formed Solana Swipe message. */
export function decode(text: string | null | undefined): SwipeMessage | null {
  if (!text) return null;
  let m: any;
  try {
    m = JSON.parse(text);
  } catch {
    return null;
  }
  if (!m || m.v !== PROTOCOL_VERSION || typeof m.id !== "string") return null;

  if (m.kind === "swipe.req") {
    const amount = Number(m.amount);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    if (typeof m.currency !== "string" || typeof m.payee !== "string") return null;
    return m as PaymentRequest;
  }
  if (m.kind === "swipe.res") {
    if (m.status !== "approved" && m.status !== "declined") return null;
    return m as PaymentResponse;
  }
  return null;
}
