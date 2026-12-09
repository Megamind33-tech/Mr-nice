class_name Lessons
extends RefCounted
## Content + question generation for the non-counting buildings: Art Studio (colours), Museum (history),
## Health Clinic (healthy habits). Same mastery rules as counting (core/mastery.gd works on any skill id):
## >=4 of the last 5 practice answers unaided-correct AND one unaided apply mission. Helped answers never count.
## All content is written for this project (no third-party material).

const COLORS := {
	"red": "e03a3a", "blue": "3a6fe0", "yellow": "f2c230", "green": "3ea85a", "orange": "f08a2a",
	"purple": "8a4fc4", "pink": "f58ab8", "brown": "8a5a3a", "white": "fbfbf6", "black": "2a2630", "grey": "9a9aa2",
}

const BUILDINGS := {
	"studio": {"title": "Art Studio", "guide": "Poppy", "town": "creative", "requires": [], "skills": ["col-primary", "col-more", "col-mix"],
		"intro": "Welcome to my studio! I'm Poppy. Colours are everywhere - will you help me find them?"},
	"museum": {"title": "Museum", "guide": "Mr Bramble", "town": "history", "requires": ["count-1-3"], "skills": ["hist-then-now", "hist-before-after"],
		"intro": "Hello, I'm Mr Bramble. This museum keeps things from long ago. Can you help me look after them?"},
	"clinic": {"title": "Health Clinic", "guide": "Dr Daisy", "town": "health", "requires": ["col-primary"], "skills": ["health-food", "health-clean", "health-body"],
		"intro": "Hi, I'm Dr Daisy! I help everybody feel well. Shall we learn how to look after our bodies?"},
}
const ORDER := ["studio", "museum", "clinic"]

static var _skills: Array = []

static func _sw(id: String) -> Dictionary:
	return {"k": "swatch", "id": id}

static func _pic(id: String) -> Dictionary:
	return {"k": "pic", "id": id}

static func _item(key: String, prompt: String, answer: Dictionary, wrong: Array, tier: int, show: Array = []) -> Dictionary:
	return {"key": key, "prompt": prompt, "answer": answer, "wrong": wrong, "tier": tier, "show": show}

static func _swatches(ids: Array) -> Array:
	return ids.map(func(i): return _sw(i))

static func _pics(ids: Array) -> Array:
	return ids.map(func(i): return _pic(i))

