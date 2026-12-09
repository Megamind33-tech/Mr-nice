class_name HomeView
extends Node
## The child's permanent home: a cutaway room you can walk around. Every exhibit is an award with stored
## evidence; unearned slots are ghosts that say what earns them.

signal exited

const OFFSET := Vector3(1000, 0, 0)
var player: Player
var rig: CameraRig
var companion: Companion
var hud: Hud
var active := false
var _root: Node3D
var _spin: Array = []
var _t := 0.0

func enter() -> void:
	active = true
	_build()
	player.global_position = OFFSET + Vector3(0, 0, 3.6)
	player.stop()
	rig.offset = Vector3(0, 6.8, 8.2)
	rig.follow(player, true)
	hud.say("Welcome home! Tap anything to learn how you earned it.", "Pico", 6.0)

func leave() -> void:
	active = false
	if _root != null:
		_root.queue_free()
		_root = null
	rig.offset = Vector3(0, 7.5, 9.5)
	exited.emit()

func _process(delta: float) -> void:
	_t += delta
	for n in _spin:
		if is_instance_valid(n):
			n.rotation.y += delta * 0.9
			n.position.y = n.get_meta("base_y") + sin(_t * 2.0) * 0.03

func is_exit_arrival(id: String) -> bool:
	return id == "exit"

# ---------------------------------------------------------------- build
func _build() -> void:
	if _root != null:
		_root.queue_free()
	_spin.clear()
	_root = Node3D.new()
	_root.position = OFFSET
	add_child(_root)
	var st := Game.state()
	var held: Dictionary = st["awards"]
	var wood := Mats.get_mat("wood")
	var wall := Mats.get_mat("plaster")
	# floor & walls (dollhouse cutaway: no ceiling, low front wall)
	B.box(_root, Vector3(14, 0.3, 10), wood, Vector3(0, -0.15, 0))
	B.box(_root, Vector3(14.6, 3.8, 0.3), wall, Vector3(0, 1.9, -5.15))
	B.box(_root, Vector3(0.3, 3.8, 10.6), wall, Vector3(-7.15, 1.9, 0))
	B.box(_root, Vector3(0.3, 3.8, 10.6), wall, Vector3(7.15, 1.9, 0))
	for s in [-1, 1]:
		B.box(_root, Vector3(5.8, 1.0, 0.3), wall, Vector3(s * 4.1, 0.5, 5.15))
		B.box(_root, Vector3(5.8, 0.1, 0.4), Mats.get_mat("wood_dark"), Vector3(s * 4.1, 1.05, 5.15))
	B.box(_root, Vector3(14, 0.14, 0.12), Mats.get_mat("wood_dark"), Vector3(0, 0.07, -4.95))
	# door frame
	for s in [-1, 1]:
		B.box(_root, Vector3(0.25, 2.8, 0.4), wood, Vector3(s * 1.3, 1.4, 5.15))
	B.box(_root, Vector3(2.85, 0.3, 0.4), wood, Vector3(0, 2.85, 5.15))
	B.label(_root, "Out to town", 0.007, Vector3(0, 2.4, 5.37), Color("14625f"))
	# windows on the back wall (right half) and left wall
	for x in [1.8, 4.6]:
		B.box(_root, Vector3(1.5, 1.3, 0.1), wood, Vector3(x, 2.5, -4.97))
		B.box(_root, Vector3(1.3, 1.1, 0.12), Mats.get_mat("window_glow"), Vector3(x, 2.5, -4.96))
	# colliders
	B.solid_box(_root, Vector3(14.6, 4, 0.5), Vector3(0, 2, -5.1))
	B.solid_box(_root, Vector3(0.5, 4, 10.6), Vector3(-7.1, 2, 0))
	B.solid_box(_root, Vector3(0.5, 4, 10.6), Vector3(7.1, 2, 0))
	for s in [-1, 1]:
		B.solid_box(_root, Vector3(5.8, 2, 0.5), Vector3(s * 4.1, 1, 5.1))
	B.solid_box(_root, Vector3(14, 1, 10), Vector3(0, -0.5, 0))
	# warm lights
	for p in [Vector3(-3.5, 3.0, 0), Vector3(3.5, 3.0, 0)]:
		var l := OmniLight3D.new()
		l.position = p
		l.light_energy = 0.7
		l.light_color = Color("ffe2b0")
		l.omni_range = 11.0
		_root.add_child(l)
	# rug base (always there, plain), personal-space items on top
	_plaque("Achievement Gallery", Vector3(-3.4, 3.45, -4.95), 0)
	_plaque("Memory Wall", Vector3(6.95, 3.45, -1.0), -90)
	_plaque("Knowledge Library", Vector3(-6.95, 3.45, -1.2), 90)
	_plaque("Collection Room", Vector3(2.4, 2.4, -2.2), 0, 0.007)
	_plaque("My Space", Vector3(0, 0.12, 2.4), 0, 0.009, true)
	# --- gallery: certificates & trophies
	var certs := Awards.defs().filter(func(d): return d["kind"] == "certificate")
	var trophies := Awards.defs().filter(func(d): return d["kind"] == "trophy")
	for i in certs.size():
		_cert(certs[i], Vector3(-4.8 + i * 1.5, 2.35, -4.9), held)
	B.box(_root, Vector3(5.6, 0.1, 0.55), wood, Vector3(-3.3, 1.2, -4.7))
	for i in trophies.size():
		_trophy(trophies[i], Vector3(-4.8 + i * 1.5, 1.25, -4.7), held)
	# --- library
	B.box(_root, Vector3(0.55, 2.6, 3.4), Mats.get_mat("wood_dark"), Vector3(-6.75, 1.3, -0.1))
	for y in [0.55, 1.35, 2.15]:
		B.box(_root, Vector3(0.6, 0.08, 3.3), wood, Vector3(-6.7, y, -0.1))
	var books := Awards.defs().filter(func(d): return d["kind"] == "book")
	for i in books.size():
		_book(books[i], Vector3(-6.55, 1.55, -1.1 + i * 0.75), held, i)
	# --- collection pedestals
	var items := Awards.defs().filter(func(d): return d["kind"] == "collectible")
	for i in items.size():
		_pedestal(items[i], Vector3(0.9 + i * 1.5, 0, -3.5), held)
	# --- memory wall
	var mems := Awards.defs().filter(func(d): return d["kind"] == "memory")
	for i in mems.size():
		_polaroid(mems[i], Vector3(6.95, 1.9, -2.6 + i * 1.9), held, held.has(mems[i]["id"]))
	# --- personal space (furniture) + garden pot
	var furn := Awards.defs().filter(func(d): return d["kind"] == "furniture")
	for d in furn:
		_furniture(d, held, st["placements"])
	_garden_pot(held)
	_wonder_wall(held)
	_art_frames(st["creations"])
	# exit area interactable
	var a := Area3D.new()
	a.collision_layer = 4
	a.collision_mask = 0
	a.set_meta("id", "exit")
	a.set_meta("approach", OFFSET + Vector3(0, 0, 4.4))
	var cs := CollisionShape3D.new()
	var sh := BoxShape3D.new()
	sh.size = Vector3(3, 3, 1.5)
	cs.shape = sh
	a.add_child(cs)
	a.position = Vector3(0, 1.5, 5.2)
	_root.add_child(a)
	Batcher.bake(_root)

