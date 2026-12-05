// Round-up stock desk, same contract as scripts/stock-desk.mjs:
//   GET  /api/invest/stocks
//   POST /api/invest/quote {owner, symbol, usd, pay}
//   POST /api/invest/fill  {quoteId, transaction}
import { getDesk } from "@/lib/desk";
import { json } from "@/lib/store";

export const dynamic = "force-dynamic";

async function run(fn) {
  try {
    return json(await fn(await getDesk()));
  } catch (e) {
    if (!e?.status) console.warn("[desk]", e);
    return json({ error: String(e?.message ?? e) }, e?.status ?? 500);
  }
}

export async function GET(_req, { params }) {
  const { action } = await params;
  if (action !== "stocks") return json({ error: "not found" }, 404);
  return run((desk) => {
    desk.ensureReady().catch(() => {}); // set up in the background; the list says whether it's ready
    return desk.stocks();
  });
}

export async function POST(req, { params }) {
  const { action } = await params;
  const body = await req.json().catch(() => ({}));
  if (action === "quote") return run((desk) => desk.quote(body));
  if (action === "fill") return run((desk) => desk.fill(body));
  return json({ error: "not found" }, 404);
}