static func skills() -> Array:
	if not _skills.is_empty():
		return _skills
	# ---------------- colours
	var prim := ["red", "blue", "yellow"]
	var items: Array = []
	for c in prim:
		items.append(_item("tap-" + c, "Tap the %s one." % c, _sw(c), _swatches(prim.filter(func(x): return x != c) + ["green"]), 1))
	for o in [["banana", "yellow"], ["ripe tomato", "red"], ["daytime sky", "blue"]]:
		items.append(_item("obj-" + o[0], "What colour is a %s?" % o[0] if o[0] != "daytime sky" else "What colour is the daytime sky?", _sw(o[1]), _swatches(prim.filter(func(x): return x != o[1])), 2))
	_skills.append({"id": "col-primary", "building": "studio", "title": "Red, blue and yellow", "objective": "Name and find the three primary colours.",
		"prereq": [], "items": items, "badge": "Colour Spotter",
		"learn": {"say": "These are three special colours: red, blue and yellow. Tap each one to hear its name.", "show": [_sw("red"), _sw("blue"), _sw("yellow")]},
		"apply": {"mode": "paint", "pool": [["roof", "red"], ["door", "blue"], ["sun", "yellow"], ["wall", "yellow"], ["crown", "red"], ["trunk", "blue"]], "n": 2}})
	var more := ["green", "orange", "purple", "pink", "brown"]
	items = []
	for c in more:
		items.append(_item("tap-" + c, "Tap the %s one." % c, _sw(c), _swatches(["red", "blue", "yellow"] + more.filter(func(x): return x != c)), 1))
	for o in [["grass", "green"], ["carrot", "orange"], ["bunch of grapes", "purple"], ["flamingo", "pink"], ["chocolate bar", "brown"], ["snowman", "white"]]:
		var wr: Array = ["red", "blue", "yellow", "green", "orange", "purple", "pink", "brown"].filter(func(x): return x != o[1])
		items.append(_item("obj-" + o[0], "What colour is a %s?" % o[0] if o[0] != "grass" else "What colour is grass?", _sw(o[1]), _swatches(wr), 2))
	_skills.append({"id": "col-more", "building": "studio", "title": "More colours", "objective": "Name green, orange, purple, pink and brown.",
		"prereq": ["col-primary"], "items": items, "badge": "Rainbow Friend",
		"learn": {"say": "There are even more colours! Green, orange, purple, pink and brown. Tap each to hear it.", "show": _swatches(more)},
		"apply": {"mode": "paint", "pool": [["crown", "green"], ["sun", "orange"], ["door", "purple"], ["wall", "pink"], ["trunk", "brown"], ["roof", "orange"]], "n": 3}})
	items = []
	for m in [["yellow", "blue", "green"], ["red", "yellow", "orange"], ["red", "blue", "purple"]]:
		items.append(_item("mix-%s-%s" % [m[0], m[1]], "Mix %s and %s. What colour do they make?" % [m[0], m[1]], _sw(m[2]),
			_swatches(["red", "blue", "yellow", "green", "orange", "purple"].filter(func(x): return x != m[2])), 1, _swatches([m[0], m[1]])))
	items.append(_item("mix-red-white", "Mix red and white. What colour do they make?", _sw("pink"), _swatches(["red", "green", "orange", "brown"]), 2, _swatches(["red", "white"])))
	items.append(_item("mix-black-white", "Mix black and white. What colour do they make?", _sw("grey"), _swatches(["brown", "purple", "blue", "green"]), 2, _swatches(["black", "white"])))
	_skills.append({"id": "col-mix", "building": "studio", "title": "Mixing colours", "objective": "Know which colours make green, orange and purple.",
		"prereq": ["col-more"], "items": items, "badge": "Colour Mixer",
		"learn": {"say": "Magic! Yellow and blue make green. Red and yellow make orange. Red and blue make purple.", "show": _swatches(["green", "orange", "purple"])},
		"apply": {"mode": "paint", "mix": true, "pool": [["crown", "green", "yellow", "blue"], ["sun", "orange", "red", "yellow"], ["door", "purple", "red", "blue"]], "n": 2}})
	# ---------------- history
	var pairs := [["candle", "lamp"], ["cart", "car"], ["quill", "pencil"], ["letter", "phone"]]
	items = []
	for i in pairs.size():
		var old: String = pairs[i][0]
		var nw: String = pairs[i][1]
		var others_new: Array = pairs.filter(func(p): return p[1] != nw).map(func(p): return p[1])
		var others_old: Array = pairs.filter(func(p): return p[0] != old).map(func(p): return p[0])
		items.append(_item("old-" + old, "Which one did people use long, long ago?", _pic(old), _pics([nw] + others_new), 1))
		items.append(_item("new-" + nw, "Which one do we use today?", _pic(nw), _pics([old] + others_old), 2))
	_skills.append({"id": "hist-then-now", "building": "museum", "title": "Long ago and today", "objective": "Tell things from long ago from things we use today.",
		"prereq": [], "items": items, "badge": "Time Detective",
		"learn": {"say": "People used a candle long ago. Today we use a lamp. Things change over time!", "show": _pics(["candle", "lamp"]), "labels": ["long ago", "today"]},
		"apply": {"mode": "pick", "prompt": "Help the museum! Tap everything people used long, long ago.", "good": ["candle", "cart", "quill", "letter"], "bad": ["lamp", "car", "pencil", "phone"], "n_good": 3, "n_bad": 3}})
	items = [
		_item("first-plant", "A plant grows. Which comes FIRST?", _pic("seed"), _pics(["flower", "sprout"]), 1),
		_item("first-chick", "Which comes FIRST?", _pic("egg"), _pics(["chick", "seed"]), 1),
		_item("last-plant", "A plant grows. Which comes LAST?", _pic("flower"), _pics(["seed", "sprout"]), 2),
		_item("last-chick", "Which comes LAST?", _pic("chick"), _pics(["egg", "seed"]), 2),
		_item("mid-plant", "A plant grows. Which comes in the MIDDLE?", _pic("sprout"), _pics(["seed", "flower"]), 2),
	]
	_skills.append({"id": "hist-before-after", "building": "museum", "title": "Before and after", "objective": "Put things in order: first, next, last.",
		"prereq": ["hist-then-now"], "items": items, "badge": "Story Sequencer",
		"learn": {"say": "Everything has a before and an after. A seed comes first. Then a sprout. Then a flower!", "show": _pics(["seed", "sprout", "flower"]), "labels": ["first", "next", "last"]},
		"apply": {"mode": "order", "prompt": "Help the plant grow! Tap what comes first, then next, then last.", "sequence": ["seed", "sprout", "flower"]}})
	# ---------------- health
	items = []
	for f in ["apple", "carrot", "banana"]:
		items.append(_item("healthy-" + f, "Which one is a healthy snack?", _pic(f), _pics(["cake", "candy", "fries"]), 1))
	for f in ["cake", "candy", "fries"]:
		items.append(_item("treat-" + f, "Which one is a sometimes treat, not an every-day food?", _pic(f), _pics(["apple", "carrot", "banana"]), 2))
	_skills.append({"id": "health-food", "building": "clinic", "title": "Healthy food", "objective": "Choose healthy snacks and know treats are for sometimes.",
		"prereq": [], "items": items, "badge": "Healthy Eater",
		"learn": {"say": "Fruit and vegetables help us grow strong. Cake and sweets are treats for sometimes.", "show": _pics(["apple", "carrot", "cake"]), "labels": ["every day", "every day", "sometimes"]},
		"apply": {"mode": "pick", "prompt": "Fill the lunchbox! Tap the healthy foods.", "good": ["apple", "carrot", "banana", "water"], "bad": ["cake", "candy", "fries"], "n_good": 3, "n_bad": 3}})
	items = [
		_item("brush", "What do we brush our teeth with?", _pic("toothbrush"), _pics(["soap", "ball", "spoon"]), 1),
		_item("wash", "What do we wash our hands with?", _pic("soap"), _pics(["toothbrush", "ball", "spoon"]), 1),
		_item("dry", "What do we dry our hands on?", _pic("towel"), _pics(["soap", "toothbrush", "ball"]), 2),
		_item("tap", "Where do we get water to wash our hands?", _pic("tap"), _pics(["bed", "ball", "hat"]), 2),
	]
	_skills.append({"id": "health-clean", "building": "clinic", "title": "Keeping clean", "objective": "Know how to wash hands and brush teeth.",
		"prereq": ["health-food"], "items": items, "badge": "Sparkly Clean",
		"learn": {"say": "We wash our hands with soap and water, and we brush our teeth every day.", "show": _pics(["soap", "toothbrush", "towel"]), "labels": ["soap", "toothbrush", "towel"]},
		"apply": {"mode": "order", "prompt": "Wash your hands! Tap the water first, then soap, then the towel.", "sequence": ["tap", "soap", "towel"]}})
	items = [
		_item("tired", "What do we do when we feel tired?", _pic("bed"), _pics(["ball", "cake", "tap"]), 1),
		_item("thirsty", "What is best to drink when we are thirsty?", _pic("water"), _pics(["candy", "cake", "fries"]), 1),
		_item("play", "What helps our bodies grow strong?", _pic("ball"), _pics(["bed", "cake", "candy"]), 2),
		_item("sun", "What do we wear in the hot sun?", _pic("hat"), _pics(["spoon", "bed", "toothbrush"]), 2),
	]
	_skills.append({"id": "health-body", "building": "clinic", "title": "Sleep, water and play", "objective": "Know what our bodies need: rest, water and play.",
		"prereq": ["health-clean"], "items": items, "badge": "Strong and Well",
		"learn": {"say": "Our bodies need sleep, water and playtime to stay well.", "show": _pics(["bed", "water", "ball"]), "labels": ["sleep", "water", "play"]},
		"apply": {"mode": "pick", "prompt": "Tap the things that keep us healthy and strong.", "good": ["bed", "water", "ball", "apple", "toothbrush"], "bad": ["cake", "candy", "fries"], "n_good": 3, "n_bad": 3}})
	return _skills

