/**
 * Round-up investing: after a merchant payment, the gap from the bill's dollar value to the next
 * whole dollar ($4.30 -> $0.70) buys a tokenised stock on Solana devnet.
 *
 * The stock desk (scripts/stock-desk.mjs) quotes a price from the real tokenised stock on Solana
 * mainnet and is the mint authority for its devnet stand-in token. The card pays the round-up in
 * the bill's own currency: USDC for a USDC bill, SOL (at the desk's SOL price) for a SOL bill.
 * One transaction, built here and signed by the card, swaps atomically:
 *
 *   1. create the card's token account for the stock (idempotent)
 *   2. pay the desk     USDC transferChecked, or a SOL transfer
 *   3. mintToChecked    quoted shares  desk -> card   (the desk co-signs as mint authority)
 *   4. memo             "Solana Swipe round-up <symbol> <quoteId>"
 *
 * Either all of it lands or none of it does. The card only signs what this file built; the desk
 * rebuilds the same instructions from its quote and signs only if they match.
 *
 * No React Native imports here, so the module also runs in Node / Bun tests.
 */
import {
  address,
  appendTransactionMessageInstructions,
  createNoopSigner,
  createSolanaRpc,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  lamports,
  partiallySignTransactionMessageWithSigners,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Blockhash,
  type Instruction,
  type Signature as KitSignature,
  type TransactionSigner,
} from "@solana/kit";
import { getAddMemoInstruction } from "@solana-program/memo";
import { getTransferSolInstruction } from "@solana-program/system";
import {
  TOKEN_PROGRAM_ADDRESS,
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  getMintToCheckedInstruction,
  getTransferCheckedInstruction,
} from "@solana-program/token";
import { ENV, USDC_DECIMALS, USDC_MINT } from "@/config";
import type { Base58Address, Signature } from "./types";
import { toBaseUnits } from "./url";

export { fromBaseUnits, isMerchantRequest, roundUpAmount, roundUpUsd } from "./roundUpRules";

/** What the card pays the desk with: the currency of the bill it rounds up. */
export type PayAsset = "USDC" | "SOL";

/** A stock the desk sells. `mint` is the devnet stand-in token; null until the desk has made it. */
export type Stock = {
  symbol: string;
  name: string;
  mint: Base58Address | null;
  decimals: number;
  /** Live USD price of the tokenised stock on Solana mainnet; null if no price right now. */
  priceUsd: number | null;
  /** Where the price comes from, e.g. "SPYx on Solana (Jupiter)". */
  pricedFrom: string;
};

export type StockList = {
  desk: Base58Address;
  /** False until the desk has devnet SOL and has made its mints. */
  ready: boolean;
  error?: string;
  stocks: Stock[];
};

/** A firm price from the desk, valid until `expiresAt`. Amounts are base-unit integer strings. */
export type Quote = {
  quoteId: string;
  owner: Base58Address;
  symbol: string;
  mint: Base58Address;
  decimals: number;
  desk: Base58Address;
  /** Round-up being invested, decimal dollars ("0.7"). */
  usd: string;
  pay: PayAsset;
  /** What the card pays, in base units of `pay`: USDC (6 decimals) or lamports. */
  amount: string;
  /** Shares bought, in the stock token's base units. */
  shares: string;
  priceUsd: number;
  /** The desk's SOL price, for SOL quotes. */
  solUsd?: number;
  expiresAt: number;
};

export type InvestResult = { signature: Signature; quote: Quote };

export function investMemo(quote: Pick<Quote, "symbol" | "quoteId">) {
  return `Solana Swipe round-up ${quote.symbol} ${quote.quoteId}`;
}

/**
 * The swap's instructions. The desk builds the very same list from its quote to check what it
 * signs (scripts/stock-desk.mjs `expectedInstructions`), so keep the two in step.
 */
export async function buildInvestInstructions(quote: Quote, owner: TransactionSigner): Promise<Instruction[]> {
  if (owner.address !== quote.owner) throw new Error("This quote is for a different card.");
  const stockMint = address(quote.mint);
  const desk = address(quote.desk);
  const tokenProgram = TOKEN_PROGRAM_ADDRESS;
  const [ownerStock] = await findAssociatedTokenPda({ owner: owner.address, mint: stockMint, tokenProgram });
  let payment: Instruction;
  if (quote.pay === "SOL") {
    payment = getTransferSolInstruction({ source: owner, destination: desk, amount: lamports(BigInt(quote.amount)) });
  } else {
    const usdcMint = address(USDC_MINT);
    const [[ownerUsdc], [deskUsdc]] = await Promise.all([
      findAssociatedTokenPda({ owner: owner.address, mint: usdcMint, tokenProgram }),
      findAssociatedTokenPda({ owner: desk, mint: usdcMint, tokenProgram }),
    ]);
    payment = getTransferCheckedInstruction({
      source: ownerUsdc,
      mint: usdcMint,
      destination: deskUsdc,
      authority: owner,
      amount: BigInt(quote.amount),
      decimals: USDC_DECIMALS,
    });
  }
  return [
    getCreateAssociatedTokenIdempotentInstruction({ payer: owner, ata: ownerStock, owner: owner.address, mint: stockMint }),
    payment,
    getMintToCheckedInstruction({
      mint: stockMint,
      token: ownerStock,
      mintAuthority: createNoopSigner(desk),
      amount: BigInt(quote.shares),
      decimals: quote.decimals,
    }),
    getAddMemoInstruction({ memo: investMemo(quote) }),
  ];
}

