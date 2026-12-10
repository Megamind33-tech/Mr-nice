extends SceneTree
## Renders picture icons from the project's own Blender models (godot/art/*.glb) into
## content-src/_art/<code>.png (the content build then copies them over the Twemoji file), replacing the third-party icon with the same code.
## Run: xvfb-run -a godot --path . --rendering-driver opengl3 --script res://tools/render_icons.gd
const ICONS := {
	"dog": ["1f436", true], "cat": ["1f431", true], "rabbit": ["1f430", true], "duck": ["1f986", true],
	"chicken": ["1f414", true], "frog": ["1f438", true], "butterfly": ["1f98b", true], "bee": ["1f41d", true],
	"bird": ["1f426", true], "ladybird": ["1f41e", true], "bear": ["1f43b", true], "fox": ["1f98a", true],
	"tree_a": ["1f333", false], "pine": ["1f332", false], "rock": ["1faa8", false], "bench": ["1fa91", false],
	"door": ["1f6aa", false], "window": ["1fa9f", false], "barrel": ["1f6e2", false],

	"art_icons/apple": ["1f34e", false],
	"art_icons/pear": ["1f350", false],
	"art_icons/orange": ["1f34a", false],
	"art_icons/banana": ["1f34c", false],
	"art_icons/cherries": ["1f352", false],
	"art_icons/strawberry": ["1f353", false],
	"art_icons/carrot": ["1f955", false],
	"art_icons/cupcake": ["1f9c1", false],
	"art_icons/cookie": ["1f36a", false],
	"art_icons/fish": ["1f41f", false],
	"art_icons/car": ["1f697", false],
	"art_icons/bus": ["1f68c", false],
	"art_icons/star": ["2b50", false],
	"art_icons/heart": ["2764", false],
	"art_icons/kite": ["1fa81", false],
	"art_icons/rocket": ["1f680", false],
	"art_icons/candle": ["1f56f", false],
	"art_icons/balloon": ["1f388", false],
	"art_icons/key": ["1f511", false],
	"art_icons/gift": ["1f381", false],
	"art_icons/tulip": ["1f337", false],
	"art_icons/football": ["26bd", false],
	"art_icons/bell": ["1f514", false],
	"art_icons/snowflake": ["2744", false],
	"art_icons/coin": ["1fa99", false],
	"art_icons/sunflower": ["1f33b", false],
	"art_icons/drop": ["1f4a7", false],
	"art_icons/moon": ["1f319", false],
	"art_icons/sun": ["2600", false],
	"art_icons/cake": ["1f370", false],
	"art_icons/egg": ["1f95a", false],
	"art_icons/lemon": ["1f34b", false],
	"art_icons/grapes": ["1f347", false],
	"art_icons/house": ["1f3e0", false],
	"art_icons/cow": ["1f42e", false],
	"art_icons/pig": ["1f437", false],
	"art_icons/mouse": ["1f42d", false],
}
const FLAT := ["star", "heart", "coin", "cookie", "moon", "kite", "snowflake", "sunflower"]
var PX := int(OS.get_environment("LG_ICON_PX")) if OS.get_environment("LG_ICON_PX") != "" else 192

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
		holder.rotation_degrees.y = 35.0 if ICONS[asset][1] else (6.0 if asset.get_file() in FLAT else 22.0)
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
		img.save_png((OS.get_environment("LG_ICON_OUT") + "/%s.png" % hex) if OS.get_environment("LG_ICON_OUT") != "" else ProjectSettings.globalize_path("res://").path_join("../content-src/_art/%s.png" % hex))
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
