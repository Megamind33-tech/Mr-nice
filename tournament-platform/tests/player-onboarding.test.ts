import { test } from "node:test";
import assert from "node:assert/strict";
import { needsGuardian, newPublicCode, onboardingSchema, profileCompletion } from "../src/lib/player-onboarding.ts";

const ok = { name: "Chanda Mwila", dateOfBirth: "2001-04-02", gender: "men", nationality: "Zambian", locationCity: "Lusaka", locationCountry: "Zambia", position: "Forward", altPositions: ["Midfielder"], preferredFoot: "left", heightCm: "181", playingStatus: "unattached", playingLevel: "amateur", previousTeams: [{ name: "Lusaka Lions", from: 2018, to: 2021 }], contactInApp: true, contactEmail: false };

test("a player with no team can register: unattached needs no club", () => {
  const r = onboardingSchema.safeParse(ok);
  assert.equal(r.success, true);
});
test("an unattached player cannot also name a current team", () => {
  const r = onboardingSchema.safeParse({ ...ok, currentTeamName: "Lions" });
  assert.equal(r.success, false);
});
test("the form refuses bad input with a plain message", () => {
  for (const [patch, text] of [[{ name: "A" }, /full name/], [{ dateOfBirth: "tomorrow" }, /date of birth/], [{ position: "Winger" }, /position/], [{ heightCm: "20" }, /./], [{ preferredFoot: "" }, /foot/], [{ playingLevel: "" }, /level/]] as const) {
    const r = onboardingSchema.safeParse({ ...ok, ...patch });
    assert.equal(r.success, false, JSON.stringify(patch));
    if (!r.success) assert.match(r.error.issues[0].message + " " + r.error.issues[0].path.join("."), text);
  }
});
test("under 18 needs a guardian; 18 and over does not", () => {
  const today = new Date("2026-06-01");
  assert.equal(needsGuardian("2010-06-02", today), true);
  assert.equal(needsGuardian("2008-06-01", today), false, "turns 18 today");
  assert.equal(needsGuardian("2008-06-02", today), true);
});
test("player IDs are short, readable and different each time", () => {
  const a = newPublicCode(), b = newPublicCode();
  assert.match(a, /^GSN-[2-9A-HJKMNP-Z]{6}$/);
  assert.notEqual(a, b);
});
test("profile completion counts only what is filled in and says what is missing", () => {
  const base = { name: "x", photoKey: null, position: "Forward", dateOfBirth: "2001-01-01", gender: null, nationality: null, locationCity: null, heightCm: null, preferredFoot: null, playingLevel: null, playingStatus: null, previousTeams: null, achievements: null, aspirations: null, bio: null, availabilityShown: false, hasVideo: false };
  const empty = profileCompletion(base);
  assert.ok(empty.percent < 25 && empty.missing.length >= 8);
  const full = profileCompletion({ ...base, photoKey: "p", gender: "men", nationality: "Z", locationCity: "L", heightCm: 180, preferredFoot: "left", playingLevel: "amateur", playingStatus: "unattached", previousTeams: [{ name: "a" }], achievements: "x", bio: "b", availabilityShown: true, hasVideo: true });
  assert.equal(full.percent, 100); assert.equal(full.missing.length, 0);
});
