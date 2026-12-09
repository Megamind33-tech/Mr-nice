class_name Props
extends RefCounted
## Procedural props and characters (all original designs).

static func fruit(kind: String) -> Node3D:
	var n := Node3D.new()
	n.name = kind
	match kind:
		"apple":
			var m := Mats.get_mat("apple")
			B.sphere(n, 0.11, m, Vector3(0, 0.1, 0), Vector3(1, 0.92, 1), 18)
			B.cyl(n, 0.008, 0.012, 0.06, Mats.get_mat("stem"), Vector3(0, 0.22, 0), Vector3(8, 0, 6), 8)
			B.sphere(n, 0.03, Mats.get_mat("leaf"), Vector3(0.035, 0.23, 0), Vector3(1.8, 0.35, 0.9), 8).rotation_degrees = Vector3(0, 0, 25)
		"pear":
			var m := Mats.get_mat("pear")
			B.sphere(n, 0.115, m, Vector3(0, 0.1, 0), Vector3(1, 0.95, 1), 18)
			B.sphere(n, 0.072, m, Vector3(0, 0.235, 0), Vector3(1, 1.1, 1), 16)
			B.cyl(n, 0.007, 0.011, 0.06, Mats.get_mat("stem"), Vector3(0, 0.33, 0), Vector3(0, 0, 10), 8)
			B.sphere(n, 0.028, Mats.get_mat("leaf"), Vector3(0.03, 0.33, 0), Vector3(1.8, 0.35, 0.9), 8).rotation_degrees = Vector3(0, 0, 25)
		"orange":
			B.sphere(n, 0.115, Mats.get_mat("orange"), Vector3(0, 0.115, 0), Vector3.ONE, 18)
			B.sphere(n, 0.03, Mats.get_mat("leaf"), Vector3(0, 0.23, 0), Vector3(1.6, 0.3, 1.6), 8)
		"strawberry":
			var m := Mats.get_mat("strawberry")
			B.sphere(n, 0.1, m, Vector3(0, 0.1, 0), Vector3(0.95, 1.12, 0.95), 16)
			B.sphere(n, 0.06, m, Vector3(0, 0.03, 0), Vector3(0.9, 0.9, 0.9), 12)
			for i in 6:
				var a := i * TAU / 6.0
				B.sphere(n, 0.009, Mats.get_mat("seed"), Vector3(cos(a) * 0.092, 0.07 + (i % 2) * 0.06, sin(a) * 0.092), Vector3(1, 1.4, 1), 6)
			for i in 5:
				var a := i * TAU / 5.0
				B.sphere(n, 0.035, Mats.get_mat("leaf"), Vector3(cos(a) * 0.035, 0.205, sin(a) * 0.035), Vector3(1.6, 0.3, 0.8), 6).rotation_degrees.y = -rad_to_deg(a)
	return n

## A pyramid pile of fruit for crates (decorative).
static func fruit_pile(kind: String, rows := 3) -> Node3D:
	var n := Node3D.new()
	for r in rows:
		var cnt := rows - r
		for i in cnt:
			for k in cnt:
				var f := fruit(kind)
				f.position = Vector3((i - (cnt - 1) / 2.0) * 0.22, 0.14 + r * 0.17, (k - (cnt - 1) / 2.0) * 0.22)
				f.rotation_degrees.y = (i * 53 + k * 29 + r * 17) % 360
				n.add_child(f)
	return n

static func crate(parent: Node, pos: Vector3, kind: String) -> Node3D:
	var c := Node3D.new()
	c.position = pos
	parent.add_child(c)
	var wood := Mats.get_mat("wood_dark")
	B.box(c, Vector3(0.9, 0.04, 0.7), wood, Vector3(0, 0.02, 0))
	B.box(c, Vector3(0.9, 0.26, 0.04), wood, Vector3(0, 0.13, 0.33))
	B.box(c, Vector3(0.9, 0.26, 0.04), wood, Vector3(0, 0.13, -0.33))
	B.box(c, Vector3(0.04, 0.26, 0.7), wood, Vector3(0.43, 0.13, 0))
	B.box(c, Vector3(0.04, 0.26, 0.7), wood, Vector3(-0.43, 0.13, 0))
	var p := fruit_pile(kind, 3)
	p.position = Vector3(0, 0.05, 0)
	c.add_child(p)
	return c

