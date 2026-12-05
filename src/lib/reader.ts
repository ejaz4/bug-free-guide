// Payer side: read the receiver's emulated tag and write the reply back.
import NfcManager, { Ndef, NfcTech, type NdefRecord } from "react-native-nfc-manager";
import {
  decode,
  encode,
  type PaymentRequest,
  type PaymentResponse,
  type SwipeMessage,
} from "./protocol";

let startPromise: Promise<void> | null = null;

function ensureStarted() {
  if (!startPromise) {
    startPromise = NfcManager.start();
    startPromise.catch(() => {
      startPromise = null;
    });
  }
  return startPromise;
}

export type NfcState = "unsupported" | "disabled" | "ready";

export async function getNfcState(): Promise<NfcState> {
  try {
    if (!(await NfcManager.isSupported())) return "unsupported";
    await ensureStarted();
    return (await NfcManager.isEnabled()) ? "ready" : "disabled";
  } catch {
    return "unsupported";
  }
}

export function openNfcSettings() {
  NfcManager.goToNfcSetting().catch(() => {});
}

export function cancelScan() {
  NfcManager.cancelTechnologyRequest().catch(() => {});
}

async function withNdefTag<T>(fn: () => Promise<T>): Promise<T> {
  await ensureStarted();
  try {
    await NfcManager.requestTechnology(NfcTech.Ndef, {
      alertMessage: "Hold near the other phone",
    });
    return await fn();
  } finally {
    cancelScan();
  }
}

function isTextRecord(r: NdefRecord) {
  return Ndef.isType(r, Ndef.TNF_WELL_KNOWN, Ndef.RTD_TEXT);
}

async function readMessage(): Promise<{ raw: string; msg: SwipeMessage | null }> {
  const tag = await NfcManager.getTag();
  const record = tag?.ndefMessage?.find(isTextRecord);
  if (!record) throw new Error("No NDEF text record on that tag.");
  const raw = Ndef.text.decodePayload(Uint8Array.from(record.payload));
  return { raw, msg: decode(raw) };
}

/** Tap 1: read the payment request off the receiver. */
export function scanRequest(): Promise<{ raw: string; request: PaymentRequest }> {
  return withNdefTag(async () => {
    const { raw, msg } = await readMessage();
    if (msg?.kind !== "swipe.req") throw new Error("That tag isn't a Solana Swipe payment request.");
    return { raw, request: msg };
  });
}

/**
 * Tap 2: re-read to make sure it's the same request, then overwrite the tag
 * with our response. The receiver sees it as HCE_STATE_WRITE_FULL.
 */
export function sendResponse(response: PaymentResponse): Promise<{ raw: string }> {
  return withNdefTag(async () => {
    const { msg } = await readMessage();
    const raw = encode(response);

    // A retried tap after a write that actually landed — nothing left to do.
    if (msg?.kind === "swipe.res" && msg.id === response.id) return { raw };

    if (msg?.kind !== "swipe.req") throw new Error("That tag isn't a Solana Swipe payment request.");
    if (msg.id !== response.id) {
      throw new Error("This is a different payment request. Tap the same phone again.");
    }

    await NfcManager.ndefHandler.writeNdefMessage(Ndef.encodeMessage([Ndef.textRecord(raw)]));
    return { raw };
  });
}
