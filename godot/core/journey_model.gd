class_name JourneyModel
extends RefCounted
## Fruit Market journey state machine: DISCOVER -> LEARN -> PRACTISE -> APPLY -> MASTER,
## plus a spaced-review warm-up. No UI or 3D in here: the 3D view only renders this model.

const JID := "fruit-market"
var store: Store
var cid: String
var step := ""          # discover learn practise apply master review review_done done
var skill_id := ""
var rs := ""            # skill under review
var act := {}           # current question {count, options, support, stretch, layout}
var fruit := "apple"
var order: Array = []   # [{fruit, n}]
var basket := {}        # fruit -> count
var hints := 0
var apply_hints := 0
var asked := 0
var q := 0
var right := 0
var offered := false
var guided := false
var skip_review := false
var new_awards: Array = []
var _now: Callable
var _rng: Callable

func _init(s: Store, child_id: String, now_fn: Callable = Callable(), rng: Callable = Callable()) -> void:
	store = s
	cid = child_id
	_now = now_fn
	_rng = rng if not rng.is_null() else Callable(Mastery, "_default_rng")

func now_ms() -> int:
	return _now.call() if not _now.is_null() else int(Time.get_unix_time_from_system() * 1000.0)

func attempts() -> Array:
	return store.state(cid)["attempts"]

func open() -> void:
	var st := store.state(cid)
	var skill := Mastery.current_skill(st["attempts"])
	new_awards = []
	asked = 0
	offered = false
	var due := Review.due_list(st["attempts"], now_ms())
	if not due.is_empty() and not skip_review:
		step = "review"
		rs = due[0]["skillId"]
		skill_id = skill["id"] if not skill.is_empty() else "count-1-10"
		q = 0
		right = 0
		_new_question(rs)
		return
	skip_review = false
	if skill.is_empty():
		step = "done"
		skill_id = "count-1-10"
		return
	skill_id = skill["id"]
	var saved = st["journeys"].get(JID)
	if saved == null:
		step = "discover"
	elif saved["skillId"] == skill_id and saved["step"] != "master":
		step = saved["step"]
	else:
		step = "learn"
	_enter_step()

func go_step(s: String) -> void:
	store.record(cid, {"type": "journey", "journeyId": JID, "step": s, "skillId": skill_id})
	step = s
	if s == "practise":
		asked = 0
	_enter_step()

func _enter_step() -> void:
	hints = 0
	guided = false
	if step == "practise":
		_new_question(skill_id)
	elif step == "apply":
		order = Mastery.make_order(Curriculum.skill(skill_id), _rng)
		basket = {}
		apply_hints = 0

func _new_question(sid: String) -> void:
	act = Mastery.choose_activity(Curriculum.skill(sid), attempts(), _rng)
	fruit = Curriculum.FRUITS[int(floor(_rng.call() * Curriculum.FRUITS.size()))]
	hints = 0
	guided = false

func guide() -> void:
	guided = true
	hints = 1

## Child picked an answer. Returns {correct, next: question|apply|review_done|guide, count}.
func answer(n: int) -> Dictionary:
	var review := step == "review"
	var correct: bool = n == int(act["count"])
	var shown: int = act["count"]
	asked += 1
	new_awards.append_array(store.record_attempt(cid, {"skillId": rs if review else skill_id, "context": "review" if review else "practise",
		"expected": act["count"], "answer": n, "correct": correct, "hints": hints, "layout": act["layout"]}))
	if not correct:
		guide()   # gentle: offer to count together, then let them try again
		return {"correct": false, "next": "guide", "count": shown}
	if review:
		if hints == 0:
			right += 1
		q += 1
		if q >= Review.QUESTIONS:
			step = "review_done"
			return {"correct": true, "next": "review_done", "count": shown}
		_new_question(rs)
		return {"correct": true, "next": "question", "count": shown}
	if Mastery.skill_status(attempts(), skill_id)["practiceReady"]:
		go_step("apply")
		return {"correct": true, "next": "apply", "count": shown}
	_new_question(skill_id)
	return {"correct": true, "next": "question", "count": shown}

# ---- apply (shopping mission) -------------------------------------------------
func basket_total() -> int:
	var t := 0
	for f in basket:
		t += int(basket[f])
	return t

func order_total() -> int:
	var t := 0
	for x in order:
		t += int(x["n"])
	return t

func add_fruit(f: String) -> bool:
	if basket_total() >= 12:
		return false
	basket[f] = int(basket.get(f, 0)) + 1
	return true

func remove_fruit(f: String) -> void:
	if int(basket.get(f, 0)) > 0:
		basket[f] = int(basket[f]) - 1

func count_basket() -> void:
	apply_hints = 1

func order_text() -> String:
	var parts: Array = []
	for x in order:
		parts.append("%d %s" % [x["n"], Curriculum.plural(x["fruit"], x["n"])])
	return " and ".join(parts)

## Returns {correct, message}. Wrong => gentle nudge + help flag; correct => MASTER step.
func submit_order() -> Dictionary:
	var want := {}
	for x in order:
		want[x["fruit"]] = int(x["n"])
	var correct := true
	var keys := want.keys()
	for f in basket:
		if not keys.has(f):
			keys.append(f)
	for f in keys:
		if int(want.get(f, 0)) != int(basket.get(f, 0)):
			correct = false
	new_awards.append_array(store.record_attempt(cid, {"skillId": skill_id, "context": "apply", "expected": order_total(),
		"answer": basket_total(), "correct": correct, "hints": apply_hints}))
	if correct:
		go_step("master")
		return {"correct": true, "message": "Perfect! That's just what I needed. Thank you!"}
	apply_hints = 1
	return {"correct": false, "message": "We need %s. Let's count your basket together!" % order_text()}

# ---- master / review wrap-up ----------------------------------------------------------
func master_outcome() -> Dictionary:
	return Mastery.master_outcome(attempts(), skill_id)

func awards_to_show() -> Array:
	var seen := {}
	var out: Array = []
	for id in new_awards:
		if not seen.has(id):
			seen[id] = true
			out.append(Awards.def_by_id(id))
	return out

func next_skill() -> void:
	var sk := Mastery.current_skill(attempts())
	if sk.is_empty():
		step = "done"
		return
	skill_id = sk["id"]
	new_awards = []
	go_step("learn")

func rewatch() -> void:
	offered = true
	go_step("learn")

func review_passed() -> bool:
	return right >= Review.NEED_CORRECT

func review_again() -> void:
	skip_review = true
	skill_id = rs
	new_awards = []
	go_step("learn")

func after_review() -> void:
	skip_review = true
	open()

func stars() -> int:
	return int(Mastery.skill_status(attempts(), skill_id)["recentIndependent"])
