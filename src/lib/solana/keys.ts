/**
 * Recovery phrases and key import, compatible with Phantom / Solflare / Backpack:
 * BIP39 English mnemonic -> seed -> SLIP-0010 ed25519 at m/44'/501'/<account>'/0'.
 *
 * Pure JS (no RN imports) so it runs under jest too.
 */
import { generateMnemonic as genMnemonic, mnemonicToSeed, validateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { hmac } from "@noble/hashes/hmac.js";
import { sha512 } from "@noble/hashes/sha2.js";

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export { wordlist };

/** A fresh 12-word recovery phrase. */
export function generatePhrase(): string {
  return genMnemonic(wordlist, 128);
}

/** Lower-cases, trims and collapses whitespace so pasted phrases validate. */
export function normalisePhrase(input: string): string {
  return input.trim().toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
}

export function isValidPhrase(input: string): boolean {
  const p = normalisePhrase(input);
  const n = p.split(" ").length;
  return (n === 12 || n === 24) && validateMnemonic(p, wordlist);
}

/** SLIP-0010 ed25519 derivation (hardened only). Returns the 32-byte private key. */
export function slip10Ed25519(seed: Uint8Array, path: number[]): Uint8Array {
  let I = hmac(sha512, new TextEncoder().encode("ed25519 seed"), seed);
  let key = I.slice(0, 32);
  let chain = I.slice(32);
  for (const index of path) {
    const i = (index | 0x80000000) >>> 0;
    const data = new Uint8Array(37);
    data.set(key, 1);
    data[33] = i >>> 24;
    data[34] = (i >>> 16) & 0xff;
    data[35] = (i >>> 8) & 0xff;
    data[36] = i & 0xff;
    I = hmac(sha512, chain, data);
    key = I.slice(0, 32);
    chain = I.slice(32);
  }
  return key;
}

/** Private key (32 bytes) for account `account` of a recovery phrase: m/44'/501'/account'/0'. */
export async function seedFromPhrase(phrase: string, account = 0): Promise<Uint8Array> {
  const seed = await mnemonicToSeed(normalisePhrase(phrase));
  return slip10Ed25519(seed, [44, 501, account, 0]);
}

function base58Decode(s: string): Uint8Array {
  let n = 0n;
  for (const ch of s) {
    const v = BASE58.indexOf(ch);
    if (v < 0) throw new Error("bad base58");
    n = n * 58n + BigInt(v);
  }
  const bytes: number[] = [];
  while (n > 0n) {
    bytes.unshift(Number(n & 0xffn));
    n >>= 8n;
  }
  for (const ch of s) {
    if (ch !== "1") break;
    bytes.unshift(0);
  }
  return Uint8Array.from(bytes);
}

export type ParsedPrivateKey = { seed: Uint8Array; publicKey?: Uint8Array };

/**
 * Accepts the formats other wallets export:
 *  - base58 64-byte secret key (Phantom "Export private key", Solflare)
 *  - JSON byte array of 64 (Solana CLI keypair file) or 32 numbers
 *  - JSON array of 32 numbers (a raw seed)
 * A bare base58 32-byte value is refused: that's what a wallet *address* looks like, and
 * treating it as a key would silently create a different, empty wallet.
 * Returns the 32-byte seed (+ the embedded public key when present, to verify).
 */
export function parsePrivateKey(input: string): ParsedPrivateKey {
  const s = input.trim();
  let bytes: Uint8Array;
  let fromJson = false;
  if (s.startsWith("[")) {
    fromJson = true;
    const arr = JSON.parse(s);
    if (!Array.isArray(arr) || arr.some((x) => typeof x !== "number" || x < 0 || x > 255)) throw new Error("Not a key");
    bytes = Uint8Array.from(arr);
  } else {
    try {
      bytes = base58Decode(s.replace(/\s+/g, ""));
    } catch {
      throw new Error("That doesn't look like a private key.");
    }
  }
  if (bytes.length === 64) return { seed: bytes.slice(0, 32), publicKey: bytes.slice(32) };
  if (bytes.length === 32 && fromJson) return { seed: bytes };
  if (bytes.length === 32) {
    throw new Error("That's a wallet address, not a private key. The private key is longer (about 88 characters).");
  }
  throw new Error("That doesn't look like a private key.");
}

/** Pick `count` distinct word positions (1-based) to quiz, sorted. */
export function quizPositions(count = 3, words = 12): number[] {
  const picks = new Set<number>();
  while (picks.size < count) picks.add(1 + Math.floor(Math.random() * words));
  return [...picks].sort((a, b) => a - b);
}
