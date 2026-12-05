import { createKeyPairSignerFromPrivateKeyBytes, type KeyPairSigner } from "@solana/kit";
import * as SecureStore from "expo-secure-store";
import type { Base58Address } from "./types";

const SEED_KEY = "solana_swipe_seed_v1";

let signerPromise: Promise<KeyPairSigner> | null = null;

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/**
 * Load this device's wallet, creating one on first launch.
 *
 * Reference implementation (works today; verified by the Dev self-test):
 * a random 32-byte Ed25519 seed lives in expo-secure-store (Android Keystore-backed)
 * and is turned into a Kit signer with createKeyPairSignerFromPrivateKeyBytes.
 * The CryptoKey is non-extractable, but the polyfill keeps key material in JS memory.
 *
 * TODO(teammate): review. Devnet/demo only, no backup or seed phrase (out of scope).
 */
export function getOrCreateKeypair(): Promise<KeyPairSigner> {
  if (!signerPromise) {
    signerPromise = (async () => {
      let hex = await SecureStore.getItemAsync(SEED_KEY);
      if (!hex) {
        const seed = crypto.getRandomValues(new Uint8Array(32));
        hex = bytesToHex(seed);
        await SecureStore.setItemAsync(SEED_KEY, hex);
      }
      return createKeyPairSignerFromPrivateKeyBytes(hexToBytes(hex));
    })();
    signerPromise.catch(() => {
      signerPromise = null;
    });
  }
  return signerPromise;
}

/** This device's wallet address (base58). */
export async function getAddress(): Promise<Base58Address> {
  return (await getOrCreateKeypair()).address;
}
