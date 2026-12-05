#!/usr/bin/env node
// Stand-in for the merchant API until the real one lands. Same contract:
//   GET  /api/terminal/:id/next   -> {id, url, amount, label, message, memo, reference} | 204
//   POST /api/confirm {reference} -> {status: "pending"|"paid"|"expired", signature?, payer?}
// Dev helpers (not part of the contract):
//   GET  /                         -> tiny "till" page to create a bill of items
//   POST /api/dev/order {terminalId?, items:[{name, price}] | amount, label?, message?}
//   POST /api/dev/pay {reference}  -> mark paid now
//   POST /api/tts {text}           -> audio/mpeg (ElevenLabs text-to-speech; 501 if no API key)
//   POST /api/stt <audio bytes>    -> {text} (ElevenLabs speech-to-text; 501 if no API key)
//
// Orders auto-pay 8s after the first /api/confirm poll (set AUTO_PAY_MS=0 to disable)
// and expire after 2 minutes.
//
//   node scripts/mock-api.mjs                 (port 3000)
//   MERCHANT_WALLET=<base58> PORT=3000 node scripts/mock-api.mjs
//   adb reverse tcp:3000 tcp:3000
//
// Voice (optional): ELEVENLABS_API_KEY in .env (see `npx @elevenlabs/cli onboard init`).
// The key stays on this machine — the app never sees it, only this server's /api/tts.
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";

// Pre-made voice usable on a free ElevenLabs plan ("George"). Voice-library
// voices need a paid plan and 402 on a free one — don't swap this for one
// without checking the account's plan first.
const VOICE_ID = process.env.ELEVENLABS_VOICE_ID ?? "JBFqnCBsd6RMkjVDRZzb";
const elevenlabs = process.env.ELEVENLABS_API_KEY ? new ElevenLabsClient() : null;

const PORT = Number(process.env.PORT ?? 3000);
const WALLET = process.env.MERCHANT_WALLET ?? "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";
const USDC = "4zMMC9srtvSgNQmYPr2qdMvYVGGvLksXS98SByr8Xn9S";
const AUTO_PAY_MS = Number(process.env.AUTO_PAY_MS ?? 8000);
const EXPIRE_MS = 120_000;

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function base58(bytes) {
  let n = BigInt("0x" + Buffer.from(bytes).toString("hex"));
  let out = "";
  while (n > 0n) {
    out = ALPHABET[Number(n % 58n)] + out;
    n /= 58n;
  }
  for (const b of bytes) {
    if (b !== 0) break;
    out = "1" + out;
  }
  return out;
}

/** @type {Map<string, any>} reference -> order */
const orders = new Map();
let seq = 1;

function createOrder({ terminalId = "T1", items, amount, label = "Solana Swipe Café", message }) {
  if (Array.isArray(items) && items.length) {
    amount = items.reduce((s, i) => s + Number(i.price) * (Number(i.qty) || 1), 0);
    message ??= items.map((i) => `${Number(i.qty) > 1 ? `${i.qty}× ` : ""}${i.name}`).join(", ");
  }
  amount = String(Math.round(Number(amount) * 1e6) / 1e6);
  if (!(Number(amount) > 0)) throw new Error("amount must be > 0");
  const id = `ord_${seq++}`;
  const reference = base58(randomBytes(32));
  const q = [
    ["amount", amount],
    ["spl-token", USDC],
    ["reference", reference],
    ["label", label],
    ["message", message],
    ["memo", id],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
  const order = {
    id,
    terminalId,
    url: `solana:${WALLET}?${q}`,
    amount,
    label,
    message,
    memo: id,
    reference,
    status: "pending",
    createdAt: Date.now(),
    firstConfirmAt: null,
  };
  orders.set(reference, order);
  console.log(`[order] ${id} ${terminalId} £${amount} ${message ?? ""}`);
  return order;
}

function publicOrder(o) {
  const { id, url, amount, label, message, memo, reference } = o;
  return { id, url, amount, label, message, memo, reference };
}

function refresh(o) {
  if (o.status === "pending" && Date.now() - o.createdAt > EXPIRE_MS) o.status = "expired";
  if (o.status === "pending" && AUTO_PAY_MS > 0 && o.firstConfirmAt && Date.now() - o.firstConfirmAt > AUTO_PAY_MS) {
    o.status = "paid";
    o.signature = base58(randomBytes(64));
    o.payer = base58(randomBytes(32));
    console.log(`[paid]  ${o.id} (auto)`);
  }
  return o;
}

const json = (res, code, body) => {
  res.writeHead(code, { "content-type": "application/json", "access-control-allow-origin": "*" });
  res.end(body === undefined ? "" : JSON.stringify(body));
};

const readBody = (req) =>
  new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
  });

