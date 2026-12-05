---
name: Solana Swipe
description: A wallet on the Solana rail. One centred card, hold near a reader, swipe to pay.
colors:
  surface-base: "#121116"
  surface-container: "#1C1B21"
  surface-raised: "#27262D"
  outline: "#36343D"
  on-surface: "#ECE9F1"
  on-surface-muted: "#ADA9B8"
  on-surface-faint: "#8A8694"
  solana-green: "#14F195"
  on-green: "#04140C"
  green-wash: "rgba(20,241,149,0.12)"
  tonal-purple: "#2A2338"
  on-tonal: "#E6DAFF"
  solana-purple: "#9945FF"
  danger: "#FF6B81"
typography:
  display-counter:
    fontFamily: "Momo Trust Sans"
    fontSize: "80px"
    fontWeight: 700
    lineHeight: "90px"
    letterSpacing: "-2.5px"
  display-entry:
    fontFamily: "Momo Trust Sans"
    fontSize: "72px"
    fontWeight: 700
    lineHeight: "80px"
    letterSpacing: "-2px"
  display-amount:
    fontFamily: "Momo Trust Sans"
    fontSize: "60px"
    fontWeight: 700
    lineHeight: "68px"
    letterSpacing: "-1.8px"
  display:
    fontFamily: "Momo Trust Sans"
    fontSize: "52px"
    fontWeight: 700
    lineHeight: "60px"
    letterSpacing: "-1.2px"
  card-balance:
    fontFamily: "Momo Trust Sans"
    fontSize: "30px"
    fontWeight: 700
    letterSpacing: "-0.6px"
  headline:
    fontFamily: "Momo Trust Sans"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: "32px"
    letterSpacing: "-0.4px"
  title:
    fontFamily: "Momo Trust Sans"
    fontSize: "22px"
    fontWeight: 600
  title-sm:
    fontFamily: "Momo Trust Sans"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: "24px"
  body:
    fontFamily: "Momo Trust Sans"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "22px"
  body-sm:
    fontFamily: "Momo Trust Sans"
    fontSize: "14px"
    fontWeight: 400
  button:
    fontFamily: "Momo Trust Sans"
    fontSize: "16px"
    fontWeight: 600
    letterSpacing: "0.1px"
  label:
    fontFamily: "Momo Trust Sans"
    fontSize: "13px"
    fontWeight: 500
    letterSpacing: "0.2px"
  mono:
    fontFamily: "monospace"
    fontSize: "13px"
rounded:
  thumb: "8px"
  sm: "10px"
  mini-card: "12px"
  md: "14px"
  card: "18px"
  lg: "20px"
  sheet: "28px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.solana-green}"
    textColor: "{colors.on-green}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "56px"
  button-secondary:
    backgroundColor: "{colors.tonal-purple}"
    textColor: "{colors.on-tonal}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "56px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.on-surface}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "56px"
  input:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: "15px 16px"
  status:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: "16px"
  container:
    backgroundColor: "{colors.surface-container}"
    rounded: "{rounded.lg}"
    padding: "18px"
  chip:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "44px"
  chip-selected:
    backgroundColor: "{colors.green-wash}"
    textColor: "{colors.solana-green}"
  wallet-card:
    backgroundColor: "{colors.surface-container}"
    textColor: "#FFFFFF"
    rounded: "{rounded.card}"
  swipe-track:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.pill}"
    height: "76px"
  swipe-knob:
    backgroundColor: "{colors.solana-green}"
    textColor: "{colors.on-green}"
    rounded: "{rounded.pill}"
    size: "64px"
  avatar:
    backgroundColor: "{colors.tonal-purple}"
    textColor: "{colors.on-tonal}"
    rounded: "{rounded.pill}"
    size: "40px"
  sheet:
    backgroundColor: "{colors.surface-container}"
    rounded: "{rounded.sheet}"
    padding: "22px"
---

# Design System: Solana Swipe

## Overview

**Creative North Star: "The Card in Your Hand"**

Solana Swipe behaves like a phone wallet, not a crypto app. Home is one centred card at a time, the size of a real bank card (ID-1, 1.586:1), with roughly 20dp of each neighbour showing so you know there is more to swipe to. Under it the reader is already armed: a contactless mark and "Hold near reader to pay". There is nothing to press to pay. Everything else on the screen (two tonal pills, an activity list, a devnet note) waits quietly below.

