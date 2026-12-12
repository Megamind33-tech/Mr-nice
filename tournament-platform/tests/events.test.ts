import { test } from "node:test";
import assert from "node:assert/strict";
import { dropDuplicateLive, groupByDay, type EventRow } from "../src/lib/event-rules.ts";

const ev = (id: string, when: string | null, kind: EventRow["kind"] = "fixture", title = id): EventRow => ({ kind, id, title, detail: null, place: null, when, sport: "football", href: "/", clubSlugs: [] });

test("events are grouped by day in date order, undated last", () => {
  const g = groupByDay([ev("c", null), ev("b", "2026-12-14T15:00:00"), ev("a", "2026-12-13"), ev("d", "2026-12-14T09:00:00")]);
  assert.deepEqual(g.map((x) => x.day), ["2026-12-13", "2026-12-14", null]);
  assert.deepEqual(g[1].rows.map((r) => r.id), ["d", "b"]);
});

test("a live stream linked to a listed fixture is shown once", () => {
  const rows = [ev("f1", "2026-12-14"), ev("l1", "2026-12-14", "live"), ev("l2", "2026-12-14", "live")];
  assert.deepEqual(dropDuplicateLive(rows, new Map([["f1", "l1"]])).map((r) => r.id), ["f1", "l2"]);
});
