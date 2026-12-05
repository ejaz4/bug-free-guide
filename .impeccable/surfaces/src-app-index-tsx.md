---
version: 1
slug: "src-app-index-tsx"
primary_target: "src/app/index.tsx"
related_targets: ["src/app/pay.tsx","src/app/request.tsx","src/app/terminal.tsx","src/app/settings.tsx"]
---

# Surface: Solana Swipe app (Home, Pay, Receive, Merchant, Cards, Settings, Paid)

Mode: Operate (consumer payments app, Android). Audience: everyday people paying face to face; merchants at a counter. Job: pick a card, tap phones, swipe to pay; get paid.

## Direction contract

THESIS: Your wallets are a wall of titled cards; the focused card is the one that pays. Refuses the neobank default of one static hero card plus a grey feed.

OWN-WORLD: Deep neutral ground #0B0E13 with layered surfaces #151922 / #1F2430; text #E6E6E6 / #A4A9B3. Every card is full-bleed poster art generated from its own address, the only saturated colour on screen. One warm amber #FFC857 marks focus, selection and the primary action, nothing else. Row headings in tall condensed caps (Bebas Neue), body in Manrope. Icons from Ionicons only.

STORY: Opening the app, you see your cards as a row; swiping focuses one, which grows, lifts, outlines in amber and reveals its balance, while the rest dim. Pay, Receive and Merchant act on the focused card. The default card is focused whenever you pay; swiping uses another just once. Paid fills the screen with the paying card's art.

FIRST VIEWPORT: Top bar (wordmark left, devnet chip, settings icon right). "YOUR CARDS" row: focused card ~78% width, 16:10, art + name + DEFAULT chip + balance; neighbours peek dimmed; trailing "New card" tile. Amber full-width "PAY WITH <CARD>" button, then Receive / Merchant surface buttons. "PAY AGAIN" tile row and "RECENT" list below.

FORM: Streaming title-card wall (catalog pop-culture-shelf-streaming-title-card-wall), chosen by the user from the bolder re-roll as a challenger, not my ordered list. seed:508631f882609e35

SIGNATURE INTERACTION + MOTION: focus-to-select on the card row (scale 1→1.0 focused / 0.88 others, opacity 1 / 0.45, amber outline fades in, metadata reveals), driven by scroll position; Paid = the paying card's art expands to fill the screen with PAID in display caps. Exponential ease-out, no bounce.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved
- Merchant terminal keeps the same world at counter scale; round-up investing not designed yet.
