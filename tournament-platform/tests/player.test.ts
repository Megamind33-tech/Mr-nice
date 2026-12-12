import { test } from "node:test";
import assert from "node:assert/strict";
import { channelSchema, parsePlayerSocial, socialOk, watchThrough } from "../src/lib/player-rules.ts";

test("social links must be https on their own site", () => {
  assert.equal(socialOk("instagram", "https://www.instagram.com/ada9"), true);
  assert.equal(socialOk("instagram", "https://instagram.com.evil.test/ada9"), false);
  assert.equal(socialOk("instagram", "http://instagram.com/ada9"), false);
  assert.equal(socialOk("x", "https://twitter.com/ada9"), true);
  assert.equal(socialOk("youtube", "https://youtu.be/abc"), true);
  assert.equal(socialOk("tiktok", "https://www.tiktok.com/@ada9"), true);
  assert.equal(socialOk("facebook", "javascript:alert(1)"), false);
  assert.equal(socialOk("facebook", ""), true);
});

test("channel form", () => {
  const ok = { headline: "Left-footed winger", bio: "", photoKey: "", pinnedClipId: "", instagram: "", tiktok: "", x: "", youtube: "", facebook: "" };
  assert.equal(channelSchema.safeParse(ok).success, true);
  assert.match(channelSchema.safeParse({ ...ok, headline: "x".repeat(81) }).error!.issues[0].message, /80 characters/);
  assert.match(channelSchema.safeParse({ ...ok, tiktok: "https://example.com/me" }).error!.issues[0].message, /TikTok/);
  assert.equal(channelSchema.safeParse({ ...ok, pinnedClipId: "not-a-clip" }).success, false);
});

test("stored social links are re-checked when read", () => {
  assert.deepEqual(parsePlayerSocial('{"instagram":"https://instagram.com/a","x":"https://evil.test","bogus":"https://x.com/a"}'), { instagram: "https://instagram.com/a" });
  assert.deepEqual(parsePlayerSocial("not json"), {});
  assert.deepEqual(parsePlayerSocial(null), {});
});

test("watch-through percent", () => {
  assert.equal(watchThrough(0, 0), null);
  assert.equal(watchThrough(200, 50), 25);
  assert.equal(watchThrough(3, 5), 100);
});
