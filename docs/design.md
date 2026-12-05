# Solana Swipe: design and story brief

A brief for building a presentation about **Solana Swipe**. It covers what the app is, how it works, what each screen looks like, and the visual style to use on the slides. You shouldn't need to open the code.

> **Status:** hackathon build, December 2026. Android only. Payments are **real transactions on Solana's test network (devnet)**, which uses free test tokens with no real value. Please read "Things not to claim" before writing any slide copy.

---

## 1. The app in one line

**Solana Swipe lets you pay someone by tapping phones together, the same way you'd tap a contactless bank card, and the payment settles on Solana.**

The app's own welcome line: *"Tap your phone to pay anyone, anywhere. Your money, on Solana."*

Other tagline ideas (suggestions only, none is official):
- *Tap. Swipe. Paid.*
- *Contactless, on Solana.*
- *Any phone is a card. Any phone is a terminal.*

---

## 2. The pitch

**Problem.** Paying with crypto face to face is awkward. You copy long addresses, scan QR codes, choose a network and think in tokens. On the merchant side, taking card payments means terminal hardware and a card network in the middle.

**Idea.** Make it work like a contactless card. Open the app, hold your phone near the other phone, check the amount, swipe to pay. Done.

**What's different:**
- **Any phone can be the card or the terminal.** The receiving phone uses its NFC chip to act like a contactless tag holding a payment request, so neither side needs extra hardware.
- **It feels like a bank app, not a crypto app.** People see dollar amounts, names and cards. Wallet addresses and chain details are hidden one tap away.
- **It uses open standards.** Payment requests are standard *Solana Pay* links, so other Solana Pay wallets can read them too. Recovery phrases follow the same standard as popular Solana wallets, so you can bring the wallet you already have.
- **Spare change investing.** When you pay a shop, the app can round the bill up and put the difference into a stock (see section 7).

---

## 3. Who it's for

- **Everyday people** paying each other face to face: splitting dinner, paying a friend back, buying tickets. They don't need to understand crypto.
- **Small merchants** such as cafés, market stalls and pop-ups. They use the same app as a card terminal beside the till: the till sends the bill and the phone asks the customer to tap.

---

## 4. The three modes

| Mode | Who uses it | What happens |
| --- | --- | --- |
| **Pay** | The person paying | Hold your phone near the other phone or the till. A sheet slides up over your wallet with who you're paying and how much. Swipe to pay. |
| **Receive** | A person getting paid | Type an amount in dollars (and an optional note). Your phone becomes the "tag". The other person taps and pays. |
| **Merchant** | A shop or stall | Opened from Settings. The phone sits on the counter as a terminal. Bills arrive from the till automatically. The customer taps with Pay, and the terminal shows **Paid** before moving on to the next customer. |

---

## 5. How a payment works (plain version)

```
  RECEIVER'S PHONE                         PAYER'S PHONE
  ────────────────                         ─────────────
  1. Enters $4.50                          
     → phone becomes an NFC "tag"          
       holding a payment request           
                                           2. Holds phone near it
                              ◄── tap ───     (Home is always ready)
                                           3. Sees: "Sam · $4.50 · Coffee"
                                              and which card will pay
                                           4. Swipes to pay
  5. Spots the payment on Solana  ◄────── payment sent on Solana
     → "Received" ✓                        → "Paid" ✓
```

- **NFC first, QR code as a backup.** If NFC isn't available, the same request is shown as a QR code.
- **Nobody gets surprised.** You always see the amount, who it's going to and which card pays *before* you swipe.

---

## 6. Getting started and cards (a key idea for the deck)

**First launch.** You don't need an account or an email. Instead you get a short setup:
1. **Welcome**: two tilted cards, the logo, and *"Tap your phone to pay anyone, anywhere."*
2. Choose **Create a new wallet** or **Bring your wallet**.
3. To create one: enter your name ("People see this name when you ask them to pay you"), learn why the recovery phrase matters, write down **12 words**, then tap the right word for three numbered slots to prove you wrote them down.
4. To bring one: paste the recovery phrase or private key from the wallet app you use now (Phantom, Solflare and others).
5. **Ready**: "Your Everyday card is ready. Hold your phone near a reader to pay."

