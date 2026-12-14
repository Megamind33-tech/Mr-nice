/** Makes the library thumbnails: one screenshot per ready-made block, saved to public/presets. Run the dev server first.
 *  BASE_URL=http://localhost:3311 node scripts/preset-thumbs.mjs */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node-tools/node_modules/playwright"); }
const B = process.env.BASE_URL ?? "http://localhost:3311";
const src = readFileSync(new URL("../src/lib/site/designs.ts", import.meta.url), "utf8"); const ids = [...src.slice(src.indexOf("export const PRESETS")).matchAll(/\{ id: "([a-z0-9-]+)", (?:group|name)/g)].map((m) => m[1]);
const only = process.env.ONLY?.split(",");
const b = await pw.chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 0.5 })).newPage();
for (const id of ids.filter((i) => !only || only.includes(i))) {
  await p.goto(`${B}/preset-preview/${id}`); await p.waitForLoadState("networkidle"); await p.waitForTimeout(700);
  await p.locator("#thumb").screenshot({ path: new URL(`../public/presets/${id}.jpg`, import.meta.url).pathname, type: "jpeg", quality: 82 });
  console.log("ok", id);
}
await b.close();
