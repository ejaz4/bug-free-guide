/** Build-time defaults. Settings can override apiUrl / terminalId at runtime. */
export const ENV = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000",
  terminalId: process.env.EXPO_PUBLIC_TERMINAL_ID ?? "T1",
  rpcUrl: process.env.EXPO_PUBLIC_RPC_URL ?? "https://api.devnet.solana.com",
};

export const CLUSTER = "devnet" as const;

/** Devnet USDC mint (shared contract — do not change). */
export const USDC_MINT = "4zMMC9srtvSgNQmYPr2qdMvYVGGvLksXS98SByr8Xn9S";
export const USDC_DECIMALS = 6;

/** Currency symbol shown next to amounts on screen. */
export const DISPLAY_CURRENCY = "£";

export function explorerTxUrl(signature: string) {
  return `https://explorer.solana.com/tx/${signature}?cluster=${CLUSTER}`;
}

export function explorerAddressUrl(address: string) {
  return `https://explorer.solana.com/address/${address}?cluster=${CLUSTER}`;
}
