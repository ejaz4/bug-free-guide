# Transit demo integration — assessment, plan and implementation

**Status: not committed.** Everything below was done in a local working copy only
(per instruction); nothing has been pushed or merged to `main`.

## 0. What this is actually responding to

The task that triggered this doc described a proof-of-concept branch
`codex/solana-wallet-setup` at commit `a332952`, with files like
`src/app/receive.tsx`, `src/lib/protocol.ts`, `src/lib/transit.ts`,
`polyfill.js`. **Neither that branch nor that commit exist in
[ejaz4/bug-free-guide](https://github.com/ejaz4/bug-free-guide)** — the
remote has only `main` (confirmed via `git ls-remote` and the GitHub API),
and none of the named files match this repo's actual layout (`index.ts` not
`index.js`, `src/polyfills.ts` not `polyfill.js`, no `receive.tsx`/`pay.tsx`
at all — see the earlier code review in this conversation).

So there was nothing to "integrate." Per your direction, this doc instead
treats the PoC description as a **feature spec** and implements it from
scratch against the real `main` (commit `6d88f0d`), reusing as much of the
existing Pay/Receive infrastructure as made sense. Everything under
"File-by-file plan" is therefore "added," not "merged."

## 1. Assessment (of the spec, since there's no code to assess)

The requested feature — two-phone NFC tap-in/tap-out with a zone fare,
settled in devnet SOL — is a reasonable extension of this repo's existing
Solana-Pay-over-NFC pattern. It reuses the same primitives
(`react-native-hce` broadcast, `react-native-nfc-manager` read,
`@solana/kit` signing) the existing Pay/Receive flow already has, just with
a different message shape (a stateful three-step handshake instead of one
static payment-request URL) and a second role (validator) that has to make
a decision (let the rider through) based on something it reads off-chain.

That last part is the one genuinely new piece of risk: Pay/Receive never
had to *trust* anything it read over NFC, because the receiver only ever
displays a request and the chain is the source of truth for whether it got
paid. A transit gate has to open *before* it can prove payment landed, which
is exactly why the security section below is the long one.

Mobile Wallet Adapter, as named in the spec, was **not** wired in — see
Blockers (§7).

## 2. Target architecture for main

```
src/lib/transit/
  protocol.ts     pure — NFC message shape, encode/decode, nonce replay guard
  transit.ts      pure* — stations, zone fare calc, in-memory trip store
  chain.ts        real devnet transfer + memo + confirmation + receipt verification
  walletAdapter.ts  interface + local-keypair impl (MWA impl: not wired, see §7)
  __tests__/      protocol + fare-calc + trip-store tests (jest, pure, no RN)

src/app/transit/
  index.tsx       role picker (rider / validator)
  rider.tsx       tap-in -> read fare -> pay -> broadcast receipt
  validator.tsx   tap-in -> tap-out -> read fare ack -> verify -> show trip log

src/lib/hce.ts     + startBroadcastText (generalizes the existing URL-only broadcast)
src/lib/reader.ts  + readTransitPayload (generalizes the existing solana: URL reader)
```

Design decisions, mapped to the spec's open questions:

- **Rider/validator separation**: own route group (`src/app/transit/`), own
  lib namespace (`src/lib/transit/`). Nothing here imports from or is
  imported by the existing Pay/Receive/Merchant code, except the two
  generalized NFC primitives above and the existing wallet/signing helpers.
- **Route naming**: `rider.tsx` / `validator.tsx`, not `receive.tsx`/`pay.tsx`
  — avoids colliding with this app's own Pay/Receive vocabulary, which means
  something different (a person paying another person, not a fare gate).
- **Wallet state at the root?** No. `getOrCreateKeypair()` is already a
  module-level singleton promise (`lib/solana/wallet.ts`); every screen that
  needs a signer calls it directly through `walletAdapter.ts`. Lifting it
  into root-level React state would only add a render dependency nothing
  here needs.
