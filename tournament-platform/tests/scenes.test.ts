import { test } from "node:test";
import assert from "node:assert/strict";
import { coverOf, sceneFor, SCENES } from "../src/lib/scenes.ts";

test("uploads win over stock scenes; seeds are stable", () => {
  assert.equal(coverOf("abc.jpg", "x"), "/media/abc.jpg");
  assert.equal(coverOf(null, "club-1"), sceneFor("club-1"));
  assert.equal(sceneFor("club-1"), sceneFor("club-1"));
  assert.ok(SCENES.some((s) => s.src === sceneFor("anything")));
});
