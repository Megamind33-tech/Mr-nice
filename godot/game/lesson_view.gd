class_name LessonView
extends Node
## Plays a LessonModel (Art Studio, Museum, Health Clinic) as friendly full-screen cards in front of the
## building. Also hosts free drawing and free painting. Everything shown is driven by the model.

signal finished

var town: Town
var player: Player
var rig: CameraRig
var companion: Companion
var hud: Hud
var model: LessonModel
var active := false
var _epoch := 0
var _locked := false
var _stars: MarketView.Stars
var _sel: Array = []          # pick mission selection
var _placed: Array = []       # order mission taps
var _cards: Dictionary = {}   # pic id -> Button
var _canvas: ArtCanvas
var _palette: Dictionary = {} # colour id -> Button

func _guide() -> String:
	return Lessons.building(model.building)["guide"]

func start(m: LessonModel) -> void:
	model = m
	active = true
	player.enabled = false
	player.visible = false
	player.stop()
	hud.town_controls(false)
	hud.prompt.visible = false
	var cam := town.building_cam(m.building)
	rig.focus(cam["pos"], cam["look"], 46.0)
	companion.free_pos = cam["pico"]
	model.open()
	_show()

func stop() -> void:
	active = false
	_epoch += 1
	UI.clear(hud.journey)
	hud.hide_bubble()
	player.visible = true
	player.enabled = true
	companion.free_pos = null
	rig.follow(player)
	hud.town_controls(true)
	finished.emit()

func _say(text: String) -> void:
	hud.say(text, _guide(), 0.0, true)
	Game.speak(text)

func _wait(sec: float, ep: int) -> bool:
	await get_tree().create_timer(sec).timeout
	return ep == _epoch and active

func _chrome(with_stars := true) -> void:
	UI.clear(hud.journey)
	var shade := ColorRect.new()          # calms the 3D scene behind so cards are easy to read
	shade.color = Color(0.17, 0.13, 0.25, 0.30)
	shade.set_anchors_preset(Control.PRESET_FULL_RECT)
	shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.journey.add_child(shade)
	var b := UI.button("← Map", "soft", Vector2(150, 64))
	b.position = Vector2(20, 16)
	b.pressed.connect(func(): stop())
	hud.journey.add_child(b)
	var tp := UI.button("Topics", "soft", Vector2(150, 64))
	tp.position = Vector2(190, 16)
	tp.pressed.connect(func(): _topics_screen())
	hud.journey.add_child(tp)
	if model.building == "studio":
		var d := UI.button("Draw", "soft", Vector2(120, 64))
		d.position = Vector2(360, 16)
		d.pressed.connect(func(): _art_screen("drawing"))
		hud.journey.add_child(d)
		var p := UI.button("Paint", "soft", Vector2(120, 64))
		p.position = Vector2(500, 16)
		p.pressed.connect(func(): _art_screen("painting"))
		hud.journey.add_child(p)
	if with_stars:
		_stars = MarketView.Stars.new()
		_stars.n = model.stars()
		_stars.set_anchors_preset(Control.PRESET_TOP_RIGHT)
		_stars.offset_left = -290
		_stars.offset_right = -30
		_stars.offset_top = 20
		hud.journey.add_child(_stars)

func _center_below_bubble() -> CenterContainer:
	var c := CenterContainer.new()
	c.set_anchors_preset(Control.PRESET_FULL_RECT)
	c.offset_top = 210
	c.offset_bottom = -160
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.journey.add_child(c)
	return c

func _bottom_row() -> HBoxContainer:
	var h := UI.hbox(24)
	h.alignment = BoxContainer.ALIGNMENT_CENTER
	h.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	h.offset_top = -150
	h.offset_bottom = -30
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.journey.add_child(h)
	return h

## Longest text among options shown together (so they all use the same font size).
func _fit_text(opts: Array) -> String:
	var best := ""
	for o in opts:
		if o["k"] == "text" and str(o["id"]).length() > best.length():
			best = str(o["id"])
	return best

