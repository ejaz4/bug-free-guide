# Solana Swipe EPOS

Scrappy Next.js till + voice-ordering kiosk that drives the app's merchant terminal.

```bash
cd server && npm install
cp .env.example .env.local   # add ELEVENLABS_API_KEY + OPENROUTER_API_KEY
npm run dev                  # http://localhost:4100
adb reverse tcp:3000 tcp:4100   # app's default API (localhost:3000) -> EPOS
```

On the phone open **Settings → Merchant terminal** (or `adb shell am start -a android.intent.action.VIEW -d solanaswipe://terminal`).

- `/` till: tap items, **Charge on phone**; the bill appears on terminal `T1`, the EPOS shows sending → on the phone → paid. Cancel / Mark paid from the EPOS.
- `/order` voice kiosk: greets, listens (ElevenLabs Scribe), and an agent (LLM via OpenRouter, tool calling) edits the cart with `add_item` / `set_quantity` / `remove_item` / `clear_cart` and answers through ElevenLabs. The screen shows the cart as it builds and only the kiosk's latest line, no transcript. When the customer says they're done, the agent calls `send_to_terminal` and the bill goes to the phone (`POST /api/voice/agent`). Without keys it uses the browser's speech + a keyword parser.

Implements the app's contract: `GET /api/terminal/:id/next`, `POST /api/confirm`.

It also runs the round-up **stock desk** in-process (`/api/invest/stocks|quote|fill`): it loads
`../scripts/stock-desk.mjs` at runtime with the same key and mints (`scripts/.stock-desk.json`), so
the app finds the merchant API and the desk at one address and there's no separate desk or gateway
to run. The desk needs ~0.01 devnet SOL once (its address is in the server log and in
`/api/invest/stocks`). Don't also run `node scripts/stock-desk.mjs`: two desks setting up at once
would each create their own mints. Payments are confirmed on devnet by reference (USDC to the merchant wallet, set in "Edit menu & merchant"). State is in memory.

## Demo setup: Cloudflare tunnel (works from any network)

Two terminals on the EPOS machine:

```bash
npm run dev       # EPOS on localhost:4100
npm run tunnel    # named tunnel "solana-swipe-epos" -> https://merchant.ceccun.cloud
```

- **Phone** (any network, no USB): Settings → Terminal setup → Merchant API URL =
  `https://merchant.ceccun.cloud` → Save, then Open merchant terminal.
- **Kiosk** (any device/browser): `https://merchant.ceccun.cloud/order`. HTTPS, so the mic works.
- Till: `https://merchant.ceccun.cloud/` or `http://localhost:4100/`.
- The tunnel only makes outbound connections (HTTP/2 on 443), so managed-laptop firewalls
  and networks that block UDP are fine. Credentials: `~/.cloudflared/a2b73ada-….json`.
- No domain? `npm run tunnel:quick` gives a random `*.trycloudflare.com` URL (changes each run).
- `PUBLIC_URL` in `.env.local` is what the till shows as the phone's address.

The EPOS has no login: anyone with the URL can use the till, change the merchant wallet, and
spend the ElevenLabs/OpenRouter credits. Stop the tunnel when you're not demoing.

ElevenLabs keys need the `speech_to_text` and `text_to_speech` permissions. Without one, the
kiosk falls back to the browser's recogniser / voice for that half.
