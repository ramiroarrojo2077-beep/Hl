extends Node
## Carga todas las definiciones de contenido desde res://data (JSON).
## Agregar regiones, criaturas, objetos o misiones = editar los JSON.

var items: Dictionary = {}
var recipes: Dictionary = {}
var recipe_order: Array = []
var creatures: Dictionary = {}
var creature_order: Array = []
var characters: Dictionary = {}
var quests: Dictionary = {}
var quest_order: Array = []
var dialogues: Dictionary = {}
var tile_layout: Dictionary = {}
var portrait_layout: Dictionary = {}
var expressions: Dictionary = {}
var world: Dictionary = {}
var shops: Dictionary = {}
var props: Dictionary = {}
var lore: Dictionary = {}
var _maps: Dictionary = {}


func _ready() -> void:
	items = load_json("res://data/items.json")
	var rec: Dictionary = load_json("res://data/recipes.json")
	recipes = rec
	recipe_order = rec.keys()
	var cr: Dictionary = load_json("res://data/creatures.json")
	creatures = cr
	creature_order = cr.keys()
	creature_order.sort_custom(func(a, b): return int(cr[a]["num"]) < int(cr[b]["num"]))
	characters = load_json("res://data/characters.json")
	quests = load_json("res://data/quests.json")
	quest_order = quests.keys()
	tile_layout = load_json("res://data/tile_layout.json")
	portrait_layout = load_json("res://data/portrait_layout.json")
	expressions = load_json("res://data/expressions.json")
	world = load_json("res://data/world.json")
	shops = load_json("res://data/shops.json")
	props = load_json("res://data/props.json")
	lore = load_json("res://data/lore.json")
	var manifest: Dictionary = load_json("res://data/manifest.json")
	for f in manifest.get("dialogues", []):
		var d: Dictionary = load_json("res://data/dialogues/%s.json" % f)
		for k in d.keys():
			if dialogues.has(k):
				push_warning("Diálogo duplicado: %s" % k)
			dialogues[k] = d[k]


func load_json(path: String) -> Variant:
	if not FileAccess.file_exists(path):
		push_error("Falta archivo de datos: %s" % path)
		return {}
	var txt := FileAccess.get_file_as_string(path)
	var parsed = JSON.parse_string(txt)
	if parsed == null:
		push_error("JSON inválido: %s" % path)
		return {}
	return parsed


## Devuelve {meta: Dictionary, rows: PackedStringArray}
func get_map(id: String) -> Dictionary:
	if _maps.has(id):
		return _maps[id]
	var meta: Dictionary = load_json("res://data/maps/%s.json" % id)
	var txt := FileAccess.get_file_as_string("res://data/maps/%s.txt" % id)
	var rows := PackedStringArray()
	for line in txt.split("\n"):
		var l := line.rstrip("\r")
		if l.strip_edges() == "":
			continue
		rows.append(l)
	var w := 0
	for r in rows:
		w = maxi(w, r.length())
	for i in rows.size():
		if rows[i].length() < w:
			rows[i] = rows[i] + "#".repeat(w - rows[i].length())
	var m := {"meta": meta, "rows": rows, "w": w, "h": rows.size()}
	_maps[id] = m
	return m


## Filas del mapa con los cambios del final elegido (corrientes de la red, rutas naturales).
func rows_for(id: String) -> PackedStringArray:
	var m := get_map(id)
	var rows: PackedStringArray = m["rows"].duplicate()
	var e: String = Game.state.get("ending", "")
	if e == "":
		return rows
	for p in m["meta"].get("ending_rows", {}).get(e, []):
		var y := int(p[1])
		var x := int(p[0])
		if y < rows.size() and x < rows[y].length():
			var r := rows[y]
			rows[y] = r.substr(0, x) + str(p[2]) + r.substr(x + 1)
	return rows


func item_name(id: String) -> String:
	return items.get(id, {}).get("name", id)


func char_name(id: String) -> String:
	if id == "player":
		return Game.state.get("player_name", "Tú")
	return characters.get(id, {}).get("name", id)


## Normaliza una expresión de la biblia narrativa (p. ej. "sonriente") a una fila del retrato.
## Clave del retrato (puede cambiar con el progreso, p. ej. retrato alternativo).
func portrait_key(char_id: String) -> String:
	var c: Dictionary = characters.get(char_id, {})
	for opt in c.get("portrait_if", []):
		if Game.eval_cond(str(opt.get("if", ""))) and portrait_layout.has(str(opt.get("portrait", ""))):
			return str(opt["portrait"])
	return str(c.get("portrait", char_id))


## Caídas a la fila neutral registradas en esta sesión: "retrato:expresión" -> usos.
var expression_fallbacks: Dictionary = {}


static func normalize_expression(expr: String) -> String:
	var e := expr.strip_edges().to_lower().replace(" ", "_").replace("-", "_")
	for pair in [["á", "a"], ["é", "e"], ["í", "i"], ["ó", "o"], ["ú", "u"], ["ü", "u"]]:
		e = e.replace(pair[0], pair[1])
	return e


## Fila del retrato para una expresión, según el personaje:
## 1) fila directa; 2) equivalencia del personaje; 3) equivalencia global (o su
## equivalencia de personaje); 4) fila neutral del personaje. Nunca devuelve una fila
## inexistente, así que el retrato nunca queda vacío. Las caídas se registran.
func resolve_expression(char_id: String, expr: String) -> int:
	var key := portrait_key(char_id)
	var rows: Array = portrait_layout.get(key, ["normal"])
	var e := normalize_expression(expr)
	if e == "":
		return _neutral_row(key, rows)
	if rows.has(e):
		return rows.find(e)
	var per: Dictionary = expressions.get("characters", {}).get(key, {})
	var a1: String = per.get(e, "")
	if a1 != "" and rows.has(a1):
		return rows.find(a1)
	var g: String = expressions.get("global", {}).get(e, "")
	if g != "":
		if rows.has(g):
			return rows.find(g)
		var a2: String = per.get(g, "")
		if a2 != "" and rows.has(a2):
			return rows.find(a2)
	var k := "%s:%s" % [key, e]
	if not expression_fallbacks.has(k):
		push_warning("Expresión sin equivalencia: %s → neutral" % k)
	expression_fallbacks[k] = int(expression_fallbacks.get(k, 0)) + 1
	return _neutral_row(key, rows)


func _neutral_row(key: String, rows: Array) -> int:
	var n: String = expressions.get("characters", {}).get(key, {}).get("_neutral", "normal")
	return maxi(0, rows.find(n))
