// Tiny app state: settings (persisted), activity (per wallet, saved + filled in from chain), wallet (address + balances).
import { File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { ENV } from "@/config";
import { shortAddress } from "@/lib/format";
import { getBase58Decoder } from "@solana/kit";
import {
  addressFromSeed,
  createWallet,
  deleteWallet,
  getBalances,
  getRecoveryPhrase,
  getWalletHistory,
  normalisePhrase,
  parsePrivateKey,
  prepareFromSeed,
  prepareWallet,
  saveRecoveryPhrase,
  saveWalletSeed,
  seedFromPhrase,
  type Asset,
  type Balances,
  type PreparedWallet,
} from "@/lib/solana";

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

function useStore<T>(store: ReturnType<typeof createStore<T>>) {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
export type Settings = { displayName: string; apiUrl: string; terminalId: string; expressMode: boolean };

const SETTINGS_KEY = "solana_swipe_settings_v1";
const DEFAULT_SETTINGS: Settings = {
  displayName: "Solana Swipe",
  apiUrl: ENV.apiUrl,
  terminalId: ENV.terminalId,
  expressMode: true,
};

const settingsStore = createStore<Settings>(DEFAULT_SETTINGS);

SecureStore.getItemAsync(SETTINGS_KEY)
  .then((raw) => {
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved.apiUrl || saved.apiUrl === "http://localhost:3000") delete saved.apiUrl; // old built-in default
    settingsStore.set({ ...DEFAULT_SETTINGS, ...saved });
  })
  .catch(() => {});

export const useSettings = () => useStore(settingsStore);
export const getSettings = settingsStore.get;

export function updateSettings(patch: Partial<Settings>) {
  settingsStore.set((s) => ({ ...s, ...patch }));
  SecureStore.setItemAsync(SETTINGS_KEY, JSON.stringify(settingsStore.get())).catch(() => {});
}

export function resetSettings() {
  settingsStore.set(DEFAULT_SETTINGS);
  SecureStore.deleteItemAsync(SETTINGS_KEY).catch(() => {});
}

// ---------------------------------------------------------------------------
// Prices (SOL/USD; USDC = $1). Mainnet market price, applied to devnet balances for display.
// ---------------------------------------------------------------------------
const priceStore = createStore<{ solUsd: number | null; at: number }>({ solUsd: null, at: 0 });
export const usePrices = () => useStore(priceStore);
export const getSolUsd = () => priceStore.get().solUsd;

export async function refreshPrices(force = false) {
  if (!force && Date.now() - priceStore.get().at < 60_000 && priceStore.get().solUsd) return;
  const sources: [string, (j: any) => number | undefined][] = [
    ["https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd", (j) => j?.solana?.usd],
    ["https://lite-api.jup.ag/price/v3?ids=So11111111111111111111111111111111111111112", (j) => j?.So11111111111111111111111111111111111111112?.usdPrice],
  ];
  for (const [url, pick] of sources) {
    try {
      const v = Number(pick(await (await fetch(url)).json()));
      if (v > 0) {
        priceStore.set({ solUsd: v, at: Date.now() });
        return;
      }
    } catch {}
  }
}

/** Total USD value of a card's balances (SOL at market + USDC at $1). */
export function totalUsd(b: Balances | undefined | null, solUsd: number | null): number | null {
  if (!b) return null;
  return b.usdc + (solUsd ? b.sol * solUsd : 0);
}

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------
export type Activity = {
  id: string;
  kind: "sent" | "received";
  amount: string;
  asset: Asset;
  /** SPL mint for "SPL" payments. */
  mint?: string;
  /** USD value at the time, when known. */
  usd?: number;
  /** Counterparty: shop, person or "Payment received". */
  label: string;
  /** Which of my cards paid or got paid. */
  cardId?: string;
  signature?: string;
  ts: number;
  /** Read back from the chain rather than recorded by the app (no shop name, just an address). */
  fromChain?: boolean;
};

// Kept per wallet (by address) in a file, so it survives restarts and updates, and filled in
// from the chain so payments this phone didn't record (or recorded before an update) show too.
const ACTIVITY_FILE = new File(Paths.document, "activity-v1.json");
const MAX_PER_WALLET = 100;
type ActivityState = {
  byWallet: Record<string, Activity[]>;
  /** Signatures already read from the chain, payments or not, so they aren't fetched again. */
  checked: Record<string, string[]>;
};
const activityStore = createStore<ActivityState>({ byWallet: {}, checked: {} });
const NO_ACTIVITY: Activity[] = [];

/** One wallet's activity, newest first. */
export function useActivity(walletAddress: string | null | undefined): Activity[] {
  const state = useStore(activityStore);
  return (walletAddress && state.byWallet[walletAddress]) || NO_ACTIVITY;
}

/** Newest first, one entry per payment; what the app recorded beats the same payment read from the chain. */
function mergeActivity(a: Activity[], b: Activity[]): Activity[] {
  const byKey = new Map<string, Activity>();
  for (const x of [...a, ...b]) {
    const key = x.signature ?? x.id;
    const prev = byKey.get(key);
    if (!prev || (prev.fromChain && !x.fromChain)) byKey.set(key, x);
  }
  return [...byKey.values()].sort((x, y) => y.ts - x.ts).slice(0, MAX_PER_WALLET);
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function saveActivity() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      if (!ACTIVITY_FILE.exists) ACTIVITY_FILE.create();
      ACTIVITY_FILE.write(JSON.stringify(activityStore.get()));
    } catch (e: any) {
      console.warn("[activity] save failed", e?.message ?? e);
    }
  }, 300);
}

