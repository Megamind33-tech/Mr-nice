extends Node
var OUT := OS.get_environment("LG_SHOT_DIR") if OS.get_environment("LG_SHOT_DIR") != "" else "/tmp/lg-shots/"
var main: Node

func shot(name: String, wait := 0.6) -> void:
	await get_tree().create_timer(wait).timeout
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(OUT + name + ".png")
	print("shot ", name)

func _ready() -> void:
	DirAccess.make_dir_recursive_absolute(OUT)
	var s: Store = Game.store
	s.db = {"profiles": [], "events": {}, "pending": {}, "cursor": {}, "session": {}}
	var kid := s.create_child("Ada", "fox", "#d9744f")
	main = load("res://game/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await shot("01_profiles", 1.0)
	main._enter_town(kid["id"])
	await shot("02_town", 1.5)
	main.player.go_to(Vector3(-8.5, 0, -1.5))
	await shot("03_walking", 2.5)
	main._start_market()
	await shot("04_discover", 1.5)
	var m: MarketView = main.market
	m.model.go_step("learn"); m._show()
	await shot("05_learn_counting", 3.2)
	m.model.go_step("practise"); m._show()
	await shot("06_practise", 1.2)
	# wrong answer first -> gentle guidance
	var wrong: int = 0
	for o in m.model.act["options"]:
		if o != m.model.act["count"]:
			wrong = o
	m._on_answer(wrong, Button.new())
	await shot("07_gentle_guide", 0.8)
	var guard := 0
	while m.model.step == "practise" and guard < 20:
		guard += 1
		await get_tree().create_timer(0.1).timeout
		m._locked = false
		m._on_answer(m.model.act["count"], Button.new())
		await get_tree().create_timer(1.6).timeout
	print("step after practise: ", m.model.step)
	await shot("08_apply_start", 1.0)
	# fill the basket by tapping heaps
	for x in m.model.order:
		for i in x["n"]:
			for c in m._stage.get_children():
				for cc in c.get_children():
					if cc is StaticBody3D and cc.has_meta("heap") and cc.get_meta("heap") == x["fruit"]:
						m._apply_tap(cc)
						break
			await get_tree().create_timer(0.5).timeout
	await shot("09_apply_basket", 0.8)
	m._on_done()
	await shot("10_order_done", 0.6)
	await get_tree().create_timer(2.2).timeout
	await shot("11_master", 1.0)
	print("awards: ", Game.state()["awards"].keys())
	m.stop()
	# seed earlier evidence so the home shows more (test setup only)
	for i in 5:
		s.record_attempt(kid["id"], {"skillId": "count-1-5", "context": "practise", "expected": 4, "answer": 4, "correct": true, "hints": 0})
	s.record_attempt(kid["id"], {"skillId": "count-1-5", "context": "apply", "expected": 5, "answer": 5, "correct": true, "hints": 0})
	await get_tree().create_timer(0.5).timeout
	await shot("12_town_after", 1.0)
	main._enter_home()
	await shot("13_home", 2.0)
	main.player.go_to(HomeView.OFFSET + Vector3(-2.0, 0, -2.0))
	await shot("14_home_walk", 2.5)
	print("DONE")
	get_tree().quit()