**Cards:**
- **Each card is its own wallet.** Your first card is **"Everyday"**. You can add more (Savings, Bills, Market stall, Travel, Treats…), and one recovery phrase backs them all. Imported wallets become cards too.
- **Each card gets unique artwork** made from its wallet address: a smooth Solana-coloured gradient.
- **Balances show in dollars.** The total uses the live SOL price, with the SOL amount underneath.
- **The card in the middle of the screen pays.** Swipe sideways to choose a different card.
- **One card is the default for contactless.** It's pre-selected every time. If you swipe to another card for one payment, the app goes back to the default afterwards.
- Keys and the recovery phrase never leave the phone. They're kept in Android's secure storage.

---

## 7. Round-ups: spare change into stocks (newest feature)

- Switch it on **per card** under *"Round up shop payments"* and pick a stock: **S&P 500 (SPY), Apple, NVIDIA or Tesla**.
- When that card pays a shop bill of, say, **$4.30**, the shop gets exactly $4.30. The bill rounds up to $5.00, and the **$0.70** difference buys a small slice of your stock.
- **Before you swipe**, the pay sheet shows *"Rounds up to $5.00 · $0.70 into AAPL"*.
- **After you pay**, the Paid screen shows what you bought, e.g. *"$0.70 round-up bought 0.0031 AAPL"*.
- **Card details** show which stocks the card holds and what they're worth.
- Only shop payments round up. Paying a friend doesn't.
- The round-up is a separate step, so if it fails the shop payment still goes through.
- **On the test network the stocks are stand-in tokens**, priced live from the real tokenised versions of those stocks on Solana.

This feature was still being finished when this brief was written. Check the latest build before taking screenshots.

---

## 8. Screen tour

Screens in demo order. **📸 = take a screenshot of this for the slides.**

### Welcome 📸
Two tilted gradient cards, the logo, "Solana Swipe", the welcome line, and two buttons: **Create a new wallet** and **Bring your wallet**. It makes a strong title-slide image.

### Home 📸 (the hero screen)
```
┌──────────────────────────────┐
│ [◆] Solana Swipe        (AL) │  ← logo, name, avatar → Settings
│                              │
│▐ ┌────────────────────────┐ ▌│  ← one card centred, the edges of
│▐ │ Everyday           )))  │ ▌│    the next/previous cards peeking
│▐ │                        │ ▌│
│▐ │ $42.00          •• 7Gx2 │ ▌│
│▐ └────────────────────────┘ ▌│
│   ))) Hold near reader to pay│  ← always ready, no button to press
│                              │
│ ┌──────────────────────────┐ │
│ │ ↓  Receive money       › │ │
│ └──────────────────────────┘ │
│ Recent activity              │
│ (AB) Alex B.        +$12.00  │
│ (CS) Corner Café     −$3.20  │
│        Solana devnet         │
│                 [ + Add card]│
└──────────────────────────────┘
```

### Pay 📸
- **When you tap from Home**, the confirm sheet slides up over your wallet. It shows the payee's name, a big amount (e.g. **$4.50**), the note, the card that pays, the round-up line if it's on, and a **"Swipe to pay $4.50"** slider with a green knob. This is the best screenshot in the app.
- The Pay screen can also be opened on its own. It shows a pulsing contactless disc with "Hold near reader to pay", a row of your cards, and an option to scan a QR code.
- It accepts SOL, USDC or other Solana tokens. SOL and USDC show as a dollar amount; other tokens show the token amount.

### Paid 📸
- A green circle springs in, a tick draws itself, then **"Paid"**, the amount and "to Sam" appear, and a mini version of the card that paid slides up. The phone gives a little buzz.
- If a round-up happened, a line underneath says what it bought.
- The receiver's phone shows the same moment as **"Received"**.

