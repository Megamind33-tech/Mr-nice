extends TestBase
## Art Studio / Museum / Clinic content and engine, plus saved creations.

var _clock := 1_950_000_000_000

func _tick() -> int:
	_clock += 1000
	return _clock

func _rng_seeded(seed_: int) -> Callable:
	var r := RandomNumberGenerator.new()
	r.seed = seed_
	return func(): return r.randf()

func _solve_mission(m: LessonModel) -> Dictionary:
	var mi: Dictionary = m.mission
	match mi["mode"]:
		"pick":
			return m.submit_pick(mi["good"])
		"order":
			return m.submit_order(mi["sequence"])
		_:
			var fills := {}
			for a in mi["asks"]:
				fills[a["region"]] = a["color"]
			return m.submit_paint(fills)

func _wrong_mission(m: LessonModel) -> Dictionary:
	var mi: Dictionary = m.mission
	match mi["mode"]:
		"pick":
			return m.submit_pick([mi["cards"].filter(func(c): return not mi["good"].has(c))[0]])
		"order":
			var rev: Array = mi["sequence"].duplicate()
			rev.reverse()
			return m.submit_order(rev)
		_:
			return m.submit_paint({})

func _master_maths(s: Store, cid: String, skill_id: String) -> void:
	for i in 5:
		s.record_attempt(cid, {"skillId": skill_id, "context": "practise", "expected": 2, "answer": 2, "correct": true, "hints": 0, "layout": "row"})
	s.record_attempt(cid, {"skillId": skill_id, "context": "apply", "expected": 3, "answer": 3, "correct": true, "hints": 0})