## A tappable card showing a swatch or picture (optionally with a caption under it).
func _card(opt: Dictionary, px: float, caption := "", fit := "") -> Button:
	var b := UI.button("", "soft", Vector2(px + 36, px + 36 + (46 if caption != "" else 0)))
	var pic := Pic.make(opt["k"], opt["id"], px)
	pic.fit_text = fit
	pic.set_anchors_preset(Control.PRESET_TOP_WIDE)
	pic.offset_left = 18
	pic.offset_right = -18
	pic.offset_top = 18
	pic.offset_bottom = 18 + px
	pic.name = "pic"
	b.add_child(pic)
	if caption != "":
		var l := UI.label(caption, 28, UI.INK, true)
		l.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
		l.offset_top = -52
		l.offset_bottom = -10
		l.mouse_filter = Control.MOUSE_FILTER_IGNORE
		b.add_child(l)
	return b

## A row (or two) of pictures: shrinks to fit when a question shows many things (e.g. 17 apples).
func _show_row(show: Array, max_px: float) -> Control:
	var n := show.size()
	var per := mini(n, 10)
	var px := clampf(1000.0 / maxf(per, 1) - 16.0, 40.0, max_px)
	var g := GridContainer.new()
	g.columns = per
	g.add_theme_constant_override("h_separation", 10)
	g.add_theme_constant_override("v_separation", 6)
	var fit := _fit_text(show)
	for o in show:
		var pc := Pic.make(o["k"], o["id"], px)
		pc.fit_text = fit
		g.add_child(pc)
	return g

## Question area. One or two pictures: a big framed picture on the left, answers on the right
## (phones are wide and short). Many pictures (counting): a row above slightly smaller answers.
## Returns [options HBox, option picture size].
func _question_layout(q: Dictionary) -> Array:
	var c := _center_below_bubble()
	var show: Array = q["show"]
	var n_opt: int = q["options"].size()
	if not show.is_empty() and show.size() <= 2:
		var row := UI.hbox(56)
		row.alignment = BoxContainer.ALIGNMENT_CENTER
		c.add_child(row)
		var frame := UI.panel()
		frame.add_theme_stylebox_override("panel", UI.style(Color("fff6dc"), 36))
		var inner := MarginContainer.new()
		for side in ["left", "right", "top", "bottom"]:
			inner.add_theme_constant_override("margin_" + side, 18)
		frame.add_child(inner)
		inner.add_child(_show_row(show, 250.0 if show.size() == 1 else 150.0))
		row.add_child(frame)
		var h := UI.hbox(22)
		h.alignment = BoxContainer.ALIGNMENT_CENTER
		h.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		frame.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		row.add_child(h)
		return [h, 190.0 if n_opt <= 3 else 160.0]
	var v := UI.vbox(18)
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	c.add_child(v)
	if not show.is_empty():
		var wrap := CenterContainer.new()
		wrap.add_child(_show_row(show, 110))
		v.add_child(wrap)
	var h := UI.hbox(26)
	h.alignment = BoxContainer.ALIGNMENT_CENTER
	v.add_child(h)
	return [h, (160.0 if not show.is_empty() else 200.0) if n_opt <= 4 else 150.0]

func _pulse(node: Control) -> void:
	node.pivot_offset = node.size / 2.0
	var tw := create_tween()
	tw.tween_property(node, "scale", Vector2(1.1, 1.1), 0.12)
	tw.tween_property(node, "scale", Vector2.ONE, 0.16)

func _shake(node: Control) -> void:
	var x := node.position.x
	var tw := create_tween()
	for d in [-10, 10, -6, 6, 0]:
		tw.tween_property(node, "position:x", x + d, 0.05)

## Small burst of confetti from a card the child got right.
func _sparkle(card: Control) -> void:
	var p := CPUParticles2D.new()
	p.amount = 36
	p.one_shot = true
	p.explosiveness = 0.95
	p.lifetime = 0.9
	p.spread = 180.0
	p.initial_velocity_min = 220.0
	p.initial_velocity_max = 420.0
	p.gravity = Vector2(0, 600)
	p.scale_amount_min = 5.0
	p.scale_amount_max = 9.0
	p.color_ramp = Gradient.new()
	p.color_ramp.colors = PackedColorArray([Color("f4c94a"), Color("2aa6a0"), Color("e85d75"), Color("7f9fd6")])
	p.position = card.global_position - hud.journey.global_position + card.size / 2.0
	hud.journey.add_child(p)
	p.emitting = true
	get_tree().create_timer(2.0).timeout.connect(p.queue_free)

