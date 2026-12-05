# Solana Swipe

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

**Round-up investing (merchant transactions):** when you pay a merchant, the total can be
rounded up. The difference is invested in a Solana wrapped stock of your choice
(tokenised equities on Solana).

### Accounts

There's no sign-up. Your account is a Solana wallet: the app creates one on first launch and
keeps the key in the phone's secure storage. Your wallet address is how other people pay you.

## How it works

- **Payment request**: a standard [Solana Pay](https://docs.solanapay.com/spec) transfer-request URL
  ```
  solana:<recipient>?amount=<x>&spl-token=<USDC mint>&reference=<pubkey>&label=<name>&message=<desc>&memo=<orderId>
  ```
  Payments are in **USDC** (6 decimals; devnet mint `4zMMC9srtvSgNQmYPr2qdMvYVGGvLksXS98SByr8Xn9S`)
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
| Home, Settings | Done |
| Pay (NFC + QR, swipe to pay), Receive (NFC + QR) | Done, USDC and SOL |
| Merchant screen | In progress |
| On-chain balances / transfer / confirmation | Mocked in `src/lib/solana/chain.ts` (the real recipe is in the JSDoc) |
| Round-up into wrapped stocks | Planned |

Out of scope for now: seed phrases and backup, multiple accounts, iOS, mainnet.

## Run it

Android only. You need a development build (Expo Go won't work) and a phone with NFC. Use two
phones to try Pay and Receive.

```bash
npm install
npx expo run:android            # build + install the dev app
adb reverse tcp:3000 tcp:3000   # local merchant API, if you're running one
npm test                        # payment URL tests
```

Configuration (copy `.env.example` to `.env.local`):

| Variable | Default |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | `http://localhost:3000` |
| `EXPO_PUBLIC_TERMINAL_ID` | `T1` |
| `EXPO_PUBLIC_RPC_URL` | `https://api.devnet.solana.com` |

Settings → **Dev self-test** checks that Kit's key generation, signing and address derivation
give the same output on the phone as on Node.

## Code map

| Path | What |
| --- | --- |
| `src/app/` | Screens (expo-router) |
| `src/lib/solana/` | Wallet, Solana Pay URLs, chain calls: the only Solana API the UI uses |
| `src/lib/hce.ts` | Broadcast a payment URL over NFC |
| `src/lib/reader.ts` | Read a payment URL over NFC |
| `src/polyfills.ts` | WebCrypto polyfills for Kit (loaded first, from `index.ts`) |
| `plugins/withReactNativeHce.js` | Android HCE service + AID config plugin |
