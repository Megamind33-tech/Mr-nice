extends Node3D
var n := 0
func _ready():
	var t := Town.new(); add_child(t)
	t.refresh([], {})
	var p := Props.avatar("fox", "#d9744f"); p.position = Vector3(0, 0, 8); add_child(p)
	var c := Camera3D.new(); c.position = Vector3(0, 8.5, 17); c.rotation_degrees = Vector3(-26, 0, 0); c.fov = 58; add_child(c)
func _process(_d):
	n += 1
	if n == 8:
		get_viewport().get_texture().get_image().save_png("/tmp/lg-town.png"); print("SAVED"); get_tree().quit()
