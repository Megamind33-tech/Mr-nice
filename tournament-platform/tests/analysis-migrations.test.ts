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

const one = async (q: string, p: unknown[] = []) => (await pg.query<Record<string, string>>(q, p)).rows[0];
const user = (await one(`insert into users (email,password_hash) values ('coach@x.test','x') returning id`)).id;
const club = (await one(`insert into clubs (owner_id,name,slug) values ($1,'Lusaka FC','lusaka-fc') returning id`, [user])).id;
const player = (await one(`insert into players (club_id,name,position,date_of_birth) values ($1,'Chanda M','midfielder','2000-01-01') returning id`, [club])).id;
const match = (await one(`insert into matches (club_id,opponent_name,played_on,goals_for,goals_against) values ($1,'Rivals','2026-05-01',2,1) returning id`, [club])).id;
const job = (await one(`insert into analysis_jobs (club_id,match_id,title,video_key,video_mime,size_bytes) values ($1,$2,'Rivals','k','video/mp4',10) returning id`, [club, match])).id;

test("a player has one measured row per video, the rating stays in range, and it goes with the match", async () => {
  await pg.query(`insert into analysis_player_stats (job_id,match_id,player_id,track_id,metrics,rating) values ($1,$2,$3,7,'{"seconds":3000}',68)`, [job, match, player]);
  await assert.rejects(pg.query(`insert into analysis_player_stats (job_id,match_id,player_id,track_id,metrics) values ($1,$2,$3,8,'{}')`, [job, match, player]), "one row per player per video");
  const job2 = (await one(`insert into analysis_jobs (club_id,match_id,title,video_key,video_mime,size_bytes) values ($1,$2,'Second','k2','video/mp4',10) returning id`, [club, match])).id;
  await assert.rejects(pg.query(`insert into analysis_player_stats (job_id,match_id,player_id,track_id,metrics,rating) values ($1,$2,$3,9,'{}',101)`, [job2, match, player]), "ratings run 1.0 to 10.0");
  await pg.query(`delete from matches where id = $1`, [match]);
  assert.equal(Number((await one(`select count(*)::int c from analysis_player_stats`)).c), 0, "removing the match removes its numbers");
});

test("training numbers need a day instead of a match, and a row needs one or the other", async () => {
  const job3 = (await one(`insert into analysis_jobs (club_id,title,video_key,video_mime,size_bytes) values ($1,'Drill','k3','video/mp4',10) returning id`, [club])).id;
  await pg.query(`insert into analysis_player_stats (job_id,player_id,track_id,metrics,played_on,label) values ($1,$2,5,'{}','2026-05-02','Drill')`, [job3, player]);
  await assert.rejects(pg.query(`insert into analysis_player_stats (job_id,player_id,track_id,metrics) values ($1,$2,6,'{}')`, [job3, club]), "neither a match nor a day");
});

test("a player's question: one open at a time per row of numbers, a short note is refused, a new one is allowed after an answer", async () => {
  const j = (await one(`insert into analysis_jobs (club_id,title,video_key,video_mime,size_bytes) values ($1,'Q','kq','video/mp4',10) returning id`, [club])).id;
  const stat = (await one(`insert into analysis_player_stats (job_id,player_id,track_id,metrics,played_on,label) values ($1,$2,1,'{}','2026-05-03','Q') returning id`, [j, player])).id;
  await pg.query(`insert into analysis_challenges (stat_id,player_id,note) values ($1,$2,'Top speed looks too high')`, [stat, player]);
  await assert.rejects(pg.query(`insert into analysis_challenges (stat_id,player_id,note) values ($1,$2,'Again')`, [stat, player]), "only one open question per row");
  const j2 = (await one(`insert into analysis_jobs (club_id,title,video_key,video_mime,size_bytes) values ($1,'Q2','kq2','video/mp4',10) returning id`, [club])).id;
  const stat2 = (await one(`insert into analysis_player_stats (job_id,player_id,track_id,metrics,played_on,label) values ($1,$2,2,'{}','2026-05-04','Q2') returning id`, [j2, player])).id;
  await assert.rejects(pg.query(`insert into analysis_challenges (stat_id,player_id,note) values ($1,$2,'x')`, [stat2, player]), "a note needs a few words");
  await pg.query(`update analysis_challenges set status = 'answered', reply = 'Fixed the link' where stat_id = $1`, [stat]);
  await pg.query(`insert into analysis_challenges (stat_id,player_id,note) values ($1,$2,'Still looks off')`, [stat, player]);
  await pg.query(`delete from analysis_player_stats where id = $1`, [stat]);
  assert.equal(Number((await one(`select count(*)::int c from analysis_challenges`)).c), 0, "removing the numbers removes the questions");
});
