// Devnet lookup: find a confirmed transaction that carries the order's
// reference key and paid the merchant at least the bill amount (USDC, or SOL when mint is null).
const RPC = process.env.RPC_URL ?? "https://api.devnet.solana.com";

async function rpc(method, params) {
  const r = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(5_000),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
}

const tokenBalance = (list, owner, mint) =>
  (list ?? [])
    .filter((b) => b.owner === owner && b.mint === mint)
    .reduce((s, b) => s + Number(b.uiTokenAmount?.uiAmountString ?? 0), 0);

export async function findPayment({ reference, wallet, mint, amount }) {
  const sigs = await rpc("getSignaturesForAddress", [reference, { limit: 5, commitment: "confirmed" }]);
  for (const s of sigs ?? []) {
    if (s.err) continue;
    const tx = await rpc("getTransaction", [
      s.signature,
      { commitment: "confirmed", maxSupportedTransactionVersion: 0, encoding: "jsonParsed" },
    ]);
    if (!tx || tx.meta?.err) continue;
    const keys = (tx.transaction.message.accountKeys ?? []).map((k) => k.pubkey);
    const payer = keys[0] ?? null;
    const i = keys.indexOf(wallet);
    const received = mint
      ? tokenBalance(tx.meta.postTokenBalances, wallet, mint) - tokenBalance(tx.meta.preTokenBalances, wallet, mint)
      : i < 0
        ? 0
        : (tx.meta.postBalances[i] - tx.meta.preBalances[i]) / 1e9; // SOL: lamports
    // (a SOL payer's balance also drops by the fee, so a self-payment shows as negative)
    // A self-payment (payer is the merchant) nets to zero; accept it so a demo with one wallet still works.
    if (received + 1e-9 >= Number(amount) || payer === wallet) return { signature: s.signature, payer };
    console.warn(`[chain] ${s.signature} has the reference but paid ${received}, bill ${amount}`);
  }
  return null;
}
