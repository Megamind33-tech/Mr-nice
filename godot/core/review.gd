class_name Review
extends RefCounted
## Spaced review. A slip never revokes mastery, awards or unlocks.

const DAY_MS := 86_400_000
const INTERVAL_DAYS := [1, 3, 7, 14, 30]
const QUESTIONS := 3
const NEED_CORRECT := 2
const SESSION_GAP_MS := 30 * 60_000

static func mastered_at(attempts: Array, skill_id: String) -> int:
	var mine := attempts.filter(func(a): return a["skillId"] == skill_id and a["context"] != "review")
	for i in range(1, mine.size() + 1):
		if Mastery.skill_status(mine.slice(0, i), skill_id)["mastered"]:
			return int(mine[i - 1]["ts"])
	return -1

static func sessions(attempts: Array, skill_id: String) -> Array:
	var out: Array = []
	for a in attempts:
		if a["skillId"] != skill_id or a["context"] != "review":
			continue
		var ok := 1 if Mastery.independent(a) else 0
		if out.size() > 0 and int(a["ts"]) - int(out[-1]["ts"]) <= SESSION_GAP_MS:
			out[-1]["items"] += 1
			out[-1]["ok"] += ok
			out[-1]["ts"] = int(a["ts"])
		else:
			out.append({"ts": int(a["ts"]), "items": 1, "ok": ok})
	var done: Array = []
	for s in out:
		if s["items"] >= QUESTIONS:
			s["passed"] = s["ok"] >= NEED_CORRECT
			done.append(s)
	return done

## {} if the skill is not mastered yet.
static func state(attempts: Array, skill_id: String, now: int = 0) -> Dictionary:
	var m := mastered_at(attempts, skill_id)
	if m < 0:
		return {}
	var level := 0
	var slipped := false
	var due := m + INTERVAL_DAYS[0] * DAY_MS
	for s in sessions(attempts, skill_id):
		if int(s["ts"]) < due:
			continue
		if s["passed"]:
			level += 1
			slipped = false
		else:
			level = 0
			slipped = true
		due = int(s["ts"]) + INTERVAL_DAYS[mini(level, INTERVAL_DAYS.size() - 1)] * DAY_MS
	return {"skillId": skill_id, "masteredAt": m, "level": level, "slipped": slipped, "dueAt": due, "due": now >= due, "fluent": level >= 2}

## Counting skills by default (the Fruit Market warm-up); pass a list of skill ids for another building.
static func due_list(attempts: Array, now: int, ids: Array = []) -> Array:
	var out: Array = []
	if ids.is_empty():
		ids = Curriculum.SKILLS.map(func(x): return x["id"])
	for id in ids:
		var r := state(attempts, id, now)
		if not r.is_empty() and r["due"]:
			out.append(r)
	out.sort_custom(func(a, b): return a["dueAt"] < b["dueAt"])
	return out
