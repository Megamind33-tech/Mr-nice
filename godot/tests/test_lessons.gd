extends TestBase
## Curriculum (2,000+ distinct levels, hand-written ones included) + the lesson engine over it, plus saved creations and spaced review.

var _clock := 1_950_000_000_000
const DAY := 86_400_000

func _tick() -> int:
	_clock += 1000
	return _clock

func _clock_now() -> int:
	return _clock

func _rng_seeded(seed_: int) -> Callable:
	var r := RandomNumberGenerator.new()
	r.seed = seed_
	return func(): return r.randf()

func _fresh_store(path: String) -> Store:
	DirAccess.remove_absolute(ProjectSettings.globalize_path(path))
	return Store.new(path, Callable(self, "_tick"))

func _master_maths(s: Store, cid: String, skill_id: String) -> void:
	for i in 5:
		s.record_attempt(cid, {"skillId": skill_id, "context": "practise", "expected": 2, "answer": 2, "correct": true, "hints": 0, "layout": "row"})
	s.record_attempt(cid, {"skillId": skill_id, "context": "apply", "expected": 3, "answer": 3, "correct": true, "hints": 0})

func _master_level(s: Store, cid: String, level_id: String) -> void:
	for i in 5:
		s.record_attempt(cid, {"skillId": level_id, "context": "practise", "expected": 1, "answer": 1, "correct": true, "hints": 0, "layout": "k%d" % i})
	s.record_attempt(cid, {"skillId": level_id, "context": "apply", "expected": 1, "answer": 1, "correct": true, "hints": 0, "layout": "c"})

## Drive a LessonModel through practise -> challenge with all-correct unaided answers.
func _play_unaided(m: LessonModel) -> void:
	if m.step == "discover":
		m.go_step("learn")
	if m.step == "learn":
		m.go_step("practise")
	var guard := 0
	while m.step == "practise" and guard < 30:
		m.answer(m.q["answer"])
		guard += 1
	if m.step == "apply":
		m.submit_challenge(m.mission["q"]["answer"])

