class_name MarketView
extends Node
## 3D presentation of the Fruit Market journey. All learning decisions come from JourneyModel (tested headlessly);
## this class only shows fruit, listens to taps, and speaks.

signal finished

class Stars extends Control:
	var n := 0
	func _init() -> void:
		custom_minimum_size = Vector2(250, 48)
		mouse_filter = Control.MOUSE_FILTER_IGNORE
	func _draw() -> void:
		for i in 5:
			var c := Vector2(24 + i * 48, 24)
			var pts := PackedVector2Array()
			for k in 10:
				var a := -PI / 2.0 + k * PI / 5.0
				var r := 22.0 if k % 2 == 0 else 9.5
				pts.append(c + Vector2(cos(a), sin(a)) * r)
			draw_colored_polygon(pts, Color("f4c94a") if i < n else Color(1, 1, 1, 0.55))
			pts.append(pts[0])
			draw_polyline(pts, Color(0.17, 0.13, 0.25, 0.5), 2.0)

var town: Town
var player: Player
var rig: CameraRig
var companion: Companion
var hud: Hud
var model: JourneyModel
var active := false
var _epoch := 0
var _stage: Node3D
var _fruits: Array = []
var _basket: Node3D
var _basket_items: Array = []     # [{kind, node}]
var _locked := false
var _counted := 0
var _ui: Control
var _answer_buttons: Array = []
var _guide_btn: Button

func start(m: JourneyModel) -> void:
	model = m
	active = true
	player.enabled = false
	player.visible = false
	player.stop()
	hud.town_controls(false)
	hud.prompt.visible = false
	var cam: Dictionary = town.market_cam
	rig.focus(cam["pos"], cam["look"], 44.0)
	companion.free_pos = town.tray.to_global(Vector3(-3.3, 1.5, 1.6))
	if _stage == null or not is_instance_valid(_stage):
		_stage = Node3D.new()
		town.tray.add_child(_stage)
	model.open()
	_show()

func stop() -> void:
	active = false
	_epoch += 1
	_clear()
	UI.clear(hud.journey)
	hud.hide_bubble()
	player.visible = true
	player.enabled = true
	companion.free_pos = null
	rig.follow(player)
	hud.town_controls(true)
	finished.emit()

# ------------------------------------------------------------------ helpers
func _clear() -> void:
	for c in _stage.get_children():
		c.queue_free()
	_fruits.clear()
	_basket = null
	_basket_items.clear()
	_answer_buttons.clear()
	_guide_btn = null
	_locked = false
	_counted = 0
	UI.clear(hud.journey)

func _say(text: String, who := "Pico") -> void:
	hud.say(text, who, 0.0, true)
	Game.speak(text)

func _wait(sec: float, ep: int) -> bool:
	await get_tree().create_timer(sec).timeout
	return ep == _epoch and active

func _positions(count: int, layout: String) -> Array:
	var out: Array = []
	if layout == "scatter":
		var cells: Array = range(10)
		var rng := RandomNumberGenerator.new()
		rng.seed = model.asked * 31 + count * 7 + 3
		for i in range(cells.size() - 1, 0, -1):
			var j := rng.randi_range(0, i)
			var t = cells[i]
			cells[i] = cells[j]
			cells[j] = t
		for i in count:
			var c: int = cells[i]
			out.append(Vector3(-2.35 + (c % 5) * 1.18 + rng.randf_range(-0.12, 0.12), 0, -0.28 + (c / 5) * 0.62 + rng.randf_range(-0.06, 0.06)))
	else:
		var sp := minf(0.8, 5.0 / maxf(count, 1))
		for i in count:
			out.append(Vector3((i - (count - 1) / 2.0) * sp, 0, 0.1))
	return out

func _spawn(kind: String, count: int, layout := "row") -> void:
	var pos := _positions(count, layout)
	for i in count:
		var f := Props.fruit(kind)
		f.scale = Vector3.ONE * 1.9
		f.position = pos[i]
		f.rotation_degrees.y = (i * 67) % 360
		_stage.add_child(f)
		var sb := StaticBody3D.new()
		sb.collision_layer = 8
		sb.collision_mask = 0
		sb.set_meta("fruit_index", i)
		var cs := CollisionShape3D.new()
		var sh := SphereShape3D.new()
		sh.radius = 0.2
		cs.shape = sh
		cs.position.y = 0.12
		sb.add_child(cs)
		f.add_child(sb)
		_fruits.append(f)
		# pop in
		f.scale = Vector3.ONE * 0.01
		var tw := create_tween()
		tw.tween_property(f, "scale", Vector3.ONE * 1.9, 0.25 + i * 0.03).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)

