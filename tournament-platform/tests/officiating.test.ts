import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanMinute, scoreFrom, scorersFrom, type MatchEvent } from "../src/lib/officiating.ts";

const ev = (kind: MatchEvent["kind"], side: MatchEvent["side"], playerId: string | null = null, assistPlayerId: string | null = null): MatchEvent => ({ kind, side, playerId, assistPlayerId });

test("the score comes from the official's goal log, own goals count for the credited side", () => {
  const log = [ev("kickoff", null), ev("goal", "home", "p1", "p2"), ev("yellow", "away", "q1"), ev("own_goal", "home", "q2"), ev("goal", "away", "q1")];
  assert.deepEqual(scoreFrom(log), { home: 2, away: 1 });
  assert.deepEqual(scoreFrom([]), { home: 0, away: 0 });
});

test("scorers and assists from the log; own goals and self-assists are not credited", () => {
  const log = [ev("goal", "home", "p1", "p2"), ev("goal", "home", "p1", "p1"), ev("own_goal", "home", "q2"), ev("goal", "away", null)];
  assert.deepEqual(scorersFrom(log).sort((a, b) => a.playerId.localeCompare(b.playerId)), [{ playerId: "p1", goals: 2, assists: 0 }, { playerId: "p2", goals: 0, assists: 1 }]);
});

test("minutes are written the way officials write them", () => {
  assert.equal(cleanMinute("34"), "34'");
  assert.equal(cleanMinute(" 45 + 2 "), "45+2'");
  assert.equal(cleanMinute("90+4'"), "90+4'");
  assert.equal(cleanMinute("0"), null);
  assert.equal(cleanMinute("abc"), null);
  assert.equal(cleanMinute("200"), null);
});