const TILL_HTML = `<!doctype html><meta name=viewport content="width=device-width,initial-scale=1">
<title>Mock till</title><style>body{font:16px system-ui;background:#0b0b0f;color:#f5f5f7;max-width:480px;margin:40px auto;padding:0 16px}
input,button{font:inherit;padding:10px;border-radius:10px;border:1px solid #2a2a35;background:#16161d;color:inherit}
button{background:#14f195;color:#04110b;font-weight:700;border:0;cursor:pointer}.row{display:flex;gap:8px;margin:6px 0}</style>
<h2>Mock till · bill of items</h2><div id=items></div>
<div class=row><button type=button onclick=add()>+ item</button></div>
<div class=row><input id=t value=T1 size=4><button onclick=send()>Send to terminal</button></div><pre id=out></pre>
<script>
const items=document.getElementById('items');
function add(n='Flat white',p='3.20'){const d=document.createElement('div');d.className='row';d.innerHTML='<input placeholder=Item value="'+n+'"><input placeholder=Price size=6 value="'+p+'"><input placeholder=Qty size=2 value=1>';items.append(d)}
add();add('Croissant','2.50');
async function send(){const list=[...items.children].map(r=>{const [n,p,q]=r.querySelectorAll('input');return{name:n.value,price:p.value,qty:q.value}}).filter(i=>i.name&&Number(i.price)>0);
const r=await fetch('/api/dev/order',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({terminalId:document.getElementById('t').value,items:list})});document.getElementById('out').textContent=JSON.stringify(await r.json(),null,2)}
</script>`;

createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  try {
    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(200, { "content-type": "text/html" });
      return res.end(TILL_HTML);
    }
    const next = url.pathname.match(/^\/api\/terminal\/([^/]+)\/next$/);
    if (req.method === "GET" && next) {
      const tid = decodeURIComponent(next[1]);
      const o = [...orders.values()].map(refresh).find((o) => o.terminalId === tid && o.status === "pending");
      return o ? json(res, 200, publicOrder(o)) : json(res, 204);
    }
    if (req.method === "POST" && url.pathname === "/api/confirm") {
      const { reference } = await readBody(req);
      const o = orders.get(reference);
      if (!o) return json(res, 404, { error: "unknown reference" });
      o.firstConfirmAt ??= Date.now();
      refresh(o);
      return json(res, 200, { status: o.status, signature: o.signature, payer: o.payer });
    }
    if (req.method === "POST" && url.pathname === "/api/dev/order") {
      return json(res, 201, publicOrder(createOrder(await readBody(req))));
    }
    if (req.method === "POST" && url.pathname === "/api/dev/pay") {
      const o = orders.get((await readBody(req)).reference);
      if (!o) return json(res, 404, { error: "unknown reference" });
      Object.assign(o, { status: "paid", signature: base58(randomBytes(64)), payer: base58(randomBytes(32)) });
      console.log(`[paid]  ${o.id} (manual)`);
      return json(res, 200, { status: o.status });
    }
    if (req.method === "POST" && url.pathname === "/api/tts") {
      if (!elevenlabs) return json(res, 501, { error: "ELEVENLABS_API_KEY not set on this server" });
      const { text } = await readBody(req);
      if (typeof text !== "string" || !text.trim()) return json(res, 400, { error: "text is required" });
      const stream = await elevenlabs.textToSpeech.convert(VOICE_ID, {
        text: text.slice(0, 500),
        modelId: "eleven_flash_v2_5",
        outputFormat: "mp3_44100_128",
      });
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const audio = Buffer.concat(chunks.map((c) => Buffer.from(c)));
      res.writeHead(200, {
        "content-type": "audio/mpeg",
        "content-length": audio.length,
        "access-control-allow-origin": "*",
      });
      return res.end(audio);
    }
    if (req.method === "POST" && url.pathname === "/api/stt") {
      if (!elevenlabs) return json(res, 501, { error: "ELEVENLABS_API_KEY not set on this server" });
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const audio = Buffer.concat(chunks);
      if (!audio.length) return json(res, 400, { error: "no audio in request body" });
      const file = new File([audio], "clip.m4a", { type: req.headers["content-type"] || "audio/m4a" });
      const result = await elevenlabs.speechToText.convert({ file, modelId: "scribe_v3" });
      return json(res, 200, { text: result.text });
    }
    json(res, 404, { error: "not found" });
  } catch (e) {
    json(res, 400, { error: String(e?.message ?? e) });
  }
}).listen(PORT, () => {
  console.log(`mock merchant API on http://localhost:${PORT}  (till: http://localhost:${PORT}/)`);
  console.log(`merchant wallet ${WALLET}; auto-pay ${AUTO_PAY_MS}ms after first confirm`);
});
