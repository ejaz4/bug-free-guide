/**
 * Voice in and out via the merchant API server (scripts/mock-api.mjs),
 * which proxies ElevenLabs:
 *  - speak(text)        -> /api/tts, plays the result (payment confirmations)
 *  - transcribe(fileUri) -> /api/stt, returns the transcript (merchant till voice input)
 *
 * The ElevenLabs API key lives only on that server (see scripts/mock-api.mjs
 * and its .env) — it never ships in this app. If the server has no key
 * configured, or isn't reachable, both just no-op; callers treat voice as a
 * nice-to-have, not something payments depend on.
 */
import { createAudioPlayer } from "expo-audio";
import * as FileSystem from "expo-file-system/legacy";
import { getSettings } from "./store";

let speaking: Promise<void> | null = null;

/**
 * Speak `text` through the configured merchant API's /api/tts. Fire-and-forget:
 * never throws, and a second call while one is still playing is dropped
 * rather than queued (a payment confirmation voiceover doesn't need to be
 * gapless, just not overlapping).
 */
export function speak(text: string): void {
  if (speaking) return;
  speaking = speakNow(text).finally(() => {
    speaking = null;
  });
}

async function speakNow(text: string) {
  try {
    const apiUrl = getSettings().apiUrl;
    const res = await fetch(`${apiUrl}/api/tts`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) return; // no key configured, server down, etc. — silently skip

    const path = `${FileSystem.cacheDirectory}voice-${Date.now()}.mp3`;
    const base64 = arrayBufferToBase64(await res.arrayBuffer());
    await FileSystem.writeAsStringAsync(path, base64, { encoding: FileSystem.EncodingType.Base64 });

    const player = createAudioPlayer({ uri: path });
    player.play();
    await new Promise<void>((resolve) => {
      player.addListener("playbackStatusUpdate", (status) => {
        if (status.didJustFinish) resolve();
      });
    });
    player.release();
    FileSystem.deleteAsync(path, { idempotent: true }).catch(() => {});
  } catch {
    // Voice is a nice-to-have; never let it surface as a user-facing error.
  }
}

/**
 * Transcribe a recorded clip (a local file:// uri, e.g. AudioRecorder.uri)
 * via the merchant API's /api/stt. Returns null — never throws — if the
 * server has no ElevenLabs key configured, isn't reachable, or the clip
 * didn't transcribe to anything.
 */
export async function transcribe(fileUri: string): Promise<string | null> {
  try {
    const apiUrl = getSettings().apiUrl;
    const audio = await (await fetch(fileUri)).blob();
    const res = await fetch(`${apiUrl}/api/stt`, {
      method: "POST",
      headers: { "content-type": audio.type || "audio/m4a" },
      body: audio,
    });
    if (!res.ok) return null;
    const { text } = (await res.json()) as { text?: string };
    return text?.trim() || null;
  } catch {
    return null;
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}