static func basket() -> Node3D:
	var n := Node3D.new()
	n.name = "basket"
	var w := Mats.get_mat("wicker")
	var body := CylinderMesh.new()
	body.top_radius = 0.42
	body.bottom_radius = 0.32
	body.height = 0.32
	body.radial_segments = 28
	B.mesh(n, body, w, Vector3(0, 0.16, 0))
	B.torus(n, 0.40, 0.46, Mats.get_mat("wood_dark"), Vector3(0, 0.32, 0))
	var handle := TorusMesh.new()
	handle.inner_radius = 0.40
	handle.outer_radius = 0.43
	B.mesh(n, handle, Mats.get_mat("wood_dark"), Vector3(0, 0.32, 0), Vector3(90, 0, 0), Vector3(1, 1, 1.0))
	return n

# ---- Pico: the companion (a small star-owl) -----------------------------------
static func pico() -> Node3D:
	var n := Node3D.new()
	n.name = "Pico"
	var body := Node3D.new()
	body.name = "body"
	n.add_child(body)
	var teal := Mats.get_mat("teal")
	B.sphere(body, 0.34, teal, Vector3(0, 0.36, 0), Vector3(1, 1.05, 0.95), 24)
	B.sphere(body, 0.25, Mats.get_mat("teal_light"), Vector3(0, 0.30, 0.13), Vector3(1, 1.05, 0.8), 20)
	for s in [-1, 1]:
		B.cyl(body, 0.0, 0.1, 0.22, Mats.get_mat("teal_dark"), Vector3(s * 0.2, 0.72, 0), Vector3(0, 0, -s * 22), 8)
		B.sphere(body, 0.115, Mats.get_mat("white"), Vector3(s * 0.15, 0.5, 0.26), Vector3(1, 1, 0.55), 16)
		B.sphere(body, 0.062, Mats.get_mat("black"), Vector3(s * 0.15, 0.49, 0.32), Vector3(1, 1, 0.5), 12)
		B.sphere(body, 0.02, Mats.get_mat("white"), Vector3(s * 0.15 + 0.02, 0.52, 0.355), Vector3.ONE, 6)
		var wing := Node3D.new()
		wing.name = "wing" + ("L" if s < 0 else "R")
		wing.position = Vector3(s * 0.32, 0.4, 0)
		body.add_child(wing)
		B.sphere(wing, 0.13, Mats.get_mat("teal_dark"), Vector3(s * 0.07, -0.05, 0), Vector3(0.45, 1.25, 0.8), 12)
		B.sphere(body, 0.045, Mats.get_mat("teal_dark"), Vector3(s * 0.1, 0.05, 0.05), Vector3(1.2, 0.7, 1.4), 8)
	B.cyl(body, 0.0, 0.055, 0.12, Mats.get_mat("orange_beak"), Vector3(0, 0.41, 0.34), Vector3(90, 0, 0), 8)
	B.star(body, 0.085, Mats.get_mat("gold").duplicate(), Vector3(0, 0.2, 0.335))
	return n

static func flap(pico: Node3D, t: float) -> void:
	var body := pico.get_node("body")
	var a := sin(t * 14.0) * 28.0
	body.get_node("wingL").rotation_degrees.z = -a
	body.get_node("wingR").rotation_degrees.z = a

