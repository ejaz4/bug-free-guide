// Speech to text: browser audio blob -> ElevenLabs Scribe -> {text}
import { json } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return json({ error: "ELEVENLABS_API_KEY is not set" }, 501);
  const file = (await req.formData()).get("file");
  if (!file || typeof file === "string") return json({ error: "send the recording as form field 'file'" }, 400);

  const fd = new FormData();
  fd.append("model_id", process.env.ELEVENLABS_STT_MODEL ?? "scribe_v3");
  fd.append("tag_audio_events", "false");
  fd.append("file", file, file.name || "speech.webm");
  const r = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
    method: "POST",
    headers: { "xi-api-key": key },
    body: fd,
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) return json({ error: body?.detail?.message ?? body?.detail ?? `ElevenLabs STT HTTP ${r.status}` }, 502);
  return json({ text: String(body.text ?? "").trim() });
}
