class_name Town
extends Node3D
## Maths Town: a walkable 3D plaza. Static scenery is built once; buildings/gates depend on what the child
## has unlocked and are rebuilt by refresh().

var interactables: Array = []        # [{id, label, approach: Vector3, hint: String, node: Area3D}]
var marigold: Node3D
var tray: Node3D                      # counter anchor for the fruit journey
var market_cam := {}
var home_door := Vector3.ZERO
var spawn := Vector3(0, 0, 8)
var _dynamic: Node3D
var _water: StandardMaterial3D
var _markers: Array = []
var _clouds: Array = []
var _t := 0.0

const PLAZA_R := 17.0

func _ready() -> void:
	_build_environment()
	_build_static()

# ---------------------------------------------------------------- environment
func _build_environment() -> void:
	var we := WorldEnvironment.new()
	var env := Environment.new()
	var sky := Sky.new()
	var sm := ProceduralSkyMaterial.new()
	sm.sky_top_color = Color("4f8fd8")
	sm.sky_horizon_color = Color("cfe6f2")
	sm.ground_horizon_color = Color("cfe6f2")
	sm.ground_bottom_color = Color("8fb07a")
	sm.sun_angle_max = 30.0
	sm.sky_curve = 0.18
	sky.sky_material = sm
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.38
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 0.82
	env.fog_enabled = true
	env.fog_light_color = Color("d6e8ef")
	env.fog_density = 0.0045
	env.fog_sky_affect = 0.0
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.08
	we.environment = env
	add_child(we)
	var sun := DirectionalLight3D.new()
	sun.name = "Sun"
	sun.light_color = Color("fff0d2")
	sun.light_energy = 0.95
	sun.rotation_degrees = Vector3(-48, -35, 0)
	sun.shadow_enabled = true
	sun.shadow_bias = 0.04
	sun.shadow_normal_bias = 1.2
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance = 55.0
	add_child(sun)

# ---------------------------------------------------------------- static world
func _build_static() -> void:
	var s := Node3D.new()
	s.name = "Static"
	add_child(s)
	var rng := RandomNumberGenerator.new()
	rng.seed = 2024
	# ground
	B.cyl(s, PLAZA_R, PLAZA_R + 0.3, 0.3, Mats.get_mat("cobble"), Vector3(0, -0.15, 0), Vector3.ZERO, 48)
	B.cyl(s, 90, 90, 0.2, Mats.get_mat("grass"), Vector3(0, -0.32, 0), Vector3.ZERO, 48)
	B.solid_box(s, Vector3(200, 1, 200), Vector3(0, -0.6, 0))
	for i in 16:                                            # rolling hills close the horizon
		var a := i * TAU / 16.0 + rng.randf() * 0.2
		var r := rng.randf_range(62, 74)
		B.sphere(s, rng.randf_range(10, 18), Mats.get_mat("hill"), Vector3(cos(a) * r, -4, sin(a) * r), Vector3(1.4, 0.7, 1.4), 16)
	Props.fountain(s)
	_water = Mats.get_mat("water")
	# benches & lamps around the fountain / plaza
	for i in 4:
		var a := i * TAU / 4.0 + PI / 4.0
		Props.bench(s, Vector3(cos(a) * 6.2, 0, sin(a) * 6.2), -rad_to_deg(a) + 90.0 + 180.0)
	for i in 8:
		var a := i * TAU / 8.0 + PI / 8.0
		Props.lamp_post(s, Vector3(cos(a) * 14.2, 0, sin(a) * 14.2))
	# trees outside the plaza
	var placed := 0
	var guard := 0
	while placed < 26 and guard < 400:
		guard += 1
		var a := rng.randf() * TAU
		var r := rng.randf_range(20.5, 52)
		var p := Vector3(cos(a) * r, 0, sin(a) * r)
		if _near_building(p, 6.5):
			continue
		Props.tree(s, p, rng.randf_range(0.9, 1.7), rng.randi())
		B.solid_cyl(s, 0.4, 3, p + Vector3(0, 1.5, 0))
		placed += 1
	_flowers(s, rng)
	# invisible fence so little explorers stay in town
	for i in 28:
		var a := i * TAU / 28.0
		B.solid_box(s, Vector3(7.2, 6, 1.0), Vector3(cos(a) * 27.5, 3, sin(a) * 27.5), -rad_to_deg(a) + 90.0)
	# decorative stepping-stone path from spawn to fountain
	for i in 5:
		B.cyl(s, 0.5, 0.5, 0.04, Mats.get_mat("stone"), Vector3(0.3 * sin(i * 1.3), 0.02, 7.2 - i * 0.9), Vector3.ZERO, 12)
	# clouds
	for i in 7:
		var c := Node3D.new()
		var a := rng.randf() * TAU
		c.position = Vector3(cos(a) * 60, rng.randf_range(34, 48), sin(a) * 60)
		add_child(c)
		for k in 4:
			var m := B.sphere(c, rng.randf_range(5, 9), Mats.get_mat("cloud"), Vector3(k * 6 - 9, rng.randf_range(-1, 1), rng.randf_range(-2, 2)), Vector3(1.4, 0.55, 1.0), 12)
			m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			m.set_meta("no_batch", true)
		_clouds.append(c)
	Batcher.bake(s)
	_dynamic = Node3D.new()
	_dynamic.name = "Dynamic"
	add_child(_dynamic)

