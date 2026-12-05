import { createKeyPairSignerFromPrivateKeyBytes, type KeyPairSigner } from "@solana/kit";
import * as SecureStore from "expo-secure-store";
import type { Base58Address } from "./types";

/**
 * Wallet keys. Each wallet (shown in the UI as a "card") is a random 32-byte
 * Ed25519 seed in expo-secure-store (Android Keystore-backed), turned into a
 * Kit signer with createKeyPairSignerFromPrivateKeyBytes.
 *
 * Reference implementation (works today; verified by the Dev self-test).
 * TODO(teammate): review. Devnet/demo only: no backup, no seed phrase, no import.
 */

/** The first wallet ever created, before multi-card support. Its id is "main". */
const LEGACY_SEED_KEY = "solana_swipe_seed_v1";
export const MAIN_WALLET_ID = "main";

const seedKey = (id: string) => (id === MAIN_WALLET_ID ? LEGACY_SEED_KEY : `solana_swipe_seed_${id}`);

const signers = new Map<string, Promise<KeyPairSigner>>();

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function newWalletId() {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(6)));
}

/** Signer for wallet `id`. For "main", creates the seed on first use. */
export function getSigner(id: string = MAIN_WALLET_ID): Promise<KeyPairSigner> {
  let p = signers.get(id);
  if (!p) {
    p = (async () => {
      let hex = await SecureStore.getItemAsync(seedKey(id));
      if (!hex) {
        if (id !== MAIN_WALLET_ID) throw new Error(`No key for wallet ${id}`);
        hex = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
        await SecureStore.setItemAsync(seedKey(id), hex);
      }
      return createKeyPairSignerFromPrivateKeyBytes(hexToBytes(hex));
    })();
    p.catch(() => signers.delete(id));
    signers.set(id, p);
  }
  return p;
}

export type PreparedWallet = { seedHex: string; address: Base58Address };

/** Generate a wallet in memory (nothing stored yet), e.g. to preview it. */
export async function prepareWallet(): Promise<PreparedWallet> {
  const seed = crypto.getRandomValues(new Uint8Array(32));
  const signer = await createKeyPairSignerFromPrivateKeyBytes(seed);
  return { seedHex: bytesToHex(seed), address: signer.address };
}

/** Store a wallet (a prepared one, or a fresh one) and return its id and address. */
export async function createWallet(prepared?: PreparedWallet): Promise<{ id: string; address: Base58Address }> {
  const id = newWalletId();
  const p = prepared ?? (await prepareWallet());
  await SecureStore.setItemAsync(seedKey(id), p.seedHex);
  const signer = await getSigner(id);
  return { id, address: signer.address };
}

/** Address of wallet `id` (base58). */
export async function getWalletAddress(id: string = MAIN_WALLET_ID): Promise<Base58Address> {
  return (await getSigner(id)).address;
}

/** The original single-wallet API: the "main" wallet. */
export function getOrCreateKeypair(): Promise<KeyPairSigner> {
  return getSigner(MAIN_WALLET_ID);
}

/** The original single-wallet API: the "main" wallet's address. */
export async function getAddress(): Promise<Base58Address> {
  return getWalletAddress(MAIN_WALLET_ID);
}
