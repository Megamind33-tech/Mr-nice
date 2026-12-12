import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanDisplayName, cleanMessage, parseRoom, roomSlug, slugToKey } from "../src/lib/lounge-rules.ts";

const id = "123e4567-e89b-42d3-a456-426614174000";
test("rooms parse and round-trip through URLs", () => {
  assert.deepEqual(parseRoom("gsn"), { kind: "gsn" });
  assert.deepEqual(parseRoom(`club:${id}`), { kind: "club", id });
  assert.equal(parseRoom(`team:${id}`), null);
  assert.equal(parseRoom("club:nope"), null);
  assert.equal(parseRoom(`club:${id}:x`), null);
  assert.equal(slugToKey(roomSlug(`live:${id}`)), `live:${id}`);
});
test("display names and messages are checked", () => {
  assert.equal(cleanDisplayName("  Chipolopolo   Fan ").name, "Chipolopolo Fan");
  assert.ok(cleanDisplayName("a").error);
  assert.ok(cleanDisplayName("me@mail.com").error);
  assert.ok(cleanDisplayName("<script>").error);
  assert.ok(cleanMessage("   ").error);
  assert.ok(cleanMessage("x".repeat(281)).error);
  assert.equal(cleanMessage(" goal! ").body, "goal!");
});