func _flowers(parent: Node3D, rng: RandomNumberGenerator) -> void:
	var heads := MultiMesh.new()
	heads.transform_format = MultiMesh.TRANSFORM_3D
	heads.use_colors = true
	var sm := SphereMesh.new()
	sm.radius = 0.1
	sm.height = 0.14
	sm.radial_segments = 8
	sm.rings = 4
	heads.mesh = sm
	var stems := MultiMesh.new()
	stems.transform_format = MultiMesh.TRANSFORM_3D
	var cm := CylinderMesh.new()
	cm.top_radius = 0.012
	cm.bottom_radius = 0.015
	cm.height = 0.3
	cm.radial_segments = 4
	cm.rings = 1
	stems.mesh = cm
	var n := 260
	heads.instance_count = n
	stems.instance_count = n
	var cols := [Color("f4c94a"), Color("f0a3a0"), Color("ffffff"), Color("c38bd4"), Color("ff8a65")]
	for i in n:
		var a := rng.randf() * TAU
		var r := rng.randf_range(18.0, 26.0)
		if rng.randf() < 0.35:
			r = rng.randf_range(2.0, 3.0) + 17.0
		var p := Vector3(cos(a) * r, 0, sin(a) * r)
		if _near_building(p, 5.0):
			p.y = -5.0   # hide instances that would clip buildings
		heads.set_instance_transform(i, Transform3D(Basis(), p + Vector3(0, 0.3, 0)))
		heads.set_instance_color(i, cols[rng.randi() % cols.size()])
		stems.set_instance_transform(i, Transform3D(Basis(), p + Vector3(0, 0.15, 0)))
	var hm := StandardMaterial3D.new()
	hm.vertex_color_use_as_albedo = true
	hm.roughness = 0.6
	var hi := MultiMeshInstance3D.new()
	hi.multimesh = heads
	hi.material_override = hm
	parent.add_child(hi)
	var si := MultiMeshInstance3D.new()
	si.multimesh = stems
	si.material_override = Mats.get_mat("leaf")
	parent.add_child(si)

const SPOTS := {
	"market": Vector3(-10.5, 0, -7.5), "home": Vector3(11.5, 0, -8.5),
	"clocktower": Vector3(0, 0, -19), "bank": Vector3(-17, 0, 3), "workshop": Vector3(17.5, 0, 4),
	"library": Vector3(-19, 0, 15), "garden": Vector3(-7, 0, 22.5), "museum": Vector3(7, 0, 22.5), "studio": Vector3(19, 0, 15), "clinic": Vector3(-22.5, 0, -5.5),
}

func _near_building(p: Vector3, d: float) -> bool:
	for k in SPOTS:
		if Vector2(p.x, p.z).distance_to(Vector2(SPOTS[k].x, SPOTS[k].z)) < d + 3.0:
			return true
	return Vector2(p.x, p.z).distance_to(Vector2(0, 7.5)) < 3.0

static func yaw_to_center(p: Vector3) -> float:
	return rad_to_deg(atan2(-p.x, -p.z))

# ---------------------------------------------------------------- dynamic world
## Rebuild buildings/gates for the child's current progress.
func refresh(attempts: Array, awards: Dictionary) -> void:
	for c in _dynamic.get_children():
		c.queue_free()
	interactables.clear()
	_markers.clear()
	var ws := WorldRules.status(attempts)
	_build_market(ws)
	_build_home(awards)
	for bid in Lessons.ORDER:
		var bs := Lessons.building_status(attempts, bid)
		match bid:
			"clocktower":
				_build_tower(bs)
			"bank":
				_build_bank(bs)
			"workshop":
				_build_workshop(bs)
			_:
				_build_lesson_building(bs)

func _spot_node(id: String, extra_yaw := 0.0) -> Node3D:
	var n := Node3D.new()
	n.name = id
	n.position = SPOTS[id]
	n.rotation_degrees.y = yaw_to_center(SPOTS[id]) + extra_yaw
	_dynamic.add_child(n)
	return n

func _add_interactable(id: String, label: String, node: Node3D, size: Vector3, local_center: Vector3, local_approach: Vector3, hint: String) -> void:
	var a := Area3D.new()
	a.collision_layer = 4
	a.collision_mask = 0
	a.set_meta("id", id)
	var cs := CollisionShape3D.new()
	var sh := BoxShape3D.new()
	sh.size = size
	cs.shape = sh
	a.add_child(cs)
	a.position = local_center
	node.add_child(a)
	interactables.append({"id": id, "label": label, "approach": node.to_global(local_approach), "hint": hint, "node": a})

