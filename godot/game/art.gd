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
	var path := ("res://%s.glb" % asset) if "/" in asset else ("res://art/%s.glb" % asset)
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

static var _rig_cache := {}   # asset -> {pivot: [ArrayMesh, Transform3D]}
static var _vc_mat: StandardMaterial3D

## Merges every surface under one glTF node into a single mesh whose vertex colours carry
## the material colour times the baked AO: one draw call per moving part, one shared material.
static func _rig_meshes(asset: String) -> Dictionary:
	if _rig_cache.has(asset):
		return _rig_cache[asset]
	var tools := {}
	var xfs := {}
	for p in parts(asset):
		var pivot: String = p[3]
		if not tools.has(pivot):
			var st := SurfaceTool.new()
			st.begin(Mesh.PRIMITIVE_TRIANGLES)
			tools[pivot] = st
			xfs[pivot] = p[2]
		var base: Color = Mats.get_mat(p[1]).albedo_color
		var arrays: Array = (p[0] as ArrayMesh).surface_get_arrays(0)
		var cols = arrays[Mesh.ARRAY_COLOR]
		var n: int = (arrays[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
		var out := PackedColorArray()
		out.resize(n)
		for i in n:
			var ao: float = cols[i].r if cols != null and cols.size() == n else 1.0
			out[i] = Color(base.r * ao, base.g * ao, base.b * ao, 1.0)
		arrays[Mesh.ARRAY_COLOR] = out
		var tmp := ArrayMesh.new()
		tmp.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
		(tools[pivot] as SurfaceTool).append_from(tmp, 0, Transform3D.IDENTITY)
	var res := {}
	for k in tools:
		res[k] = [(tools[k] as SurfaceTool).commit(), xfs[k]]
	_rig_cache[asset] = res
	return res

static func vc_mat() -> StandardMaterial3D:
	if _vc_mat == null:
		_vc_mat = StandardMaterial3D.new()
		_vc_mat.vertex_color_use_as_albedo = true
		_vc_mat.roughness = 0.6
		_vc_mat.rim_enabled = true
		_vc_mat.rim = 0.25
		_vc_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	return _vc_mat

## Places an animated asset: one pivot MeshInstance3D per glTF node ("body", "legs_a", "wing_l", ...),
## so code can swing legs, flap wings and wag tails. Returns the root; pivots are its children.
static func place_rig(parent: Node, asset: String, pos := Vector3.ZERO, scl := 1.0, shadow := true) -> Node3D:
	var root := Node3D.new()
	root.name = asset
	root.position = pos
	root.scale = Vector3.ONE * scl
	parent.add_child(root)
	var meshes := _rig_meshes(asset)
	for k in meshes:
		var mi := MeshInstance3D.new()
		mi.name = k
		mi.mesh = meshes[k][0]
		mi.transform = meshes[k][1]
		mi.material_override = vc_mat()
		if not shadow:
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		root.add_child(mi)
	return root
