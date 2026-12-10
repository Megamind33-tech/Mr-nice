extends Node
## Rendering cost breakdown of the town (draw calls / primitives per group). Visual-check helper.
var main: Node
func measure(tag: String) -> void:
	for i in 3:
		await RenderingServer.frame_post_draw
	print("PERF %-22s draws=%4d prims=%7d objs=%4d" % [tag, Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME), Performance.get_monitor(Performance.RENDER_TOTAL_OBJECTS_IN_FRAME)])
func _ready() -> void:
	Game.store.db = {"profiles": [], "events": {}, "pending": {}, "cursor": {}, "session": {}}
	var kid := Game.store.create_child("Ada", "fox", "#d9744f")
	main = load("res://game/main.tscn").instantiate()
	add_child(main)
	await get_tree().create_timer(0.5).timeout
	main._enter_town(kid["id"])
	await get_tree().create_timer(1.0).timeout
	await measure("all")
	var sun: DirectionalLight3D = main.town.get_node("Sun")
	sun.shadow_enabled = false
	await measure("no shadows")
	sun.shadow_enabled = true
	main.town_play.visible = false
	await measure("no town_play")
	main.town_play.visible = true
	main.town.get_node("Static").visible = false
	await measure("no static")
	main.town.get_node("Static").visible = true
	main.town._dynamic.visible = false
	await measure("no dynamic")
	main.town._dynamic.visible = true
	print("static children=", main.town.get_node("Static").get_child_count(), " dynamic meshes=", main.town._dynamic.find_children("*", "MeshInstance3D", true, false).size(), " play meshes=", main.town_play.find_children("*", "MeshInstance3D", true, false).size())
	get_tree().quit()
