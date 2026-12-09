extends Node
## Visual playthrough of the generated lessons in all 8 buildings (xvfb + software GL). Writes PNGs to $LG_SHOT_DIR.
var OUT := OS.get_environment("LG_SHOT_DIR") if OS.get_environment("LG_SHOT_DIR") != "" else "/tmp/lg-shots/"
var main: Node
var cid := ""

func shot(name: String, wait := 0.6) -> void:
	await get_tree().create_timer(wait).timeout
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(OUT + name + ".png")
	print("shot ", name)

func _ans(v: LessonView, right: bool) -> void:
	var m: LessonModel = v.model
	var idx: int = m.q["answer"] if right else (m.q["answer"] + 1) % m.q["options"].size()
	v._on_answer(idx, v._cards[idx])

func _master_maths(sid: String) -> void:
	for i in 5:
		Game.store.record_attempt(cid, {"skillId": sid, "context": "practise", "expected": 2, "answer": 2, "correct": true, "hints": 0, "layout": "row"})
	Game.store.record_attempt(cid, {"skillId": sid, "context": "apply", "expected": 3, "answer": 3, "correct": true, "hints": 0})

func _visit(building: String, track: String, tag: String, answer_some := false) -> void:
	var st := Game.state()
	main.town.refresh(st["attempts"], st["awards"])
	main._start_lesson(building)
	var v: LessonView = main.lesson
	v.model.set_track(track)
	v.model.skip_review = true
	v.model.open()
	v.model.go_step("learn"); v._show()
	await shot(tag + "_learn", 0.9)
	v.model.go_step("practise"); v._show()
	await shot(tag + "_practise", 0.9)
	if answer_some:
		while v.model.step == "practise":
			v._locked = false
			_ans(v, true)
			await get_tree().create_timer(1.4).timeout
		await shot(tag + "_challenge", 0.9)
	v.stop()

func _ready() -> void:
	DirAccess.make_dir_recursive_absolute(OUT)
	var s: Store = Game.store
	s.db = {"profiles": [], "events": {}, "pending": {}, "cursor": {}, "session": {}}
	var kid := s.create_child("Ada", "fox", "#d9744f")
	cid = kid["id"]
	_master_maths("count-1-3")
	_master_maths("count-1-5")
	main = load("res://game/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	main._enter_town(cid)
	await shot("C01_town", 1.5)
	for b in ["library", "garden", "bank", "workshop", "clocktower"]:
		for it in main.town.interactables:
			if it["id"] == b:
				main.player.go_to(it["approach"])
		await shot("C02_town_" + b, 3.2)
	await _visit("bank", "count-things", "C10_bank")
	await _visit("workshop", "shapes", "C11_shapes")
	await _visit("clocktower", "time", "C12_clock")
	await _visit("library", "letters", "C13_letters", true)
	await _visit("garden", "animals", "C14_animals")
	await _visit("museum", "history", "C15_history")
	await _visit("clinic", "health", "C16_health")
	await _visit("studio", "colours", "C17_colours")
	# topics picker + wonder wall with some badges
	main._start_lesson("library")
	main.lesson._topics_screen()
	await shot("C20_topics", 0.8)
	main.lesson.stop()
	var tl: Array = Content.track("colours")["levels"]
	for i in 12:
		for j in 5:
			Game.store.record_attempt(cid, {"skillId": tl[i]["id"], "context": "practise", "expected": 1, "answer": 1, "correct": true, "hints": 0, "layout": "k%d" % j})
		Game.store.record_attempt(cid, {"skillId": tl[i]["id"], "context": "apply", "expected": 1, "answer": 1, "correct": true, "hints": 0, "layout": "c"})
	main._enter_home()
	await shot("C21_home_badges", 2.2)
	print("DONE")
	get_tree().quit()