static func skill(id: String) -> Dictionary:
	for s in skills():
		if s["id"] == id:
			return s
	return {}

static func is_lesson_skill(id: String) -> bool:
	return not skill(id).is_empty()

## Title for ANY skill id (counting or lesson).
static func title_of(id: String) -> String:
	var s := skill(id)
	if s.is_empty():
		s = Curriculum.skill(id)
	return s.get("title", id)

static func building_skills(building: String) -> Array:
	return skills().filter(func(s): return s["building"] == building)

## First unmastered skill in the building whose prerequisites are mastered; {} when finished.
static func current_skill(attempts: Array, building: String) -> Dictionary:
	for s in building_skills(building):
		if Mastery.is_mastered(attempts, s["id"]):
			continue
		if s["prereq"].all(func(p): return Mastery.is_mastered(attempts, p)):
			return s
	return {}

## Building unlock status (requirements are mastered skills of any subject).
static func building_status(attempts: Array, building: String) -> Dictionary:
	var b: Dictionary = BUILDINGS[building]
	var missing: Array = b["requires"].filter(func(r): return not Mastery.is_mastered(attempts, r))
	var sk := building_skills(building)
	var done := sk.filter(func(s): return Mastery.is_mastered(attempts, s["id"])).size()
	var hint := ""
	if not missing.is_empty():
		hint = "Master \"%s\" to open this." % "\" and \"".join(missing.map(func(m): return title_of(m)))
	return {"id": building, "title": b["title"], "unlocked": missing.is_empty(), "hint": hint, "mastered": done, "total": sk.size(), "complete": done == sk.size()}

# ------------------------------------------------------------------ questions
static func _rand_index(rng: Callable, n: int) -> int:
	return mini(n - 1, int(floor(rng.call() * n)))

