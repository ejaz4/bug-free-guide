"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "./BrandMark";

export const fmt = (n) => `$${Number(n).toFixed(2)}`;
/** A bill's price in dollars (SOL bills carry `usd`; older/USDC ones are dollars already). */
export const billUsd = (o) => fmt(o.usd ?? o.amount);
/** What the customer actually pays, when it isn't dollars: "0.0412 SOL". */
export const billPaid = (o) => (o.currency === "SOL" ? `${o.amount} SOL` : null);

export async function api(path, { body, method } = {}) {
  const r = await fetch(path, {
    method: method ?? (body ? "POST" : "GET"),
    headers: body ? { "content-type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

/** Poll a bill until it leaves "pending". */
export function useBill(initial) {
  const [bill, setBill] = useState(initial);
  useEffect(() => {
    setBill(initial);
  }, [initial]);
  useEffect(() => {
    if (!bill || bill.status !== "pending") return;
    const t = setInterval(() => api(`/api/orders/${bill.reference}`).then(setBill).catch(() => {}), 1500);
    return () => clearInterval(t);
  }, [bill?.reference, bill?.status]);
  return [bill, setBill];
}

export function Nav({ active }) {
  return (
    <nav className="nav">
      <span className="brand">
        <BrandMark size={36} /> Solana Swipe <b>EPOS</b>
      </span>
      <Link className={active === "till" ? "on" : ""} href="/">
        Till
      </Link>
      <Link className={active === "voice" ? "on" : ""} href="/order">
        Voice ordering
      </Link>
    </nav>
  );
}

export function BillStatus({ bill, onChange, onDone, big }) {
  if (!bill) return null;
  const act = async (action) => onChange(await api(`/api/orders/${bill.reference}`, { body: { action } }));
  const real = bill.signature && !bill.signature.startsWith("demo-");
  const step =
    bill.status === "paid"
      ? "paid"
      : bill.status !== "pending"
        ? "dead"
        : bill.pickedUpAt
          ? "phone"
          : "sending";
  return (
    <div className={`bill ${step} ${big ? "big" : ""}`}>
      <div className="bill-amt">{billUsd(bill)}</div>
      {billPaid(bill) && <div className="bill-sol">{billPaid(bill)}</div>}
      <div className="bill-msg">{bill.message}</div>
      <div className="bill-step">
        {step === "sending" && <>Sending to terminal {bill.terminalId}…</>}
        {step === "phone" && <>On the phone. Customer taps to pay.</>}
        {step === "paid" && <>Paid ✓</>}
        {step === "dead" && <>{bill.status === "cancelled" ? "Cancelled" : "Expired"}</>}
      </div>
      {step === "paid" && (
        <div className="bill-sub">
          {real ? (
            <a href={`https://explorer.solana.com/tx/${bill.signature}?cluster=devnet`} target="_blank" rel="noreferrer">
              View on explorer ↗
            </a>
          ) : (
            "Marked paid by hand"
          )}
        </div>
      )}
      <div className="row">
        {bill.status === "pending" ? (
          <>
            <button className="ghost" onClick={() => act("cancel")}>
              Cancel
            </button>
            <button className="ghost" onClick={() => act("paid")} title="Cash, or a demo without devnet funds">
              Mark paid
            </button>
          </>
        ) : (
          onDone && (
            <button className="ghost" onClick={onDone}>
              New sale
            </button>
          )
        )}
      </div>
    </div>
  );
}