func _marker(node: Node3D, pos: Vector3) -> void:
	var m := Node3D.new()
	m.position = pos
	node.add_child(m)
	B.cyl(m, 0.0, 0.32, 0.55, Mats.get_mat("marker"), Vector3.ZERO, Vector3(180, 0, 0), 4).set_meta("no_batch", true)
	B.cyl(m, 0.14, 0.14, 0.3, Mats.get_mat("marker"), Vector3(0, 0.42, 0), Vector3.ZERO, 4).set_meta("no_batch", true)
	_markers.append(m)

func _sign(parent: Node3D, text: String, pos: Vector3, w: float, size_px := 0.012) -> void:
	B.box(parent, Vector3(w, 0.55, 0.1), Mats.get_mat("wood"), pos)
	B.label(parent, text, size_px, pos + Vector3(0, 0, 0.07), Color("2b2140"))
	B.label(parent, text, size_px, pos + Vector3(0, 0, -0.07), Color("2b2140"), 0, Vector3(0, 180, 0))

func _house_box(parent: Node3D, w: float, h: float, d: float, wall: String, roof: String) -> void:
	B.box(parent, Vector3(w + 0.3, 0.3, d + 0.3), Mats.get_mat("stone"), Vector3(0, 0.15, 0))
	B.box(parent, Vector3(w, h, d), Mats.get_mat(wall), Vector3(0, h / 2.0 + 0.1, 0))
	B.roof(parent, w + 1.2, d + 1.4, d * 0.42, Mats.get_mat(roof), Vector3(0, h + 0.1, 0))
	B.box(parent, Vector3(0.7, 1.8, 0.7), Mats.get_mat("stone"), Vector3(w * 0.28, h + d * 0.3, -d * 0.12))
	B.solid_box(parent, Vector3(w, h + 1.5, d), Vector3(0, (h + 1.5) / 2.0, 0))

func _door(parent: Node3D, z: float, w := 1.2, h := 2.1) -> void:
	B.box(parent, Vector3(w + 0.3, h + 0.2, 0.12), Mats.get_mat("stone"), Vector3(0, h / 2.0 + 0.2, z))
	B.box(parent, Vector3(w, h, 0.16), Mats.get_mat("wood_dark"), Vector3(0, h / 2.0 + 0.2, z + 0.04))
	B.sphere(parent, 0.06, Mats.get_mat("gold"), Vector3(w * 0.32, 1.2, z + 0.15), Vector3.ONE, 8)

func _windows(parent: Node3D, xs: Array, z: float, y := 1.9) -> void:
	for x in xs:
		B.box(parent, Vector3(1.1, 1.0, 0.1), Mats.get_mat("wood"), Vector3(x, y, z))
		B.box(parent, Vector3(0.9, 0.8, 0.12), Mats.get_mat("window_glow"), Vector3(x, y, z + 0.01))
		B.box(parent, Vector3(0.06, 0.8, 0.14), Mats.get_mat("wood"), Vector3(x, y, z + 0.02))
		B.box(parent, Vector3(0.9, 0.06, 0.14), Mats.get_mat("wood"), Vector3(x, y, z + 0.02))
		B.box(parent, Vector3(1.3, 0.1, 0.25), Mats.get_mat("wood"), Vector3(x, y - 0.55, z + 0.1))

func _padlock(parent: Node3D, pos: Vector3) -> void:
	B.box(parent, Vector3(0.5, 0.4, 0.2), Mats.get_mat("gold"), pos)
	B.torus(parent, 0.11, 0.17, Mats.get_mat("gold"), pos + Vector3(0, 0.28, 0), Vector3(90, 0, 0))

func _scaffold(parent: Node3D, w: float, h: float, z: float) -> void:
	var wood := Mats.get_mat("wood")
	for x in [-w / 2.0, w / 2.0]:
		B.cyl(parent, 0.07, 0.07, h, wood, Vector3(x, h / 2.0, z), Vector3.ZERO, 6)
	for y in [1.2, 2.6]:
		B.box(parent, Vector3(w, 0.08, 0.08), wood, Vector3(0, y, z))
		B.box(parent, Vector3(w * 0.9, 0.06, 0.6), wood, Vector3(0, y - 0.1, z - 0.2))
	B.box(parent, Vector3(0.1, h, 0.1), wood, Vector3(0, h / 2.0, z), Vector3(0, 0, 0))

func _status_text(parent: Node3D, b: Dictionary, pos: Vector3) -> void:
	if not b["unlocked"]:
		B.label(parent, "Locked", 0.008, pos, Color("a1122a"), 0)

