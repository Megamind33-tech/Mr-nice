extends Node
## Game flow: profiles -> town (walk around) -> fruit market (learning journey) / home (achievement museum).

var town: Town
var player: Player
var rig: CameraRig
var companion: Companion
var hud: Hud
var market: MarketView
var lesson: LessonView
var home: HomeView
var screens: Screens
var mode := "profiles"
var _near_id := ""
var _session_t0 := 0.0
var _rest_shown := false

var town_play: TownPlay

func _ready() -> void:
	_input_map()
	town = Town.new()
	add_child(town)
	add_child(Shop.new())
	add_child(Quality.new())
	town_play = TownPlay.new()
	add_child(town_play)
	player = Player.new()
	add_child(player)
	rig = CameraRig.new()
	add_child(rig)
	companion = Companion.new()
	add_child(companion)
	hud = Hud.new()
	add_child(hud)
	market = MarketView.new()
	add_child(market)
	lesson = LessonView.new()
	add_child(lesson)
	home = HomeView.new()
	add_child(home)
	screens = Screens.new()
	add_child(screens)
	market.town = town
	market.player = player
	market.rig = rig
	market.companion = companion
	market.hud = hud
	lesson.town = town
	lesson.player = player
	lesson.rig = rig
	lesson.companion = companion
	lesson.hud = hud
	lesson.finished.connect(_on_lesson_finished)
	home.player = player
	home.rig = rig
	home.companion = companion
	home.hud = hud
	screens.hud = hud
	town_play.hud = hud
	town_play.player = player
	market.finished.connect(_on_market_finished)
	home.exited.connect(_on_home_exited)
	screens.child_picked.connect(_enter_town)
	hud.back_pressed.connect(_on_back)
	hud.home_pressed.connect(func(): _walk_to("home"))
	hud.prompt_pressed.connect(func(): _interact(_near_id))
	player.arrived.connect(_interact)
	town.refresh([], {})
	show_profiles()

func _input_map() -> void:
	var map := {"move_left": [KEY_A, KEY_LEFT], "move_right": [KEY_D, KEY_RIGHT], "move_up": [KEY_W, KEY_UP], "move_down": [KEY_S, KEY_DOWN]}
	for a in map:
		if not InputMap.has_action(a):
			InputMap.add_action(a)
		for k in map[a]:
			var e := InputEventKey.new()
			e.physical_keycode = k
			InputMap.action_add_event(a, e)

# ------------------------------------------------------------------ modes
func show_profiles() -> void:
	mode = "profiles"
	town_play.set_town_focus(mode == "town" or mode == "profiles")
	Game.child_id = ""
	player.visible = false
	player.enabled = false
	companion.visible = false
	hud.town_controls(false)
	hud.hide_bubble()
	hud.prompt.visible = false
	rig.orbit(Vector3.ZERO)
	screens.show_profiles()

func _enter_town(id: String) -> void:
	Game.child_id = id
	var st := Game.state()
	var c := Game.child()
	var ident: Dictionary = st["identity"]
	player.set_avatar(ident.get("avatar", "bear"), ident.get("color", "#e8a33d"))
	player.global_position = town.spawn
	player.visible = true
	player.enabled = true
	companion.visible = true
	companion.global_position = town.spawn + Vector3(-1, 1.5, 1)
	companion.target = player
	town.refresh(st["attempts"], st["awards"])
	hud.name_label.text = c["name"]
	hud.btn_back.text = "← Players"
	hud.btn_home.visible = true
	hud.town_controls(true)
	hud.clear_screen()
	rig.follow(player, true)
	mode = "town"
	town_play.set_town_focus(mode == "town" or mode == "profiles")
	_session_t0 = Time.get_ticks_msec() / 1000.0
	_rest_shown = false
	hud.say("Hi %s! Tap a building to walk there — or use the stick." % c["name"], "Pico", 6.0)
	Game.speak("Hi %s! Where shall we explore?" % c["name"])
	Game.try_sync()

func _on_back() -> void:
	match mode:
		"town":
			show_profiles()
		"home":
			home.leave()

func _walk_to(id: String) -> void:
	if mode != "town":
		return
	for it in town.interactables:
		if it["id"] == id:
			player.go_to(it["approach"], id)

func _interact(id: String) -> void:
	match mode:
		"town":
			match id:
				"market":
					_start_market()
				"home":
					_enter_home()
				"studio", "museum", "clinic", "bank", "workshop", "clocktower", "library", "garden":
					var unlocked := false
					for it in town.interactables:
						if it["id"] == id:
							unlocked = it["hint"] == ""
							if not unlocked:
								hud.say(it["hint"], "Pico", 7.0)
								Game.speak(it["hint"])
					if unlocked and not Shop.can_enter(id):
						_locked_building(id)
					elif unlocked:
						_start_lesson(id)
				_:
					for it in town.interactables:
						if it["id"] == id:
							hud.say(it["hint"], "Pico", 7.0)
							Game.speak(it["hint"])
		"home":
			if id == "exit":
				home.leave()

