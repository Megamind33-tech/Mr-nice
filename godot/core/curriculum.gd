class_name Curriculum
extends RefCounted
## What is taught, in what order. Mirrors web/js/curriculum.js (verified by fixtures).

const SKILLS := [
	{"id": "count-1-3", "title": "Counting to 3", "max": 3, "prereq": [], "objective": "Count a group of up to 3 objects and say how many there are."},
	{"id": "count-1-5", "title": "Counting to 5", "max": 5, "prereq": ["count-1-3"], "objective": "Count a group of up to 5 objects and say how many there are."},
	{"id": "count-1-10", "title": "Counting to 10", "max": 10, "prereq": ["count-1-5"], "objective": "Count a group of up to 10 objects and say how many there are."},
]
const WINDOW := 5
const NEED_CORRECT := 4
const NEED_APPLY := 1
const FRUITS := ["apple", "pear", "orange", "strawberry"]

static func skill(id: String) -> Dictionary:
	for s in SKILLS:
		if s["id"] == id:
			return s
	return {}

static func index_of(id: String) -> int:
	for i in SKILLS.size():
		if SKILLS[i]["id"] == id:
			return i
	return -1

static func plural(fruit: String, n: int = 2) -> String:
	if n == 1:
		return fruit
	return "strawberries" if fruit == "strawberry" else fruit + "s"
