// Start the stock desk with the server, so it's set up before the first round-up.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { getDesk } = await import("./lib/desk");
  getDesk().catch((e) => console.warn(`[desk] failed to start: ${e?.message ?? e}`));
}
