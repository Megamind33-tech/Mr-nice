class_name TestBase
extends RefCounted
var checks := 0
var fails := 0
var name_ := ""

func ok(cond: bool, msg: String) -> void:
	checks += 1
	if not cond:
		fails += 1
		print("  FAIL [%s] %s" % [name_, msg])

func eq(a, b, msg: String) -> void:
	checks += 1
	if typeof(a) in [TYPE_INT, TYPE_FLOAT] and typeof(b) in [TYPE_INT, TYPE_FLOAT]:
		if absf(float(a) - float(b)) > 1e-9:
			fails += 1
			print("  FAIL [%s] %s: got %s expected %s" % [name_, msg, a, b])
		return
	if str(a) != str(b):
		fails += 1
		print("  FAIL [%s] %s: got %s expected %s" % [name_, msg, a, b])

static func half() -> float:
	return 0.5