# ---- Fruit market (the playable building) ------------------------------------------------
func _build_market(ws: Array) -> void:
	var n := _spot_node("market")
	var wood := Mats.get_mat("wood")
	var dark := Mats.get_mat("wood_dark")
	# floor & posts
	B.box(n, Vector3(8.0, 0.2, 5.2), dark, Vector3(0, 0.1, 0))
	for x in [-3.7, 3.7]:
		for z in [-2.3, 2.3]:
			B.cyl(n, 0.11, 0.13, 3.3, wood, Vector3(x, 1.85, z), Vector3.ZERO, 10)
	B.box(n, Vector3(8.0, 3.0, 0.2), wood, Vector3(0, 1.7, -2.45))             # back wall
	B.box(n, Vector3(0.2, 3.0, 4.8), wood, Vector3(-3.9, 1.7, 0))
	B.box(n, Vector3(0.2, 3.0, 4.8), wood, Vector3(3.9, 1.7, 0))
	# striped awning (sloping)
	var aw := Node3D.new()
	aw.position = Vector3(0, 3.5, 0.6)
	aw.rotation_degrees.x = 14
	n.add_child(aw)
	for i in 10:
		B.box(aw, Vector3(0.84, 0.1, 5.6), Mats.get_mat("awning_red" if i % 2 == 0 else "awning_cream"), Vector3(-4.0 + i * 0.84 + 0.42, 0, 0))
	for i in 10:
		B.cyl(aw, 0.42, 0.42, 0.1, Mats.get_mat("awning_red" if i % 2 == 0 else "awning_cream"), Vector3(-4.0 + i * 0.84 + 0.42, -0.02, 2.8), Vector3(0, 0, 90), 10).scale.y = 0.84 / 0.84
	# counter
	B.box(n, Vector3(6.4, 1.0, 1.2), wood, Vector3(0, 0.7, 0.9))
	B.box(n, Vector3(6.6, 0.12, 1.4), Mats.get_mat("wood_dark"), Vector3(0, 1.26, 0.9))
	tray = Node3D.new()
	tray.name = "Tray"
	tray.position = Vector3(0, 1.32, 0.95)
	n.add_child(tray)
	# crates with fruit
	Props.crate(n, Vector3(-3.0, 0.2, 2.3), "apple")
	Props.crate(n, Vector3(-1.9, 0.2, 2.5), "orange")
	Props.crate(n, Vector3(2.0, 0.2, 2.5), "pear")
	Props.crate(n, Vector3(3.0, 0.2, 2.3), "strawberry")
	# shelves with fruit on the back wall
	B.box(n, Vector3(6.0, 0.1, 0.5), wood, Vector3(0, 2.2, -2.15))
	for i in 5:
		var f := Props.fruit(["apple", "pear", "orange", "strawberry", "apple"][i])
		f.position = Vector3(-2.4 + i * 1.2, 2.25, -2.15)
		n.add_child(f)
	_sign(n, "Mrs Marigold's Fruit Market", Vector3(0, 3.95, 2.95), 5.8, 0.011)
	# hanging lanterns
	for x in [-3.2, 3.2]:
		B.cyl(n, 0.01, 0.01, 0.5, Mats.get_mat("black"), Vector3(x, 3.15, 2.7), Vector3.ZERO, 4)
		B.sphere(n, 0.16, Mats.get_mat("lamp_glow"), Vector3(x, 2.8, 2.7), Vector3(1, 1.2, 1), 10)
	B.solid_box(n, Vector3(8, 3, 1.4), Vector3(0, 1.5, 1.0))
	B.solid_box(n, Vector3(8, 3, 0.4), Vector3(0, 1.5, -2.4))
	B.solid_box(n, Vector3(0.4, 3, 5), Vector3(-3.9, 1.5, 0))
	B.solid_box(n, Vector3(0.4, 3, 5), Vector3(3.9, 1.5, 0))
	Batcher.bake(n)
	marigold = Props.marigold()
	marigold.position = Vector3(0, 0.2, -0.45)
	marigold.scale = Vector3.ONE * 1.25
	n.add_child(marigold)
	_marker(n, Vector3(0, 5.2, 2.9))
	_add_interactable("market", "Fruit Market", n, Vector3(8, 4, 5), Vector3(0, 2, 1.2), Vector3(0, 0, 4.6), "")
	var front := n.global_transform.basis.z
	market_cam = {"pos": n.to_global(Vector3(0.0, 2.35, 6.4)), "look": n.to_global(Vector3(0, 1.6, 0.4)), "tray": tray}