The world is a dark Material 3 tonal stack lit by one colour. Solana green means "this acts" or "this succeeded"; purple, in its quiet tonal-container form, carries every secondary action. The colour lives on the card faces: smooth Solana-family gradients with one soft light bloom, no illustration, no pattern. One type family, Momo Trust Sans, runs from 80px counter amounts down to 13px labels. Big money figures are tight and heavy. Everything else is plain and friendly.

Density is low and the rhythm is calm. Pills are 56dp tall, list rows 72dp, sheets rise from the bottom with a 28dp top radius. Motion is physical and short: cards ease back as they leave the centre, the contactless mark breathes while the reader is live, and Paid springs a green check that draws itself.

**Key Characteristics:**
- One centred ID-1 card, neighbours peeking, page dots under it.
- Dark tonal surfaces (#121116 → #1C1B21 → #27262D), no borders except on inputs, ghost buttons and the add-card tile.
- Solana green is the only action and success colour; tonal purple carries secondary actions.
- Card faces are two-stop Solana-family gradients with one soft bloom.
- Momo Trust Sans everywhere; Ionicons for every icon.
- Fully rounded pills for actions; generous card and sheet radii.

## Colors

A near-black violet tonal stack with one electric green, and purple used tonally rather than loudly.

### Primary
- **Solana Green** (`solana-green`): The only action colour. Primary pills, the swipe-to-pay knob, the live contactless mark, the selected-card check, the selected asset in the USDC/SOL toggle, received amounts in activity, the Paid circle, cursor and selection colour in inputs. Text on it is always **Deep Green Ink** (`on-green`), never white.
- **Green Wash** (`green-wash`): A 12% tint of the green. Fills the swipe track behind the knob as it travels and backs a selected chip.

### Secondary
- **Tonal Plum** (`tonal-purple`) with **Lavender Ink** (`on-tonal`): The Material tonal-container pair for secondary actions: the Receive / Merchant pills, the profile avatar, the add-card circle.
- **Solana Purple** (`solana-purple`): Appears only as the first stop of the Solana gradient (brand mark) and in card-face palettes. It is never a flat fill for UI.

### Neutral
- **Night Ink** (`surface-base`): Every screen background, headers included (no header shadow).
- **Container** (`surface-container`): Grouped containers, inputs, status panels, the pay sheet, the add-card tile.
- **Raised** (`surface-raised`): The step above container: the swipe track, initials avatars in activity, the details panel inside the pay sheet, the idle NFC disc.
- **Outline** (`outline`): Input strokes, ghost-button strokes, inactive page dots, the sheet grabber.
- **Mist** (`on-surface`): Primary text and the active page dot.
- **Muted Lilac-Grey** (`on-surface-muted`): Secondary lines, labels, subtitles.
- **Faint** (`on-surface-faint`): Placeholders, hints, the devnet footnote, the idle contactless mark.
- **Alarm Pink** (`danger`): Error status stroke, icon and text. Nothing else.

### Card faces
Each card face picks one two-stop pair from a fixed set, chosen deterministically from the wallet address: purple→green (#7B3FE4→#14C98A), indigo→purple (#5B2BD9→#9945FF), deep green→green (#0F8F6A→#14F195), blue→cyan (#2A3BD6→#00B8E6), magenta (#A01FD6→#E04FBF), graphite violet (#2E2A3A→#6B5A8E). The gradient runs bottom-left to top-right, with one white radial bloom (32% at centre, fading out) near the top-right and a faint diagonal sheen (10% white to 18% black). Text on faces is white.

### Named Rules
**The One Green Rule.** Solana green marks the thing that acts or the thing that succeeded. If it isn't tappable, live, selected or paid, it isn't green.

**The Tonal Secondary Rule.** Secondary actions are tonal plum pills with lavender ink. Never a second saturated colour, never purple as a solid button.

**The Colour Lives on the Card Rule.** Chrome stays dark and neutral; the gradients belong to card faces and the brand mark.

## Typography

**Display Font:** Momo Trust Sans 700 (embedded; Android resolves by file name, so pick the weight file and never set fontWeight)
**Body Font:** Momo Trust Sans 400 / 500 / 600
**Label/Mono Font:** System monospace, only for wallet addresses and raw payloads

**Character:** One friendly geometric family carrying the whole app. Money figures are heavy with negative tracking; everything around them is plain sentence case.

### Hierarchy
- **Display Counter** (700, 80/90, -2.5): The amount on the merchant terminal, read from across a counter.
- **Display Entry** (700, 72/80, -2): The amount being typed; the £ prefix sits at 48.
- **Display Amount** (700, 60/68, -1.8): The amount in the pay sheet and on the Receive request.
- **Display** (700, 52/60, -1.2): The Paid amount and other hero figures.
- **Card Balance** (700, 30, -0.6): The balance on a card face, bottom-left.
- **Headline** (600, 26/32, -0.4): Screen-level headings inside content.
- **Title** (600, 20–22): The app-bar name (22), stack header titles (20), the payee in the pay sheet (22).
- **Title Small** (600, 17–18): Card names, "Recent activity", "Hold near reader to pay" (18), the swipe-to-pay label.
- **Body** (400, 16/22): Running text and subtitles. Activity names use 500 at 16.
- **Body Small** (400, 14): Second lines: "Everyday · Default card", activity meta.
- **Button** (600, 16, +0.1): Every pill label.
- **Label** (500, 13, +0.2): Field labels and the "Pay with" label above the card picker.

### Named Rules
**The Heavy Money Rule.** Amounts are the only text at 700 with tight negative tracking. Use tabular figures in lists.

**The Sentence Case Rule.** Labels, buttons and headings are sentence case. Tracked uppercase is not part of the type system.

## Layout

A single phone column with 20dp side margins, edge to edge on Android. Screens stack sections with a 16dp gap; Home uses larger breaks (16 to the carousel, 22 to the pay state, 18 to the actions, 32 to activity). Spacing steps are 4, 8, 12, 16, 20 and 32.

The Home carousel is the one layout that breaks the margin: card width is screen width − 64dp (20dp peek + 12dp gap each side), snapping at card width + 12. Page dots sit 10dp below: 6dp dots, the active one stretched to 18dp in Mist, the rest in Outline.

Action pairs sit side by side at equal width with a 12dp gap. List rows are 72dp minimum with a 40dp circular leading avatar and 16dp gap. Footer actions pin to the bottom above the safe-area inset and lift above the keyboard by measured IME height.

## Elevation & Depth

Depth is tonal, not shadowed. Surfaces step from Night Ink to Container to Raised; headers have no shadow. Wallet cards are the one exception: a soft drop shadow lifts them off the page so they read as physical objects. Bottom sheets sit over a 65% black scrim.

### Shadow Vocabulary
- **Card lift** (`shadow 0 6px 12px rgba(0,0,0,0.35)`, Android elevation 6): Wallet cards in the carousel only.
- **Scrim** (`rgba(0,0,0,0.65)`): Behind the pay sheet.

### Named Rules
**The Tonal Step Rule.** To separate a surface, move it one tonal step up. Don't add a border or a shadow.

**The Only Cards Float Rule.** Only wallet cards cast a shadow.

## Shapes

Soft and friendly. Every action is a full pill (buttons, chips, the asset toggle, the swipe track and knob, avatars). Wallet cards have 18dp corners on a 1.586 ratio; the large card on card detail and new-card screens uses 20dp; small card thumbnails in the picker and on Paid use 12dp, the settings list thumbnails 8dp. Containers and QR plates use 20dp, inputs and status panels 14dp, the raw payload block 10dp. Bottom sheets round only their top corners, at 28dp. The brand mark is a gradient tile with corners at 30% of its size.

## Components

### Buttons
Full pills, 56dp tall, confident and quiet.
- **Shape:** fully rounded (999), 24dp horizontal padding, optional 19dp leading Ionicon with 8dp gap.
- **Primary:** Solana green with deep green ink. One per screen at most.
- **Secondary:** tonal plum with lavender ink. Home's Receive and Merchant.
- **Ghost:** transparent with a 1dp outline stroke and Mist text, for lesser actions.
- **Pressed / Disabled:** Android ripple (dark ink on green, 12% white on others); disabled drops to 40% opacity; loading swaps the label for a spinner in the label colour.

### Chips
- **Style:** 44dp pill, Container fill, 1.5dp outline stroke, 15px 700 text.
- **State:** selected turns the stroke and text green over a green wash; pressed dims to 70%.

### Cards / Containers
- **Corner Style:** 20dp.
- **Background:** Container on Night Ink; nested detail panels use Raised at 14dp.
- **Shadow Strategy:** none (see Elevation).
- **Border:** none.
- **Internal Padding:** 18–20dp with 12–14dp gaps.

### Inputs / Fields
- **Style:** Container fill, 1dp outline stroke, 14dp corners, 15×16 padding, 17px medium text; 13px label above, 13px faint hint below.
- **Focus:** the cursor and selection turn green. No focus ring or glow.
- **Error:** shown by a Status panel below, not by restyling the field.

### Status
A centred panel (Container, 1.5dp outline, 14dp corners, 16dp padding) with 16px semibold text and an optional spinner. The error tone turns stroke, icon (alert-circle) and text Alarm Pink.

### Navigation
Native stack headers on Night Ink, Mist tint, 20px semibold titles, no shadow. Home replaces the header with its own 56dp app bar: 28dp brand mark, "Solana Swipe" at 22px, and a 40dp tonal initials avatar that opens settings. The merchant terminal is full-screen with a round close button.

### Wallet Card (signature)
An ID-1 card (1.586:1, 18dp corners, card lift shadow) with a gradient face. White card name top-left (18px semibold), a contactless mark top-right (Ionicons "wifi" rotated 90°, 85% white), balance bottom-left in Card Balance, "•• last4" bottom-right at 80% white. Off-centre cards scale to 0.94 and fade to 0.55. Tapping a neighbour centres it; tapping the centred card opens it. The last slot is an add-card tile: Container with a 1dp outline, a 52dp tonal circle holding a plus.

### Ready to Pay
Under the centred card: a 34dp contactless mark (green when live, faint otherwise) that breathes between 100% and 45% opacity over 2.2s, an 18px semibold line ("Hold near reader to pay"), and a 14px muted line naming the card and whether it is the default.

### Swipe to Pay
The only way to send money. A 76dp Raised pill track with a 64dp green knob carrying an arrow. Dragging fills a green wash behind the knob and fades the label; past 85% it completes with a heavy haptic, otherwise it springs back.

### Card Picker
A horizontal row of 128dp card thumbnails (12dp corners) with name and balance below. The selected card is at full opacity with a 24dp green check disc top-right; others sit at 50%.

### Paid
Full-screen on Night Ink. A 112dp green circle springs in, a deep-ink check draws itself, a green ring expands and fades, "Paid" and the Display amount rise in, then a 168dp mini card of the paying card slides up. Success haptic, then a heavy one at 480ms.

### NFC Pulse (merchant)
A Raised disc with a green contactless mark and three staggered faint rings radiating outward (1.8s, or 0.9s once tapped); on tap the disc turns green with a check.

## Do's and Don'ts

### Do:
- **Do** keep one centred card on Home, sized screen − 64dp, with neighbours peeking and page dots below.
- **Do** keep the reader armed on Home and say "Hold near reader to pay"; confirm every payment with Swipe to Pay.
- **Do** use Solana green (#14F195) only for actions, live state, selection and success, with deep green ink (#04140C) on it.
- **Do** use tonal plum pills for secondary actions.
- **Do** separate surfaces by tonal step (#121116 → #1C1B21 → #27262D).
- **Do** set money in Momo Trust Sans 700 with negative tracking, and every other line in sentence case.
- **Do** draw every icon from Ionicons; the contactless mark is "wifi" rotated 90°.

### Don't:
- **Don't** add a "Pay with…" or "Pay" button on Home; holding the phone near a reader is the action.
- **Don't** add focus rings, glows, or outlines to show selection; use the green check, opacity and scale.
- **Don't** put illustration, pattern or texture on card faces; one gradient, one bloom, one sheen.
- **Don't** use purple as a solid button fill or introduce a second saturated UI colour.
- **Don't** add shadows to anything except wallet cards.
- **Don't** use tracked uppercase eyebrows or labels.
- **Don't** use a second typeface for display; Momo Trust Sans carries every size.
