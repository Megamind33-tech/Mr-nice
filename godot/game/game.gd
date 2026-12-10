extends Node
## Autoload "Game": the store, current child, sync client, narration and sound.

var store: Store
var sync_client: SyncClient
var child_id := ""
var _player: AudioStreamPlayer

func _ready() -> void:
	store = Store.new("user://little_genius.json")
	sync_client = SyncClient.new()
	add_child(sync_client)
	_player = AudioStreamPlayer.new()
	add_child(_player)
	var s := store.session()
	if not s.is_empty():
		sync_client.token = s.get("token", "")
	sync_client.base = ProjectSettings.get_setting("little_genius/server_url", "")

func child() -> Dictionary:
	return store.child(child_id)

func state() -> Dictionary:
	return store.state(child_id)

func voice_on() -> bool:
	return child().get("settings", {}).get("voice", true)

var _voice_id := ""

## Narration via the device's text-to-speech (captions are always shown too).
## File name for a recorded line (docs/store/voice-script.csv lists them all).
var _voice: AudioStreamPlayer = null

## (see speak)
static func voice_key(text: String) -> String:
	return text.strip_edges().sha1_text().substr(0, 12)

func speak(text: String) -> void:
	if not voice_on() or DisplayServer.get_name() == "headless":
		return
	# A recorded voice line beats text-to-speech whenever one exists in res://voice/.
	var rec := "res://voice/%s.ogg" % voice_key(text)
	if ResourceLoader.exists(rec):
		if DisplayServer.has_feature(DisplayServer.FEATURE_TEXT_TO_SPEECH):
			DisplayServer.tts_stop()
		if _voice == null:
			_voice = AudioStreamPlayer.new()
			add_child(_voice)
		_voice.stream = load(rec)
		_voice.play()
		return
	if _voice != null:
		_voice.stop()
	if not DisplayServer.has_feature(DisplayServer.FEATURE_TEXT_TO_SPEECH):
		return
	# Android's TTS engine starts asynchronously, so the voice list can be empty for
	# the first second or two: keep looking until a voice appears.
	if _voice_id == "":
		var voices := DisplayServer.tts_get_voices_for_language("en")
		if voices.is_empty():
			for v in DisplayServer.tts_get_voices():
				if str(v.get("language", "")).begins_with("en"):
					voices.append(v["id"])
		if voices.is_empty() and not DisplayServer.tts_get_voices().is_empty():
			voices.append(DisplayServer.tts_get_voices()[0]["id"])
		if not voices.is_empty():
			_voice_id = voices[0]
	if _voice_id == "":
		return
	DisplayServer.tts_stop()
	DisplayServer.tts_speak(text, _voice_id, 80, 1.25, 0.85)

func chime(kind: String = "ok") -> void:
	if DisplayServer.get_name() == "headless":
		return
	_player.stream = Sfx.stream(kind)
	_player.play()

func try_sync() -> bool:
	if store.session().is_empty():
		return false
	sync_client.token = store.session().get("token", "")
	return await store.sync(sync_client)