func _celebrate() -> void:
	var p := CPUParticles2D.new()
	p.amount = 70
	p.one_shot = true
	p.explosiveness = 0.9
	p.lifetime = 1.8
	p.direction = Vector2(0, -1)
	p.spread = 60.0
	p.initial_velocity_min = 380.0
	p.initial_velocity_max = 700.0
	p.gravity = Vector2(0, 700)
	p.scale_amount_min = 6.0
	p.scale_amount_max = 11.0
	p.color_ramp = Gradient.new()
	p.color_ramp.colors = PackedColorArray([Color("f4c94a"), Color("2aa6a0"), Color("d7263d")])
	p.position = Vector2(640, 560)
	hud.journey.add_child(p)
	p.emitting = true

# ------------------------------------------------------------------ steps
func _show() -> void:
	_epoch += 1
	_locked = false
	_sel = []
	_placed = []
	_cards.clear()
	_chrome(model.step in ["practise", "apply", "master"])
	var sk := model.skill()
	match model.step:
		"discover":
			_say(Lessons.building(model.building)["intro"])
			var row := _bottom_row()
			var go := UI.button("Let's go!", "teal", Vector2(300, 90))
			go.pressed.connect(func():
				model.go_step("learn")
				_show())
			row.add_child(go)
		"learn":
			_learn_screen(sk)
		"practise":
			_practise_screen()
		"review":
			_practise_screen()
		"review_done":
			_review_done_screen()
		"apply":
			_apply_screen()
		"master":
			_master_screen()
		"done":
			_say("You finished this topic! Tap Topics to pick another one - or paint something lovely." if model.building == "studio" else "You finished this topic! Tap Topics to pick another one.")
			var row := _bottom_row()
			var home := UI.button("Back to town", "teal", Vector2(300, 90))
			home.pressed.connect(func(): stop())
			row.add_child(home)

func _learn_screen(sk: Dictionary) -> void:
	_say(sk["learn"]["say"])
	var c := _center_below_bubble()
	var h := UI.hbox(26)
	c.add_child(h)
	var labels: Array = sk["learn"].get("labels", [])
	var n_show: int = sk["learn"]["show"].size()
	var lpx := clampf(1100.0 / maxf(n_show, 1) - 60.0, 70.0, 170.0)
	for i in n_show:
		var o: Dictionary = sk["learn"]["show"][i]
		var cap: String = labels[i] if i < labels.size() else ""
		var card := _card(o, lpx, cap)
		card.pressed.connect(func():
			_pulse(card)
			Game.chime("tap")
			Game.speak(cap if cap != "" else Lessons.option_name(o)))
		h.add_child(card)
	var row := _bottom_row()
	var again := UI.button("Hear it again", "soft", Vector2(280, 80))
	again.pressed.connect(func(): Game.speak(sk["learn"]["say"]))
	row.add_child(again)
	var go := UI.button("I'm ready!", "teal", Vector2(280, 80))
	go.pressed.connect(func():
		model.go_step("practise")
		_show())
	row.add_child(go)

func _practise_screen() -> void:
	var q: Dictionary = model.q
	var lead := ""
	if model.step == "review" and model.q_no == 0:
		lead = "Memory check! Let's see what you remember. "
	_say(lead + q["prompt"])
	var lay := _question_layout(q)
	var h: HBoxContainer = lay[0]
	var opx: float = lay[1]
	for i in q["options"].size():
		var o: Dictionary = q["options"][i]
		var card := _card(o, opx, "", _fit_text(q["options"]))
		card.pressed.connect(func(): _on_answer(i, card))
		h.add_child(card)
		_cards[i] = card
	var row := _bottom_row()
	var rep := UI.button("Hear it again", "soft", Vector2(280, 76))
	rep.pressed.connect(func(): Game.speak(q["prompt"]))
	row.add_child(rep)

func _on_answer(idx: int, card: Button) -> void:
	if _locked:
		return
	var ep := _epoch
	var q: Dictionary = model.q
	var o: Dictionary = q["options"][idx]
	var r := model.answer(idx)
	if r["correct"]:
		_locked = true
		Game.chime("ok")
		_pulse(card)
		_sparkle(card)
		card.add_theme_stylebox_override("normal", UI.style(Color("bfe8c8")))
		_say("Yes! That's %s." % Lessons.option_name(o))
		if not await _wait(1.3, ep):
			return
		_show()
	else:
		Game.chime("soft")
		_shake(card)
		card.disabled = true
		card.get_node("pic").set_dim(true)
		var names: Array = []
		for k in q["options"]:
			names.append(Lessons.option_name(k))
		_say("Not quite - that's okay! Let's look closely. " + q["prompt"])

