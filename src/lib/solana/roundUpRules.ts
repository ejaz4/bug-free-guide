// Which payments round up, and by how much. Pure (no Kit), so jest can test it directly.
//
// Round-ups work in US dollars at USDC precision (6 decimals): a USDC bill is already dollars; a
// SOL bill is valued at the current SOL price. The round-up is the gap to the next whole dollar.
import { USDC_DECIMALS } from "@/config";
import { toBaseUnits } from "./url";

const DOLLAR = 10n ** BigInt(USDC_DECIMALS);
/** Less than a cent isn't worth a transaction. */
const MIN_ROUND_UP = DOLLAR / 100n;

function gapToNextDollar(base: bigint): string | null {
  const gap = (DOLLAR - (base % DOLLAR)) % DOLLAR;
  return gap < MIN_ROUND_UP ? null : fromBaseUnits(gap, USDC_DECIMALS);
}

/**
 * The round-up for a USDC amount, as a decimal dollar string.
 * "4.3" -> "0.7", "0.000001" -> "0.999999", "5" -> null (already whole), "4.995" -> null (under a cent).
 */
export function roundUpAmount(amount: string): string | null {
  return gapToNextDollar(toBaseUnits(amount, USDC_DECIMALS));
}

/** The round-up for a dollar value (e.g. a SOL bill at today's price): 0.0599 -> "0.9401". */
export function roundUpUsd(usd: number): string | null {
  if (!Number.isFinite(usd) || usd <= 0) return null;
  return gapToNextDollar(BigInt(Math.round(usd * Number(DOLLAR))));
}

/** Merchant bills always carry an order id (memo); person-to-person requests don't. */
export function isMerchantRequest(req: { memo?: string }): boolean {
  return !!req.memo;
}

/** 700000n, 6 -> "0.7" */
export function fromBaseUnits(units: bigint, decimals: number): string {
  const s = units.toString().padStart(decimals + 1, "0");
  const whole = s.slice(0, s.length - decimals);
  const frac = s.slice(s.length - decimals).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole;
}
