extends TestBase
## The GDScript engine must agree with the JS reference engine on 140 simulated children.

func run() -> void:
	name_ = "parity"
	var f = JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures.json"))
	ok(f != null, "fixtures parse")
	var rng := Callable(TestBase, "half")
	for sc in f["scenarios"]:
		var all: Array = sc["attempts"]
		for c in sc["checks"]:
			var atts: Array = all.slice(0, int(c["upTo"]))
			var tag := "seed %d upTo %d" % [sc["seed"], c["upTo"]]
			var now := int(c["now"])
			var cur := Mastery.current_skill(atts)
			eq(cur.get("id", null), c["current"], tag + " current_skill")
			for s in Curriculum.SKILLS:
				var id: String = s["id"]
				var e: Dictionary = c["skills"][id]
				var st := Mastery.skill_status(atts, id)
				for k in ["attempts", "correct", "hintsUsed", "recentIndependent", "practiceReady", "applyDone", "mastered", "state", "offByOne", "other", "needsReinforcement"]:
					eq(st[k], e["status"][k], "%s %s status.%s" % [tag, id, k])
				eq(Mastery.ability_estimate(atts, id), e["ability"], "%s %s ability" % [tag, id])
				var rv := Review.state(atts, id, now)
				if e["review"] == null:
					ok(rv.is_empty(), "%s %s review null" % [tag, id])
				else:
					ok(not rv.is_empty(), "%s %s review present" % [tag, id])
					if not rv.is_empty():
						for k in ["masteredAt", "level", "slipped", "dueAt", "due", "fluent"]:
							eq(rv[k], e["review"][k], "%s %s review.%s" % [tag, id, k])
				var o := Mastery.master_outcome(atts, id)
				eq(o["result"], e["outcome"]["result"], tag + " outcome.result")
				eq(o["next"], e["outcome"]["next"], tag + " outcome.next")
				eq(o["via"], e["outcome"]["via"], tag + " outcome.via")
				var act := Mastery.choose_activity(s, atts, rng)
				for k in ["count", "support", "stretch", "layout"]:
					eq(act[k], e["activity"][k], "%s %s activity.%s" % [tag, id, k])
				eq(str(act["options"]), str(e["activity"]["options"]).replace(".0", ""), "%s %s activity.options" % [tag, id])
			var due_ids: Array = Review.due_list(atts, now).map(func(r): return r["skillId"])
			eq(str(due_ids), str(c["due"]), tag + " reviews due")
			var held := {}
			var na := Awards.new_awards(atts, held)
			var ids: Array = na.map(func(a): return a["awardId"])
			ids.sort()
			eq(str(ids), str(c["awards"]), tag + " new awards")
			for a in na:
				for k in c["awardEvidence"][a["awardId"]]:
					eq(a["evidence"].get(k), c["awardEvidence"][a["awardId"]][k], "%s evidence %s.%s" % [tag, a["awardId"], k])
			var w := WorldRules.status(atts)
			for t in c["world"]:
				var wt := WorldRules.town(w, t["id"])
				eq(wt["unlocked"], t["unlocked"], "%s town %s" % [tag, t["id"]])
				for i in t["buildings"].size():
					eq(wt["buildings"][i]["unlocked"], t["buildings"][i]["unlocked"], "%s bld %s unlocked" % [tag, t["buildings"][i]["id"]])
					eq(wt["buildings"][i]["playable"], t["buildings"][i]["playable"], "%s bld %s playable" % [tag, t["buildings"][i]["id"]])
	for o in f["orders"]:
		var got := Mastery.make_order(Curriculum.skill(o["skill"]), rng)
		eq(str(got.map(func(x): return [x["fruit"], x["n"]])), str(o["order"].map(func(x): return [x["fruit"], x["n"]])).replace(".0", ""), "order " + o["skill"])