# ---- apply missions
func _apply_screen() -> void:
	var m: Dictionary = model.mission
	match m["mode"]:
		"pick":
			_pick_screen(m)
		"order":
			_order_screen(m)
		"challenge":
			_challenge_screen(m)
		_:
			_paint_screen(m)

## One harder question, answered unaided. Reuses the practice card layout.
func _challenge_screen(m: Dictionary) -> void:
	var q: Dictionary = m["q"]
	_say("Challenge time! " + q["prompt"])
	var lay := _question_layout(q)
	var h: HBoxContainer = lay[0]
	var opx: float = lay[1]
	for i in q["options"].size():
		var card := _card(q["options"][i], opx, "", _fit_text(q["options"]))
		card.pressed.connect(func():
			if _locked:
				return
			var r := model.submit_challenge(i)
			if r["correct"]:
				card.add_theme_stylebox_override("normal", UI.style(Color("bfe8c8")))
			else:
				_shake(card)
				card.disabled = true
				card.get_node("pic").set_dim(true)
			_mission_done(r))
		h.add_child(card)
	var row := _bottom_row()
	var rep := UI.button("Hear it again", "soft", Vector2(280, 76))
	rep.pressed.connect(func(): Game.speak(q["prompt"]))
	row.add_child(rep)

## Topics: choose which track (letters, shapes, animals...) to play in this building.
func _topics_screen() -> void:
	UI.clear(hud.journey)
	_epoch += 1
	hud.hide_bubble()
	var shade := ColorRect.new()
	shade.color = Color(0.17, 0.13, 0.25, 0.55)
	shade.set_anchors_preset(Control.PRESET_FULL_RECT)
	hud.journey.add_child(shade)
	var back := UI.button("← Back", "soft", Vector2(150, 64))
	back.position = Vector2(20, 16)
	back.pressed.connect(func(): _show())
	hud.journey.add_child(back)
	var sc := ScrollContainer.new()
	sc.set_anchors_preset(Control.PRESET_FULL_RECT)
	sc.offset_left = 120
	sc.offset_right = -120
	sc.offset_top = 230
	sc.offset_bottom = -30
	hud.journey.add_child(sc)
	var v := UI.vbox(12)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(v)
	v.add_child(UI.label("What shall we learn?", 40, Color.WHITE, true))
	var cur := model.current_track()
	for t in Lessons.track_progress(model.attempts(), model.building):
		var b := UI.button("%s%s\n%s · %d of %d levels mastered" % ["► " if t["id"] == cur else "", t["title"], t["blurb"], t["mastered"], t["levels"]], "soft", Vector2(900, 110))
		b.pressed.connect(func():
			model.skip_review = false
			model.set_track(t["id"])
			model.open()
			_show())
		v.add_child(b)

func _mission_done(r: Dictionary) -> void:
	var ep := _epoch
	if r["correct"]:
		_locked = true
		Game.chime("win")
		_celebrate()
		_say(model.mission_message(true))
		if not await _wait(1.8, ep):
			return
		_show()
	else:
		Game.chime("soft")
		_say(model.mission_message(false))

func _pick_screen(m: Dictionary) -> void:
	_say(m["prompt"])
	var c := _center_below_bubble()
	var g := GridContainer.new()
	g.columns = 3
	g.add_theme_constant_override("h_separation", 22)
	g.add_theme_constant_override("v_separation", 18)
	c.add_child(g)
	for id in m["cards"]:
		var card := _card(_pic_opt(id), 104)
		card.pressed.connect(func():
			if _locked:
				return
			if _sel.has(id):
				_sel.erase(id)
				card.add_theme_stylebox_override("normal", UI.style(Color("fffdf4")))
			else:
				_sel.append(id)
				card.add_theme_stylebox_override("normal", UI.style(Color("9be0d8")))
			Game.chime("tap"))
		g.add_child(card)
		_cards[id] = card
	var row := _bottom_row()
	var help := UI.button("Help me", "soft", Vector2(240, 76))
	help.pressed.connect(func():
		model.mission_hint()
		_help_pick(m))
	row.add_child(help)
	var done := UI.button("Done!", "teal", Vector2(260, 76))
	done.pressed.connect(func():
		if _locked or _sel.is_empty():
			return
		var r := model.submit_pick(_sel)
		_mission_done(r)
		if not r["correct"]:
			_reset_pick(m))
	row.add_child(done)

