import { test } from "node:test";
import assert from "node:assert/strict";
import { gsnPath, nextStage, nominationProblem, nomineeKey, scoreFinalists } from "../src/lib/awards.ts";

test("stages run in order", () => {
  assert.equal(nextStage("draft"), "nominations");
  assert.equal(nextStage("voting"), "counting");
  assert.equal(nextStage("results"), null);
});
test("nominees group by GSN link or by name", () => {
  assert.equal(gsnPath("https://gsn.example/players/abc-123?x=1"), "/players/abc-123");
  assert.equal(gsnPath("/clubs/pay-fc"), "/clubs/pay-fc");
  assert.equal(gsnPath("https://evil.example/elsewhere"), null);
  assert.equal(nomineeKey("Ann  Bánda", null), nomineeKey("ann banda", ""));
  assert.equal(nomineeKey("Ann", "/players/x1"), "/players/x1");
});
test("a nomination needs a name and a real reason", () => {
  assert.match(nominationProblem("A", "x".repeat(30))!, /name/);
  assert.match(nominationProblem("Ann Banda", "great")!, /20 characters/);
  assert.equal(nominationProblem("Ann Banda", "Scored in every round of the cup and captained the side."), null);
});
test("winner blends fans and jury; ties are joint", () => {
  const f = [{ id: "a", juryPoints: 10 }, { id: "b", juryPoints: 30 }];
  // fans 75/25, jury 25/75, 50% weight: a tie
  const tie = scoreFinalists(f, { a: 3, b: 1 }, 5000);
  assert.deepEqual(tie.rows.map((r) => r.winner), [true, true]);
  // fans only decide when jury weight is 0
  assert.equal(scoreFinalists(f, { a: 3, b: 1 }, 0).rows[0].id, "a");
  // jury decides with no votes
  assert.equal(scoreFinalists(f, {}, 5000).rows[0].id, "b");
  // fans decide when there are no jury points
  const nj = scoreFinalists([{ id: "a", juryPoints: 0 }, { id: "b", juryPoints: 0 }], { a: 1, b: 2 }, 5000);
  assert.equal(nj.rows[0].id, "b"); assert.equal(nj.rows[0].winner, true); assert.equal(nj.rows[1].winner, false);
  assert.equal(scoreFinalists(f, { a: 3, b: 1 }, 5000).totalVotes, 4);
});