## A paid building and the full game is not unlocked: tell the child kindly, offer the grown-up door.
func _locked_building(id: String) -> void:
	var title: String = Content.manifest()["buildings"][id]["title"]
	var line := "The %s is part of the full game. Ask a grown-up! The Number Bank and Story Library are open to play." % title
	Game.speak(line)
	screens.show_locked(title, func(): hud.clear_screen())

func _start_market() -> void:
	mode = "market"
	town_play.set_town_focus(mode == "town" or mode == "profiles")
	hud.prompt.visible = false
	market.start(JourneyModel.new(Game.store, Game.child_id))

func _start_lesson(building: String) -> void:
	mode = "lesson"
	town_play.set_town_focus(mode == "town" or mode == "profiles")
	hud.prompt.visible = false
	lesson.start(LessonModel.new(Game.store, Game.child_id, building))

func _on_lesson_finished() -> void:
	mode = "town"
	town_play.set_town_focus(mode == "town" or mode == "profiles")
	var st := Game.state()
	town.refresh(st["attempts"], st["awards"])
	hud.say("Back in town! Your badges are on the Wonder Wall at home.", "Pico", 5.0)
	Game.try_sync()

func _on_market_finished() -> void:
	mode = "town"
	town_play.set_town_focus(mode == "town" or mode == "profiles")
	var st := Game.state()
	town.refresh(st["attempts"], st["awards"])
	hud.say("Back in town! Tap 'My home' to see your treasures.", "Pico", 5.0)
	Game.try_sync()

func _enter_home() -> void:
	mode = "home"
	town_play.set_town_focus(mode == "town" or mode == "profiles")
	hud.prompt.visible = false
	hud.btn_home.visible = false
	hud.btn_back.text = "← Out"
	companion.target = player
	home.enter()

func _on_home_exited() -> void:
	mode = "town"
	town_play.set_town_focus(mode == "town" or mode == "profiles")
	hud.btn_home.visible = true
	hud.btn_back.text = "← Players"
	player.global_position = town.home_door + Vector3(0, 0, 0)
	rig.follow(player, true)
	var st := Game.state()
	town.refresh(st["attempts"], st["awards"])

# ------------------------------------------------------------------ input & per-frame
func _process(_d: float) -> void:
	if mode == "town" or mode == "home":
		player.move_input = hud.joystick.vec
	else:
		player.move_input = Vector2.ZERO
	if mode == "town":
		var best := ""
		var bd := 3.2
		for it in town.interactables:
			if it["id"] in ["market", "home", "studio", "museum", "clinic"]:
				var d: float = Vector2(player.global_position.x, player.global_position.z).distance_to(Vector2(it["approach"].x, it["approach"].z))
				if d < bd:
					bd = d
					best = it["id"]
		_near_id = best
		hud.prompt.visible = best != ""
		if best != "":
			hud.prompt.text = {"home": "Tap to go in", "market": "Tap to visit the market", "studio": "Tap to visit the Art Studio", "museum": "Tap to visit the Museum", "clinic": "Tap to visit the Clinic"}[best]
	# gentle rest reminder after the parent's chosen number of minutes (one nudge, never a lock-out)
	if mode == "town" and not _rest_shown and Game.child_id != "":
		var mins: int = Game.child().get("settings", {}).get("sessionMinutes", 10)
		if Time.get_ticks_msec() / 1000.0 - _session_t0 > mins * 60.0:
			_rest_shown = true
			hud.show_detail("Time for a little rest!", "Let's have a drink and a stretch. I'll be here when you come back.")
			Game.speak("Time for a little rest! I will be here when you come back.")

func _unhandled_input(e: InputEvent) -> void:
	if (mode != "town" and mode != "home") or not (e is InputEventMouseButton) or not e.pressed or e.button_index != MOUSE_BUTTON_LEFT:
		return
	var cam := get_viewport().get_camera_3d()
	var from := cam.project_ray_origin(e.position)
	var to := from + cam.project_ray_normal(e.position) * 150.0
	var space := cam.get_world_3d().direct_space_state
	var q := PhysicsRayQueryParameters3D.create(from, to, 4)
	q.collide_with_areas = true
	q.collide_with_bodies = false
	var hit := space.intersect_ray(q)
	if not hit.is_empty():
		var a: Node = hit["collider"]
		if mode == "town" and a.has_meta("play") and town_play.tap(a):
			return
		if mode == "town" and a.has_meta("id"):
			var id: String = a.get_meta("id")
			for it in town.interactables:
				if it["id"] == id:
					player.go_to(it["approach"], id)
			return
		if mode == "home":
			if (a.has_meta("award") or a.has_meta("creation")) and home.pick(a):
				return
			if a.has_meta("id") and a.get_meta("id") == "exit":
				player.go_to(a.get_meta("approach"), "exit")
				return
	var g := PhysicsRayQueryParameters3D.create(from, to, 1)
	var gh := space.intersect_ray(g)
	if not gh.is_empty() and gh["normal"].y > 0.7:
		player.go_to(gh["position"])
