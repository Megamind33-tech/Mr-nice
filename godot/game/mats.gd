class_name Mats
extends RefCounted
## Procedural PBR-ish materials. Textures are generated in code (no external assets => nothing to licence).

static var _cache := {}

static func get_mat(id: String) -> StandardMaterial3D:
	if _cache.has(id):
		return _cache[id]
	var m := _make(id)
	_cache[id] = m
	return m

static func _col(hex: String, rough := 0.7, metal := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(hex)
	m.roughness = rough
	m.metallic = metal
	return m

static func _tex(img: Image) -> ImageTexture:
	img.generate_mipmaps()
	return ImageTexture.create_from_image(img)

static func _noise_img(size: int, freq: float, seed_: int, octaves := 3) -> Image:
	var n := FastNoiseLite.new()
	n.seed = seed_
	n.frequency = freq
	n.fractal_octaves = octaves
	return n.get_image(size, size, false, false, false)

static func _tint(img: Image, a: Color, b: Color) -> Image:
	var out := Image.create(img.get_width(), img.get_height(), true, Image.FORMAT_RGB8)
	for y in img.get_height():
		for x in img.get_width():
			out.set_pixel(x, y, a.lerp(b, img.get_pixel(x, y).r))
	return out

static func _textured(img: Image, uv_scale: float, rough: float, bump := 0.0, tri := true) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_texture = _tex(img)
	m.roughness = rough
	m.uv1_triplanar = tri
	m.uv1_world_triplanar = tri
	m.uv1_scale = Vector3.ONE * uv_scale
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	if bump > 0.0:
		var h := img.duplicate()
		h.convert(Image.FORMAT_L8)
		h.bump_map_to_normal_map(bump)
		m.normal_enabled = true
		m.normal_texture = _tex(h)
		m.normal_scale = 0.8
	return m

static func _cobble() -> Image:
	# Voronoi cobblestones: jittered grid, per-stone colour, dark mortar between stones.
	var size := 256
	var cells := 9
	var rng := RandomNumberGenerator.new()
	rng.seed = 11
	var pts: Array = []
	var cols: Array = []
	for cy in cells:
		for cx in cells:
			pts.append(Vector2((cx + 0.15 + rng.randf() * 0.7) / cells, (cy + 0.15 + rng.randf() * 0.7) / cells))
			var g := 0.4 + rng.randf() * 0.16
			var warm := rng.randf() * 0.07
			cols.append(Color(g + 0.06 + warm, g + 0.02 + warm * 0.5, g - 0.05))
	var img := Image.create(size, size, true, Image.FORMAT_RGB8)
	for y in size:
		for x in size:
			var p := Vector2(float(x) / size, float(y) / size)
			var d1 := 9.0
			var d2 := 9.0
			var best := 0
			var cx0 := int(p.x * cells)
			var cy0 := int(p.y * cells)
			for oy in range(-1, 2):
				for ox in range(-1, 2):
					var gx := cx0 + ox
					var gy := cy0 + oy
					var wrapx := posmod(gx, cells)
					var wrapy := posmod(gy, cells)
					var idx := wrapy * cells + wrapx
					var q: Vector2 = pts[idx] + Vector2(floorf(float(gx) / cells) * 1.0, floorf(float(gy) / cells) * 1.0)
					var d := p.distance_to(q)
					if d < d1:
						d2 = d1
						d1 = d
						best = idx
					elif d < d2:
						d2 = d
			var edge := smoothstep(0.0, 0.018, (d2 - d1))
			var c: Color = cols[best]
			var shade := 0.78 + 0.22 * edge
			img.set_pixel(x, y, Color(c.r * shade * (0.55 + 0.45 * edge), c.g * shade * (0.55 + 0.45 * edge), c.b * shade * (0.55 + 0.45 * edge)))
	return img

static func _planks(base: Color, dark: Color, rows := 6) -> Image:
	var size := 256
	var n := FastNoiseLite.new()
	n.frequency = 0.02
	n.seed = 5
	var img := Image.create(size, size, true, Image.FORMAT_RGB8)
	for y in size:
		var row := int(float(y) / size * rows)
		var rowoff: float = float(row) * 37.0
		var in_gap := (float(y) / size * rows - row) < 0.035
		for x in size:
			var grain := n.get_noise_2d(x * 0.15 + rowoff, y * 4.0) * 0.5 + 0.5
			var tone := base.lerp(dark, grain * 0.7 + (float(row % 3) * 0.08))
			img.set_pixel(x, y, tone.darkened(0.55) if in_gap else tone)
	return img

static func _tiles(base: Color, dark: Color) -> Image:
	var size := 256
	var img := Image.create(size, size, true, Image.FORMAT_RGB8)
	var rows := 8
	var cols := 8
	var n := FastNoiseLite.new()
	n.seed = 9
	n.frequency = 0.05
	for y in size:
		var ry := float(y) / size * rows
		var row := int(ry)
		var fy := ry - row
		for x in size:
			var rx := float(x) / size * cols + (0.5 if row % 2 == 1 else 0.0)
			var fx: float = rx - floorf(rx)
			var tone := base.lerp(dark, (n.get_noise_2d(floorf(rx) * 31.0, row * 17.0) * 0.5 + 0.5) * 0.8)
			var edge := minf(minf(fx, 1.0 - fx) * 6.0, 1.0)
			var lip := smoothstep(0.0, 0.4, fy) * (1.0 - 0.25 * smoothstep(0.7, 1.0, fy))
			var v := (0.45 + 0.55 * edge) * (0.55 + 0.45 * lip)
			img.set_pixel(x, y, Color(tone.r * v, tone.g * v, tone.b * v))
	return img

static func _wicker() -> Image:
	var size := 128
	var img := Image.create(size, size, true, Image.FORMAT_RGB8)
	for y in size:
		for x in size:
			var a := (int(x / 8) + int(y / 8)) % 2 == 0
			var s := (0.5 + 0.5 * sin((x if a else y) * 0.8))
			var c := Color("c89b5a").lerp(Color("8a5a2b"), 0.35 + 0.4 * s)
			if x % 8 == 0 or y % 8 == 0:
				c = c.darkened(0.35)
			img.set_pixel(x, y, c)
	return img

static func _make(id: String) -> StandardMaterial3D:
	match id:
		"cobble":
			var m := _textured(_cobble(), 0.3, 0.88, 1.2)
			m.albedo_color = Color(0.8, 0.78, 0.75)
			return m
		"grass":
			return _textured(_tint(_noise_img(256, 0.03, 3, 4), Color("6fa944"), Color("8cc152")), 0.1, 0.95, 0.0)
		"hill":
			return _textured(_tint(_noise_img(256, 0.02, 8, 4), Color("5e9a3c"), Color("86b94a")), 0.05, 0.95, 0.0)
		"wood":
			return _textured(_planks(Color("c58f55"), Color("8d5b2c")), 0.35, 0.65, 0.8)
		"wood_dark":
			return _textured(_planks(Color("8a5a30"), Color("5c3a1b"), 4), 0.4, 0.7, 0.8)
		"plaster":
			return _textured(_tint(_noise_img(256, 0.04, 21, 4), Color("e6d3ab"), Color("f2e4c4")), 0.25, 0.92, 0.0)
		"plaster_blue":
			return _textured(_tint(_noise_img(256, 0.04, 23, 4), Color("9cc6d4"), Color("bddbe6")), 0.25, 0.92, 0.0)
		"stone":
			return _textured(_tint(_noise_img(256, 0.05, 31, 5), Color("8e887c"), Color("b8b2a4")), 0.3, 0.85, 1.5)
		"roof":
			return _textured(_tiles(Color("c95f3c"), Color("9b3f26")), 0.45, 0.8, 1.0)
		"roof_blue":
			return _textured(_tiles(Color("4d86b8"), Color("2f5d8a")), 0.45, 0.8, 1.0)
		"wicker":
			var m := StandardMaterial3D.new()
			m.albedo_texture = _tex(_wicker())
			m.roughness = 0.85
			m.uv1_scale = Vector3(4, 2, 1)
			m.cull_mode = BaseMaterial3D.CULL_DISABLED
			return m
		"water":
			var m := _col("5ec2d8", 0.05, 0.1)
			m.albedo_color.a = 0.78
			m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			m.albedo_texture = _tex(_tint(_noise_img(128, 0.04, 41, 3), Color("4db3cf"), Color("a8e6f0")))
			m.uv1_scale = Vector3(3, 3, 1)
			m.rim_enabled = true
			return m
		"awning_red":
			return _col("d7263d", 0.85)
		"awning_cream":
			return _col("fff1d0", 0.85)
		"gold":
			return _col("e8b81f", 0.28, 0.9)
		"copper":
			return _col("c8703c", 0.35, 0.85)
		"woodapple":
			return _col("a8753f", 0.6)
		"apple":
			return _fruit("d7263d")
		"pear":
			return _fruit("b4cc48")
		"orange":
			return _fruit("f08a16")
		"strawberry":
			return _fruit("e0213f")
		"leaf":
			return _col("4c9a2a", 0.7)
		"stem":
			return _col("5a3a1a", 0.8)
		"seed":
			return _col("ffe9a8", 0.6)
		"white":
			return _col("fffaf0", 0.4)
		"black":
			return _col("2b2140", 0.3)
		"glass":
			var m := _col("bfe8f2", 0.05)
			m.albedo_color.a = 0.35
			m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			return m
		"window_glow":
			var m := _col("ffe8a6", 0.3)
			m.emission_enabled = true
			m.emission = Color("ffd77a")
			m.emission_energy_multiplier = 0.9
			return m
		"lamp_glow":
			var m := _col("fff3c0", 0.3)
			m.emission_enabled = true
			m.emission = Color("ffe08a")
			m.emission_energy_multiplier = 1.4
			return m
		"marker":
			var m := _col("ffd23d", 0.4)
			m.emission_enabled = true
			m.emission = Color("ffb800")
			m.emission_energy_multiplier = 1.2
			return m
		"teal":
			return _col("2aa6a0", 0.45)
		"teal_dark":
			return _col("14625f", 0.5)
		"teal_light":
			return _col("d8fbf2", 0.5)
		"orange_beak":
			return _col("f2a93b", 0.45)
		"hog_body":
			return _col("a8754a", 0.85)
		"hog_face":
			return _col("f3d9b6", 0.8)
		"hog_spike":
			return _col("5e3f25", 0.7)
		"apron":
			return _col("f4c94a", 0.8)
		"pink":
			return _col("f0a3a0", 0.8)
		"trunk":
			return _col("7a4e28", 0.9)
		"leaf1":
			return _col("4f9a3a", 0.85)
		"leaf2":
			return _col("68b043", 0.85)
		"leaf3":
			return _col("3f8a34", 0.85)
		"cloud":
			var m := _col("ffffff", 1.0)
			m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			m.albedo_color.a = 0.9
			m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			return m
		"ghost":
			var m := _col("d8d2c4", 0.9)
			m.albedo_color.a = 0.45
			m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			return m
		"paper":
			return _col("fffdf4", 0.9)
		"rug1":
			return _col("b5483a", 0.95)
		"rug2":
			return _col("f2d9a6", 0.95)
		"rug3":
			return _col("2aa6a0", 0.95)
		# --- animal materials used by the Blender critters (art/*.glb)
		"fur_brown":
			var m := _col("9a6338", 0.9)
			m.rim_enabled = true
			m.rim = 0.3
			return m
		"fur_tan":
			var m := _col("e0b07a", 0.9)
			m.rim_enabled = true
			m.rim = 0.3
			return m
		"fur_ginger":
			var m := _col("e8913a", 0.9)
			m.rim_enabled = true
			m.rim = 0.3
			return m
		"fur_grey":
			var m := _col("b9b4ae", 0.9)
			m.rim_enabled = true
			m.rim = 0.3
			return m
		"fur_cream":
			return _col("fbf1df", 0.9)
		"feather_yellow":
			return _col("f6cf3c", 0.75)
		"feather_white":
			return _col("f7f3ea", 0.85)
		"feather_blue":
			return _col("4a90d9", 0.7)
		"frog_green":
			var m := _col("6cbf4a", 0.4)
			m.clearcoat_enabled = true
			m.clearcoat = 0.5
			return m
		"red":
			return _col("d7333f", 0.45)
		"eye":
			var m := _col("1c1626", 0.15)
			m.clearcoat_enabled = true
			m.clearcoat = 1.0
			return m
		"wing":
			var m := _col("8fd3ff", 0.3)
			m.cull_mode = BaseMaterial3D.CULL_DISABLED
			return m
		"wing_orange":
			var m := _col("f28c28", 0.5)
			m.cull_mode = BaseMaterial3D.CULL_DISABLED
			return m
	# colour-named materials used by the picture models (art-src/blender/build_icons.py)
	if id.begins_with("c_"):
		return _col(id.substr(2, 6), 0.6)
	if id.begins_with("g_"):
		return _fruit(id.substr(2, 6))
	return _col("ff00ff")

static func _fruit(hex: String) -> StandardMaterial3D:
	var m := _col(hex, 0.32)
	m.rim_enabled = true
	m.rim = 0.35
	m.rim_tint = 0.4
	m.clearcoat_enabled = true
	m.clearcoat = 0.4
	m.clearcoat_roughness = 0.25
	return m

static func tinted(id: String, hex: String) -> StandardMaterial3D:
	var m: StandardMaterial3D = get_mat(id).duplicate()
	m.albedo_color = Color(hex)
	return m
