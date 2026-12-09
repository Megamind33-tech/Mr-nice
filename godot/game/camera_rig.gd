class_name CameraRig
extends Node3D
## Third-person "toy world" camera: fixed yaw, so up on the joystick is always "away" and kids never get lost.
## `focus()` takes over for cinematic close-ups (the fruit stall); `follow()` returns to the child.

var cam: Camera3D
var target: Node3D
var offset := Vector3(0, 7.5, 9.5)
var _mode := "follow"
var _focus_pos := Vector3.ZERO
var _focus_look := Vector3.ZERO
var _fov := 58.0
var _orbit := 0.0

func _ready() -> void:
	cam = Camera3D.new()
	cam.fov = _fov
	cam.far = 220.0
	add_child(cam)
	cam.current = true

func follow(t: Node3D, snap := false) -> void:
	target = t
	_mode = "follow"
	_fov = 58.0
	if snap:
		_apply(1.0)

func focus(pos: Vector3, look: Vector3, fov := 40.0) -> void:
	_mode = "focus"
	_focus_pos = pos
	_focus_look = look
	_fov = fov

func orbit(center: Vector3) -> void:
	_mode = "orbit"
	_focus_look = center
	_fov = 52.0

func _process(delta: float) -> void:
	_apply(clampf(delta * 3.5, 0.0, 1.0))

func _apply(k: float) -> void:
	var want_pos: Vector3
	var look: Vector3
	match _mode:
		"focus":
			want_pos = _focus_pos
			look = _focus_look
		"orbit":
			_orbit += get_process_delta_time() * 0.12
			want_pos = _focus_look + Vector3(sin(_orbit) * 26.0, 9.5, cos(_orbit) * 26.0)
			look = _focus_look + Vector3(0, 2, 0)
		_:
			if target == null:
				return
			want_pos = target.global_position + offset
			look = target.global_position + Vector3(0, 0.9, -1.2)
	cam.global_position = cam.global_position.lerp(want_pos, k)
	var want_basis := Transform3D(Basis(), cam.global_position).looking_at(look, Vector3.UP).basis
	cam.global_basis = cam.global_basis.slerp(want_basis, k)
	cam.fov = lerpf(cam.fov, _fov, k)