# ---- Mrs Marigold: hedgehog shopkeeper -----------------------------------------------
static func marigold() -> Node3D:
	var n := Node3D.new()
	n.name = "Marigold"
	var body := Node3D.new()
	body.name = "body"
	n.add_child(body)
	B.sphere(body, 0.52, Mats.get_mat("hog_body"), Vector3(0, 0.55, -0.08), Vector3(1.05, 1.05, 1.0), 24)
	# spikes: rings of cones over the back
	var rng := RandomNumberGenerator.new()
	rng.seed = 4
	for i in 46:
		var a := rng.randf() * PI * 1.35 + PI * 0.825   # arc over back & sides (away from face)
		var el := rng.randf_range(-0.2, 1.15)
		var dir := Vector3(cos(a) * cos(el), sin(el), sin(a) * cos(el) * -1.0).normalized()
		dir.z = -absf(dir.z)
		var c := B.cyl(body, 0.0, 0.07, 0.34, Mats.get_mat("hog_spike"), Vector3(0, 0.55, -0.05) + dir * 0.5, Vector3.ZERO, 6)
		c.look_at_from_position(c.position, c.position + dir, Vector3.UP)
		c.rotate_object_local(Vector3.RIGHT, deg_to_rad(-90))
	B.sphere(body, 0.31, Mats.get_mat("hog_face"), Vector3(0, 0.5, 0.27), Vector3(1, 0.98, 0.85), 22)
	for s in [-1, 1]:
		B.sphere(body, 0.058, Mats.get_mat("black"), Vector3(s * 0.15, 0.62, 0.5), Vector3(1, 1.15, 0.6), 10)
		B.sphere(body, 0.018, Mats.get_mat("white"), Vector3(s * 0.15 + 0.02, 0.645, 0.535), Vector3.ONE, 6)
		B.sphere(body, 0.075, Mats.get_mat("pink"), Vector3(s * 0.27, 0.47, 0.42), Vector3(1, 0.7, 0.5), 8)
		B.sphere(body, 0.09, Mats.get_mat("hog_face"), Vector3(s * 0.3, 0.84, 0.1), Vector3(1, 1, 0.5), 10)
		var arm := Node3D.new()
		arm.name = "arm" + ("L" if s < 0 else "R")
		arm.position = Vector3(s * 0.42, 0.34, 0.2)
		body.add_child(arm)
		B.sphere(arm, 0.075, Mats.get_mat("hog_face"), Vector3(0, -0.1, 0.06), Vector3(1, 1.5, 1), 10)
	B.sphere(body, 0.07, Mats.get_mat("black"), Vector3(0, 0.51, 0.56), Vector3(1, 0.8, 0.8), 10)
	B.box(body, Vector3(0.62, 0.34, 0.12), Mats.get_mat("apron"), Vector3(0, 0.2, 0.36))
	B.box(body, Vector3(0.4, 0.2, 0.1), Mats.get_mat("apron"), Vector3(0, 0.45, 0.4))
	return n

