extends Node
## Guardado y carga en 3 ranuras (user://saves/slot_N.json).

const DIR := "user://saves"
const SLOTS := 3

var current_slot := 0


func _ready() -> void:
	DirAccess.make_dir_recursive_absolute(DIR)


func slot_path(i: int) -> String:
	return "%s/slot_%d.json" % [DIR, i]


func has_slot(i: int) -> bool:
	return FileAccess.file_exists(slot_path(i))


func any_save() -> bool:
	for i in SLOTS:
		if has_slot(i):
			return true
	return false


func latest_slot() -> int:
	var best := -1
	var best_t := 0
	for i in SLOTS:
		if has_slot(i):
			var t := FileAccess.get_modified_time(slot_path(i))
			if t >= best_t:
				best_t = t
				best = i
	return best


## Resumen para mostrar en el menú de ranuras.
func slot_info(i: int) -> Dictionary:
	if not has_slot(i):
		return {}
	var d = JSON.parse_string(FileAccess.get_file_as_string(slot_path(i)))
	if typeof(d) != TYPE_DICTIONARY:
		return {"corrupt": true}
	var meta: Dictionary = d.get("meta", {})
	return meta


func save(i: int) -> bool:
	current_slot = i
	var st: Dictionary = Game.state
	var map_name: String = Data.get_map(st["map"])["meta"].get("name", st["map"])
	var data := {
		"meta": {
			"name": st["player_name"],
			"location": map_name,
			"playtime": st["playtime"],
			"species": Game.species_count(),
			"chapter": _chapter_name(),
			"saved_at": Time.get_datetime_string_from_system(),
		},
		"state": st,
	}
	var f := FileAccess.open(slot_path(i) + ".tmp", FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(JSON.stringify(data))
	f.close()
	# Reemplazo atómico para no corromper la partida si se interrumpe la escritura.
	var dir := DirAccess.open(DIR)
	if has_slot(i):
		dir.remove("slot_%d.json" % i)
	dir.rename("slot_%d.json.tmp" % i, "slot_%d.json" % i)
	return true


func load_slot(i: int) -> bool:
	if not has_slot(i):
		return false
	var d = JSON.parse_string(FileAccess.get_file_as_string(slot_path(i)))
	if typeof(d) != TYPE_DICTIONARY or not d.has("state"):
		return false
	Game.new_game("")
	var base: Dictionary = Game.state
	var loaded: Dictionary = d["state"]
	# Fusiona sobre los valores por defecto para tolerar partidas de versiones anteriores.
	for k in loaded.keys():
		base[k] = loaded[k]
	for k in ["x", "y"]:
		base[k] = int(base[k])
	Game.state = base
	current_slot = i
	return true


func _chapter_name() -> String:
	var chapters := [
		["flag:final_visto", "Epílogo"], ["quest:c6_memoria:done", "Final"], ["quest:c5_borde:done", "Capítulo 6"],
		["quest:c4_ciudad:done", "Capítulo 5"], ["quest:c3_estacion:done", "Capítulo 4"],
		["quest:c2_bosque:done", "Capítulo 3"], ["quest:c1_balizas:done", "Capítulo 2"], ["quest:p_senal:done", "Capítulo 1"],
	]
	for c in chapters:
		if Game.eval_cond(c[0]):
			return c[1]
	return "Prólogo"