# ---- The child's home ------------------------------------------------------------------
func _build_home(awards: Dictionary) -> void:
	var n := _spot_node("home")
	_house_box(n, 7.0, 3.6, 5.6, "plaster", "roof")
	_door(n, 2.8, 1.3, 2.3)
	_windows(n, [-2.2, 2.2], 2.82, 2.1)
	_sign(n, "My Home", Vector3(0, 3.35, 3.05), 2.4, 0.013)
	# garden: fence, flower beds, mailbox
	for i in 9:
		var x := -4.2 + i * 1.05
		B.box(n, Vector3(0.12, 0.8, 0.12), Mats.get_mat("wood"), Vector3(x, 0.4, 5.3))
		if i < 8:
			B.box(n, Vector3(1.0, 0.08, 0.06), Mats.get_mat("wood"), Vector3(x + 0.52, 0.55, 5.3))
	B.solid_box(n, Vector3(9.4, 1, 0.3), Vector3(0, 0.5, 5.3))
	for x in [-3.0, 3.0]:
		B.box(n, Vector3(1.8, 0.3, 0.8), Mats.get_mat("trunk"), Vector3(x, 0.15, 3.7))
		for i in 5:
			B.sphere(n, 0.12, Mats.tinted("leaf", ["#f4c94a", "#f0a3a0", "#ffffff", "#c38bd4", "#ff8a65"][i]), Vector3(x - 0.7 + i * 0.35, 0.45, 3.7), Vector3.ONE, 8)
	Batcher.bake(n)
	# apple tree: grows when the child has earned it (a real, evidence-based reward)
	var tpos := Vector3(-6.2, 0, 1.0)
	if awards.has("garden-apple-tree"):
		var t := Props.tree(n, tpos, 1.15, 99)
		for i in 7:
			var a := i * 0.9
			B.sphere(t, 0.14, Mats.get_mat("apple"), Vector3(cos(a) * 1.3, 2.7 + sin(a * 2.0) * 0.5, sin(a) * 1.3), Vector3.ONE, 10)
		B.solid_cyl(n, 0.4, 3, tpos + Vector3(0, 1.5, 0))
	else:
		B.cyl(n, 0.7, 0.8, 0.12, Mats.get_mat("trunk"), tpos + Vector3(0, 0.06, 0), Vector3.ZERO, 14)
		B.cyl(n, 0.0, 0.07, 0.25, Mats.get_mat("leaf"), tpos + Vector3(0, 0.25, 0), Vector3.ZERO, 6)
		B.label(n, "A tree will grow here", 0.007, tpos + Vector3(0, 0.9, 0), Color("14625f"), 4, Vector3.ZERO, true)
	_marker(n, Vector3(0, 5.6, 3.0))
	_add_interactable("home", "My Home", n, Vector3(7, 4, 5), Vector3(0, 2, 2.6), Vector3(0, 0, 5.6), "")
	home_door = n.to_global(Vector3(0, 0, 4.2))

# ---- Other Maths Town buildings (locked / under construction) -------------------------------
func _build_tower(b: Dictionary) -> void:
	var n := _spot_node("clocktower")
	B.box(n, Vector3(5.0, 0.4, 5.0), Mats.get_mat("stone"), Vector3(0, 0.2, 0))
	B.box(n, Vector3(3.6, 9.0, 3.6), Mats.get_mat("stone"), Vector3(0, 4.9, 0))
	B.box(n, Vector3(4.2, 0.5, 4.2), Mats.get_mat("stone"), Vector3(0, 9.6, 0))
	B.box(n, Vector3(3.0, 2.4, 3.0), Mats.get_mat("plaster"), Vector3(0, 11.0, 0))
	B.cyl(n, 0.0, 2.5, 3.0, Mats.get_mat("roof_blue"), Vector3(0, 13.7, 0), Vector3.ZERO, 4)
	B.cyl(n, 1.0, 1.0, 0.12, Mats.get_mat("white"), Vector3(0, 11.0, 1.55), Vector3(90, 0, 0), 28)
	for i in 12:
		var a := i * TAU / 12.0
		B.box(n, Vector3(0.08, 0.2 if i % 3 == 0 else 0.1, 0.05), Mats.get_mat("black"), Vector3(sin(a) * 0.82, 11.0 + cos(a) * 0.82, 1.62), Vector3(0, 0, -rad_to_deg(a)))
	B.box(n, Vector3(0.07, 0.55, 0.05), Mats.get_mat("black"), Vector3(0, 11.25, 1.64))
	B.box(n, Vector3(0.5, 0.07, 0.05), Mats.get_mat("black"), Vector3(0.2, 11.0, 1.66))
	B.solid_box(n, Vector3(4.6, 14, 4.6), Vector3(0, 7, 0))
	_sign(n, "Clock Tower", Vector3(0, 2.6, 1.95), 2.6, 0.011)
	B.box(n, Vector3(1.0, 1.9, 0.12), Mats.get_mat("wood_dark"), Vector3(0, 1.0, 1.85))
	_state_visuals(n, b, Vector3(0, 1.0, 2.1), 2.0)
	Batcher.bake(n)
	_status_text(n, b, Vector3(0, 2.0, 2.0))
	_cams["clocktower"] = {"pos": n.to_global(Vector3(0, 4.5, 13.5)), "look": n.to_global(Vector3(0, 4.5, 0)), "pico": n.to_global(Vector3(3.4, 2.3, 5.5))}
	_add_interactable("clocktower", "Clock Tower", n, Vector3(5, 6, 4), Vector3(0, 3, 1.5), Vector3(0, 0, 4.8), b["hint"])