# ---- Child avatar ------------------------------------------------------------------
static func avatar(kind: String, hex: String) -> Node3D:
	var n := Node3D.new()
	n.name = "Avatar"
	var fur := Mats.tinted("plaster", hex)
	fur.uv1_triplanar = false
	fur.albedo_texture = null
	fur.roughness = 0.8
	var light := Mats.tinted("plaster", "fff1d6")
	light.albedo_texture = null
	var body := Node3D.new()
	body.name = "body"
	n.add_child(body)
	B.capsule(body, 0.2, 0.55, Mats.tinted("roof_blue", "3c78b0").duplicate(), Vector3(0, 0.5, 0)).material_override.albedo_texture = null
	var head := Node3D.new()
	head.name = "head"
	head.position = Vector3(0, 0.98, 0)
	body.add_child(head)
	B.sphere(head, 0.3, fur, Vector3.ZERO, Vector3(1, 0.95, 0.95), 24)
	B.sphere(head, 0.13, light, Vector3(0, -0.07, 0.24), Vector3(1.1, 0.8, 0.8), 14)
	B.sphere(head, 0.032, Mats.get_mat("black"), Vector3(0, -0.03, 0.34), Vector3(1.2, 0.9, 0.8), 8)
	for s in [-1, 1]:
		B.sphere(head, 0.045, Mats.get_mat("black"), Vector3(s * 0.12, 0.05, 0.27), Vector3(1, 1.2, 0.6), 10)
		B.sphere(head, 0.014, Mats.get_mat("white"), Vector3(s * 0.12 + 0.012, 0.07, 0.3), Vector3.ONE, 6)
		match kind:
			"bear":
				B.sphere(head, 0.11, fur, Vector3(s * 0.22, 0.24, 0), Vector3(1, 1, 0.7), 12)
				B.sphere(head, 0.06, light, Vector3(s * 0.22, 0.24, 0.05), Vector3(1, 1, 0.5), 10)
			"fox", "cat":
				B.cyl(head, 0.0, 0.1, 0.24, fur, Vector3(s * 0.18, 0.32, 0), Vector3(0, 0, -s * 14), 10)
				B.cyl(head, 0.0, 0.055, 0.15, Mats.get_mat("pink"), Vector3(s * 0.18, 0.31, 0.03), Vector3(0, 0, -s * 14), 8)
			"rabbit":
				B.capsule(head, 0.075, 0.46, fur, Vector3(s * 0.12, 0.47, 0)).rotation_degrees.z = -s * 8
				B.capsule(head, 0.04, 0.34, Mats.get_mat("pink"), Vector3(s * 0.12, 0.47, 0.04)).rotation_degrees.z = -s * 8
		var leg := Node3D.new()
		leg.name = "leg" + ("L" if s < 0 else "R")
		leg.position = Vector3(s * 0.1, 0.3, 0)
		body.add_child(leg)
		B.cyl(leg, 0.07, 0.07, 0.3, fur, Vector3(0, -0.12, 0), Vector3.ZERO, 10)
		B.sphere(leg, 0.09, Mats.get_mat("wood_dark"), Vector3(0, -0.28, 0.03), Vector3(1, 0.6, 1.4), 10)
		var arm := Node3D.new()
		arm.name = "arm" + ("L" if s < 0 else "R")
		arm.position = Vector3(s * 0.25, 0.72, 0)
		body.add_child(arm)
		B.cyl(arm, 0.055, 0.055, 0.26, fur, Vector3(0, -0.12, 0), Vector3.ZERO, 10)
	if kind == "fox":
		B.sphere(body, 0.13, fur, Vector3(0, 0.3, -0.25), Vector3(0.7, 0.7, 1.6), 12)
		B.sphere(body, 0.07, light, Vector3(0, 0.3, -0.42), Vector3(0.8, 0.8, 1.0), 8)
	elif kind == "cat":
		B.cyl(body, 0.04, 0.035, 0.5, fur, Vector3(0, 0.45, -0.25), Vector3(-35, 0, 0), 8)
	elif kind == "rabbit":
		B.sphere(body, 0.09, light, Vector3(0, 0.3, -0.22), Vector3.ONE, 10)
	return n

static func animate_avatar(av: Node3D, t: float, moving: float) -> void:
	var body := av.get_node("body")
	var sw := sin(t * 11.0) * 32.0 * moving
	body.get_node("legL").rotation_degrees.x = sw
	body.get_node("legR").rotation_degrees.x = -sw
	body.get_node("armL").rotation_degrees.x = -sw * 0.8
	body.get_node("armR").rotation_degrees.x = sw * 0.8
	body.position.y = absf(sin(t * 11.0)) * 0.05 * moving + sin(t * 2.0) * 0.006 * (1.0 - moving)

