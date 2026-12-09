class_name Store
extends RefCounted
## Offline-first persistence + sync. Same event-log model and server contract as web/js/store.js,
## so a child's progress follows them between the web client and this one.

var path: String
var db := {"profiles": [], "events": {}, "pending": {}, "cursor": {}, "session": {}}
var _now: Callable
var _last_ts := 0

func _init(p: String = "user://little_genius.json", now_fn: Callable = Callable()) -> void:
	path = p
	_now = now_fn
	load_db()

func now() -> int:
	var t: int = _now.call() if not _now.is_null() else int(Time.get_unix_time_from_system() * 1000.0)
	_last_ts = maxi(t, _last_ts + 1)   # strictly increasing so replay order == record order
	return _last_ts

func uid() -> String:
	return Crypto.new().generate_random_bytes(10).hex_encode()

func load_db() -> void:
	if FileAccess.file_exists(path):
		var d = JSON.parse_string(FileAccess.get_file_as_string(path))
		if d is Dictionary:
			for k in db.keys():
				if d.has(k):
					db[k] = d[k]

func save() -> void:
	var f := FileAccess.open(path + ".tmp", FileAccess.WRITE)
	if f == null:
		push_warning("Store: cannot write " + path)
		return
	f.store_string(JSON.stringify(db))
	f.close()
	DirAccess.rename_absolute(ProjectSettings.globalize_path(path + ".tmp"), ProjectSettings.globalize_path(path))

# ---- profiles -------------------------------------------------------------
func profiles() -> Array:
	return db["profiles"]

func child(id: String) -> Dictionary:
	for c in db["profiles"]:
		if c["id"] == id:
			return c
	return {}

func create_child(child_name: String, avatar: String = "bear", color: String = "#e8a33d", age_band: String = "3-5") -> Dictionary:
	var c := {"id": uid(), "name": child_name.strip_edges().left(24), "ageBand": age_band, "settings": {"voice": true, "sessionMinutes": 10}, "updatedTs": now()}
	db["profiles"].append(c)
	record(c["id"], {"type": "identity", "avatar": avatar, "color": color})
	return c

func update_child(id: String, patch: Dictionary) -> void:
	var c := child(id)
	if c.is_empty():
		return
	for k in patch:
		if k == "settings":
			for sk in patch["settings"]:
				c["settings"][sk] = patch["settings"][sk]
		else:
			c[k] = patch[k]
	c["updatedTs"] = now()
	save()

func delete_child(id: String) -> void:
	db["profiles"] = db["profiles"].filter(func(c): return c["id"] != id)
	for k in ["events", "pending", "cursor"]:
		db[k].erase(id)
	save()

# ---- event log -------------------------------------------------------------
func events(cid: String) -> Array:
	return db["events"].get(cid, [])

func state(cid: String) -> Dictionary:
	return EventLog.derive(events(cid))

func record(cid: String, ev: Dictionary, fixed_id: String = "") -> Dictionary:
	var e := ev.duplicate()
	e["id"] = fixed_id if fixed_id != "" else uid()
	e["childId"] = cid
	e["ts"] = now()
	if not db["events"].has(cid):
		db["events"][cid] = []
	db["events"][cid].append(e)
	if not db["pending"].has(cid):
		db["pending"][cid] = []
	db["pending"][cid].append(e["id"])
	save()
	return e

## Record an attempt, then grant any awards the evidence now supports. Returns new award ids.
func record_attempt(cid: String, attempt: Dictionary) -> Array:
	var a := attempt.duplicate()
	a["type"] = "attempt"
	record(cid, a)
	return grant_awards(cid)

func grant_awards(cid: String) -> Array:
	var st := state(cid)
	var granted: Array = []
	for a in Awards.new_awards(st["attempts"], st["awards"]):
		# deterministic id => two devices earning the same award merge to one
		record(cid, {"type": "award", "awardId": a["awardId"], "evidence": a["evidence"]}, "award:%s:%s" % [cid, a["awardId"]])
		granted.append(a["awardId"])
	return granted

## Save a child's drawing ({kind:"drawing", strokes:[...]}) or painting ({kind:"painting", fills:{...}}).
func save_creation(cid: String, creation: Dictionary) -> Dictionary:
	var c := creation.duplicate()
	c["type"] = "creation"
	return record(cid, c)

func pending_count(cid: String) -> int:
	return db["pending"].get(cid, []).size()

# ---- session ------------------------------------------------------------------
func set_session(email: String, token: String) -> void:
	db["session"] = {"email": email, "token": token} if token != "" else {}
	save()

func session() -> Dictionary:
	return db["session"]

# ---- sync ------------------------------------------------------------------------
## Push local changes, pull remote ones. Returns true on success. Offline => false and
## local data + pending queue are untouched.
func sync(client) -> bool:
	var r: Dictionary = await client.list_children()
	if not r["ok"]:
		return false
	var remote_kids: Array = r["data"].get("children", [])
	var merged := {}
	for c in db["profiles"]:
		merged[c["id"]] = c
	for rc in remote_kids:
		var l = merged.get(rc["id"])
		if l == null or int(rc.get("updatedTs", 0)) > int(l.get("updatedTs", 0)):
			var m: Dictionary = (l if l != null else {}).duplicate(true)
			m.merge(rc, true)
			merged[rc["id"]] = m
	db["profiles"] = merged.values()
	save()
	for c in db["profiles"]:
		var cid: String = c["id"]
		var remote := {}
		for rc in remote_kids:
			if rc["id"] == cid:
				remote = rc
		if remote.is_empty() or int(c.get("updatedTs", 0)) > int(remote.get("updatedTs", 0)):
			var pr: Dictionary = await client.put_child(c)
			if not pr["ok"]:
				return false
		var pending: Array = db["pending"].get(cid, [])
		var to_push: Array = events(cid).filter(func(e): return pending.has(e["id"]))
		if not to_push.is_empty():
			var ps: Dictionary = await client.push_events(cid, to_push)
			if not ps["ok"]:
				return false
			db["pending"][cid] = db["pending"][cid].filter(func(id): return not to_push.any(func(e): return e["id"] == id))
		var pl: Dictionary = await client.pull_events(cid, int(db["cursor"].get(cid, 0)))
		if not pl["ok"]:
			return false
		var evs: Array = pl["data"].get("events", [])
		if not evs.is_empty():
			db["events"][cid] = EventLog.merge(events(cid), evs)
		db["cursor"][cid] = int(pl["data"].get("cursor", 0))
		save()
	return true
