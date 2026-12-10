extends SceneTree
## Renders picture icons from the project's own Blender models (godot/art/*.glb) into
## content/emoji/<code>.png, replacing the third-party icon with the same code.
## Run: xvfb-run -a godot --path . --rendering-driver opengl3 --script res://tools/render_icons.gd
const ICONS := {
	"dog": ["1f436", true], "cat": ["1f431", true], "rabbit": ["1f430", true], "duck": ["1f986", true],
	"chicken": ["1f414", true], "frog": ["1f438", true], "butterfly": ["1f98b", true], "bee": ["1f41d", true],
	"bird": ["1f426", true], "ladybird": ["1f41e", true], "bear": ["1f43b", true], "fox": ["1f98a", true],
	"tree_a": ["1f333", false], "pine": ["1f332", false], "rock": ["1faa8", false], "bench": ["1fa91", false],
	"door": ["1f6aa", false], "window": ["1fa9f", false], "barrel": ["1f6e2", false]
}
const PX := 192

func _init() -> void:
	await process_frame
	var vp := SubViewport.new()
	vp.size = Vector2i(PX * 2, PX * 2)
	vp.transparent_bg = true
	vp.own_world_3d = true
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(vp)
	var env := WorldEnvironment.new()
	env.environment = Environment.new()
	env.environment.background_mode = Environment.BG_CLEAR_COLOR
	env.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.environment.ambient_light_color = Color(1, 1, 1)
	env.environment.ambient_light_energy = 0.55
	vp.add_child(env)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-45, -30, 0)
	sun.light_energy = 1.15
	vp.add_child(sun)
	var cam := Camera3D.new()
	cam.projection = Camera3D.PROJECTION_ORTHOGONAL
	vp.add_child(cam)
	var done: Array = []
	for asset in ICONS:
		var holder := Node3D.new()
		vp.add_child(holder)
		if ICONS[asset][1]:
			Art.place_rig(holder, asset, Vector3.ZERO, 1.0, false)
		else:
			Art.place(holder, asset, Vector3.ZERO, 0.0, 1.0, false)
		holder.rotation_degrees.y = 35.0 if ICONS[asset][1] else 20.0
		var box := _aabb(holder)
		if box.size == Vector3.ZERO:
			push_error("no mesh for " + asset)
			holder.free()
			continue
		var c := box.get_center()
		var r := box.size.length() * 0.5
		cam.size = r * 1.75
		var up := 2.6 if asset in ["butterfly", "ladybird"] else 0.55
		cam.position = c + Vector3(0, r * up, r * 3.0)
		cam.look_at(c)
		for i in 4:
			await process_frame
		var img := vp.get_texture().get_image()
		img.resize(PX, PX, Image.INTERPOLATE_LANCZOS)
		var hex: String = ICONS[asset][0]
		img.save_png("res://content/emoji/%s.png" % hex)
		done.append(hex)
		holder.free()
	print("ICONS ", done.size(), " ", done)
	quit()

func _aabb(n: Node) -> AABB:
	var out := AABB()
	var first := true
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		var b: AABB = (mi as MeshInstance3D).global_transform * (mi as MeshInstance3D).get_aabb()
		out = b if first else out.merge(b)
		first = false
	return out
