import { generatePhrase, isValidPhrase, normalisePhrase, parsePrivateKey, seedFromPhrase } from "../keys";

// Reference values from bip39 + ed25519-hd-key (the derivation Phantom / Solflare use).
const PHRASE = "neither lonely flavor argue grass remind eye tag avocado spot unusual intact";
const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");

describe("recovery phrases", () => {
  it("derives m/44'/501'/n'/0' like other Solana wallets", async () => {
    expect(hex(await seedFromPhrase(PHRASE, 0))).toBe("95756468025e5f69cf191815b443d5aedf7f6d613ef729b3e2a3031fd7aa4f31");
    expect(hex(await seedFromPhrase(PHRASE, 1))).toBe("f9fad078ccaaf271c2c46e98ea7af7f1b2924bbf32ec583481bea8a205037de8");
  });

  it("accepts messy pasted phrases", async () => {
    const messy = `  Neither LONELY flavor,\nargue grass remind eye tag avocado spot unusual intact. `;
    expect(isValidPhrase(messy)).toBe(true);
    expect(normalisePhrase(messy)).toBe(PHRASE);
    expect(hex(await seedFromPhrase(messy, 0))).toBe(hex(await seedFromPhrase(PHRASE, 0)));
  });

  it("rejects bad phrases", () => {
    expect(isValidPhrase("neither lonely flavor")).toBe(false);
    expect(isValidPhrase(PHRASE.replace("intact", "zebra"))).toBe(false); // bad checksum
  });

  it("generates valid 12-word phrases", () => {
    const p = generatePhrase();
    expect(p.split(" ")).toHaveLength(12);
    expect(isValidPhrase(p)).toBe(true);
  });
});

describe("private key import", () => {
  const seed = Uint8Array.from({ length: 32 }, (_, i) => i + 1);
  const pub = Uint8Array.from({ length: 32 }, (_, i) => 200 - i);
  const full = new Uint8Array([...seed, ...pub]);

  it("reads a Solana CLI JSON keypair", () => {
    const r = parsePrivateKey(JSON.stringify(Array.from(full)));
    expect(hex(r.seed)).toBe(hex(seed));
    expect(hex(r.publicKey!)).toBe(hex(pub));
  });

  it("reads a base58 64-byte secret key (Phantom export)", () => {
    // base58-encode `full`
    const ALPHA = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
    let n = BigInt("0x" + hex(full));
    let s = "";
    while (n > 0n) {
      s = ALPHA[Number(n % 58n)] + s;
      n /= 58n;
    }
    const r = parsePrivateKey(s);
    expect(hex(r.seed)).toBe(hex(seed));
  });

  it("refuses a wallet address pasted as a key", () => {
    expect(() => parsePrivateKey("9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM")).toThrow(/wallet address/);
  });

  it("rejects junk", () => {
    expect(() => parsePrivateKey("hello world")).toThrow();
    expect(() => parsePrivateKey("[1,2,3]")).toThrow();
  });
});
