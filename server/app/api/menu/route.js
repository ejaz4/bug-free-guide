// Menu + merchant settings, and which voice services have keys.
import { networkInterfaces } from "node:os";
import { db, json } from "@/lib/store";

// The address a phone should use: PUBLIC_URL (the named tunnel), else the Cloudflare quick tunnel if `npm run tunnel` is up
// (cloudflared reports its hostname on the metrics port), else the Tailscale IP, else the LAN IP.
async function phoneUrl() {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL;
  try {
    const r = await fetch("http://localhost:4101/quicktunnel", { signal: AbortSignal.timeout(400) });
    const { hostname } = await r.json();
    if (hostname) return `https://${hostname}`;
  } catch {}
  const ips = Object.values(networkInterfaces()).flat().filter((i) => i?.family === "IPv4" && !i.internal).map((i) => i.address);
  const ts = ips.find((ip) => { const [a, b] = ip.split(".").map(Number); return a === 100 && b >= 64 && b <= 127; });
  const ip = ts ?? ips[0];
  return ip ? `http://${ip}:${process.env.PORT ?? 4100}` : null;
}

export const dynamic = "force-dynamic";

// stt/tts start as "key present"; the kiosk switches one off if ElevenLabs refuses it.
const voice = () => ({
  stt: Boolean(process.env.ELEVENLABS_API_KEY),
  tts: Boolean(process.env.ELEVENLABS_API_KEY),
  llm: Boolean(process.env.OPENROUTER_API_KEY),
});

export async function GET() {
  return json({ menu: db.menu, settings: db.settings, voice: voice(), phoneUrl: await phoneUrl() });
}

export async function PUT(req) {
  const { menu, settings } = await req.json().catch(() => ({}));
  if (Array.isArray(menu)) {
    db.menu = menu
      .filter((m) => m?.name && Number(m.price) > 0)
      .map((m) => ({
        id: m.id || m.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
        name: String(m.name),
        price: Math.round(Number(m.price) * 100) / 100,
        cat: m.cat || "Other",
      }));
  }
  if (settings) {
    for (const k of ["wallet", "label", "terminalId"]) if (settings[k]) db.settings[k] = String(settings[k]).trim();
    if (settings.currency === "SOL" || settings.currency === "USDC") db.settings.currency = settings.currency;
  }
  return json({ menu: db.menu, settings: db.settings, voice: voice() });
}
