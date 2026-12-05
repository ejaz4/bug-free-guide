// EPOS-side: poll one bill; cancel it or mark it paid by hand (demo / cash).
import { db, json, markPaid, publicOrder, refresh } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(_req, { params }) {
  const { ref } = await params;
  const o = db.orders.get(ref);
  if (!o) return json({ error: "unknown reference" }, 404);
  return json(publicOrder(await refresh(o)));
}

export async function POST(req, { params }) {
  const { ref } = await params;
  const o = db.orders.get(ref);
  if (!o) return json({ error: "unknown reference" }, 404);
  const { action } = await req.json().catch(() => ({}));
  if (action === "cancel" && o.status === "pending") o.status = "cancelled";
  else if (action === "paid") markPaid(o);
  else return json({ error: "action must be cancel | paid" }, 400);
  return json(publicOrder(o));
}
