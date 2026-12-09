class_name SyncClient
extends Node
## HTTP client for server/server.js (same contract as web/js/store.js httpClient).

var base := ""
var token := ""

func request(method: int, path: String, body = null) -> Dictionary:
	var http := HTTPRequest.new()
	http.timeout = 15.0
	add_child(http)
	var headers := PackedStringArray(["Content-Type: application/json"])
	if token != "":
		headers.append("Authorization: Bearer " + token)
	var err := http.request(base + path, headers, method, JSON.stringify(body) if body != null else "")
	if err != OK:
		http.queue_free()
		return {"ok": false, "status": 0, "data": {}, "error": "Could not start request"}
	var res: Array = await http.request_completed
	http.queue_free()
	var code: int = res[1]
	var text: String = (res[3] as PackedByteArray).get_string_from_utf8()
	var data = JSON.parse_string(text) if text != "" else {}
	if not (data is Dictionary):
		data = {}
	var ok: bool = res[0] == HTTPRequest.RESULT_SUCCESS and code >= 200 and code < 300
	return {"ok": ok, "status": code, "data": data, "error": data.get("error", "No connection" if res[0] != HTTPRequest.RESULT_SUCCESS else "HTTP %d" % code)}

func register(email: String, password: String) -> Dictionary:
	return await request(HTTPClient.METHOD_POST, "/api/register", {"email": email, "password": password, "consent": true})

func login(email: String, password: String) -> Dictionary:
	return await request(HTTPClient.METHOD_POST, "/api/login", {"email": email, "password": password})

func list_children() -> Dictionary:
	return await request(HTTPClient.METHOD_GET, "/api/children")

func put_child(c: Dictionary) -> Dictionary:
	return await request(HTTPClient.METHOD_PUT, "/api/children/" + c["id"], {"name": c["name"], "ageBand": c["ageBand"], "settings": c["settings"], "updatedTs": c["updatedTs"]})

func delete_child(id: String) -> Dictionary:
	return await request(HTTPClient.METHOD_DELETE, "/api/children/" + id)

func push_events(id: String, events: Array) -> Dictionary:
	return await request(HTTPClient.METHOD_POST, "/api/children/%s/events" % id, {"events": events})

func pull_events(id: String, after: int) -> Dictionary:
	return await request(HTTPClient.METHOD_GET, "/api/children/%s/events?after=%d" % [id, after])
