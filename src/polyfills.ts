// Must be imported before anything else (see /index.ts).
// @solana/kit needs WebCrypto: getRandomValues, Ed25519 on SubtleCrypto, and
// SubtleCrypto.digest (SHA-256 for PDAs/ATAs, SHA-512 inside @noble/ed25519's
// async signer). Hermes ships none of them.
import "react-native-get-random-values";
import "react-native-url-polyfill/auto";
import { install as installEd25519 } from "@solana/webcrypto-ed25519-polyfill";
import { sha256, sha512 } from "@noble/hashes/sha2.js";

installEd25519();

type DigestFn = (algorithm: AlgorithmIdentifier, data: BufferSource) => Promise<ArrayBuffer>;
const subtle = (globalThis.crypto as unknown as { subtle: { digest?: DigestFn } }).subtle;

if (typeof subtle.digest !== "function") {
  subtle.digest = async (algorithm, data) => {
    const name = (typeof algorithm === "string" ? algorithm : algorithm.name).toUpperCase();
    const bytes =
      data instanceof Uint8Array
        ? data
        : ArrayBuffer.isView(data)
          ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
          : new Uint8Array(data);
    const out = name === "SHA-256" ? sha256(bytes) : name === "SHA-512" ? sha512(bytes) : null;
    if (!out) throw new Error(`crypto.subtle.digest: ${name} is not polyfilled`);
    return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer;
  };
}
