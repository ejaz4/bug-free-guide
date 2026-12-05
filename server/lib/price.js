// Live SOL/USD from Jupiter (same source as the stock desk), kept warm in the background
// so createOrder can price a SOL bill synchronously.
const SOL_MINT = "So11111111111111111111111111111111111111112";
const REFRESH_MS = 30_000;
const STALE_MS = 10 * 60_000;

const g = globalThis;
g.__solPrice ??= { usd: null, at: 0, timer: null };
const state = g.__solPrice;

export async function refreshSolPrice() {
  const key = process.env.JUP_API_KEY;
  const base = key ? "https://api.jup.ag/price/v3" : "https://lite-api.jup.ag/price/v3";
  try {
    const r = await fetch(`${base}?ids=${SOL_MINT}`, { headers: key ? { "x-api-key": key } : {}, signal: AbortSignal.timeout(8_000) });
    const usd = Number((await r.json())?.[SOL_MINT]?.usdPrice);
    if (usd > 0) Object.assign(state, { usd, at: Date.now() });
  } catch (e) {
    console.warn(`[price] SOL price lookup failed: ${e?.message ?? e}`);
  }
  return state.usd;
}

/** The latest SOL price in dollars, or null if there's none (or it's over 10 minutes old). */
export function solUsd() {
  return state.usd && Date.now() - state.at < STALE_MS ? state.usd : null;
}

if (!state.timer) {
  refreshSolPrice();
  state.timer = setInterval(refreshSolPrice, REFRESH_MS);
  state.timer.unref?.();
}
