extends Node3D
## Close-up line-up of the Blender props and animals (visual check only).
func _ready():
	var t := Town.new(); add_child(t)
	var i := 0
	for k in ["dog", "cat", "rabbit", "duck", "chicken", "frog"]:
		Art.place_rig(self, k, Vector3(-5 + i * 2.0, 0, 9), 1.25).rotation_degrees.y = 20
		i += 1
	i = 0
	for k in ["butterfly", "bee", "bird", "ladybird"]:
		Art.place_rig(self, k, Vector3(-3 + i * 2.0, 2.2, 9), 1.6).rotation_degrees.y = 20
		i += 1
	Art.place(self, "barrel", Vector3(-6.5, 0, 7)); Art.place(self, "flowerpot", Vector3(6, 0, 8))
	var c := Camera3D.new(); c.position = Vector3(0, 2.4, 15.5); c.rotation_degrees = Vector3(-10, 0, 0); c.fov = 50; add_child(c)
	await get_tree().create_timer(0.5).timeout
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(OS.get_environment("LG_SHOT_DIR") + "zoo.png"); get_tree().quit()
