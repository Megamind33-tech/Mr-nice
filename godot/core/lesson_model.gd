class_name LessonModel
extends RefCounted
## Journey state machine for Art Studio / Museum / Health Clinic:
## DISCOVER -> LEARN -> PRACTISE -> APPLY -> MASTER. No UI in here; views only render this model.

var store: Store
var cid: String
var building: String
var step := ""          # discover learn practise apply master review review_done done
var rs := ""            # skill under spaced review
var q_no := 0           # review question number
var right := 0          # review questions answered unaided
var skip_review := false
var skill_id := ""
var track := ""          # topic (track) being played; "" = continue where the child left off
var q := {}             # current question (Lessons.make_question)
var hints := 0
var asked := 0
var guided := false
var mission := {}       # current apply mission (Lessons.make_apply)
var mission_hints := 0
var new_awards: Array = []
var _now: Callable
var _rng: Callable

func _init(s: Store, child_id: String, building_id: String, rng: Callable = Callable(), now_fn: Callable = Callable()) -> void:
	_now = now_fn
	store = s
	cid = child_id
	building = building_id
	_rng = rng if not rng.is_null() else Callable(Mastery, "_default_rng")

func attempts() -> Array:
	return store.state(cid)["attempts"]

func skill() -> Dictionary:
	return Lessons.skill(skill_id)

func now_ms() -> int:
	return _now.call() if not _now.is_null() else int(Time.get_unix_time_from_system() * 1000.0)

## Choose a topic (track) to play in this building; call open() afterwards.
func set_track(t: String) -> void:
	track = t

func current_track() -> String:
	return track if track != "" else Lessons.default_track(attempts(), building)

func open() -> void:
	var st := store.state(cid)
	new_awards = []
	asked = 0
	var sk := Lessons.current_skill(st["attempts"], building, track)
	# spaced review first: a short, friendly warm-up on something mastered a while ago
	var due := Lessons.due_reviews(st["attempts"], building, now_ms())
	if not due.is_empty() and not skip_review:
		step = "review"
		rs = due[0]["skillId"]
		skill_id = sk["id"] if not sk.is_empty() else rs
		q_no = 0
		right = 0
		_new_question(rs)
		return
	skip_review = false
	if sk.is_empty():
		step = "done"
		return
	skill_id = sk["id"]
	var saved = st["journeys"].get(building)
	if saved == null:
		step = "discover"
	elif saved["skillId"] == skill_id and saved["step"] != "master":
		step = saved["step"]
	else:
		step = "learn"
	_enter_step()

func go_step(s: String) -> void:
	store.record(cid, {"type": "journey", "journeyId": building, "step": s, "skillId": skill_id})
	step = s
	if s == "practise":
		asked = 0
	_enter_step()

func _enter_step() -> void:
	hints = 0
	guided = false
	if step == "practise":
		_new_question()
	elif step == "apply":
		mission = Lessons.make_apply(skill(), _rng, attempts())
		mission_hints = 0

func _new_question(sid: String = "") -> void:
	q = Lessons.make_question(Lessons.skill(sid if sid != "" else skill_id), attempts(), _rng)
	hints = 0
	guided = false

## A hint (gentle help) was used; the answer then no longer counts as unaided.
func guide() -> void:
	guided = true
	hints = 1

## Child picked option `idx`. Returns {correct, next: question|apply|guide, answer}.
func answer(idx: int) -> Dictionary:
	var correct: bool = idx == int(q["answer"])
	var shown: int = q["answer"]
	asked += 1
	if step == "review":
		return _answer_review(idx, correct, shown)
	new_awards.append_array(store.record_attempt(cid, {"skillId": skill_id, "context": "practise", "expected": q["answer"], "answer": idx,
		"correct": correct, "hints": hints, "layout": q["key"]}))
	if not correct:
		guide()
		return {"correct": false, "next": "guide", "answer": shown}
	if Mastery.skill_status(attempts(), skill_id)["practiceReady"]:
		go_step("apply")
		return {"correct": true, "next": "apply", "answer": shown}
	_new_question()
	return {"correct": true, "next": "question", "answer": shown}