func _plaque(text: String, pos: Vector3, yaw: float, px := 0.011, flat := false) -> void:
	if flat:
		B.label(_root, text, px, pos, Color("8a5a2b"), 0, Vector3(-90, 0, 0), false, true)
		return
	B.box(_root, Vector3(text.length() * 0.2 + 0.4, 0.5, 0.06), Mats.get_mat("wood_dark"), pos, Vector3(0, yaw, 0))
	var l := B.label(_root, text, px, pos + Vector3(0, 0, 0.05).rotated(Vector3.UP, deg_to_rad(yaw)), Color("fff1d0"), 0, Vector3(0, yaw, 0))

func _hit_area(id: String, pos: Vector3, size: Vector3) -> Area3D:
	var a := Area3D.new()
	a.collision_layer = 4
	a.collision_mask = 0
	a.set_meta("award", id)
	var cs := CollisionShape3D.new()
	var sh := BoxShape3D.new()
	sh.size = size
	cs.shape = sh
	a.add_child(cs)
	a.position = pos
	_root.add_child(a)
	return a

func _ghost_q(pos: Vector3, yaw := 0.0) -> void:
	B.label(_root, "?", 0.014, pos, Color("8a8070"), 6, Vector3(0, yaw, 0), true)

func _cert(d: Dictionary, pos: Vector3, held: Dictionary) -> void:
	var got := held.has(d["id"])
	var frame := Mats.get_mat("wood_dark") if got else Mats.get_mat("ghost")
	B.box(_root, Vector3(1.3, 0.95, 0.07), frame, pos)
	B.box(_root, Vector3(1.12, 0.77, 0.09), Mats.get_mat("paper") if got else Mats.get_mat("ghost"), pos + Vector3(0, 0, 0.01))
	if got:
		var sk := Curriculum.skill(d["skillId"])
		B.label(_root, "Certificate\n%s" % sk["title"], 0.0036, pos + Vector3(0, 0.05, 0.06), Color("2b2140"))
		B.cyl(_root, 0.1, 0.1, 0.03, Mats.get_mat("gold"), pos + Vector3(0.38, -0.25, 0.06), Vector3(90, 0, 0), 16)
	else:
		_ghost_q(pos + Vector3(0, 0, 0.1))
	_hit_area(d["id"], pos, Vector3(1.3, 1.0, 0.5))

