class_name Batcher
extends RefCounted
## Static batching: merges all MeshInstance3D descendants of `root` that share a material into one
## mesh per material. Cuts draw calls from hundreds to a few dozen (matters on low-end Android).
## Colliders, labels and lights are left untouched.

static func bake(root: Node3D) -> int:
	var groups := {}   # Material -> SurfaceTool
	var victims: Array = []
	_collect(root, Transform3D.IDENTITY, groups, victims)
	for v in victims:
		v.get_parent().remove_child(v)
		v.queue_free()
	for mat in groups:
		var st: SurfaceTool = groups[mat]
		if mat is BaseMaterial3D and mat.normal_enabled:
			st.generate_tangents()
		var mi := MeshInstance3D.new()
		mi.mesh = st.commit()
		mi.material_override = mat
		root.add_child(mi)
	return groups.size()

static func _collect(node: Node, xf: Transform3D, groups: Dictionary, victims: Array) -> void:
	for c in node.get_children():
		if c is MeshInstance3D and c.mesh != null and c.material_override != null and c.get_meta("no_batch", false) == false:
			var cx: Transform3D = xf * c.transform
			var mat = c.material_override
			if not groups.has(mat):
				var st := SurfaceTool.new()
				st.begin(Mesh.PRIMITIVE_TRIANGLES)
				groups[mat] = st
			(groups[mat] as SurfaceTool).append_from(c.mesh, 0, cx)
			victims.append(c)
		elif c is Node3D and not (c is CollisionObject3D) and c.get_meta("no_batch", false) == false:
			_collect(c, xf * c.transform, groups, victims)
