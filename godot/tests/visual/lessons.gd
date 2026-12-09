extends Node
## Visual playthrough of Art Studio, Museum and Clinic (xvfb + software GL). Writes PNGs to $LG_SHOT_DIR.
var OUT := OS.get_environment("LG_SHOT_DIR") if OS.get_environment("LG_SHOT_DIR") != "" else "/tmp/lg-shots/"
var main: Node

func shot(name: String, wait := 0.6) -> void:
	await get_tree().create_timer(wait).timeout
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(OUT + name + ".png")
	print("shot ", name)

func _ans(v: LessonView, right: bool) -> void:
	var m: LessonModel = v.model
	var idx: int = m.q["answer"] if right else (m.q["answer"] + 1) % m.q["options"].size()
	v._on_answer(idx, v._cards[idx])

func _ready() -> void:
	DirAccess.make_dir_recursive_absolute(OUT)
	var s: Store = Game.store
	s.db = {"profiles": [], "events": {}, "pending": {}, "cursor": {}, "session": {}}
	var kid := s.create_child("Ada", "fox", "#d9744f")
	var cid: String = kid["id"]
	main = load("res://game/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	main._enter_town(cid)
	await shot("L01_town", 1.5)
	main.player.go_to(Vector3(14.5, 0, 12.0))
	await shot("L02_town_studio", 3.0)
	main._start_lesson("studio")
	var v: LessonView = main.lesson
	await shot("L03_discover", 1.8)
	v.model.go_step("learn"); v._show()
	await shot("L04_learn", 1.0)
	v.model.go_step("practise"); v._show()
	await shot("L05_practise", 1.0)
	_ans(v, false)
	await shot("L06_practise_wrong", 0.8)
	v._locked = false
	while v.model.step == "practise":
		v._locked = false
		_ans(v, true)
		await get_tree().create_timer(1.5).timeout
	await shot("L07_paint_mission", 0.8)
	var asks: Array = v.model.mission["asks"]
	for a in asks:
		v._canvas.fills[a["region"]] = a["color"]
	v._canvas.fills["wall"] = "yellow"
	v._canvas.queue_redraw()
	await shot("L08_paint_done", 0.6)
	var r := v.model.submit_paint(v._canvas.fills)
	Game.store.save_creation(cid, {"kind": "painting", "title": "Red, blue and yellow", "fills": v._canvas.fills.duplicate()})
	v._mission_done(r)
	await shot("L09_master", 2.4)
	v._art_screen("drawing")
	v._canvas.strokes = [{"c": "red", "w": 9, "p": [[60, 220], [90, 120], [130, 200], [170, 110], [210, 210]]}, {"c": "blue", "w": 14, "p": [[240, 90], [300, 80], [340, 130], [310, 200], [250, 190], [240, 90]]}]
	v._canvas.queue_redraw()
	await shot("L10_draw", 0.8)
	Game.store.save_creation(cid, {"kind": "drawing", "title": "My drawing", "strokes": v._canvas.strokes.duplicate(true)})
	v.stop()
	# museum: pretend counting to 3 is mastered (test setup only)
	for i in 5:
		Game.store.record_attempt(cid, {"skillId": "count-1-3", "context": "practise", "expected": 2, "answer": 2, "correct": true, "hints": 0, "layout": "row"})
	Game.store.record_attempt(cid, {"skillId": "count-1-3", "context": "apply", "expected": 3, "answer": 3, "correct": true, "hints": 0})
	main.town.refresh(Game.state()["attempts"], Game.state()["awards"])
	main._start_lesson("museum")
	v.model.go_step("learn"); v._show()
	await shot("L11_museum_learn", 1.0)
	v.model.go_step("practise"); v._show()
	await shot("L12_museum_practise", 0.8)
	while v.model.step == "practise":
		v._locked = false
		_ans(v, true)
		await get_tree().create_timer(1.5).timeout
	await shot("L13_pick", 0.8)
	var good: Array = v.model.mission["good"]
	for id in good:
		v._cards[id].pressed.emit()
	await shot("L14_pick_selected", 0.6)
	v.stop()
	# clinic missions (pick first, order second)
	for sid in ["col-primary"]:
		for i in 5:
			Game.store.record_attempt(cid, {"skillId": sid, "context": "practise", "expected": 1, "answer": 1, "correct": true, "hints": 0, "layout": "k%d" % i})
		Game.store.record_attempt(cid, {"skillId": sid, "context": "apply", "expected": 2, "answer": 2, "correct": true, "hints": 0})
	main.town.refresh(Game.state()["attempts"], Game.state()["awards"])
	main._start_lesson("clinic")
	v.model.go_step("learn"); v._show()
	v.model.go_step("practise"); v._show()
	await shot("L15_clinic_practise", 0.8)
	while v.model.step == "practise":
		v._locked = false
		_ans(v, true)
		await get_tree().create_timer(1.5).timeout
	await shot("L16_pick_clinic", 0.8)
	v.stop()
	await shot("L18_town_after", 1.2)
	main.player.go_to(Vector3(-17.0, 0, -3.0))
	await shot("L19_clinic_town", 3.5)
	main._enter_home()
	await shot("L20_home", 2.0)
	print("DONE")
	get_tree().quit()
