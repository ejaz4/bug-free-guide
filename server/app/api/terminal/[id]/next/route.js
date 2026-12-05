// Contract: GET /api/terminal/:id/next -> {id, url, amount, label, message, memo, reference} | 204
import { contractOrder, cors, db, json, refresh } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(_req, { params }) {
  const { id } = await params;
  const pending = [...db.orders.values()].filter((o) => o.terminalId === id && o.status === "pending");
  for (const o of pending) {
    await refresh(o);
    if (o.status !== "pending") continue;
    o.pickedUpAt ??= Date.now();
    return json(contractOrder(o));
  }
  return new Response(null, { status: 204, headers: cors });
}
