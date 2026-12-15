import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Quality } from "./cutout-core.ts";

export type { Quality } from "./cutout-core.ts";

/**
 * Background removal, one photo at a time, each in its own short-lived process. The model needs a lot of memory (about
 * 1.5 GB); in a child its memory is handed back the moment the job ends, and if the machine is too small and the child
 * is killed the website itself keeps running and the studio shows a plain message instead of an error page.
 */
const WORKER = path.join(/*turbopackIgnore: true*/ process.cwd(), "src", "lib", "graphics", "cutout-worker.ts");
let queue: Promise<unknown> = Promise.resolve();
const exclusive = <T,>(job: () => Promise<T>): Promise<T> => { const run = queue.then(job, job); queue = run.catch(() => undefined); return run; };

export class OutOfMemory extends Error { constructor() { super("The server ran out of memory removing that background. Try the Fast option, or a smaller photo."); } }

type Cut = { png: Buffer; engine: "birefnet" | "modnet" };
/** The best engine first; if the machine is too small for it, quietly use the fast one so the user still gets a cut-out. */
export async function cutOut(bytes: Buffer, quality: Quality = "best"): Promise<Cut> {
  try { return await runCut(bytes, quality); }
  catch (err) { if (quality === "best" && err instanceof OutOfMemory) return runCut(bytes, "fast"); throw err; }
}

function runCut(bytes: Buffer, quality: Quality): Promise<Cut> {
  return exclusive(async () => {
    const id = randomUUID(), inp = path.join(os.tmpdir(), `cut-${id}.in`), out = path.join(os.tmpdir(), `cut-${id}.png`);
    fs.writeFileSync(inp, bytes);
    try {
      const res = await new Promise<{ code: number | null; signal: NodeJS.Signals | null; out: string; err: string }>((resolve, reject) => {
        const child = spawn(process.execPath, ["--experimental-strip-types", "--no-warnings", WORKER, inp, out, quality], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, NODE_OPTIONS: "" } });
        let so = "", se = ""; child.stdout.on("data", (d) => (so += d)); child.stderr.on("data", (d) => (se += d));
        const timer = setTimeout(() => child.kill("SIGKILL"), 110_000);
        child.on("error", reject); child.on("close", (code, signal) => { clearTimeout(timer); resolve({ code, signal, out: so, err: se }); });
      });
      if (res.signal === "SIGKILL" || res.signal === "SIGABRT" || res.code === 137) throw new OutOfMemory();
      if (res.code !== 0) throw new Error(res.err.includes("No person") ? res.err.trim().split("\n").pop()! : "The cut-out failed.");
      return { png: fs.readFileSync(out), engine: (JSON.parse(res.out) as { engine: "birefnet" | "modnet" }).engine };
    } finally { fs.rmSync(inp, { force: true }); fs.rmSync(out, { force: true }); }
  });
}
