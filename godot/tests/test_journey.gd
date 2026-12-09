extends TestBase
## Plays the whole journey through the model, exactly as a child would.

var _clock := 1_900_000_000_000

func _tick() -> int:
	_clock += 1000
	return _clock

func _now() -> int:
	return _clock

func _wrong(n: int, options: Array) -> int:
	for o in options:
		if o != n:
			return o
	return n + 1

func run(tree: SceneTree) -> void:
	name_ = "journey"
	var path := "user://test_j.json"
	DirAccess.remove_absolute(ProjectSettings.globalize_path(path))
	var s := Store.new(path, Callable(self, "_tick"))
	var kid := s.create_child("Zed", "cat", "#8cc084")
	var j := JourneyModel.new(s, kid["id"], Callable(self, "_now"))
	j.open()
	eq(j.step, "discover", "first visit starts with DISCOVER")
	j.go_step("learn")
	eq(j.step, "learn", "learn")
	j.go_step("practise")
	ok(j.act.has("count") and j.act["options"].has(j.act["count"]), "practise question has the answer among options")

	# first answer deliberately wrong: gentle nudge, guided counting, retry allowed
	var r := j.answer(_wrong(j.act["count"], j.act["options"]))
	ok(not r["correct"] and r["next"] == "guide" and j.guided and j.hints == 1, "wrong answer -> gentle guide, no dead end")
	r = j.answer(j.act["count"])
	ok(r["correct"], "retry after guidance accepted")
	eq(j.stars(), 0, "helped answer earns no star")
	# keep answering correctly and unaided until the mission opens
	var guard := 0
	while j.step == "practise" and guard < 30:
		guard += 1
		j.answer(j.act["count"])
	eq(j.step, "apply", "practise leads to the shopping mission")
	ok(j.order_total() >= 2 and j.order_total() <= 3, "mission sized to Counting to 3")
	# wrong order first (empty basket), then count together, then right -> helped, so NOT mastered yet
	var res := j.submit_order()
	ok(not res["correct"] and j.apply_hints == 1, "wrong order -> nudge + help flag")
	for x in j.order:
		for i in x["n"]:
			j.add_fruit(x["fruit"])
	res = j.submit_order()
	ok(res["correct"], "correct basket accepted")
	eq(j.step, "master", "-> MASTER")
	var out := j.master_outcome()
	eq(out["result"], "reinforce", "helped mission is not mastery: reinforce, never a dead end")
	ok(not s.state(kid["id"])["awards"].has("cert-count-1-3"), "no certificate without unaided evidence")
	# reinforcement route: practise again then do the order unaided
	j.go_step("practise")
	guard = 0
	while j.step == "practise" and guard < 30:
		guard += 1
		j.answer(j.act["count"])
	for x in j.order:
		for i in x["n"]:
			j.add_fruit(x["fruit"])
	res = j.submit_order()
	ok(res["correct"], "unaided mission")
	out = j.master_outcome()
	eq(out["result"], "next-skill", "mastery -> next skill")
	ok(s.state(kid["id"])["awards"].has("cert-count-1-3"), "certificate earned")
	ok(j.awards_to_show().any(func(d): return d["id"] == "item-wooden-apple"), "new awards listed for the child")
	j.next_skill()
	eq(j.skill_id, "count-1-5", "next skill is Counting to 5")
	eq(j.step, "learn", "next skill starts at LEARN (no repeat of DISCOVER)")

	# re-open later: resumes the saved step
	var j2 := JourneyModel.new(s, kid["id"], Callable(self, "_now"))
	j2.open()
	eq(j2.skill_id, "count-1-5", "resume skill")
	eq(j2.step, "learn", "resume step")

	# two days later: a warm-up review is due, passes, trophy, then journey continues
	_clock += int(2 * Review.DAY_MS)
	var j3 := JourneyModel.new(s, kid["id"], Callable(self, "_now"))
	j3.open()
	eq(j3.step, "review", "review warm-up offered when due")
	eq(j3.rs, "count-1-3", "reviewing the mastered skill")
	for i in Review.QUESTIONS:
		r = j3.answer(j3.act["count"])
		ok(r["correct"], "review answer %d" % i)
	eq(j3.step, "review_done", "review done after 3 questions")
	ok(j3.review_passed(), "review passed")
	ok(s.state(kid["id"])["awards"].has("trophy-good-memory"), "Good Memory trophy awarded")
	j3.after_review()
	eq(j3.step, "learn", "after review, continue the journey")
	# a failed review offers reinforcement and does not revoke anything (next review is due 3 days after a pass)
	_clock += int(3.5 * Review.DAY_MS)
	var j4 := JourneyModel.new(s, kid["id"], Callable(self, "_now"))
	j4.open()
	eq(j4.step, "review", "second review due later")
	for i in Review.QUESTIONS:
		j4.answer(_wrong(j4.act["count"], j4.act["options"]))
		j4.answer(j4.act["count"])   # retry after guidance (helped)
	eq(j4.step, "review_done", "review ends even when it went badly")
	ok(not j4.review_passed(), "not passed")
	ok(s.state(kid["id"])["awards"].has("cert-count-1-3"), "slip does not revoke certificate")
	ok(WorldRules.status(s.state(kid["id"])["attempts"])[0]["buildings"][0]["playable"], "market still open")
	j4.review_again()
	eq(j4.step, "learn", "failed review -> relearn offered")
