import test from "node:test";
import assert from "node:assert/strict";
import { blocksToText, bodyToBlocks, normalizeBlocks, readMinutes, storyBlocks } from "../src/lib/site/story.ts";

test("hostile blocks are cut down: unknown types, bad photo keys and bad video links", () => {
  const b = normalizeBlocks([
    { t: "script", text: "x" }, { t: "image", key: "../../etc/passwd" }, { t: "image", key: "abc123.jpg", caption: "Goal" },
    { t: "video", url: "javascript:alert(1)" }, { t: "video", url: "https://youtu.be/dQw4w9WgXcQ" }, { t: "p", text: "<b>Hi</b>" }, null, 7,
  ]);
  assert.deepEqual(b.map((x) => x.t), ["image", "video", "video", "p"]);
  assert.equal((b[1] as { url: string }).url, "");
  assert.match((b[2] as { url: string }).url, /youtu/);
});
test("stories are capped and ids stay unique", () => {
  const b = normalizeBlocks(Array.from({ length: 200 }, () => ({ id: "same", t: "p", text: "x".repeat(9000) })));
  assert.equal(b.length, 80);
  assert.equal(new Set(b.map((x) => x.id)).size, 80);
  assert.ok((b[0] as { text: string }).text.length <= 6000);
});
test("plain text copy and older posts", () => {
  const b = normalizeBlocks([{ t: "h2", text: "Win" }, { t: "p", text: "We won." }, { t: "quote", text: "Great", by: "Coach" }, { t: "list", items: ["A", "B"] }]);
  assert.equal(blocksToText(b), "Win\n\nWe won.\n\n“Great” Coach\n\n- A\n- B");
  assert.deepEqual(bodyToBlocks("One.\n\nTwo.").map((x) => x.t), ["p", "p"]);
  assert.equal(storyBlocks({ blocks: null, body: "Old post.\n\nSecond." }).length, 2);
  assert.equal(readMinutes("word ".repeat(500)), 2);
});