func _trophy(d: Dictionary, pos: Vector3, held: Dictionary) -> void:
	var got := held.has(d["id"])
	var m := Mats.get_mat("gold") if got else Mats.get_mat("ghost")
	var n := Node3D.new()
	n.position = pos
	_root.add_child(n)
	B.cyl(n, 0.22, 0.26, 0.1, Mats.get_mat("wood_dark"), Vector3(0, 0.05, 0), Vector3.ZERO, 16)
	B.cyl(n, 0.05, 0.08, 0.3, m, Vector3(0, 0.25, 0), Vector3.ZERO, 12)
	B.cyl(n, 0.24, 0.1, 0.34, m, Vector3(0, 0.55, 0), Vector3.ZERO, 18)
	for s in [-1, 1]:
		B.torus(n, 0.06, 0.1, m, Vector3(s * 0.27, 0.58, 0), Vector3(90, 0, 0))
	if not got:
		_ghost_q(pos + Vector3(0, 0.75, 0.1))
	_hit_area(d["id"], pos + Vector3(0, 0.4, 0), Vector3(0.7, 0.9, 0.6))

func _book(d: Dictionary, pos: Vector3, held: Dictionary, i: int) -> void:
	var got := held.has(d["id"])
	var col: String = ["2aa6a0", "d9744f", "7f9fd6"][i % 3]
	var mat: Material = Mats.tinted("plaster", col) if got else Mats.get_mat("ghost")
	if got:
		(mat as StandardMaterial3D).albedo_texture = null
	B.box(_root, Vector3(0.28, 0.7, 0.5), mat, pos, Vector3(0, 0, 0))
	if got:
		B.label(_root, "1-%d" % Curriculum.skill(d["skillId"])["max"], 0.006, pos + Vector3(0.15, 0, 0), Color.WHITE, 0, Vector3(0, 90, 0))
	else:
		_ghost_q(pos + Vector3(0.2, 0.45, 0), 90)
	_hit_area(d["id"], pos, Vector3(0.4, 0.8, 0.6))

func _pedestal(d: Dictionary, pos: Vector3, held: Dictionary) -> void:
	var got := held.has(d["id"])
	B.cyl(_root, 0.45, 0.5, 0.9, Mats.get_mat("stone"), pos + Vector3(0, 0.45, 0), Vector3.ZERO, 20)
	B.cyl(_root, 0.52, 0.52, 0.08, Mats.get_mat("stone"), pos + Vector3(0, 0.94, 0), Vector3.ZERO, 20)
	if got:
		var holder := Node3D.new()
		holder.position = pos + Vector3(0, 1.28, 0)
		holder.set_meta("base_y", holder.position.y)
		_root.add_child(holder)
		var kind := "apple" if d["art"] != "copper-pear" else "pear"
		var mat := "woodapple" if d["art"] == "wooden-apple" else ("copper" if d["art"] == "copper-pear" else "gold")
		var f := Props.fruit(kind)
		f.scale = Vector3.ONE * 2.2
		for c in f.get_children():
			if c is MeshInstance3D and c.material_override == Mats.get_mat(kind):
				c.material_override = Mats.get_mat(mat)
		holder.add_child(f)
		_spin.append(holder)
		B.sphere(_root, 0.55, Mats.get_mat("glass"), pos + Vector3(0, 1.3, 0), Vector3(1, 1.05, 1), 18)
	else:
		B.sphere(_root, 0.22, Mats.get_mat("ghost"), pos + Vector3(0, 1.25, 0), Vector3.ONE, 12)
		_ghost_q(pos + Vector3(0, 1.3, 0.1))
	if got:
		B.label(_root, d["title"], 0.0042, pos + Vector3(0, 0.55, 0.5), Color("fff1d0"), 4, Vector3(-20, 0, 0))
	_hit_area(d["id"], pos + Vector3(0, 1.0, 0), Vector3(1.1, 2.0, 1.1))

