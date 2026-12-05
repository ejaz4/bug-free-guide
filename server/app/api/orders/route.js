// EPOS-side: create a bill from basket lines and list recent bills.
import { createOrder, db, json, publicOrder } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const orders = [...db.orders.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 20);
  return json({ orders: orders.map(publicOrder) });
}

export async function POST(req) {
  try {
    const body = await req.json();
    return json(publicOrder(createOrder(body)), 201);
  } catch (e) {
    return json({ error: e.message }, 400);
  }
}