func _build_bank(b: Dictionary) -> void:
	var n := _spot_node("bank")
	B.box(n, Vector3(7.2, 0.4, 5.4), Mats.get_mat("stone"), Vector3(0, 0.2, 0))
	B.box(n, Vector3(6.2, 3.6, 4.6), Mats.get_mat("plaster_blue"), Vector3(0, 2.2, -0.2))
	for x in [-2.4, -0.8, 0.8, 2.4]:
		B.cyl(n, 0.22, 0.26, 3.4, Mats.get_mat("white"), Vector3(x, 2.1, 2.3), Vector3.ZERO, 14)
	B.box(n, Vector3(6.8, 0.4, 1.3), Mats.get_mat("stone"), Vector3(0, 3.95, 2.0))
	B.roof(n, 7.0, 3.0, 1.2, Mats.get_mat("stone"), Vector3(0, 4.15, 2.0)).rotation_degrees.y = 90
	B.roof(n, 7.4, 5.2, 1.6, Mats.get_mat("roof_blue"), Vector3(0, 4.0, -0.2))
	B.box(n, Vector3(1.4, 2.2, 0.15), Mats.get_mat("wood_dark"), Vector3(0, 1.5, 2.05))
	B.solid_box(n, Vector3(6.6, 5, 5.2), Vector3(0, 2.5, 0))
	_sign(n, "Number Bank", Vector3(0, 4.35, 3.0), 3.2, 0.011)
	_state_visuals(n, b, Vector3(0, 1.0, 2.5), 2.6)
	Batcher.bake(n)
	_status_text(n, b, Vector3(0, 0.9, 2.65))
	_cams["bank"] = {"pos": n.to_global(Vector3(0, 3.4, 11.5)), "look": n.to_global(Vector3(0, 2.0, 0)), "pico": n.to_global(Vector3(3.4, 2.3, 5.5))}
	_add_interactable("bank", "Bank", n, Vector3(7, 5, 5), Vector3(0, 2.5, 1.5), Vector3(0, 0, 5.2), b["hint"])

func _build_workshop(b: Dictionary) -> void:
	var n := _spot_node("workshop")
	_house_box(n, 6.4, 3.2, 5.0, "wood", "roof_blue")
	_door(n, 2.5, 2.0, 2.3)
	_windows(n, [-2.2, 2.2], 2.52, 2.0)
	_sign(n, "Shape Workshop", Vector3(0, 3.1, 2.75), 3.6, 0.011)
	B.box(n, Vector3(3.0, 0.1, 0.1), Mats.get_mat("gold"), Vector3(0, 0.6, 3.3))
	for i in 7:
		B.box(n, Vector3(0.03, 0.12 if i % 2 == 0 else 0.07, 0.04), Mats.get_mat("black"), Vector3(-1.4 + i * 0.47, 0.54, 3.3))
	_state_visuals(n, b, Vector3(0, 1.0, 3.0), 2.4)
	Batcher.bake(n)
	_status_text(n, b, Vector3(0, 0.9, 3.15))
	_cams["workshop"] = {"pos": n.to_global(Vector3(0, 3.4, 11.5)), "look": n.to_global(Vector3(0, 2.0, 0)), "pico": n.to_global(Vector3(3.4, 2.3, 5.5))}
	_add_interactable("workshop", "Workshop", n, Vector3(7, 4, 5), Vector3(0, 2, 1.5), Vector3(0, 0, 5.0), b["hint"])

# ---- Art Studio / Museum / Health Clinic ------------------------------------------------------
var _cams := {}

## Camera used while a lesson is open: in front of the building looking at its door.
func building_cam(id: String) -> Dictionary:
	return _cams.get(id, {"pos": Vector3(0, 4, 12), "look": Vector3(0, 2, 0), "pico": Vector3(2, 2, 6)})