func _polaroid(d: Dictionary, pos: Vector3, held: Dictionary, got: bool) -> void:
	var n := Node3D.new()
	n.position = pos
	n.rotation_degrees.y = -90
	n.rotation_degrees.z = (hash(d["id"]) % 7) - 3.0
	_root.add_child(n)
	B.box(n, Vector3(1.3, 1.5, 0.05), Mats.get_mat("paper") if got else Mats.get_mat("ghost"), Vector3.ZERO)
	if got:
		B.box(n, Vector3(1.1, 0.95, 0.06), Mats.tinted("plaster", "cfe9e4"), Vector3(0, 0.15, 0.01))
		var p := Props.pico()
		p.scale = Vector3.ONE * 0.6
		p.position = Vector3(0, -0.18, 0.04)
		n.add_child(p)
		var l := B.label(n, d["title"], 0.0034, Vector3(0, -0.56, 0.04), Color("2b2140"))
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.width = 330
	else:
		_ghost_q(Vector3(0, 0, 0.1), 0)
	_hit_area(d["id"], pos, Vector3(0.5, 1.5, 1.3))

func _furniture(d: Dictionary, held: Dictionary, placements: Dictionary) -> void:
	var got := held.has(d["id"])
	var placed: bool = got and placements.get(d["slot"], d["id"]) == d["id"]
	var pos: Vector3 = {"seat": Vector3(-2.6, 0, 1.8), "floor": Vector3(0, 0.0, 1.0), "light": Vector3(3.8, 0, 1.8)}[d["slot"]]
	if placed:
		match d["art"]:
			"stool":
				B.cyl(_root, 0.4, 0.4, 0.12, Mats.get_mat("wood"), pos + Vector3(0, 0.55, 0), Vector3.ZERO, 20)
				for k in 3:
					var a := k * TAU / 3.0
					B.cyl(_root, 0.04, 0.05, 0.55, Mats.get_mat("wood_dark"), pos + Vector3(cos(a) * 0.25, 0.27, sin(a) * 0.25), Vector3(sin(a) * 8, 0, -cos(a) * 8), 8)
			"rug":
				B.cyl(_root, 2.3, 2.3, 0.04, Mats.get_mat("rug1"), pos + Vector3(0, 0.02, 0), Vector3.ZERO, 36)
				B.cyl(_root, 1.8, 1.8, 0.045, Mats.get_mat("rug2"), pos + Vector3(0, 0.025, 0), Vector3.ZERO, 36)
				B.cyl(_root, 1.3, 1.3, 0.05, Mats.get_mat("rug3"), pos + Vector3(0, 0.03, 0), Vector3.ZERO, 36)
				B.cyl(_root, 0.6, 0.6, 0.055, Mats.get_mat("gold"), pos + Vector3(0, 0.035, 0), Vector3.ZERO, 24)
			"lamp":
				B.cyl(_root, 0.3, 0.35, 0.08, Mats.get_mat("wood_dark"), pos + Vector3(0, 0.04, 0), Vector3.ZERO, 16)
				B.cyl(_root, 0.04, 0.04, 1.6, Mats.get_mat("wood_dark"), pos + Vector3(0, 0.85, 0), Vector3.ZERO, 8)
				B.cyl(_root, 0.28, 0.5, 0.55, Mats.get_mat("lamp_glow"), pos + Vector3(0, 1.8, 0), Vector3.ZERO, 16)
				var l := OmniLight3D.new()
				l.position = pos + Vector3(0, 1.8, 0)
				l.light_energy = 0.8
				l.omni_range = 5.0
				l.light_color = Color("ffd98a")
				_root.add_child(l)
	else:
		B.cyl(_root, 0.28, 0.28, 0.05, Mats.get_mat("ghost"), pos + Vector3(0, 0.03, 0), Vector3.ZERO, 16)
		_ghost_q(pos + Vector3(0, 0.8, 0))
		B.label(_root, "Tap to put back" if got else "?", 0.005, pos + Vector3(0, 0.25, 0.6), Color("8a5a2b"), 0, Vector3(-60, 0, 0))
	var a := _hit_area(d["id"], pos + Vector3(0, 0.6, 0), Vector3(1.2 if d["art"] != "rug" else 3.0, 1.6, 1.2 if d["art"] != "rug" else 3.0))
	a.set_meta("furniture", true)