func _mark(f: Node3D, n: int) -> void:
	var l := B.label(f, str(n), 0.0038, Vector3(0, 0.55, 0), Color("14625f"), 14, Vector3.ZERO, true)
	l.font_size = 140
	l.no_depth_test = true
	var tw := create_tween()
	tw.tween_property(f, "position:y", f.position.y + 0.3, 0.12)
	tw.tween_property(f, "position:y", f.position.y, 0.14)
	Game.chime("tap")
	Game.speak(str(n))

func _count_all(list: Array, ep: int) -> void:
	for i in list.size():
		if not await _wait(0.8, ep):
			return
		_mark(list[i], i + 1)
	if await _wait(0.9, ep):
		_say("That makes %d!" % list.size())

func _celebrate() -> void:
	var p := CPUParticles3D.new()
	p.amount = 60
	p.one_shot = true
	p.explosiveness = 0.9
	p.lifetime = 1.8
	p.direction = Vector3.UP
	p.spread = 55.0
	p.initial_velocity_min = 4.0
	p.initial_velocity_max = 7.0
	p.gravity = Vector3(0, -7, 0)
	var sm := SphereMesh.new()
	sm.radius = 0.05
	sm.height = 0.1
	sm.radial_segments = 6
	sm.rings = 3
	p.mesh = sm
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	p.material_override = mat
	p.color_ramp = Gradient.new()
	p.color_ramp.colors = PackedColorArray([Color("f4c94a"), Color("2aa6a0"), Color("d7263d")])
	p.position = Vector3(0, 0.3, 0)
	_stage.add_child(p)
	p.emitting = true

func _btn_row(parent: Control, anchor_bottom := true) -> HBoxContainer:
	var h := UI.hbox(24)
	h.alignment = BoxContainer.ALIGNMENT_CENTER
	h.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	h.offset_top = -190
	h.offset_bottom = -36
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(h)
	return h

func _exit_button() -> void:
	var b := UI.button("← Map", "soft", Vector2(120, 64))
	b.position = Vector2(20, 16)
	b.pressed.connect(func(): stop())
	hud.journey.add_child(b)

# ------------------------------------------------------------------ steps
func _show() -> void:
	_epoch += 1
	var ep := _epoch
	_clear()
	_exit_button()
	var sk := Curriculum.skill(model.skill_id)
	match model.step:
		"discover":
			var mix := ["apple", "pear", "orange", "strawberry", "apple", "pear"]
			for i in mix.size():
				_spawn(mix[i], 1)
				_fruits[i].position = Vector3((i - 2.5) * 0.85, 0, 0.1)
			_say("Oh dear! So many fruits and I can't count them all. Can you help me?", "Mrs Marigold")
			_wave_hog()
			var row := _btn_row(hud.journey)
			var b := UI.button("Yes, I'll help!", "teal", Vector2(340, 100))
			b.pressed.connect(func():
				model.go_step("learn")
				_show())
			row.add_child(b)
		"learn":
			var n: int = 3 if sk["max"] <= 3 else 5
			_spawn(Curriculum.FRUITS[0], n)
			_say("Watch me count! Then it's your turn.")
			_count_all.call_deferred(_fruits.duplicate(), ep)
			var row := _btn_row(hud.journey)
			var again := UI.button("▶ Watch again", "soft", Vector2(260, 90))
			again.pressed.connect(func():
				_epoch += 1
				for f in _fruits:
					for c in f.get_children():
						if c is Label3D:
							c.queue_free()
				_count_all.call_deferred(_fruits.duplicate(), _epoch))
			row.add_child(again)
			var go := UI.button("My turn!", "teal", Vector2(260, 90))
			go.pressed.connect(func():
				model.go_step("practise")
				_show())
			row.add_child(go)
		"practise", "review":
			_question_screen(ep)
		"apply":
			_apply_screen(ep)
		"master":
			_master_screen()
		"review_done":
			_review_done_screen()
		"done":
			_say("You can count all the way to 10! Look in your home for your treasures.")
			var row := _btn_row(hud.journey)
			var b := UI.button("Back to town", "teal", Vector2(300, 90))
			b.pressed.connect(func(): stop())
			row.add_child(b)