func _answer_review(idx: int, correct: bool, shown: int) -> Dictionary:
	new_awards.append_array(store.record_attempt(cid, {"skillId": rs, "context": "review", "expected": q["answer"], "answer": idx,
		"correct": correct, "hints": hints, "layout": q["key"]}))
	if not correct:
		guide()
		return {"correct": false, "next": "guide", "answer": shown}
	if hints == 0:
		right += 1
	q_no += 1
	if q_no >= Review.QUESTIONS:
		step = "review_done"
		return {"correct": true, "next": "review_done", "answer": shown}
	_new_question(rs)
	return {"correct": true, "next": "question", "answer": shown}

func review_passed() -> bool:
	return right >= Review.NEED_CORRECT

## Not passed today: relearn it gently. A slip never takes away mastery, badges or unlocks.
func review_again() -> void:
	skip_review = true
	skill_id = rs
	new_awards = []
	go_step("learn")

func after_review() -> void:
	skip_review = true
	open()

func mission_hint() -> void:
	mission_hints = 1

func _finish_mission(expected: int, got: int, correct: bool) -> Dictionary:
	new_awards.append_array(store.record_attempt(cid, {"skillId": skill_id, "context": "apply", "expected": expected, "answer": got,
		"correct": correct, "hints": mission_hints, "layout": mission["mode"]}))
	if correct:
		go_step("master")
		return {"correct": true}
	mission_hints = 1   # a second try is allowed, but it is now a helped attempt
	return {"correct": false}

## challenge: one harder question, answered by tapping option `idx`. Unaided and right = mastery evidence.
func submit_challenge(idx: int) -> Dictionary:
	var qq: Dictionary = mission["q"]
	var ok := idx == int(qq["answer"])
	new_awards.append_array(store.record_attempt(cid, {"skillId": skill_id, "context": "apply", "expected": qq["answer"], "answer": idx,
		"correct": ok, "hints": mission_hints, "layout": qq["key"]}))
	if ok:
		go_step("master")
		return {"correct": true}
	mission_hints = 1
	return {"correct": false}

## pick mission: `selected` is an Array of pic ids the child tapped.
func submit_pick(selected: Array) -> Dictionary:
	var good: Array = mission["good"]
	var hit := selected.filter(func(s): return good.has(s)).size()
	var ok := hit == good.size() and selected.size() == good.size()
	return _finish_mission(good.size(), hit, ok)

## order mission: `tapped` is the sequence of pic ids in the order the child tapped them.
func submit_order(tapped: Array) -> Dictionary:
	var seq: Array = mission["sequence"]
	var hit := 0
	for i in mini(seq.size(), tapped.size()):
		if seq[i] == tapped[i]:
			hit += 1
	return _finish_mission(seq.size(), hit, hit == seq.size() and tapped.size() == seq.size())

## paint mission: `fills` is {region: colourId} for everything the child has painted.
func submit_paint(fills: Dictionary) -> Dictionary:
	var asks: Array = mission["asks"]
	var hit := asks.filter(func(a): return fills.get(a["region"], "") == a["color"]).size()
	return _finish_mission(asks.size(), hit, hit == asks.size())

func mission_message(correct: bool) -> String:
	if correct:
		return "Wonderful! You did it all by yourself."
	match mission["mode"]:
		"pick":
			return "Nearly! Let's look again. I'll help you."
		"order":
			return "Nearly! Let's try the order again. I'll help you."
		"challenge":
			return "Nearly! Have another look - you can do it."
		_:
			return "Nearly! Look at the colours again. I'll help you."

func master_outcome() -> Dictionary:
	var st := Mastery.skill_status(attempts(), skill_id)
	if st["mastered"]:
		var nxt := Lessons.current_skill(attempts(), building, track)
		return {"result": "next-skill" if not nxt.is_empty() else "complete", "next": nxt.get("id", null), "status": st}
	return {"result": "reinforce", "next": null, "status": st}

func awards_to_show() -> Array:
	var seen := {}
	var out: Array = []
	for id in new_awards:
		if not seen.has(id):
			seen[id] = true
			out.append(Awards.def_by_id(id))
	return out

func next_skill() -> void:
	var sk := Lessons.current_skill(attempts(), building, track)
	if sk.is_empty():
		step = "done"
		return
	skill_id = sk["id"]
	new_awards = []
	go_step("learn")

func rewatch() -> void:
	go_step("learn")

func stars() -> int:
	return int(Mastery.skill_status(attempts(), skill_id)["recentIndependent"])
