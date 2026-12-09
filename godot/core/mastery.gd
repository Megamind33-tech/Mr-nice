class_name Mastery
extends RefCounted
## Adaptive engine: pure functions over a child's attempt history.
## Attempt = {skillId, context: practise|apply|review, expected, answer, correct, hints, ts, layout}

static func independent(a: Dictionary) -> bool:
	return bool(a.get("correct", false)) and int(a.get("hints", 0)) == 0

static func trailing_wrongs(list: Array) -> int:
	var n := 0
	var i := list.size() - 1
	while i >= 0 and not bool(list[i]["correct"]):
		n += 1
		i -= 1
	return n

static func _last(list: Array, n: int) -> Array:
	return list.slice(maxi(0, list.size() - n))

## Attempts grouped by skill id in ONE pass: lets callers evaluate thousands of levels cheaply.
static func group_by_skill(attempts: Array) -> Dictionary:
	var g := {}
	for a in attempts:
		var id: String = a["skillId"]
		if not g.has(id):
			g[id] = []
		g[id].append(a)
	return g

static func skill_status(attempts: Array, skill_id: String) -> Dictionary:
	return skill_status_list(attempts.filter(func(a): return a["skillId"] == skill_id), skill_id)

## Same as skill_status, for a list that already holds only this skill's attempts.
static func skill_status_list(mine: Array, skill_id: String) -> Dictionary:
	var practice := mine.filter(func(a): return a["context"] == "practise")
	var recent := _last(practice, Curriculum.WINDOW)
	var recent_ind := recent.filter(func(a): return independent(a)).size()
	var apply_ok := mine.filter(func(a): return a["context"] == "apply" and independent(a)).size()
	var practice_ready: bool = recent.size() >= Curriculum.WINDOW and recent_ind >= Curriculum.NEED_CORRECT
	var apply_done: bool = apply_ok >= Curriculum.NEED_APPLY
	var mastered := practice_ready and apply_done
	var wrong := mine.filter(func(a): return not bool(a["correct"]))
	var off1 := wrong.filter(func(a): return absi(int(a["answer"]) - int(a["expected"])) == 1).size()
	var any_apply := mine.any(func(a): return a["context"] == "apply")
	var state := "new"
	if mastered:
		state = "mastered"
	elif mine.size() > 0:
		state = "developing"
	var hints := 0
	for a in mine:
		hints += int(a.get("hints", 0))
	return {
		"skillId": skill_id, "attempts": mine.size(),
		"correct": mine.filter(func(a): return bool(a["correct"])).size(),
		"hintsUsed": hints, "recentIndependent": recent_ind, "practiceReady": practice_ready,
		"applyDone": apply_done, "mastered": mastered, "started": mine.size() > 0, "state": state,
		"offByOne": off1, "other": wrong.size() - off1,
		"needsReinforcement": (not mastered) and (trailing_wrongs(practice) >= 2 or (practice_ready and (not apply_done) and any_apply)),
	}

static func is_mastered(attempts: Array, id: String) -> bool:
	return skill_status(attempts, id)["mastered"]

## First unmastered skill whose prerequisites are mastered; {} when everything is mastered.
static func current_skill(attempts: Array) -> Dictionary:
	for s in Curriculum.SKILLS:
		if is_mastered(attempts, s["id"]):
			continue
		var ok := true
		for p in s["prereq"]:
			if not is_mastered(attempts, p):
				ok = false
		if ok:
			return s
	return {}

## Smoothed ability 0..1: unaided right = 1, helped right = .5, wrong = 0.
static func ability_estimate(attempts: Array, skill_id: String) -> float:
	var v := 0.5
	for a in attempts:
		if a["skillId"] != skill_id or (a["context"] != "practise" and a["context"] != "review"):
			continue
		var x := 0.0
		if bool(a["correct"]):
			x = 1.0 if int(a.get("hints", 0)) == 0 else 0.5
		v = 0.7 * v + 0.3 * x
	return v

static func _default_rng() -> float:
	return randf()

