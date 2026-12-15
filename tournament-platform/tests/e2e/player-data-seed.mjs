/**
 * Seeds one club for the player-data journey (tests/e2e/player-data.mjs). The dev database is embedded PGlite and can be
 * opened by one process at a time, so run this with the dev server STOPPED, after the journey's setup step has registered
 * the club:  node tests/e2e/player-data-seed.mjs <coach email> <claim token>
 * It creates a squad, a match, a finished analysis (a made-up result with a goalkeeper and three outfield players) and the video.
 */
import { PGlite } from "@electric-sql/pglite";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const [email, token] = process.argv.slice(2);
const pg = new PGlite(path.join(process.cwd(), ".data", "pglite"));
const one = async (q, p = []) => (await pg.query(q, p)).rows[0];
const club = await one(`select c.id from clubs c join users u on u.id = c.owner_id where u.email = $1`, [email]);
if (!club) throw new Error("club not found for " + email);
const mk = async (name, position, shirt, extra = "") => (await one(`insert into players (club_id,name,position,shirt_number,date_of_birth) values ($1,$2,$3,$4,'2001-02-03') returning id`, [club.id, name, position, shirt])).id;
const striker = await mk("Chanda Mwila", "Forward", 9), mid = await mk("Bupe Zulu", "Midfielder", 8), def = await mk("Mwansa Phiri", "Defender", 4), gk = await mk("Kondwani Tembo", "Goalkeeper", 1);
await pg.query(`update players set claim_token_hash = $1, claim_expires_at = now() + interval '3 days' where id = $2`, [createHash("sha256").update(token).digest("hex"), striker]);
const match = (await one(`insert into matches (club_id,opponent_name,played_on,goals_for,goals_against) values ($1,'Rivals FC',current_date - 3,2,1) returning id`, [club.id])).id;

const up = path.join(process.cwd(), ".data", "uploads"); fs.mkdirSync(up, { recursive: true });
const videoKey = `${randomUUID()}.mp4`, docKey = `${randomUUID()}.json`;
fs.copyFileSync("/home/user/oss/testdata/clip.mp4", path.join(up, videoKey));
const stat = (distance_m, top, sprints, seconds) => ({ distance_m, top_speed_kmh: top, sprints, seconds, avg: [50, 35], heat: [] });
const frames = Array.from({ length: 30 }, (_, i) => ({ f: i, t: i, tracks: [], ball: null }));
const doc = {
  schema: 1, video: { fps: 1, width: 1280, height: 720, frames: 30, stride: 1 },
  tracks: { 1: { role: "player", team: 0, frames: 30 }, 2: { role: "player", team: 0, frames: 30 }, 3: { role: "player", team: 0, frames: 30 }, 4: { role: "goalkeeper", team: 0, frames: 30 }, 5: { role: "player", team: 1, frames: 30 }, 6: { role: "referee", team: null, frames: 30 } },
  frames,
  pitch: { length: 105, width: 68, grid: [24, 14], teams: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 1 }, events: [], possession: [0.55, 0.45], keyframes: 1,
    frames: frames.map((_, i) => ({ p: [], b: null, c: i % 2, pr: 0, sp: null })),
    stats: { 1: stat(10200, 31.5, 22, 5400), 2: stat(11300, 30.2, 18, 5400), 3: stat(9300, 28.4, 9, 5400), 4: stat(3100, 21, 0, 5400), 5: stat(9900, 29, 12, 5400) },
    physical: { players: {}, teams: {} } },
};
fs.writeFileSync(path.join(up, docKey), JSON.stringify(doc));
const job = (await one(`insert into analysis_jobs (club_id,match_id,title,video_key,video_mime,size_bytes,status,progress,tracking_key,analysis_key) values ($1,$2,'Rivals FC',$3,'video/mp4',1000,'ready',1,$4,$4) returning id`, [club.id, match, videoKey, docKey])).id;
console.log(JSON.stringify({ club: club.id, job, match, striker, mid, def, gk }));
await pg.close();
