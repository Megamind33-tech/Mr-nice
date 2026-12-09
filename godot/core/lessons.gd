class_name Lessons
extends RefCounted
## Lesson buildings (Number Bank, Shape Workshop, Clock Tower, Story Library, Science Garden, Art Studio, Time Museum,
## Healthy Clinic), backed by the generated curriculum in core/content.gd: thousands of levels, tracks per building.
## Same mastery rules as counting (core/mastery.gd works on any skill id): >=4 of the last 5 practice answers
## unaided-correct AND one unaided challenge. Helped answers never count; a slip never revokes anything.
## Levels are template-generated (see content-src/), not hand-written lessons.

const COLORS := {
	"red": "e03a3a", "blue": "3a6fe0", "yellow": "f2c230", "green": "3ea85a", "orange": "f08a2a",
	"purple": "8a4fc4", "pink": "f58ab8", "brown": "8a5a3a", "white": "fbfbf6", "black": "2a2630", "grey": "9a9aa2", "light blue": "8fd0f0",
}
## Order buildings are listed in (parent report etc.).
const ORDER := ["bank", "workshop", "clocktower", "library", "garden", "studio", "museum", "clinic"]
const UNIT := 10   # one badge per 10 mastered levels in a track

static func building(id: String) -> Dictionary:
	return Content.building(id)

static func skill(id: String) -> Dictionary:
	return Content.level_skill(id)

static func is_lesson_skill(id: String) -> bool:
	return Content.is_level(id)

## Title for ANY skill id (counting or lesson).
static func title_of(id: String) -> String:
	var s := skill(id)
	if s.is_empty():
		s = Curriculum.skill(id)
	return s.get("title", id)

## {trackId: levels mastered}, computed in one pass over the attempts.
static func mastered_counts(attempts: Array) -> Dictionary:
	var counts := {}
	var groups := Mastery.group_by_skill(attempts)
	for id in groups:
		if Content.is_level(id) and Mastery.skill_status_list(groups[id], id)["mastered"]:
			var t := Content.track_of(id)
			counts[t] = int(counts.get(t, 0)) + 1
	return counts

## Building unlock status (requirements are mastered counting skills).
static func building_status(attempts: Array, bid: String) -> Dictionary:
	var b := building(bid)
	var missing: Array = b.get("requires", []).filter(func(r): return not Mastery.is_mastered(attempts, r))
	var counts := mastered_counts(attempts)
	var total := 0
	var done := 0
	for t in Content.building_tracks(bid):
		total += int(t["levels"])
		done += int(counts.get(t["id"], 0))
	var hint := ""
	if not missing.is_empty():
		hint = "Master \"%s\" to open this." % "\" and \"".join(missing.map(func(m): return title_of(m)))
	return {"id": bid, "title": b.get("title", bid), "unlocked": missing.is_empty(), "hint": hint, "mastered": done, "total": total, "complete": total > 0 and done >= total}

## Per-track progress for the topics picker and parent report.
static func track_progress(attempts: Array, bid: String) -> Array:
	var groups := Mastery.group_by_skill(attempts)
	var out: Array = []
	for t in Content.building_tracks(bid):
		var m := 0
		var started := 0
		var support := 0
		for id in groups:
			if Content.track_of(id) != t["id"] or not Content.is_level(id):
				continue
			var st := Mastery.skill_status_list(groups[id], id)
			started += 1
			if st["mastered"]:
				m += 1
			elif st["needsReinforcement"]:
				support += 1
		out.append({"id": t["id"], "title": t["title"], "blurb": t["blurb"], "levels": int(t["levels"]), "mastered": m, "started": started, "support": support})
	return out

## The track a child continues in: the one they last played in this building, else the first with levels left.
static func default_track(attempts: Array, bid: String) -> String:
	var ids: Array = building(bid).get("tracks", [])
	for i in range(attempts.size() - 1, -1, -1):
		var id: String = attempts[i]["skillId"]
		if Content.is_level(id) and ids.has(Content.track_of(id)):
			return Content.track_of(id)
	return ids[0] if not ids.is_empty() else ""

## Next level in `track_id` (default: the child's current track): an in-progress one first, else the first unlocked, unmastered one.
static func current_skill(attempts: Array, bid: String, track_id: String = "") -> Dictionary:
	if track_id == "":
		track_id = default_track(attempts, bid)
	if track_id == "":
		return {}
	var groups := Mastery.group_by_skill(attempts)
	var mastered := {}
	var started := {}
	for id in groups:
		if Content.is_level(id):
			var st := Mastery.skill_status_list(groups[id], id)
			if st["mastered"]:
				mastered[id] = true
			elif st["started"]:
				started[id] = true
	var levels: Array = Content.track(track_id)["levels"]
	for l in levels:
		if started.has(l["id"]) and (l["pre"] == "" or mastered.has(l["pre"])):
			return skill(l["id"])
	for l in levels:
		if not mastered.has(l["id"]) and (l["pre"] == "" or mastered.has(l["pre"])):
			return skill(l["id"])
	return {}

