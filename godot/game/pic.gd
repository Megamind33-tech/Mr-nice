class_name Pic
extends Control
## Flat, friendly pictures drawn in code (no image files => no licences, tiny download).
## kind "swatch" draws a colour tile; kind "pic" draws the named picture inside a square.

const OUT := Color("2b2140")
var kind := "pic"
var pic_id := ""
var dim := false
var fit_text := ""   # text: size by the longest label shown together so a row of choices uses one font size

static func make(k: String, id: String, px: float) -> Pic:
	var p := Pic.new()
	p.kind = k
	p.pic_id = id
	p.custom_minimum_size = Vector2(px, px)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return p

func set_dim(v: bool) -> void:
	dim = v
	queue_redraw()

# ---- drawing helpers (unit square, scaled in _draw) --------------------------------------
var _s := 1.0
var _o := Vector2.ZERO

func _pt(x: float, y: float) -> Vector2:
	return _o + Vector2(x, y) * _s

func _poly(pts: Array, col: Color, outline := true) -> void:
	var v := PackedVector2Array()
	for p in pts:
		v.append(_pt(p[0], p[1]))
	if v.size() < 3:
		return
	if Geometry2D.triangulate_polygon(v).is_empty():
		return
	draw_colored_polygon(v, col)
	if outline:
		v.append(v[0])
		draw_polyline(v, OUT, maxf(2.0, _s * 0.025), true)

func _rect(x: float, y: float, w: float, h: float, col: Color, outline := true) -> void:
	_poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], col, outline)

func _ell(cx: float, cy: float, rx: float, ry: float, col: Color, outline := true) -> void:
	var pts: Array = []
	for i in 28:
		var a := i * TAU / 28.0
		pts.append([cx + cos(a) * rx, cy + sin(a) * ry])
	_poly(pts, col, outline)

func _line(a: Vector2, b: Vector2, col: Color, w: float) -> void:
	draw_line(_pt(a.x, a.y), _pt(b.x, b.y), col, maxf(2.0, w * _s), true)

static var _tex := {}

## Twemoji artwork (CC-BY 4.0): imported texture when the project has been imported, else read the PNG directly.
static func emoji_texture(hex: String) -> Texture2D:
	if _tex.has(hex):
		return _tex[hex]
	var path := "res://content/emoji/%s.png" % hex
	var t: Texture2D = null
	if ResourceLoader.exists(path):
		t = ResourceLoader.load(path) as Texture2D
	if t == null:
		var img := Image.load_from_file(ProjectSettings.globalize_path(path))
		if img != null:
			t = ImageTexture.create_from_image(img)
	_tex[hex] = t
	return t

func _shape(id: String) -> void:
	var p := id.split(":")
	var col := Color(Lessons.COLORS.get(p[1], "3a6fe0")) if p.size() > 1 else Color("3a6fe0")
	match p[0]:
		"circle", "sphere":
			_ell(0.5, 0.5, 0.42, 0.42, col)
			if p[0] == "sphere":
				_ell(0.38, 0.36, 0.12, 0.09, Color(1, 1, 1, 0.5), false)
		"square":
			_rect(0.12, 0.12, 0.76, 0.76, col)
		"rectangle":
			_rect(0.06, 0.26, 0.88, 0.48, col)
		"triangle":
			_poly([[0.5, 0.1], [0.92, 0.88], [0.08, 0.88]], col)
		"oval":
			_ell(0.5, 0.5, 0.44, 0.28, col)
		"diamond":
			_poly([[0.5, 0.06], [0.92, 0.5], [0.5, 0.94], [0.08, 0.5]], col)
		"star":
			var pts: Array = []
			for i in 10:
				var a := -PI / 2.0 + i * PI / 5.0
				var r := 0.46 if i % 2 == 0 else 0.2
				pts.append([0.5 + r * cos(a), 0.54 + r * sin(a)])
			_poly(pts, col)
		"heart":
			var pts2: Array = []
			for i in 40:
				var t := i * TAU / 40.0
				pts2.append([0.5 + 0.034 * 16.0 * pow(sin(t), 3), 0.46 - 0.034 * (13.0 * cos(t) - 5.0 * cos(2.0 * t) - 2.0 * cos(3.0 * t) - cos(4.0 * t))])
			_poly(pts2, col)
		"pentagon", "hexagon":
			var n := 5 if p[0] == "pentagon" else 6
			var pts3: Array = []
			for i in n:
				var a2 := -PI / 2.0 + i * TAU / n
				pts3.append([0.5 + 0.44 * cos(a2), 0.5 + 0.44 * sin(a2)])
			_poly(pts3, col)
		"cube":
			_poly([[0.5, 0.08], [0.9, 0.28], [0.5, 0.48], [0.1, 0.28]], col.lightened(0.3))
			_poly([[0.1, 0.28], [0.5, 0.48], [0.5, 0.92], [0.1, 0.72]], col)
			_poly([[0.9, 0.28], [0.5, 0.48], [0.5, 0.92], [0.9, 0.72]], col.darkened(0.25))
		"cylinder":
			_rect(0.16, 0.26, 0.68, 0.48, col)
			_ell(0.5, 0.74, 0.34, 0.14, col)
			_ell(0.5, 0.26, 0.34, 0.14, col.lightened(0.3))
		"cone":
			_poly([[0.5, 0.08], [0.88, 0.76], [0.12, 0.76]], col)
			_ell(0.5, 0.76, 0.38, 0.14, col.darkened(0.2))
		_:
			_rect(0.14, 0.14, 0.72, 0.72, Color("dddddd"))