func _pic_opt(id: String) -> Dictionary:
	return {"k": "pic", "id": id}

func _help_pick(m: Dictionary, speak := true) -> void:
	for id in _cards:
		if not m["good"].has(id):
			_cards[id].get_node("pic").set_dim(true)
	if speak:
		_say("I made the others fade. Which of these are right?")

func _reset_pick(m: Dictionary) -> void:
	_sel = []
	for id in _cards:
		_cards[id].add_theme_stylebox_override("normal", UI.style(Color("fffdf4")))
	_help_pick(m, false)

func _order_screen(m: Dictionary) -> void:
	_say(m["prompt"])
	var c := _center_below_bubble()
	var v := UI.vbox(26)
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	c.add_child(v)
	var slots := UI.hbox(20)
	slots.alignment = BoxContainer.ALIGNMENT_CENTER
	v.add_child(slots)
	var slot_nodes: Array = []
	for i in m["sequence"].size():
		var p := UI.panel(Vector2(150, 150))
		var holder := Control.new()
		holder.custom_minimum_size = Vector2(110, 110)
		p.add_child(holder)
		var n := UI.label(str(i + 1), 56, Color(UI.INK, 0.25), true)
		n.set_anchors_preset(Control.PRESET_FULL_RECT)
		n.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		holder.add_child(n)
		slots.add_child(p)
		slot_nodes.append(holder)
	var h := UI.hbox(22)
	h.alignment = BoxContainer.ALIGNMENT_CENTER
	v.add_child(h)
	for id in m["cards"]:
		var card := _card(_pic_opt(id), 120)
		card.pressed.connect(func():
			if _locked or _placed.has(id):
				return
			_placed.append(id)
			card.modulate.a = 0.0
			card.disabled = true
			var pic := Pic.make("pic", id, 110)
			slot_nodes[_placed.size() - 1].add_child(pic)
			Game.chime("tap")
			if _placed.size() == m["sequence"].size():
				_check_order(m, slot_nodes))
		h.add_child(card)
		_cards[id] = card
	var row := _bottom_row()
	var help := UI.button("Help me", "soft", Vector2(240, 76))
	help.pressed.connect(func():
		model.mission_hint()
		_glow_next(m))
	row.add_child(help)
	var again := UI.button("Start again", "soft", Vector2(260, 76))
	again.pressed.connect(func(): _reset_order(m, slot_nodes))
	row.add_child(again)

func _glow_next(m: Dictionary) -> void:
	var want: String = m["sequence"][mini(_placed.size(), m["sequence"].size() - 1)]
	if _cards.has(want):
		var card: Button = _cards[want]
		var tw := create_tween().set_loops(3)
		tw.tween_property(card, "modulate", Color(1.0, 0.9, 0.4), 0.25)
		tw.tween_property(card, "modulate", Color.WHITE, 0.25)
	_say("Look at the one that is glowing. That comes next!")

func _reset_order(m: Dictionary, slot_nodes: Array) -> void:
	_placed = []
	for id in _cards:
		_cards[id].modulate.a = 1.0
		_cards[id].disabled = false
	for s in slot_nodes:
		for ch in s.get_children():
			if ch is Pic:
				ch.queue_free()

func _check_order(m: Dictionary, slot_nodes: Array) -> void:
	var ep := _epoch
	var tapped := _placed.duplicate()
	if not await _wait(0.5, ep):
		return
	var r := model.submit_order(tapped)
	_mission_done(r)
	if not r["correct"]:
		await get_tree().create_timer(1.2).timeout
		if ep == _epoch and active:
			_reset_order(m, slot_nodes)
			_glow_next(m)

func _paint_screen(m: Dictionary) -> void:
	_say(m["prompt"])
	_build_art_ui("painting", m["asks"].map(func(a): return a["region"]), m)

