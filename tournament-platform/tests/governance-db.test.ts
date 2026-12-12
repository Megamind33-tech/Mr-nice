import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

/** Applies every migration to an in-memory Postgres and checks the governance constraints. */
const pg = new PGlite();
await migrate(drizzle(pg), { migrationsFolder: path.join(import.meta.dirname, "..", "drizzle") });
const one = async (q: string, p: unknown[] = []) => (await pg.query<Record<string, string>>(q, p)).rows[0];
const fails = (q: string, p: unknown[] = []) => assert.rejects(pg.query(q, p));

const football = (await one(`select id from sports where slug='football'`)).id;
const user = (await one(`insert into users (email,password_hash) values ('a@x.test','x') returning id`)).id;
const club = (await one(`insert into clubs (owner_id,name,slug) values ($1,'Lusaka FC','lusaka-fc') returning id`, [user])).id;
const fed = (await one(`insert into organizations (kind,name,slug,sport_id) values ('federation','Fed','fed',$1) returning id`, [football])).id;
const season = (await one(`insert into seasons (organization_id,name,starts_on,ends_on,age_cutoff_on) values ($1,'2026/27','2026-08-01','2027-05-31','2026-01-01') returning id`, [fed])).id;
const teamA = (await one(`insert into teams (club_id,sport_id,name,gender) values ($1,$2,'Men','men') returning id`, [club, football])).id;
const teamB = (await one(`insert into teams (club_id,sport_id,name,gender,age_group) values ($1,$2,'Women U17','women','U17') returning id`, [club, football])).id;

test("six sports are seeded", async () => {
  assert.equal(Number((await one(`select count(*)::int c from sports`)).c), 6);
});

test("check constraints reject bad values", async () => {
  await fails(`insert into organizations (kind,name,slug) values ('club','X','x1')`);
  await fails(`insert into teams (club_id,sport_id,name,gender,age_group) values ($1,$2,'T','men','U100')`, [club, football]);
  await fails(`insert into seasons (organization_id,name,starts_on,ends_on,age_cutoff_on) values ($1,'bad','2027-01-01','2026-01-01','2026-01-01')`, [fed]);
  await fails(`insert into organization_members (organization_id,user_id,role) values ($1,$2,'king')`, [fed, user]);
});

test("an organization cannot be its own parent", async () => {
  await fails(`update organizations set parent_id=id where id=$1`, [fed]);
});

test("fixtures need two different teams and both scores or neither", async () => {
  const comp = (await one(`insert into competitions (organization_id,sport_id,name,slug,format,gender) values ($1,$2,'League','league','league','men') returning id`, [fed, football])).id;
  const ed = (await one(`insert into competition_seasons (competition_id,season_id,rules) values ($1,$2,'{}') returning id`, [comp, season])).id;
  await fails(`insert into fixtures (competition_season_id,round,home_team_id,away_team_id) values ($1,1,$2,$2)`, [ed, teamA]);
  await fails(`insert into fixtures (competition_season_id,round,home_team_id,away_team_id,home_score) values ($1,1,$2,$3,1)`, [ed, teamA, teamB]);
  await pg.query(`insert into fixtures (competition_season_id,round,home_team_id,away_team_id,home_score,away_score) values ($1,1,$2,$3,1,0)`, [ed, teamA, teamB]);
});

test("one approved registration per player, organization and season", async () => {
  const player = (await one(`insert into players (club_id,name,position,date_of_birth) values ($1,'P','Forward','2000-01-01') returning id`, [club])).id;
  const reg = `insert into player_registrations (player_id,team_id,organization_id,season_id,status) values ($1,$2,$3,$4,$5)`;
  await pg.query(reg, [player, teamA, fed, season, "approved"]);
  await pg.query(reg, [player, teamB, fed, season, "pending"]);
  await fails(reg, [player, teamB, fed, season, "approved"]);
});

test("club staff roles are unique per team", async () => {
  const staff = `insert into club_staff (club_id,user_id,role,team_id) values ($1,$2,'coach',$3)`;
  await pg.query(staff, [club, user, teamA]);
  await pg.query(staff, [club, user, teamB]);
  await fails(staff, [club, user, teamA]);
  await pg.query(staff, [club, user, null]);
  await fails(staff, [club, user, null]);
});
