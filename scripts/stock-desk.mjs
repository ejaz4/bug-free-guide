// Stock desk for round-up investing (devnet). Its own small server, separate from the merchant API:
//
//   node scripts/stock-desk.mjs        (port 3001; DESK_PORT to change)
//   adb reverse tcp:3001 tcp:3001      (the app looks for it on the merchant API's host, port 3001,
//                                       or at EXPO_PUBLIC_DESK_URL)
//
//   GET  /api/invest/stocks                          -> {desk, ready, error?, stocks: [{symbol, name, mint, decimals, priceUsd, pricedFrom}]}
//   POST /api/invest/quote {owner, symbol, usd, pay} -> {quoteId, owner, symbol, mint, decimals, desk, usd, pay, amount, shares, priceUsd, solUsd?, expiresAt}
//   POST /api/invest/fill  {quoteId, transaction}    -> {signature}
//
// `usd` is the round-up in dollars (at most 1); `pay` is "USDC" or "SOL", the bill's currency.
// `amount` is what the card pays, in base units: USDC (6 decimals) or lamports at the desk's SOL
// price (rounded up).
//
// Each stock is a devnet SPL token (8 decimals) that this desk mints, priced live from the real
// tokenised stock on Solana mainnet (xStocks, via Jupiter's price API). The phone builds one
// transaction: card pays the round-up to the desk (USDC or SOL), desk mints the quoted shares to
// the card. The desk rebuilds those exact instructions from its quote and co-signs (as mint
// authority) only if they match, then sends it. All of it lands or none of it does.
//
// The desk's key and mints live in scripts/.stock-desk.json (gitignored). It needs ~0.01 devnet
// SOL once, to create its mints and USDC account; the card pays every swap's fees.
//
//   DESK_STATE=<path>   state file (default scripts/.stock-desk.json)
//   RPC_URL=<url>       devnet RPC (default https://api.devnet.solana.com)
//   JUP_API_KEY=<key>   use api.jup.ag instead of the keyless lite-api.jup.ag
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import {
  address,
  appendTransactionMessageInstructions,
  createKeyPairSignerFromPrivateKeyBytes,
  createNoopSigner,
  createSolanaRpc,
  createTransactionMessage,
  decompileTransactionMessage,
  generateKeyPairSigner,
  getBase64EncodedWireTransaction,
  getBase64Encoder,
  getCompiledTransactionMessageDecoder,
  getSignatureFromTransaction,
  getTransactionDecoder,
  isAddress,
  partiallySignTransaction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  lamports,
} from "@solana/kit";
import { getAddMemoInstruction } from "@solana-program/memo";
import { getCreateAccountInstruction, getTransferSolInstruction } from "@solana-program/system";
import {
  TOKEN_PROGRAM_ADDRESS,
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  getInitializeMint2Instruction,
  getMintSize,
  getMintToCheckedInstruction,
  getTransferCheckedInstruction,
} from "@solana-program/token";

export const USDC_MINT = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
const USDC_DECIMALS = 6;
const STOCK_DECIMALS = 8;
const QUOTE_TTL_MS = 60_000;
const PRICE_TTL_MS = 15_000;
/** A round-up is less than one dollar; refuse anything bigger. */
const MAX_USD_BASE = 1_000_000n;
/** Mainnet wrapped SOL, for the SOL/USD price. */
const SOL_PRICE_MINT = "So11111111111111111111111111111111111111112";
const DEFAULT_STATE = fileURLToPath(new URL("./.stock-desk.json", import.meta.url));

