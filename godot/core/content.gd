class_name Content
extends RefCounted
## Generated curriculum (thousands of graded levels): res://content/manifest.json + tracks/<id>.json, built by
## content-src/build.mjs and shared with the web app. Levels are converted to the "skill" dictionaries the lesson
## engine already understands, so mastery, adaptivity, review and awards work unchanged.
## Visual strings: e:<hex>:<name> artwork PNG, t:<text>, c:<colour>, s:<shape>[:<colour>], k:<h>:<m> (analogue clock).

const ROOT := "res://content/"
static var _manifest := {}
static var _tracks := {}
static var _skills := {}
static var _track_ids := {}   # track id -> true (fast "is this a level id" check)

static func _read(path: String) -> Variant:
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null:
		return null
	return JSON.parse_string(f.get_as_text())

static func manifest() -> Dictionary:
	if _manifest.is_empty():
		var m = _read(ROOT + "manifest.json")
		_manifest = m if m is Dictionary else {"levels": 0, "buildings": {}, "tracks": []}
		for t in _manifest["tracks"]:
			_track_ids[t["id"]] = true
	return _manifest

static func available() -> bool:
	return int(manifest()["levels"]) > 0

static func track_of(level_id: String) -> String:
	return level_id.get_slice(":", 0)

static func is_level(id: String) -> bool:
	manifest()
	return id.contains(":") and _track_ids.has(track_of(id))

static func building_ids() -> Array:
	return manifest()["buildings"].keys()

static func building(id: String) -> Dictionary:
	return manifest()["buildings"].get(id, {})

static func track_meta(id: String) -> Dictionary:
	for t in manifest()["tracks"]:
		if t["id"] == id:
			return t
	return {}

static func building_tracks(b: String) -> Array:
	return building(b).get("tracks", []).map(func(id): return track_meta(id))

static func track(id: String) -> Dictionary:
	if not _tracks.has(id):
		var t = _read(ROOT + "tracks/" + id + ".json")
		_tracks[id] = t if t is Dictionary else {"id": id, "levels": []}
	return _tracks[id]

## Convert a visual string into the {k, id, ...} option dictionary used by Pic and the question engine.
static func opt(v: String) -> Dictionary:
	var p := v.split(":")
	match p[0]:
		"e":
			return {"k": "emoji", "id": p[1], "name": p[2] if p.size() > 2 else ""}
		"c":
			return {"k": "swatch", "id": v.substr(2)}
		"s":
			return {"k": "shape", "id": p[1] + ((":" + p[2]) if p.size() > 2 else "")}
		"k":
			return {"k": "clock", "id": "%s:%s" % [p[1], p[2] if p.size() > 2 else "0"]}
		_:
			return {"k": "text", "id": v.substr(2) if p[0] == "t" else v}

static func level_skill(id: String) -> Dictionary:
	if _skills.has(id):
		return _skills[id]
	if not is_level(id):
		return {}
	var tr := track(track_of(id))
	var meta := track_meta(track_of(id))
	for l in tr["levels"]:
		if l["id"] != id:
			continue
		var items: Array = []
		for it in l["items"]:
			items.append({"key": it["k"], "prompt": it["p"], "answer": opt(it["a"]), "wrong": it["w"].map(func(x): return opt(x)),
				"tier": int(it["t"]), "show": it.get("s", []).map(func(x): return opt(x))})
		var learn: Dictionary = l["learn"]
		_skills[id] = {"id": id, "building": meta["building"], "track": meta["id"], "title": l["title"], "objective": l["obj"],
			"prereq": [l["pre"]] if l["pre"] != "" else [], "items": items, "badge": meta["badge"], "band": int(l["band"]), "step": int(l["step"]),
			"learn": {"say": learn["say"], "show": learn["show"].map(func(x): return opt(x)), "labels": learn.get("labels", [])},
			"apply": {"mode": "challenge"}}
		return _skills[id]
	return {}
