class_name Hud
extends CanvasLayer
## On-screen controls, Pico's speech bubble, prompts and full-screen panels.

signal back_pressed
signal home_pressed
signal prompt_pressed

class Joystick extends Control:
	var vec := Vector2.ZERO
	var _active := false
	func _init() -> void:
		custom_minimum_size = Vector2(240, 240)
		mouse_filter = Control.MOUSE_FILTER_STOP
	func _gui_input(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
			_active = e.pressed
			if e.pressed:
				_update_vec(e.position)
			else:
				vec = Vector2.ZERO
				queue_redraw()
			accept_event()
		elif e is InputEventMouseMotion and _active:
			_update_vec(e.position)
			accept_event()
	func _update_vec(p: Vector2) -> void:
		var c := size / 2.0
		vec = ((p - c) / (size.x * 0.38)).limit_length(1.0)
		queue_redraw()
	func _draw() -> void:
		var c := size / 2.0
		draw_circle(c, size.x * 0.46, Color(1, 1, 1, 0.28))
		draw_arc(c, size.x * 0.46, 0, TAU, 48, Color(1, 1, 1, 0.7), 4.0)
		draw_circle(c + vec * size.x * 0.34, size.x * 0.2, Color(0.96, 0.79, 0.29, 0.95))
		draw_arc(c + vec * size.x * 0.34, size.x * 0.2, 0, TAU, 32, Color(1, 1, 1, 0.9), 4.0)

var root: Control
var top: HBoxContainer
var btn_back: Button
var btn_home: Button
var name_label: Label
var joystick: Joystick
var prompt: Button
var bubble: PanelContainer
var bubble_who: Label
var bubble_text: Label
var journey: Control          # market UI lives here
var screen: Control           # full-screen panels (profiles, parent area)
var detail: Control           # award detail popups
var _bubble_epoch := 0

func _ready() -> void:
	layer = 10
	root = Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.theme = UI.make_theme()
	add_child(root)
	journey = _full()
	screen = _full()
	detail = _full()
	# top bar
	top = UI.hbox(16)
	top.set_anchors_preset(Control.PRESET_TOP_WIDE)
	top.offset_left = 20
	top.offset_right = -20
	top.offset_top = 16
	top.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(top)
	btn_back = UI.button("← Players", "soft", Vector2(120, 64))
	btn_back.pressed.connect(func(): back_pressed.emit())
	top.add_child(btn_back)
	name_label = UI.label("", 34)
	name_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	name_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	name_label.add_theme_color_override("font_outline_color", Color("fffaf0"))
	name_label.add_theme_constant_override("outline_size", 10)
	top.add_child(name_label)
	btn_home = UI.button("My home", "teal", Vector2(120, 64))
	btn_home.pressed.connect(func(): home_pressed.emit())
	top.add_child(btn_home)
	# joystick
	joystick = Joystick.new()
	joystick.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	joystick.offset_left = 30
	joystick.offset_top = -270
	joystick.offset_right = 270
	joystick.offset_bottom = -30
	root.add_child(joystick)
	# prompt
	prompt = UI.button("Tap to go in", "teal", Vector2(260, 84))
	prompt.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	prompt.offset_left = 100
	prompt.offset_right = 360
	prompt.offset_top = -190
	prompt.offset_bottom = -100
	prompt.visible = false
	prompt.pressed.connect(func(): prompt_pressed.emit())
	root.add_child(prompt)
	# speech bubble
	bubble = UI.panel()
	bubble.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	bubble.anchor_left = 0.2
	bubble.anchor_right = 0.9
	bubble.offset_left = 0
	bubble.offset_right = 0
	bubble.offset_top = -170
	bubble.offset_bottom = -24
	bubble.visible = false
	bubble.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var hb := UI.hbox(14)
	bubble.add_child(hb)
	bubble_who = UI.label("Pico", 26, UI.TEAL)
	bubble_who.custom_minimum_size.x = 170
	bubble_who.autowrap_mode = TextServer.AUTOWRAP_OFF
	hb.add_child(bubble_who)
	bubble_text = UI.label("", 32)
	bubble_text.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hb.add_child(bubble_text)
	root.add_child(bubble)

func _full() -> Control:
	var c := Control.new()
	c.set_anchors_preset(Control.PRESET_FULL_RECT)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(c)
	return c

func town_controls(on: bool) -> void:
	joystick.visible = on
	top.visible = on or false

func say(text: String, who := "Pico", seconds := 0.0, at_top := false) -> void:
	_bubble_epoch += 1
	var e := _bubble_epoch
	bubble.visible = true
	bubble_who.text = who
	bubble_text.text = text
	if at_top:
		bubble.set_anchors_preset(Control.PRESET_CENTER_TOP)
		bubble.anchor_left = 0.2
		bubble.anchor_right = 0.8
		bubble.offset_top = 96
		bubble.offset_bottom = 190
	else:
		bubble.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
		bubble.anchor_left = 0.2
		bubble.anchor_right = 0.9
		bubble.offset_top = -170
		bubble.offset_bottom = -24
	bubble.offset_left = 0
	bubble.offset_right = 0
	if seconds > 0.0:
		await get_tree().create_timer(seconds).timeout
		if e == _bubble_epoch:
			bubble.visible = false

func hide_bubble() -> void:
	_bubble_epoch += 1
	bubble.visible = false

func show_screen(c: Control) -> void:
	UI.clear(screen)
	screen.add_child(c)

func clear_screen() -> void:
	UI.clear(screen)

func show_detail(title: String, body: String, sub := "") -> void:
	UI.clear(detail)
	var dim := ColorRect.new()
	dim.color = Color(0.17, 0.13, 0.25, 0.5)
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim.mouse_filter = Control.MOUSE_FILTER_STOP
	detail.add_child(dim)
	var p := UI.panel(Vector2(760, 0))
	p.set_anchors_preset(Control.PRESET_CENTER)
	p.grow_horizontal = Control.GROW_DIRECTION_BOTH
	p.grow_vertical = Control.GROW_DIRECTION_BOTH
	var v := UI.vbox(14)
	p.add_child(v)
	v.add_child(UI.label(title, 40, UI.INK, true))
	v.add_child(UI.label(body, 30, UI.INK, true))
	if sub != "":
		v.add_child(UI.label(sub, 26, Color(UI.INK, 0.75), true))
	var ok := UI.button("OK", "teal")
	ok.pressed.connect(func(): UI.clear(detail))
	v.add_child(ok)
	detail.add_child(p)

func close_detail() -> void:
	UI.clear(detail)
