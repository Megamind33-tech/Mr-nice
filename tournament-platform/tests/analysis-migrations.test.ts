import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

/** The analysis tables get their later columns from migrations, so check they all apply cleanly together. */
const pg = new PGlite();
await migrate(drizzle(pg), { migrationsFolder: path.join(import.meta.dirname, "..", "drizzle") });
const cols = async (t: string) => (await pg.query<{ column_name: string }>(`select column_name from information_schema.columns where table_name = $1`, [t])).rows.map((r) => r.column_name);

test("analysis jobs keep drawings, halftime and removed moments", async () => {
  const c = await cols("analysis_jobs");
  for (const n of ["drawings", "halftime_sec", "dismissed_events", "report_token"]) assert.ok(c.includes(n), n);
});
test("analysis clips keep a single-clip token and a playlist token", async () => {
  const c = await cols("analysis_tags");
  assert.ok(c.includes("share_token") && c.includes("playlist_token") && c.includes("for_player"));
});
