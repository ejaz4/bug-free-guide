// Round-up investing, set per card: a merchant bill's dollar value rounds up to the next whole
// dollar and the difference buys a tokenised stock on Solana, paid in the bill's currency
// (USDC or SOL). The on-chain swap is in lib/solana/invest.ts.
import * as SecureStore from "expo-secure-store";
import { useEffect, useSyncExternalStore } from "react";
import { buildPaymentUrl, getBalances, getSigner, MOCK_CHAIN, parsePaymentUrl, payUrl, type Asset } from "@/lib/solana";
import {
  fetchStocks,
  fromBaseUnits,
  getHoldings,
  investRoundUp,
  isMerchantRequest,
  roundUpAmount,
  roundUpUsd,
  type InvestResult,
  type PayAsset,
  type Stock,
} from "@/lib/solana/invest";
import { addActivity, getSettings, getSolUsd, refreshBalances, refreshPrices, type CardMeta } from "@/lib/store";

export type { Stock } from "@/lib/solana/invest";

function createStore<T>(initial: T) {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(next: T | ((prev: T) => T)) {
      state = typeof next === "function" ? (next as (p: T) => T)(state) : next;
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}
const useStore = <T,>(s: ReturnType<typeof createStore<T>>) => useSyncExternalStore(s.subscribe, s.get, s.get);

// ---------------------------------------------------------------------------
// Per-card setting
// ---------------------------------------------------------------------------
export type RoundUpPref = { enabled: boolean; symbol: string };
export const DEFAULT_SYMBOL = "SPY";
const OFF: RoundUpPref = { enabled: false, symbol: DEFAULT_SYMBOL };

const PREFS_KEY = "solana_swipe_roundups_v1";
const prefsStore = createStore<Record<string, RoundUpPref>>({});
const prefsLoaded = SecureStore.getItemAsync(PREFS_KEY)
  .then((raw) => {
    if (raw) prefsStore.set((now) => ({ ...JSON.parse(raw), ...now }));
  })
  .catch(() => {});

export function useRoundUp(cardId: string | null | undefined): RoundUpPref {
  const prefs = useStore(prefsStore);
  return (cardId && prefs[cardId]) || OFF;
}

export function setRoundUp(cardId: string, patch: Partial<RoundUpPref>) {
  prefsStore.set((p) => ({ ...p, [cardId]: { ...OFF, ...p[cardId], ...patch } }));
  SecureStore.setItemAsync(PREFS_KEY, JSON.stringify(prefsStore.get())).catch(() => {});
}

export type RoundUpPlan = {
  /** Round-up in dollars ("0.7"). */
  usd: string;
  symbol: string;
  /** Paid in the bill's currency. */
  pay: PayAsset;
  /** The bill plus round-up, in whole dollars. */
  roundedTo: number;
};

type Bill = { amount?: string; asset: Asset; memo?: string };

/**
 * What this payment would round up, or null: merchant bills (they carry an order id) in USDC or
 * SOL, only when the card opted in. SOL bills need the SOL price (`solUsd`) to value them.
 */
export function planRoundUp(pref: RoundUpPref, req: Bill, solUsd: number | null): RoundUpPlan | null {
  if (!pref.enabled || !req.amount || !isMerchantRequest(req)) return null;
  try {
    if (req.asset === "USDC") {
      const usd = roundUpAmount(req.amount);
      return usd ? { usd, symbol: pref.symbol, pay: "USDC", roundedTo: Math.ceil(Number(req.amount)) } : null;
    }
    if (req.asset === "SOL" && solUsd) {
      const value = Number(req.amount) * solUsd;
      const usd = roundUpUsd(value);
      return usd ? { usd, symbol: pref.symbol, pay: "SOL", roundedTo: Math.round(value + Number(usd)) } : null;
    }
  } catch {}
  return null;
}

/** planRoundUp for a payment that just went through: waits for the saved setting and SOL price (cold starts). */
export async function planForPayment(cardId: string, req: Bill): Promise<RoundUpPlan | null> {
  await prefsLoaded;
  const pref = prefsStore.get()[cardId] ?? OFF;
  if (!pref.enabled) return null;
  if (req.asset === "SOL" && !getSolUsd()) await refreshPrices();
  return planRoundUp(pref, req, getSolUsd());
}

// ---------------------------------------------------------------------------
// The stock desk (scripts/stock-desk.mjs) is reached through the same server address as the
// merchant API (scripts/gateway.mjs proxies /api/invest/*). If the server is the bare merchant
// API on :3000, fall back to the desk on the same host at :3001. EXPO_PUBLIC_DESK_URL overrides.
// ---------------------------------------------------------------------------
export function deskUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_DESK_URL;
  if (fromEnv) return fromEnv;
  const api = getSettings().apiUrl.replace(/\/+$/, "");
  const m = api.match(/^(https?:\/\/[^/:?#]+)(?::(\d+))?/i);
  if (m && m[2] === "3000") return `${m[1]}:3001`;
  return api;
}

// ---------------------------------------------------------------------------
// Stocks on offer (from the desk). Names and mints are cached so holdings still show offline.
// ---------------------------------------------------------------------------
type StocksState = { list: Stock[]; desk?: string; ready?: boolean; error?: string; loading: boolean };
const STOCKS_KEY = "solana_swipe_stocks_v1";
const stocksStore = createStore<StocksState>({ list: [], loading: false });
SecureStore.getItemAsync(STOCKS_KEY)
  .then((raw) => raw && !stocksStore.get().list.length && stocksStore.set((s) => ({ ...s, list: JSON.parse(raw) })))
  .catch(() => {});

export async function refreshStocks() {
  if (stocksStore.get().loading) return;
  stocksStore.set((s) => ({ ...s, loading: true }));
  try {
    const r = await fetchStocks(deskUrl());
    stocksStore.set({ list: r.stocks, desk: r.desk, ready: r.ready, error: r.error, loading: false });
    const cached = r.stocks.map((s) => ({ ...s, priceUsd: null }));
    SecureStore.setItemAsync(STOCKS_KEY, JSON.stringify(cached)).catch(() => {});
  } catch (e: any) {
    stocksStore.set((s) => ({ ...s, loading: false, error: e?.message ?? String(e) }));
  }
}

/** What "Set up" sends the desk: enough devnet SOL to make its stock tokens, with room to spare. */
export const DESK_SETUP_SOL = "0.05";

/**
 * One-off, from a card: send the stock desk a little devnet SOL so it can make its stock
 * tokens, then ask it until it says it's ready (it sets up as soon as it sees the SOL).
 */
export async function setUpDesk(card: CardMeta): Promise<boolean> {
  const desk = stocksStore.get().desk;
  if (!desk) throw new Error("Can't reach the stock desk. Check the server address in Settings.");
  const req = parsePaymentUrl(buildPaymentUrl({ recipient: desk, amount: DESK_SETUP_SOL, label: "Stock desk setup" }));
  const { signature } = await payUrl(req, { walletId: card.id, from: card.address });
  addActivity({ kind: "sent", amount: DESK_SETUP_SOL, asset: "SOL", label: "Stock desk setup", cardId: card.id, signature });
  refreshBalances();
  for (let i = 0; i < 12 && !stocksStore.get().ready; i++) {
    await new Promise((r) => setTimeout(r, i ? 5000 : 1500));
    await refreshStocks();
  }
  return !!stocksStore.get().ready;
}

export function useStocks() {
  const state = useStore(stocksStore);
  useEffect(() => {
    refreshStocks();
  }, []);
  return state;
}

// ---------------------------------------------------------------------------
// Holdings, per card address (read from chain)
// ---------------------------------------------------------------------------
const holdingsStore = createStore<Record<string, Record<string, number>>>({});

export async function refreshHoldings(owner: string) {
  const stocks = stocksStore.get().list;
  if (!stocks.some((s) => s.mint)) return;
  try {
    const h = await getHoldings(owner, stocks);
    holdingsStore.set((all) => ({ ...all, [owner]: h }));
  } catch (e: any) {
    console.warn("[holdings]", e?.message ?? e);
  }
}

export function useHoldings(owner: string | undefined): Record<string, number> | undefined {
  const all = useStore(holdingsStore);
  const { list } = useStore(stocksStore);
  const mints = list.map((s) => s.mint ?? "").join();
  useEffect(() => {
    if (owner) refreshHoldings(owner);
  }, [owner, mints]);
  return owner ? all[owner] : undefined;
}

// ---------------------------------------------------------------------------
// Invest a payment's round-up
// ---------------------------------------------------------------------------

/** SOL kept back for fees and, the first time, the stock's token account rent. */
const SOL_FOR_FEES = 0.0025;

/** Swap the round-up from `card` into `plan.symbol`; resolves once confirmed on chain. */
export async function investForPayment(card: CardMeta, plan: RoundUpPlan): Promise<InvestResult> {
  if (MOCK_CHAIN) throw new Error("Round-ups need the live devnet chain; the offline demo chain is on.");
  const usd = Number(plan.usd);
  const solUsd = getSolUsd();
  const balances = await getBalances(card.address);
  if (plan.pay === "USDC" && balances.usdc < usd) throw new Error("Not enough USDC left on this card for the round-up.");
  if (plan.pay === "SOL" && solUsd && balances.sol < usd / solUsd + SOL_FOR_FEES) throw new Error("Not enough SOL left on this card for the round-up.");
  if (balances.sol < SOL_FOR_FEES) throw new Error("This card needs a little devnet SOL for the round-up's fees.");
  const signer = await getSigner(card.id);
  const result = await investRoundUp({
    deskUrl: deskUrl(),
    signer,
    symbol: plan.symbol,
    usd: plan.usd,
    pay: plan.pay,
    // Don't let the desk charge much more SOL than the round-up is worth at our own SOL price.
    approve: (q) => {
      if (q.pay === "SOL" && solUsd && (Number(q.amount) / 1e9) * solUsd > usd * 1.1) throw new Error("The stock desk's SOL price looks off, so the round-up was skipped.");
    },
  });
  const { quote } = result;
  const amount = quote.pay === "SOL" ? fromBaseUnits(BigInt(quote.amount), 9) : plan.usd;
  addActivity({ kind: "sent", amount, asset: quote.pay, usd, label: `Round-up · ${plan.symbol}`, cardId: card.id, signature: result.signature });
  if (!stocksStore.get().list.some((s) => s.mint === result.quote.mint)) await refreshStocks();
  refreshHoldings(card.address);
  return result;
}