func _garden_pot(held: Dictionary) -> void:
	var d := Awards.def_by_id("garden-apple-tree")
	var got := held.has(d["id"])
	var pos := Vector3(-0.9, 0, -4.2)
	B.cyl(_root, 0.5, 0.35, 0.5, Mats.get_mat("copper"), pos + Vector3(0, 0.25, 0), Vector3.ZERO, 16)
	B.cyl(_root, 0.46, 0.46, 0.04, Mats.get_mat("trunk"), pos + Vector3(0, 0.5, 0), Vector3.ZERO, 16)
	if got:
		B.cyl(_root, 0.03, 0.05, 0.7, Mats.get_mat("trunk"), pos + Vector3(0, 0.85, 0), Vector3.ZERO, 6)
		B.sphere(_root, 0.45, Mats.get_mat("leaf2"), pos + Vector3(0, 1.4, 0), Vector3(1, 0.85, 1), 12)
		for i in 3:
			B.sphere(_root, 0.07, Mats.get_mat("apple"), pos + Vector3(cos(i * 2.1) * 0.35, 1.3 + i * 0.05, sin(i * 2.1) * 0.35), Vector3.ONE, 8)
	else:
		B.cyl(_root, 0.0, 0.05, 0.2, Mats.get_mat("leaf"), pos + Vector3(0, 0.62, 0), Vector3.ZERO, 6)
		_ghost_q(pos + Vector3(0, 1.1, 0.1))
	B.label(_root, "Garden", 0.006, pos + Vector3(0, 0.1, 0.6), Color("fff1d0"), 0, Vector3(-60, 0, 0))
	_hit_area(d["id"], pos + Vector3(0, 0.8, 0), Vector3(1.0, 1.6, 1.0))

# ---- Wonder Wall: the 9 most recent unit badges (one per 10 mastered levels in a track) + a running count.
func _wonder_wall(held: Dictionary) -> void:
	var dark := Mats.get_mat("wood_dark")
	B.box(_root, Vector3(0.12, 2.5, 3.2), dark, Vector3(-6.9, 2.15, 3.2))
	_plaque("Wonder Wall", Vector3(-6.95, 3.65, 3.2), 90, 0.007)
	var cols := {"bank": "6fb3f2", "workshop": "f2a65a", "clocktower": "c9a0e8", "library": "e8c47a", "garden": "6fcf97", "studio": "f58ab8", "museum": "d9b38c", "clinic": "7fd6c8"}
	var earned: Array = []
	for d in Awards.defs():
		if d["kind"] == "badge" and held.has(d["id"]):
			earned.append(d)
	earned.sort_custom(func(x, y): return int(held[x["id"]].get("ts", 0)) < int(held[y["id"]].get("ts", 0)))
	var shown := earned.slice(maxi(0, earned.size() - 9))
	B.label(_root, ("%d badge" % earned.size()) + ("" if earned.size() == 1 else "s"), 0.0045, Vector3(-6.82, 0.88, 3.2), Color("fff1d0"), 3, Vector3(0, 90, 0))
	for i in 9:
		var z := 2.35 + (i % 3) * 0.85
		var y := 1.35 + (i / 3) * 0.8
		var pos := Vector3(-6.8, y, z)
		var got := i < shown.size()
		var mat: Material = Mats.tinted("white", cols.get(shown[i]["building"], "e8c47a")) if got else Mats.get_mat("ghost")
		B.cyl(_root, 0.27, 0.27, 0.06, mat, pos, Vector3(0, 0, 90), 20)
		B.cyl(_root, 0.17, 0.17, 0.08, Mats.get_mat("white") if got else Mats.get_mat("ghost"), pos + Vector3(0.02, 0, 0), Vector3(0, 0, 90), 20)
		B.box(_root, Vector3(0.05, 0.3, 0.12), mat, pos + Vector3(0, -0.36, -0.08), Vector3(0, 0, 12))
		B.box(_root, Vector3(0.05, 0.3, 0.12), mat, pos + Vector3(0, -0.36, 0.08), Vector3(0, 0, -12))
		if got:
			B.label(_root, shown[i]["title"], 0.0028, pos + Vector3(0.1, -0.62, 0), Color("fff1d0"), 3, Vector3(0, 90, 0))
			_hit_area(shown[i]["id"], pos, Vector3(0.5, 0.7, 0.7))
		else:
			_ghost_q(pos + Vector3(0.1, 0, 0), 90)