func _wave_hog() -> void:
	var arm: Node3D = town.marigold.get_node("body/armR")
	var tw := create_tween()
	for i in 3:
		tw.tween_property(arm, "rotation_degrees:z", -50.0, 0.25)
		tw.tween_property(arm, "rotation_degrees:z", 10.0, 0.25)
	tw.tween_property(arm, "rotation_degrees:z", 0.0, 0.2)

func _question_screen(ep: int) -> void:
	var a: Dictionary = model.act
	var review := model.step == "review"
	_spawn(model.fruit, a["count"], a["layout"])
	if review:
		var l := UI.label("Warm-up %d of %d" % [model.q + 1, Review.QUESTIONS], 34, UI.INK, true)
		l.set_anchors_preset(Control.PRESET_CENTER_TOP)
		l.offset_top = 22
		hud.journey.add_child(l)
		l.position.x = 560
	else:
		var st := Stars.new()
		st.n = model.stars()
		st.position = Vector2(1000, 22)
		hud.journey.add_child(st)
	_say(("Let's warm up! How many?" if model.q == 0 else "How many are there?") if review else ("Let's try a smaller one. How many?" if a["support"] else "How many are there?"))
	var row := _btn_row(hud.journey)
	for n in a["options"]:
		var b := UI.color_button(str(n), Color.WHITE, Vector2(170, 150), 92)
		b.pressed.connect(_on_answer.bind(int(n), b))
		row.add_child(b)
		_answer_buttons.append(b)
	_guide_btn = UI.button("Count with me", "soft", Vector2(280, 76))
	_guide_btn.position = Vector2(1220 - 300, 560)
	_guide_btn.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	_guide_btn.offset_left = -310
	_guide_btn.offset_right = -20
	_guide_btn.offset_top = -270
	_guide_btn.offset_bottom = -194
	_guide_btn.pressed.connect(_start_guide)
	hud.journey.add_child(_guide_btn)
	if model.step == "practise" and model.asked >= 10 and not model.offered:
		var rw := UI.button("Watch Pico again", "soft", Vector2(300, 76))
		rw.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
		rw.offset_left = 20
		rw.offset_right = 320
		rw.offset_top = -270
		rw.offset_bottom = -194
		rw.pressed.connect(func():
			model.rewatch()
			_show())
		hud.journey.add_child(rw)

func _start_guide() -> void:
	model.guide()
	_counted = 0
	if _guide_btn != null:
		_guide_btn.visible = false
	_say("Tap each one to count it.")
	for f in _fruits:
		_pulse(f)

func _pulse(f: Node3D) -> void:
	var tw := create_tween().set_loops(2)
	tw.tween_property(f, "scale", Vector3.ONE * 2.15, 0.25)
	tw.tween_property(f, "scale", Vector3.ONE * 1.9, 0.25)

func _on_answer(n: int, btn: Button) -> void:
	if _locked or not active:
		return
	var r := model.answer(n)
	if r["correct"]:
		_locked = true
		btn.add_theme_stylebox_override("normal", UI.style(Color("9be39a")))
		Game.chime("ok")
		_say("Yes! %d!" % r["count"])
		for f in _fruits:
			var tw := create_tween()
			tw.tween_property(f, "position:y", f.position.y + 0.2, 0.15)
			tw.tween_property(f, "position:y", f.position.y, 0.15)
		var ep := _epoch
		if await _wait(1.3, ep):
			_show()
	else:
		Game.chime("soft")
		btn.disabled = true
		_say("Not quite — let's count them together!")
		_start_guide()

func _unhandled_input(e: InputEvent) -> void:
	if not active or not (e is InputEventMouseButton) or not e.pressed or e.button_index != MOUSE_BUTTON_LEFT:
		return
	var cam := get_viewport().get_camera_3d()
	if cam == null:
		return
	var from := cam.project_ray_origin(e.position)
	var to := from + cam.project_ray_normal(e.position) * 60.0
	var q := PhysicsRayQueryParameters3D.create(from, to, 8)
	var hit := cam.get_world_3d().direct_space_state.intersect_ray(q)
	if hit.is_empty():
		return
	var body: Node = hit["collider"]
	if model.step == "apply":
		_apply_tap(body)
	elif body.has_meta("fruit_index") and model.guided and (model.step == "practise" or model.step == "review"):
		var f: Node3D = body.get_parent()
		for c in f.get_children():
			if c is Label3D:
				return
		_counted += 1
		_mark(f, _counted)
		if _counted == _fruits.size():
			_say("That makes %d!" % _counted)

