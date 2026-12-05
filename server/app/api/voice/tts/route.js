// Text to speech: {text} -> ElevenLabs -> audio/mpeg
import { json } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return json({ error: "ELEVENLABS_API_KEY is not set" }, 501);
  const { text } = await req.json().catch(() => ({}));
  if (!text) return json({ error: "text is required" }, 400);

  const voice = process.env.ELEVENLABS_VOICE_ID ?? "JBFqnCBsd6RMkjVDRZzb";
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key, "content-type": "application/json", accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: process.env.ELEVENLABS_TTS_MODEL ?? "eleven_flash_v2_5" }),
  });
  if (!r.ok) return json({ error: `ElevenLabs TTS HTTP ${r.status}: ${(await r.text()).slice(0, 200)}` }, 502);
  return new Response(r.body, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
}
