import type { Asset } from "@/lib/solana/assets";

export function shortAddress(address: string | null | undefined, chars = 4) {
  if (!address) return "…";
  return `${address.slice(0, chars)}…${address.slice(-chars)}`;
}

export function formatUsd(n: number) {
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Back-compat: USDC is shown as dollars. */
export function formatUsdc(n: number) {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatSol(n: number) {
  return n.toLocaleString("en-US", { maximumFractionDigits: n < 1 ? 5 : 4 });
}

/** Token amount in its own unit: "$4.50" (USDC), "0.025 SOL", "12 4zMM…" (other SPL). */
export function formatMoney(amount: string | number | undefined, asset: Asset = "USDC", mint?: string) {
  const n = Number(amount ?? 0);
  if (asset === "USDC") return formatUsd(n);
  if (asset === "SOL") return `${formatSol(n)} SOL`;
  return `${n.toLocaleString("en-US", { maximumFractionDigits: 6 })} ${mint ? shortAddress(mint, 4) : "tokens"}`;
}

/** USD value of a token amount, or null when there's no price for it. */
export function usdValue(amount: string | number | undefined, asset: Asset, solUsd: number | null): number | null {
  const n = Number(amount ?? 0);
  if (asset === "USDC") return n;
  if (asset === "SOL") return solUsd ? n * solUsd : null;
  return null;
}

/** Headline for an amount: dollars when we can price it, else the token amount. */
export function formatHeadline(amount: string | number | undefined, asset: Asset, solUsd: number | null, mint?: string) {
  const usd = usdValue(amount, asset, solUsd);
  return usd !== null ? formatUsd(usd) : formatMoney(amount, asset, mint);
}

/** Normalise user input ("4,5", " 4.50 ") into a Solana Pay amount string, or null. */
export function normaliseAmount(input: string, decimals = 6): string | null {
  const s = input.trim().replace(",", ".");
  if (!new RegExp(`^\\d+(\\.\\d{1,${decimals}})?$`).test(s)) return null;
  const n = Number(s);
  if (!(n > 0)) return null;
  return s.includes(".") ? s.replace(/\.?0+$/, "") : String(Number(s));
}

/** A positive float as a Solana Pay amount string with at most `decimals` places. */
export function toAmountString(n: number, decimals: number): string | null {
  if (!(n > 0) || !isFinite(n)) return null;
  const s = n.toFixed(decimals).replace(/\.?0+$/, "");
  return Number(s) > 0 ? s : null;
}

export function timeAgo(ts: number) {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(ts).toLocaleDateString("en-US");
}