# ------------------------------------------------------------------ apply (shopping mission)
func _apply_screen(ep: int) -> void:
	_say("Please fill my basket: %s!" % model.order_text(), "Mrs Marigold")
	_wave_hog()
	var kinds: Array = []
	for x in model.order:
		kinds.append(x["fruit"])
	for k in Curriculum.FRUITS:
		if kinds.size() < 3 and not kinds.has(k):
			kinds.append(k)
	for i in kinds.size():
		var heap := Props.fruit_pile(kinds[i], 2)
		heap.scale = Vector3.ONE * 1.5
		heap.position = Vector3(-2.35 + i * 1.15, 0, -0.1)
		_stage.add_child(heap)
		var sb := StaticBody3D.new()
		sb.collision_layer = 8
		sb.collision_mask = 0
		sb.set_meta("heap", kinds[i])
		var cs := CollisionShape3D.new()
		var sh := BoxShape3D.new()
		sh.size = Vector3(0.7, 0.55, 0.7)
		cs.shape = sh
		cs.position.y = 0.25
		sb.add_child(cs)
		heap.add_child(sb)
	_basket = Props.basket()
	_basket.scale = Vector3.ONE * 1.5
	_basket.position = Vector3(1.9, 0, 0.1)
	_stage.add_child(_basket)
	var order := UI.panel()
	order.position = Vector2(20, 100)
	order.custom_minimum_size = Vector2(220, 0)
	var v := UI.vbox(2)
	order.add_child(v)
	v.add_child(UI.label("The order", 26, UI.TEAL))
	for x in model.order:
		v.add_child(UI.label("%d  %s" % [x["n"], Curriculum.plural(x["fruit"], x["n"])], 40))
	hud.journey.add_child(order)
	var row := _btn_row(hud.journey)
	var cnt := UI.button("Count my basket", "soft", Vector2(300, 90))
	cnt.pressed.connect(func():
		model.count_basket()
		_count_basket())
	row.add_child(cnt)
	var done := UI.button("Done!", "teal", Vector2(260, 90))
	done.pressed.connect(_on_done)
	row.add_child(done)

func _slot(k: int) -> Vector3:
	return Vector3(((k % 4) - 1.5) * 0.17, 0.24 + (k / 8) * 0.16, (((k / 4) % 2) - 0.5) * 0.2)

func _apply_tap(body: Node) -> void:
	if _locked:
		return
	if body.has_meta("heap"):
		var kind: String = body.get_meta("heap")
		if not model.add_fruit(kind):
			return
		var from_node: Node3D = body.get_parent()
		var f := Props.fruit(kind)
		f.scale = Vector3.ONE * 0.9
		f.position = _basket.to_local(from_node.global_position + Vector3(0, 0.6, 0))
		_basket.add_child(f)
		var sb := StaticBody3D.new()
		sb.collision_layer = 8
		sb.collision_mask = 0
		sb.set_meta("in_basket", kind)
		var cs := CollisionShape3D.new()
		var sh := SphereShape3D.new()
		sh.radius = 0.15
		cs.shape = sh
		cs.position.y = 0.1
		sb.add_child(cs)
		f.add_child(sb)
		_basket_items.append({"kind": kind, "node": f})
		var k := _basket_items.size() - 1
		var mid := (f.position + _slot(k)) / 2.0 + Vector3(0, 0.7, 0)
		var tw := create_tween()
		tw.tween_property(f, "position", mid, 0.18).set_ease(Tween.EASE_OUT)
		tw.tween_property(f, "position", _slot(k), 0.16).set_ease(Tween.EASE_IN)
		Game.chime("tap")
	elif body.has_meta("in_basket"):
		var kind: String = body.get_meta("in_basket")
		for i in range(_basket_items.size() - 1, -1, -1):
			if _basket_items[i]["kind"] == kind:
				model.remove_fruit(kind)
				_basket_items[i]["node"].queue_free()
				_basket_items.remove_at(i)
				break
		for i in _basket_items.size():
			_basket_items[i]["node"].position = _slot(i)