- **Open-trip storage**: in-memory (`lib/transit/transit.ts#tripStore`), not
  SecureStore, not a backend. Trips hold no secret material — only public
  addresses, station ids and amounts — so there's nothing in them that
  benefits from Keystore-backed encryption, and there's no backend to put
  them in (see Blockers). This is a conscious scope limit, not an oversight.
- **Protocol independent of UI**: `protocol.ts` and `transit.ts` have zero
  React Native or `@solana/kit` imports (checked — they only touch
  `crypto.getRandomValues`, same convention as `lib/solana/url.ts` and
  `lib/solana/reference.ts`), so they run under plain `jest`, not
  `jest-expo`, and are testable without a device.
- **Settlement adapter**: `walletAdapter.ts` defines a `WalletAdapter`
  interface (`getAddress`, `getSigner`) with one implementation today
  (`localKeypairAdapter`, wrapping the existing custodial key). A Mobile
  Wallet Adapter implementation slots in behind the same interface later —
  see §7 for why it isn't there yet.
- **Memo ↔ charge association**: the real devnet transfer carries an SPL
  Memo instruction containing the `chargeId`. `verifyReceipt`
  (`lib/transit/chain.ts`) decodes the confirmed transaction and checks the
  memo matches the charge it's being presented against, in addition to
  checking recipient and amount — see §4, finding 1.

## 3. File-by-file plan

| File | Action | Why |
| --- | --- | --- |
| `src/lib/transit/protocol.ts` | add | Message shapes (`credential`/`charge`/`receipt`), versioned, with a TTL and a per-device nonce ledger for basic replay rejection. |
| `src/lib/transit/transit.ts` | add | Stations/zones, pure `calcFareLamports`, in-memory `tripStore`. |
| `src/lib/transit/chain.ts` | add | Real devnet SOL transfer with memo, signature-status polling, and `verifyReceipt` (decodes + checks the confirmed tx). |
| `src/lib/transit/walletAdapter.ts` | add | `WalletAdapter` interface; `localKeypairAdapter` wraps existing `lib/solana/wallet.ts`; `mobileWalletAdapter` left `null` with a blocker comment. |
| `src/lib/hce.ts` | edit | Added `startBroadcastText` alongside the existing `startBroadcast` (URL). Existing Pay/Receive callers are untouched. |
| `src/lib/reader.ts` | edit | Factored the tag-read/cancel plumbing out of `readSolanaUrl` into `readNdefStrings`, added `readTransitPayload` on top of it. `readSolanaUrl`'s behavior is unchanged. |
| `src/app/transit/index.tsx` | add | Role picker, with the required "TfL-style... not affiliated... cannot operate real TfL or EMV readers" disclaimer. |
| `src/app/transit/rider.tsx` | add | Tap-in broadcast -> read fare -> pay -> broadcast receipt, explicit per-step buttons (see §6 for why manual steps, not an automatic state machine). |
| `src/app/transit/validator.tsx` | add | Station/operator config, tap-in, tap-out -> fare -> broadcast -> read receipt -> verify -> trip log. |
| `src/app/_layout.tsx` | edit | Registered the three new routes with titles. |
| `src/app/index.tsx` | edit | Added a "Transit demo" entry point button on Home. |
| `src/lib/transit/__tests__/protocol.test.ts` | add | Roundtrip + validation + nonce-ledger tests. |
| `src/lib/transit/__tests__/transit.test.ts` | add | Fare-calc + trip-store tests. |
| `package.json` | edit (via `npx expo install`) | Added `@solana-program/system`, `@solana-program/memo` for the real transfer + memo instructions. |