### Receive
- Choose the card to receive into, type an amount **in dollars** (the app shows the SOL equivalent at the live price, or you can choose USDC), and add an optional note ("Dinner, tickets…").
- The next screen shows a big amount, a pulsing NFC disc and "Hold their phone to the back of yours". After the tap it changes to "They've got the request. Waiting for payment…".

### Merchant terminal 📸
- Opened from **Settings → Open merchant terminal**. It's full screen and built to be read from across a counter.
- It shows "Waiting for an order". Then the bill arrives in **very large type** (e.g. $8.40) with "Hold your phone near this one". Merchant bills are in USDC, a digital dollar.
- After payment it shows **Paid** and a **"Next customer"** button.
- If the till is offline, the merchant can type an amount manually.
- A simple web page stands in for the till for the demo. It builds a "bill of items" and sends it to the phone, which works well on a demo slide.

### Card details
A smaller card at the top with "Everyday •••• 1234" and its balance. Below are simple rows:
- **Default for contactless**, **Rename card** and **Request money to this card**.
- **Show QR code**, **Copy address** and **View on Solana Explorer**.
- **Round up shop payments**, plus any stocks the card holds.
- Buttons to get free test tokens (devnet SOL and USDC).

### New card / Import a wallet
- **New card**: a live preview of the card's real artwork, a name field and quick-pick names. Footnote: *"Its own wallet. This artwork is made from its address."*
- **Import a wallet**: paste a recovery phrase or private key from another wallet app.

### Settings
- **Cards**: your cards, Add a card, Import a wallet.
- **You**: display name.
- **Security**: Show recovery phrase, Remove wallets from this phone.
- **Merchant**: Open merchant terminal, Terminal setup.
- **Devnet**: Get devnet SOL.

---

## 9. Signature moments (worth animating or filming)

1. **Welcome**: the two tilted cards on the first screen.
2. **Swiping between cards** on Home: the centred card is full size and the others shrink back slightly and fade.
3. **The breathing contactless symbol**: it gently pulses whenever the phone is ready to pay.
4. **Phones back to back**, then the confirm sheet slides up over the wallet.
5. **Swipe to pay**: drag the green knob right; the track fills green; strong haptic buzz.
6. **The Paid moment**: green circle, a tick that draws itself, then the card slides up, plus "round-up bought 0.0031 AAPL".

**For the live demo or video:** two Android phones held back to back. The "Paid" moment landing on **both** phones is the money shot.

---

## 10. Under the hood (one slide, keep it light)

- **Android app** built with React Native / Expo.
- **NFC "card emulation"** lets the receiving phone pretend to be a contactless tag that holds the payment request.
- **Solana Pay**, the open standard for payment requests on Solana. Payments default to **SOL**, and the app also takes **USDC** (a digital dollar) or other Solana tokens. Amounts show in **US dollars** using the live SOL price.
- **Real transactions on devnet**: each request has a unique reference, which lets the receiver find the exact payment on the blockchain and confirm it.
- **Standard recovery phrases**: 12 words, compatible with Phantom, Solflare and Backpack. Keys stay on the device in Android secure storage.
- **Merchant API**: the shop's till or EPOS sends bills to the phone, and the phone reports back when they're paid.
- **Round-ups**: after a shop payment, one extra transaction swaps the spare change for a stock token.

---

## 11. What's built and what's next

| Built (on devnet) | Next |
| --- | --- |
| Pay, Receive and Merchant flows over NFC + QR, with real transactions | Main network (real money) |
| Multiple cards, default card, card artwork | Real tokenised stocks for round-ups (devnet uses stand-ins) |
| Recovery phrase setup, import from other wallets | Connecting to a real shop till (the demo uses a stand-in till page) |
| Dollar display, SOL default, any Solana token | iOS version |
| Swipe to pay, Paid celebration, round-ups (newest) | |

---

