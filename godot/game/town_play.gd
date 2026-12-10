class_name TownPlay
extends Node3D
## Free play in the town square: things a child can tap any time, each with a tiny
## learning moment (counting, numbers, colours, animal names and sounds).
## Nothing here is scored or required; it never blocks the lessons.

var hud: Hud
var player: Node3D
var _balls: Array = []
var _kicks := 0
var _t := 0.0
var _critters: Array = []      # {node, kind, mode, centre, r, speed, phase, hop}
var _balloons: Array = []      # {node, n, colour, popped, base}
var _stars: Array = []
var _met := {}
var _popped := 0
var _stars_found := 0
var _splashes := 0
var _respawn_balloons := -1.0
var _fx: Node3D
var _fountain_spray: CPUParticles3D

const ANIMALS := {
	"dog": ["1f436", "The dog says woof woof!"],
	"cat": ["1f431", "The cat says meow!"],
	"duck": ["1f986", "The duck says quack quack!"],
	"chicken": ["1f414", "The chicken says cluck cluck!"],
	"rabbit": ["1f430", "The rabbit goes hop, hop, hop!"],
	"frog": ["1f438", "The frog says ribbit!"],
	"butterfly": ["1f98b", "A butterfly! It flutters its wings."],
	"bee": ["1f41d", "The bee says buzz buzz!"],
	"bird": ["1f426", "The bird says tweet tweet!"],
	"ladybird": ["1f41e", "A ladybird! Can you count its spots?"],
}
const BALLOON_COLOURS := [["red", "e84a5f"], ["orange", "f39c33"], ["yellow", "f4d03f"], ["green", "58b368"], ["blue", "4a90d9"], ["purple", "9b6fd1"]]

func _ready() -> void:
	_fx = Node3D.new()
	add_child(_fx)
	# ground animals wander in loops around the plaza edge and on the grass
	var walkers := [["dog", Vector3(-8, 0, 6), 2.2], ["cat", Vector3(9, 0, 5), 2.0], ["duck", Vector3(0, 0.3, 0), 2.1],
		["chicken", Vector3(-4, 0, -10.5), 1.8], ["rabbit", Vector3(8, 0, 10.5), 1.8], ["frog", Vector3(-11.5, 0, 0), 1.5]]
	for w in walkers:
		_add_critter(w[0], "walk", w[1], w[2])
	var fliers := [["butterfly", Vector3(5, 0, 4), 3.0], ["butterfly", Vector3(-6, 0, -6), 2.4], ["bee", Vector3(8, 0, -8), 2.0],
		["bird", Vector3(0, 0, 0), 9.0], ["ladybird", Vector3(-4, 0, 10), 1.6], ["butterfly", Vector3(12, 0, 2), 2.0]]
	for f in fliers:
		_add_critter(f[0], "fly", f[1], f[2])
	_make_balloons()
	_make_stars()
	_make_fountain_tap()
	_make_ball(Vector3(-3.5, 0.6, 9.5), ["e84a5f", "fffdf4", "4a90d9", "fffdf4", "f4d03f", "fffdf4"])
	_make_ball(Vector3(6.5, 0.6, -2.0), ["58b368", "fffdf4", "f39c33", "fffdf4", "9b6fd1", "fffdf4"])

# ---------------------------------------------------------------- builders
func _tap_area(parent: Node3D, r: float, meta: Dictionary, centre := Vector3.ZERO) -> Area3D:
	var a := Area3D.new()
	a.collision_layer = 4
	a.collision_mask = 0
	a.set_meta("play", true)
	for k in meta:
		a.set_meta(k, meta[k])
	var cs := CollisionShape3D.new()
	var sh := SphereShape3D.new()
	sh.radius = r
	cs.shape = sh
	a.add_child(cs)
	a.position = centre
	parent.add_child(a)
	return a

func _add_critter(kind: String, mode: String, centre: Vector3, r: float) -> void:
	var n := Node3D.new()
	add_child(n)
	var rig := Art.place_rig(n, kind, Vector3.ZERO, 1.25 if mode == "walk" else 1.6, mode == "walk")
	var h := 0.45 if mode == "walk" else 0.0
	_tap_area(n, 0.8 if mode == "walk" else 0.6, {"kind": "critter", "animal": kind}, Vector3(0, h, 0))
	_critters.append({"node": n, "rig": rig, "kind": kind, "mode": mode, "centre": centre, "r": r,
		"speed": randf_range(0.22, 0.4) * (1.0 if randf() < 0.5 else -1.0), "phase": randf() * TAU, "hop": 0.0,
		"h": randf_range(1.6, 3.2), "last": Vector3.ZERO})