const activityLoaded = (async () => {
  try {
    if (!ACTIVITY_FILE.exists) return;
    const saved = JSON.parse(await ACTIVITY_FILE.text()) as Partial<ActivityState>;
    // Merge rather than replace: something may have been recorded while the file was loading.
    activityStore.set((s) => {
      const byWallet = { ...(saved.byWallet ?? {}) };
      for (const [w, list] of Object.entries(s.byWallet)) byWallet[w] = mergeActivity(byWallet[w] ?? [], list);
      const checked = { ...(saved.checked ?? {}) };
      for (const [w, list] of Object.entries(s.checked)) checked[w] = [...new Set([...list, ...(checked[w] ?? [])])];
      return { byWallet, checked };
    });
  } catch (e: any) {
    console.warn("[activity] load failed", e?.message ?? e);
  }
})();

export function addActivity(a: Omit<Activity, "id" | "ts">) {
  const wallet = cardById(a.cardId)?.address ?? selectedCard()?.address;
  if (!wallet) return;
  const item: Activity = { ...a, id: `${Date.now()}-${Math.random()}`, ts: Date.now() };
  activityStore.set((s) => ({ ...s, byWallet: { ...s.byWallet, [wallet]: mergeActivity([item], s.byWallet[wallet] ?? []) } }));
  saveActivity();
}