# ---- free art + palette (shared by the paint mission)
const PALETTE := ["red", "blue", "yellow", "green", "orange", "purple", "pink", "brown", "white", "black", "grey"]

func _build_art_ui(kind: String, hint_regions: Array, m: Dictionary) -> void:
	_canvas = ArtCanvas.new()
	_canvas.mode = "paint" if kind == "painting" else "draw"
	_canvas.custom_minimum_size = Vector2(400, 300)
	_canvas.position = Vector2(30, 235 if not m.is_empty() else 100)
	_canvas.size = Vector2(760, 570) if m.is_empty() else Vector2(560, 420)
	hud.journey.add_child(_canvas)
	_palette.clear()
	var g := GridContainer.new()
	g.columns = 4
	g.add_theme_constant_override("h_separation", 10)
	g.add_theme_constant_override("v_separation", 10)
	g.position = Vector2(840 if m.is_empty() else 640, 235 if not m.is_empty() else 100)
	hud.journey.add_child(g)
	for id in PALETTE:
		var b := UI.button("", "soft", Vector2(80, 80))
		var pic := Pic.make("swatch", id, 56)
		pic.set_anchors_preset(Control.PRESET_FULL_RECT)
		pic.offset_left = 8
		pic.offset_top = 8
		pic.offset_right = -8
		pic.offset_bottom = -8
		b.add_child(pic)
		b.pressed.connect(func(): _pick_color(id))
		g.add_child(b)
		_palette[id] = b
	_pick_color("red")
	if not m.is_empty():
		var help := UI.button("Help me", "soft", Vector2(200, 76))
		help.position = Vector2(700, 555)
		help.pressed.connect(func():
			model.mission_hint()
			_canvas.highlight = hint_regions
			_say("Look at the glowing parts. Pick the colour and tap each one!"))
		hud.journey.add_child(help)
		var done := UI.button("Done!", "teal", Vector2(220, 76))
		done.position = Vector2(920, 555)
		done.pressed.connect(func():
			if _locked or _canvas.fills.is_empty():
				return
			var r := model.submit_paint(_canvas.fills)
			if r["correct"]:
				_canvas.highlight = []
				Game.store.save_creation(Game.child_id, {"kind": "painting", "title": model.skill()["title"], "fills": _canvas.fills.duplicate()})
			else:
				_canvas.highlight = hint_regions
			_mission_done(r))
		hud.journey.add_child(done)

func _pick_color(id: String) -> void:
	_canvas.color = id
	for k in _palette:
		_palette[k].add_theme_stylebox_override("normal", UI.style(Color("9be0d8") if k == id else Color("fffdf4")))

func _art_screen(kind: String) -> void:
	_epoch += 1
	UI.clear(hud.journey)
	hud.hide_bubble()
	var back := UI.button("← Back", "soft", Vector2(140, 64))
	back.position = Vector2(20, 16)
	back.pressed.connect(func(): _show())
	hud.journey.add_child(back)
	var title := UI.label("Free drawing - use your finger!" if kind == "drawing" else "Free painting - tap a part, then a colour!", 34, Color.WHITE, true)
	title.add_theme_color_override("font_outline_color", UI.INK)
	title.add_theme_constant_override("outline_size", 8)
	title.set_anchors_preset(Control.PRESET_TOP_WIDE)
	title.offset_top = 22
	title.offset_left = 180
	title.offset_right = -20
	hud.journey.add_child(title)
	_build_art_ui(kind, [], {})
	var y := 470.0
	var x0 := 840.0
	if kind == "drawing":
		var sizes := {"thin": 5.0, "medium": 10.0, "thick": 20.0}
		var dot := {"thin": 12, "medium": 24, "thick": 40}
		var x := x0
		for k in sizes:
			var b := UI.button("", "soft", Vector2(110, 64))
			var d := Panel.new()
			var ds := StyleBoxFlat.new()
			ds.bg_color = UI.INK
			ds.set_corner_radius_all(dot[k])
			d.add_theme_stylebox_override("panel", ds)
			d.mouse_filter = Control.MOUSE_FILTER_IGNORE
			d.set_anchors_preset(Control.PRESET_CENTER)
			d.offset_left = -dot[k] / 2.0
			d.offset_right = dot[k] / 2.0
			d.offset_top = -dot[k] / 2.0
			d.offset_bottom = dot[k] / 2.0
			b.add_child(d)
			b.position = Vector2(x, 395)
			b.pressed.connect(func(): _canvas.width = sizes[k])
			hud.journey.add_child(b)
			x += 122.0
	var undo := UI.button("Undo", "soft", Vector2(170, 64))
	undo.position = Vector2(x0, y)
	undo.pressed.connect(func(): _canvas.undo())
	hud.journey.add_child(undo)
	var clear := UI.button("Clear", "soft", Vector2(170, 64))
	clear.position = Vector2(x0 + 186, y)
	clear.pressed.connect(func(): _canvas.clear_all())
	hud.journey.add_child(clear)
	var save := UI.button("Save to my wall", "teal", Vector2(310, 80))
	save.position = Vector2(x0, y + 86)
	save.pressed.connect(func():
		if _canvas.is_blank():
			Game.speak("Draw something first!")
			return
		Game.store.save_creation(Game.child_id, {"kind": kind, "title": "My drawing" if kind == "drawing" else "My painting",
			"strokes": _canvas.strokes.duplicate(true), "fills": _canvas.fills.duplicate()})
		Game.chime("win")
		Game.try_sync()
		_canvas.clear_all()
		title.text = "Saved! Look for it on the wall at home.")
	hud.journey.add_child(save)