func _clock(id: String) -> void:
	var h := float(id.get_slice(":", 0))
	var m := float(id.get_slice(":", 1))
	_ell(0.5, 0.5, 0.46, 0.46, Color("fffdf4"))
	for i in 12:
		var a := (i + 1) * PI / 6.0 - PI / 2.0
		var c := Vector2(0.5, 0.5) + Vector2(cos(a), sin(a)) * 0.36
		_ell(c.x, c.y, 0.025 if i % 3 != 2 else 0.04, 0.025 if i % 3 != 2 else 0.04, OUT, false)
	var ha := (fmod(h, 12.0) + m / 60.0) * TAU / 12.0 - PI / 2.0
	var ma := m * TAU / 60.0 - PI / 2.0
	_line(Vector2(0.5, 0.5), Vector2(0.5, 0.5) + Vector2(cos(ha), sin(ha)) * 0.22, OUT, 0.045)
	_line(Vector2(0.5, 0.5), Vector2(0.5, 0.5) + Vector2(cos(ma), sin(ma)) * 0.34, OUT, 0.03)
	_ell(0.5, 0.5, 0.035, 0.035, Color("d7263d"), false)

func _draw() -> void:
	var side := minf(size.x, size.y)
	_s = side
	_o = Vector2((size.x - side) / 2.0, (size.y - side) / 2.0)
	if kind == "emoji":
		var t := emoji_texture(pic_id)
		if t != null:
			draw_texture_rect(t, Rect2(_o + Vector2(0.04, 0.04) * side, Vector2(0.92, 0.92) * side), false)
		else:
			_ell(0.5, 0.5, 0.4, 0.4, Color("eeeeee"))
	elif kind == "text":
		var font := ThemeDB.fallback_font
		var ref := fit_text if fit_text != "" else pic_id
		var fl := ref.length()
		var fs := int(side * (0.62 if fl <= 2 else (0.42 if fl <= 4 else (0.27 if fl <= 8 else 0.2))))
		var w := font.get_string_size(ref, HORIZONTAL_ALIGNMENT_CENTER, -1, fs).x
		if w > size.x * 0.96:
			fs = int(fs * size.x * 0.96 / w)
		var sz := font.get_string_size(pic_id, HORIZONTAL_ALIGNMENT_CENTER, -1, fs)
		draw_string(font, Vector2((size.x - sz.x) / 2.0, size.y / 2.0 + font.get_ascent(fs) / 2.0 - font.get_descent(fs) / 2.0), pic_id, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, OUT)
	elif kind == "shape":
		_shape(pic_id)
	elif kind == "clock":
		_clock(pic_id)
	elif kind == "swatch":
		var col := Color(Lessons.COLORS.get(pic_id, "ffffff"))
		_rect(0.06, 0.06, 0.88, 0.88, col)
		if pic_id == "white":
			_rect(0.06, 0.06, 0.88, 0.88, Color("fbfbf6"))
	else:
		_icon(pic_id)
	if dim:
		draw_rect(Rect2(Vector2.ZERO, size), Color(1, 1, 1, 0.6))

