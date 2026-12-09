class_name Sfx
extends RefCounted
## Gentle synthesized chimes (no audio files => nothing to licence).

static var _cache := {}

static func stream(kind: String) -> AudioStreamWAV:
	if _cache.has(kind):
		return _cache[kind]
	var notes: Array
	match kind:
		"ok": notes = [523.25, 659.25, 783.99]
		"win": notes = [523.25, 659.25, 783.99, 1046.5]
		"tap": notes = [880.0]
		_: notes = [392.0, 440.0]     # "soft": a gentle two-note nudge, never a buzzer
	var rate := 22050
	var per := 0.13
	var total := int(rate * (per * notes.size() + 0.35))
	var data := PackedByteArray()
	data.resize(total * 2)
	for i in total:
		var t := float(i) / rate
		var v := 0.0
		for k in notes.size():
			var st: float = k * per
			if t >= st:
				var lt: float = t - st
				v += sin(TAU * notes[k] * lt) * exp(-lt * 7.0) * minf(lt * 200.0, 1.0)
		var s := int(clampf(v * 0.22, -1.0, 1.0) * 32767.0)
		data[i * 2] = s & 0xFF
		data[i * 2 + 1] = (s >> 8) & 0xFF
	var w := AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS
	w.mix_rate = rate
	w.stereo = false
	w.data = data
	_cache[kind] = w
	return w
