import { test } from "node:test";
import assert from "node:assert/strict";
import { nextKnockoutSlot, planFixtures } from "../src/lib/edition-fixtures.ts";

const teams = (n: number) => Array.from({ length: n }, (_, i) => `T${i + 1}`);

test("league home and away: every pair meets twice, once at each ground", () => {
  const fx = planFixtures("league", teams(4), 2);
  assert.equal(fx.length, 12);
  assert.equal(Math.max(...fx.map((f) => f.round)), 6);
  const pairs = new Map<string, number>();
  for (const f of fx) pairs.set(`${f.homeTeamId}-${f.awayTeamId}`, (pairs.get(`${f.homeTeamId}-${f.awayTeamId}`) ?? 0) + 1);
  assert.equal(pairs.size, 12);
  for (const f of fx) assert.ok(pairs.has(`${f.awayTeamId}-${f.homeTeamId}`));
});

test("league with an odd number of teams: each team rests once per leg", () => {
  const fx = planFixtures("league", teams(5), 1);
  assert.equal(fx.length, 10);
  for (const t of teams(5)) assert.equal(fx.filter((f) => f.homeTeamId === t || f.awayTeamId === t).length, 4);
});

test("no team plays twice in one round", () => {
  for (const f of [planFixtures("league", teams(6), 2), planFixtures("knockout", teams(8), 1)]) {
    for (const r of new Set(f.map((x) => x.round))) {
      const ids = f.filter((x) => x.round === r).flatMap((x) => [x.homeTeamId, x.awayTeamId]).filter(Boolean);
      assert.equal(new Set(ids).size, ids.length);
    }
  }
});

test("knockout with byes: top seeds go through, the final is empty", () => {
  const fx = planFixtures("knockout", teams(6), 1);
  const r1 = fx.filter((f) => f.round === 1);
  assert.equal(r1.length, 4);
  const byes = r1.filter((f) => f.status === "played");
  assert.deepEqual(byes.map((f) => f.winnerTeamId).sort(), ["T1", "T2"]);
  const final = fx.find((f) => f.stage === "Final")!;
  assert.equal(final.round, 3);
  assert.ok(final.homeTeamId === null && final.awayTeamId === null);
  assert.equal(fx.filter((f) => f.round === 2 && (f.homeTeamId || f.awayTeamId)).length, 2);
});

test("next knockout slot", () => {
  assert.deepEqual(nextKnockoutSlot(1, 0), { round: 2, slot: 0, side: "home" });
  assert.deepEqual(nextKnockoutSlot(1, 3), { round: 2, slot: 1, side: "away" });
});

test("fewer than two teams is refused", () => {
  assert.throws(() => planFixtures("league", ["A"], 1));
});
