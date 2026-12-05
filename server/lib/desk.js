// The round-up stock desk (scripts/stock-desk.mjs), run inside the EPOS so the app finds
// /api/invest/* at the same address as the merchant API. Node loads the desk file at runtime
// (not bundled), so it uses the repo's own @solana/kit and the same key/mints file
// (scripts/.stock-desk.json) as `node scripts/stock-desk.mjs`.
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const DESK_MODULE = process.env.DESK_MODULE ?? join(process.cwd(), "..", "scripts", "stock-desk.mjs");

export function getDesk() {
  globalThis.__stockDesk ??= import(/* webpackIgnore: true */ /* turbopackIgnore: true */ pathToFileURL(DESK_MODULE).href)
    .then(async (m) => {
      const desk = await m.createDesk();
      console.log(`[desk] stock desk running in the EPOS (wallet ${desk.address})`);
      desk.ensureReady().then(
        () => console.log("[desk] ready"),
        (e) => console.log(`[desk] not ready: ${e?.message ?? e}`),
      );
      return desk;
    })
    .catch((e) => {
      globalThis.__stockDesk = null; // retry on the next request
      throw e;
    });
  return globalThis.__stockDesk;
}