/** What the desk sells, and the mainnet tokenised stock each one is priced from. */
export const STOCKS = [
  { symbol: "SPY", name: "S&P 500 ETF", source: "SPYx", sourceMint: "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W" },
  { symbol: "AAPL", name: "Apple", source: "AAPLx", sourceMint: "XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp" },
  { symbol: "NVDA", name: "NVIDIA", source: "NVDAx", sourceMint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh" },
  { symbol: "TSLA", name: "Tesla", source: "TSLAx", sourceMint: "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB" },
];

/** USD prices keyed by mainnet mint, from Jupiter's price API. */
export async function jupiterPrices(mints) {
  const key = process.env.JUP_API_KEY;
  const base = key ? "https://api.jup.ag/price/v3" : "https://lite-api.jup.ag/price/v3";
  const res = await fetch(`${base}?ids=${mints.join(",")}`, {
    headers: key ? { "x-api-key": key } : {},
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`price API ${res.status}`);
  const data = await res.json();
  return Object.fromEntries(mints.map((m) => [m, Number(data?.[m]?.usdPrice) || null]));
}

class DeskError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function toBase(amount, decimals) {
  if (typeof amount !== "string" || !/^\d+(\.\d+)?$/.test(amount)) throw new DeskError(400, "usd must be a decimal string");
  const [whole, frac = ""] = amount.split(".");
  if (frac.length > decimals) throw new DeskError(400, `usd has more than ${decimals} decimals`);
  return BigInt(whole + frac.padEnd(decimals, "0"));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sameBytes = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/** Same text as investMemo() in src/lib/solana/invest.ts. */
const investMemo = (q) => `Solana Swipe round-up ${q.symbol} ${q.quoteId}`;

/**
 * The swap the phone must send for `quote`: keep in step with buildInvestInstructions() in
 * src/lib/solana/invest.ts. Signers are placeholders; only addresses and data are compared.
 */
export async function expectedInstructions(quote) {
  const owner = address(quote.owner);
  const stockMint = address(quote.mint);
  const desk = address(quote.desk);
  const tokenProgram = TOKEN_PROGRAM_ADDRESS;
  const ownerSigner = createNoopSigner(owner);
  const [ownerStock] = await findAssociatedTokenPda({ owner, mint: stockMint, tokenProgram });
  let payment;
  if (quote.pay === "SOL") {
    payment = getTransferSolInstruction({ source: ownerSigner, destination: desk, amount: lamports(BigInt(quote.amount)) });
  } else {
    const usdcMint = address(USDC_MINT);
    const [[ownerUsdc], [deskUsdc]] = await Promise.all([
      findAssociatedTokenPda({ owner, mint: usdcMint, tokenProgram }),
      findAssociatedTokenPda({ owner: desk, mint: usdcMint, tokenProgram }),
    ]);
    payment = getTransferCheckedInstruction({
      source: ownerUsdc,
      mint: usdcMint,
      destination: deskUsdc,
      authority: ownerSigner,
      amount: BigInt(quote.amount),
      decimals: USDC_DECIMALS,
    });
  }
  return [
    getCreateAssociatedTokenIdempotentInstruction({ payer: ownerSigner, ata: ownerStock, owner, mint: stockMint }),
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

/**
 * @param {{ rpcUrl?: string, statePath?: string, getPrices?: (mints: string[]) => Promise<Record<string, number|null>>, now?: () => number }} [opts]
 */
export async function createDesk(opts = {}) {
  const rpcUrl = opts.rpcUrl ?? process.env.RPC_URL ?? "https://api.devnet.solana.com";
  const statePath = opts.statePath ?? process.env.DESK_STATE ?? DEFAULT_STATE;
  const getPrices = opts.getPrices ?? jupiterPrices;
  const now = opts.now ?? Date.now;
  const rpc = createSolanaRpc(rpcUrl);

  const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) : {};
  if (!state.secretKeyHex) state.secretKeyHex = randomBytes(32).toString("hex");
  state.mints ??= {};
  const save = () => writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n", { mode: 0o600 });
  save();
  const signer = await createKeyPairSignerFromPrivateKeyBytes(Uint8Array.from(Buffer.from(state.secretKeyHex, "hex")));

  const quotes = new Map();
  let prices = { at: 0, byMint: {} };
  let setupError = null;
  let setup = null;

  const missingMints = () => STOCKS.filter((s) => !state.mints[s.symbol]);

  async function currentPrices() {
    if (now() - prices.at < PRICE_TTL_MS) return prices.byMint;
    try {
      prices = { at: now(), byMint: await getPrices([...STOCKS.map((s) => s.sourceMint), SOL_PRICE_MINT]) };
    } catch (e) {
      console.warn("[desk] price lookup failed:", e?.message ?? e);
      if (now() - prices.at > 5 * 60_000) prices = { at: 0, byMint: {} };
    }
    return prices.byMint;
  }

  /** One transaction: create the missing stock mints and the desk's USDC account. */
  async function buildSetupTransaction(blockhash, rent) {
    rent ??= await rpc.getMinimumBalanceForRentExemption(BigInt(getMintSize())).send();
    const created = {};
    const instructions = [];
    for (const s of missingMints()) {
      const mint = await generateKeyPairSigner();
      created[s.symbol] = mint.address;
      instructions.push(
        getCreateAccountInstruction({ payer: signer, newAccount: mint, lamports: rent, space: getMintSize(), programAddress: TOKEN_PROGRAM_ADDRESS }),
        getInitializeMint2Instruction({ mint: mint.address, decimals: STOCK_DECIMALS, mintAuthority: signer.address }),
      );
    }
    const [deskUsdc] = await findAssociatedTokenPda({ owner: signer.address, mint: address(USDC_MINT), tokenProgram: TOKEN_PROGRAM_ADDRESS });
    instructions.push(getCreateAssociatedTokenIdempotentInstruction({ payer: signer, ata: deskUsdc, owner: signer.address, mint: address(USDC_MINT) }));
    const message = pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(signer, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
      (m) => appendTransactionMessageInstructions(instructions, m),
    );
    return { transaction: await signTransactionMessageWithSigners(message), created };
  }

  function recordMints(created) {
    Object.assign(state.mints, created);
    save();
  }

  async function runSetup() {
    const { value: lamports } = await rpc.getBalance(signer.address, { commitment: "confirmed" }).send();
    if (lamports < 10_000_000n) {
      throw new DeskError(503, `The stock desk needs about 0.01 devnet SOL to set up. Send some to ${signer.address} (faucet.solana.com).`);
    }
    const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: "confirmed" }).send();
    const { transaction, created } = await buildSetupTransaction(blockhash);
    await rpc.sendTransaction(getBase64EncodedWireTransaction(transaction), { encoding: "base64", preflightCommitment: "confirmed" }).send();
    await waitConfirmed(getSignatureFromTransaction(transaction), blockhash.lastValidBlockHeight);
    recordMints(created);
    console.log(`[desk] created mints: ${Object.entries(created).map(([k, v]) => `${k}=${v}`).join(" ")}`);
  }

  /** Make sure the mints exist; resolves once the desk can sell. */
  function ensureReady() {
    if (!missingMints().length) return Promise.resolve();
    setup ??= runSetup()
      .then(() => (setupError = null))
      .catch((e) => {
        setupError = e;
        throw e;
      })
      .finally(() => (setup = null));
    return setup;
  }

  async function waitConfirmed(signature, lastValidBlockHeight) {
    const started = now();
    while (now() - started < 60_000) {
      const { value } = await rpc.getSignatureStatuses([signature]).send();
      if (value[0]?.err) throw new Error(`setup transaction failed: ${JSON.stringify(value[0].err)}`);
      if (value[0]?.confirmationStatus === "confirmed" || value[0]?.confirmationStatus === "finalized") return;
      if ((await rpc.getBlockHeight({ commitment: "confirmed" }).send()) > lastValidBlockHeight) throw new Error("setup transaction expired");
      await sleep(800);
    }
    throw new Error("setup transaction not confirmed in time");
  }

  async function stocks() {
    const byMint = await currentPrices();
    return {
      desk: signer.address,
      ready: !missingMints().length,
      ...(setupError && missingMints().length ? { error: setupError.message } : {}),
      stocks: STOCKS.map((s) => ({
        symbol: s.symbol,
        name: s.name,
        mint: state.mints[s.symbol] ?? null,
        decimals: STOCK_DECIMALS,
        priceUsd: byMint[s.sourceMint] ?? null,
        pricedFrom: `${s.source} on Solana (Jupiter)`,
      })),
    };
  }

  async function quote({ owner, symbol, usd, pay } = {}) {
    if (typeof owner !== "string" || !isAddress(owner)) throw new DeskError(400, "owner must be a wallet address");
    const stock = STOCKS.find((s) => s.symbol === symbol);
    if (!stock) throw new DeskError(400, `Unknown stock ${symbol}`);
    if (pay !== "USDC" && pay !== "SOL") throw new DeskError(400, 'pay must be "USDC" or "SOL"');
    const usdBase = toBase(usd, USDC_DECIMALS);
    if (usdBase <= 0n || usdBase > MAX_USD_BASE) throw new DeskError(400, "A round-up must be more than 0 and at most 1");
    await ensureReady();
    const byMint = await currentPrices();
    const price = byMint[stock.sourceMint];
    if (!price) throw new DeskError(503, `No live price for ${symbol} right now. Try again soon.`);
    // Prices in USDC base units per whole share / SOL; shares rounded down, lamports rounded up.
    const toPriceBase = (p) => BigInt(Math.round(p * 10 ** USDC_DECIMALS));
    const shares = (usdBase * 10n ** BigInt(STOCK_DECIMALS)) / toPriceBase(price);
    if (shares <= 0n) throw new DeskError(400, `$${usd} is too little to buy any ${symbol}`);
    let amount = usdBase;
    let solUsd;
    if (pay === "SOL") {
      solUsd = byMint[SOL_PRICE_MINT];
      if (!solUsd) throw new DeskError(503, "No live SOL price right now. Try again soon.");
      const solBase = toPriceBase(solUsd);
      amount = (usdBase * 1_000_000_000n + solBase - 1n) / solBase;
    }
    for (const [id, q] of quotes) if (q.expiresAt < now()) quotes.delete(id);
    const q = {
      quoteId: randomBytes(6).toString("hex"),
      owner,
      symbol,
      mint: state.mints[symbol],
      decimals: STOCK_DECIMALS,
      desk: signer.address,
      usd,
      pay,
      amount: amount.toString(),
      shares: shares.toString(),
      priceUsd: price,
      ...(solUsd ? { solUsd } : {}),
      expiresAt: now() + QUOTE_TTL_MS,
    };
    quotes.set(q.quoteId, { ...q, used: false });
    return q;
  }

  /** Check the phone's transaction matches `q` exactly, then add the desk's signature. */
  async function checkAndSign(q, base64) {
    let tx, message;
    try {
      tx = getTransactionDecoder().decode(getBase64Encoder().encode(base64));
      const compiled = getCompiledTransactionMessageDecoder().decode(tx.messageBytes);
      if (compiled.version !== 0 || compiled.addressTableLookups?.length) throw new Error("unexpected message version or lookup tables");
      message = decompileTransactionMessage(compiled);
    } catch (e) {
      throw new DeskError(400, `Unreadable transaction: ${e?.message ?? e}`);
    }
    if (message.feePayer.address !== q.owner) throw new DeskError(400, "The card must pay the fees");
    const signers = Object.keys(tx.signatures).sort();
    if (signers.length !== 2 || signers.join() !== [q.owner, q.desk].sort().join()) throw new DeskError(400, "Unexpected signers");
    const expected = await expectedInstructions(q);
    const got = message.instructions;
    const matches =
      got.length === expected.length &&
      expected.every((want, i) => {
        const have = got[i];
        return (
          have.programAddress === want.programAddress &&
          (have.accounts ?? []).length === want.accounts.length &&
          want.accounts.every((a, j) => have.accounts[j].address === a.address) &&
          sameBytes(have.data ?? new Uint8Array(), want.data)
        );
      });
    if (!matches) throw new DeskError(400, "That transaction doesn't match the quote");
    return partiallySignTransaction([signer.keyPair], tx);
  }

  async function fill({ quoteId, transaction } = {}) {
    const q = quotes.get(quoteId);
    if (!q) throw new DeskError(404, "Unknown quote");
    if (q.used) throw new DeskError(409, "That quote was already used");
    if (q.expiresAt < now()) throw new DeskError(410, "That quote has expired. Try again.");
    if (typeof transaction !== "string") throw new DeskError(400, "transaction must be base64");
    const signed = await checkAndSign(q, transaction);
    q.used = true;
    try {
      await rpc.sendTransaction(getBase64EncodedWireTransaction(signed), { encoding: "base64", preflightCommitment: "confirmed" }).send();
    } catch (e) {
      const text = JSON.stringify(e?.context ?? {}) + " " + String(e?.message ?? e);
      if (/no record of a prior credit|AccountNotFound|InsufficientFundsForFee/i.test(text)) {
        throw new DeskError(402, "This card needs a little devnet SOL for the round-up's fees.");
      }
      if (/insufficient funds|insufficient lamports|custom program error: 0x1\b/i.test(text)) {
        throw new DeskError(402, `Not enough ${q.pay} on this card for the round-up.`);
      }
      throw new DeskError(502, `The network refused the round-up: ${e?.message ?? e}`);
    }
    const signature = getSignatureFromTransaction(signed);
    const paid = q.pay === "SOL" ? `${Number(q.amount) / 1e9} SOL` : `${q.usd} USDC`;
    console.log(`[desk] ${q.symbol} $${q.usd} (${paid}) -> ${Number(q.shares) / 1e8} ${q.symbol} to ${q.owner} (${signature})`);
    return { signature };
  }

  return { address: signer.address, signer, state, stocks, quote, fill, checkAndSign, ensureReady, buildSetupTransaction, recordMints };
}

const json = (res, code, body) => {
  res.writeHead(code, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};

const readBody = (req) =>
  new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
  });

/** Serve the desk's three routes. */
export async function handleDeskRequest(desk, req, res) {
  const { pathname } = new URL(req.url, "http://x");
  try {
    if (req.method === "GET" && pathname === "/api/invest/stocks") {
      desk.ensureReady().catch(() => {}); // set up in the background; the list says whether it's ready
      json(res, 200, await desk.stocks());
    } else if (req.method === "POST" && pathname === "/api/invest/quote") {
      json(res, 200, await desk.quote(await readBody(req)));
    } else if (req.method === "POST" && pathname === "/api/invest/fill") {
      json(res, 200, await desk.fill(await readBody(req)));
    } else {
      json(res, 404, { error: "not found" });
    }
  } catch (e) {
    if (!(e instanceof DeskError)) console.warn("[desk]", e);
    json(res, e instanceof DeskError ? e.status : 500, { error: String(e?.message ?? e) });
  }
}

// node scripts/stock-desk.mjs
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.DESK_PORT ?? 3001);
  const desk = await createDesk();
  createServer((req, res) => handleDeskRequest(desk, req, res)).listen(port, () => {
    console.log(`stock desk on http://localhost:${port}  (desk wallet ${desk.address})`);
    desk.ensureReady().then(
      () => console.log("stock desk ready"),
      (e) => console.log(`stock desk not ready: ${e?.message ?? e}`),
    );
  });
}
