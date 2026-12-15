import { test } from "node:test";
import assert from "node:assert/strict";
import { fromQuery, readAttribution } from "../src/lib/consent.ts";
test("attribution keeps only safe short values", () => {
  assert.deepEqual(fromQuery(new URLSearchParams("utm_source=facebook&utm_campaign=still-looking&x=1")), { source: "facebook", medium: undefined, campaign: "still-looking", content: undefined });
  assert.equal(fromQuery(new URLSearchParams("a=b")), null);
  assert.equal(fromQuery(new URLSearchParams("utm_source=<script>alert(1)</script>"))?.source, undefined);
  assert.equal(fromQuery(new URLSearchParams("utm_source=" + "a".repeat(200)))?.source, undefined);
});
test("cookie round trip and garbage", () => {
  assert.deepEqual(readAttribution(encodeURIComponent(JSON.stringify({ source: "facebook", campaign: "c1" }))), { source: "facebook", medium: undefined, campaign: "c1", content: undefined });
  assert.deepEqual(readAttribution("not json"), {});
  assert.deepEqual(readAttribution(undefined), {});
});