static func _shuffle(arr: Array, rng: Callable) -> Array:
	var a := arr.duplicate()
	var i := a.size() - 1
	while i > 0:
		var j := _rand_index(rng, i + 1)
		var t = a[i]
		a[i] = a[j]
		a[j] = t
		i -= 1
	return a

## One adaptive question. Support (2 wrong in a row): easiest items and only 2 choices.
## Stretch (3 unaided in a row): harder items. Never the same item twice in a row (key is stored in attempt.layout).
static func make_question(sk: Dictionary, attempts: Array, rng: Callable = Callable()) -> Dictionary:
	if rng.is_null():
		rng = Callable(Mastery, "_default_rng")
	var sid: String = sk["id"]
	var practice := attempts.filter(func(a): return a["skillId"] == sid and (a["context"] == "practise" or a["context"] == "review"))
	var support := Mastery.trailing_wrongs(practice) >= 2
	var last3 := practice.slice(maxi(0, practice.size() - 3))
	var stretch := (not support) and last3.size() == 3 and last3.all(func(a): return Mastery.independent(a))
	var last_key := ""
	if practice.size() > 0:
		last_key = str(practice[practice.size() - 1].get("layout", ""))
	var tiers: Array = [1] if support else ([2] if stretch else [1, 2])
	var pool: Array = sk["items"].filter(func(it): return tiers.has(it["tier"]) and it["key"] != last_key)
	if pool.is_empty():
		pool = sk["items"].filter(func(it): return it["key"] != last_key)
	var it: Dictionary = pool[_rand_index(rng, pool.size())]
	var n_wrong := 1 if support else 2
	var wrong: Array = it["wrong"].duplicate()
	var chosen: Array = [wrong.pop_front()]   # the most tempting wrong answer is always present
	wrong = _shuffle(wrong, rng)
	while chosen.size() < n_wrong and not wrong.is_empty():
		chosen.append(wrong.pop_front())
	var opts: Array = _shuffle([it["answer"]] + chosen, rng)
	var idx := 0
	for i in opts.size():
		if opts[i]["k"] == it["answer"]["k"] and opts[i]["id"] == it["answer"]["id"]:
			idx = i
	return {"skillId": sid, "key": it["key"], "prompt": it["prompt"], "show": it["show"], "options": opts, "answer": idx,
		"support": support, "stretch": stretch}

static func option_name(o: Dictionary) -> String:
	return str(o["id"]).replace("-", " ")

# ------------------------------------------------------------------ apply missions
static func make_apply(sk: Dictionary, rng: Callable = Callable()) -> Dictionary:
	if rng.is_null():
		rng = Callable(Mastery, "_default_rng")
	var spec: Dictionary = sk["apply"]
	match spec["mode"]:
		"pick":
			var good: Array = _shuffle(spec["good"], rng).slice(0, spec["n_good"])
			var bad: Array = _shuffle(spec["bad"], rng).slice(0, spec["n_bad"])
			return {"mode": "pick", "prompt": spec["prompt"], "good": good, "cards": _shuffle(good + bad, rng)}
		"order":
			var seq: Array = spec["sequence"]
			var cards := _shuffle(seq, rng)
			if cards == seq:
				cards = seq.duplicate()
				cards.reverse()
			return {"mode": "order", "prompt": spec["prompt"], "sequence": seq, "cards": cards}
		_:
			var picks: Array = []
			var pool: Array = spec["pool"].duplicate()
			var regions := {}
			pool = _shuffle(pool, rng)
			for p in pool:
				if picks.size() >= int(spec["n"]):
					break
				if regions.has(p[0]):
					continue
				regions[p[0]] = true
				picks.append(p)
			var asks: Array = []
			var parts: Array = []
			for p in picks:
				asks.append({"region": p[0], "color": p[1]})
				if spec.get("mix", false):
					parts.append("the %s with the colour that %s and %s make" % [region_name(p[0]), p[2], p[3]])
				else:
					parts.append("the %s %s" % [region_name(p[0]), p[1]])
			return {"mode": "paint", "asks": asks, "prompt": "Paint " + " and paint ".join(parts) + ".", "mix": spec.get("mix", false)}

static func region_name(r: String) -> String:
	return {"crown": "leaves", "trunk": "tree trunk"}.get(r, r)

# ------------------------------------------------------------------ rewards
## One badge per lesson skill, earned only by demonstrated mastery.
static func award_defs() -> Array:
	var out: Array = []
	for s in skills():
		out.append({"id": "badge-" + s["id"], "kind": "badge", "room": "wonder", "title": s["badge"], "skillId": s["id"], "rule": "mastered",
			"meaning": "Earned by showing \"%s\" without help: %s" % [s["title"], s["objective"]]})
	return out
