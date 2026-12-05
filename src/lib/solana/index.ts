/**
 * lib/solana — the only Solana surface the UI uses.
 *
 * Status:
 *  - url.ts        REAL  (buildPaymentUrl / parsePaymentUrl, tested)
 *  - reference.ts  REAL  (newReference)
 *  - wallet.ts     REAL reference impl (multi-wallet: createWallet / getSigner) — review
 *  - chain.ts      MOCK  (getBalances / payUrl / findByReference / requestAirdrop) — TODO
 */
export * from "./types";
export { buildPaymentUrl, parsePaymentUrl, toBaseUnits, isBase58Pubkey, PaymentUrlError } from "./url";
export { newReference } from "./reference";
export { assetOf, splTokenFor, ASSET_DECIMALS, type Asset } from "./assets";
export {
  getOrCreateKeypair,
  getAddress,
  getSigner,
  createWallet,
  prepareWallet,
  prepareFromSeed,
  saveWalletSeed,
  addressFromSeed,
  deleteWallet,
  getRecoveryPhrase,
  saveRecoveryPhrase,
  getWalletAddress,
  MAIN_WALLET_ID,
  type PreparedWallet,
} from "./wallet";
export { generatePhrase, isValidPhrase, normalisePhrase, parsePrivateKey, quizPositions, seedFromPhrase } from "./keys";
export { getBalances, payUrl, findByReference, requestAirdrop, getWalletHistory, MOCK_CHAIN, type ChainPayment } from "./chain";
