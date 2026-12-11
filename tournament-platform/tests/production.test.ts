import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { bearerSecret, cameraState, canMoveSession, heartbeatSchema, STALE_AFTER_MS } from "../src/lib/production.ts";

const SECRET = "rpd_" + "a".repeat(43);

test("only a well-formed bearer secret is read", () => {
  assert.equal(bearerSecret(`Bearer ${SECRET}`), SECRET);
  assert.equal(bearerSecret(SECRET), null);
  assert.equal(bearerSecret("Bearer rpd_short"), null);
  assert.equal(bearerSecret(null), null);
});

test("heartbeat validation", () => {
  const cam = "6f1c2b8e-1d1a-4b7e-9c3e-2a7d4b5c6e7f";
  assert.ok(heartbeatSchema.safeParse({ cameras: [{ cameraId: cam, online: true, fps: 25, lastSegmentAt: "2026-12-11T20:00:00Z" }] }).success);
  assert.ok(!heartbeatSchema.safeParse({ cameras: [{ cameraId: "x", online: true }] }).success);
  assert.ok(!heartbeatSchema.safeParse({ cameras: [{ cameraId: cam, online: true, fps: -1 }] }).success);
  assert.ok(!heartbeatSchema.safeParse({ cameras: Array(33).fill({ cameraId: cam, online: true }) }).success);
});

test("camera state from its last report", () => {
  const now = new Date("2026-12-11T20:00:00Z");
  const at = (ms: number) => new Date(now.getTime() - ms);
  assert.equal(cameraState(null, now), "offline");
  assert.equal(cameraState({ online: true, recording: true, reportedAt: at(STALE_AFTER_MS + 1) }, now), "stale");
  assert.equal(cameraState({ online: false, recording: false, reportedAt: at(1000) }, now), "no_signal");
  assert.equal(cameraState({ online: true, recording: false, reportedAt: at(1000) }, now), "live");
  assert.equal(cameraState({ online: true, recording: true, reportedAt: at(1000) }, now), "recording");
});

test("a recording cannot be restarted once ended", () => {
  assert.ok(canMoveSession("planned", "recording"));
  assert.ok(canMoveSession("recording", "ended"));
  assert.ok(!canMoveSession("ended", "recording"));
  assert.ok(!canMoveSession("planned", "ended"));
});

test("database: camera names, one recording per venue, device secrets unique", async () => {
  const pg = new PGlite();
  await migrate(drizzle(pg), { migrationsFolder: path.join(import.meta.dirname, "..", "drizzle") });
  const one = async (q: string, p: unknown[] = []) => (await pg.query<Record<string, string>>(q, p)).rows[0];
  const org = (await one(`insert into organizations (kind,name,slug) values ('league_operator','League','league') returning id`)).id;
  const venue = (await one(`insert into venues (organization_id,name) values ($1,'Heroes Stadium') returning id`, [org])).id;
  await one(`insert into cameras (venue_id,name,kind,stream_path) values ($1,'Main','rtsp','main')`, [venue]);
  await assert.rejects(pg.query(`insert into cameras (venue_id,name,kind,stream_path) values ($1,'Dup','rtsp','main')`, [venue]));
  await assert.rejects(pg.query(`insert into cameras (venue_id,name,kind,stream_path) values ($1,'Bad','rtsp','Main Cam')`, [venue]));
  await assert.rejects(pg.query(`insert into cameras (venue_id,name,kind,stream_path) values ($1,'Bad','usb','usb1')`, [venue]));
  const s = `insert into production_sessions (venue_id,title,starts_at,status) values ($1,'Match',now(),$2)`;
  await pg.query(s, [venue, "recording"]);
  await pg.query(s, [venue, "planned"]);
  await assert.rejects(pg.query(s, [venue, "recording"]));
  await assert.rejects(pg.query(s, [venue, "paused"]));
  await pg.query(`insert into production_devices (venue_id,name,secret_hash) values ($1,'Box','h1')`, [venue]);
  await assert.rejects(pg.query(`insert into production_devices (venue_id,name,secret_hash) values ($1,'Box 2','h1')`, [venue]));
});

