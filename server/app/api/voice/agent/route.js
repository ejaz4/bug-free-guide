// One kiosk turn. An agent (LLM via OpenRouter, tool calling) edits the cart with tools,
// says one line back, and when the customer is ready sends the charge to the terminal.
// The cart lives on the kiosk and comes in with each turn; the charge is made here.
// Without a key (or if the LLM fails) a keyword parser stands in.
import { fallbackParse } from "@/lib/fallbackParse";
import { createOrder, db, json, priceLines, publicOrder } from "@/lib/store";

export const dynamic = "force-dynamic";

const fmt = (n) => `$${n.toFixed(2)}`;
const MAX_STEPS = 3; // model calls per turn: normally 1 (cart tools + say together), more only to fix a failed tool

const WORDS = ["", "a", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const CHECKOUT = "That's {order}, coming to {total}. Tap your phone on the terminal to pay.";

/** "two flat whites, a croissant and an orange juice": the read-back is built here, not by the model. */
function readBack(lines) {
  const parts = lines.map(({ name, qty }) => {
    const n = name.toLowerCase();
    if (qty === 1) return `${/^[aeiou]/.test(n) ? "an" : "a"} ${n}`;
    return `${WORDS[qty] ?? qty} ${n}${n.endsWith("s") ? "" : "s"}`;
  });
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : (parts[0] ?? "nothing");
}

const toList = (cart) => [...cart].map(([id, qty]) => ({ id, qty }));
const nameOf = (id) => db.menu.find((m) => m.id === id)?.name ?? id;
const describe = (cart) => (cart.size ? toList(cart).map((l) => `${l.qty} x ${nameOf(l.id)} (${l.id})`).join(", ") : "empty");

function tools() {
  const id = { type: "string", enum: db.menu.map((m) => m.id), description: "Menu item id" };
  const qty = { type: "integer", minimum: 1, maximum: 50 };
  const fn = (name, description, properties = {}, required = []) => ({
    type: "function",
    function: { name, description, parameters: { type: "object", properties, required, additionalProperties: false } },
  });
  return [
    fn("add_item", "Add an item to the cart, on top of any already there. qty defaults to 1.", { id, qty }, ["id"]),
    fn("set_quantity", "Set exactly how many of an item are in the cart, e.g. 'make that two'.", { id, qty }, ["id", "qty"]),
    fn("remove_item", "Take an item out of the cart: qty of them, or all of them when qty is left out.", { id, qty }, ["id"]),
    fn("clear_cart", "Empty the cart, when the customer cancels the whole order or wants to start again."),
    fn(
      "send_to_terminal",
      "Send the charge for the cart to the payment terminal, where the customer taps their phone. Call it when the customer says they're finished or ready to pay. This ends the ordering.",
    ),
    fn(
      "say",
      "What the kiosk says out loud next. Call exactly once every turn, together with any cart tools.",
      { text: { type: "string", description: "One or two short spoken sentences" } },
      ["text"],
    ),
  ];
}

function systemPrompt(cart) {
  const menu = db.menu.map((m) => `${m.id} | ${m.name} | ${fmt(m.price)}`).join("\n");
  return `You are the voice ordering kiosk at ${db.settings.label}, a café: a friendly, quick drive-thru speaker. The customer sees their cart on screen as you build it.

MENU (id | name | price):
${menu}

CART RIGHT NOW: ${describe(cart)}

What the customer says comes from speech-to-text and may be misheard: map it to the closest menu item.
Use the tools to change the cart, then call say. Make all the calls for a turn at once.
- Adds, removals and quantity changes ("make that two", "actually no croissant", "swap the latte for a cappuccino").
- Something not on the menu: leave the cart alone and say so, suggesting the closest item.
- Finished ("that's all", "that's it", "nothing else", "I'm ready to pay"): call send_to_terminal (only if the cart has something in it) and say exactly "${CHECKOUT}" (with a short apology first only if something they just asked for isn't on the menu).
- Cancel the whole order: clear_cart, then ask what they'd like instead.

say: plain spoken English, one or two short sentences, no emoji, lists or markdown.
- After a change: confirm it in a few words, then ask "Anything else?"
- Never list the order or work out a total yourself: write the literal tokens {order} and {total} and the till fills them in exactly.`;
}

/** Apply one cart tool; returns the result text the model sees. */
function applyCartTool(cart, name, args) {
  if (name === "clear_cart") {
    cart.clear();
    return "ok: cart is empty";
  }
  const id = args.id;
  if (!db.menu.some((m) => m.id === id)) return `error: no menu item with id "${id}"`;
  const qty = Math.max(1, Math.min(50, Math.floor(Number(args.qty) || 1)));
  const have = cart.get(id) ?? 0;
  if (name === "add_item") cart.set(id, Math.min(50, have + qty));
  else if (name === "set_quantity") cart.set(id, qty);
  else if (name === "remove_item") {
    if (!have) return `error: ${nameOf(id)} isn't in the cart`;
    const left = args.qty ? have - qty : 0;
    if (left > 0) cart.set(id, left);
    else cart.delete(id);
  } else return `error: unknown tool ${name}`;
  return `ok: cart is ${describe(cart)}`;
}

async function complete(messages) {
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "content-type": "application/json",
      "x-title": "Solana Swipe EPOS",
    },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL ?? "anthropic/claude-haiku-5.5",
      temperature: 0.2,
      max_tokens: 500,
      tools: tools(),
      tool_choice: "required",
      messages,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body?.error?.message ?? `OpenRouter HTTP ${r.status}`);
  const msg = body.choices?.[0]?.message;
  if (!msg) throw new Error("OpenRouter returned no message");
  return msg;
}

