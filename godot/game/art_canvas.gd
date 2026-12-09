class_name ArtCanvas
extends Control
## A little paper to draw on (finger/mouse) or a house-and-garden picture to paint by tapping parts.
## Logical size 400x300; scales to whatever size it is given. Also used read-only for thumbnails.

signal changed
signal region_tapped(region: String)

const W := 400.0
const H := 300.0
var mode := "draw"            # draw | paint
var editable := true
var color := "e03a3a"
var width := 9.0
var strokes: Array = []       # [{c: hex, w: float, p: [[x,y],...]}]
var fills := {}               # region -> colour id (paint mode)
var highlight: Array = []     # region names to pulse (hint)
var _cur: Dictionary = {}
var _t := 0.0

var _regions: Array = []      # [{id, poly}] in paint order (back to front)

func _init() -> void:
	custom_minimum_size = Vector2(W, H)
	clip_contents = true
	_regions = [
		{"id": "wall", "poly": _rect_poly(110, 130, 160, 100)},
		{"id": "roof", "poly": PackedVector2Array([Vector2(92, 132), Vector2(190, 58), Vector2(288, 132)])},
		{"id": "door", "poly": _rect_poly(172, 168, 38, 62)},
		{"id": "trunk", "poly": _rect_poly(332, 160, 22, 70)},
		{"id": "crown", "poly": _circle_poly(Vector2(343, 128), 44)},
		{"id": "sun", "poly": _circle_poly(Vector2(52, 52), 32)},
	]

static func _rect_poly(x: float, y: float, w: float, h: float) -> PackedVector2Array:
	return PackedVector2Array([Vector2(x, y), Vector2(x + w, y), Vector2(x + w, y + h), Vector2(x, y + h)])

static func _circle_poly(c: Vector2, r: float) -> PackedVector2Array:
	var v := PackedVector2Array()
	for i in 28:
		v.append(c + Vector2(cos(i * TAU / 28.0), sin(i * TAU / 28.0)) * r)
	return v

func _process(delta: float) -> void:
	if highlight.is_empty():
		return
	_t += delta
	queue_redraw()

func _k() -> float:
	return minf(size.x / W, size.y / H)

func _origin() -> Vector2:
	return (size - Vector2(W, H) * _k()) / 2.0

func _to_logical(p: Vector2) -> Vector2:
	return (p - _origin()) / _k()

func _from_logical(p: Vector2) -> Vector2:
	return _origin() + p * _k()

func region_at(p: Vector2) -> String:
	for i in range(_regions.size() - 1, -1, -1):
		if Geometry2D.is_point_in_polygon(p, _regions[i]["poly"]):
			return _regions[i]["id"]
	return ""

func _gui_input(e: InputEvent) -> void:
	if not editable:
		return
	if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		var lp := _to_logical(e.position)
		if mode == "paint":
			if e.pressed:
				var r := region_at(lp)
				if r != "":
					fills[r] = color
					region_tapped.emit(r)
					changed.emit()
					queue_redraw()
		elif e.pressed:
			_cur = {"c": color, "w": width, "p": [[int(lp.x), int(lp.y)]]}
			strokes.append(_cur)
			queue_redraw()
		else:
			_end_stroke()
	elif e is InputEventMouseMotion and mode == "draw" and not _cur.is_empty() and (e.button_mask & MOUSE_BUTTON_MASK_LEFT) != 0:
		var lp := _to_logical(e.position)
		var pts: Array = _cur["p"]
		var last: Array = pts[pts.size() - 1]
		if Vector2(last[0], last[1]).distance_to(lp) >= 3.0 and pts.size() < 800:
			pts.append([int(lp.x), int(lp.y)])
			queue_redraw()

func _end_stroke() -> void:
	if _cur.is_empty():
		return
	_cur = {}
	changed.emit()

func undo() -> void:
	if mode == "draw" and not strokes.is_empty():
		strokes.pop_back()
	elif mode == "paint":
		fills.clear()
	changed.emit()
	queue_redraw()

func clear_all() -> void:
	strokes.clear()
	fills.clear()
	_cur = {}
	changed.emit()
	queue_redraw()

func is_blank() -> bool:
	return strokes.is_empty() and fills.is_empty()

func _draw() -> void:
	var k := _k()
	var o := _origin()
	draw_rect(Rect2(Vector2.ZERO, size), Color("fffdf4"))
	if mode == "paint":
		draw_rect(Rect2(o, Vector2(W, H) * k), Color("d8eefb"))
		draw_rect(Rect2(o + Vector2(0, 228) * k, Vector2(W, H - 228) * k), Color("a8d98a"))
		for r in _regions:
			var pts := PackedVector2Array()
			for p in r["poly"]:
				pts.append(_from_logical(p))
			var fill: Color = Color(Lessons.COLORS[fills[r["id"]]]) if fills.has(r["id"]) else Color("fbfbf6")
			draw_colored_polygon(pts, fill)
			var closed := pts.duplicate()
			closed.append(pts[0])
			var pulse := highlight.has(r["id"])
			draw_polyline(closed, Color("f4a020") if pulse else Color("2b2140"), (6.0 + sin(_t * 8.0) * 2.5) if pulse else 3.0, true)
		# window and door knob so it reads as a house
		draw_rect(Rect2(_from_logical(Vector2(122, 150)), Vector2(34, 30) * k), Color("9fd6ff"))
		draw_rect(Rect2(_from_logical(Vector2(222, 150)), Vector2(34, 30) * k), Color("9fd6ff"))
		draw_circle(_from_logical(Vector2(202, 200)), 3.0 * k, Color("2b2140"))
	else:
		draw_rect(Rect2(o, Vector2(W, H) * k), Color("fffdf4"))
		draw_rect(Rect2(o, Vector2(W, H) * k), Color(UI.INK, 0.25), false, 2.0)
	for s in strokes:
		var pl := PackedVector2Array()
		for p in s["p"]:
			pl.append(_from_logical(Vector2(p[0], p[1])))
		var col := Color(Lessons.COLORS.get(s["c"], s["c"]))
		var w: float = float(s["w"]) * k
		if pl.size() == 1:
			draw_circle(pl[0], w / 2.0, col)
		else:
			draw_polyline(pl, col, w, true)
			draw_circle(pl[0], w / 2.0, col)
			draw_circle(pl[pl.size() - 1], w / 2.0, col)

## A creation dictionary from the store -> a read-only canvas.
static func from_creation(c: Dictionary) -> ArtCanvas:
	var a := ArtCanvas.new()
	a.mode = "paint" if c.get("kind", "drawing") == "painting" else "draw"
	a.editable = false
	a.strokes = c.get("strokes", []).duplicate(true)
	a.fills = c.get("fills", {}).duplicate()
	return a
