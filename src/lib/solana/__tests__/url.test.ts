import {
  PaymentUrlError,
  buildPaymentUrl,
  isBase58Pubkey,
  parsePaymentUrl,
  toBaseUnits,
} from "../url";

const RECIPIENT = "9C6hybhQ6Aycep9jaUnP6uL9ZYvDjUp1aSkFWPUFJtpj";
const USDC = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
const REFERENCE = "Ae49HXtZFAZiJgF2NEQqw6uhLtRRThKPJUSMHEYUvfj";
const REFERENCE_2 = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";

describe("isBase58Pubkey", () => {
  it("accepts real 32-byte keys", () => {
    for (const k of [RECIPIENT, USDC, REFERENCE, "11111111111111111111111111111111"]) {
      expect(isBase58Pubkey(k)).toBe(true);
    }
  });

  it("rejects non-base58, wrong length and wrong byte count", () => {
    expect(isBase58Pubkey("0OIl" + RECIPIENT.slice(4))).toBe(false);
    expect(isBase58Pubkey("abc")).toBe(false);
    expect(isBase58Pubkey(RECIPIENT + "1")).toBe(false); // 33 bytes
    expect(isBase58Pubkey("1".repeat(33))).toBe(false);
  });
});

describe("buildPaymentUrl", () => {
  it("builds the shared-contract URL in field order", () => {
    const url = buildPaymentUrl({
      recipient: RECIPIENT,
      amount: "4.5",
      splToken: USDC,
      reference: REFERENCE,
      label: "Coffee Cart",
      message: "Flat white",
      memo: "order-42",
    });
    expect(url).toBe(
      `solana:${RECIPIENT}?amount=4.5&spl-token=${USDC}&reference=${REFERENCE}` +
        `&label=Coffee%20Cart&message=Flat%20white&memo=order-42`,
    );
  });

  it("omits empty and undefined fields", () => {
    expect(buildPaymentUrl({ recipient: RECIPIENT })).toBe(`solana:${RECIPIENT}`);
    expect(buildPaymentUrl({ recipient: RECIPIENT, amount: "1", label: "", memo: undefined })).toBe(
      `solana:${RECIPIENT}?amount=1`,
    );
  });

  it("percent-encodes reserved and unicode characters", () => {
    const url = buildPaymentUrl({
      recipient: RECIPIENT,
      label: "Tom & Jerry's",
      message: "a=b?c#d/é ☕",
      memo: "100%+",
    });
    expect(url).toContain("label=Tom%20%26%20Jerry's");
    expect(url).toContain("message=a%3Db%3Fc%23d%2F%C3%A9%20%E2%98%95");
    expect(url).toContain("memo=100%25%2B");
  });

  it("rejects invalid recipient, amount, token and reference", () => {
    expect(() => buildPaymentUrl({ recipient: "nope" })).toThrow(PaymentUrlError);
    for (const amount of ["-1", "1e3", ".5", "1.", "0", "abc"]) {
      expect(() => buildPaymentUrl({ recipient: RECIPIENT, amount })).toThrow(PaymentUrlError);
    }
    expect(() => buildPaymentUrl({ recipient: RECIPIENT, splToken: "bad" })).toThrow(PaymentUrlError);
    expect(() => buildPaymentUrl({ recipient: RECIPIENT, reference: "bad" })).toThrow(PaymentUrlError);
  });
});

describe("parsePaymentUrl", () => {
  it("round-trips every field, including awkward characters", () => {
    const params = {
      recipient: RECIPIENT,
      amount: "0.000001",
      splToken: USDC,
      reference: REFERENCE,
      label: "Tom & Jerry's ☕",
      message: "a=b?c#d/é + more",
      memo: "100%+",
    };
    expect(parsePaymentUrl(buildPaymentUrl(params))).toEqual(params);
  });

  it("parses a minimal URL", () => {
    expect(parsePaymentUrl(`solana:${RECIPIENT}`)).toEqual({ recipient: RECIPIENT });
  });

  it("accepts + as space, upper-case scheme and surrounding whitespace", () => {
    const parsed = parsePaymentUrl(`  SOLANA:${RECIPIENT}?label=Coffee+Cart&message=Flat%20white \n`);
    expect(parsed.label).toBe("Coffee Cart");
    expect(parsed.message).toBe("Flat white");
  });

  it("takes the first of several references", () => {
    const parsed = parsePaymentUrl(`solana:${RECIPIENT}?reference=${REFERENCE}&reference=${REFERENCE_2}`);
    expect(parsed.reference).toBe(REFERENCE);
  });

  it("treats empty values as absent", () => {
    expect(parsePaymentUrl(`solana:${RECIPIENT}?amount=&label=&memo=`)).toEqual({ recipient: RECIPIENT });
  });

  it("rejects bad input", () => {
    const bad = [
      "",
      `bitcoin:${RECIPIENT}`,
      "solana:",
      "solana:notakey",
      `solana:${RECIPIENT}?amount=1e3`,
      `solana:${RECIPIENT}?amount=-2`,
      `solana:${RECIPIENT}?spl-token=xyz`,
      `solana:${RECIPIENT}?reference=${REFERENCE}&reference=bad`,
      "solana:https%3A%2F%2Fexample.com%2Fpay",
      "solana:https://example.com/pay",
    ];
    for (const url of bad) expect(() => parsePaymentUrl(url)).toThrow(PaymentUrlError);
  });
});

describe("toBaseUnits", () => {
  it("converts USDC amounts to 6-decimal base units", () => {
    expect(toBaseUnits("1", 6)).toBe(1_000_000n);
    expect(toBaseUnits("4.5", 6)).toBe(4_500_000n);
    expect(toBaseUnits("0.000001", 6)).toBe(1n);
    expect(toBaseUnits("123456.789", 6)).toBe(123_456_789_000n);
  });

  it("rejects too many decimals", () => {
    expect(() => toBaseUnits("0.0000001", 6)).toThrow(PaymentUrlError);
  });
});
