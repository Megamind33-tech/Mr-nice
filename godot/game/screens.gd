class_name Screens
extends Node
## Profile picker, grown-up gate and the grown-ups' panel (children, sync, settings).
## Learning reports live on the parent website; here we show a short, honest summary.

signal child_picked(id: String)
signal parent_closed

var hud: Hud
var _gate := {}
var _msg := ""
var _draft_name := ""
var _draft_avatar := "bear"
var _draft_color := "#e8a33d"
var _server_url := ""
var _email := ""
var _confirm_delete := ""

const AVATARS := ["bear", "fox", "rabbit", "cat"]
const COLORS := ["#e8a33d", "#d9744f", "#7f9fd6", "#8cc084", "#c38bd4", "#e58aa5"]

func _full_panel(inner: Control, width := 1000.0) -> Control:
	var c := Control.new()
	c.set_anchors_preset(Control.PRESET_FULL_RECT)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var p := UI.panel(Vector2(width, 0))
	p.set_anchors_preset(Control.PRESET_CENTER)
	p.grow_horizontal = Control.GROW_DIRECTION_BOTH
	p.grow_vertical = Control.GROW_DIRECTION_BOTH
	p.add_child(inner)
	c.add_child(p)
	return c

# ---------------------------------------------------------------- profiles
func show_profiles() -> void:
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var title := UI.label("Little Genius", 96, Color.WHITE, true)
	title.add_theme_color_override("font_outline_color", Color("14625f"))
	title.add_theme_constant_override("outline_size", 24)
	title.set_anchors_preset(Control.PRESET_CENTER_TOP)
	title.grow_horizontal = Control.GROW_DIRECTION_BOTH
	title.offset_top = 40
	root.add_child(title)
	var tag := UI.label("A world of discovery. A lifetime of learning.", 30, Color.WHITE, true)
	tag.add_theme_color_override("font_outline_color", Color("14625f"))
	tag.add_theme_constant_override("outline_size", 12)
	tag.set_anchors_preset(Control.PRESET_CENTER_TOP)
	tag.grow_horizontal = Control.GROW_DIRECTION_BOTH
	tag.offset_top = 150
	root.add_child(tag)
	var kids: Array = Game.store.profiles()
	var box := UI.vbox(20)
	box.set_anchors_preset(Control.PRESET_CENTER)
	box.grow_horizontal = Control.GROW_DIRECTION_BOTH
	box.grow_vertical = Control.GROW_DIRECTION_BOTH
	box.offset_top = 70
	var ask := UI.label("Hello! Who is playing today?" if not kids.is_empty() else "Hello! I'm Pico. Ask a grown-up to add you!", 44, Color.WHITE, true)
	ask.add_theme_color_override("font_outline_color", Color("14625f"))
	ask.add_theme_constant_override("outline_size", 14)
	box.add_child(ask)
	var row := UI.hbox(24)
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	box.add_child(row)
	for c in kids:
		var st: Dictionary = Game.store.state(c["id"])
		var col := Color(st["identity"].get("color", "#e8a33d"))
		var b := UI.button("%s\n%s" % [c["name"].left(1).to_upper(), c["name"]], "soft", Vector2(210, 230))
		b.add_theme_font_size_override("font_size", 40)
		var sb := UI.style(col.lightened(0.25), 36)
		b.add_theme_stylebox_override("normal", sb)
		b.add_theme_stylebox_override("hover", sb)
		b.pressed.connect(func(): child_picked.emit(c["id"]))
		row.add_child(b)
	root.add_child(box)
	var gu := UI.button("Grown-ups", "soft", Vector2(240, 76))
	gu.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	gu.offset_left = -270
	gu.offset_right = -24
	gu.offset_top = -100
	gu.offset_bottom = -24
	gu.pressed.connect(show_gate)
	root.add_child(gu)
	hud.show_screen(root)

# ---------------------------------------------------------------- gate
func show_gate() -> void:
	var a := randi_range(6, 9)
	var b := randi_range(5, 8)
	_gate = {"sum": a + b}
	var opts := [a + b, a + b + randi_range(1, 3), a + b - randi_range(1, 3)]
	opts.shuffle()
	var v := UI.vbox(18)
	v.add_child(UI.label("Grown-ups only", 46, UI.INK, true))
	v.add_child(UI.label("To continue, please answer: what is %d + %d ?" % [a, b], 34, UI.INK, true))
	var row := UI.hbox(20)
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	for o in opts:
		var btn := UI.button(str(o), "gold", Vector2(150, 100))
		btn.pressed.connect(func():
			if o == _gate["sum"]:
				_msg = ""
				show_parent()
			else:
				show_gate())
		row.add_child(btn)
	v.add_child(row)
	var back := UI.button("← Back", "soft")
	back.pressed.connect(show_profiles)
	v.add_child(back)
	hud.show_screen(_full_panel(v, 760))

