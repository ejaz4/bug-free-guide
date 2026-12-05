// On-device checks that @solana/kit + polyfills behave like native WebCrypto.
// Expected values were computed with Kit on Node (native Ed25519/SHA).
import {
  address,
  createKeyPairSignerFromPrivateKeyBytes,
  createSolanaRpc,
  generateKeyPairSigner,
  getAddressEncoder,
  getBase58Decoder,
  getProgramDerivedAddress,
  getUtf8Encoder,
  signBytes,
  verifySignature,
} from "@solana/kit";
import { ENV, USDC_MINT } from "@/config";

export type CheckResult = { name: string; ok: boolean; detail: string; ms: number };

const FIXED_SEED = new Uint8Array(32).map((_, i) => i + 1);
const FIXED_ADDRESS = "9C6hybhQ6Aycep9jaUnP6uL9ZYvDjUp1aSkFWPUFJtpj";
const FIXED_MESSAGE = "solana swipe self-test";
const FIXED_SIGNATURE =
  "36DKBBmXNquSE6RFCmAxwVohwFCZSFuapVVFqnLdaLhjyk391qZzu3c7n6iLmVx8ENef3Z3TTh5iS9kn4qxK8Pyi";
const ATA_OWNER = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";
const ATA_EXPECTED = "Ae49HXtZFAZiJgF2NEQqw6uhLtRRThKPJUSMHEYUvfj";

function expectEq(actual: string, expected: string) {
  if (actual !== expected) throw new Error(`got ${actual}, expected ${expected}`);
  return actual;
}

const checks: { name: string; run: () => Promise<string> }[] = [
  {
    name: "Globals",
    run: async () => {
      const g = globalThis as any;
      const missing = [
        ["crypto.getRandomValues", typeof g.crypto?.getRandomValues],
        ["crypto.subtle.digest", typeof g.crypto?.subtle?.digest],
        ["TextEncoder", typeof g.TextEncoder],
        ["TextDecoder", typeof g.TextDecoder],
        ["URL", typeof g.URL],
        ["BigInt", typeof g.BigInt],
      ].filter(([, t]) => t !== "function");
      if (missing.length) throw new Error(`missing: ${missing.map(([n]) => n).join(", ")}`);
      return "all present";
    },
  },
  {
    name: "Generate keypair + sign + verify",
    run: async () => {
      const signer = await generateKeyPairSigner();
      const msg = getUtf8Encoder().encode("hello from solana swipe");
      const sig = await signBytes(signer.keyPair.privateKey, msg);
      const ok = await verifySignature(signer.keyPair.publicKey, sig, msg);
      if (!ok) throw new Error("signature did not verify");
      return signer.address;
    },
  },
  {
    name: "Seed → address matches native",
    run: async () => {
      const signer = await createKeyPairSignerFromPrivateKeyBytes(FIXED_SEED);
      return expectEq(signer.address, FIXED_ADDRESS);
    },
  },
  {
    name: "Deterministic signature matches native",
    run: async () => {
      const signer = await createKeyPairSignerFromPrivateKeyBytes(FIXED_SEED);
      const sig = await signBytes(signer.keyPair.privateKey, getUtf8Encoder().encode(FIXED_MESSAGE));
      return expectEq(getBase58Decoder().decode(sig), FIXED_SIGNATURE).slice(0, 16) + "…";
    },
  },
  {
    name: "USDC ATA derivation (SHA-256)",
    run: async () => {
      const enc = getAddressEncoder();
      const [ata] = await getProgramDerivedAddress({
        programAddress: address("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"),
        seeds: [
          enc.encode(address(ATA_OWNER)),
          enc.encode(address("TokenkegQfeZyiNwAJbNbGKPFXCWuBjf9Ss623VQ5DA")),
          enc.encode(address(USDC_MINT)),
        ],
      });
      return expectEq(ata, ATA_EXPECTED);
    },
  },
  {
    name: "Raw fetch to RPC",
    run: async () => {
      const res = await fetch(ENV.rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getSlot" }),
      });
      const json = await res.json();
      return `HTTP ${res.status}, slot ${json.result}`;
    },
  },
  {
    name: "Devnet RPC getLatestBlockhash",
    run: async () => {
      const { value } = await createSolanaRpc(ENV.rpcUrl).getLatestBlockhash().send();
      return `${value.blockhash.slice(0, 12)}… @ ${value.lastValidBlockHeight}`;
    },
  },
];

export async function runSelfTest(onResult?: (r: CheckResult) => void): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  for (const c of checks) {
    const t0 = Date.now();
    let r: CheckResult;
    try {
      const detail = await Promise.race([
        c.run(),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timed out after 10s")), 10_000)),
      ]);
      r = { name: c.name, ok: true, detail, ms: Date.now() - t0 };
    } catch (e: any) {
      r = { name: c.name, ok: false, detail: String(e?.message ?? e), ms: Date.now() - t0 };
    }
    console.log(`[selftest] ${r.ok ? "PASS" : "FAIL"} ${r.name} (${r.ms}ms): ${r.detail}`);
    results.push(r);
    onResult?.(r);
  }
  return results;
}