func _review_done_screen() -> void:
	var sk := Lessons.skill(model.rs)
	var row := _bottom_row()
	if model.review_passed():
		_say("Wow, you remembered \"%s\"! Your brain is getting stronger." % sk["title"])
		_celebrate()
		Game.chime("win")
	else:
		_say("That one was a bit tricky today - that's okay! Let's practise \"%s\" together." % sk["title"])
		var again := UI.button("Practise it again", "teal", Vector2(360, 90))
		again.pressed.connect(func():
			model.review_again()
			_show())
		row.add_child(again)
	var cont := UI.button("Carry on" if model.review_passed() else "Not now", "teal" if model.review_passed() else "soft", Vector2(300, 90))
	cont.pressed.connect(func():
		model.after_review()
		_show())
	row.add_child(cont)
	var aw := model.awards_to_show()
	if not aw.is_empty():
		var c := _center_below_bubble()
		var v := UI.vbox(6)
		c.add_child(v)
		for a in aw:
			v.add_child(UI.label(a["title"], 30, UI.INK, true))

# ---- master
func _master_screen() -> void:
	var out := model.master_outcome()
	var sk := model.skill()
	var c := _center_below_bubble()
	var panel := UI.panel(Vector2(700, 0))
	c.add_child(panel)
	var v := UI.vbox(10)
	panel.add_child(v)
	if out["result"] == "reinforce":
		_say("Nearly there! A little more practice and it will feel easy.")
		v.add_child(UI.label("%s is growing." % sk["title"], 34, UI.INK, true))
		var row := _bottom_row()
		var go := UI.button("Keep practising", "teal", Vector2(330, 90))
		go.pressed.connect(func():
			model.go_step("practise")
			_show())
		row.add_child(go)
		var later := UI.button("Play later", "soft", Vector2(240, 90))
		later.pressed.connect(func(): stop())
		row.add_child(later)
		return
	_say("You really can do \"%s\"! I saw it myself." % sk["title"])
	_celebrate()
	Game.chime("win")
	v.add_child(UI.label("%s - mastered!" % sk["title"], 36, UI.TEAL, true))
	v.add_child(UI.label("%d of the last %d answers were done all by yourself." % [out["status"]["recentIndependent"], Curriculum.WINDOW], 26, UI.INK, true))
	var aw := model.awards_to_show()
	if not aw.is_empty():
		v.add_child(UI.label("New for your home:", 28, UI.TEAL, true))
		for a in aw:
			v.add_child(UI.label(a["title"], 30, UI.INK, true))
	var row2 := _bottom_row()
	if out["result"] == "next-skill":
		var nx := UI.button("Next challenge", "teal", Vector2(330, 90))
		nx.pressed.connect(func():
			model.next_skill()
			_show())
		row2.add_child(nx)
	var home := UI.button("Back to town", "soft", Vector2(280, 90))
	home.pressed.connect(func(): stop())
	row2.add_child(home)
