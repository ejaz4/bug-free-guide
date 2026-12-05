# Solana Swipe

Android tap-to-pay round trip over NFC, scraped together from `react-hce-test` and the
`zap-payments-*` repos with all chain code removed.

- **Receive**: the phone emulates an NFC Forum Type 4 tag (HCE, via `react-native-hce`)
  holding a JSON payment request.
- **Pay**: the other phone reads the tag (`react-native-nfc-manager`), approves or declines,
  then taps again to write a JSON response back onto the emulated tag.

## Run

Needs two Android phones with NFC. Expo Go won't work because both libraries have native code.

```bash
npm install
npx expo run:android        # builds the dev app onto a connected device
```

Install on both phones, open **Receive** on one and **Pay** on the other, then hold them back to back.

## Flow

```
Receiver (HCE tag)                         Payer (reader)
──────────────────                         ──────────────
startEmulating(swipe.req) ──── tap 1 ────▶  scanRequest()      → review screen
HCE_STATE_READ                             Approve / Decline
                         ◀─── tap 2 ────  sendResponse()     re-reads, checks id, writes swipe.res
HCE_STATE_WRITE_FULL → decode → done
```

The wire format is one NDEF Text record of JSON (`src/lib/protocol.ts`):

```jsonc
// request (on the tag)
{ "v": 1, "kind": "swipe.req", "id": "9f1c…", "amount": "4.5", "currency": "EUR", "payee": "Merchant", "memo": "Coffee", "ts": 1733400000000 }
// response (written back by the payer)
{ "v": 1, "kind": "swipe.res", "id": "9f1c…", "status": "approved", "ts": 1733400004000 }
```

## Files

| Path | What |
| --- | --- |
| `src/lib/hce.ts` | HCE wrapper: emulate the tag, surface read/write events |
| `src/lib/reader.ts` | Reader wrapper: read the request, write the response |
| `src/lib/protocol.ts` | Message types, encode/decode, validation |
| `src/app/receive.tsx` | Receiver screen |
| `src/app/pay.tsx` | Payer screen |
| `plugins/withReactNativeHce.js` | Config plugin: HCE service, NFC permission, AID list (`D2760000850101`) |

## Notes

- Uses Expo SDK 54 / RN 0.81, the same versions the zap-payments repos run `react-native-hce@0.3.0` on.
- Differences from `react-hce-test`:
  - It listens for `HCE_STATE_WRITE_FULL`. The `HCE_STATE_WRITE` constant used there doesn't exist.
  - It reads the reply from `application.content.content`.
  - It attaches HCE listeners once, because the library's `on()` cancel function doesn't actually remove them.
- If another app on the receiver phone has an enabled HCE service for the same AID (for example
  another zap build left broadcasting), Android may route the tap there instead. Uninstall the
  other app, or stop its broadcast.
- Nothing is signed or authenticated: the request `id` only matches a response to its request.
  Add signing before this carries real value.
