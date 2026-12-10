class_name Quality
extends Node
## Keeps the game smooth on slow phones without a settings menu for children:
## measures the frame rate for a few seconds and steps graphics down if it is low.
## Level 2 = full (shadows, full resolution), 1 = no shadows, 0 = no shadows + 70% 3D resolution.
## The chosen level is saved, and a grown-up can change it in the parent area.

const SAVE := "user://quality.json"
static var i: Quality

var level := 2
var _frames := 0
var _time := 0.0
var _watching := true

func _ready() -> void:
	i = self
	var d = JSON.parse_string(FileAccess.get_file_as_string(SAVE)) if FileAccess.file_exists(SAVE) else null
	if d is Dictionary:
		level = int(d.get("level", 2))
		_watching = not bool(d.get("fixed", false))
	apply.call_deferred()

func _process(delta: float) -> void:
	if not _watching or delta > 0.5:   # ignore loading hitches
		return
	_frames += 1
	_time += delta
	if _time >= 6.0:
		var fps := _frames / _time
		_frames = 0
		_time = 0.0
		if fps < 38.0 and level > 0:
			set_level(level - 1, false)
		elif level == 0 or fps >= 38.0:
			_watching = false   # settled

func set_level(v: int, fixed := true) -> void:
	level = clampi(v, 0, 2)
	if fixed:
		_watching = false
	var f := FileAccess.open(SAVE, FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify({"level": level, "fixed": fixed}))
	apply()

func apply() -> void:
	var vp := get_viewport()
	vp.scaling_3d_scale = 0.7 if level == 0 else 1.0
	for l in get_tree().root.find_children("*", "DirectionalLight3D", true, false):
		(l as DirectionalLight3D).shadow_enabled = level == 2
