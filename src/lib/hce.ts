// Broadcast side: emulate an NFC Forum Type 4 tag holding one NDEF URI record
// (the Solana Pay URL). Read-only; payment confirmation comes from chain/API.
// Pattern from zap-payments-cannes app/merchant/checkout.tsx.
import { Platform } from "react-native";
import type { HCESession as HCESessionT } from "react-native-hce";

type HceModule = typeof import("react-native-hce");

// HCE is Android-only; guard the require so other platforms still bundle.
let hce: HceModule | null = null;
if (Platform.OS === "android") {
  try {
    hce = require("react-native-hce");
  } catch (e) {
    console.warn("[hce] react-native-hce not linked — use a dev build (npx expo run:android)", e);
  }
}

export const hceAvailable = hce !== null;

export type HceEvent = { type: "connected" } | { type: "disconnected" } | { type: "read" };

let handler: ((e: HceEvent) => void) | null = null;
let sessionPromise: Promise<HCESessionT> | null = null;

// HCESession is a singleton and its on() cancel function clears the wrong
// slot (uses push()'s return value as the index), so listeners can't be
// removed reliably. Attach them exactly once and route to the current handler.
function getSession(): Promise<HCESessionT> {
  if (!hce) return Promise.reject(new Error("NFC broadcast needs an Android dev build."));
  if (!sessionPromise) {
    const { HCESession } = hce;
    sessionPromise = HCESession.getInstance().then((session) => {
      const E = HCESession.Events;
      session.on(E.HCE_STATE_CONNECTED, () => handler?.({ type: "connected" }));
      session.on(E.HCE_STATE_DISCONNECTED, () => handler?.({ type: "disconnected" }));
      session.on(E.HCE_STATE_READ, () => handler?.({ type: "read" }));
      return session;
    });
    sessionPromise.catch(() => {
      sessionPromise = null;
    });
  }
  return sessionPromise;
}

/** Start (or switch) broadcasting `url` as an NDEF URI record. */
export async function startBroadcast(url: string, onEvent?: (e: HceEvent) => void) {
  await startBroadcastContent(url, "url", onEvent);
}

/**
 * Start (or switch) broadcasting arbitrary `text` as an NDEF Text record.
 * Used by the transit demo, whose protocol messages (lib/transit/protocol.ts)
 * are JSON, not URLs.
 */
export async function startBroadcastText(text: string, onEvent?: (e: HceEvent) => void) {
  await startBroadcastContent(text, "text", onEvent);
}

async function startBroadcastContent(content: string, kind: "url" | "text", onEvent?: (e: HceEvent) => void) {
  const session = await getSession();
  const { NFCTagType4, NFCTagType4NDEFContentType } = hce!;
  handler = onEvent ?? null;
  const type = kind === "url" ? NFCTagType4NDEFContentType.URL : NFCTagType4NDEFContentType.Text;
  await session.setApplication(new NFCTagType4({ type, content, writable: false }));
  if (!session.enabled) await session.setEnabled(true);
}

export async function stopBroadcast() {
  handler = null;
  if (!sessionPromise) return;
  try {
    const session = await sessionPromise;
    if (session.enabled) await session.setEnabled(false);
  } catch (e) {
    console.warn("[hce] stop failed", e);
  }
}
