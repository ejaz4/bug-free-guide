import { USDC_DECIMALS, USDC_MINT } from "@/config";
import type { PaymentUrlParams } from "./types";

/** What a payment moves. Solana Pay: no `spl-token` = native SOL. */
export type Asset = "USDC" | "SOL";

export const ASSET_DECIMALS: Record<Asset, number> = { USDC: USDC_DECIMALS, SOL: 9 };

/** The asset a request pays in, or null if it's an SPL token we don't support. */
export function assetOf(p: Pick<PaymentUrlParams, "splToken">): Asset | null {
  if (!p.splToken) return "SOL";
  if (p.splToken === USDC_MINT) return "USDC";
  return null;
}

/** `spl-token` value for building a request in `asset`. */
export function splTokenFor(asset: Asset): string | undefined {
  return asset === "USDC" ? USDC_MINT : undefined;
}
