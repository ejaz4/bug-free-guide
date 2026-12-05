"use client";
import { useEffect, useMemo, useState } from "react";
import { BillStatus, Nav, api, billPaid, billUsd, fmt, useBill } from "@/components/epos";

export default function Till() {
  const [menu, setMenu] = useState([]);
  const [settings, setSettings] = useState(null);
  const [basket, setBasket] = useState({}); // id -> qty
  const [sent, setSent] = useState(null);
  const [bill, setBill] = useBill(sent);
  const [recent, setRecent] = useState([]);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState("");

  const load = () =>
    api("/api/menu").then((d) => {
      setMenu(d.menu);
      setSettings(d.settings);
      setOrigin(d.phoneUrl ?? window.location.origin);
    });
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    const t = setInterval(() => api("/api/orders").then((d) => setRecent(d.orders)).catch(() => {}), 3000);
    api("/api/orders").then((d) => setRecent(d.orders));
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (bill?.status === "paid") setBasket({});
  }, [bill?.status]);

  const lines = useMemo(
    () => Object.entries(basket).map(([id, qty]) => ({ ...menu.find((m) => m.id === id), qty })).filter((l) => l.name),
    [basket, menu],
  );
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const cats = [...new Set(menu.map((m) => m.cat))];
  const add = (id, d = 1) =>
    setBasket((b) => {
      const qty = (b[id] ?? 0) + d;
      const { [id]: _, ...rest } = b;
      return qty > 0 ? { ...b, [id]: qty } : rest;
    });

  const charge = async () => {
    setError("");
    try {
      setSent(await api("/api/orders", { body: { items: lines.map(({ id, qty }) => ({ id, qty })) } }));
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <main className="till">
      <Nav active="till" />
      <section className="menu">
        {cats.map((c) => (
          <div key={c}>
            <h3>{c}</h3>
            <div className="grid">
              {menu
                .filter((m) => m.cat === c)
                .map((m) => (
                  <button key={m.id} className="item" onClick={() => add(m.id)}>
                    <span>{m.name}</span>
                    <b>{fmt(m.price)}</b>
                    {basket[m.id] && <em>{basket[m.id]}</em>}
                  </button>
                ))}
            </div>
          </div>
        ))}
        <button className="ghost small" onClick={() => setEditing((v) => !v)}>
          {editing ? "Close settings" : "Edit menu & merchant"}
        </button>
        {editing && settings && <Settings menu={menu} settings={settings} onSaved={load} />}
      </section>

      <aside className="side">
        <h3>Basket</h3>
        {lines.length === 0 && <p className="muted">Tap items to add them.</p>}
        {lines.map((l) => (
          <div className="line" key={l.id}>
            <span>{l.name}</span>
            <span className="qty">
              <button onClick={() => add(l.id, -1)}>−</button>
              {l.qty}
              <button onClick={() => add(l.id)}>+</button>
            </span>
            <b>{fmt(l.price * l.qty)}</b>
          </div>
        ))}
        <div className="total">
          <span>Total</span>
          <b>{fmt(total)}</b>
        </div>
        <button className="primary" disabled={!lines.length || bill?.status === "pending"} onClick={charge}>
          Charge {fmt(total)} on phone
        </button>
        <p className="muted small">
          Sends the bill to terminal <b>{settings?.terminalId}</b>. On the phone: Settings → Merchant API URL{" "}
          <b>{origin}</b>, then Merchant terminal.
        </p>
        {error && <p className="err">{error}</p>}
        <BillStatus bill={bill} onChange={setBill} onDone={() => setSent(null)} />

        <h3>Recent</h3>
        <div className="recent">
          {recent.map((o) => (
            <div key={o.reference} className={`rec ${o.status}`}>
              <span>
                {o.id} · {o.source}
              </span>
              <span>{o.message}</span>
              <b>
                {billUsd(o)}
                {billPaid(o) && <small className="muted"> · {billPaid(o)}</small>}
              </b>
              <i>{o.status}</i>
            </div>
          ))}
        </div>
      </aside>
    </main>
  );
}

function Settings({ menu, settings, onSaved }) {
  const [rows, setRows] = useState(menu.map((m) => ({ ...m })));
  const [s, setS] = useState(settings);
  const [saved, setSaved] = useState(false);
  const set = (i, k, v) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const save = async () => {
    await api("/api/menu", { method: "PUT", body: { menu: rows, settings: s } });
    setSaved(true);
    onSaved();
  };
  return (
    <div className="settings">
      <label>
        Merchant wallet (receives USDC on devnet)
        <input value={s.wallet} onChange={(e) => setS({ ...s, wallet: e.target.value })} />
      </label>
      <label>
        Bills paid in
        <select value={s.currency ?? "SOL"} onChange={(e) => setS({ ...s, currency: e.target.value })}>
          <option value="SOL">SOL (dollar prices at the live SOL rate)</option>
          <option value="USDC">USDC</option>
        </select>
      </label>
      <div className="row">
        <label>
          Shop name
          <input value={s.label} onChange={(e) => setS({ ...s, label: e.target.value })} />
        </label>
        <label>
          Terminal id
          <input value={s.terminalId} onChange={(e) => setS({ ...s, terminalId: e.target.value })} />
        </label>
      </div>
      <h4>Menu</h4>
      {rows.map((r, i) => (
        <div className="row" key={i}>
          <input value={r.name} placeholder="Item" onChange={(e) => set(i, "name", e.target.value)} />
          <input value={r.price} placeholder="Price" size={6} onChange={(e) => set(i, "price", e.target.value)} />
          <input value={r.cat} placeholder="Category" size={8} onChange={(e) => set(i, "cat", e.target.value)} />
          <button className="ghost" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}>
            ✕
          </button>
        </div>
      ))}
      <div className="row">
        <button className="ghost" onClick={() => setRows((x) => [...x, { name: "", price: "", cat: "Other" }])}>
          + Item
        </button>
        <button className="primary" onClick={save}>
          Save
        </button>
        {saved && <span className="muted">Saved</span>}
      </div>
    </div>
  );
}
