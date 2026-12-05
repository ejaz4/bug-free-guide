/**
 * Payment-settlement adapter interface, so the transit flow is never wired
 * directly to one signing method (see TRANSIT_INTEGRATION.md, "Architecture").
 * Today there's exactly one implementation: the app's own custodial devnet
 * key (lib/solana/wallet.ts). A Mobile Wallet Adapter implementation can be
 * added later behind this same interface — see `mobileWalletAdapter` below
 * for why it isn't wired yet.
 */
import type { KeyPairSigner } from "@solana/kit";
import { getOrCreateKeypair } from "../solana/wallet";
import type { Base58Address } from "../solana/types";

export interface WalletAdapter {
  readonly kind: "local-keypair" | "mobile-wallet-adapter";
  getAddress(): Promise<Base58Address>;
  /** A Kit signer usable with signTransactionMessageWithSigners. */
  getSigner(): Promise<KeyPairSigner>;
}

/**
 * Reuses the existing in-app custodial key (lib/solana/wallet.ts): a random
 * Ed25519 seed in Android Keystore-backed SecureStore. No seed phrase is
 * ever generated or stored (rule: never store seed phrases or private keys
 * in a recoverable form) — this is a raw non-exportable-by-UI demo key,
 * devnet only, exactly like the existing Pay/Receive flow already ships.
 */
export const localKeypairAdapter: WalletAdapter = {
  kind: "local-keypair",
  async getAddress() {
    return (await getOrCreateKeypair()).address;
  },
  async getSigner() {
    return getOrCreateKeypair();
  },
};

/**
 * NOT IMPLEMENTED — see TRANSIT_INTEGRATION.md blockers.
 *
 * A real Mobile Wallet Adapter integration needs:
 *  - @solana-mobile/mobile-wallet-adapter-protocol(-web3js), which aren't
 *    installed (the PoC spec names them but they bring in Android-only
 *    native code and an EAS/config-plugin change — see AGENTS.md's rule
 *    against hand-editing android/).
 *  - A second, MWA-compatible wallet app actually installed on the rider's
 *    physical device to authorize against. There is no such device or app
 *    available in this environment, so this adapter cannot be implemented
 *    *and verified* here without shipping untested native wiring.
 *
 * The interface above is the integration point: once the dependency and
 * native config are added and tested on real hardware, this export becomes
 * a real implementation and nothing else in src/lib/transit or src/app
 * needs to change.
 */
export const mobileWalletAdapter: WalletAdapter | null = null;