static func choose_activity(skill: Dictionary, attempts: Array, rng: Callable = Callable()) -> Dictionary:
	if rng.is_null():
		rng = Callable(Mastery, "_default_rng")
	var sid: String = skill["id"]
	var practice := attempts.filter(func(a): return a["skillId"] == sid and (a["context"] == "practise" or a["context"] == "review"))
	var last3 := _last(practice, 3)
	var support := trailing_wrongs(practice) >= 2
	var stretch := (not support) and last3.size() == 3 and last3.all(func(a): return independent(a))
	var hi: int = skill["max"]
	var idx := Curriculum.index_of(sid)
	var prev: int = Curriculum.SKILLS[idx - 1]["max"] if idx > 0 else 0
	var lo := 1
	var top := hi
	if support:
		top = maxi(2, ceili(hi / 2.0))
	elif stretch:
		lo = maxi(1, maxi(prev + 1, hi - 2))
	var last_count = null
	if practice.size() > 0:
		last_count = int(practice[practice.size() - 1]["expected"])
	var pool: Array = []
	for n in range(lo, top + 1):
		if last_count == null or n != last_count:
			pool.append(n)
	if pool.is_empty():
		pool.append(lo)
	var count: int = pool[int(floor(rng.call() * pool.size()))]
	var options := make_options(count, hi, rng)
	var ability := ability_estimate(attempts, sid)
	var recent_off1 := _last(practice, 5).filter(func(a): return (not bool(a["correct"])) and absi(int(a["answer"]) - int(a["expected"])) == 1).size()
	var last2 := _last(practice, 2)
	var steady := last2.size() == 2 and last2.all(func(a): return independent(a))
	var layout := "scatter" if ((not support) and hi >= 5 and steady and ability >= 0.7 and recent_off1 == 0) else "row"
	return {"skillId": sid, "count": count, "options": options, "support": support, "stretch": stretch, "layout": layout, "ability": ability}

static func make_options(count: int, hi: int, rng: Callable) -> Array:
	var arr: Array = [count]
	for c in [count - 1, count + 1, count + 2, count - 2]:
		if arr.size() >= 3:
			break
		if c >= 1 and c <= maxi(hi, count + 1) and not arr.has(c):
			arr.append(c)
	var guard := 0
	while arr.size() < 3 and guard < 50:
		guard += 1
		var v := 1 + int(floor(rng.call() * maxi(hi, 3)))
		if not arr.has(v):
			arr.append(v)
	var i := arr.size() - 1
	while i > 0:
		var j := int(floor(rng.call() * (i + 1)))
		var tmp = arr[i]
		arr[i] = arr[j]
		arr[j] = tmp
		i -= 1
	return arr

## A shopping order sized to the skill; total never exceeds skill max.
static func make_order(skill: Dictionary, rng: Callable = Callable()) -> Array:
	if rng.is_null():
		rng = Callable(Mastery, "_default_rng")
	var fruits: Array = Curriculum.FRUITS.duplicate()
	var smax: int = skill["max"]
	var first: String = fruits.pop_at(int(floor(rng.call() * fruits.size())))
	var total := maxi(2, mini(smax, 2 + int(floor(rng.call() * (smax - 1)))))
	if smax <= 3:
		return [{"fruit": first, "n": total}]
	var a := 1 + int(floor(rng.call() * (total - 1)))
	var second: String = fruits.pop_at(int(floor(rng.call() * fruits.size())))
	return [{"fruit": first, "n": a}, {"fruit": second, "n": total - a}]

## What next after the MASTER check? Never a dead end.
static func master_outcome(attempts: Array, skill_id: String) -> Dictionary:
	var st := skill_status(attempts, skill_id)
	if st["mastered"]:
		var nxt := current_skill(attempts)
		return {"result": "next-skill" if not nxt.is_empty() else "complete", "next": nxt.get("id", null), "via": null, "status": st}
	if int(st["offByOne"]) >= 2:
		return {"result": "reinforce", "next": null, "via": "guided-counting", "status": st}
	return {"result": "reinforce", "next": null, "via": "practise-again", "status": st}
