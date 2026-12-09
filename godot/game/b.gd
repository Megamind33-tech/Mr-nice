class_name B
extends RefCounted
## Tiny procedural-mesh toolkit.

static func mesh(parent: Node, m: Mesh, mat: Material, pos := Vector3.ZERO, rot := Vector3.ZERO, scl := Vector3.ONE, shadow := true) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.material_override = mat
	mi.position = pos
	mi.rotation_degrees = rot
	mi.scale = scl
	if not shadow:
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)
	return mi

static func box(parent: Node, size: Vector3, mat: Material, pos := Vector3.ZERO, rot := Vector3.ZERO) -> MeshInstance3D:
	var m := BoxMesh.new()
	m.size = size
	return mesh(parent, m, mat, pos, rot)

static func cyl(parent: Node, r_top: float, r_bot: float, h: float, mat: Material, pos := Vector3.ZERO, rot := Vector3.ZERO, seg := 20) -> MeshInstance3D:
	var m := CylinderMesh.new()
	m.top_radius = r_top
	m.bottom_radius = r_bot
	m.height = h
	m.radial_segments = seg
	m.rings = 1
	return mesh(parent, m, mat, pos, rot)

static func sphere(parent: Node, r: float, mat: Material, pos := Vector3.ZERO, scl := Vector3.ONE, seg := 20) -> MeshInstance3D:
	var m := SphereMesh.new()
	m.radius = r
	m.height = r * 2.0
	m.radial_segments = seg
	m.rings = maxi(6, seg / 2)
	return mesh(parent, m, mat, pos, Vector3.ZERO, scl)

static func capsule(parent: Node, r: float, h: float, mat: Material, pos := Vector3.ZERO) -> MeshInstance3D:
	var m := CapsuleMesh.new()
	m.radius = r
	m.height = h
	m.radial_segments = 16
	m.rings = 6
	return mesh(parent, m, mat, pos)

static func torus(parent: Node, inner: float, outer: float, mat: Material, pos := Vector3.ZERO, rot := Vector3.ZERO) -> MeshInstance3D:
	var m := TorusMesh.new()
	m.inner_radius = inner
	m.outer_radius = outer
	m.rings = 24
	m.ring_segments = 10
	return mesh(parent, m, mat, pos, rot)

static func label(parent: Node, text: String, px: float, pos: Vector3, col := Color("2b2140"), outline := 0, rot := Vector3.ZERO, billboard := false, double := false) -> Label3D:
	var l := Label3D.new()
	l.text = text
	l.font_size = 64
	l.pixel_size = px
	l.modulate = col
	l.outline_size = outline
	l.outline_modulate = Color("fffaf0")
	l.position = pos
	l.rotation_degrees = rot
	l.double_sided = billboard or double
	l.shaded = false
	l.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	if billboard:
		l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	parent.add_child(l)
	return l

## Static collider as a box. `layer` 1 = world.
static func solid_box(parent: Node, size: Vector3, pos: Vector3, rot_y := 0.0) -> StaticBody3D:
	var sb := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var sh := BoxShape3D.new()
	sh.size = size
	cs.shape = sh
	sb.add_child(cs)
	sb.position = pos
	sb.rotation_degrees.y = rot_y
	parent.add_child(sb)
	return sb

static func solid_cyl(parent: Node, r: float, h: float, pos: Vector3) -> StaticBody3D:
	var sb := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var sh := CylinderShape3D.new()
	sh.radius = r
	sh.height = h
	cs.shape = sh
	sb.add_child(cs)
	sb.position = pos
	parent.add_child(sb)
	return sb

## Pitched roof: ridge along local X, width w (x), depth d (z), rise h. Gable ends are closed.
static func roof(parent: Node, w: float, d: float, h: float, mat: Material, pos := Vector3.ZERO) -> MeshInstance3D:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var hw := w / 2.0
	var hd := d / 2.0
	var a := Vector3(-hw, 0, -hd)
	var b := Vector3(hw, 0, -hd)
	var c := Vector3(hw, 0, hd)
	var dd := Vector3(-hw, 0, hd)
	var r0 := Vector3(-hw, h, 0)
	var r1 := Vector3(hw, h, 0)
	var quads := [[a, b, r1, r0], [c, dd, r0, r1]]
	for q in quads:
		var uvs := [Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 1)]
		for i in [0, 1, 2, 0, 2, 3]:
			st.set_uv(uvs[i])
			st.add_vertex(q[i])
	for tri in [[dd, a, r0], [b, c, r1]]:
		var uvs := [Vector2(0, 0), Vector2(1, 0), Vector2(0.5, 1)]
		for i in 3:
			st.set_uv(uvs[i])
			st.add_vertex(tri[i])
	st.generate_normals()
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	mi.material_override = mat
	mi.position = pos
	parent.add_child(mi)
	return mi

## Flat 5-pointed star in the XY plane, facing +Z.
static func star(parent: Node, r: float, mat: Material, pos := Vector3.ZERO) -> MeshInstance3D:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var pts: Array = []
	for i in 10:
		var ang := PI / 2.0 + i * PI / 5.0
		var rr := r if i % 2 == 0 else r * 0.45
		pts.append(Vector3(cos(ang) * rr, sin(ang) * rr, 0))
	for i in 10:
		st.set_normal(Vector3(0, 0, 1))
		st.add_vertex(Vector3.ZERO)
		st.set_normal(Vector3(0, 0, 1))
		st.add_vertex(pts[(i + 1) % 10])
		st.set_normal(Vector3(0, 0, 1))
		st.add_vertex(pts[i])
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED if mat is BaseMaterial3D else 0
	mi.material_override = mat
	mi.position = pos
	parent.add_child(mi)
	return mi
