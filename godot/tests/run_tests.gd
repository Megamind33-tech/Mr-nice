extends SceneTree
## Headless test runner:  godot --headless --path godot --script res://tests/run_tests.gd

func _init() -> void:
	_run.call_deferred()

func _run() -> void:
	var total := 0
	var fails := 0
	for path in ["res://tests/test_parity.gd", "res://tests/test_store.gd", "res://tests/test_journey.gd", "res://tests/test_lessons.gd"]:
		var t = load(path).new()
		if path.ends_with("test_parity.gd"):
			t.run()
		else:
			await t.run(self)
		total += t.checks
		fails += t.fails
		print("%s: %d checks, %d failures" % [path.get_file(), t.checks, t.fails])
	print("TOTAL checks=%d failures=%d" % [total, fails])
	quit(1 if fails > 0 else 0)
