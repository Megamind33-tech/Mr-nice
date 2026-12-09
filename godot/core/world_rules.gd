class_name WorldRules
extends RefCounted
## Towns and buildings unlock from demonstrated mastery only. `built:false` is shown honestly in-world.

const TOWNS := [
	{"id": "maths", "title": "Maths Town", "requires": [], "buildings": [
		{"id": "fruit-market", "title": "Fruit Market", "built": true, "requires": []},
		{"id": "bank", "title": "Bank & Money Exchange", "built": false, "requires": ["count-1-5"]},
		{"id": "clock-tower", "title": "Clock Tower", "built": false, "requires": ["count-1-10"]},
		{"id": "workshop", "title": "Measurement Workshop", "built": false, "requires": ["count-1-5"]}]},
	{"id": "english", "title": "English Town", "requires": ["count-1-5"], "buildings": [
		{"id": "library", "title": "The Library", "built": false, "requires": []},
		{"id": "post-office", "title": "Post Office", "built": false, "requires": []}]},
	{"id": "science", "title": "Science Town", "requires": ["count-1-10"], "buildings": [
		{"id": "garden", "title": "The Discovery Garden", "built": false, "requires": []}]},
	{"id": "history", "title": "History Town", "requires": ["count-1-10"], "buildings": [
		{"id": "museum", "title": "The Museum", "built": false, "requires": []}]},
	{"id": "creative", "title": "Creative Town", "requires": ["count-1-10"], "buildings": [
		{"id": "studio", "title": "Art Studio", "built": false, "requires": []}]},
]

static func _missing(attempts: Array, reqs: Array) -> Array:
	return reqs.filter(func(r): return not Mastery.is_mastered(attempts, r))

static func hint(reqs: Array) -> String:
	var names: Array = []
	for r in reqs:
		if not names.has(Curriculum.skill(r)["title"]):
			names.append(Curriculum.skill(r)["title"])
	return "Master \"%s\" to open this." % "\" and \"".join(names)

static func status(attempts: Array) -> Array:
	var out: Array = []
	for t in TOWNS:
		var tm := _missing(attempts, t["requires"])
		var buildings: Array = []
		for b in t["buildings"]:
			var bm := tm + _missing(attempts, b["requires"])
			var unlocked := bm.is_empty()
			var h := ""
			if not unlocked:
				h = hint(bm)
			elif not b["built"]:
				h = "Still being built - come back soon!"
			buildings.append({"id": b["id"], "title": b["title"], "unlocked": unlocked, "playable": unlocked and b["built"], "hint": h})
		out.append({"id": t["id"], "title": t["title"], "unlocked": tm.is_empty(), "hint": hint(tm) if not tm.is_empty() else "", "buildings": buildings})
	return out

static func town(status_list: Array, id: String) -> Dictionary:
	for t in status_list:
		if t["id"] == id:
			return t
	return {}
