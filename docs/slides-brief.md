# Solana Swipe: design and story brief

A brief for building a presentation about **Solana Swipe**. It covers what the app is, how it works, what each screen looks like, and the visual style to use on the slides. You shouldn't need to open the code.

> **Status:** hackathon build, December 2026. It runs on Android, on Solana's test network (devnet). Balances and payments are currently **demo money**. Please read "Things not to claim" before writing any slide copy.

---

## 1. The app in one line

**Solana Swipe lets you pay someone by tapping phones together, the same way you'd tap a contactless bank card, and the payment settles on Solana.**

Tagline ideas (suggestions only, none is official yet):
- *Tap. Swipe. Paid.*
- *Contactless, on Solana.*
- *Any phone is a card. Any phone is a terminal.*

---

## 2. The pitch

**Problem.** Paying with crypto face to face is awkward. You copy long addresses, scan QR codes, choose a network and think in tokens. On the merchant side, taking card payments means terminal hardware and a card network in the middle.

**Idea.** Make it work like a contactless card. Open the app, hold your phone near the other phone, check the amount, swipe to pay. Done.

**What's different:**
- **Any phone can be the card or the terminal.** The receiving phone uses its NFC chip to act like a contactless tag holding a payment request, so neither side needs extra hardware.
- **It uses an open standard.** The request is a standard *Solana Pay* link, so other Solana Pay wallets can read it too (via the QR code).
- **It feels like a bank app, not a crypto app.** People see pounds, names and cards. Wallet addresses and chain details are hidden one tap away.

---

## 3. Who it's for

- **Everyday people** paying each other face to face: splitting dinner, paying a friend back, buying tickets. They don't need to understand crypto.
- **Small merchants** such as cafés, market stalls and pop-ups. They use the same app as a card terminal beside the till: the till sends the bill and the phone asks the customer to tap.

---

## 4. The three modes

| Mode | Who uses it | What happens |
| --- | --- | --- |
| **Pay** | The person paying | Hold your phone near the other phone or the till. A sheet slides up with who you're paying and how much. Swipe to pay. |
| **Receive** | A person getting paid | Enter an amount (and an optional note). Your phone becomes the "tag". The other person taps and pays. |
| **Merchant** | A shop or stall | The phone sits on the counter as a terminal. Bills arrive from the till automatically. The customer taps with Pay, and the terminal shows **Paid** before moving on to the next customer. |

---

## 5. How a payment works (plain version)

```
  RECEIVER'S PHONE                         PAYER'S PHONE
  ────────────────                         ─────────────
  1. Enters £4.50                          
     → phone becomes an NFC "tag"          
       holding a payment request           
                                           2. Holds phone near it
                              ◄── tap ───     (Home is always ready)
                                           3. Sees: "Sam · £4.50 · Coffee"
                                              and which card will pay
                                           4. Swipes to pay
  5. Spots the payment on Solana  ◄────── payment sent on Solana
     → "Received" ✓                        → "Paid" ✓
```

- **NFC first, QR code as a backup.** If NFC isn't available, the same request is shown as a QR code.
- **Nobody gets surprised.** You always see the amount, who it's going to and which card pays *before* you swipe.

---

## 6. Cards (a key idea for the deck)

- There's **no sign-up**. On first launch the app creates your first card, **"Everyday"**.
- **Each card is its own wallet.** You can add more (Savings, Bills, Market stall, Travel, Treats…).
- **Each card gets unique artwork** made from its wallet address: a smooth Solana-coloured gradient.
- **The card in the middle of the screen pays.** Swipe sideways to choose a different card.
- **One card is the default.** It's pre-selected every time. If you swipe to another card for one payment, the app goes back to the default afterwards.
- The card's secret key never leaves the phone (it's kept in Android's secure storage).

---

## 7. Screen tour

Screens in the order they appear in a demo. **📸 = take a screenshot of this for the slides.**

### Home 📸 (the hero screen)
```
┌──────────────────────────────┐
│ [◆] Solana Swipe        (SS) │  ← logo, name, avatar → Settings
│                              │
│▐ ┌────────────────────────┐ ▌│  ← one card centred, the edges of
│▐ │ Everyday           )))  │ ▌│    the next/previous cards peeking
│▐ │                        │ ▌│
│▐ │ £42.00          •• 7Gx2 │ ▌│
│▐ └────────────────────────┘ ▌│
│   ))) Hold near reader to pay│  ← always ready, no button to press
│                              │
│ ┌──────────────────────────┐ │
│ │ ↓  Receive money       › │ │
│ └──────────────────────────┘ │
│ ┌──────────────────────────┐ │
│ │ ⌂  Merchant terminal   › │ │
│ └──────────────────────────┘ │
│ Recent activity              │
│ (AB) Alex B.        +£12.00  │
│ (CS) Corner Café     −£3.20  │
│   Solana devnet · demo money │
│                 [ + Add card]│
└──────────────────────────────┘
```
The Home layout is still being polished, so take screenshots from the latest build.

