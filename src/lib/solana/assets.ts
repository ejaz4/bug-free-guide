import { USDC_DECIMALS, USDC_MINT } from "@/config";
import type { PaymentUrlParams } from "./types";

/** What a payment moves. Solana Pay: no `spl-token` = native SOL; any other mint = an SPL token. */
export type Asset = "USDC" | "SOL" | "SPL";

export const ASSET_DECIMALS: Record<"USDC" | "SOL", number> = { USDC: USDC_DECIMALS, SOL: 9 };

/** The asset a request pays in. Every SPL mint is accepted ("SPL" when it isn't USDC). */
export function assetOf(p: Pick<PaymentUrlParams, "splToken">): Asset {
  if (!p.splToken) return "SOL";
  if (p.splToken === USDC_MINT) return "USDC";
  return "SPL";
}

/** `spl-token` value for building a request in `asset`. */
export function splTokenFor(asset: "USDC" | "SOL"): string | undefined {
  return asset === "USDC" ? USDC_MINT : undefined;
}
