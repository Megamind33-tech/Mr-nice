import { test } from "node:test";
import assert from "node:assert/strict";
import { gateCheck, makeTicketCode, readCode, showCode } from "../src/lib/tickets.ts";

test("ticket codes are 12 readable characters and round-trip through what a steward types", () => {
  const c = makeTicketCode();
  assert.match(c, /^[A-HJ-NP-Z2-9]{12}$/);
  assert.equal(readCode(showCode(c)), c);
  assert.equal(readCode(` tkt-${c.slice(0, 4).toLowerCase()} ${c.slice(4)} `), c);
  assert.equal(readCode("hello"), null);
  assert.equal(readCode("TKT-1111-2222-3333"), null, "1 is never in a code");
});

test("gate: one entry per ticket, only at the club's own events", () => {
  const now = new Date("2026-06-01T15:00:00Z"), startsAt = new Date("2026-06-01T14:00:00Z");
  const t = { clubId: "c1", status: "valid", usedAt: null, startsAt };
  assert.deepEqual(gateCheck(t, "c1", now), { ok: true });
  assert.equal((gateCheck(t, "c2", now) as { reason: string }).reason, "other_club");
  assert.equal((gateCheck({ ...t, status: "used", usedAt: now }, "c1", now) as { reason: string }).reason, "used");
  assert.equal((gateCheck({ ...t, status: "void" }, "c1", now) as { reason: string }).reason, "void");
  assert.equal((gateCheck(undefined, "c1", now) as { reason: string }).reason, "unknown");
  assert.equal((gateCheck(t, "c1", new Date("2026-06-03T00:00:01Z")) as { reason: string }).reason, "ended");
  assert.deepEqual(gateCheck(t, "c1", new Date("2026-06-02T23:00:00Z")), { ok: true }, "good until the end of the next day");
});