## Mastered levels of this building that are due a memory warm-up, most overdue first.
static func due_reviews(attempts: Array, bid: String, now: int) -> Array:
	var ids: Array = building(bid).get("tracks", [])
	var groups := Mastery.group_by_skill(attempts)
	var out: Array = []
	for id in groups:
		if Content.is_level(id) and ids.has(Content.track_of(id)):
			var r := Review.state(groups[id], id, now)
			if not r.is_empty() and r["due"]:
				out.append(r)
	out.sort_custom(func(a, b): return a["dueAt"] < b["dueAt"])
	return out

# ------------------------------------------------------------------ questions
static func _rand_index(rng: Callable, n: int) -> int:
	return mini(n - 1, int(floor(rng.call() * n)))

static func _shuffle(arr: Array, rng: Callable) -> Array:
	var a := arr.duplicate()
	var i := a.size() - 1
	while i > 0:
		var j := _rand_index(rng, i + 1)
		var t = a[i]
		a[i] = a[j]
		a[j] = t
		i -= 1
	return a

## One adaptive question. Support (2 wrong in a row): easiest items and only 2 choices.
## Stretch (3 unaided in a row): harder items. Never the same item twice in a row (key is stored in attempt.layout).
static func make_question(sk: Dictionary, attempts: Array, rng: Callable = Callable(), ctx: String = "practise") -> Dictionary:
	if rng.is_null():
		rng = Callable(Mastery, "_default_rng")
	var sid: String = sk["id"]
	var practice := attempts.filter(func(a): return a["skillId"] == sid and (a["context"] == "practise" or a["context"] == "review"))
	var support := Mastery.trailing_wrongs(practice) >= 2
	var last3 := practice.slice(maxi(0, practice.size() - 3))
	var stretch := (not support) and last3.size() == 3 and last3.all(func(a): return Mastery.independent(a))
	var last_key := ""
	if practice.size() > 0:
		last_key = str(practice[practice.size() - 1].get("layout", ""))
	var tiers: Array = [1] if support else ([2] if (stretch or ctx == "apply") else [1, 2])
	var pool: Array = sk["items"].filter(func(it): return tiers.has(it["tier"]) and it["key"] != last_key)
	if pool.is_empty():
		pool = sk["items"].filter(func(it): return it["key"] != last_key)
	var it: Dictionary = pool[_rand_index(rng, pool.size())]
	var n_wrong := 1 if support else 2
	var wrong: Array = it["wrong"].duplicate()
	var chosen: Array = [wrong.pop_front()]   # the most tempting wrong answer is always present
	wrong = _shuffle(wrong, rng)
	while chosen.size() < n_wrong and not wrong.is_empty():
		chosen.append(wrong.pop_front())
	var opts: Array = _shuffle([it["answer"]] + chosen, rng)
	var idx := 0
	for i in opts.size():
		if opts[i]["k"] == it["answer"]["k"] and opts[i]["id"] == it["answer"]["id"]:
			idx = i
	return {"skillId": sid, "key": it["key"], "prompt": it["prompt"], "show": it["show"], "options": opts, "answer": idx,
		"support": support, "stretch": stretch}

static func option_name(o: Dictionary) -> String:
	match o["k"]:
		"emoji":
			return str(o.get("name", "")).rstrip("0123456789")
		"shape":
			var p := str(o["id"]).split(":")
			return ("%s %s" % [p[1], p[0]]) if p.size() > 1 else p[0]
		"clock":
			return "%s o'clock" % str(o["id"]).get_slice(":", 0)
	return str(o["id"]).replace("-", " ")

# ------------------------------------------------------------------ apply (challenge)
## The challenge is one harder question that must be answered unaided.
static func make_apply(sk: Dictionary, rng: Callable = Callable(), attempts: Array = []) -> Dictionary:
	return {"mode": "challenge", "prompt": "Challenge time!", "q": make_question(sk, attempts, rng, "apply")}

static func region_name(r: String) -> String:
	return {"crown": "leaves", "trunk": "tree trunk"}.get(r, r)

# ------------------------------------------------------------------ rewards
## One badge per UNIT mastered levels of each track, earned only by demonstrated mastery.
static func award_defs() -> Array:
	var out: Array = []
	for t in Content.manifest()["tracks"]:
		for n in range(1, int(t["levels"]) / UNIT + 1):
			out.append({"id": "unit-%s-%d" % [t["id"], n], "kind": "badge", "room": "wonder", "title": "%s %d" % [t["badge"], n], "trackId": t["id"], "n": n,
				"building": t["building"], "rule": "unit",
				"meaning": "Earned by mastering %d levels of \"%s\" - each one with 4 of the last 5 answers right without help." % [n * UNIT, t["title"]]})
	return out
