// Tiny app state: settings (persisted), activity (in memory), wallet (address + balances).
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { ENV } from "@/config";
import { getAddress, getBalances, type Asset, type Balances } from "@/lib/solana";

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
  label: string;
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
// Wallet
// ---------------------------------------------------------------------------
type WalletState = { address: string | null; balances: Balances | null; loading: boolean; error?: string };

const walletStore = createStore<WalletState>({ address: null, balances: null, loading: false });
export const useWallet = () => useStore(walletStore);

export async function refreshWallet() {
  walletStore.set((s) => ({ ...s, loading: true, error: undefined }));
  try {
    const address = walletStore.get().address ?? (await getAddress());
    walletStore.set((s) => ({ ...s, address }));
    const balances = await getBalances(address);
    walletStore.set((s) => ({ ...s, balances, loading: false }));
  } catch (e: any) {
    walletStore.set((s) => ({ ...s, loading: false, error: e?.message ?? String(e) }));
  }
}