async function agentTurn({ transcript, cart, history }) {
  const messages = [
    { role: "system", content: systemPrompt(cart) },
    ...history.slice(-8).map((h) => ({ role: h.role === "kiosk" ? "assistant" : "user", content: h.text })),
    { role: "user", content: transcript },
  ];
  let charge = false;
  for (let step = 0; step < MAX_STEPS; step++) {
    const msg = await complete(messages);
    const calls = msg.tool_calls ?? [];
    if (!calls.length) return { reply: msg.content?.trim() || null, charge };

    let said = null;
    let failed = false;
    const results = calls.map((c) => {
      let args = {};
      try {
        args = JSON.parse(c.function?.arguments || "{}");
      } catch {}
      const name = c.function?.name;
      if (name === "say") {
        said = String(args.text ?? "").trim() || null;
        return "ok";
      }
      if (name === "send_to_terminal") {
        charge = true; // made after the turn, from the final cart
        return "ok: the charge goes to the terminal at the end of this turn";
      }
      const out = applyCartTool(cart, name, args);
      if (out.startsWith("error")) failed = true;
      return out;
    });
    if (said && !failed) return { reply: said, charge };

    // A tool failed (or nothing was said): show the model what happened and let it try again.
    messages.push({ role: "assistant", content: msg.content ?? "", tool_calls: calls });
    calls.forEach((c, i) =>
      messages.push({
        role: "tool",
        tool_call_id: c.id,
        content: c.function?.name === "say" ? "not spoken: a tool above failed, call say again with a corrected line" : results[i],
      }),
    );
  }
  return { reply: null, charge };
}

export async function POST(req) {
  const { transcript = "", basket = [], history = [] } = await req.json().catch(() => ({}));
  if (!transcript.trim()) return json({ error: "transcript is required" }, 400);

  const start = priceLines(basket).lines.map(({ id, qty }) => ({ id, qty }));
  let cart = new Map(start.map((l) => [l.id, l.qty]));
  let reply;
  let charge;
  let engine = "llm";
  try {
    if (!process.env.OPENROUTER_API_KEY) throw new Error("no key");
    ({ reply, charge } = await agentTurn({ transcript, cart, history }));
  } catch (e) {
    if (e.message !== "no key") console.warn(`[voice] agent failed, using keyword parser: ${e.message}`);
    engine = "keywords";
    const out = fallbackParse({ transcript, basket: start, menu: db.menu });
    cart = new Map(priceLines(out.action === "cancel" ? [] : out.basket).lines.map((l) => [l.id, l.qty]));
    reply = out.action === "cancel" ? "No problem, I've cleared your order. What would you like?" : out.reply;
    charge = out.action === "checkout";
  }

  const { lines, total } = priceLines(toList(cart));
  let order = null;
  if (charge && lines.length) {
    try {
      order = publicOrder(createOrder({ items: toList(cart), source: "voice" }));
    } catch (e) {
      return json({ error: `Couldn't send the charge: ${e.message}` }, 500);
    }
  }
  if (charge && !order) reply = "There's nothing in your order yet. What would you like?";
  if (order && !reply?.includes("{order}")) reply = CHECKOUT; // the payment read-back always comes from the cart
  reply ||= "Anything else?";
  reply = reply.replaceAll("{order}", readBack(lines)).replaceAll("{total}", fmt(total));
  return json({ basket: toList(cart), lines, total, reply, order, engine });
}
