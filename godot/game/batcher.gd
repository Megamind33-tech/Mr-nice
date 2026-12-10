class_name Batcher
extends RefCounted
## Static batching: merges all MeshInstance3D descendants of `root` into as few meshes as possible.
## - Textured, transparent, unshaded or glowing materials: one mesh per material.
## - Every plain-coloured material: its colour (times any baked AO already in the vertex colours)
##   is written into the vertex colours and all of them share ONE material, so a whole town of
##   flat-coloured parts costs a single draw call (matters on low-end Android).
## Colliders, labels and lights are left untouched. Nodes with meta no_batch are skipped.

static var _shared: StandardMaterial3D

static func shared_material() -> StandardMaterial3D:
	if _shared == null:
		_shared = StandardMaterial3D.new()
		_shared.resource_name = "batched_colours"
		_shared.vertex_color_use_as_albedo = true
		_shared.roughness = 0.75
	return _shared

static func bake(root: Node3D) -> int:
	var groups := {}   # Material or "vc" -> SurfaceTool
	var victims: Array = []
	_collect(root, Transform3D.IDENTITY, groups, victims)
	for v in victims:
		v.get_parent().remove_child(v)
		v.queue_free()
	for key in groups:
		var st: SurfaceTool = groups[key]
		var mat: Material = shared_material() if key is String else key
		if mat is BaseMaterial3D and mat.normal_enabled:
			st.generate_tangents()
		var mi := MeshInstance3D.new()
		mi.mesh = st.commit()
		mi.material_override = mat
		root.add_child(mi)
	return groups.size()

static func _plain(m: Material) -> bool:
	if not (m is StandardMaterial3D):
		return false
	var s := m as StandardMaterial3D
	return s.albedo_texture == null and s.transparency == BaseMaterial3D.TRANSPARENCY_DISABLED \
		and s.shading_mode == BaseMaterial3D.SHADING_MODE_PER_PIXEL and not s.emission_enabled \
		and s.cull_mode == BaseMaterial3D.CULL_BACK and not s.normal_enabled

static func _collect(node: Node, xf: Transform3D, groups: Dictionary, victims: Array) -> void:
	for c in node.get_children():
		if c is MeshInstance3D and c.mesh != null and c.material_override != null and c.get_meta("no_batch", false) == false:
			var cx: Transform3D = xf * c.transform
			var mat: Material = c.material_override
			if _plain(mat):
				if not groups.has("vc"):
					var st0 := SurfaceTool.new()
					st0.begin(Mesh.PRIMITIVE_TRIANGLES)
					groups["vc"] = st0
				(groups["vc"] as SurfaceTool).append_from(_coloured(c.mesh, mat as StandardMaterial3D), 0, cx)
				victims.append(c)
		elif c is Node3D and not (c is CollisionObject3D) and c.get_meta("no_batch", false) == false:
			_collect(c, xf * c.transform, groups, victims)

## Copy of surface 0 holding only position, normal, colour (= albedo x existing AO) and indices.
static func _coloured(mesh: Mesh, mat: StandardMaterial3D) -> ArrayMesh:
	var src := mesh.surface_get_arrays(0)
	var verts: PackedVector3Array = src[Mesh.ARRAY_VERTEX]
	var n := verts.size()
	var base := mat.albedo_color
	var old = src[Mesh.ARRAY_COLOR] if mat.vertex_color_use_as_albedo else null
	var cols := PackedColorArray()
	cols.resize(n)
	var has_old: bool = old != null and old.size() == n
	for i in n:
		var k: Color = old[i] if has_old else Color.WHITE
		cols[i] = Color(base.r * k.r, base.g * k.g, base.b * k.b, 1.0)
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = src[Mesh.ARRAY_NORMAL]
	arrays[Mesh.ARRAY_COLOR] = cols
	if src[Mesh.ARRAY_INDEX] != null and (src[Mesh.ARRAY_INDEX] as PackedInt32Array).size() > 0:
		arrays[Mesh.ARRAY_INDEX] = src[Mesh.ARRAY_INDEX]
	var am := ArrayMesh.new()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return am

## Copy of surface 0 with one fixed vertex format (position, normal, UV, indices) so meshes from
## different sources (primitives with tangents, SurfaceTool meshes without) merge safely.
## Tangents are regenerated for the merged mesh.
static func _plain_format(mesh: Mesh) -> ArrayMesh:
	var src := mesh.surface_get_arrays(0)
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = src[Mesh.ARRAY_VERTEX]
	arrays[Mesh.ARRAY_NORMAL] = src[Mesh.ARRAY_NORMAL]
	var uv = src[Mesh.ARRAY_TEX_UV]
	if uv == null or (uv as PackedVector2Array).size() != (src[Mesh.ARRAY_VERTEX] as PackedVector3Array).size():
		uv = PackedVector2Array()
		uv.resize((src[Mesh.ARRAY_VERTEX] as PackedVector3Array).size())
	arrays[Mesh.ARRAY_TEX_UV] = uv
	if src[Mesh.ARRAY_INDEX] != null and (src[Mesh.ARRAY_INDEX] as PackedInt32Array).size() > 0:
		arrays[Mesh.ARRAY_INDEX] = src[Mesh.ARRAY_INDEX]
	var am := ArrayMesh.new()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return am
