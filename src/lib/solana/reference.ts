import { getBase58Decoder } from "@solana/kit";
import type { Base58Address } from "./types";

/**
 * A fresh Solana Pay `reference`: 32 random bytes as base58.
 * It doesn't need to be on-curve or have a private key; it's only added to
 * the transfer instruction as a read-only account so findByReference can locate it.
 */
export function newReference(): Base58Address {
  return getBase58Decoder().decode(crypto.getRandomValues(new Uint8Array(32)));
}