# ---------------------------------------------------------------- parent panel
func _line(placeholder: String, text := "", secret := false) -> LineEdit:
	var l := LineEdit.new()
	l.placeholder_text = placeholder
	l.text = text
	l.secret = secret
	l.custom_minimum_size = Vector2(380, 64)
	l.add_theme_font_size_override("font_size", 28)
	return l

func show_parent() -> void:
	if _server_url == "":
		_server_url = Game.sync_client.base
	var sc := ScrollContainer.new()
	sc.custom_minimum_size = Vector2(1060, 620)
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	var v := UI.vbox(16)
	v.custom_minimum_size.x = 1020
	sc.add_child(v)
	# --- account & sync
	v.add_child(UI.label("Account & sync", 40))
	var sess: Dictionary = Game.store.session()
	if not sess.is_empty():
		v.add_child(UI.label("Signed in as %s. Progress syncs between devices." % sess.get("email", ""), 28))
		var r := UI.hbox(12)
		var sync_b := UI.button("Sync now", "teal", Vector2(200, 70))
		sync_b.pressed.connect(func():
			_msg = "Syncing…"
			show_parent()
			var ok: bool = await Game.try_sync()
			_msg = "Synced." if ok else "Could not sync (offline?). Your progress is safe on this device."
			show_parent())
		r.add_child(sync_b)
		var out_b := UI.button("Sign out", "soft", Vector2(200, 70))
		out_b.pressed.connect(func():
			Game.store.set_session("", "")
			Game.sync_client.token = ""
			_msg = ""
			show_parent())
		r.add_child(out_b)
		v.add_child(r)
	else:
		v.add_child(UI.label("Without an account, progress stays on this device only. Sign in to keep it safe and use other devices.", 26))
		var srv := _line("Server address", _server_url)
		var em := _line("Email", _email)
		var pw := _line("Password (8+ characters)", "", true)
		v.add_child(srv)
		v.add_child(em)
		v.add_child(pw)
		var consent := CheckBox.new()
		consent.text = "I am a parent/guardian and consent to storing my child's first name and learning progress to sync between my devices. No ads. Nothing is shared."
		consent.add_theme_font_size_override("font_size", 24)
		consent.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		consent.custom_minimum_size.x = 960
		v.add_child(consent)
		var r2 := UI.hbox(12)
		var go := func(register: bool):
			_server_url = srv.text.strip_edges()
			_email = em.text.strip_edges()
			Game.sync_client.base = _server_url
			if register and not consent.button_pressed:
				_msg = "Please tick the parental consent box to create an account."
				show_parent()
				return
			var res: Dictionary
			if register:
				res = await Game.sync_client.register(_email, pw.text)
			else:
				res = await Game.sync_client.login(_email, pw.text)
			if res["ok"]:
				Game.store.set_session(_email, res["data"].get("token", ""))
				Game.sync_client.token = res["data"].get("token", "")
				var ok: bool = await Game.try_sync()
				_msg = "Signed in and synced." if ok else "Signed in. Sync will retry when online."
			else:
				_msg = res["error"]
			show_parent()
		var li := UI.button("Sign in", "teal", Vector2(200, 70))
		li.pressed.connect(func(): go.call(false))
		r2.add_child(li)
		var cr := UI.button("Create account", "soft", Vector2(280, 70))
		cr.pressed.connect(func(): go.call(true))
		r2.add_child(cr)
		v.add_child(r2)
	if _msg != "":
		v.add_child(UI.label(_msg, 28, UI.TEAL if (not _msg.begins_with("Could")) else Color("a1122a")))
	v.add_child(HSeparator.new())
	# --- children
	v.add_child(UI.label("Children", 40))
	for c in Game.store.profiles():
		v.add_child(_child_card(c))
	v.add_child(HSeparator.new())
	# --- add child
	v.add_child(UI.label("Add a child", 40))
	var nm := _line("First name or nickname", _draft_name)
	nm.max_length = 24
	nm.text_changed.connect(func(t): _draft_name = t)
	v.add_child(nm)
	var ar := UI.hbox(10)
	ar.add_child(UI.label("Picture:", 28))
	for a in AVATARS:
		var ab := UI.button(("● " if a == _draft_avatar else "") + a, "soft", Vector2(120, 64))
		ab.pressed.connect(func():
			_draft_avatar = a
			show_parent())
		ar.add_child(ab)
	v.add_child(ar)
	var cr2 := UI.hbox(10)
	cr2.add_child(UI.label("Colour:", 28))
	for col in COLORS:
		var cb := Button.new()
		cb.custom_minimum_size = Vector2(70, 64)
		cb.focus_mode = Control.FOCUS_NONE
		var s := UI.style(Color(col), 20)
		cb.add_theme_stylebox_override("normal", s)
		cb.add_theme_stylebox_override("hover", s)
		cb.text = "x" if col == _draft_color else ""
		cb.pressed.connect(func():
			_draft_color = col
			show_parent())
		cr2.add_child(cb)
	v.add_child(cr2)
	var add := UI.button("Add child", "teal", Vector2(260, 72))
	add.pressed.connect(func():
		if _draft_name.strip_edges() == "":
			_msg = "Please enter a name."
		else:
			var c := Game.store.create_child(_draft_name, _draft_avatar, _draft_color)
			_msg = "Added %s." % c["name"]
			_draft_name = ""
			Game.try_sync()
		show_parent())
	v.add_child(add)
	var close := UI.button("← Back to children", "soft", Vector2(320, 72))
	close.pressed.connect(show_profiles)
	v.add_child(close)
	hud.show_screen(_full_panel(sc, 1100))

