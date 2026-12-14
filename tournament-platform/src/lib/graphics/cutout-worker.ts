/** Child process for one cut-out: `node --experimental-strip-types cutout-worker.ts <in> <out> <best|fast>`. Frees its memory when it exits. */
import fs from "node:fs";
import { cutOut } from "./cutout-core.ts";

const [, , input, output, quality] = process.argv;
try {
  const { png, engine } = await cutOut(fs.readFileSync(input), quality === "fast" ? "fast" : "best");
  fs.writeFileSync(output, png);
  process.stdout.write(JSON.stringify({ engine }));
} catch (err) {
  process.stderr.write(err instanceof Error ? err.message : String(err));
  process.exit(2);
}
