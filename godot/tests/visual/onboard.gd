extends Node
## First launch on a phone: no players yet -> make a player -> town.
var OUT := OS.get_environment("LG_SHOT_DIR") if OS.get_environment("LG_SHOT_DIR") != "" else "/tmp/lg-shots/"
var main: Node

func shot(name: String, wait := 0.6) -> void:
	await get_tree().create_timer(wait).timeout
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(OUT + name + ".png")
	print("shot ", name)

func _find_button(n: Node, text: String) -> Button:
	if n is Button and n.visible and (n as Button).text.contains(text):
		return n
	for c in n.get_children():
		var b := _find_button(c, text)
		if b != null:
			return b
	return null

func press(text: String) -> void:
	var b := _find_button(get_tree().root, text)
	if b == null:
		push_error("NO BUTTON " + text)
		print("FAIL missing button ", text)
		return
	b.pressed.emit()
	await get_tree().process_frame

func _ready() -> void:
	DirAccess.make_dir_recursive_absolute(OUT)
	Game.store.db = {"profiles": [], "events": {}, "pending": {}, "cursor": {}, "session": {}}
	main = load("res://game/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	await shot("O1_first_launch", 1.0)
	await press("Make my player")
	await shot("O2_gate", 0.4)
	var sum: int = main.screens._gate["sum"]
	await press(str(sum))
	await shot("O3_new_player_empty", 0.4)
	await press("Let's play")
	await shot("O4_name_needed", 0.4)
	main.screens._draft_name = "Mia"
	main.screens.show_new_player()
	await shot("O5_new_player_named", 0.4)
	await press("Let's play")
	await shot("O6_town", 2.0)
	print("profiles=", Game.store.profiles().size())
	var tp: TownPlay = main.town_play
	var areas: Array = tp.find_children("*", "Area3D", true, false)
	var kinds := {}
	for a in areas:
		kinds[a.get_meta("kind")] = kinds.get(a.get_meta("kind"), 0) + 1
	print("play areas: ", kinds)
	for a in areas:
		if a.get_meta("kind") == "balloon" and a.get_meta("index") < 2:
			tp.tap(a)
	await shot("O7_balloons", 0.25)
	for a in areas:
		if a.get_meta("kind") == "critter" and a.get_meta("animal") == "dog":
			print("dog tapped ", tp.tap(a))
	await shot("O8_dog", 0.3)
	tp.tap(areas.filter(func(a): return a.get_meta("kind") == "fountain")[0])
	await shot("O9_fountain", 0.5)
	for a in areas:
		if a.get_meta("kind") == "balloon":
			tp.tap(a)
	print("popped=", tp._popped)
	# real tap path through Main: click where a balloon is on screen
	await get_tree().create_timer(7.0).timeout
	var b: Node3D = tp._balloons[0]["node"]
	var cam := get_viewport().get_camera_3d()
	var sp := cam.unproject_position(b.global_position)
	var ev := InputEventMouseButton.new()
	ev.button_index = MOUSE_BUTTON_LEFT
	ev.pressed = true
	ev.position = sp
	main._unhandled_input(ev)
	print("tap via screen popped=", tp._popped, " at ", sp)
	var ball: RigidBody3D = tp._balls[0]
	var y0 := ball.global_position
	for a in tp.find_children("*", "Area3D", true, false):
		if a.get_meta("kind") == "ball":
			tp.tap(a)
			break
	await shot("O9b_kick", 0.35)
	print("PERF draw_calls=", Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME),
		" objects=", Performance.get_monitor(Performance.RENDER_TOTAL_OBJECTS_IN_FRAME),
		" prims=", Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME),
		" vram_MB=", Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED) / 1048576.0,
		" static_MB=", Performance.get_monitor(Performance.MEMORY_STATIC) / 1048576.0)
	await get_tree().create_timer(1.5).timeout
	print("ball moved ", y0.distance_to(ball.global_position))
	main._start_lesson("studio")
	await shot("O10_studio", 1.2)
	main.lesson._art_screen("drawing")
	await shot("O11_draw", 0.6)
	main.lesson._show()
	main._on_back() if false else null
	main.screens.show_parent()
	await shot("O12_parent", 0.6)
	get_tree().quit()
