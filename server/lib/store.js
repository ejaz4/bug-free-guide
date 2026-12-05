// In-memory EPOS state: menu, settings and orders. Lives on globalThis so it
// survives Next's dev-mode module reloads. Restarting the server clears it.
import { randomBytes } from "node:crypto";
import { findPayment } from "./chain";
import { solUsd } from "./price";

export const USDC_MINT = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"; // Circle devnet USDC
const EXPIRE_MS = 5 * 60_000;
const CHAIN_CHECK_EVERY_MS = 2_000;

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function base58(bytes) {
  let n = BigInt("0x" + Buffer.from(bytes).toString("hex"));
  let out = "";
  while (n > 0n) {
    out = ALPHABET[Number(n % 58n)] + out;
    n /= 58n;
  }
  for (const b of bytes) {
    if (b !== 0) break;
    out = "1" + out;
  }
  return out;
}

const DEFAULT_MENU = [
  { id: "flat-white", name: "Flat white", price: 3.2, cat: "Coffee" },
  { id: "latte", name: "Latte", price: 3.4, cat: "Coffee" },
  { id: "cappuccino", name: "Cappuccino", price: 3.3, cat: "Coffee" },
  { id: "espresso", name: "Espresso", price: 2.2, cat: "Coffee" },
  { id: "iced-latte", name: "Iced latte", price: 3.6, cat: "Coffee" },
  { id: "hot-chocolate", name: "Hot chocolate", price: 3.0, cat: "Drinks" },
  { id: "orange-juice", name: "Orange juice", price: 2.4, cat: "Drinks" },
  { id: "water", name: "Still water", price: 1.2, cat: "Drinks" },
  { id: "croissant", name: "Croissant", price: 2.5, cat: "Food" },
  { id: "pain-au-chocolat", name: "Pain au chocolat", price: 2.8, cat: "Food" },
  { id: "banana-bread", name: "Banana bread", price: 3.1, cat: "Food" },
  { id: "bacon-roll", name: "Bacon roll", price: 4.5, cat: "Food" },
];

const g = globalThis;
g.__epos ??= {
  seq: 1,
  orders: new Map(), // reference -> order
  menu: DEFAULT_MENU,
  settings: {
    wallet: process.env.MERCHANT_WALLET ?? "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
    label: process.env.MERCHANT_LABEL ?? "Solana Swipe Café",
    terminalId: process.env.TERMINAL_ID ?? "T1",
    // What bills are paid in: "SOL" (dollar price at the live SOL rate) or "USDC".
    currency: process.env.PAY_CURRENCY === "USDC" ? "USDC" : "SOL",
  },
};
export const db = g.__epos;

export const money = (n) => Math.round(Number(n) * 100) / 100;

/** Resolve [{id, qty}] against the menu into priced lines; unknown ids are dropped. */
export function priceLines(items) {
  const lines = [];
  for (const it of items ?? []) {
    const m = db.menu.find((x) => x.id === it.id);
    const qty = Math.max(1, Math.min(50, Math.floor(Number(it.qty) || 1)));
    if (m) lines.push({ id: m.id, name: m.name, price: m.price, qty });
  }
  return { lines, total: money(lines.reduce((s, l) => s + l.price * l.qty, 0)) };
}

export function createOrder({ items, terminalId, source = "till" }) {
  const { lines, total } = priceLines(items);
  if (!lines.length || !(total > 0)) throw new Error("basket is empty");
  terminalId ||= db.settings.terminalId;

  // One live bill per terminal: a new charge replaces whatever was waiting.
  for (const o of db.orders.values()) {
    if (o.terminalId === terminalId && o.status === "pending") o.status = "cancelled";
  }

  const { wallet, label } = db.settings;
  const currency = db.settings.currency === "USDC" ? "USDC" : "SOL";
  let amount = total.toFixed(2);
  let rate = null;
  if (currency === "SOL") {
    rate = solUsd();
    if (!rate) throw new Error("No live SOL price yet. Try again in a few seconds, or switch bills to USDC.");
    amount = String(Math.ceil((total / rate) * 1e6) / 1e6); // round up to 0.000001 SOL so the shop isn't short
  }
  const id = `ord_${db.seq++}`;
  const reference = base58(randomBytes(32));
  const message = lines.map((l) => `${l.qty > 1 ? `${l.qty}× ` : ""}${l.name}`).join(", ");
  const q = [
    ["amount", amount],
    ...(currency === "USDC" ? [["spl-token", USDC_MINT]] : []),
    ["reference", reference],
    ["label", label],
    ["message", message],
    ["memo", id],
  ]
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");

  const order = {
    id,
    terminalId,
    source,
    lines,
    url: `solana:${wallet}?${q}`,
    amount, // in `currency`
    currency,
    usd: total.toFixed(2),
    solUsd: rate,
    label,
    message,
    memo: id,
    reference,
    wallet,
    status: "pending", // pending | paid | expired | cancelled
    createdAt: Date.now(),
    pickedUpAt: null, // when the phone fetched it via /next
    lastChainCheck: 0,
  };
  db.orders.set(reference, order);
  console.log(`[order] ${id} -> ${terminalId} $${total.toFixed(2)}${currency === "SOL" ? ` (${amount} SOL)` : ""} ${message}`);
  return order;
}

/** What the phone sees (the shared contract). */
export function contractOrder(o) {
  const { id, url, amount, label, message, memo, reference } = o;
  return { id, url, amount, label, message, memo, reference };
}

/** Expire stale orders and look for the payment on devnet (throttled). */
export async function refresh(o) {
  if (o.status === "pending" && Date.now() - o.createdAt > EXPIRE_MS) o.status = "expired";
  if (o.status !== "pending" || Date.now() - o.lastChainCheck < CHAIN_CHECK_EVERY_MS) return o;
  o.lastChainCheck = Date.now();
  o.checking ??= findPayment({ reference: o.reference, wallet: o.wallet, mint: o.currency === "USDC" ? USDC_MINT : null, amount: o.amount })
    .then((hit) => {
      if (hit && o.status === "pending") {
        Object.assign(o, { status: "paid", paidAt: Date.now(), ...hit });
        console.log(`[paid]  ${o.id} ${hit.signature}`);
      }
    })
    .catch((e) => console.warn(`[chain] ${o.id}: ${e.message}`))
    .finally(() => (o.checking = null));
  await o.checking;
  return o;
}

export function markPaid(o, how = "manual") {
  if (o.status !== "pending") return o;
  Object.assign(o, { status: "paid", paidAt: Date.now(), signature: `demo-${base58(randomBytes(16))}`, payer: null, how });
  console.log(`[paid]  ${o.id} (${how})`);
  return o;
}

export function publicOrder(o) {
  const { checking, ...rest } = o;
  return rest;
}

export const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,PUT,OPTIONS",
  "access-control-allow-headers": "content-type",
};
export const json = (body, status = 200) => Response.json(body, { status, headers: cors });