func _build_lesson_building(b: Dictionary) -> void:
	var id: String = b["id"]
	var n := _spot_node(id)
	match id:
		"studio":
			_house_box(n, 6.6, 3.2, 5.0, "plaster", "roof")
			B.box(n, Vector3(6.4, 0.3, 4.8), Mats.tinted("plaster", "f7c8dc"), Vector3(0, 1.8, 0.05))
			_door(n, 2.5, 1.3, 2.3)
			_windows(n, [-2.3, 2.3], 2.52, 2.1)
			_sign(n, "Art Studio", Vector3(0, 3.5, 2.75), 3.0, 0.012)
			# painter's palette on the wall and an easel out front
			B.cyl(n, 0.7, 0.7, 0.08, Mats.get_mat("wood"), Vector3(-2.3, 3.4, 2.58), Vector3(90, 0, 0), 24)
			var dots := ["e03a3a", "f2c230", "3a6fe0", "3ea85a"]
			for i in dots.size():
				B.cyl(n, 0.12, 0.12, 0.1, Mats.tinted("white", dots[i]), Vector3(-2.3 + cos(i * 1.4 + 0.3) * 0.4, 3.4 + sin(i * 1.4 + 0.3) * 0.4, 2.66), Vector3(90, 0, 0), 10)
			B.box(n, Vector3(0.08, 2.0, 0.08), Mats.get_mat("wood_dark"), Vector3(3.2, 1.0, 3.6), Vector3(8, 0, 10))
			B.box(n, Vector3(0.08, 2.0, 0.08), Mats.get_mat("wood_dark"), Vector3(4.1, 1.0, 3.6), Vector3(8, 0, -10))
			B.box(n, Vector3(1.2, 0.9, 0.06), Mats.get_mat("paper"), Vector3(3.65, 1.5, 3.55))
			B.box(n, Vector3(0.5, 0.4, 0.07), Mats.tinted("white", "3a6fe0"), Vector3(3.5, 1.45, 3.59))
			B.box(n, Vector3(0.4, 0.3, 0.07), Mats.tinted("white", "f2c230"), Vector3(3.85, 1.65, 3.6))
			B.solid_box(n, Vector3(8.8, 3, 1.0), Vector3(1.2, 1, 3.6))
		"museum":
			B.box(n, Vector3(7.6, 0.4, 5.6), Mats.get_mat("stone"), Vector3(0, 0.2, 0))
			B.box(n, Vector3(6.4, 3.8, 4.6), Mats.get_mat("plaster"), Vector3(0, 2.3, -0.2))
			for x in [-2.4, -0.8, 0.8, 2.4]:
				B.cyl(n, 0.22, 0.26, 3.4, Mats.get_mat("white"), Vector3(x, 2.1, 2.3), Vector3.ZERO, 14)
			B.box(n, Vector3(6.8, 0.4, 1.3), Mats.get_mat("stone"), Vector3(0, 3.95, 2.0))
			B.roof(n, 7.0, 3.0, 1.3, Mats.get_mat("stone"), Vector3(0, 4.15, 2.0)).rotation_degrees.y = 90
			B.box(n, Vector3(1.5, 2.2, 0.15), Mats.get_mat("wood_dark"), Vector3(0, 1.5, 2.05))
			B.cyl(n, 0.05, 0.05, 2.0, Mats.get_mat("wood"), Vector3(0, 6.1, 1.8), Vector3.ZERO, 6)
			B.box(n, Vector3(0.9, 0.55, 0.04), Mats.get_mat("awning_red"), Vector3(0.5, 6.6, 1.8))
			B.solid_box(n, Vector3(6.8, 5, 5.2), Vector3(0, 2.5, 0))
			_sign(n, "Time Museum", Vector3(0, 4.55, 3.0), 3.0, 0.012)
			# a few old things out front
			B.cyl(n, 0.4, 0.4, 0.5, Mats.get_mat("stone"), Vector3(-3.3, 0.45, 3.4), Vector3.ZERO, 12)
			B.cyl(n, 0.28, 0.28, 0.9, Mats.get_mat("copper"), Vector3(-3.3, 1.15, 3.4), Vector3.ZERO, 10)
		"library":
			_house_box(n, 7.0, 3.6, 5.2, "plaster", "roof")
			B.box(n, Vector3(6.8, 3.4, 5.0), Mats.tinted("plaster", "f3e3c3"), Vector3(0, 1.9, 0.05))
			_door(n, 2.6, 1.5, 2.4)
			_windows(n, [-2.4, 2.4], 2.62, 2.1)
			_sign(n, "Story Library", Vector3(0, 3.7, 2.85), 3.4, 0.012)
			for i in 5:   # a row of book spines in the big window
				B.box(n, Vector3(0.18, 0.7, 0.1), Mats.tinted("white", ["e03a3a", "3a6fe0", "f2c230", "3ea85a", "8a4fc4"][i]), Vector3(-2.7 + i * 0.22, 2.0, 2.72))
		"garden":
			B.box(n, Vector3(8.0, 0.2, 5.0), Mats.get_mat("grass"), Vector3(0, 0.1, 0))
			B.box(n, Vector3(7.0, 0.1, 0.12), Mats.get_mat("wood"), Vector3(0, 1.1, 2.4))
			for x in [-3.4, 3.4]:
				B.cyl(n, 0.1, 0.1, 3.0, Mats.get_mat("wood"), Vector3(x, 1.5, 2.4), Vector3.ZERO, 8)
			B.box(n, Vector3(7.4, 0.12, 2.6), Mats.get_mat("glass"), Vector3(0, 3.1, 1.2), Vector3(18, 0, 0))
			B.box(n, Vector3(7.0, 2.6, 0.2), Mats.get_mat("wood"), Vector3(0, 1.4, -2.3))
			for i in 6:
				B.sphere(n, 0.32, Mats.get_mat("leaf2"), Vector3(-3.0 + i * 1.2, 0.5, 0.8 + (i % 2) * 0.8), Vector3(1, 0.9, 1), 10)
				B.cyl(n, 0.03, 0.03, 0.5, Mats.get_mat("trunk"), Vector3(-3.0 + i * 1.2, 0.3, 0.8 + (i % 2) * 0.8), Vector3.ZERO, 5)
			_sign(n, "Science Garden", Vector3(0, 3.7, 2.5), 3.6, 0.012)
			B.solid_box(n, Vector3(8.0, 3, 1.0), Vector3(0, 1.5, 2.0))
		_:
			_house_box(n, 6.4, 3.2, 5.0, "plaster", "roof_blue")
			B.box(n, Vector3(6.2, 3.0, 4.8), Mats.tinted("plaster", "eaf7f2"), Vector3(0, 1.7, 0.05))
			_door(n, 2.5, 1.5, 2.3)
			_windows(n, [-2.2, 2.2], 2.52, 2.1)
			_sign(n, "Healthy Clinic", Vector3(0, 3.55, 2.75), 3.6, 0.012)
			B.box(n, Vector3(0.9, 0.28, 0.1), Mats.tinted("white", "e03a3a"), Vector3(0, 4.35, 2.6))
			B.box(n, Vector3(0.28, 0.9, 0.1), Mats.tinted("white", "e03a3a"), Vector3(0, 4.35, 2.6))
	Batcher.bake(n)
	var unlocked: bool = b["unlocked"]
	if not unlocked:
		_padlock(n, Vector3(0, 1.9, 3.2))
		B.label(n, "Locked", 0.009, Vector3(0, 0.7, 3.4), Color("a1122a"))
	_cams[id] = {"pos": n.to_global(Vector3(0, 3.4, 11.5)), "look": n.to_global(Vector3(0, 2.0, 0)), "pico": n.to_global(Vector3(3.4, 2.3, 5.5))}
	_add_interactable(id, b["title"], n, Vector3(8, 5, 5.5), Vector3(0, 2.5, 1.5), Vector3(0, 0, 5.4), "" if unlocked else b["hint"])