static func _skill_line(attempts: Array, id: String, title: String, now: int) -> String:
	var ss := Mastery.skill_status(attempts, id)
	var line := "%s: %s" % [title, {"mastered": "Mastered", "developing": "Developing", "new": "Not started"}[ss["state"]]]
	if ss["started"]:
		line += " · %d answers, %d right · %d/5 recent unaided" % [ss["attempts"], ss["correct"], ss["recentIndependent"]]
		if ss["applyDone"]:
			line += " · mission done"
	var rv := Review.state(attempts, id, now)
	if not rv.is_empty():
		var how := "needs a refresher" if rv["slipped"] else ("remembered over time" if rv["fluent"] else ("remembered once" if int(rv["level"]) > 0 else "first check pending"))
		line += " · memory check: %s, next %s" % [how, "due now" if rv["due"] else "on " + Time.get_date_string_from_unix_time(int(rv["dueAt"]) / 1000)]
	return line

func _child_card(c: Dictionary) -> Control:
	var st: Dictionary = Game.store.state(c["id"])
	var p := UI.panel()
	p.add_theme_stylebox_override("panel", UI.style(Color("fffdf4"), 22))
	var v := UI.vbox(6)
	p.add_child(v)
	v.add_child(UI.label("%s (age %s)" % [c["name"], c["ageBand"]], 34))
	var now := int(Time.get_unix_time_from_system() * 1000.0)
	v.add_child(UI.label("Maths Town", 28, UI.TEAL))
	for s in Curriculum.SKILLS:
		v.add_child(UI.label(_skill_line(st["attempts"], s["id"], s["title"], now), 24))
	for bid in Lessons.ORDER:
		var bs := Lessons.building_status(st["attempts"], bid)
		v.add_child(UI.label("%s - %d of %d levels mastered%s" % [bs["title"], bs["mastered"], bs["total"], "" if bs["unlocked"] else " (not opened yet)"], 28, UI.TEAL))
		for tp in Lessons.track_progress(st["attempts"], bid):
			var extra := ""
			if tp["support"] > 0:
				extra = " · %d need a little more help" % tp["support"]
			v.add_child(UI.label("%s: %d of %d levels mastered · %d tried · %d badges%s" % [tp["title"], tp["mastered"], tp["levels"], tp["started"], tp["mastered"] / Lessons.UNIT, extra], 24))
		var due := Lessons.due_reviews(st["attempts"], bid, now)
		if not due.is_empty():
			v.add_child(UI.label("%d mastered level%s due a memory warm-up" % [due.size(), "" if due.size() == 1 else "s"], 24))
	var art: Array = st["creations"]
	v.add_child(UI.label("Drawings and paintings saved: %d" % art.size(), 24))
	v.add_child(UI.label("Achievements: %d · Unsynced changes: %d" % [st["awards"].size(), Game.store.pending_count(c["id"])], 24))
	var r := UI.hbox(12)
	var vc := CheckBox.new()
	vc.text = "Voice narration"
	vc.button_pressed = c["settings"].get("voice", true)
	vc.add_theme_font_size_override("font_size", 26)
	vc.toggled.connect(func(on): Game.store.update_child(c["id"], {"settings": {"voice": on}}))
	r.add_child(vc)
	var del := UI.button("Delete all data?" if _confirm_delete == c["id"] else "Delete %s…" % c["name"], "soft", Vector2(300, 60))
	del.pressed.connect(func():
		if _confirm_delete != c["id"]:
			_confirm_delete = c["id"]
		else:
			if not Game.store.session().is_empty():
				await Game.sync_client.delete_child(c["id"])
			Game.store.delete_child(c["id"])
			_confirm_delete = ""
			_msg = "Deleted."
		show_parent())
	r.add_child(del)
	v.add_child(r)
	return p
