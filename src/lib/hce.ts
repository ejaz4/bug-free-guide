// Receiver side: emulate an NFC Forum Type 4 tag holding one NDEF Text record
// that the payer's phone can read and overwrite with its reply.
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

export type HceEvent =
  | { type: "connected" }
  | { type: "disconnected" }
  | { type: "read" }
  | { type: "write"; text: string };

let handler: ((e: HceEvent) => void) | null = null;
let sessionPromise: Promise<HCESessionT> | null = null;

// HCESession is a singleton and its on() cancel function clears the wrong
// slot (it uses push()'s return value as the index), so listeners can't be
// removed reliably. Attach them exactly once and route to the current handler.
function getSession(): Promise<HCESessionT> {
  if (!hce) return Promise.reject(new Error("HCE needs an Android dev build (npx expo run:android)."));
  if (!sessionPromise) {
    const { HCESession } = hce;
    sessionPromise = HCESession.getInstance().then((session) => {
      const E = HCESession.Events;
      session.on(E.HCE_STATE_CONNECTED, () => handler?.({ type: "connected" }));
      session.on(E.HCE_STATE_DISCONNECTED, () => handler?.({ type: "disconnected" }));
      session.on(E.HCE_STATE_READ, () => handler?.({ type: "read" }));
      // WRITE_FULL fires once the reader has written a complete NDEF message;
      // the library re-syncs session.application from native before calling us.
      session.on(E.HCE_STATE_WRITE_FULL, () => {
        const app = session.application as { content?: { content?: string } } | null;
        handler?.({ type: "write", text: app?.content?.content ?? "" });
      });
      return session;
    });
    sessionPromise.catch(() => {
      sessionPromise = null;
    });
  }
  return sessionPromise;
}

/** Start (or replace) the emulated tag content and begin answering readers. */
export async function startEmulating(text: string, onEvent: (e: HceEvent) => void) {
  const session = await getSession();
  const { NFCTagType4, NFCTagType4NDEFContentType } = hce!;
  handler = onEvent;
  await session.setApplication(
    new NFCTagType4({ type: NFCTagType4NDEFContentType.Text, content: text, writable: true }),
  );
  if (!session.enabled) await session.setEnabled(true);
}

/** Swap the tag content without touching the handler (e.g. restore after a bad write). */
export async function setTagText(text: string) {
  const session = await getSession();
  const { NFCTagType4, NFCTagType4NDEFContentType } = hce!;
  await session.setApplication(
    new NFCTagType4({ type: NFCTagType4NDEFContentType.Text, content: text, writable: true }),
  );
}

export async function stopEmulating() {
  handler = null;
  if (!sessionPromise) return;
  try {
    const session = await sessionPromise;
    await session.setEnabled(false);
  } catch (e) {
    console.warn("[hce] stop failed", e);
  }
}