func _state_visuals(n: Node3D, b: Dictionary, pos: Vector3, w: float) -> void:
	if not b["unlocked"]:
		_padlock(n, pos + Vector3(0, 0.9, 0.2))
		B.box(n, Vector3(w, 0.07, 0.07), Mats.get_mat("black"), pos + Vector3(0, 0.5, 0.2))
	# unlocked: open for learning (no scaffolding, no "coming soon")

func _build_gate(t: Dictionary) -> void:
	var id: String = t["id"]
	var n := _spot_node(id)
	var st := Mats.get_mat("stone")
	for x in [-2.4, 2.4]:
		B.box(n, Vector3(1.0, 4.6, 1.0), st, Vector3(x, 2.3, 0))
		B.box(n, Vector3(1.3, 0.4, 1.3), st, Vector3(x, 4.7, 0))
	B.box(n, Vector3(6.2, 0.9, 1.1), st, Vector3(0, 4.9, 0))
	B.cyl(n, 2.4, 2.4, 1.0, Mats.get_mat("grass"), Vector3(0, 0.02, -1.5), Vector3.ZERO, 20).scale.y = 0.05
	if t["unlocked"]:
		for s in [-1, 1]:
			var d := B.box(n, Vector3(1.9, 3.6, 0.15), Mats.get_mat("wood_dark"), Vector3(s * 2.0, 1.9, -0.6), Vector3(0, s * 80, 0))
	else:
		B.box(n, Vector3(1.95, 3.6, 0.15), Mats.get_mat("wood_dark"), Vector3(-1.0, 1.9, 0))
		B.box(n, Vector3(1.95, 3.6, 0.15), Mats.get_mat("wood_dark"), Vector3(1.0, 1.9, 0))
		_padlock(n, Vector3(0, 1.9, 0.2))
	B.solid_box(n, Vector3(1.2, 6, 1.2), Vector3(-2.4, 3, 0))
	B.solid_box(n, Vector3(1.2, 6, 1.2), Vector3(2.4, 3, 0))
	B.solid_box(n, Vector3(4.2, 6, 0.6), Vector3(0, 3, -0.3))
	_sign(n, t["title"], Vector3(0, 5.0, 0.62), 4.6, 0.012)
	Batcher.bake(n)
	var txt: String = t["hint"] if not t["unlocked"] else "Still being built - come back soon!"
	B.label(n, "Locked" if not t["unlocked"] else "Coming soon", 0.009, Vector3(0, 0.55, 0.5), Color("a1122a") if not t["unlocked"] else Color("14625f"))
	_add_interactable(id, t["title"], n, Vector3(6, 6, 3), Vector3(0, 3, 0.5), Vector3(0, 0, 3.2), txt)

# ---------------------------------------------------------------- animation
func _process(delta: float) -> void:
	_t += delta
	if _water != null:
		_water.uv1_offset.x = _t * 0.02
		_water.uv1_offset.y = _t * 0.013
	for i in _markers.size():
		var m: Node3D = _markers[i]
		if is_instance_valid(m):
			m.position.y += sin(_t * 2.4 + i) * 0.004
			m.rotation.y += delta * 1.2
	for i in _clouds.size():
		var c: Node3D = _clouds[i]
		c.position.x += delta * (0.4 + i * 0.05)
		if c.position.x > 90:
			c.position.x = -90
	if marigold != null and is_instance_valid(marigold):
		marigold.get_node("body").position.y = sin(_t * 2.0) * 0.012
		marigold.get_node("body").rotation_degrees.z = sin(_t * 1.1) * 1.2