# ---- scenery -------------------------------------------------------------------------
static func tree(parent: Node, pos: Vector3, s: float, seed_: int) -> Node3D:
	var n := Node3D.new()
	n.position = pos
	n.scale = Vector3.ONE * s
	parent.add_child(n)
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_
	B.cyl(n, 0.18, 0.3, 2.4, Mats.get_mat("trunk"), Vector3(0, 1.2, 0), Vector3.ZERO, 10)
	var mats := [Mats.get_mat("leaf1"), Mats.get_mat("leaf2"), Mats.get_mat("leaf3")]
	var blobs := [Vector3(0, 3.2, 0), Vector3(0.9, 2.7, 0.2), Vector3(-0.85, 2.8, -0.3), Vector3(0.1, 3.9, 0.3), Vector3(-0.2, 2.6, 0.9)]
	for i in blobs.size():
		var r := rng.randf_range(0.95, 1.35)
		B.sphere(n, r, mats[i % 3], blobs[i], Vector3(1, 0.88, 1), 14)
	return n

static func lamp_post(parent: Node, pos: Vector3) -> void:
	var n := Node3D.new()
	n.position = pos
	parent.add_child(n)
	B.cyl(n, 0.06, 0.1, 3.2, Mats.get_mat("black"), Vector3(0, 1.6, 0), Vector3.ZERO, 8)
	B.cyl(n, 0.16, 0.12, 0.14, Mats.get_mat("black"), Vector3(0, 0.07, 0), Vector3.ZERO, 8)
	B.sphere(n, 0.22, Mats.get_mat("lamp_glow"), Vector3(0, 3.35, 0), Vector3(1, 1.2, 1), 12)
	B.cyl(n, 0.0, 0.3, 0.2, Mats.get_mat("black"), Vector3(0, 3.65, 0), Vector3.ZERO, 8)
	B.solid_cyl(n, 0.15, 2.0, Vector3(0, 1, 0))

static func bench(parent: Node, pos: Vector3, rot_y: float) -> void:
	var n := Node3D.new()
	n.position = pos
	n.rotation_degrees.y = rot_y
	parent.add_child(n)
	var w := Mats.get_mat("wood")
	B.box(n, Vector3(1.6, 0.08, 0.5), w, Vector3(0, 0.5, 0))
	B.box(n, Vector3(1.6, 0.4, 0.07), w, Vector3(0, 0.82, -0.22), Vector3(-10, 0, 0))
	for s in [-1, 1]:
		B.box(n, Vector3(0.08, 0.5, 0.45), Mats.get_mat("black"), Vector3(s * 0.7, 0.25, 0))
	B.solid_box(n, Vector3(1.7, 0.9, 0.6), Vector3(0, 0.45, 0))

static func fountain(parent: Node) -> MeshInstance3D:
	var n := Node3D.new()
	parent.add_child(n)
	var st := Mats.get_mat("stone")
	B.cyl(n, 3.2, 3.3, 0.7, st, Vector3(0, 0.35, 0), Vector3.ZERO, 36)
	var water := B.cyl(n, 2.85, 2.85, 0.06, Mats.get_mat("water"), Vector3(0, 0.6, 0), Vector3.ZERO, 36)
	B.cyl(n, 0.5, 0.7, 1.4, st, Vector3(0, 1.1, 0), Vector3.ZERO, 20)
	B.cyl(n, 1.5, 0.6, 0.35, st, Vector3(0, 1.9, 0), Vector3.ZERO, 28)
	B.cyl(n, 1.3, 1.3, 0.05, Mats.get_mat("water"), Vector3(0, 2.1, 0), Vector3.ZERO, 28)
	B.cyl(n, 0.12, 0.2, 1.0, st, Vector3(0, 2.5, 0), Vector3.ZERO, 12)
	B.sphere(n, 0.3, Mats.get_mat("water"), Vector3(0, 3.1, 0), Vector3(1, 1.3, 1), 14)
	B.solid_cyl(n, 3.3, 1.2, Vector3(0, 0.6, 0))
	n.name = "Fountain"
	return water
