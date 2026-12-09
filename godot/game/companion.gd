class_name Companion
extends Node3D
## Pico follows the child, bobbing and flapping. A friend, not a lecturer.

var target: Node3D
var pico: Node3D
var hover_offset := Vector3(-0.95, 1.55, 0.7)
var _t := 0.0
var free_pos = null     # when set, Pico hovers here instead of following

func _ready() -> void:
	pico = Props.pico()
	pico.scale = Vector3.ONE * 0.95
	add_child(pico)

func _process(delta: float) -> void:
	_t += delta
	var want: Vector3
	if free_pos != null:
		want = free_pos
	elif target != null:
		want = target.global_position + hover_offset
	else:
		return
	want.y += sin(_t * 3.0) * 0.08
	global_position = global_position.lerp(want, clampf(delta * 4.0, 0.0, 1.0))
	var look := (target.global_position if target != null else global_position + Vector3(0, 0, 1)) - global_position
	if free_pos != null:
		look = Vector3(0.6, 0, 1)
	look.y = 0
	if look.length() > 0.05:
		rotation.y = lerp_angle(rotation.y, atan2(look.x, look.z), delta * 6.0)
	Props.flap(pico, _t)
	pico.get_node("body").rotation_degrees.z = sin(_t * 2.1) * 4.0
