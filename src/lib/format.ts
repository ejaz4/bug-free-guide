import { DISPLAY_CURRENCY } from "@/config";
import type { Asset } from "@/lib/solana/assets";

export function shortAddress(address: string | null | undefined, chars = 4) {
  if (!address) return "…";
  return `${address.slice(0, chars)}…${address.slice(-chars)}`;
}

export function formatUsdc(n: number) {
  return n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatSol(n: number) {
  return n.toLocaleString("en-GB", { maximumFractionDigits: 4 });
}

/** USDC "4.5" -> "£4.50"; SOL "0.25" -> "0.25 SOL" */
export function formatMoney(amount: string | number | undefined, asset: Asset = "USDC") {
  const n = Number(amount ?? 0);
  if (asset === "SOL") return `${n.toLocaleString("en-GB", { maximumFractionDigits: 9 })} SOL`;
  return `${DISPLAY_CURRENCY}${n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 6 })}`;
}

/** Normalise user input ("4,5", " 4.50 ") into a Solana Pay amount string, or null. */
export function normaliseAmount(input: string, decimals = 6): string | null {
  const s = input.trim().replace(",", ".");
  if (!new RegExp(`^\\d+(\\.\\d{1,${decimals}})?$`).test(s)) return null;
  const n = Number(s);
  if (!(n > 0)) return null;
  // strip trailing zeros: "4.50" -> "4.5", "4.0" -> "4"
  return s.includes(".") ? s.replace(/\.?0+$/, "") : String(Number(s));
}

export function timeAgo(ts: number) {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(ts).toLocaleDateString("en-GB");
}