Nothing under `android/`/`ios/` was touched (neither exists in this repo —
they're generated); no config plugin changes were needed since the existing
`plugins/withReactNativeHce.js` already registers the HCE service this
reuses.

## 4. Security issues, ranked

1. **(Addressed in this change) Receipt trust gap.** The spec itself flags
   that a validator seeing "a signature exists" isn't the same as "this
   charge was paid." `verifyReceipt` now decodes the confirmed transaction
   and checks the `system` transfer's destination and lamport amount, and
   that an `spl-memo` instruction carries this exact `chargeId`, before the
   validator marks a trip `confirmed`. This closes the specific gap the
   task called out — but see #2 and #3, which limit how much that's worth.

2. **(Not addressed — architectural limit) No signatures on NFC messages.**
   A credential is a bare claimed address; a charge is a bare claimed
   amount/operator; nothing is signed by the phone that sent it. A phone
   that can get into NFC range of the validator (or capture + replay a
   broadcast) can claim to be any address, or feed the validator a forged
   `charge` with a lower fare than it will actually display to the rider,
   or a forged `receipt` pointing at someone else's real payment to the
   real operator. The nonce ledger (§2) stops *literal replays* of a
   captured message, not forgery of a fresh one. **Real fix** needs the
   rider to sign the credential (and ideally the charge-ack) with their
   wallet key, which only becomes natural once a real wallet — in-app key
   or MWA — is doing the signing UI the rest of this flow assumes exists.

3. **(Not addressed — architectural limit) Single-validator trust.** Trip
   state lives in that one phone's memory. There's no way for a second gate,
   or a backend, to know a trip is open, so nothing stops two different
   exit gates from each accepting a tap-out for the same entry if the rider
   is physically fast enough to get fobbed in at one and tap a *different*
   validator's exit before the first one's in-memory state is consulted —
   there's nothing to consult. This is explicitly out of scope per the
   spec's own framing (no shared backend yet) but worth stating plainly:
   it's not a bug to fix in this pass, it's the reason this is a
   single-gate demo and not a transit system.

4. **(Not addressed, lower severity) Manual operator address.** The
   validator operator enters the payout wallet by hand, so a typo (not
   malice) sends real devnet SOL to the wrong address. Low severity because
   it's devnet funds and the spec calls this out as a known, accepted demo
   shortcut, not something to fix here.

5. **(Not addressed, lowest severity) No expiry enforcement beyond message
   TTL.** `MESSAGE_TTL_MS` (2 minutes) bounds how long a captured message is
   useful, which is a *speed bump*, not a security boundary — see #2. Worth
   tightening only after #2 has a real fix underneath it.

## 5. Implementation

Implemented, per §3, in this working copy (not committed/pushed):
`src/lib/transit/{protocol,transit,chain,walletAdapter}.ts`,
`src/app/transit/{index,rider,validator}.tsx`, the `hce.ts`/`reader.ts`
extensions, the two route/layout edits, and tests.

Everything **except** the real on-chain transfer/verify path (`chain.ts`)
and the Mobile Wallet Adapter integration (`walletAdapter.ts`, not wired —
see §7) is wired for real, in the sense of "this is the actual logic that
will run on a device," not mocked placeholder logic — unlike
`lib/solana/chain.ts`, which is explicitly mocked by this repo's existing
convention. `chain.ts` here *is* real (a genuine devnet SOL transfer with a
memo, genuine `getSignatureStatuses` polling, genuine transaction decoding)
and needs real devnet SOL in the rider's wallet to actually run.

## 6. Test and diagnostic results

Run in this working copy, against the newly-installed `node_modules`:

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | **Pass** — 0 errors |
| `npx expo lint` | **Pass** — 0 errors, 1 pre-existing warning (`require()` in `lib/hce.ts`, unrelated to this change — it's how the file already guards the Android-only native module) |
| `npx jest` | **Pass** — 3 suites, 29 tests (new: `protocol.test.ts`, `transit.test.ts`; pre-existing: `url.test.ts`) |
| `npx expo-doctor` | **Pass** — 18/18 checks |

**No NFC/device test was run or attempted**, and this document does not
claim NFC works. There is no Android device, emulator, or second phone in
this environment. See the manual script below for what still needs to
happen on real hardware before anyone can say this works.

## 7. Manual two-phone Android test script

Prerequisites: two Android phones with NFC, both dev-built from this branch
(`npx expo run:android`), both with devnet SOL in the rider's wallet
(Settings -> Airdrop, repeated until comfortably more than the demo fare,
~0.002 SOL per trip).

1. Phone A: Home -> **Transit demo** -> **I am the validator (gate)**.
   Phone B: Home -> **Transit demo** -> **I am the rider**.
2. On A: pick a station (e.g. "King's Cross St. Pancras (demo)", zone 1) and
   paste in an operator devnet wallet address (any address you control; the
   fare lands there).
3. On B: tap **Start tap-in**. Hold B against A until A's log shows a new
   "open" trip for B's short address. *(A has no explicit "tapped in"
   toast in this pass — check the trip list at the bottom of the screen.)*
4. On B: tap **I've tapped in — wait for fare at exit**. B now switches from
   broadcasting to reading.
5. Walk away (optionally change A's selected station to a different zone,
   e.g. "Heathrow (demo)", zone 3) and on A tap **Tap out**. Hold B against A.
6. A reads B's credential again, computes the fare, shows it, and you tap
   **Broadcast fare to rider** on A. A is now broadcasting; hold B against A
   again (same tap, or a fresh one — NFC Type-4 reads are typically fast
   enough for one sustained tap to cover both the read and the tag switch,
   but if it doesn't, do two quick taps).
7. B should land on "Fare request" with the right stations/amount. Tap
   **Pay** on B. Wait for the devnet transfer to send (B shows "Paid").
8. On A, tap **Rider has the fare — wait for receipt**. A switches to
   reading. On B, tap **Broadcast receipt**. Tap the phones together again.
9. A should show **"Verified. Gate open."** and the trip in A's list should
   flip to `confirmed`. B should show a toast once its own confirmation
   polling also completes.
10. **Negative test**: repeat steps 3–4 but tap B against A twice in a row
    for tap-in without resetting A — step 3 should fail with "This rider
    already has an open trip" the second time. Repeat a captured receipt
    tap — it should fail with "already used (replay)."

If a tap seems to do nothing, check `adb logcat` for `[hce]`/NFC errors
first — `react-native-hce`'s session is a device-wide singleton and only
one app can hold it, so a previous crashed run's HCE service can be left
"stuck" enabled until a restart.

## 8. Blockers / decisions needed from you

1. **Mobile Wallet Adapter was not implemented.** Wiring it for real needs
   `@solana-mobile/mobile-wallet-adapter-protocol(-web3js)` (not installed —
   adding them means new native code and, per `AGENTS.md`, that has to go
   through Expo config plugins, not hand-edited `android/`), *and* an actual
   MWA-compatible wallet app installed on a physical rider device to
   authorize against, which isn't available here. `walletAdapter.ts` has the
   seam ready; someone with a device needs to fill in and test the second
   implementation. Until then, the rider pays from the app's own existing
   custodial devnet key (same key the Pay/Receive flow already uses) — this
   satisfies "never store seed phrases/private keys" (it's a raw demo seed,
   not a mnemonic, same as the existing wallet) but is not what the spec
   described.
2. **No NFC has been tested on real hardware** — see §6. This needs two
   physical Android phones before anyone should call the tap flow working,
   and the manual script in §7 is the thing to run first.
3. **Decide whether §4's #2 and #3 (no signed messages, single-validator
   trust) need fixing before this goes beyond a demo**, and if so, in what
   order — #2 (signed credentials) is the one that actually needs a real
   wallet integration (ties back to blocker 1), so it may make sense to
   land Mobile Wallet Adapter and message signing together rather than as
   two separate passes.
4. **Fare table is a placeholder** (`BASE_FARE_LAMPORTS`/`PER_ZONE_LAMPORTS`
   in `lib/transit/transit.ts`) sized only so a demo trip doesn't drain a
   test wallet. Confirm before anyone treats the numbers as meaningful.
