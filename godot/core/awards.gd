class_name Awards
extends RefCounted
## Achievements derived from demonstrated evidence only. Deterministic ids => sync can't duplicate.

const REWARDS := {
	"count-1-3": {"item": ["Wooden Apple", "wooden-apple"], "furn": ["Reading Stool", "stool", "seat"], "memory": "I counted to 3 at Mrs Marigold's market!"},
	"count-1-5": {"item": ["Copper Pear", "copper-pear"], "furn": ["Cosy Rug", "rug", "floor"], "memory": "I counted to 5 and filled a whole basket!"},
	"count-1-10": {"item": ["Golden Apple", "golden-apple"], "furn": ["Star Lamp", "lamp", "light"], "memory": "I counted all the way to 10!"},
}
static var _defs: Array = []

static func defs() -> Array:
	if not _defs.is_empty():
		return _defs
	for s in Curriculum.SKILLS:
		var id: String = s["id"]
		var r: Dictionary = REWARDS[id]
		_defs.append({"id": "cert-" + id, "kind": "certificate", "room": "gallery", "title": "Certificate: " + s["title"], "skillId": id, "rule": "mastered",
			"meaning": "Shown by counting correctly, without help, in the last 5 practice questions (4 or more) and in a real shopping order."})
		_defs.append({"id": "book-" + id, "kind": "book", "room": "library", "title": "My " + s["title"] + " Book", "skillId": id, "rule": "mastered",
			"meaning": "A book of what I learned: " + s["objective"]})
		_defs.append({"id": "item-" + r["item"][1], "kind": "collectible", "room": "collection", "title": r["item"][0], "skillId": id, "art": r["item"][1], "rule": "mastered",
			"meaning": "Earned for mastering " + s["title"] + "."})
		_defs.append({"id": "furn-" + r["furn"][1], "kind": "furniture", "room": "personal", "title": r["furn"][0], "skillId": id, "art": r["furn"][1], "slot": r["furn"][2], "rule": "mastered",
			"meaning": "Earned for mastering " + s["title"] + "."})
		_defs.append({"id": "mem-" + id, "kind": "memory", "room": "memory", "title": r["memory"], "skillId": id, "rule": "mastered",
			"meaning": "A memory of the day I mastered " + s["title"] + "."})
	_defs.append({"id": "trophy-market-helper", "kind": "trophy", "room": "gallery", "title": "Market Helper Trophy", "rule": "apply_unaided",
		"meaning": "Filled a real shopping order correctly, with no help."})
	_defs.append({"id": "trophy-brave-tryer", "kind": "trophy", "room": "gallery", "title": "Brave Tryer Trophy", "rule": "brave",
		"meaning": "Kept going after a tricky question and then got one right."})
	_defs.append({"id": "trophy-good-memory", "kind": "trophy", "room": "gallery", "title": "Good Memory Trophy", "rule": "good_memory",
		"meaning": "Came back after a few days and still remembered how to count."})
	_defs.append_array(Lessons.award_defs())
	_defs.append({"id": "garden-apple-tree", "kind": "garden", "room": "garden", "title": "Apple Tree Sapling", "art": "apple-tree", "slot": "garden", "rule": "tree",
		"meaning": "Planted for counting all the way to 10."})
	return _defs

static func def_by_id(id: String) -> Dictionary:
	for d in defs():
		if d["id"] == id:
			return d
	return {}

static func _earned(d: Dictionary, attempts: Array, counts: Dictionary = {}) -> bool:
	match d["rule"]:
		"mastered":
			return Mastery.is_mastered(attempts, d["skillId"])
		"apply_unaided":
			return attempts.any(func(a): return a["context"] == "apply" and bool(a["correct"]) and not (int(a.get("hints", 0)) > 0) and Curriculum.index_of(a["skillId"]) >= 0)
		"brave":
			var p := attempts.filter(func(a): return a["context"] == "practise")
			for i in range(1, p.size()):
				if (not bool(p[i - 1]["correct"])) and bool(p[i]["correct"]):
					return true
			return false
		"good_memory":
			for s in Curriculum.SKILLS:
				var r := Review.state(attempts, s["id"], 0)
				if not r.is_empty() and int(r["level"]) >= 1:
					return true
			return false
		"tree":
			return Mastery.is_mastered(attempts, "count-1-10")
		"unit":
			return int(counts.get(d["trackId"], 0)) >= int(d["n"]) * Lessons.UNIT
	return false

## Awards newly earned. `held` is a Dictionary keyed by award id.
static func new_awards(attempts: Array, held: Dictionary) -> Array:
	var out: Array = []
	var counts := Lessons.mastered_counts(attempts)
	for d in defs():
		if held.has(d["id"]) or not _earned(d, attempts, counts):
			continue
		var ev: Dictionary
		if d["rule"] == "unit":
			ev = {"trackId": d["trackId"], "mastered": int(counts.get(d["trackId"], 0))}
		elif d.has("skillId"):
			var st := Mastery.skill_status(attempts, d["skillId"])
			ev = {"skillId": d["skillId"], "attempts": st["attempts"], "correct": st["correct"], "recentIndependent": st["recentIndependent"], "hintsUsed": st["hintsUsed"]}
		else:
			ev = {"attempts": attempts.size()}
		out.append({"awardId": d["id"], "evidence": ev})
	return out