func run(_tree: SceneTree) -> void:
	name_ = "lessons"
	# ---- the curriculum itself
	var man := Content.manifest()
	ok(Content.available(), "content is present (run content-src/build.mjs)")
	ok(int(man["levels"]) >= 2000, "at least 2,000 distinct levels (got %d)" % int(man["levels"]))
	for need in ["letters", "sounds", "reading", "shapes", "solids", "animals", "plants", "weather", "colours", "history", "health", "numerals", "adding", "time"]:
		ok(not Content.track_meta(need).is_empty(), "track exists: " + need)
	eq(Lessons.ORDER.size(), 8, "eight lesson buildings")
	for b in Lessons.ORDER:
		ok(not Content.building(b).is_empty() and not Content.building_tracks(b).is_empty(), "building has tracks: " + b)
	var rng := _rng_seeded(7)
	var counts := {"levels": 0, "bad_shape": 0, "bad_prereq": 0, "slow": 0, "bad_art": 0, "bad_opts": 0}
	var bad: Array = []
	var seen_ids := {}
	var by_band := [0, 0, 0]
	for t in man["tracks"]:
		var tr := Content.track(t["id"])
		eq(tr["levels"].size(), int(t["levels"]), "%s level count matches manifest" % t["id"])
		for l in tr["levels"]:
			counts["levels"] += 1
			by_band[int(l["band"])] += 1
			var id: String = l["id"]
			if seen_ids.has(id):
				bad.append("duplicate id " + id)
			seen_ids[id] = true
			var sk := Content.level_skill(id)
			if sk.is_empty() or sk["items"].size() < 9 or sk["learn"]["say"] == "" or sk["learn"]["show"].is_empty():
				counts["bad_shape"] += 1
				bad.append("shape " + id)
				continue
			if l["pre"] != "" and not Content.is_level(l["pre"]):
				counts["bad_prereq"] += 1
			for it in sk["items"]:
				if it["wrong"].size() < 2 or it["wrong"].any(func(w): return w["k"] == it["answer"]["k"] and w["id"] == it["answer"]["id"]):
					counts["bad_opts"] += 1
				for o in [it["answer"]] + it["wrong"] + it["show"]:
					if o["k"] == "emoji" and not FileAccess.file_exists("res://content/emoji/%s.png" % o["id"]):
						counts["bad_art"] += 1
			# a child who answers well masters every level within a handful of answers
			var hist: Array = []
			var n := 0
			var mastered := false
			while not mastered and n < 14:
				var st := Mastery.skill_status_list(hist, id)
				var ctx := "apply" if (st["practiceReady"] and not st["applyDone"]) else "practise"
				var q := Lessons.make_question(sk, hist, rng, ctx)
				if q["options"].size() < 2 or not (q["answer"] >= 0 and q["answer"] < q["options"].size()):
					counts["bad_opts"] += 1
					break
				hist.append({"skillId": id, "context": ctx, "expected": q["answer"], "answer": q["answer"], "correct": true, "hints": 0, "layout": q["key"], "ts": n})
				n += 1
				mastered = Mastery.skill_status_list(hist, id)["mastered"]
			if not mastered or n > 7:
				counts["slow"] += 1
				bad.append("mastery path " + id)
	eq(counts["levels"], int(man["levels"]), "every level in every track was checked")
	eq(counts["bad_shape"], 0, "every level has 9+ items, a learn card and is convertible " + str(bad.slice(0, 3)))
	eq(counts["bad_prereq"], 0, "every prerequisite is a real level")
	eq(counts["bad_opts"], 0, "every question has an answer outside >=2 distinct wrong options")
	eq(counts["bad_art"], 0, "every picture file exists on disk")
	eq(counts["slow"], 0, "a child answering well masters EVERY level within 7 answers " + str(bad.slice(0, 3)))
	ok(by_band[0] > 500 and by_band[1] > 500 and by_band[2] > 500, "levels exist for every age band: %s" % str(by_band))
	ok(Pic.emoji_texture("1f34e") != null, "emoji artwork loads (Twemoji, CC-BY 4.0)")
	eq(Lessons.option_name(Content.opt("s:triangle:red")), "red triangle", "option name for a shape")
	eq(Lessons.option_name(Content.opt("k:3:0")), "3 o'clock", "option name for a clock")

	# ---- adaptivity on a real level
	var lv := Content.level_skill("count-things:3")
	var h1: Array = []
	for i in 2:
		h1.append({"skillId": lv["id"], "context": "practise", "expected": 0, "answer": 1, "correct": false, "hints": 0, "layout": "x%d" % i, "ts": i})
	var sq := Lessons.make_question(lv, h1, rng)
	ok(sq["support"] and sq["options"].size() == 2, "two wrong in a row -> support: only 2 choices")
	var h2: Array = []
	for i in 3:
		h2.append({"skillId": lv["id"], "context": "practise", "expected": 0, "answer": 0, "correct": true, "hints": 0, "layout": "y%d" % i, "ts": i})
	var stq := Lessons.make_question(lv, h2, rng)
	ok(stq["stretch"], "three unaided right -> stretch")
	var h3: Array = []
	var repeats := 0
	for i in 60:
		var q := Lessons.make_question(lv, h3, rng)
		if h3.size() > 0 and h3[-1]["layout"] == q["key"]:
			repeats += 1
		h3.append({"skillId": lv["id"], "context": "practise", "expected": q["answer"], "answer": q["answer"], "correct": true, "hints": 0, "layout": q["key"], "ts": i})
	eq(repeats, 0, "never the same question twice in a row")
	var helped: Array = []
	for i in 12:
		helped.append({"skillId": lv["id"], "context": "practise", "expected": 0, "answer": 0, "correct": true, "hints": 1, "layout": "h%d" % i, "ts": i})
	helped.append({"skillId": lv["id"], "context": "apply", "expected": 0, "answer": 0, "correct": true, "hints": 1, "layout": "c", "ts": 99})
	ok(not Mastery.skill_status_list(helped, lv["id"])["mastered"], "helped answers never count towards mastery")

	# ---- the journey in a lesson building, through the model
	var s1 := _fresh_store("user://test_l1.json")
	var kid1 := s1.create_child("Mia", "cat", "#e8a33d")
	var cid: String = kid1["id"]
	ok(not Lessons.building_status(s1.state(cid)["attempts"], "library")["unlocked"], "Story Library is locked at the start")
	ok(Lessons.building_status(s1.state(cid)["attempts"], "library")["hint"].contains("Counting to 3"), "locked hint names the skill to master")
	_master_maths(s1, cid, "count-1-3")
	ok(Lessons.building_status(s1.state(cid)["attempts"], "library")["unlocked"], "Library opens after counting to 3")
	var m1 := LessonModel.new(s1, cid, "library", _rng_seeded(3), Callable(self, "_clock_now"))
	m1.open()
	eq(m1.step, "discover", "a new building starts with DISCOVER")
	m1.go_step("learn")
	m1.go_step("practise")
	var first_level := m1.skill_id
	var wr := m1.answer((int(m1.q["answer"]) + 1) % m1.q["options"].size())
	ok(not wr["correct"] and m1.hints == 1, "a wrong answer gently guides and marks the answer as helped")
	while m1.step == "practise":
		m1.answer(m1.q["answer"])
	eq(m1.step, "apply", "practice ready -> challenge")
	eq(m1.mission["mode"], "challenge", "content levels end in a challenge question")
	var cw := m1.submit_challenge((int(m1.mission["q"]["answer"]) + 1) % m1.mission["q"]["options"].size())
	ok(not cw["correct"], "wrong challenge answer is not mastery")
	var cok := m1.submit_challenge(m1.mission["q"]["answer"])
	ok(cok["correct"] and m1.step == "master", "right second try finishes the step")
	eq(m1.master_outcome()["result"], "reinforce", "a helped challenge is not mastery: keep practising, nothing punitive")
	m1.go_step("practise")
	_play_unaided(m1)
	eq(m1.step, "master", "unaided challenge reaches MASTER")
	ok(Mastery.is_mastered(s1.state(cid)["attempts"], first_level), "level is mastered from evidence")
	eq(m1.master_outcome()["result"], "next-skill", "mastery leads to another level, never a dead end")
	m1.next_skill()
	ok(m1.skill_id != first_level and m1.step == "learn", "next level starts at LEARN")
	var tp := Lessons.track_progress(s1.state(cid)["attempts"], "library")
	ok(tp.size() == 6, "library has six topics")
	m1.set_track("rhymes")
	m1.skip_review = true
	m1.open()
	ok(Content.track_of(m1.skill_id) == "rhymes", "the topic picker switches tracks")

	# ---- gating never regresses; buildings need counting only
	ok(not Lessons.building_status(s1.state(cid)["attempts"], "clocktower")["unlocked"], "Clock Tower needs counting to 5")
	_master_maths(s1, cid, "count-1-5")
	ok(Lessons.building_status(s1.state(cid)["attempts"], "clocktower")["unlocked"], "Clock Tower opens after counting to 5")
	for b in ["bank", "workshop", "library", "garden", "studio", "museum", "clinic"]:
		ok(Lessons.building_status(s1.state(cid)["attempts"], b)["unlocked"], "%s open once counting to 3 is mastered" % b)

	# ---- unit badges: one per 10 mastered levels, granted once, from evidence
	var s2 := _fresh_store("user://test_l2.json")
	var kid2 := s2.create_child("Unit", "fox", "#d9744f")
	var c2: String = kid2["id"]
	var cl: Array = Content.track("colours")["levels"]
	for i in 9:
		_master_level(s2, c2, cl[i]["id"])
	ok(not s2.state(c2)["awards"].has("unit-colours-1"), "9 mastered levels: no badge yet")
	_master_level(s2, c2, cl[9]["id"])
	ok(s2.state(c2)["awards"].has("unit-colours-1"), "10 mastered levels: first Colours badge")
	eq(s2.state(c2)["awards"]["unit-colours-1"]["evidence"]["mastered"], 10, "badge evidence records how many levels")
	eq(s2.grant_awards(c2).size(), 0, "granting twice never duplicates")
	var unit_events := s2.events(c2).filter(func(e): return e["type"] == "award" and str(e["awardId"]).begins_with("unit-"))
	eq(unit_events.size(), 1, "exactly one award event")
	ok(unit_events[0]["id"] == "award:%s:unit-colours-1" % c2, "award id is deterministic (merges across devices)")
	ok(Awards.defs().filter(func(d): return d.get("rule", "") == "unit").size() > 150, "over 150 unit badges exist to earn")
	var t_fast := Time.get_ticks_msec()
	for i in 20:
		Awards.new_awards(s2.state(c2)["attempts"], s2.state(c2)["awards"])
	print("  new_awards over 60 attempts and %d badge defs: %d ms each" % [Awards.defs().size(), (Time.get_ticks_msec() - t_fast) / 20])

	# ---- art-only child never earns the maths trophy
	var s4 := _fresh_store("user://test_l4.json")
	var kid4 := s4.create_child("Art", "rabbit", "#8cc084")
	_master_maths(s4, kid4["id"], "count-1-3")
	var m4 := LessonModel.new(s4, kid4["id"], "studio", _rng_seeded(5))
	m4.open()
	_play_unaided(m4)
	ok(Mastery.is_mastered(s4.state(kid4["id"])["attempts"], m4.skill_id), "studio level mastered")
	var held4: Dictionary = s4.state(kid4["id"])["awards"]
	eq(held4.has("trophy-market-helper"), true, "counting apply earned Market Helper")
	var s6 := _fresh_store("user://test_l6.json")
	var kid6 := s6.create_child("Only", "bear", "#e8a33d")
	s6.record_attempt(kid6["id"], {"skillId": "count-1-3", "context": "practise", "expected": 1, "answer": 1, "correct": true, "hints": 0, "layout": "row"})
	for i in 5:
		s6.record_attempt(kid6["id"], {"skillId": "colours:0", "context": "apply", "expected": 1, "answer": 1, "correct": true, "hints": 0, "layout": "c%d" % i})
	ok(not s6.state(kid6["id"])["awards"].has("trophy-market-helper"), "a lesson challenge never earns the Market Helper trophy (maths-only)")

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


	# ---- spaced review for generated levels
	var s5 := _fresh_store("user://test_l5.json")
	var kid5 := s5.create_child("Rev", "bear", "#e8a33d")
	var c5: String = kid5["id"]
	_master_maths(s5, c5, "count-1-3")
	var m5 := LessonModel.new(s5, c5, "studio", _rng_seeded(9), Callable(self, "_clock_now"))
	m5.open()
	_play_unaided(m5)
	var lvl5 := m5.skill_id
	ok(Mastery.is_mastered(s5.state(c5)["attempts"], lvl5), "setup: studio level mastered")
	var mastered_ts := _clock
	var fresh := LessonModel.new(s5, c5, "studio", _rng_seeded(1), Callable(self, "_clock_now"))
	fresh.open()
	ok(fresh.step != "review", "no review the same day")
	_clock = mastered_ts + 2 * DAY
	eq(Lessons.due_reviews(s5.state(c5)["attempts"], "studio", _clock).size(), 1, "mastered level is due for review after a day")
	eq(Lessons.due_reviews(s5.state(c5)["attempts"], "bank", _clock).size(), 0, "reviews are per building")
	ok(Review.due_list(s5.state(c5)["attempts"], _clock).all(func(r): return Curriculum.index_of(r["skillId"]) >= 0), "the Fruit Market warm-up only ever picks counting skills")
	var rv := LessonModel.new(s5, c5, "studio", _rng_seeded(2), Callable(self, "_clock_now"))
	rv.open()
	eq(rv.step, "review", "returning after 2 days starts with a memory check")
	eq(rv.rs, lvl5, "review is about the mastered level")
	var n_before: int = s5.state(c5)["attempts"].size()
	for i in 3:
		ok(rv.answer(rv.q["answer"])["correct"], "review answer accepted")
	eq(rv.step, "review_done", "three questions then review_done")
	ok(rv.review_passed(), "3 unaided answers pass the review")
	ok(s5.state(c5)["attempts"].slice(n_before).all(func(a): return a["context"] == "review" and a["skillId"] == lvl5), "stored with context review")
	eq(Review.state(s5.state(c5)["attempts"], lvl5, _clock)["level"], 1, "passing moves the schedule up a level")
	rv.after_review()
	ok(rv.step != "review", "after the review the normal lesson continues")
	_clock += 5 * DAY
	var sl := LessonModel.new(s5, c5, "studio", _rng_seeded(4), Callable(self, "_clock_now"))
	sl.open()
	eq(sl.step, "review", "due again after the longer gap")
	for i in 3:
		sl.answer((int(sl.q["answer"]) + 1) % sl.q["options"].size())
		sl.answer(sl.q["answer"])
	eq(sl.step, "review_done", "helped answers still finish the review")
	ok(not sl.review_passed(), "helped answers do not pass the review")
	var rs2: Dictionary = Review.state(s5.state(c5)["attempts"], lvl5, _clock)
	ok(rs2["slipped"] and rs2["level"] == 0, "a failed review resets the schedule gently")
	ok(Mastery.is_mastered(s5.state(c5)["attempts"], lvl5), "a slip never revokes mastery")
	ok(Lessons.building_status(s5.state(c5)["attempts"], "studio")["unlocked"], "a slip never relocks a building")
	var line: String = Screens._skill_line(s5.state(c5)["attempts"], lvl5, Lessons.title_of(lvl5), _clock)
	ok(line.contains("Mastered") and line.contains("memory check: needs a refresher"), "parent row shows mastery and the memory-check status: " + line)
