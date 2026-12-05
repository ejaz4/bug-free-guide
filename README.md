<p align="center">
  <img src="docs/brand/readme-banner.svg" alt="Solana Swipe. Contactless, on Solana." width="100%">
</p>

<p align="center">
  <img alt="Android" src="https://img.shields.io/badge/platform-Android-14F195?style=flat-square&labelColor=1C1B21">
  <img alt="Solana devnet" src="https://img.shields.io/badge/Solana-devnet-9945FF?style=flat-square&labelColor=1C1B21">
  <img alt="Expo SDK 54" src="https://img.shields.io/badge/Expo-SDK%2054-ECE9F1?style=flat-square&labelColor=1C1B21">
  <img alt="Solana Pay" src="https://img.shields.io/badge/standard-Solana%20Pay-3ED6C0?style=flat-square&labelColor=1C1B21">
</p>

<h3 align="center">Pay someone by holding your phone near theirs,<br>the way you’d tap a bank card. It settles on Solana.</h3>

<p align="center">
  <a href="#how-it-works">How it works</a> ·
  <a href="#why-its-different">Why it’s different</a> ·
  <a href="#run-it">Run it</a> ·
  <a href="#merchant-api">Merchant API</a> ·
  <a href="web/">Landing page</a>
</p>

> [!NOTE]
> Hackathon build. Android only. Every payment is a **real, signed transaction on Solana devnet**, paid with test SOL. Nothing touches mainnet yet.

## See it on chain

Payments made during testing on 5 December 2026, all on devnet. Each payment is a plain Solana Pay transfer from the paying phone's card to the shop's wallet. It carries the order's one-time `reference` key as a read-only account, which is how the shop finds and confirms it on chain.

