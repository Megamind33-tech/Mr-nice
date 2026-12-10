class_name Shop
extends Node
## The one paid item: "full_game", a one-time Google Play purchase that opens every building.
## Free without it: the town, home, the market, the Number Bank and the Story Library.
## Purchases go through the LGBilling Android plugin (android/build/src/app/littlegenius/billing).
## Where that plugin is missing (desktop, tests, web) nothing can be bought; set the environment
## variable LG_UNLOCK_ALL=1 to try the full game there.
## Ownership is cached on the device so the full game keeps working offline, and is re-checked
## with Google Play at every start when online (a refunded purchase locks again).

signal changed

const PRODUCT := "full_game"
const FREE := ["bank", "library"]
const SAVE := "user://purchases.json"

static var i: Shop

var owned := false
var price := ""          # localized price from Google Play, e.g. "€4.99"
var status := ""         # last message for the parent screen
var _billing: Object = null
var _busy := false

func _ready() -> void:
	i = self
	owned = OS.get_environment("LG_UNLOCK_ALL") == "1" or _load_owned()
	if Engine.has_singleton("LGBilling"):
		_billing = Engine.get_singleton("LGBilling")
		_billing.connect("connected", _on_connected)
		_billing.connect("product", _on_product)
		_billing.connect("purchased", _on_purchased)
		_billing.connect("owned", _on_owned)
		_billing.connect("failed", _on_failed)
		_billing.startConnection()

static func is_free(building: String) -> bool:
	return building in FREE

static func can_enter(building: String) -> bool:
	return is_free(building) or (i != null and i.owned)

func available() -> bool:
	return _billing != null

func buy() -> void:
	if _billing == null:
		status = "Purchases work in the Google Play version of Little Genius."
		changed.emit()
		return
	if _busy:
		return
	_busy = true
	status = "Opening Google Play…"
	changed.emit()
	_billing.purchase(PRODUCT)

func restore() -> void:
	if _billing == null:
		status = "Purchases work in the Google Play version of Little Genius."
	else:
		status = "Checking your purchases…"
		_billing.queryOwned(PRODUCT)
	changed.emit()

# ---- plugin callbacks ----------------------------------------------------------------------
func _on_connected() -> void:
	_billing.queryProduct(PRODUCT)
	_billing.queryOwned(PRODUCT)

func _on_product(id: String, formatted_price: String) -> void:
	if id == PRODUCT:
		price = formatted_price
		changed.emit()

func _on_purchased(id: String) -> void:
	_busy = false
	if id == PRODUCT:
		_set_owned(true)
		status = "Thank you! Every building is now open."
		changed.emit()

## Answer to queryOwned: Google Play says whether the item is owned right now.
func _on_owned(id: String, is_owned: bool) -> void:
	if id != PRODUCT:
		return
	if is_owned != owned and OS.get_environment("LG_UNLOCK_ALL") != "1":
		_set_owned(is_owned)
	if status == "Checking your purchases…":
		status = "Purchase found - every building is open." if is_owned else "No purchase found on this Google account."
	changed.emit()

func _on_failed(message: String) -> void:
	_busy = false
	status = message
	changed.emit()

func _set_owned(v: bool) -> void:
	owned = v
	var f := FileAccess.open(SAVE, FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify({PRODUCT: v}))

func _load_owned() -> bool:
	if not FileAccess.file_exists(SAVE):
		return false
	var d = JSON.parse_string(FileAccess.get_file_as_string(SAVE))
	return d is Dictionary and bool(d.get(PRODUCT, false))