func run(_tree: SceneTree) -> void:
	name_ = "lessons"
	# ---- content sanity
	var ids := {}
	for sk in Lessons.skills():
		ok(not ids.has(sk["id"]), "unique skill id " + sk["id"])
		ids[sk["id"]] = true
		ok(Lessons.BUILDINGS.has(sk["building"]), "%s has a building" % sk["id"])
		ok(sk["items"].size() >= 4, "%s has enough question items for a 5-question window" % sk["id"])
		ok(sk["prereq"].all(func(p): return Lessons.is_lesson_skill(p) or not Curriculum.skill(p).is_empty()), "%s prereqs exist" % sk["id"])
		ok(not sk["learn"]["show"].is_empty() and sk["learn"]["say"] != "", "%s has a learn step" % sk["id"])
		ok(sk["items"].any(func(it): return it["tier"] == 1) and sk["items"].any(func(it): return it["tier"] == 2), "%s has easy and stretch items" % sk["id"])
		for it in sk["items"]:
			ok(not it["wrong"].any(func(w): return w["k"] == it["answer"]["k"] and w["id"] == it["answer"]["id"]), "%s/%s answer not among wrong options" % [sk["id"], it["key"]])
			ok(it["wrong"].size() >= 1, "%s/%s has a tempting wrong answer" % [sk["id"], it["key"]])
	ok(Lessons.BUILDINGS.size() == 3 and Lessons.skills().size() == 8, "3 buildings, 8 lesson skills")
	# ---- generated questions are well-formed over many random histories
	var rng := _rng_seeded(7)
	for sk in Lessons.skills():
		var hist: Array = []
		var last_key := ""
		for i in 120:
			var q := Lessons.make_question(sk, hist, rng)
			var opts: Array = q["options"]
			ok(opts.size() >= 2 and opts.size() <= 3, "%s option count" % sk["id"])
			var seen := {}
			for o in opts:
				seen[o["id"]] = true
			ok(seen.size() == opts.size(), "%s/%s options are distinct" % [sk["id"], q["key"]])
			ok(opts[q["answer"]]["id"] != "" , "answer index valid")
			ok(q["key"] != last_key, "%s never repeats the same item twice in a row" % sk["id"])
			last_key = q["key"]
			var correct: bool = rng.call() < 0.6
			hist.append({"skillId": sk["id"], "context": "practise", "expected": q["answer"], "answer": q["answer"] if correct else (q["answer"] + 1) % opts.size(),
				"correct": correct, "hints": 0, "layout": q["key"], "ts": i})
			if q["support"]:
				ok(opts.size() == 2 and q["stretch"] == false, "%s support => 2 choices" % sk["id"])
		for i in 30:
			var m := Lessons.make_apply(sk, rng)
			match m["mode"]:
				"pick":
					ok(m["good"].size() == sk["apply"]["n_good"] and m["cards"].size() == sk["apply"]["n_good"] + sk["apply"]["n_bad"], "%s pick sizes" % sk["id"])
					ok(m["good"].all(func(g): return m["cards"].has(g)), "%s pick cards contain all good" % sk["id"])
				"order":
					ok(m["cards"] != m["sequence"] and m["cards"].size() == m["sequence"].size(), "%s order shuffled" % sk["id"])
				"paint":
					var regs: Array = m["asks"].map(func(a): return a["region"])
					ok(regs.size() == sk["apply"]["n"], "%s paint asks" % sk["id"])
					var uniq := {}
					for r in regs:
						uniq[r] = true
					ok(uniq.size() == regs.size(), "%s paint regions distinct" % sk["id"])
	# ---- adaptivity: 2 wrong -> support; 3 unaided -> stretch
	var s0 := Store.new("user://test_l0.json", Callable(self, "_tick"))
	var kid0 := s0.create_child("Q", "cat", "#8cc084")
	var sk0 := Lessons.skill("col-primary")
	var hist2: Array = []
	for i in 2:
		hist2.append({"skillId": "col-primary", "context": "practise", "expected": 0, "answer": 1, "correct": false, "hints": 0, "layout": "x%d" % i, "ts": i})
	var qs := Lessons.make_question(sk0, hist2, rng)
	ok(qs["support"] and qs["options"].size() == 2, "two wrong in a row -> support with 2 choices")
	var hist3: Array = []
	for i in 3:
		hist3.append({"skillId": "col-primary", "context": "practise", "expected": 0, "answer": 0, "correct": true, "hints": 0, "layout": "x%d" % i, "ts": i})
	for i in 20:
		var qt := Lessons.make_question(sk0, hist3, rng)
		ok(qt["stretch"] and sk0["items"].filter(func(it): return it["key"] == qt["key"])[0]["tier"] == 2, "three unaided in a row -> stretch (harder) items")
	# ---- helped answers never count; helped mission never counts
	var s1 := Store.new("user://test_l1.json", Callable(self, "_tick"))
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://test_l1.json"))
	s1 = Store.new("user://test_l1.json", Callable(self, "_tick"))
	var kid1 := s1.create_child("Helped", "bear", "#e8a33d")
	var mh := LessonModel.new(s1, kid1["id"], "studio", _rng_seeded(3))
	mh.open()
	eq(mh.step, "discover", "first visit starts with DISCOVER")
	mh.go_step("learn")
	mh.go_step("practise")
	var guard := 0
	while mh.step == "practise" and guard < 40:
		guard += 1
		var wr: int = (mh.q["answer"] + 1) % mh.q["options"].size()
		var r := mh.answer(wr)
		ok(not r["correct"] and r["next"] == "guide" and mh.guided, "wrong answer -> gentle guide, retry allowed")
		r = mh.answer(mh.q["answer"])
		ok(r["correct"], "retry after help accepted")
	eq(mh.step, "practise", "all answers helped => never reaches APPLY")
	ok(not Mastery.skill_status(mh.attempts(), "col-primary")["practiceReady"], "helped answers earn no mastery")
	# ---- full playthrough of every building, as a child would
	var s2 := Store.new("user://test_l2.json", Callable(self, "_tick"))
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://test_l2.json"))
	s2 = Store.new("user://test_l2.json", Callable(self, "_tick"))
	var kid2 := s2.create_child("Zed", "fox", "#d9744f")
	var cid: String = kid2["id"]
	var bs := Lessons.building_status(s2.state(cid)["attempts"], "museum")
	ok(not bs["unlocked"] and bs["hint"].contains("Counting to 3"), "Museum locked until Counting to 3 is mastered, hint names the skill")
	ok(Lessons.building_status(s2.state(cid)["attempts"], "studio")["unlocked"], "Art Studio open from the start")
	var cs := Lessons.building_status(s2.state(cid)["attempts"], "clinic")
	ok(not cs["unlocked"] and cs["hint"].contains("Red, blue and yellow"), "Clinic locked until Red, blue and yellow is mastered")
	for b in ["studio", "museum", "clinic"]:
		if b == "museum":
			_master_maths(s2, cid, "count-1-3")
		var total: int = Lessons.building_skills(b).size()
		for round_i in total:
			var m := LessonModel.new(s2, cid, b, _rng_seeded(11 + round_i))
			m.open()
			ok(m.step != "done", "%s still has something to learn (%d)" % [b, round_i])
			if m.step == "discover":
				m.go_step("learn")
			if m.step == "learn":
				m.go_step("practise")
			var sid := m.skill_id
			var guard2 := 0
			var asked := 0
			while m.step == "practise" and guard2 < 30:
				guard2 += 1
				var r := m.answer(m.q["answer"])
				asked += 1
				ok(r["correct"], "%s correct answer accepted" % sid)
			eq(m.step, "apply", "%s: 5 unaided practice answers open the mission (asked %d)" % [sid, asked])
			ok(asked == 5, "%s: mastery window is exactly 5 answers when all unaided" % sid)
			# a wrong first attempt is allowed, gentle, and makes the mission "helped"
			var w := _wrong_mission(m)
			ok(not w["correct"], "%s wrong mission rejected gently" % sid)
			var st_h := Mastery.skill_status(m.attempts(), sid)
			ok(not st_h["mastered"], "%s not mastered by a helped/wrong mission" % sid)
			var r2 := _solve_mission(m)
			ok(r2["correct"], "%s mission solved on retry" % sid)
			ok(not Mastery.skill_status(m.attempts(), sid)["mastered"], "%s: a helped mission still does not master" % sid)
			# a fresh, unaided mission is what counts: go back to apply with no hint
			m.go_step("apply")
			var r3 := _solve_mission(m)
			ok(r3["correct"], "%s unaided mission" % sid)
			eq(m.step, "master", "%s -> MASTER" % sid)
			ok(Mastery.skill_status(m.attempts(), sid)["mastered"], "%s mastered after 5 unaided answers + unaided mission" % sid)
			ok(s2.state(cid)["awards"].has("badge-" + sid), "%s badge awarded" % sid)
			ok(m.awards_to_show().any(func(a): return a["id"] == "badge-" + sid), "%s badge shown on the master screen" % sid)
			var out := m.master_outcome()
			ok(out["result"] in ["next-skill", "complete"], "%s master outcome never a dead end" % sid)
		ok(Lessons.building_status(s2.state(cid)["attempts"], b)["complete"], "%s complete after all its skills" % b)
		var done := LessonModel.new(s2, cid, b)
		done.open()
		eq(done.step, "done", "%s reports done when everything is mastered" % b)
	eq(Lessons.building_status(s2.state(cid)["attempts"], "clinic")["unlocked"], true, "Clinic unlocked after colours")
	# badges are persistent, deterministic and unique across devices
	var awards: Dictionary = s2.state(cid)["awards"]
	for sk in Lessons.skills():
		ok(awards.has("badge-" + sk["id"]), "badge for " + sk["id"])
	var again := s2.grant_awards(cid)
	eq(again.size(), 0, "granting awards twice never duplicates")
	var ev_awards := s2.events(cid).filter(func(e): return e["type"] == "award" and str(e["awardId"]).begins_with("badge-"))
	eq(ev_awards.size(), 8, "exactly one award event per badge")
	ok(ev_awards.all(func(e): return e["id"] == "award:%s:%s" % [cid, e["awardId"]]), "award ids are deterministic")
	ok(awards.has("trophy-market-helper"), "counting apply (seeded for the Museum) still earns Market Helper")
	var s4 := Store.new("user://test_l4.json", Callable(self, "_tick"))
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://test_l4.json"))
	s4 = Store.new("user://test_l4.json", Callable(self, "_tick"))
	var kid4 := s4.create_child("Art", "rabbit", "#8cc084")
	var m4 := LessonModel.new(s4, kid4["id"], "studio", _rng_seeded(5))
	m4.open()
	m4.go_step("learn")
	m4.go_step("practise")
	while m4.step == "practise":
		m4.answer(m4.q["answer"])
	_solve_mission(m4)
	ok(s4.state(kid4["id"])["awards"].has("badge-col-primary"), "art-only child earned the colour badge")
	ok(not s4.state(kid4["id"])["awards"].has("trophy-market-helper"), "a painting mission never earns the Market Helper trophy (maths-only)")
	# ---- saved creations
	s2.save_creation(cid, {"kind": "drawing", "title": "My drawing", "strokes": [{"c": "red", "w": 9, "p": [[1, 2], [3, 4]]}]})
	s2.save_creation(cid, {"kind": "painting", "title": "Red, blue and yellow", "fills": {"roof": "red", "door": "blue"}})
	var cr: Array = s2.state(cid)["creations"]
	eq(cr.size(), 2, "two creations saved")
	eq(cr[0]["kind"], "drawing", "drawing kept")
	eq(cr[1]["fills"]["roof"], "red", "painting fills kept")
	var evs := s2.events(cid)
	var merged := EventLog.merge(evs, evs)
	eq(EventLog.derive(merged)["creations"].size(), 2, "merging the same log twice never duplicates creations")
	# reload from disk
	var s3 := Store.new("user://test_l2.json", Callable(self, "_tick"))
	eq(s3.state(cid)["creations"].size(), 2, "creations survive a restart")
	eq(s3.state(cid)["awards"].size(), s2.state(cid)["awards"].size(), "awards survive a restart")

	# ---- spaced review for lesson skills
	const DAY := 86_400_000
	var s5 := Store.new("user://test_l5.json", Callable(self, "_tick"))
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://test_l5.json"))
	s5 = Store.new("user://test_l5.json", Callable(self, "_tick"))
	var kid5 := s5.create_child("Rev", "bear", "#e8a33d")
	var c5: String = kid5["id"]
	var m5 := LessonModel.new(s5, c5, "studio", _rng_seeded(9), Callable(self, "_clock_now"))
	m5.open()
	m5.go_step("learn")
	m5.go_step("practise")
	while m5.step == "practise":
		m5.answer(m5.q["answer"])
	_solve_mission(m5)
	ok(Mastery.is_mastered(s5.state(c5)["attempts"], "col-primary"), "setup: colours mastered")
	var mastered_ts := _clock
	var fresh := LessonModel.new(s5, c5, "studio", _rng_seeded(1), Callable(self, "_clock_now"))
	fresh.open()
	ok(fresh.step != "review", "no review the same day")
	_clock = mastered_ts + 2 * DAY
	var due: Array = Review.due_list(s5.state(c5)["attempts"], _clock, ["col-primary"])
	eq(due.size(), 1, "mastered skill is due for review after a day (lesson ids)")
	eq(Review.due_list(s5.state(c5)["attempts"], _clock).size(), 0, "the Fruit Market warm-up never picks lesson skills")
	var rv := LessonModel.new(s5, c5, "studio", _rng_seeded(2), Callable(self, "_clock_now"))
	rv.open()
	eq(rv.step, "review", "returning after 2 days starts with a memory check")
	eq(rv.rs, "col-primary", "review is about the mastered skill")
	var n_before: int = s5.state(c5)["attempts"].size()
	for i in 3:
		var r := rv.answer(rv.q["answer"])
		ok(r["correct"], "review answer accepted")
	eq(rv.step, "review_done", "three questions then review_done")
	ok(rv.review_passed(), "3 unaided answers pass the review")
	eq(s5.state(c5)["attempts"].size(), n_before + 3, "review answers are stored as evidence")
	ok(s5.state(c5)["attempts"].slice(n_before).all(func(a): return a["context"] == "review" and a["skillId"] == "col-primary"), "stored with context review")
	eq(Review.state(s5.state(c5)["attempts"], "col-primary", _clock)["level"], 1, "passing moves the schedule up a level")
	rv.after_review()
	ok(rv.step != "review", "after the review the normal lesson continues")
	var later := LessonModel.new(s5, c5, "studio", _rng_seeded(3), Callable(self, "_clock_now"))
	later.open()
	ok(later.step != "review", "not due again straight away (next check is days away)")
	# a slip: wrong answers in the review never revoke mastery, badges or unlocks
	_clock += 5 * DAY
	var sl := LessonModel.new(s5, c5, "studio", _rng_seeded(4), Callable(self, "_clock_now"))
	sl.open()
	eq(sl.step, "review", "due again after the longer gap")
	for i in 3:
		sl.answer((sl.q["answer"] + 1) % sl.q["options"].size())
		sl.answer(sl.q["answer"])
	eq(sl.step, "review_done", "helped answers still finish the review")
	ok(not sl.review_passed(), "helped answers do not pass the review")
	var rs2: Dictionary = Review.state(s5.state(c5)["attempts"], "col-primary", _clock)
	ok(rs2["slipped"] and rs2["level"] == 0, "a failed review resets the schedule gently")
	ok(Mastery.is_mastered(s5.state(c5)["attempts"], "col-primary"), "a slip never revokes mastery")
	ok(s5.state(c5)["awards"].has("badge-col-primary"), "a slip never revokes the badge")
	ok(Lessons.building_status(s5.state(c5)["attempts"], "clinic")["unlocked"], "a slip never relocks a building")
	# parent report rows
	var line: String = Screens._skill_line(s5.state(c5)["attempts"], "col-primary", "Red, blue and yellow", _clock)
	ok(line.contains("Mastered") and line.contains("memory check: needs a refresher"), "parent row shows mastery and the memory-check status: " + line)
	var line2: String = Screens._skill_line(s5.state(c5)["attempts"], "health-body", "Sleep, water and play", _clock)
	ok(line2.contains("Not started") and not line2.contains("memory check"), "unstarted skill row is plain")

func _clock_now() -> int:
	return _clock
