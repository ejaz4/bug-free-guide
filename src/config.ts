/** Build-time defaults. Settings can override apiUrl / terminalId at runtime. */
export const ENV = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? "https://merchant.ceccun.cloud",
  terminalId: process.env.EXPO_PUBLIC_TERMINAL_ID ?? "T1",
  rpcUrl: process.env.EXPO_PUBLIC_RPC_URL ?? "https://api.devnet.solana.com",
};

export const CLUSTER = "devnet" as const;

/** Devnet USDC mint: Circle's (faucet.circle.com). The original spec had a mistyped address that does not exist on devnet. */
export const USDC_MINT = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
export const USDC_DECIMALS = 6;

/** Currency symbol shown next to amounts on screen. */
export const DISPLAY_CURRENCY = "$";

/** Devnet faucets: SOL for fees, Circle for test USDC. */
export const SOL_FAUCET_URL = "https://faucet.solana.com";
export const USDC_FAUCET_URL = "https://faucet.circle.com";

export function explorerTxUrl(signature: string) {
  return `https://explorer.solana.com/tx/${signature}?cluster=${CLUSTER}`;
}

export function explorerAddressUrl(address: string) {
  return `https://explorer.solana.com/address/${address}?cluster=${CLUSTER}`;
}
