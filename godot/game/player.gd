class_name Player
extends CharacterBody3D
## The child: walks with a joystick, WASD/arrows, or by tapping where to go / what to visit.

signal arrived(id: String)

var speed := 5.0
var move_input := Vector2.ZERO       # from the on-screen joystick
var enabled := true
var avatar: Node3D
var _target = null                   # Vector3 or null
var _pending := ""
var _t := 0.0
var _stuck := 0.0
var _moving := 0.0

func _init() -> void:
	collision_layer = 2
	collision_mask = 1
	var cs := CollisionShape3D.new()
	var sh := CapsuleShape3D.new()
	sh.radius = 0.32
	sh.height = 1.2
	cs.shape = sh
	cs.position.y = 0.6
	add_child(cs)

func set_avatar(kind: String, color: String) -> void:
	if avatar != null:
		avatar.queue_free()
	avatar = Props.avatar(kind, color)
	add_child(avatar)

func go_to(p: Vector3, interact_id := "") -> void:
	_target = p
	_pending = interact_id
	_stuck = 0.0

func stop() -> void:
	_target = null
	_pending = ""

func _physics_process(delta: float) -> void:
	_t += delta
	var dir := Vector3.ZERO
	if enabled:
		var kb := Input.get_vector("move_left", "move_right", "move_up", "move_down")
		var v := move_input if move_input.length() > 0.08 else kb
		if v.length() > 0.08:
			dir = Vector3(v.x, 0, v.y)
			stop()
		elif _target != null:
			var to: Vector3 = _target - global_position
			to.y = 0
			if to.length() < 0.3:
				var id := _pending
				stop()
				if id != "":
					arrived.emit(id)
			else:
				dir = to.normalized()
	velocity = Vector3(dir.x, -1.0, dir.z) * Vector3(speed, 1.0, speed) if dir.length() > 0.01 else Vector3(0, -1.0, 0)
	var before := global_position
	move_and_slide()
	if _target != null and dir.length() > 0.01:        # blocked by scenery? give up gracefully
		if (global_position - before).length() < delta * speed * 0.2:
			_stuck += delta
			if _stuck > 0.6:
				var id := _pending
				stop()
				if id != "":
					arrived.emit(id)   # close enough: let them interact from where they stand
		else:
			_stuck = 0.0
	global_position.y = maxf(global_position.y, 0.0)
	_moving = move_toward(_moving, 1.0 if dir.length() > 0.01 else 0.0, delta * 8.0)
	if dir.length() > 0.01 and avatar != null:
		avatar.rotation.y = lerp_angle(avatar.rotation.y, atan2(dir.x, dir.z), delta * 12.0)
	if avatar != null:
		Props.animate_avatar(avatar, _t, _moving)
