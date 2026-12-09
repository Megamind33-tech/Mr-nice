class_name Pic
extends Control
## Flat, friendly pictures drawn in code (no image files => no licences, tiny download).
## kind "swatch" draws a colour tile; kind "pic" draws the named picture inside a square.

const OUT := Color("2b2140")
var kind := "pic"
var pic_id := ""
var dim := false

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

func _draw() -> void:
	var side := minf(size.x, size.y)
	_s = side
	_o = Vector2((size.x - side) / 2.0, (size.y - side) / 2.0)
	if kind == "swatch":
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