/** The swap, signed by the card (fee payer) and waiting for the desk's signature. Base64 wire format. */
export async function buildInvestTransaction(
  quote: Quote,
  owner: TransactionSigner,
  lifetime?: { blockhash: Blockhash; lastValidBlockHeight: bigint },
): Promise<{ transaction: string; lastValidBlockHeight: bigint }> {
  const instructions = await buildInvestInstructions(quote, owner);
  const blockhash = lifetime ?? (await rpc().getLatestBlockhash({ commitment: "confirmed" }).send()).value;
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(owner, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  );
  const signed = await partiallySignTransactionMessageWithSigners(message);
  return { transaction: getBase64EncodedWireTransaction(signed), lastValidBlockHeight: blockhash.lastValidBlockHeight };
}

// ---------------------------------------------------------------------------
// Desk API (scripts/stock-desk.mjs: GET /api/invest/stocks, POST /api/invest/quote, /fill).
// `deskUrl` is the desk's base URL, e.g. http://localhost:3001.
// ---------------------------------------------------------------------------

async function call<T>(url: string, body?: unknown, timeoutMs = 20_000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch {
    throw new Error("Can't reach the stock desk. Is it running (node scripts/stock-desk.mjs)?");
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? `Stock desk error (${res.status})`);
  return data as T;
}

const endpoint = (deskUrl: string, path: string) => `${deskUrl.replace(/\/+$/, "")}/api/invest/${path}`;

export function fetchStocks(deskUrl: string): Promise<StockList> {
  return call<StockList>(endpoint(deskUrl, "stocks"));
}

export type QuoteRequest = { owner: Base58Address; symbol: string; usd: string; pay: PayAsset };

export async function requestQuote(deskUrl: string, req: QuoteRequest): Promise<Quote> {
  const quote = await call<Quote>(endpoint(deskUrl, "quote"), req);
  // Only sign for what we asked for.
  if (quote.owner !== req.owner || quote.symbol !== req.symbol || quote.usd !== req.usd || quote.pay !== req.pay) {
    throw new Error("The stock desk quoted something else.");
  }
  if (quote.pay === "USDC" && BigInt(quote.amount) !== toBaseUnits(req.usd, USDC_DECIMALS)) throw new Error("The stock desk asked for the wrong amount.");
  if (!(BigInt(quote.amount) > 0n) || !(BigInt(quote.shares) > 0n)) throw new Error("The round-up is too small to buy any of this stock.");
  return quote;
}

/**
 * Invest `usd` from the card in `symbol`, paying in `pay`: quote -> `approve` (throw to refuse) ->
 * build and sign the swap -> desk co-signs and sends -> wait until confirmed.
 */
export async function investRoundUp(
  opts: Omit<QuoteRequest, "owner"> & { deskUrl: string; signer: TransactionSigner; approve?: (q: Quote) => void },
): Promise<InvestResult> {
  const { deskUrl, signer, approve, ...req } = opts;
  const quote = await requestQuote(deskUrl, { ...req, owner: signer.address });
  approve?.(quote);
  const { transaction, lastValidBlockHeight } = await buildInvestTransaction(quote, signer);
  const { signature } = await call<{ signature: Signature }>(endpoint(deskUrl, "fill"), { quoteId: quote.quoteId, transaction }, 30_000);
  await waitForConfirmation(signature as KitSignature, lastValidBlockHeight);
  return { signature, quote };
}

// ---------------------------------------------------------------------------
// Chain reads
// ---------------------------------------------------------------------------

let _rpc: ReturnType<typeof createSolanaRpc> | null = null;
const rpc = () => (_rpc ??= createSolanaRpc(ENV.rpcUrl));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitForConfirmation(signature: KitSignature, lastValidBlockHeight: bigint) {
  const started = Date.now();
  while (Date.now() - started < 60_000) {
    const { value } = await rpc().getSignatureStatuses([signature]).send();
    const status = value[0];
    if (status?.err) throw new Error("The network rejected the round-up.");
    if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") return;
    const height = await rpc().getBlockHeight({ commitment: "confirmed" }).send();
    if (height > lastValidBlockHeight) throw new Error("The round-up expired before it confirmed.");
    await sleep(800);
  }
  throw new Error("Still waiting for the network to confirm the round-up.");
}

/** Shares of each stock `owner` holds, keyed by symbol (floats, display only). */
export async function getHoldings(owner: Base58Address, stocks: Pick<Stock, "symbol" | "mint">[]): Promise<Record<string, number>> {
  const bySymbol = new Map(stocks.filter((s) => s.mint).map((s) => [s.mint as string, s.symbol]));
  const out: Record<string, number> = {};
  if (!bySymbol.size) return out;
  const { value } = await rpc()
    .getTokenAccountsByOwner(address(owner), { programId: TOKEN_PROGRAM_ADDRESS }, { encoding: "jsonParsed", commitment: "confirmed" })
    .send();
  for (const { account } of value) {
    const info = (account.data as any)?.parsed?.info;
    const symbol = bySymbol.get(info?.mint as Address);
    if (symbol) out[symbol] = (out[symbol] ?? 0) + Number(info?.tokenAmount?.uiAmountString ?? 0);
  }
  return out;
}