func _pivot(rig: Node3D, name: String) -> Node3D:
	return rig.get_node_or_null(name)

func _make_ball(pos: Vector3, stripes: Array) -> void:
	var b := RigidBody3D.new()
	b.position = pos
	b.mass = 0.4
	b.linear_damp = 0.6
	b.angular_damp = 0.8
	b.collision_layer = 2
	b.collision_mask = 1 | 2
	var pm := PhysicsMaterial.new()
	pm.bounce = 0.55
	pm.friction = 0.6
	b.physics_material_override = pm
	var cs := CollisionShape3D.new()
	var sh := SphereShape3D.new()
	sh.radius = 0.45
	cs.shape = sh
	b.add_child(cs)
	var img := Image.create(256, 64, false, Image.FORMAT_RGB8)
	for x in 256:
		var col := Color(stripes[int(x * stripes.size() / 256.0)])
		for y in 64:
			img.set_pixel(x, y, col)
	var m := StandardMaterial3D.new()
	m.albedo_texture = ImageTexture.create_from_image(img)
	m.roughness = 0.35
	m.rim_enabled = true
	m.rim = 0.3
	var mi := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.45
	sm.height = 0.9
	mi.mesh = sm
	mi.material_override = m
	b.add_child(mi)
	add_child(b)
	_tap_area(b, 0.75, {"kind": "ball"})
	_balls.append(b)

func _kick(b: RigidBody3D, dir: Vector3, power: float) -> void:
	dir.y = 0.0
	if dir.length() < 0.01:
		dir = Vector3(randf() - 0.5, 0, randf() - 0.5)
	b.apply_central_impulse(dir.normalized() * power + Vector3.UP * power * 0.45)
	b.apply_torque_impulse(Vector3(randf() - 0.5, 0, randf() - 0.5) * 0.3)

func _balloon_mat(hex: String) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(hex)
	m.roughness = 0.25
	m.metallic_specular = 0.8
	m.rim_enabled = true
	m.rim = 0.4
	return m

func _make_balloons() -> void:
	for b in _balloons:
		if is_instance_valid(b["node"]):
			b["node"].queue_free()
	_balloons.clear()
	var cols := BALLOON_COLOURS.duplicate()
	cols.shuffle()
	for i in 5:
		var n := Node3D.new()
		var spots := [Vector3(-5.8, 2.3, 3.0), Vector3(-4.3, 2.9, 4.2), Vector3(4.3, 2.9, 4.2), Vector3(5.8, 2.3, 3.0), Vector3(-2.6, 2.5, 5.0)]
		var base: Vector3 = spots[i]
		n.position = base
		add_child(n)
		var col: Array = cols[i]
		var bm := _balloon_mat(col[1])
		B.sphere(n, 0.42, bm, Vector3.ZERO, Vector3(1, 1.18, 1), 14).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		B.cyl(n, 0.0, 0.07, 0.1, bm, Vector3(0, -0.52, 0), Vector3.ZERO, 6).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var string := B.cyl(n, 0.008, 0.008, 1.6, Mats.get_mat("white"), Vector3(0, -1.35, 0), Vector3.ZERO, 4)
		string.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var l := B.label(n, str(i + 1), 0.012, Vector3(0, 0, 0), Color.WHITE, 10, Vector3.ZERO, true)
		l.font_size = 64
		l.outline_modulate = Color(col[1]).darkened(0.4)
		_tap_area(n, 0.6, {"kind": "balloon", "index": i})
		_balloons.append({"node": n, "n": i + 1, "colour": col[0], "hex": col[1], "popped": false, "base": base})
	_popped = 0

func _make_stars() -> void:
	var spots := [Vector3(-12.5, 0, 2), Vector3(12.5, 0, -3), Vector3(-3, 0, -12.5), Vector3(4, 0, 12.8), Vector3(9.5, 0, 9.5)]
	for p in spots:
		var n := Node3D.new()
		n.position = p + Vector3(0, 0.9, 0)
		add_child(n)
		B.star(n, 0.38, Mats.get_mat("gold")).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_tap_area(n, 0.7, {"kind": "star"})
		_stars.append(n)

