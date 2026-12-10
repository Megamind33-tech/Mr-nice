class_name Art
extends RefCounted
## Loads the Blender-made props in res://art/*.glb (built by art-src/blender/build_props.py).
## Each glTF surface becomes its own single-surface MeshInstance3D whose material is the
## game's own Mats material (matched by name) multiplied by the AO baked into vertex colours.
## Single-surface instances keep Batcher able to merge everything into a few draw calls.

static var _cache := {}      # asset -> Array[[ArrayMesh, String material]]
static var _ao_mats := {}

static func parts(asset: String) -> Array:
	if _cache.has(asset):
		return _cache[asset]
	var out: Array = []
	var path := "res://art/%s.glb" % asset
	var scene: Node = null
	# Exported builds (APK) only contain the imported scene, not the raw .glb.
	if ResourceLoader.exists(path):
		var ps := ResourceLoader.load(path) as PackedScene
		if ps != null:
			scene = ps.instantiate()
	if scene == null:   # un-imported checkout: parse the glTF directly
		var doc := GLTFDocument.new()
		var state := GLTFState.new()
		if doc.append_from_file(path, state) == OK:
			scene = doc.generate_scene(state)
	if scene != null:
		_harvest(scene, Transform3D.IDENTITY, out)
		scene.free()
	else:
		push_warning("Art: cannot load %s" % path)
	_cache[asset] = out
	return out

static func _harvest(n: Node, xf: Transform3D, out: Array) -> void:
	var here := xf
	if n is Node3D:
		here = xf * (n as Node3D).transform
	if n is ImporterMeshInstance3D or n is MeshInstance3D:
		var m: Mesh = n.mesh.get_mesh() if n is ImporterMeshInstance3D else n.mesh
		for s in m.get_surface_count():
			var arrays := m.surface_get_arrays(s)
			var mat: Material = m.surface_get_material(s)
			var nm := mat.resource_name if mat != null else "stone"
			var st := SurfaceTool.new()
			st.create_from_arrays(arrays)
			var am := ArrayMesh.new()
			st.commit(am)
			out.append([am, nm, here, String(n.name)])
	for c in n.get_children():
		_harvest(c, here, out)

static func ao_mat(id: String) -> Material:
	if _ao_mats.has(id):
		return _ao_mats[id]
	var base := Mats.get_mat(id)
	var m: StandardMaterial3D = base.duplicate()
	m.vertex_color_use_as_albedo = true
	m.vertex_color_is_srgb = false
	_ao_mats[id] = m
	return m

## Places an asset; returns its root. yaw in degrees, uniform or per-axis scale.
static func place(parent: Node, asset: String, pos := Vector3.ZERO, yaw := 0.0, scl = 1.0, shadow := true) -> Node3D:
	var root := Node3D.new()
	root.name = asset
	root.position = pos
	root.rotation_degrees.y = yaw
	root.scale = scl if scl is Vector3 else Vector3.ONE * float(scl)
	parent.add_child(root)
	for p in parts(asset):
		var mi := MeshInstance3D.new()
		mi.mesh = p[0]
		mi.transform = p[2]
		mi.material_override = ao_mat(p[1])
		if not shadow:
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		root.add_child(mi)
	return root

## Places an animated asset: one pivot Node3D per glTF node ("body", "legs_a", "wing_l", ...),
## so code can swing legs, flap wings and wag tails. Returns the root; pivots are its children.
static func place_rig(parent: Node, asset: String, pos := Vector3.ZERO, scl := 1.0) -> Node3D:
	var root := Node3D.new()
	root.name = asset
	root.position = pos
	root.scale = Vector3.ONE * scl
	parent.add_child(root)
	for p in parts(asset):
		var pivot: Node3D = root.get_node_or_null(NodePath(p[3]))
		if pivot == null:
			pivot = Node3D.new()
			pivot.name = p[3]
			pivot.transform = p[2]
			root.add_child(pivot)
		var mi := MeshInstance3D.new()
		mi.mesh = p[0]
		mi.material_override = ao_mat(p[1])
		pivot.add_child(mi)
	return root
