# Solana Swipe
hi

An Android app that lets people with Solana wallets pay each other by tapping phones over NFC.
It has three modes: **Pay**, **Receive** and **Merchant**. Everything settles on the Solana chain.

## What it does

### Pay and Receive (person to person)

Two people agree on an amount, in USDC or SOL. The receiver enters it, and their phone becomes an NFC "tag"
carrying a payment request. The payer taps their phone against the receiver's, checks the
amount and who it's going to, then swipes to pay. The transfer happens on Solana, and both
phones show it as paid once it confirms.

### Merchant

The merchant builds a bill of items. That bill becomes a single payment request, which the
phone broadcasts over NFC like a card terminal. A customer opens **Pay** on their own phone
and taps to settle the bill.

**Round-up investing (merchant transactions):** turn it on per card (card details → *Round up
shop payments*) and pick a stock: S&P 500 (SPY), Apple, NVIDIA or Tesla. When that card pays a
merchant bill, the shop gets the bill as usual and the gap to the next whole unit (£4.30 → 70p)
buys that stock on Solana. The pay sheet shows the round-up before you swipe; the Paid screen
shows the shares bought, and card details show what the card holds and what it's worth.

### Accounts and cards

There's no sign-up. Your account is made of **cards**, and each card is its own Solana wallet
(one address, one key, kept in the phone's secure storage). The app creates your first card,
"Everyday", on first launch, and you can add more (Savings, Market stall…), each with its own
artwork generated from its address.

Swipe through your cards on Home: **the card in focus is the one that pays.** One card is your
**default**. It's pre-selected whenever you pay, and if you pick a different card for one
payment, the default takes over again afterwards. Receive pays into the selected card;
Merchant sales go to the default card.

## How it works

- **Payment request**: a standard [Solana Pay](https://docs.solanapay.com/spec) transfer-request URL
  ```
  solana:<recipient>?amount=<x>&spl-token=<USDC mint>&reference=<pubkey>&label=<name>&message=<desc>&memo=<orderId>
  ```
  Payments are in **USDC** (6 decimals; devnet mint `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`)
  or **SOL** (a request without `spl-token` is a native SOL payment). Person-to-person requests
  can use either; merchant bills from the API are in USDC.
- **NFC**: the receiving phone uses Host Card Emulation (`react-native-hce`) to act as an NFC Forum
  Type 4 tag holding the URL as an NDEF URI record. The paying phone reads it with
  `react-native-nfc-manager`. If NFC doesn't work, a QR code of the same URL does the job.
- **Confirmation**: every request includes a unique `reference` key. The receiver looks for a
  transaction containing that key (`findByReference`). Merchant terminals confirm through the
  backend API instead.
- **Chain**: [`@solana/kit`](https://github.com/anza-xyz/kit), with the polyfills it needs on React Native
  (`src/polyfills.ts`).

## Status (hackathon build, devnet only)

| Area | State |
| --- | --- |
| Wallet creation + secure storage | Done |
| Solana Pay URL build / parse | Done, tested (`npm test`) |
| Home card wall, multiple cards, default card, card details | Done |
| Home, Settings | Done (dark "Title Wall" design, chosen with Impeccable) |
| Pay (NFC + QR, swipe to pay), Receive (NFC + QR) | Done, USDC and SOL |
| Merchant terminal (polls the merchant API, NFC + QR, manual fallback) | Done; mock API until the real one lands |
| On-chain balances / transfer / confirmation | Real, on devnet (`src/lib/solana/chain.ts`). `EXPO_PUBLIC_MOCK_CHAIN=1` swaps in an offline mock |
| Funding test cards | Card details → Get devnet SOL (faucet.solana.com) / Get devnet USDC (faucet.circle.com) |
| Round-up into tokenised stocks | Done, on devnet: real swap; stand-in stock tokens priced from mainnet xStocks (see below) |

Out of scope for now: seed phrases and backup, multiple accounts, iOS, mainnet.

## Merchant API

In Merchant mode the phone acts as a card terminal driven by the till / EPOS server:

```
GET  {API}/api/terminal/{terminalId}/next  -> {id, url, amount, label, message, memo, reference} | 204
POST {API}/api/confirm  {reference}        -> {status: "pending" | "paid" | "expired", signature?, payer?}
```

The phone polls `next` every second. When a bill arrives it broadcasts the order's Solana Pay
`url` over NFC (with a QR fallback) and polls `confirm` every second until it's paid or expired.
Then it shows **Paid ✓** and goes back to waiting. After 3 failed polls it offers manual amount
entry, which is paid to the phone's own wallet and confirmed on-chain.

Until the real API is ready, `npm run mock-api` runs a stand-in on the laptop (port 3000) with
the same contract. It also serves a small till page at `http://localhost:3000/` for building a
bill of items, and auto-pays orders 8 s after the first confirm poll.

How the phone reaches the API (Settings → API URL, or `EXPO_PUBLIC_API_URL`):

- **USB**: `adb reverse tcp:3000 tcp:3000`, then use `http://localhost:3000` (the default).
- **Same Wi-Fi**: `http://<laptop LAN IP>:3000`. Cleartext HTTP is allowed for this.
- **Deployed**: the server's URL.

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

Android only. You need a development build (Expo Go won't work) and a phone with NFC. Use two
phones to try Pay and Receive.

```bash
npm install
npx expo run:android            # build + install the dev app
npm run mock-api                # mock merchant API on :3000 (until the real one lands)
adb reverse tcp:3000 tcp:3000   # let the phone reach it over USB
npm test                        # payment URL tests
```

Configuration (copy `.env.example` to `.env.local`):

| Variable | Default |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | `http://localhost:3000` |
| `EXPO_PUBLIC_TERMINAL_ID` | `T1` |
| `EXPO_PUBLIC_RPC_URL` | `https://api.devnet.solana.com` |

Settings → **Dev self-test** checks that Kit's key generation, signing and address derivation
give the same output on the phone as on Node. The same screen has **Simulate tap** buttons
(USDC / SOL) that open Pay with a sample request, for testing with a single phone.

## Code map

| Path | What |
| --- | --- |
| `src/app/` | Screens (expo-router) |
| `src/lib/solana/` | Wallet, Solana Pay URLs, chain calls: the only Solana API the UI uses |
| `src/lib/hce.ts` | Broadcast a payment URL over NFC |
| `src/lib/reader.ts` | Read a payment URL over NFC |
| `src/lib/merchantApi.ts` | Merchant API client (`next`, `confirm`) |
| `scripts/mock-api.mjs` | Mock merchant API + till page |
| `scripts/stock-desk.mjs` | Stock desk for round-ups (quotes, co-signs swaps), mounted by the mock API |
| `src/lib/solana/invest.ts` | Round-up swap: quote, build + sign, holdings |
| `src/lib/roundup.ts` | Per-card round-up setting, stock list, invest after a payment |
| `src/polyfills.ts` | WebCrypto polyfills for Kit (loaded first, from `index.ts`) |
| `plugins/withReactNativeHce.js` | Android HCE service + AID config plugin |
