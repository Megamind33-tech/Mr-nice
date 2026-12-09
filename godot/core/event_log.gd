class_name EventLog
extends RefCounted
## State is DERIVED by replaying an append-only event log (same model as the web client).
## Events have unique ids, so merging two devices' logs is a set-union + replay.

static func sort_events(events: Array) -> Array:
	var e := events.duplicate()
	e.sort_custom(func(a, b):
		if int(a["ts"]) != int(b["ts"]):
			return int(a["ts"]) < int(b["ts"])
		return str(a["id"]) < str(b["id"]))
	return e

static func merge(a: Array, b: Array) -> Array:
	var by_id := {}
	for e in a + b:
		if not by_id.has(e["id"]):
			by_id[e["id"]] = e
	return sort_events(by_id.values())

static func derive(events: Array) -> Dictionary:
	var s := {"identity": {}, "attempts": [], "awards": {}, "journeys": {}, "placements": {}, "creations": []}
	for e in sort_events(events):
		match e["type"]:
			"identity":
				s["identity"] = {"avatar": e.get("avatar", "bear"), "color": e.get("color", "#e8a33d")}
			"attempt":
				s["attempts"].append({"id": e["id"], "ts": int(e["ts"]), "skillId": e["skillId"], "context": e["context"], "expected": int(e["expected"]),
					"answer": int(e["answer"]), "correct": bool(e["correct"]), "hints": int(e.get("hints", 0)), "layout": e.get("layout", "row")})
			"journey":
				s["journeys"][e["journeyId"]] = {"skillId": e.get("skillId", ""), "step": e["step"], "ts": int(e["ts"])}
			"award":
				if not s["awards"].has(e["awardId"]):
					s["awards"][e["awardId"]] = {"ts": int(e["ts"]), "evidence": e.get("evidence", {})}
			"creation":
				# a child's own drawing/painting: kept forever, shown in a frame at home
				s["creations"].append({"id": e["id"], "ts": int(e["ts"]), "kind": e.get("kind", "drawing"), "title": e.get("title", ""),
					"strokes": e.get("strokes", []), "fills": e.get("fills", {})})
			"place":
				# null / "" = the child put it away ("" so Godot can tell "removed" from "never touched")
				s["placements"][e["slot"]] = e["itemId"] if e.get("itemId", null) != null else ""
	return s
