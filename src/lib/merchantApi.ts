// Client for the merchant backend (shared contract — do not change):
//   GET  /api/terminal/:id/next -> {id, url, amount, label, message, memo, reference} | 204
//   POST /api/confirm {reference} -> {status: "pending"|"paid"|"expired", signature?, payer?}
import { parsePaymentUrl, type ParsedPaymentUrl } from "@/lib/solana";

export type TerminalOrder = {
  id: string;
  url: string;
  amount: string;
  label?: string;
  message?: string;
  memo?: string;
  reference: string;
  parsed: ParsedPaymentUrl;
};

export type ConfirmStatus = "pending" | "paid" | "expired";
export type ConfirmResult = { status: ConfirmStatus; signature?: string; payer?: string };

/** Network failure / timeout: the API isn't reachable at all. */
export class ApiUnreachableError extends Error {
  constructor(base: string, cause?: unknown) {
    super(`Can't reach the merchant API at ${base}`);
    this.name = "ApiUnreachableError";
    (this as any).cause = cause;
  }
}

const TIMEOUT_MS = 4_000;

async function call(base: string, path: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(`${base.replace(/\/+$/, "")}${path}`, {
      ...init,
      headers: { accept: "application/json", ...(init?.body ? { "content-type": "application/json" } : {}) },
      signal: controller.signal,
    });
  } catch (e) {
    throw new ApiUnreachableError(base, e);
  } finally {
    clearTimeout(timer);
  }
}

/** The order this terminal should show now, or null if there's nothing to charge. */
export async function getNextOrder(base: string, terminalId: string): Promise<TerminalOrder | null> {
  const res = await call(base, `/api/terminal/${encodeURIComponent(terminalId)}/next`);
  if (res.status === 204) return null;
  if (!res.ok) throw new Error(`GET next: HTTP ${res.status}`);
  const o = await res.json();
  if (!o?.id || !o?.url || !o?.reference) throw new Error("GET next: order is missing id/url/reference");

  const parsed = parsePaymentUrl(String(o.url)); // throws PaymentUrlError if malformed
  if (parsed.reference !== o.reference) {
    console.warn("[merchantApi] order.reference doesn't match the URL's reference", o.reference, parsed.reference);
  }
  return {
    id: String(o.id),
    url: String(o.url),
    amount: String(o.amount ?? parsed.amount ?? ""),
    label: o.label ?? parsed.label,
    message: o.message ?? parsed.message,
    memo: o.memo ?? parsed.memo,
    reference: String(o.reference),
    parsed,
  };
}

/** Ask the backend whether the payment for `reference` has landed. */
export async function confirmPayment(base: string, reference: string): Promise<ConfirmResult> {
  const res = await call(base, "/api/confirm", { method: "POST", body: JSON.stringify({ reference }) });
  if (!res.ok) throw new Error(`POST confirm: HTTP ${res.status}`);
  const r = await res.json();
  const status: ConfirmStatus = r?.status === "paid" || r?.status === "expired" ? r.status : "pending";
  return { status, signature: r?.signature, payer: r?.payer };
}
