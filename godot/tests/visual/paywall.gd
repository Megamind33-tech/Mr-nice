extends "res://tests/visual/onboard.gd"
## Free vs full game: a paid building shows the friendly lock, the grown-up gate leads to the unlock screen.

func _ready() -> void:
	DirAccess.make_dir_recursive_absolute(OUT)
	Game.store.db = {"profiles": [], "events": {}, "pending": {}, "cursor": {}, "session": {}}
	main = load("res://game/main.tscn").instantiate()
	add_child(main)
	await get_tree().process_frame
	var c := Game.store.create_child("Ada")
	main._enter_town(c["id"])
	await get_tree().process_frame
	print("free bank: ", Shop.can_enter("bank"), " paid garden: ", Shop.can_enter("garden"), " owned: ", Shop.i.owned)
	for it in main.town.interactables:   # skip the learning-progress lock; this test is about the paywall
		it["hint"] = ""
	main._interact("garden")
	await shot("P1_locked", 0.8)
	print("lesson mode after lock: ", main.mode)
	await press("Grown-ups")
	var sum: int = main.screens._gate["sum"]
	await press(str(sum))
	await shot("P2_unlock", 0.5)
	await press("Unlock everything")
	await shot("P3_after_buy_tap", 0.3)
	await press("Back to the game")
	main._interact("bank")
	await shot("P4_free_bank", 0.8)
	print("mode in free building: ", main.mode)
	get_tree().quit()
