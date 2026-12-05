import { setPendingPayUrl } from "@/lib/pendingPay";

/**
 * Android opens the app with the tag's URL when it reads a Solana Pay NFC tag while the
 * app isn't open (NDEF_DISCOVERED for the solana: scheme), or from a solana: link.
 * Hand the URL to Pay; with Express mode on, Pay pays it straight away.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  if (/^solana:/i.test(path)) {
    setPendingPayUrl(path);
    return "/pay";
  }
  return path;
}
