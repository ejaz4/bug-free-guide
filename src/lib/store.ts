// Tiny app state: settings (persisted), activity (in memory), wallet (address + balances).
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { ENV } from "@/config";
import { createWallet, getBalances, getWalletAddress, MAIN_WALLET_ID, type Asset, type Balances, type PreparedWallet } from "@/lib/solana";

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
export type Settings = { displayName: string; apiUrl: string; terminalId: string };

const SETTINGS_KEY = "solana_swipe_settings_v1";
const DEFAULT_SETTINGS: Settings = {
  displayName: "Solana Swipe",
  apiUrl: ENV.apiUrl,
  terminalId: ENV.terminalId,
};

const settingsStore = createStore<Settings>(DEFAULT_SETTINGS);

SecureStore.getItemAsync(SETTINGS_KEY)
  .then((raw) => raw && settingsStore.set({ ...DEFAULT_SETTINGS, ...JSON.parse(raw) }))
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
// Activity
// ---------------------------------------------------------------------------
export type Activity = {
  id: string;
  kind: "sent" | "received";
  amount: string;
  asset: Asset;
  /** Counterparty: shop, person or "Payment received". */
  label: string;
  /** Which of my cards paid or got paid. */
  cardId?: string;
  signature?: string;
  ts: number;
};

const activityStore = createStore<Activity[]>([]);
export const useActivity = () => useStore(activityStore);

export function addActivity(a: Omit<Activity, "id" | "ts">) {
  const item: Activity = { ...a, id: `${Date.now()}-${Math.random()}`, ts: Date.now() };
  activityStore.set((list) => [item, ...list].slice(0, 50));
}

// ---------------------------------------------------------------------------
// Cards (one card = one wallet)
// ---------------------------------------------------------------------------
export type CardMeta = { id: string; name: string; address: string; createdAt: number };
type CardsState = {
  cards: CardMeta[];
  defaultId: string | null;
  /** The card that pays right now. Resets to the default after each payment. */
  selectedId: string | null;
  balances: Record<string, Balances>;
  loaded: boolean;
  error?: string;
};

const CARDS_KEY = "solana_swipe_cards_v1";
const cardsStore = createStore<CardsState>({ cards: [], defaultId: null, selectedId: null, balances: {}, loaded: false });
export const useCards = () => useStore(cardsStore);
export const getCardsState = cardsStore.get;

function persistCards() {
  const { cards, defaultId } = cardsStore.get();
  SecureStore.setItemAsync(CARDS_KEY, JSON.stringify({ cards, defaultId })).catch(() => {});
}

let loading: Promise<void> | null = null;
export function loadCards() {
  if (!loading) {
    loading = (async () => {
      try {
        const raw = await SecureStore.getItemAsync(CARDS_KEY);
        let cards: CardMeta[];
        let defaultId: string | null;
        if (raw) {
          ({ cards, defaultId } = JSON.parse(raw));
        } else {
          // First run or upgrade from single-wallet: the main wallet becomes "Everyday".
          const address = await getWalletAddress(MAIN_WALLET_ID);
          cards = [{ id: MAIN_WALLET_ID, name: "Everyday", address, createdAt: Date.now() }];
          defaultId = MAIN_WALLET_ID;
        }
        cardsStore.set((s) => ({ ...s, cards, defaultId, selectedId: s.selectedId ?? defaultId, loaded: true }));
        persistCards();
        refreshBalances();
      } catch (e: any) {
        loading = null;
        cardsStore.set((s) => ({ ...s, loaded: true, error: e?.message ?? String(e) }));
      }
    })();
  }
  return loading;
}

export async function createCard(name: string, prepared?: PreparedWallet): Promise<CardMeta> {
  await loadCards();
  const { id, address } = await createWallet(prepared);
  const card: CardMeta = { id, name: name.trim() || "New card", address, createdAt: Date.now() };
  cardsStore.set((s) => ({ ...s, cards: [...s.cards, card], defaultId: s.defaultId ?? id, selectedId: id }));
  persistCards();
  refreshBalances();
  return card;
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
}