### Pay 📸
- A pulsing contactless disc with **"Hold near reader to pay"**, plus a row of your cards so you can pick which one pays.
- **The confirm sheet 📸 (the best screenshot in the app).** It slides up from the bottom showing the payee's name, a big amount (e.g. **£4.50**), the note, the card that pays, and a **"Swipe to pay £4.50"** slider with a green knob.
- A button to switch to scanning a QR code instead.

### Paid 📸
- A green circle springs in, a tick draws itself, then **"Paid"**, the amount, "to Sam", and a mini version of the card that paid slides up. The phone gives a little buzz.
- The receiver's phone shows the same moment as **"Received"**.

### Receive
- Choose the card to receive into, pick **USDC or SOL**, type the amount, and add an optional note ("Dinner, tickets…").
- Then a big amount, a pulsing NFC disc and "Hold their phone to the back of yours", which changes to "They've got the request. Waiting for payment…" after the tap.

### Merchant terminal 📸
- Full screen, built to be read from across a counter. It shows "Waiting for an order", then the bill arrives in **very large type** (e.g. £8.40) with "Hold your phone near this one".
- After payment it shows **Paid** and a **"Next customer"** button.
- If the till is offline, the merchant can type an amount manually.
- There is also a simple web page acting as the till (a "bill of items" builder) that sends bills to the phone. It's handy for a demo slide.

### Card details
- A big card with its balance, rename, a "Default card" switch, a QR code and wallet address for receiving, and the line "Its key never leaves this phone."

### New card
- A live preview of the new card's artwork, a name field and quick-pick names (Savings, Bills, Market stall, Travel, Treats). Footnote: *"Its own wallet. This artwork is made from its address."*

### Settings
- Your cards, your display name (what payers see), merchant terminal setup, and a "Add 1 devnet SOL" button for test funds.

---

## 8. Signature moments (worth animating or filming)

1. **Swiping between cards** on Home: the centred card is full size and the others shrink back slightly and fade.
2. **The breathing contactless symbol**: it gently pulses whenever the phone is ready to pay.
3. **Phones back to back**, then the confirm sheet slides up.
4. **Swipe to pay**: drag the green knob right; the track fills green; strong haptic buzz.
5. **The Paid moment**: green circle, a tick that draws itself, then the card slides up.

**For the live demo or video:** two Android phones held back to back. The "Paid" moment landing on **both** phones is the money shot.

---

## 9. Under the hood (one slide, keep it light)

- **Android app** built with React Native / Expo.
- **NFC "card emulation"** lets the receiving phone pretend to be a contactless tag that holds the payment request.
- **Solana Pay**, the open standard for payment requests on Solana. Payments are in **USDC** (a digital dollar, shown in the app as £) or **SOL**.
- **Each request has a unique reference**, which lets the receiver spot the exact payment on the blockchain and confirm it.
- **Merchant API**: the shop's till or EPOS sends bills to the phone, and the phone reports back when they're paid.
- **Keys stay on the device** in Android secure storage.

---

## 10. What's built and what's next

| Built | Next / planned |
| --- | --- |
| Pay, Receive and Merchant flows (NFC + QR) | Live on-chain payments (currently demo money on test network) |
| Multiple cards, default card, card artwork | **Round-up investing:** round a shop payment up and invest the spare change in a tokenised stock on Solana |
| Swipe to pay, Paid celebration | iOS version |
| Merchant terminal + test till | Main network (real money), backup/restore of cards |

---

## 11. Visual style for the slides

Match the app: **dark, calm, one bright green.** Think "premium bank card in a dark wallet", not "neon crypto".

### Colours

| Name | Hex | Use on slides |
| --- | --- | --- |
| Night Ink | `#121116` | **Slide background** |
| Container | `#1C1B21` | Panels, boxes, cards on the slide |
| Raised | `#27262D` | A box inside a box |
| Outline | `#36343D` | Thin dividers (use rarely) |
| Mist | `#ECE9F1` | Main text |
| Muted | `#ADA9B8` | Secondary text, captions |
| Faint | `#8A8694` | Footnotes, small print |
| **Solana Green** | `#14F195` | **The one accent:** key numbers, highlights, the "Paid" tick. Use sparingly. |
| Deep Green Ink | `#04140C` | Text *on* green (never white on green) |
| Tonal Plum | `#2A2338` | Secondary buttons/tags background |
| Lavender | `#E6DAFF` | Text on Tonal Plum |
| Solana Purple | `#9945FF` | Only inside gradients (logo, card art), never as a flat block |
| Alarm Pink | `#FF6B81` | Errors only (probably never needed) |

**Rule of thumb:** if it isn't the main point, the action or the success, it isn't green.

