// Payer side: read a Solana Pay URL off the other phone's emulated tag.
// Pattern from zap-payments-cannes app/nfc/context.tsx (requestTechnology loop).
import NfcManager, { Ndef, NfcTech, type NdefRecord } from "react-native-nfc-manager";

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

function recordToString(r: NdefRecord): string | null {
  try {
    const payload = Uint8Array.from(r.payload as number[]);
    if (Ndef.isType(r, Ndef.TNF_WELL_KNOWN, Ndef.RTD_URI)) return Ndef.uri.decodePayload(payload);
    if (Ndef.isType(r, Ndef.TNF_WELL_KNOWN, Ndef.RTD_TEXT)) return Ndef.text.decodePayload(payload);
    if (r.tnf === Ndef.TNF_ABSOLUTE_URI) return Ndef.util.bytesToString(r.type as number[]);
  } catch {}
  return null;
}

/**
 * Wait for one tag and return every decodable NDEF string on it (URI and
 * Text records). Shared by readSolanaUrl and the transit reader below so
 * there's exactly one requestTechnology/getTag/cancelScan dance.
 */
async function readNdefStrings(alertMessage: string): Promise<string[]> {
  await ensureStarted();
  try {
    await NfcManager.requestTechnology(NfcTech.Ndef, { alertMessage });
    const tag = await NfcManager.getTag();
    return (tag?.ndefMessage ?? []).map(recordToString).filter(Boolean) as string[];
  } finally {
    cancelScan();
  }
}

/**
 * Wait for one tag and return the first `solana:` string on it.
 * Rejects when cancelled (cancelScan) or if the tag has no Solana Pay URL.
 */
export async function readSolanaUrl(): Promise<string> {
  const strings = await readNdefStrings("Hold near the other phone");
  const url = strings.find((s) => /^solana:/i.test(s.trim()));
  if (!url) throw new Error(strings.length ? "That tag isn't a Solana Pay request." : "Empty tag.");
  return url.trim();
}

/**
 * Wait for one tag and return the first `{...}`-looking JSON string on it —
 * used for lib/transit/protocol.ts messages, which ride in an NDEF Text
 * record rather than a URI record. Caller still runs it through
 * decodeMessage to validate shape/version/expiry.
 */
export async function readTransitPayload(alertMessage = "Hold near the other phone"): Promise<string> {
  const strings = await readNdefStrings(alertMessage);
  const json = strings.find((s) => s.trim().startsWith("{"));
  if (!json) throw new Error(strings.length ? "That tag isn't a transit message." : "Empty tag.");
  return json.trim();
}
