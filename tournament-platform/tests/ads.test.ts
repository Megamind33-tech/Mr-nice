import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignFigures, campaignProblem, canMovePlacement, isHttpsUrl, proofProblem } from "../src/lib/ads.ts";

test("who moves a placement", () => {
  assert.ok(canMovePlacement("invited", "approved", "club"));
  assert.ok(!canMovePlacement("invited", "approved", "brand"));
  assert.ok(canMovePlacement("published", "verified", "brand"));
  assert.ok(!canMovePlacement("published", "verified", "club"));
  assert.ok(canMovePlacement("proof_rejected", "published", "club"));
  assert.ok(!canMovePlacement("verified", "withdrawn", "brand"));
});

test("campaign and proof checks", () => {
  const ok = { title: "Summer", message: "Cold drinks at every home match.", linkUrl: "https://example.com/x", startsOn: "2027-01-01", endsOn: "2027-02-01", channels: ["social_post"], clubs: ["a"] };
  assert.equal(campaignProblem(ok, "2026-12-13"), null);
  assert.match(campaignProblem({ ...ok, linkUrl: "http://x.com" }, "2026-12-13")!, /https/);
  assert.match(campaignProblem({ ...ok, channels: ["billboard"] }, "2026-12-13")!, /channel/);
  assert.match(campaignProblem({ ...ok, clubs: [] }, "2026-12-13")!, /shortlist/);
  assert.ok(isHttpsUrl("https://instagram.com/p/abc"));
  assert.ok(!isHttpsUrl("javascript:alert(1)"));
  assert.equal(proofProblem("https://x.com/post/1", ""), null);
  assert.equal(proofProblem("", "Shown on the big screen at half time, 12 Jan."), null);
  assert.match(proofProblem("", "done")!, /https/);
});

test("figures stay apart", () => {
  const f = campaignFigures([
    { status: "verified", reachEstimated: 100, clicks: 7 }, { status: "declined", reachEstimated: 500, clicks: 0 },
    { status: "approved", reachEstimated: 40, clicks: 1 }, { status: "invited", reachEstimated: null, clicks: 0 },
  ]);
  assert.deepEqual(f, { invited: 4, approved: 2, published: 1, verified: 1, estimatedReach: 140, measuredClicks: 8 });
});