func _make_fountain_tap() -> void:
	var a := _tap_area(self, 3.2, {"kind": "fountain"}, Vector3(0, 1.0, 0))
	a.get_child(0).shape.radius = 3.0
	_fountain_spray = _burst(Color("bfe9fa"), 120, 1.8, 7.0)
	_fountain_spray.position = Vector3(0, 3.1, 0)
	_fountain_spray.spread = 35.0

func _burst(col: Color, amount := 24, life := 0.9, speed := 3.0) -> CPUParticles3D:
	var p := CPUParticles3D.new()
	p.emitting = false
	p.one_shot = true
	p.amount = amount
	p.lifetime = life
	p.explosiveness = 0.95
	p.direction = Vector3.UP
	p.spread = 180.0
	p.initial_velocity_min = speed * 0.5
	p.initial_velocity_max = speed
	p.gravity = Vector3(0, -6, 0)
	p.scale_amount_min = 0.6
	p.scale_amount_max = 1.2
	var sm := SphereMesh.new()
	sm.radius = 0.11
	sm.height = 0.22
	sm.radial_segments = 6
	sm.rings = 3
	var m := StandardMaterial3D.new()
	m.albedo_color = col
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	sm.material = m
	p.mesh = sm
	_fx.add_child(p)
	return p

func _pop_fx(at: Vector3, col: Color, amount := 28) -> void:
	var p := _burst(col, amount)
	p.global_position = at
	p.emitting = true
	get_tree().create_timer(2.0).timeout.connect(p.queue_free)

## In lessons and the market the camera is close to a building: keep fliers and balloons out of shot.
func set_town_focus(on: bool) -> void:
	for c in _critters:
		if c["mode"] == "fly":
			c["node"].visible = on
	for b in _balloons:
		b["node"].visible = on and not b["popped"]

# ---------------------------------------------------------------- taps
## Called by Main when a tap ray hits an Area3D with meta "play". Returns true when handled.
func tap(a: Area3D) -> bool:
	match a.get_meta("kind", ""):
		"critter":
			_tap_critter(a)
		"balloon":
			_tap_balloon(a)
		"star":
			_tap_star(a)
		"fountain":
			_tap_fountain()
		"ball":
			var b: RigidBody3D = a.get_parent()
			var from: Vector3 = player.global_position if player != null else b.global_position + Vector3(0, 0, 1)
			_kick(b, b.global_position - from, 3.2)
			_kicks += 1
			_say("Kick! That's %d kick%s. Walk into the ball to push it too!" % [_kicks, "" if _kicks == 1 else "s"])
		_:
			return false
	return true

func _say(text: String, chime := "tap") -> void:
	if hud != null:
		hud.say(text, "Pico", 4.0)
	Game.chime(chime)
	Game.speak(text)

func _tap_critter(a: Area3D) -> void:
	var kind: String = a.get_meta("animal")
	for c in _critters:
		if c["node"] == a.get_parent():
			c["hop"] = 1.0
	_pop_fx(a.global_position + Vector3(0, 0.4, 0), Color("ffd166"), 12)
	var first := not _met.has(kind)
	_met[kind] = true
	var line: String = ANIMALS[kind][1]
	if first:
		line += " You have met %d animal friend%s." % [_met.size(), "" if _met.size() == 1 else "s"]
	_say(line)

func _tap_balloon(a: Area3D) -> void:
	var i: int = a.get_meta("index")
	var b: Dictionary = _balloons[i]
	if b["popped"]:
		return
	b["popped"] = true
	_popped += 1
	var n: Node3D = b["node"]
	_pop_fx(n.global_position, Color(b["hex"]), 36)
	n.visible = false
	(a.get_child(0) as CollisionShape3D).set_deferred("disabled", true)
	if _popped >= _balloons.size():
		_say("Pop! You popped all %d balloons! One, two, three, four, five!" % _balloons.size(), "win")
		_respawn_balloons = 6.0
	else:
		_say("Pop! A %s balloon with number %d. That is %d popped!" % [b["colour"], b["n"], _popped], "ok")

func _tap_star(a: Area3D) -> void:
	var n: Node3D = a.get_parent()
	if not n.visible:
		return
	_stars_found += 1
	_pop_fx(n.global_position, Color("ffd34d"), 30)
	n.visible = false
	(a.get_child(0) as CollisionShape3D).set_deferred("disabled", true)
	var left := 0
	for s in _stars:
		if s.visible:
			left += 1
	if left == 0:
		_say("You found all the stars! Count with me: one, two, three, four, five!", "win")
		get_tree().create_timer(20.0).timeout.connect(func():
			for s in _stars:
				s.visible = true
				for ch in s.get_children():
					if ch is Area3D:
						(ch.get_child(0) as CollisionShape3D).disabled = false)
	else:
		_say("A shiny star! %d found, %d still hiding." % [_stars.size() - left, left], "ok")