## 12. Visual style for the slides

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
- A **rounded square** (corner radius about 30% of its width) filled with the **Solana gradient**, purple `#9945FF` at the top-left to green `#14F195` at the bottom-right, with a dark contactless symbol (three curved lines) in the middle.
- A ready-made copy is in this folder: **`docs/brand-mark.svg`** (PowerPoint can insert SVGs and keeps them sharp).
- The current app icon file in `assets/` is a placeholder. **Don't use it.**

### Icons
The app uses **Ionicons** (free at ionic.io/ionicons), outline style. Use the same set for slide icons. The contactless symbol is the brand's motif.

### Layout feel
- Lots of dark space. One idea per slide.
- Rounded corners everywhere; pill-shaped buttons/tags.
- Use soft shadows **only** on card shapes so they look like physical cards. Everything else is flat.
- Phone screenshots look best on the dark background with a thin rounded phone frame, or none at all.

---

## 13. Words and tone

The tone is friendly, plain and short, like a good bank app.

| Say | Avoid (on main slides) |
| --- | --- |
| card | wallet address, public key |
| pay, get paid, tap | transfer, transaction, sign |
| $4.50 | 0.03 SOL, 4.5 USDC, tokens |
| spare change, round-up | swap, mint, SPL token |
| "Hold near reader to pay" | "Initiate NFC handshake" |

Real lines from the app you can quote: *"Tap your phone to pay anyone, anywhere. Your money, on Solana."*, *"Hold near reader to pay"*, *"Swipe to pay $4.50"*, *"Paid"*, *"Next customer"*, *"Round up shop payments"*.

"Recovery phrase" is fine on the getting-started slide. Save the other technical terms (Solana Pay, NFC card emulation, USDC, devnet) for the "Under the hood" slide.

---

## 14. Things not to claim ⚠️

- **No real money yet.** The payments are real transactions, but on the test network with free test tokens. Don't say "live", "launched" or "processing real payments".
- **Round-ups don't buy real shares yet.** On devnet the stocks are stand-in tokens priced from the real ones. Say "invests your spare change in tokenised stocks (stand-ins on the test network)", not "you own Apple shares".
- **No users, customers, merchants or testimonials exist.** Don't invent quotes, user counts or stats. Any example names and amounts (Sam, Corner Café, $4.50) should read as examples.
- **The shop till in the demo is a stand-in page**, not a real point-of-sale system.
- **Android only** for now.
- It's fine to say it works with recovery phrases from Phantom or Solflare, but **don't use other companies' logos or screenshots**. The feel was inspired by modern bank and phone-wallet apps; don't copy their branding either.

---

## 15. Suggested slide outline

1. **Title**: logo, "Solana Swipe", the welcome line, team names. Use the Welcome screen as the image.
2. **The problem**: paying with crypto in person is clunky; card terminals need hardware.
3. **The idea**: pay like a contactless card, settled on Solana. Phone-to-phone photo or illustration.
4. **How it works**: three steps: *Hold → Check → Swipe*. Use the Pay confirm-sheet screenshot.
5. **Three modes**: Pay / Receive / Merchant, one column each.
6. **Getting started and cards**: 12-word setup or bring your wallet; each card is a wallet with its own artwork. Use the Home screenshot.
7. **Round-ups**: $4.30 → $5.00, $0.70 into Apple. Show the pay-sheet line and the Paid line.
8. **For merchants**: the till sends the bill, the customer taps, the terminal shows Paid and moves to the next customer. Use the terminal screenshot.
9. **Demo**: live demo or a 20–30 s video of two phones and the Paid moment on both.
10. **Under the hood**: Solana Pay, NFC card emulation, real devnet transactions, keys on device.
11. **What's next**: main network, real tokenised stocks, a real till, iOS.
12. **Thanks / Q&A**: logo + contact.

---

## 16. What you'll need from the team

- [ ] Screenshots from a real phone: Welcome, Home, Pay confirm sheet (ideally with a round-up line), Paid (with round-up), Merchant terminal with a bill, Card details.
- [ ] A short screen recording or phone video of a tap-to-pay with "Paid" landing on both phones.
- [ ] Team names and roles for the title and closing slides.
- [ ] Confirmation of the tagline.
