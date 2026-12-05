// Contract: POST /api/confirm {reference} -> {status: "pending"|"paid"|"expired", signature?, payer?}
import { db, json, refresh } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req) {
  const { reference } = await req.json().catch(() => ({}));
  const o = db.orders.get(reference);
  if (!o) return json({ error: "unknown reference" }, 404);
  await refresh(o);
  const status = o.status === "cancelled" ? "expired" : o.status;
  return json({ status, signature: o.signature, payer: o.payer ?? undefined });
}
