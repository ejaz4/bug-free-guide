---
version: 1
slug: "src-app-index-tsx"
primary_target: "src/app/index.tsx"
related_targets: ["src/app/pay.tsx","src/app/request.tsx","src/app/terminal.tsx","src/app/settings.tsx","src/app/card/[id].tsx"]
---

# Surface: Solana Swipe app (Home, Pay, Receive, Merchant, Cards, Settings, Paid)

Mode: Operate (consumer payments app, Android). Audience: everyday people paying face to face; merchants at a counter. Job: pick a card, tap phones, swipe to pay; get paid.

## Direction contract

THESIS: A wallet that feels like Google Wallet on the Solana rail: one centred card at a time with its neighbours' edges showing, and nothing to press to pay. Refuses buttons that ask "pay with…", focus rings, glows and decorative chrome.

OWN-WORLD (user-pinned: Google Wallet feel, Solana colours, Momo Trust Sans): Material 3 dark tonal surfaces #121116 / #1C1B21 / #27262D, outline #36343D, text #ECE9F1 / #ADA9B8. Solana green #14F195 is the only action colour (primary pills, the contactless mark, selection checks, the Paid check); purple tonal containers #2A2338 / #E6DAFF carry secondary actions. Card faces are smooth Solana-family gradients with one soft bloom (no illustration). One type family, Momo Trust Sans (400–700). Icons from Ionicons only.

STORY: Open the app and your default card is centred, ready: "Hold near reader to pay" sits under it and the reader is already armed. Swipe to centre a different card to pay with it once; after paying, the default card is back. A tag read opens the swipe-to-pay sheet; Paid shows a green check, the amount and the card that paid.

FIRST VIEWPORT: Top app bar (brand mark, "Solana Swipe", avatar to settings). Centred ID-1 card carousel (card width = screen − 64dp, ~20dp of the previous / next card visible), no page dots. Directly under the card, one quiet line: small contactless mark + "Hold near reader to pay" (13sp, muted) — invisible yet there, like a wallet's "Hold to reader". Then wallet tiles: "Receive money" and "Merchant terminal". "Recent activity" list. Extended "Add card" FAB bottom-right. Devnet / demo-money note at the foot. Card details follow the wallet details pattern: thumbnail, "<name> •••• 1234" title, plain action rows (Default for contactless, Rename, Request money, QR, Copy address, Explorer).

FORM: Started from the streaming title-card wall (catalog pop-culture-shelf-streaming-title-card-wall) chosen from the bolder re-roll, then re-pinned by the user to a Google-Wallet-style carousel. seed:508631f882609e35

SIGNATURE INTERACTION + MOTION: swipe the carousel to centre a card (neighbours ease to 0.94 scale / 0.55 opacity); the contactless mark breathes while the reader is live; Paid springs a green check that draws itself, then the paying card slides up. Exponential ease-out.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved
- Merchant terminal keeps the same world at counter scale; round-up investing not designed yet.
