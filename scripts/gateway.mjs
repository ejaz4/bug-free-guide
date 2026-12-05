#!/usr/bin/env node
// One address for the app: proxies /api/invest/* to the stock desk and everything else
// (merchant API: /api/terminal, /api/confirm, /api/orders, the till page) to the merchant API.
// Zero dependencies.
//
//   node scripts/gateway.mjs                      (127.0.0.1:4000)
//   MERCHANT_URL=http://127.0.0.1:3000 DESK_URL=http://127.0.0.1:3001 GATEWAY_PORT=4000 node scripts/gateway.mjs
//
// Over Tailscale (works even where the laptop won't accept LAN connections):
//   tailscale serve --bg --http=4000 http://127.0.0.1:4000
// then in the app: Settings → Server → http://<laptop tailscale IP or name>:4000
import { request as httpRequest, createServer } from "node:http";

const PORT = Number(process.env.GATEWAY_PORT ?? 4000);
const HOST = process.env.GATEWAY_HOST ?? "127.0.0.1";
const MERCHANT = new URL(process.env.MERCHANT_URL ?? "http://127.0.0.1:3000");
const DESK = new URL(process.env.DESK_URL ?? "http://127.0.0.1:3001");

function forward(target, req, res) {
  const upstream = httpRequest(
    { hostname: target.hostname, port: target.port, path: req.url, method: req.method, headers: { ...req.headers, host: target.host } },
    (up) => {
      res.writeHead(up.statusCode ?? 502, up.headers);
      up.pipe(res);
    },
  );
  upstream.on("error", (e) => {
    res.writeHead(502, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: `upstream ${target.host} unreachable: ${e.message}` }));
  });
  req.pipe(upstream);
}

createServer((req, res) => {
  const path = (req.url ?? "/").split("?")[0];
  if (path === "/gateway/health") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ ok: true, merchant: MERCHANT.href, desk: DESK.href }));
  }
  forward(path.startsWith("/api/invest/") ? DESK : MERCHANT, req, res);
}).listen(PORT, HOST, () => {
  console.log(`gateway on http://${HOST}:${PORT}  →  merchant ${MERCHANT.href}  ·  desk (/api/invest) ${DESK.href}`);
});