| | Address |
| --- | --- |
| Paying card (a wallet on the phone) | [`8bDFkH8b…LAFf`](https://explorer.solana.com/address/8bDFkH8bpDcY7SMcpZz7MKCMpEnJWurtyWJdyT8qLAFf?cluster=devnet) |
| Shop wallet (Solana Swipe Café) | [`21CE719x…Nj5E`](https://explorer.solana.com/address/21CE719xmxqgHZVfsxYfa59fVLBjZJurWa1PcsSrNj5E?cluster=devnet) |

| Time (UTC) | Payment | Transaction |
| --- | --- | --- |
| 14:25 | 0.001 SOL test payment, memo `ord_x` | [`3Pi8gGDM…`](https://explorer.solana.com/tx/3Pi8gGDMKkCym3XXmRid637dYrrGMdms7Gevc55nXddyf2BKqyfVFoC5NamhDJWnwQgTVPQhFEDYa4tE9cKutjuf?cluster=devnet) |
| 14:43 | 0.358 SOL to the café | [`42zW9SfT…`](https://explorer.solana.com/tx/42zW9SfTCqX6yKts8K4p1yzjErsVzbQ6UMSaXd8nH5hVauHMK6ZoFxgpdtjBFA42oMeCHnayFBVDPCfyp8q2y5iS?cluster=devnet) |
| 14:44 | 0.357 SOL to the café | [`5DPXceUx…`](https://explorer.solana.com/tx/5DPXceUxtYq2hpoAvArHWZttMBXmc3Pt1KyLYvkmU3vAzwSAJCPo9hEhXUBAVVrHhbwtqZxWnbXZqgNJUFnvkdNG?cluster=devnet) |
| 15:49 | 0.001 SOL test payment, memo `ord_x` | [`5ux1CcHZ…`](https://explorer.solana.com/tx/5ux1CcHZbHqSZ5Sd7pPYpAUumiMJTLVZ1cJhNabVK1ns53MWNDx8XAscRVmK5acJQZ6LaTqDX8Y7w7Y3mUKEpsg7?cluster=devnet) |
| 16:29 | 0.037 SOL to the café | [`2gnpgUCQ…`](https://explorer.solana.com/tx/2gnpgUCQtyepTWvv8YLzKmN73CgjExKUbMADJNLWcVBtEUBsyqxTED7Hz3Ed87q413KuQG51ZbcdxdXKrcRFUt7c?cluster=devnet) |

---

## How it works

| 1. Hold | 2. Check | 3. Pay |
| --- | --- | --- |
| Hold your phone near the other phone or the till. There’s no button to press first, even with the app closed. | A sheet shows who you’re paying, how much, and which card pays. | Drag the green knob to confirm. **Paid** lands on both phones. |

**Express mode** (Settings → Payments, on by default) skips the sheet: a tap pays straight away, and a failure falls back to the sheet with the error. Turn it off to confirm every payment.

The receiving phone uses its own NFC chip to act as a contactless tag holding a standard [Solana Pay](https://docs.solanapay.com/spec) request, so **any phone running the app can be the card or the terminal**. No reader, no extra hardware. If NFC isn’t available, the same request shows as a QR code.

## Three modes

| | Who | What happens |
| --- | --- | --- |
| **Pay** | The person paying | Hold near the other phone or the till, check, pay. |
| **Receive** | A person getting paid | Type an amount in dollars (it converts to SOL at the live price) or pick USDC, add a note. Your phone becomes the tag. |
| **Merchant** | A shop or stall | The phone sits on the counter as a terminal. Bills arrive from the till, the customer taps, the terminal shows **Paid**, then *Next customer*. Opened from Settings. |

## Cards

<img src="docs/brand/cards/purple-green.svg" width="150" align="right" alt="An example card face">

- **Each card is its own wallet**: one address, one key, kept in Android secure storage. Add as many as you like (Savings, Bills, Market stall…).
- **Every card face is drawn from its address**, so no two look alike.
- **The card in the middle pays.** One card is your default; pick another for one payment and the default comes back afterwards.
- **One recovery phrase backs them all.** First launch walks you through a 12-word phrase (BIP39, standard Solana path `m/44'/501'/n'/0'`, so addresses match Phantom, Solflare and Backpack). You can also import a phrase, a Phantom or Solflare private key, or a Solana CLI keypair.

Balances show in US dollars, with the SOL amount beside them.

## Why it’s different

<table>
<tr>
<td width="34%" valign="top">

### ~$0.0005

Solana network fee per payment, with no processor fee on top. Card-style crypto checkouts charge 0.75–2%, some plus a fixed fee.

</td>
<td width="33%" valign="top">

### Your money

Funds land in the merchant’s own wallet, final in seconds, 24/7. Nothing is converted to fiat on the way, and no acquirer can reverse a settled payment.

</td>
<td width="33%" valign="top">

### No setup

No merchant approval, no terminal, no card-scheme certification. The payer’s wallet is created in the app. Any till, vending machine or display can drive the open merchant API.

</td>
</tr>
</table>

Each request carries its own amount and a unique reference, made fresh per order, which static NFC stickers and printed QR codes can’t do. Fees quoted are providers’ published standard rates; a first USDC payment to a brand-new wallet also pays a one-time account deposit of about 0.002 SOL.

## Under the hood

```text
solana:<recipient>?amount=<x>&spl-token=<mint>&reference=<pubkey>&label=<name>&message=<desc>&memo=<orderId>
```

- **Payment request**: a standard Solana Pay transfer-request URL. A request without `spl-token` is a native **SOL** payment (the default). Pay also accepts **any SPL token**: decimals and token program (classic or Token-2022) come from the mint. USDC on devnet is Circle’s mint `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`; merchant bills from the API are in USDC.
- **NFC**: the receiving phone uses Host Card Emulation (`react-native-hce`) as an NFC Forum Type 4 tag holding the URL as an NDEF URI record. The paying phone reads it with `react-native-nfc-manager`. An `NDEF_DISCOVERED` intent filter for `solana:` tags opens Pay even when the app is closed.
- **Confirmation**: the receiver finds the payment on chain by its `reference` key (`findByReference`). Merchant terminals confirm through the backend API.
- **Prices**: SOL/USD from CoinGecko, with Jupiter as a fallback; USDC counts as $1.
- **Chain**: [`@solana/kit`](https://github.com/anza-xyz/kit) with the polyfills it needs on React Native (`src/polyfills.ts`). Keys never leave the phone.

## Status

| Area | State |
| --- | --- |
| Onboarding, recovery phrase, wallet import | Done, key derivation tested (`npm test`) |
| Solana Pay URL build and parse | Done, tested |
| Cards, default card, card details, card artwork | Done |
| Pay (NFC + QR, Express mode, pay with the app closed) | Done, SOL, USDC and other SPL tokens |
| Receive (NFC + QR, dollars to SOL, USDC) | Done |
| Merchant terminal (merchant API, NFC + QR, manual fallback) | Done, against the mock API until the real one lands |
| On-chain balances, transfers, confirmation | Real, on devnet (`src/lib/solana/chain.ts`); `EXPO_PUBLIC_MOCK_CHAIN=1` swaps in an offline mock |
| Round-up investing into tokenised stocks | Planned |

Not yet: iOS, mainnet.

## Round-ups (stock desk)

Real tokenised stocks (xStocks) only exist on mainnet, and this app runs on devnet. So
`scripts/stock-desk.mjs`, served by the mock API, runs a small **stock desk**. Each stock is a
devnet SPL token (8 decimals) that the desk mints. Its price is the live USD price of the real
tokenised stock on Solana mainnet (SPYx, AAPLx, NVDAx, TSLAx) from Jupiter's price API.

After a merchant payment confirms, the phone asks the desk for a quote and builds **one
transaction**, signed by the card. That transaction:

1. creates the card's token account for the stock, if it doesn't have one yet,
2. sends the round-up in USDC from the card to the desk,
3. mints the quoted shares from the desk to the card,
4. adds a memo, `Solana Swipe round-up <symbol> <quoteId>`.

The desk rebuilds those exact instructions from its quote. It adds its signature (as mint
authority) only if they match, then sends the transaction. The swap lands whole or not at all.
It's a separate transaction from the payment, so a failed round-up never touches the shop's
payment. Only USDC bills with an order id count as merchant payments; person-to-person
payments and SOL payments aren't rounded up.

```
GET  {API}/api/invest/stocks                      -> {desk, ready, error?, stocks: [{symbol, name, mint, decimals, priceUsd, pricedFrom}]}
POST {API}/api/invest/quote {owner, symbol, usdc} -> {quoteId, owner, symbol, mint, decimals, desk, usdc, shares, priceUsd, expiresAt}
POST {API}/api/invest/fill  {quoteId, transaction} -> {signature}     (transaction: base64, signed by the card)
```

**One-time setup:** on start, `npm run mock-api` prints the desk's address. Send it about
0.01 devnet SOL (faucet.solana.com) so it can create its mints and USDC account; it does that
by itself as soon as it's funded. The desk's key and mints are kept in `scripts/.stock-desk.json`
(gitignored). The card pays each swap's fees: about 0.002 SOL the first time it buys a given
stock (token account rent), then 0.00001 SOL. Set `JUP_API_KEY` to use Jupiter's keyed API
instead of the free `lite-api.jup.ag`.

## One server address (and Tailscale)

`node scripts/gateway.mjs` puts the merchant API (:3000) and the round-up stock desk (:3001) behind
one address, `127.0.0.1:4000` (it proxies `/api/invest/*` to the desk). To reach it from a phone over
Tailscale, even where the laptop won't accept LAN connections:

```bash
tailscale serve --bg --http=4000 http://127.0.0.1:4000
```

Then in the app: **Settings → Server address** → `http://<laptop tailscale name or 100.x IP>:4000`, and
tap **Test connection**. Over USB instead: `adb reverse tcp:4000 tcp:4000` and use `http://localhost:4000`.

## Run it

Android only. You need a development build (Expo Go won’t work) and a phone with NFC. Use two phones to try Pay and Receive.

```bash
npm install
npx expo run:android            # build and install the dev app
npm run mock-api                # mock merchant API on :3000 (until the real one lands)
adb reverse tcp:3000 tcp:3000   # let the phone reach it over USB
npm test                        # payment URL and key derivation tests
```

Configuration (copy `.env.example` to `.env.local`):

| Variable | Default |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | `http://localhost:3000` |
| `EXPO_PUBLIC_TERMINAL_ID` | `T1` |
| `EXPO_PUBLIC_RPC_URL` | `https://api.devnet.solana.com` |

Fund a test card from Card details: **Get devnet SOL** (faucet.solana.com) or **Get devnet USDC** (faucet.circle.com).

Settings → **Dev self-test** checks that Kit’s key generation, signing and address derivation match Node’s output. The same screen has **Simulate tap** buttons that open Pay with a sample request, for testing with one phone.

## Merchant API

In Merchant mode the phone is a card terminal driven by the till or EPOS server:

```text
GET  {API}/api/terminal/{terminalId}/next  -> {id, url, amount, label, message, memo, reference} | 204
POST {API}/api/confirm  {reference}        -> {status: "pending" | "paid" | "expired", signature?, payer?}
```

The phone polls `next` every second. When a bill arrives it broadcasts the order’s Solana Pay `url` over NFC (with a QR fallback) and polls `confirm` every second until it’s paid or expired, then shows **Paid** and goes back to waiting. After 3 failed polls it offers manual amount entry, paid to the phone’s own wallet and confirmed on chain.

`npm run mock-api` runs a stand-in on the laptop (port 3000) with the same contract. It also serves a till page at `http://localhost:3000/` for building a bill of items, and auto-pays orders 8 s after the first confirm poll.

How the phone reaches the API (Settings → API URL, or `EXPO_PUBLIC_API_URL`):

- **USB**: `adb reverse tcp:3000 tcp:3000`, then `http://localhost:3000` (the default).
- **Same Wi-Fi**: `http://<laptop LAN IP>:3000`. Cleartext HTTP is allowed for this.
- **Deployed**: the server’s URL.

## Project map

| Path | What |
| --- | --- |
| `src/app/` | Screens (expo-router): Home, onboarding, Pay, Receive, terminal, cards, settings |
| `src/app/+native-intent.tsx` | Routes `solana:` URLs from NFC intents to Pay |
| `src/lib/solana/` | Wallets, recovery phrases and keys, Solana Pay URLs, chain calls: the only Solana API the UI uses |
| `src/lib/hce.ts` · `src/lib/reader.ts` | Broadcast and read a payment URL over NFC |
| `src/lib/merchantApi.ts` | Merchant API client (`next`, `confirm`) |
| `plugins/` | Android config plugins: HCE service and AID, NFC intent filter |
| `scripts/mock-api.mjs` | Mock merchant API and till page |
| `web/` | Landing page (static, no build step) |
| `docs/brand/` | Logo, lockups, card faces and brand rules |

## Team

**Om** · developer  ·  **Ejaz** · developer  ·  **Hassan** · research  ·  **Soma** · product

<sub>An independent hackathon project, not affiliated with the Solana Foundation.</sub>
