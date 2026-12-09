extends Node
## Visual check of the lesson memory check and the parent report rows.
var OUT := OS.get_environment("LG_SHOT_DIR") if OS.get_environment("LG_SHOT_DIR") != "" else "/tmp/lg-shots/"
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
	var cid: String = kid["id"]
	var old := int(Time.get_unix_time_from_system() * 1000.0) - 3 * 86_400_000
	var t := old
	for i in 5:
		t += 1000
		s.db["events"][cid].append({"id": "a%d" % i, "type": "attempt", "childId": cid, "ts": t, "skillId": "col-primary", "context": "practise", "expected": 1, "answer": 1, "correct": true, "hints": 0, "layout": "k%d" % i})
	s.db["events"][cid].append({"id": "ap", "type": "attempt", "childId": cid, "ts": t + 1000, "skillId": "col-primary", "context": "apply", "expected": 2, "answer": 2, "correct": true, "hints": 0, "layout": "paint"})
	var main = load("res://game/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	main._enter_town(cid)
	main._start_lesson("studio")
	await shot("R01_review", 1.2)
	main.lesson.stop()
	main.screens.show_parent()
	await shot("R02_parent", 1.0)
	print("DONE")
	get_tree().quit()
