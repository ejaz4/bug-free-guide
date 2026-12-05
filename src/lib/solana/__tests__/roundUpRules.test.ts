import { fromBaseUnits, isMerchantRequest, roundUpAmount, roundUpUsd } from "../roundUpRules";

describe("round-ups", () => {
  it("rounds a USDC bill up to the next whole dollar", () => {
    expect(roundUpAmount("4.3")).toBe("0.7");
    expect(roundUpAmount("12.99")).toBe("0.01");
    expect(roundUpAmount("3.456789")).toBe("0.543211");
    expect(roundUpAmount("0.000001")).toBe("0.999999");
  });

  it("has nothing to invest on whole amounts or under a cent", () => {
    expect(roundUpAmount("5")).toBeNull();
    expect(roundUpAmount("10.0")).toBeNull();
    expect(roundUpAmount("10.000000")).toBeNull();
    expect(roundUpAmount("4.995")).toBeNull();
  });

  it("rejects amounts USDC can't hold", () => {
    expect(() => roundUpAmount("1.0000001")).toThrow();
  });

  it("rounds a dollar value (e.g. a SOL bill) up to the next whole dollar", () => {
    expect(roundUpUsd(0.0599)).toBe("0.9401");
    expect(roundUpUsd(4.3)).toBe("0.7");
    expect(roundUpUsd(2)).toBeNull();
    expect(roundUpUsd(2.996)).toBeNull();
    expect(roundUpUsd(0)).toBeNull();
    expect(roundUpUsd(NaN)).toBeNull();
  });

  it("only rounds up merchant bills (they carry an order id)", () => {
    expect(isMerchantRequest({ memo: "ord_12" })).toBe(true);
    expect(isMerchantRequest({})).toBe(false);
    expect(isMerchantRequest({ memo: "" })).toBe(false);
  });

  it("formats base units", () => {
    expect(fromBaseUnits(700_000n, 6)).toBe("0.7");
    expect(fromBaseUnits(96_668n, 8)).toBe("0.00096668");
    expect(fromBaseUnits(5_000_000n, 6)).toBe("5");
    expect(fromBaseUnits(0n, 6)).toBe("0");
  });
});