let syncing: Promise<void> | null = null;
/** Fill each wallet's activity in from the chain. Only signatures not seen before are fetched. */
export function syncActivity(): Promise<void> {
  syncing ??= (async () => {
    await activityLoaded;
    const { cards } = cardsStore.get();
    const myCards = new Map(cards.map((c) => [c.address, c.name]));
    for (const card of cards) {
      try {
        const s = activityStore.get();
        const known = (s.byWallet[card.address] ?? []).map((a) => a.signature).filter((x): x is string => !!x);
        const { payments, checked } = await getWalletHistory(card.address, new Set([...(s.checked[card.address] ?? []), ...known]));
        if (!checked.length) continue;
        const items: Activity[] = payments.map((p) => ({
          id: p.signature,
          kind: p.kind,
          amount: p.amount,
          asset: p.asset,
          mint: p.mint,
          label: p.counterparty ? (myCards.get(p.counterparty) ?? shortAddress(p.counterparty)) : p.kind === "received" ? "Payment received" : "Payment",
          cardId: card.id,
          signature: p.signature,
          ts: p.ts,
          fromChain: true,
        }));
        activityStore.set((st) => ({
          byWallet: { ...st.byWallet, [card.address]: mergeActivity(st.byWallet[card.address] ?? [], items) },
          checked: { ...st.checked, [card.address]: [...new Set([...checked, ...(st.checked[card.address] ?? [])])].slice(0, 300) },
        }));
        saveActivity();
      } catch (e: any) {
        console.warn("[activity] sync", card.name, e?.message ?? e);
      }
    }
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}

// ---------------------------------------------------------------------------
// Cards (one card = one wallet)
// ---------------------------------------------------------------------------
export type CardMeta = {
  id: string;
  name: string;
  address: string;
  createdAt: number;
  /** "phrase": derived from this phone's recovery phrase; "imported": a key brought from elsewhere. */
  source?: "phrase" | "imported";
  /** Account index on the recovery phrase (m/44'/501'/index'/0'). */
  accountIndex?: number;
};
type CardsState = {
  cards: CardMeta[];
  defaultId: string | null;
  /** The card that pays right now. Resets to the default after each payment. */
  selectedId: string | null;
  balances: Record<string, Balances>;
  /** Next account index to derive from the recovery phrase. */
  nextAccount: number;
  loaded: boolean;
  error?: string;
};

// v2: wallets now come from onboarding (recovery phrase / import), not an auto-made key.
const CARDS_KEY = "solana_swipe_cards_v2";
const EMPTY: CardsState = { cards: [], defaultId: null, selectedId: null, balances: {}, nextAccount: 0, loaded: false };
const cardsStore = createStore<CardsState>(EMPTY);
export const useCards = () => useStore(cardsStore);
export const getCardsState = cardsStore.get;

function persistCards() {
  const { cards, defaultId, nextAccount } = cardsStore.get();
  SecureStore.setItemAsync(CARDS_KEY, JSON.stringify({ cards, defaultId, nextAccount })).catch(() => {});
}

let loading: Promise<void> | null = null;
export function loadCards() {
  if (!loading) {
    loading = (async () => {
      try {
        const raw = await SecureStore.getItemAsync(CARDS_KEY);
        const saved = raw ? JSON.parse(raw) : { cards: [], defaultId: null, nextAccount: 0 };
        cardsStore.set((s) => ({
          ...s,
          cards: saved.cards ?? [],
          defaultId: saved.defaultId ?? null,
          nextAccount: saved.nextAccount ?? 0,
          selectedId: s.selectedId ?? saved.defaultId ?? null,
          loaded: true,
        }));
        refreshBalances();
      } catch (e: any) {
        loading = null;
        cardsStore.set((s) => ({ ...s, loaded: true, error: e?.message ?? String(e) }));
      }
    })();
  }
  return loading;
}

function addCard(card: CardMeta, extra: Partial<CardsState> = {}) {
  cardsStore.set((s) => ({ ...s, ...extra, cards: [...s.cards, card], defaultId: s.defaultId ?? card.id, selectedId: card.id }));
  persistCards();
  refreshBalances();
  return card;
}

/** Onboarding, new wallet: store the phrase and make card #0 ("Everyday") from it. */
export async function createAccountFromPhrase(phrase: string, cardName = "Everyday"): Promise<CardMeta> {
  await loadCards();
  const seed = await seedFromPhrase(phrase, 0);
  const { id, address } = await saveWalletSeed(seed);
  await saveRecoveryPhrase(normalisePhrase(phrase));
  return addCard({ id, name: cardName, address, createdAt: Date.now(), source: "phrase", accountIndex: 0 }, { nextAccount: 1 });
}

/**
 * Import a recovery phrase from another wallet. During onboarding (no phrase on this phone yet)
 * it becomes this phone's phrase, so new cards derive from it; afterwards it's a standalone card.
 */
export async function importPhrase(phrase: string, cardName: string): Promise<CardMeta> {
  await loadCards();
  const hasPhrase = !!(await getRecoveryPhrase());
  const seed = await seedFromPhrase(phrase, 0);
  const address = await addressFromSeed(seed);
  if (cardsStore.get().cards.some((c) => c.address === address)) throw new Error("That wallet is already on this phone.");
  const { id } = await saveWalletSeed(seed);
  if (!hasPhrase) {
    await saveRecoveryPhrase(normalisePhrase(phrase));
    return addCard({ id, name: cardName, address, createdAt: Date.now(), source: "phrase", accountIndex: 0 }, { nextAccount: 1 });
  }
  return addCard({ id, name: cardName, address, createdAt: Date.now(), source: "imported" });
}

/** Import a private key exported from another wallet (base58 or JSON keypair). */
export async function importPrivateKey(input: string, cardName: string): Promise<CardMeta> {
  await loadCards();
  const { seed, publicKey } = parsePrivateKey(input);
  const address = await addressFromSeed(seed);
  if (publicKey) {
    const embedded = getBase58Decoder().decode(publicKey);
    if (embedded !== address) throw new Error("That key doesn't match its own public key. Check you copied all of it.");
  }
  if (cardsStore.get().cards.some((c) => c.address === address)) throw new Error("That wallet is already on this phone.");
  const { id } = await saveWalletSeed(seed);
  return addCard({ id, name: cardName, address, createdAt: Date.now(), source: "imported" });
}

/** The wallet the next "Add card" will create: the phrase's next account, or a fresh key. */
export async function prepareNextCard(): Promise<PreparedWallet & { accountIndex?: number }> {
  await loadCards();
  const phrase = await getRecoveryPhrase();
  if (!phrase) return prepareWallet();
  const accountIndex = cardsStore.get().nextAccount;
  const seed = await seedFromPhrase(phrase, accountIndex);
  return { ...prepareFromSeed(seed, await addressFromSeed(seed)), accountIndex };
}

export async function createCard(name: string, prepared?: PreparedWallet & { accountIndex?: number }): Promise<CardMeta> {
  await loadCards();
  const p = prepared ?? (await prepareNextCard());
  const { id, address } = await createWallet(p);
  const fromPhrase = p.accountIndex !== undefined;
  return addCard(
    { id, name: name.trim() || "New card", address, createdAt: Date.now(), source: fromPhrase ? "phrase" : "imported", accountIndex: p.accountIndex },
    fromPhrase ? { nextAccount: Math.max(cardsStore.get().nextAccount, p.accountIndex! + 1) } : {},
  );
}

/** Remove every wallet and the recovery phrase from this phone (back to onboarding). */
export async function eraseAllWallets() {
  for (const c of cardsStore.get().cards) await deleteWallet(c.id);
  await saveRecoveryPhrase(null);
  await SecureStore.deleteItemAsync(CARDS_KEY).catch(() => {});
  activityStore.set({ byWallet: {}, checked: {} });
  if (saveTimer) clearTimeout(saveTimer);
  try {
    if (ACTIVITY_FILE.exists) ACTIVITY_FILE.delete();
  } catch {}
  cardsStore.set({ ...EMPTY, loaded: true });
}

export function renameCard(id: string, name: string) {
  cardsStore.set((s) => ({ ...s, cards: s.cards.map((c) => (c.id === id ? { ...c, name: name.trim() || c.name } : c)) }));
  persistCards();
}

export function setDefaultCard(id: string) {
  cardsStore.set((s) => ({ ...s, defaultId: id }));
  persistCards();
}

export function selectCard(id: string) {
  if (cardsStore.get().selectedId !== id) cardsStore.set((s) => ({ ...s, selectedId: id }));
}

/** After a payment, the default card is back in charge. */
export function resetSelectionToDefault() {
  cardsStore.set((s) => ({ ...s, selectedId: s.defaultId }));
}

export function cardById(id: string | null | undefined) {
  return cardsStore.get().cards.find((c) => c.id === id) ?? null;
}

export function selectedCard() {
  const s = cardsStore.get();
  return cardById(s.selectedId) ?? cardById(s.defaultId) ?? s.cards[0] ?? null;
}

export function defaultCard() {
  const s = cardsStore.get();
  return cardById(s.defaultId) ?? s.cards[0] ?? null;
}

export async function refreshBalances() {
  refreshPrices();
  const { cards } = cardsStore.get();
  const entries = await Promise.all(
    cards.map(async (c) => [
      c.address,
      await getBalances(c.address).catch((e) => {
        console.warn("[balances]", c.name, e?.message ?? e, e?.context ? JSON.stringify(e.context) : "");
        return null;
      }),
    ] as const),
  );
  cardsStore.set((s) => {
    const balances = { ...s.balances };
    for (const [addr, b] of entries) if (b) balances[addr] = b;
    return { ...s, balances };
  });
  syncActivity();
}
