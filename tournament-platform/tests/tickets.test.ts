import { test } from "node:test";
import assert from "node:assert/strict";
import { gateCheck, makeTicketCode, orderProblem, orderTotal, readCode, seatsLeft, showCode, ticketScope } from "../src/lib/tickets.ts";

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
  const t = { scope: "c1", status: "valid", usedAt: null, startsAt };
  assert.deepEqual(gateCheck(t, "c1", now), { ok: true });
  assert.equal((gateCheck(t, "c2", now) as { reason: string }).reason, "other_club");
  assert.equal((gateCheck({ ...t, status: "used", usedAt: now }, "c1", now) as { reason: string }).reason, "used");
  assert.equal((gateCheck({ ...t, status: "void" }, "c1", now) as { reason: string }).reason, "void");
  assert.equal((gateCheck(undefined, "c1", now) as { reason: string }).reason, "unknown");
  assert.equal((gateCheck(t, "c1", new Date("2026-06-03T00:00:01Z")) as { reason: string }).reason, "ended");
  assert.deepEqual(gateCheck(t, "c1", new Date("2026-06-02T23:00:00Z")), { ok: true }, "good until the end of the next day");
});

test("association event tickets: scope, seats and orders", () => {
  assert.equal(ticketScope({ clubId: "c1", organizationId: null }), "c1");
  assert.equal(ticketScope({ clubId: null, organizationId: "o1" }), "org:o1");
  const t = { scope: "org:o1", status: "valid", usedAt: null, startsAt: null };
  assert.equal((gateCheck(t, "c1") as { reason: string }).reason, "other_club", "a club gate cannot let in an association ticket");
  assert.deepEqual(gateCheck(t, "org:o1"), { ok: true });
  assert.equal(seatsLeft(100, 90, 8), 2);
  assert.equal(seatsLeft(10, 9, 5), 0);
  const soon = new Date(Date.now() + 864e5);
  assert.equal(orderProblem(2, 2, true, soon), null);
  assert.match(orderProblem(3, 2, true, soon)!, /Only 2 tickets left/);
  assert.equal(orderProblem(1, 0, true, soon), "Sold out.");
  assert.match(orderProblem(11, 50, true, soon)!, /between 1 and 10/);
  assert.match(orderProblem(1, 50, false, soon)!, /not on sale/);
  assert.match(orderProblem(1, 50, true, new Date(Date.now() - 864e5))!, /already happened/);
  assert.equal(orderTotal(5000, 3), 15000);
});
