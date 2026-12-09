extends TestBase
## Store persistence, awards, derived state, and (if LG_TEST_SERVER is set) a real two-device sync.

var _clock := 1_800_000_000_000

func _tick() -> int:
	_clock += 1000
	return _clock

func _store(path: String) -> Store:
	DirAccess.remove_absolute(ProjectSettings.globalize_path(path))
	return Store.new(path, Callable(self, "_tick"))

func _answer(s: Store, cid: String, skill: String, n: int, correct: bool, ctx := "practise") -> Array:
	return s.record_attempt(cid, {"skillId": skill, "context": ctx, "expected": n, "answer": n if correct else n + 1, "correct": correct, "hints": 0})

func _master(s: Store, cid: String, skill: String) -> Array:
	for i in 5:
		_answer(s, cid, skill, 3, true)
	return _answer(s, cid, skill, 3, true, "apply")

func run(tree: SceneTree) -> void:
	name_ = "store"
	var path := "user://test_a.json"
	var a := _store(path)
	var kid := a.create_child("Ada", "fox", "#d9744f")
	for i in 4:
		_answer(a, kid["id"], "count-1-3", 3, true)
	eq(a.state(kid["id"])["awards"].size(), 0, "no awards before mastery")
	var granted := _master(a, kid["id"], "count-1-3")
	ok(granted.has("cert-count-1-3") and granted.has("item-wooden-apple") and granted.has("furn-stool"), "mastery grants cert, collectible, furniture")
	eq(a.grant_awards(kid["id"]).size(), 0, "awards are never duplicated")
	var ev: Dictionary = a.state(kid["id"])["awards"]["cert-count-1-3"]["evidence"]
	ok(int(ev["recentIndependent"]) >= 4, "award stores evidence")

	var b := Store.new(path, Callable(self, "_tick"))   # "restart the app"
	eq(b.profiles()[0]["name"], "Ada", "profile survives reload")
	eq(b.state(kid["id"])["identity"]["avatar"], "fox", "identity survives reload")
	ok(b.state(kid["id"])["awards"].has("cert-count-1-3"), "awards survive reload")
	eq(b.state(kid["id"])["attempts"].size(), 10, "attempts survive reload")

	# merge is order independent and idempotent
	var e1 := [{"id": "a", "ts": 1, "type": "place", "slot": "rug", "itemId": "rug"}, {"id": "b", "ts": 2, "type": "place", "slot": "seat", "itemId": "stool"}]
	var e2 := [{"id": "b", "ts": 2, "type": "place", "slot": "seat", "itemId": "stool"}, {"id": "c", "ts": 3, "type": "place", "slot": "rug", "itemId": null}]
	eq(str(EventLog.derive(EventLog.merge(e1, e2))), str(EventLog.derive(EventLog.merge(e2, e1))), "merge order independent")
	eq(EventLog.merge(e1, e1).size(), 2, "merge idempotent")
	eq(EventLog.derive(EventLog.merge(e1, e2))["placements"].get("rug"), "", "later removal wins")

	# delete
	b.delete_child(kid["id"])
	eq(Store.new(path, Callable(self, "_tick")).profiles().size(), 0, "delete child removes profile")

	# offline sync fails safely
	var c := _store("user://test_c.json")
	var kc := c.create_child("Fay")
	_master(c, kc["id"], "count-1-3")
	var before := c.pending_count(kc["id"])
	var dead := SyncClient.new()
	dead.base = "http://127.0.0.1:1"
	dead.token = "x"
	tree.root.add_child(dead)
	var okf: bool = await c.sync(dead)
	ok(not okf, "offline sync reports failure")
	eq(c.pending_count(kc["id"]), before, "offline sync keeps pending queue")
	ok(c.state(kc["id"])["awards"].has("cert-count-1-3"), "offline sync keeps local progress")
	dead.queue_free()

	var server := OS.get_environment("LG_TEST_SERVER")
	if server == "":
		print("  (skipping live-server sync: LG_TEST_SERVER not set)")
		return
	await _live_sync(tree, server)

func _live_sync(tree: SceneTree, server: String) -> void:
	var cl := SyncClient.new()
	cl.base = server
	tree.root.add_child(cl)
	var email := "godot%d@x.io" % Time.get_ticks_usec()
	var r: Dictionary = await cl.register(email, "password123")
	ok(r["ok"], "register: " + str(r))
	cl.token = r["data"].get("token", "")
	var A := _store("user://sync_a.json")
	var kid := A.create_child("Dee", "owl", "#7f9fd6")
	_master(A, kid["id"], "count-1-3")
	A.record(kid["id"], {"type": "place", "slot": "seat", "itemId": "furn-stool"})
	var s1: bool = await A.sync(cl)
	ok(s1, "device A syncs")
	eq(A.pending_count(kid["id"]), 0, "pending cleared after push")

	var B := _store("user://sync_b.json")   # brand-new device
	var s2: bool = await B.sync(cl)
	ok(s2, "device B syncs")
	eq(B.profiles().size(), 1, "B sees the child")
	var st := B.state(kid["id"])
	ok(st["awards"].has("cert-count-1-3"), "B sees A's certificate")
	eq(st["placements"].get("seat"), "furn-stool", "B sees A's placed furniture")
	eq(st["attempts"].size(), 6, "B sees A's attempts")
	eq(st["identity"]["avatar"], "owl", "B sees identity")

	# both play offline and master the same skill; converge without duplicate awards
	_master(A, kid["id"], "count-1-5")
	_master(B, kid["id"], "count-1-5")
	await A.sync(cl)
	await B.sync(cl)
	await A.sync(cl)
	eq(A.state(kid["id"])["attempts"].size(), B.state(kid["id"])["attempts"].size(), "devices converge on attempts")
	eq(str(A.state(kid["id"])["awards"].keys().duplicate()), str(B.state(kid["id"])["awards"].keys().duplicate()), "devices converge on awards")
	var certs := A.events(kid["id"]).filter(func(e): return e["id"] == "award:%s:cert-count-1-5" % kid["id"])
	eq(certs.size(), 1, "award event deduped by deterministic id")

	# privacy: wrong token cannot see the child
	var other := SyncClient.new()
	other.base = server
	tree.root.add_child(other)
	var r2: Dictionary = await other.register("godot-other%d@x.io" % Time.get_ticks_usec(), "password123")
	other.token = r2["data"].get("token", "")
	var lc: Dictionary = await other.list_children()
	eq(lc["data"].get("children", []).size(), 0, "other parent sees no children")
	var pe: Dictionary = await other.pull_events(kid["id"], 0)
	ok(not pe["ok"] and pe["status"] == 404, "other parent cannot pull events")
	# deletion
	var del: Dictionary = await cl.delete_child(kid["id"])
	ok(del["ok"], "parent can delete child on server")
	cl.queue_free()
	other.queue_free()
