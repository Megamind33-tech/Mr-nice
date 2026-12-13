import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanIdNumber, idHash, idKey, idLast4, idProblem, maskEmail } from "../src/lib/player-id.ts";

const key = "k".repeat(32);

test("the same document gives the same hash however it is typed", () => {
  assert.equal(cleanIdNumber("123456/78/1"), "123456781");
  assert.equal(idHash("zm", "123456/78/1", key), idHash("ZM", "123456 78 1", key));
  assert.notEqual(idHash("ZM", "123456781", key), idHash("ZA", "123456781", key));
  assert.notEqual(idHash("ZM", "123456781", key), idHash("ZM", "123456781", "x".repeat(32)));
  assert.equal(idHash("ZM", "123456781", key).length, 64);
  assert.ok(!idHash("ZM", "123456781", key).includes("123456781"));
  assert.equal(idLast4("123456/78/1"), "6781");
});

test("validation and key", () => {
  assert.equal(idProblem({ type: "national_id", country: "ZM", number: "123456/78/1" }), null);
  assert.match(idProblem({ type: "licence", country: "ZM", number: "123456" })!, /kind/);
  assert.match(idProblem({ type: "passport", country: "Zambia", number: "123456" })!, /2 letters/);
  assert.match(idProblem({ type: "passport", country: "ZM", number: "12-3" })!, /number/);
  assert.throws(() => idKey({}), /PLAYER_ID_KEY/);
  assert.equal(idKey({ PLAYER_ID_KEY: key }), key);
  assert.equal(idKey({ PAYMENTS_ENCRYPTION_KEY: key }), key);
  assert.equal(maskEmail("john@example.com"), "j•••@example.com");
});
