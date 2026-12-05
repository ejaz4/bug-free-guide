import "react-native-get-random-values";
import {
  ProtocolError,
  buildCharge,
  buildCredential,
  buildReceipt,
  createNonceLedger,
  decodeMessage,
  encodeMessage,
} from "../protocol";

const RIDER = "9C6hybhQ6Aycep9jaUnP6uL9ZYvDjUp1aSkFWPUFJtpj";
const OPERATOR = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";

describe("credential / charge / receipt roundtrip", () => {
  it("encodes and decodes a credential", () => {
    const msg = buildCredential(RIDER);
    const decoded = decodeMessage(encodeMessage(msg));
    expect(decoded).toEqual(msg);
  });

  it("encodes and decodes a charge", () => {
    const msg = buildCharge({
      chargeId: "abc123",
      lamports: 1_500_000,
      operator: OPERATOR,
      entryStation: "kgx",
      exitStation: "cwf",
    });
    const decoded = decodeMessage(encodeMessage(msg));
    expect(decoded).toEqual(msg);
  });

  it("encodes and decodes a receipt", () => {
    const msg = buildReceipt({ chargeId: "abc123", signature: "sig" });
    const decoded = decodeMessage(encodeMessage(msg));
    expect(decoded).toEqual(msg);
  });
});

describe("decodeMessage validation", () => {
  it("rejects non-JSON", () => {
    expect(() => decodeMessage("not json")).toThrow(ProtocolError);
  });

  it("rejects an unknown kind", () => {
    const raw = JSON.stringify({ v: 1, kind: "mystery", nonce: "n", ts: Date.now() });
    expect(() => decodeMessage(raw)).toThrow(/Unknown message kind/);
  });

  it("rejects a version mismatch", () => {
    const raw = JSON.stringify({ v: 99, kind: "credential", nonce: "n", ts: Date.now(), rider: RIDER });
    expect(() => decodeMessage(raw)).toThrow(/version/);
  });

  it("rejects an expired message", () => {
    const old = Date.now() - 10 * 60 * 1000;
    const raw = JSON.stringify({ v: 1, kind: "credential", nonce: "n", ts: old, rider: RIDER });
    expect(() => decodeMessage(raw)).toThrow(/expired/);
  });

  it("rejects a charge with a non-integer fare", () => {
    const raw = JSON.stringify({
      v: 1,
      kind: "charge",
      nonce: "n",
      ts: Date.now(),
      chargeId: "c1",
      lamports: 1.5,
      operator: OPERATOR,
      entryStation: "kgx",
      exitStation: "cwf",
    });
    expect(() => decodeMessage(raw)).toThrow(/integer/);
  });
});

describe("createNonceLedger", () => {
  it("admits a nonce once and rejects repeats", () => {
    const ledger = createNonceLedger();
    expect(ledger.admit("n1")).toBe(true);
    expect(ledger.admit("n1")).toBe(false);
    expect(ledger.admit("n2")).toBe(true);
  });

  it("evicts the oldest entry once maxSize is exceeded", () => {
    const ledger = createNonceLedger(2);
    ledger.admit("n1");
    ledger.admit("n2");
    ledger.admit("n3"); // evicts n1
    expect(ledger.admit("n1")).toBe(true);
  });
});