### Card gradients (for decorative card shapes)
Each card uses one two-colour gradient running bottom-left to top-right, with a soft white glow near the top-right corner:

| Gradient | From → To |
| --- | --- |
| Purple → green | `#7B3FE4` → `#14C98A` |
| Indigo → purple | `#5B2BD9` → `#9945FF` |
| Deep green → green | `#0F8F6A` → `#14F195` |
| Blue → cyan | `#2A3BD6` → `#00B8E6` |
| Magenta | `#A01FD6` → `#E04FBF` |
| Graphite violet | `#2E2A3A` → `#6B5A8E` |

Card shape: a standard bank-card ratio (**1.586 : 1**, e.g. 8.56 × 5.4 cm) with rounded corners. White text on the card. No patterns or illustrations on the card: one gradient and one glow.

### Font
- **Momo Trust Sans** for everything, free from Google Fonts (fonts.google.com, search "Momo Trust Sans").
  - Big numbers and amounts: **Bold**, slightly tightened letter spacing.
  - Headings: **SemiBold**.
  - Body text: Regular.
- **Sentence case everywhere.** No ALL-CAPS labels.
- If presenting from another computer: embed the font (PowerPoint → Options → Save → *Embed fonts*) or export to PDF. A close fallback is **Manrope** (also free on Google Fonts).

### Logo
- **The card that taps:** a small tilted card face (purple `#7B3FE4` to green `#14C98A`) sending three green contactless waves out of its edge, on a Night Ink rounded square (corner radius about 30% of its width). On a dark slide the square disappears and the card and waves stand alone.
- A ready-made copy is in this folder: **`docs/brand/mark.svg`** (lockups and card faces are beside it in `docs/brand/`) (PowerPoint can insert SVGs and keeps them sharp).
- The app icons in `assets/` now use this mark, rendered from `docs/brand/`.

### Icons
The app uses **Ionicons** (free at ionic.io/ionicons), outline style. Use the same set for slide icons. The contactless symbol is the brand's motif.

### Layout feel
- Lots of dark space. One idea per slide.
- Rounded corners everywhere; pill-shaped buttons/tags.
- Use soft shadows **only** on card shapes so they look like physical cards. Everything else is flat.
- Phone screenshots look best on the dark background with a thin rounded phone frame, or none at all.

---

## 12. Words and tone

The tone is friendly, plain and short, like a good bank app.

| Say | Avoid (on main slides) |
| --- | --- |
| card | wallet address, public key |
| pay, get paid, tap | transfer, transaction, sign |
| £4.50 | 4.5 USDC, tokens |
| "Hold near reader to pay" | "Initiate NFC handshake" |

Real lines from the app you can quote: *"Hold near reader to pay"*, *"Swipe to pay £4.50"*, *"Paid"*, *"Next customer"*, *"Its key never leaves this phone."*

Save the technical terms (Solana Pay, NFC card emulation, USDC, devnet) for the "Under the hood" slide.

---

## 13. Things not to claim ⚠️

- **No real money yet.** It's a test network with demo balances. Don't say "live", "launched" or "processing payments".
- **No users, customers, merchants or testimonials exist.** Don't invent quotes, user counts or stats. Any example names and amounts (Sam, Corner Café, £4.50) should read as examples.
- **Round-up investing isn't built.** Present it as "next" or "planned".
- **Android only** for now.
- The feel was inspired by modern bank and phone-wallet apps, but **don't use other companies' logos, names or screenshots** on the slides.

---

## 14. Suggested slide outline

1. **Title**: logo, "Solana Swipe", tagline, team names.
2. **The problem**: paying with crypto in person is clunky; card terminals need hardware.
3. **The idea**: pay like a contactless card, settled on Solana. Phone-to-phone photo or illustration.
4. **How it works**: three steps: *Hold → Check → Swipe*. Use the Pay confirm-sheet screenshot.
5. **Three modes**: Pay / Receive / Merchant, one column each.
6. **Cards**: each card is a wallet, with unique artwork and a default card. Home screenshot.
7. **For merchants**: till sends the bill, customer taps, Paid, next customer. Terminal screenshot.
8. **Demo**: live demo or a 20–30 s video of two phones and the Paid moment on both.
9. **Under the hood**: Solana Pay, NFC card emulation, keys on device, merchant API.
10. **What's next**: real payments, round-up investing, iOS.
11. **Thanks / Q&A**: logo + contact.

---

## 15. What you'll need from the team

- [ ] Screenshots from a real phone: Home, Pay confirm sheet, Paid, Merchant terminal (with a bill), New card.
- [ ] A short screen recording or phone video of a tap-to-pay with "Paid" landing on both phones.
- [ ] Team names and roles for the title and closing slides.
- [ ] Confirmation of the tagline and whether to show the round-up investing idea.