test("uploaded pieces must fall inside the recording", async () => {
  const { segmentInSession } = await import("../src/lib/production.ts");
  const s = { status: "ended", startedAt: new Date("2026-12-13T15:00:00Z"), endedAt: new Date("2026-12-13T16:50:00Z") };
  assert.ok(segmentInSession(new Date("2026-12-13T15:30:00Z"), s));
  assert.ok(segmentInSession(new Date("2026-12-13T14:59:57Z"), s), "a little slack before the start");
  assert.ok(!segmentInSession(new Date("2026-12-13T14:59:50Z"), s));
  assert.ok(!segmentInSession(new Date("2026-12-13T16:51:00Z"), s));
  assert.ok(!segmentInSession(new Date("2026-12-13T15:30:00Z"), { ...s, status: "planned" }));
});

test("replay uploads are validated", async () => {
  const { replayQuerySchema } = await import("../src/lib/production.ts");
  const ok = { session: "6f1c2b8e-1d1a-4b7e-9c3e-2a7d4b5c6e7f", camera: "6f1c2b8e-1d1a-4b7e-9c3e-2a7d4b5c6e7f", kind: "goal", eventAt: "2026-12-13T15:20:00.000Z",
    startedAt: "2026-12-13T15:19:40.000Z", durationMs: "30000", sha256: "a".repeat(64) };
  assert.ok(replayQuerySchema.safeParse(ok).success);
  assert.ok(!replayQuerySchema.safeParse({ ...ok, kind: "penalty" }).success);
  assert.ok(!replayQuerySchema.safeParse({ ...ok, durationMs: "400000" }).success);
});

test("the first decision on a suggestion stands", async () => {
  const { mergeDecision, suggestionsSchema } = await import("../src/lib/production.ts");
  assert.deepEqual(mergeDecision(undefined, "pending"), { status: "pending", tellBox: false });
  assert.deepEqual(mergeDecision({ status: "pending", decidedVia: null }, "accepted"), { status: "accepted", tellBox: false });
  assert.deepEqual(mergeDecision({ status: "rejected", decidedVia: "platform" }, "pending"), { status: "rejected", tellBox: true });
  assert.deepEqual(mergeDecision({ status: "accepted", decidedVia: "venue" }, "rejected"), { status: "accepted", tellBox: false });
  const item = { id: "6f1c2b8e-1d1a-4b7e-9c3e-2a7d4b5c6e7f", sessionId: "6f1c2b8e-1d1a-4b7e-9c3e-2a7d4b5c6e7f", cameraId: null, kind: "goal",
    confidence: 0.8, at: "2026-12-13T15:20:00.000Z", why: "ball crossed the line", model: "rtdetr-r18vd-coco", status: "pending" };
  assert.ok(suggestionsSchema.safeParse({ items: [item] }).success);
  assert.ok(!suggestionsSchema.safeParse({ items: [{ ...item, confidence: 1.5 }] }).success);
  assert.ok(!suggestionsSchema.safeParse({ items: [{ ...item, kind: "offside" }] }).success);
});

test("database: AI suggestions are checked", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite();
  await migrate(drizzle(pg), { migrationsFolder: path.join(import.meta.dirname, "..", "drizzle") });
  const one = async (q: string, p: unknown[] = []) => (await pg.query<Record<string, string>>(q, p)).rows[0];
  const org = (await one(`insert into organizations (kind,name,slug) values ('league_operator','L','l') returning id`)).id;
  const venue = (await one(`insert into venues (organization_id,name,detector_thresholds) values ($1,'V','{"goal":0.7}') returning id`, [org])).id;
  const s = (await one(`insert into production_sessions (venue_id,title,starts_at) values ($1,'M',now()) returning id`, [venue])).id;
  const ins = `insert into ai_events (id,session_id,kind,confidence,event_at,why,model,status) values (gen_random_uuid(),$1,$2,$3,now(),'x','m',$4)`;
  await pg.query(ins, [s, "goal", 0.8, "pending"]);
  await assert.rejects(pg.query(ins, [s, "offside", 0.8, "pending"]));
  await assert.rejects(pg.query(ins, [s, "goal", 1.2, "pending"]));
  await assert.rejects(pg.query(ins, [s, "goal", 0.8, "maybe"]));
});
