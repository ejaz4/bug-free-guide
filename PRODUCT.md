# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users

Everyday people paying each other and paying small merchants (cafés, stalls, pop-ups) face to face,
by tapping phones. They should not need to understand crypto: they think in pounds, people and
"cards", not tokens, addresses or networks.

Merchants use the same app as a card terminal next to their till: a bill of items arrives from the
till / EPOS and the phone asks the customer to tap.

Immediate audience: hackathon demo (judges watching a live phone-to-phone payment).

## Product Purpose

Let anyone with the app pay or get paid by tapping phones over NFC, settled on the Solana chain.
Three modes: **Pay**, **Receive** (person to person; both sides agree the amount) and **Merchant**
(the merchant's till sends a bill of items, the customer pays it from Pay).

Success: a tap-to-pay that feels as easy and trustworthy as a contactless bank card, with the
"Paid" moment landing on both phones.

## Positioning

Contactless-card simplicity on an open payment rail: the paying phone reads a standard Solana Pay
request from the other phone's NFC chip (HCE), so any phone running the app can act as a card or a
terminal, with no card network or terminal hardware.

## Operating Context

- Two Android phones held back to back; NFC first, QR code as fallback.
- Merchant terminal polls the merchant API (`GET /api/terminal/:id/next`, `POST /api/confirm`)
  running on a laptop/server/EPOS; the phone usually sits on the counter facing the customer.
- Demo conditions: Solana devnet, test funds only.

## Capabilities and Constraints

- **Accounts.** First launch runs onboarding: create a wallet (name → 12-word recovery phrase →
  write it down → three-word check) or import one from another app (recovery phrase, or an exported
  private key / Solana CLI keypair). Phrases use the standard Solana path m/44'/501'/n'/0', so
  addresses match Phantom / Solflare / Backpack. Settings can show the phrase and remove all wallets.
- **Cards = wallets.** Each card is one Solana wallet address. Cards created in-app derive from the
  recovery phrase (account n), so the phrase backs up all of them; imported keys are standalone.
  Keys and the phrase live in Android secure storage.
- **Selected card pays.** The user swipes between cards; whichever card is selected pays.
- **Default card.** One card is the default and is pre-selected whenever the user pays; swiping to
  another card uses it for that one payment only.
- Payments in USDC (shown as £) or SOL. Merchant bills are USDC.
- Solana Pay transfer-request URLs over NFC (Android HCE, NDEF URI record) or QR.
- Confirm by swiping (swipe-to-pay) before a payment is sent.
- Android only. Devnet only. No iOS, no mainnet.
- On-chain calls are real on devnet (balances, SOL/USDC transfers, reference lookup); the public
  RPC no longer airdrops, so test funds come from faucet.solana.com / faucet.circle.com.
- Merchant terminal is a merchant tool: it lives in Settings, not on every consumer's Home.
- **Round-ups, per card.** When a card has it on, merchant bills (USDC with an order id) round up
  to the next whole unit and the difference buys a stock the user picked (SPY, AAPL, NVDA,
  TSLA). This is a real on-chain swap on devnet: the card's USDC goes to a stock desk and the desk
  mints a devnet stand-in token, in one transaction, priced live from the mainnet tokenised stock
  (xStocks via Jupiter). The shop is always paid the bill exactly; the round-up is a separate
  step and can fail without touching the payment.

## Brand Commitments

- Name: **Solana Swipe**.
- The user asked for a consumer-app feel in the spirit of Monzo (friendly, card-first, clean
  activity feed). This is a reference for feel, not a brand to copy: no Monzo name, logo or
  trade dress.

## Evidence on Hand

No real users, testimonials, merchants or transaction history exist. Do not fabricate them;
sample data in the UI must read as demo/sample.

## Product Principles

1. Feels like a bank card, not a crypto wallet: people, pounds and cards first; addresses and
   chain details one tap away.
2. The tap is the product: NFC first, every screen built around "hold phones together".
3. The selected card is always obvious; nobody should wonder which wallet is about to pay.
4. Never surprise anyone with a payment: amount, recipient and card are visible before the swipe.
5. Honest about demo state: devnet and mocked funds are signposted, never hidden.
