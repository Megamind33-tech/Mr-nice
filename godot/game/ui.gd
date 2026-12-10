class_name UI
extends RefCounted
## Big, friendly, touch-first UI building blocks.

const INK := Color("2b2140")
const PAPER := Color("fff8e6")
const GOLD := Color("f4c94a")
const TEAL := Color("2aa6a0")

static func style(bg: Color, radius := 28, shadow := true) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.set_corner_radius_all(radius)
	s.content_margin_left = 24
	s.content_margin_right = 24
	s.content_margin_top = 12
	s.content_margin_bottom = 12
	if shadow:
		s.shadow_color = Color(0.17, 0.13, 0.25, 0.25)
		s.shadow_size = 8
		s.shadow_offset = Vector2(0, 5)
	return s

static func make_theme() -> Theme:
	var t := Theme.new()
	t.default_font_size = 30
	t.set_color("font_color", "Label", INK)
	t.set_color("font_color", "Button", INK)
	t.set_color("font_hover_color", "Button", INK)
	t.set_color("font_pressed_color", "Button", INK)
	t.set_color("font_focus_color", "Button", INK)
	t.set_color("font_disabled_color", "Button", Color(INK, 0.5))
	t.set_font_size("font_size", "Button", 34)
	t.set_stylebox("normal", "Button", style(GOLD))
	t.set_stylebox("hover", "Button", style(GOLD.lightened(0.12)))
	t.set_stylebox("pressed", "Button", style(GOLD.darkened(0.1), 28, false))
	t.set_stylebox("disabled", "Button", style(Color("e5dcc3")))
	t.set_stylebox("focus", "Button", StyleBoxEmpty.new())
	t.set_stylebox("panel", "PanelContainer", style(PAPER, 30))
	t.set_stylebox("normal", "LineEdit", style(Color.WHITE, 16, false))
	t.set_stylebox("focus", "LineEdit", style(Color("fffbe9"), 16, false))
	t.set_color("font_color", "LineEdit", INK)
	return t

static func button(text: String, kind := "gold", min_size := Vector2(120, 76)) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = min_size
	b.focus_mode = Control.FOCUS_NONE
	match kind:
		"teal":
			b.add_theme_stylebox_override("normal", style(TEAL))
			b.add_theme_stylebox_override("hover", style(TEAL.lightened(0.1)))
			b.add_theme_stylebox_override("pressed", style(TEAL.darkened(0.1), 28, false))
			b.add_theme_color_override("font_color", Color.WHITE)
			b.add_theme_color_override("font_hover_color", Color.WHITE)
			b.add_theme_color_override("font_pressed_color", Color.WHITE)
		"soft":
			b.add_theme_stylebox_override("normal", style(Color("fffdf4")))
			b.add_theme_stylebox_override("hover", style(Color.WHITE))
			b.add_theme_stylebox_override("pressed", style(Color("efe0bd"), 28, false))
	return b

static func color_button(text: String, col: Color, min_size := Vector2(150, 150), font := 80) -> Button:
	var b := button(text, "soft", min_size)
	b.add_theme_font_size_override("font_size", font)
	return b

static func label(text: String, size := 30, color := INK, center := false) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	# Wrapping labels report no minimum width, so inside a shrink-to-fit
	# container they collapse to one letter per line. Give them a sane width.
	l.custom_minimum_size.x = minf(text.length() * size * 0.56, 1000.0)
	if center:
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	return l

static func panel(min_size := Vector2.ZERO) -> PanelContainer:
	var p := PanelContainer.new()
	p.custom_minimum_size = min_size
	return p

static func vbox(sep := 12) -> VBoxContainer:
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", sep)
	return v

static func hbox(sep := 12) -> HBoxContainer:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", sep)
	return h

static func clear(node: Node) -> void:
	for c in node.get_children():
		node.remove_child(c)
		c.queue_free()