func _tap_fountain() -> void:
	_splashes += 1
	_fountain_spray.restart()
	_fountain_spray.emitting = true
	if _splashes == 1:
		_say("Splash! That's 1 splash.")
	else:
		_say("Splash splash! That's %d splashes!" % _splashes)

# ---------------------------------------------------------------- motion
func _process(delta: float) -> void:
	_t += delta
	for c in _critters:
		var n: Node3D = c["node"]
		var rig: Node3D = c["rig"]
		var r: float = c["r"]
		var ctr: Vector3 = c["centre"]
		var walk: bool = c["mode"] == "walk"
		var p: Vector3
		if walk:
			# stroll in a loop, stopping for a little sniff now and then
			var stroll := clampf(sin(_t * 0.35 + c["phase"] * 2.0) * 3.0 + 1.5, 0.0, 1.0)
			c["phase"] += delta * c["speed"] * (stroll - 1.0)
			var ph: float = c["phase"] + _t * c["speed"]
			p = ctr + Vector3(cos(ph) * r, 0, sin(ph * 1.3) * r * 0.7)
		else:
			var ph: float = c["phase"] + _t * c["speed"]
			p = ctr + Vector3(cos(ph * 1.7) * r, c["h"] + sin(_t * 2.3 + c["phase"]) * 0.4, sin(ph * 1.1) * r)
		var vel: Vector3 = (p - c["last"]) / maxf(delta, 0.001)
		c["last"] = p
		n.position = p
		var spd := Vector2(vel.x, vel.z).length()
		if spd > 0.05 and spd < 50.0:
			n.rotation.y = lerp_angle(n.rotation.y, atan2(vel.x, vel.z), minf(1.0, delta * 6.0))
		c["hop"] = maxf(0.0, c["hop"] - delta * 1.6)
		var big: float = sin(c["hop"] * PI)
		var gait := clampf(spd / 0.6, 0.0, 1.0)
		var t: float = _t * (9.0 if walk else 30.0) + c["phase"]
		rig.position.y = big * (0.9 if walk else 0.6) + (absf(sin(t)) * 0.05 * gait if walk else 0.0)
		rig.rotation.y = big * TAU
		var la := _pivot(rig, "legs_a")
		var lb := _pivot(rig, "legs_b")
		if la != null:
			la.rotation.x = sin(t) * 0.55 * gait
		if lb != null:
			lb.rotation.x = -sin(t) * 0.55 * gait
		var wl := _pivot(rig, "wing_l")
		var wr := _pivot(rig, "wing_r")
		var flap: float = sin(t) * (0.9 if not walk else (0.15 + big * 0.9))
		if wl != null:
			wl.rotation.z = -flap
		if wr != null:
			wr.rotation.z = flap
		var tail := _pivot(rig, "tail")
		if tail != null:
			tail.rotation.y = sin(_t * (12.0 if big > 0.0 else 5.0)) * 0.4
	for b in _balloons:
		if not b["popped"]:
			var n: Node3D = b["node"]
			n.position = b["base"] + Vector3(sin(_t * 0.9 + b["n"]) * 0.12, sin(_t * 1.3 + b["n"] * 1.7) * 0.18, 0)
			n.rotation.z = sin(_t * 1.1 + b["n"]) * 0.08
	for s in _stars:
		s.rotation.y += delta * 1.6
		s.position.y = 0.9 + sin(_t * 2.0 + s.position.x) * 0.12
	# the player can dribble the balls by walking into them; balls that leave the plaza come home
	for b in _balls:
		if player != null and player.visible:
			var d: Vector3 = b.global_position - player.global_position
			d.y = 0.0
			if d.length() < 0.95 and b.linear_velocity.length() < 2.5:
				_kick(b, d, 0.9)
		if b.global_position.y < -3.0 or Vector2(b.global_position.x, b.global_position.z).length() > 26.0:
			b.linear_velocity = Vector3.ZERO
			b.global_position = Vector3(randf_range(-4, 4), 1.5, 9.5)
	if _respawn_balloons > 0.0:
		_respawn_balloons -= delta
		if _respawn_balloons <= 0.0:
			_make_balloons()
