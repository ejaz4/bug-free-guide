// No-LLM fallback so voice mode still works without an OpenRouter key:
// "two flat whites and a croissant", "no croissant", "that's all".
const NUMS = { a: 1, an: 1, one: 1, two: 2, to: 2, too: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const DONE = /\b(that'?s (all|it|everything)|that is (all|it|everything)|nothing else|no(pe)?,? (that'?s|thanks)|check ?out|ready to pay|i'?ll pay|done|finish)\b/i;
const CANCEL = /\b(cancel|start (again|over)|never ?mind)\b/i;

export function fallbackParse({ transcript, basket, menu }) {
  const text = ` ${transcript.toLowerCase().replace(/[^a-z0-9' ]+/g, " ")} `;
  if (CANCEL.test(text)) return { basket: [], action: "cancel", reply: "No problem, I've cleared your order." };
  const next = new Map(basket.map((b) => [b.id, b.qty]));
  const changed = [];
  for (const m of menu) {
    const name = m.name.toLowerCase();
    const re = new RegExp(`(?:\\b(no|remove|without|minus)\\s+)?(?:\\b(\\d+|${Object.keys(NUMS).join("|")})\\s+)?${name.replace(/ /g, "\\s+")}e?s?\\b`);
    const hit = text.match(re);
    if (!hit) continue;
    if (hit[1]) next.delete(m.id);
    else next.set(m.id, (next.get(m.id) ?? 0) + (Number(hit[2]) || NUMS[hit[2]] || 1));
    changed.push(hit[1] ? `no ${m.name.toLowerCase()}` : `${next.get(m.id) > 1 ? next.get(m.id) + " " : ""}${m.name.toLowerCase()}`);
  }
  const out = [...next].map(([id, qty]) => ({ id, qty }));
  if (DONE.test(text) && out.length) return { basket: out, action: "checkout", reply: "Great. That's {total}. Tap your phone on the terminal to pay." };
  if (!changed.length) return { basket: out, action: "continue", reply: "Sorry, I didn't catch that. What would you like?" };
  return { basket: out, action: "continue", reply: `Got it, ${changed.join(" and ")}. Anything else?` };
}