func _icon(id: String) -> void:
	var red := Color("e03a3a")
	var yel := Color("f2c230")
	var grn := Color("3ea85a")
	var brn := Color("8a5a3a")
	var cream := Color("fff1d0")
	var blu := Color("7fb7f0")
	match id:
		"candle":
			_rect(0.4, 0.4, 0.2, 0.45, cream)
			_rect(0.3, 0.85, 0.4, 0.08, Color("c9a24a"))
			_line(Vector2(0.5, 0.4), Vector2(0.5, 0.33), OUT, 0.02)
			_poly([[0.5, 0.1], [0.58, 0.24], [0.55, 0.34], [0.45, 0.34], [0.42, 0.24]], Color("f08a2a"))
			_poly([[0.5, 0.2], [0.54, 0.28], [0.5, 0.33], [0.46, 0.28]], yel, false)
		"lamp":
			_ell(0.5, 0.4, 0.26, 0.28, Color("ffe27a"))
			_rect(0.4, 0.64, 0.2, 0.18, Color("b9b9c2"))
			_rect(0.43, 0.82, 0.14, 0.06, Color("8c8c96"))
			for a in [-0.9, 0.0, 0.9]:
				_line(Vector2(0.5, 0.4) + Vector2(sin(a), -cos(a)) * 0.34, Vector2(0.5, 0.4) + Vector2(sin(a), -cos(a)) * 0.44, yel, 0.03)
		"cart":
			_rect(0.15, 0.34, 0.55, 0.28, brn)
			_line(Vector2(0.7, 0.5), Vector2(0.95, 0.42), OUT, 0.03)
			for x in [0.3, 0.58]:
				_ell(x, 0.72, 0.13, 0.13, Color("5a3b22"))
				_ell(x, 0.72, 0.04, 0.04, cream, false)
		"car":
			_poly([[0.1, 0.6], [0.1, 0.46], [0.3, 0.44], [0.4, 0.3], [0.68, 0.3], [0.78, 0.44], [0.92, 0.48], [0.92, 0.6]], red)
			_poly([[0.42, 0.34], [0.66, 0.34], [0.73, 0.44], [0.36, 0.44]], blu)
			for x in [0.28, 0.72]:
				_ell(x, 0.64, 0.11, 0.11, OUT)
				_ell(x, 0.64, 0.04, 0.04, Color("cfcfd6"), false)
		"quill":
			_poly([[0.82, 0.1], [0.9, 0.3], [0.62, 0.62], [0.36, 0.78], [0.42, 0.55], [0.62, 0.28]], Color("fbfbf6"))
			_line(Vector2(0.84, 0.14), Vector2(0.3, 0.9), Color("4b6fd0"), 0.03)
			_poly([[0.3, 0.9], [0.3, 0.8], [0.4, 0.82]], OUT, false)
		"pencil":
			_poly([[0.22, 0.78], [0.62, 0.32], [0.72, 0.42], [0.32, 0.88]], yel)
			_poly([[0.62, 0.32], [0.76, 0.18], [0.86, 0.28], [0.72, 0.42]], Color("f58ab8"))
			_poly([[0.22, 0.78], [0.32, 0.88], [0.14, 0.9]], Color("e8c9a0"))
			_poly([[0.14, 0.9], [0.17, 0.85], [0.2, 0.88]], OUT, false)
		"letter":
			_rect(0.12, 0.28, 0.76, 0.5, cream)
			_line(Vector2(0.12, 0.28), Vector2(0.5, 0.58), OUT, 0.025)
			_line(Vector2(0.88, 0.28), Vector2(0.5, 0.58), OUT, 0.025)
			_ell(0.5, 0.64, 0.07, 0.07, red)
		"phone":
			_poly([[0.34, 0.08], [0.66, 0.08], [0.68, 0.9], [0.32, 0.9]], Color("3a3a48"))
			_rect(0.38, 0.17, 0.24, 0.52, Color("9fd6ff"), false)
			_ell(0.5, 0.8, 0.05, 0.05, Color("cfcfd6"))
		"seed":
			_ell(0.5, 0.8, 0.4, 0.1, Color("7a5230"))
			_ell(0.5, 0.52, 0.12, 0.17, Color("c9873a"))
		"sprout":
			_ell(0.5, 0.86, 0.38, 0.09, Color("7a5230"))
			_line(Vector2(0.5, 0.86), Vector2(0.5, 0.45), grn, 0.04)
			_poly([[0.5, 0.5], [0.22, 0.38], [0.28, 0.58]], grn)
			_poly([[0.5, 0.45], [0.8, 0.3], [0.72, 0.52]], Color("63c27a"))
		"flower":
			_line(Vector2(0.5, 0.9), Vector2(0.5, 0.42), grn, 0.04)
			_poly([[0.5, 0.72], [0.25, 0.6], [0.34, 0.8]], grn)
			for i in 6:
				var a := i * TAU / 6.0
				_ell(0.5 + cos(a) * 0.17, 0.3 + sin(a) * 0.17, 0.1, 0.1, Color("f58ab8"))
			_ell(0.5, 0.3, 0.09, 0.09, yel)
		"egg":
			_ell(0.5, 0.55, 0.26, 0.34, Color("fff4dc"))
			_ell(0.42, 0.45, 0.04, 0.04, Color("e8c9a0"), false)
			_ell(0.58, 0.62, 0.05, 0.05, Color("e8c9a0"), false)
		"chick":
			_ell(0.5, 0.6, 0.3, 0.27, yel)
			_ell(0.5, 0.3, 0.17, 0.17, yel)
			_poly([[0.58, 0.3], [0.78, 0.35], [0.58, 0.4]], Color("f08a2a"))
			_ell(0.45, 0.26, 0.025, 0.025, OUT, false)
			_line(Vector2(0.42, 0.86), Vector2(0.42, 0.95), Color("f08a2a"), 0.03)
			_line(Vector2(0.58, 0.86), Vector2(0.58, 0.95), Color("f08a2a"), 0.03)
		"apple":
			_ell(0.5, 0.58, 0.3, 0.3, red)
			_line(Vector2(0.5, 0.3), Vector2(0.52, 0.16), Color("5a3b22"), 0.03)
			_poly([[0.52, 0.2], [0.72, 0.12], [0.66, 0.28]], grn)
		"carrot":
			_poly([[0.4, 0.3], [0.62, 0.3], [0.52, 0.92]], Color("f08a2a"))
			for x in [0.42, 0.5, 0.58]:
				_poly([[x, 0.3], [x - 0.07, 0.1], [x + 0.07, 0.1]], grn)
		"banana":
			_poly([[0.2, 0.3], [0.32, 0.26], [0.62, 0.62], [0.86, 0.5], [0.84, 0.66], [0.6, 0.86], [0.3, 0.7]], yel)
			_poly([[0.2, 0.3], [0.32, 0.26], [0.3, 0.2]], brn)
		"cake":
			_poly([[0.12, 0.45], [0.88, 0.45], [0.82, 0.85], [0.18, 0.85]], Color("e8b97a"))
			_poly([[0.1, 0.45], [0.9, 0.45], [0.88, 0.58], [0.74, 0.52], [0.6, 0.6], [0.45, 0.52], [0.3, 0.6], [0.14, 0.54]], Color("f58ab8"))
			_ell(0.5, 0.36, 0.07, 0.07, red)
			_line(Vector2(0.5, 0.3), Vector2(0.55, 0.2), grn, 0.025)
		"candy":
			_ell(0.5, 0.5, 0.24, 0.24, Color("f58ab8"))
			_poly([[0.26, 0.5], [0.08, 0.34], [0.08, 0.66]], Color("ffd6e8"))
			_poly([[0.74, 0.5], [0.92, 0.34], [0.92, 0.66]], Color("ffd6e8"))
			_line(Vector2(0.38, 0.4), Vector2(0.58, 0.6), Color("fbfbf6"), 0.04)
		"fries":
			for i in 5:
				_rect(0.26 + i * 0.1, 0.15 + (i % 2) * 0.06, 0.08, 0.5, yel)
			_poly([[0.2, 0.5], [0.8, 0.5], [0.72, 0.9], [0.28, 0.9]], red)
		"water":
			_poly([[0.24, 0.2], [0.76, 0.2], [0.68, 0.88], [0.32, 0.88]], Color("eaf6ff"))
			_poly([[0.27, 0.42], [0.73, 0.42], [0.68, 0.88], [0.32, 0.88]], Color("63b6f2"), false)
		"toothbrush":
			_poly([[0.12, 0.72], [0.14, 0.6], [0.62, 0.52], [0.64, 0.64]], Color("2aa6a0"))
			_rect(0.6, 0.38, 0.28, 0.2, Color("f4f4f8"))
			for i in 5:
				_line(Vector2(0.64 + i * 0.05, 0.38), Vector2(0.64 + i * 0.05, 0.3), Color("63b6f2"), 0.03)
		"soap":
			_poly([[0.16, 0.5], [0.3, 0.38], [0.74, 0.38], [0.86, 0.52], [0.86, 0.66], [0.72, 0.76], [0.28, 0.76], [0.16, 0.66]], Color("f9a8c9"))
			for b in [[0.62, 0.2, 0.09], [0.78, 0.12, 0.06], [0.45, 0.14, 0.05]]:
				_ell(b[0], b[1], b[2], b[2], Color(0.78, 0.93, 1.0, 0.85))
		"towel":
			_rect(0.2, 0.15, 0.6, 0.72, Color("63b6f2"))
			_rect(0.2, 0.3, 0.6, 0.08, Color("fbfbf6"), false)
			_rect(0.2, 0.7, 0.6, 0.08, Color("fbfbf6"), false)
		"tap":
			_poly([[0.12, 0.3], [0.6, 0.3], [0.6, 0.18], [0.74, 0.18], [0.74, 0.42], [0.6, 0.42], [0.6, 0.4], [0.12, 0.4]], Color("b9b9c2"))
			_rect(0.35, 0.18, 0.1, 0.12, red)
			_poly([[0.67, 0.56], [0.74, 0.7], [0.67, 0.78], [0.6, 0.7]], Color("63b6f2"))
			_poly([[0.67, 0.84], [0.7, 0.9], [0.64, 0.9]], Color("63b6f2"), false)
		"ball":
			_ell(0.5, 0.5, 0.36, 0.36, Color("ef5b5b"))
			_poly([[0.5, 0.14], [0.66, 0.4], [0.34, 0.4]], Color("fbfbf6"), false)
			_poly([[0.5, 0.86], [0.66, 0.6], [0.34, 0.6]], Color("4b6fd0"), false)
			_ell(0.5, 0.5, 0.36, 0.36, Color(0, 0, 0, 0))
		"bed":
			_rect(0.1, 0.5, 0.8, 0.18, Color("b88a52"))
			_rect(0.1, 0.32, 0.1, 0.52, Color("8a5a3a"))
			_rect(0.8, 0.42, 0.1, 0.42, Color("8a5a3a"))
			_rect(0.22, 0.4, 0.22, 0.12, Color("fbfbf6"))
			_rect(0.22, 0.52, 0.58, 0.12, Color("4b6fd0"))
		"hat":
			_ell(0.5, 0.62, 0.42, 0.13, Color("e8c47a"))
			_poly([[0.28, 0.6], [0.34, 0.32], [0.5, 0.24], [0.66, 0.32], [0.72, 0.6]], Color("f0d28a"))
			_rect(0.29, 0.5, 0.42, 0.07, red, false)
		"spoon":
			_ell(0.5, 0.28, 0.17, 0.2, Color("cfcfd6"))
			_poly([[0.46, 0.44], [0.54, 0.44], [0.56, 0.92], [0.44, 0.92]], Color("b9b9c2"))
		_:
			_ell(0.5, 0.5, 0.3, 0.3, Color("cfcfd6"))