func _count_basket() -> void:
	var ep := _epoch
	var nodes: Array = _basket_items.map(func(it): return it["node"])
	for f in nodes:
		for c in f.get_children():
			if c is Label3D:
				c.queue_free()
	_count_basket_run.call_deferred(nodes, ep)

func _count_basket_run(nodes: Array, ep: int) -> void:
	for i in nodes.size():
		if not await _wait(0.75, ep):
			return
		if not is_instance_valid(nodes[i]):
			return
		_mark(nodes[i], i + 1)
	if await _wait(0.8, ep):
		_say("Your basket has %d!" % nodes.size(), "Mrs Marigold")

func _on_done() -> void:
	if _locked:
		return
	var r := model.submit_order()
	if r["correct"]:
		_locked = true
		Game.chime("win")
		_say(r["message"], "Mrs Marigold")
		_celebrate()
		var ep := _epoch
		if await _wait(1.8, ep):
			_show()
	else:
		Game.chime("soft")
		_say(r["message"], "Mrs Marigold")
		_count_basket()

# ------------------------------------------------------------------ master & review wrap-up
func _awards_panel(list: Array) -> Control:
	var p := UI.panel(Vector2(560, 0))
	var v := UI.vbox(4)
	p.add_child(v)
	v.add_child(UI.label("New for your home", 28, UI.TEAL))
	for i in mini(list.size(), 4):
		v.add_child(UI.label(list[i]["title"], 28))
	if list.size() > 4:
		v.add_child(UI.label("...and %d more at home!" % (list.size() - 4), 26, UI.TEAL))
	p.position = Vector2(700, 232)
	return p

func _master_screen() -> void:
	var out := model.master_outcome()
	var st: Dictionary = out["status"]
	var sk := Curriculum.skill(model.skill_id)
	var msg: String
	var row := _btn_row(hud.journey)
	if out["result"] == "reinforce":
		msg = "You're doing well! Let's count together a bit more so it feels easy." if out["via"] == "guided-counting" else "Nearly there! A little more practice and it'll feel easy."
		var go := UI.button("Keep practising", "teal", Vector2(330, 90))
		go.pressed.connect(func():
			model.go_step("learn" if out["via"] == "guided-counting" else "practise")
			_show())
		row.add_child(go)
		var later_b := UI.button("Play later", "soft", Vector2(240, 90))
		later_b.pressed.connect(func(): stop())
		row.add_child(later_b)
	else:
		msg = "You really can do \"%s\"! I saw it myself." % sk["title"]
		_celebrate()
		Game.chime("win")
		if out["result"] == "next-skill":
			var nx := UI.button("Next challenge", "teal", Vector2(330, 90))
			nx.pressed.connect(func():
				model.next_skill()
				_show())
			row.add_child(nx)
		var home := UI.button("Back to town", "soft", Vector2(280, 90))
		home.pressed.connect(func(): stop())
		row.add_child(home)
	_say(msg)
	var info := UI.panel(Vector2(620, 0))
	info.position = Vector2(40, 232)
	info.add_child(UI.label("%s — %s\n%d of the last %d answers were done all by yourself." % [sk["title"], "mastered" if st["mastered"] else "growing", st["recentIndependent"], Curriculum.WINDOW], 28))
	hud.journey.add_child(info)
	var aw := model.awards_to_show()
	if not aw.is_empty():
		hud.journey.add_child(_awards_panel(aw))

func _review_done_screen() -> void:
	var ok := model.review_passed()
	var sk := Curriculum.skill(model.rs)
	var row := _btn_row(hud.journey)
	if ok:
		_say("Wow, you remembered %s! Your brain is getting stronger." % sk["title"].to_lower())
		_celebrate()
		Game.chime("win")
	else:
		_say("That one was a bit tricky today — that's okay! Let's practise %s together." % sk["title"].to_lower())
		var again := UI.button("Practise it again", "teal", Vector2(360, 90))
		again.pressed.connect(func():
			model.review_again()
			_show())
		row.add_child(again)
	var cont := UI.button("On to the market" if ok else "Not now", "teal" if ok else "soft", Vector2(330, 90))
	cont.pressed.connect(func():
		model.after_review()
		_show())
	row.add_child(cont)
	var aw := model.awards_to_show()
	if not aw.is_empty():
		hud.journey.add_child(_awards_panel(aw))