# ---- My Art: the child's own saved drawings and paintings (latest two) in frames
func _art_frames(creations: Array) -> void:
	_plaque("My Art", Vector3(6.95, 2.85, 3.5), -90, 0.007)
	var latest := creations.slice(maxi(0, creations.size() - 2))
	latest.reverse()
	for i in 2:
		var n := Node3D.new()
		n.position = Vector3(6.93, 1.7, 2.85 + i * 1.25)
		n.rotation_degrees.y = -90
		_root.add_child(n)
		B.box(n, Vector3(1.2, 0.98, 0.06), Mats.get_mat("wood_dark"), Vector3.ZERO)
		if i < latest.size():
			_thumb(latest[i], n)
			var a := _hit_area("", n.position, Vector3(0.5, 1.0, 1.2))
			a.remove_meta("award")
			a.set_meta("creation", latest[i])
		else:
			B.box(n, Vector3(1.06, 0.84, 0.07), Mats.get_mat("paper"), Vector3(0, 0, 0.01))
			_ghost_q(Vector3(0, 0, 0.1), 0)

func _thumb(c: Dictionary, parent: Node3D) -> void:
	var vp := SubViewport.new()
	vp.size = Vector2i(400, 300)
	vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	var art := ArtCanvas.from_creation(c)
	art.size = Vector2(400, 300)
	vp.add_child(art)
	_root.add_child(vp)
	var q := QuadMesh.new()
	q.size = Vector2(1.08, 0.81)
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_texture = vp.get_texture()
	var mi := MeshInstance3D.new()
	mi.mesh = q
	mi.material_override = mat
	mi.position = Vector3(0, 0, 0.04)
	mi.set_meta("no_batch", true)
	parent.add_child(mi)

func _view_creation(c: Dictionary) -> void:
	UI.clear(hud.detail)
	var dim := ColorRect.new()
	dim.color = Color(0.17, 0.13, 0.25, 0.6)
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim.mouse_filter = Control.MOUSE_FILTER_STOP
	hud.detail.add_child(dim)
	var art := ArtCanvas.from_creation(c)
	art.custom_minimum_size = Vector2(720, 540)
	art.size = Vector2(720, 540)
	art.position = Vector2(280, 40)
	hud.detail.add_child(art)
	var close := UI.button("Close", "teal", Vector2(260, 80))
	close.position = Vector2(510, 600)
	close.pressed.connect(func(): UI.clear(hud.detail))
	hud.detail.add_child(close)

# ---------------------------------------------------------------- interaction
## Called by main when the child taps a home exhibit. Returns true if handled.
func pick(body: Node) -> bool:
	if body.has_meta("creation"):
		_view_creation(body.get_meta("creation"))
		Game.chime("ok")
		return true
	if not body.has_meta("award"):
		return false
	var id: String = body.get_meta("award")
	var d := Awards.def_by_id(id)
	var st := Game.state()
	var got: Dictionary = st["awards"].get(id, {})
	if got.is_empty():
		var need := "Keep playing"
		if d.has("skillId"):
			need = "Master \"%s\"" % Lessons.title_of(d["skillId"])
		elif d.get("rule", "") == "unit":
			need = "Master %d levels of \"%s\"" % [int(d["n"]) * Lessons.UNIT, Content.track_meta(d["trackId"]).get("title", "")]
		elif d["rule"] == "tree":
			need = "Master \"Counting to 10\""
		hud.show_detail(d["title"], "%s — %s" % [need, d["meaning"].to_lower() if not d.has("skillId") else "to earn this."], "Not earned yet. You can do it!")
		Game.chime("soft")
		return true
	var ev: Dictionary = got.get("evidence", {})
	var when := Time.get_date_string_from_unix_time(int(got["ts"]) / 1000)
	var sub := "Earned on %s" % when
	if ev.has("attempts"):
		sub += " · after %d tries" % int(ev["attempts"])
	if int(ev.get("recentIndependent", 0)) > 0:
		sub += " · %d of 5 done all by myself" % int(ev["recentIndependent"])
	hud.show_detail(d["title"], d["meaning"], sub)
	if body.has_meta("furniture"):
		var placed: bool = st["placements"].get(d["slot"], d["id"]) == d["id"]
		Game.store.record(Game.child_id, {"type": "place", "slot": d["slot"], "itemId": null if placed else d["id"]})
		_build()
		hud.say("Put away." if placed else "Placed in your room!", "Pico", 2.5)
	else:
		Game.chime("ok")
	return true
