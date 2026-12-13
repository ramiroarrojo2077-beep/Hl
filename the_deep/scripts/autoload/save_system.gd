extends Node
## Guardado y carga: 3 ranuras manuales (user://saves/slot_N.json) + autoguardado
## (user://saves/auto.json).
##
## Escritura protegida contra cierres inesperados:
##   1. se escribe slot.json.tmp y se vuelve a leer para comprobar que es válido;
##   2. la partida anterior pasa a slot.json.bak;
##   3. el .tmp pasa a slot.json.
## Al cargar se prueba, en orden, slot.json → slot.json.tmp → slot.json.bak, así que
## un corte en cualquier punto deja siempre una copia válida.

signal autosaved

const DIR := "user://saves"
const SLOTS := 3          # ranuras manuales 0..2
const AUTO := 3           # índice de la ranura de autoguardado
const STATE_VERSION := 2

var current_slot := 0
var last_error := ""
var _last_auto_ms := -100000


func _ready() -> void:
	DirAccess.make_dir_recursive_absolute(DIR)


func slot_path(i: int) -> String:
	if i == AUTO:
		return "%s/auto.json" % DIR
	return "%s/slot_%d.json" % [DIR, i]


func _candidates(i: int) -> Array:
	var p := slot_path(i)
	return [p, p + ".tmp", p + ".bak"]


## Devuelve los datos válidos de una ranura (o {} si no hay ninguno legible).
func _read(i: int) -> Dictionary:
	for p in _candidates(i):
		if not FileAccess.file_exists(p):
			continue
		var d = JSON.parse_string(FileAccess.get_file_as_string(p))
		if typeof(d) == TYPE_DICTIONARY and d.has("state") and typeof(d["state"]) == TYPE_DICTIONARY:
			return d
	return {}


func has_slot(i: int) -> bool:
	for p in _candidates(i):
		if FileAccess.file_exists(p):
			return true
	return false


func all_slots() -> Array:
	var out := []
	for i in SLOTS:
		out.append(i)
	out.append(AUTO)
	return out


func any_save() -> bool:
	for i in all_slots():
		if has_slot(i):
			return true
	return false


func _saved_time(i: int) -> int:
	for p in _candidates(i):
		if FileAccess.file_exists(p):
			return FileAccess.get_modified_time(p)
	return 0


func latest_slot() -> int:
	var best := -1
	var best_t := -1
	for i in all_slots():
		if has_slot(i):
			var t := _saved_time(i)
			if t >= best_t:
				best_t = t
				best = i
	return best


## Resumen para mostrar en el menú de ranuras.
func slot_info(i: int) -> Dictionary:
	if not has_slot(i):
		return {}
	var d := _read(i)
	if d.is_empty():
		return {"corrupt": true}
	return d.get("meta", {})


func save(i: int) -> bool:
	if i != AUTO:
		current_slot = i
	var st: Dictionary = Game.state
	st["version"] = STATE_VERSION
	var map_name: String = Data.get_map(st["map"])["meta"].get("name", st["map"])
	var data := {
		"meta": {
			"name": st["player_name"],
			"location": map_name,
			"playtime": st["playtime"],
			"species": Game.species_count(),
			"chapter": _chapter_name(),
			"saved_at": Time.get_datetime_string_from_system(),
			"slot": current_slot,
		},
		"state": st,
	}
	return _write(i, JSON.stringify(data))


func _write(i: int, text: String) -> bool:
	var path := slot_path(i)
	var file := path.get_file()
	var f := FileAccess.open(path + ".tmp", FileAccess.WRITE)
	if f == null:
		last_error = "No se pudo abrir el archivo (%d)." % FileAccess.get_open_error()
		return false
	f.store_string(text)
	f.flush()
	f.close()
	# comprobar que lo escrito se puede leer antes de tocar la copia buena
	var back = JSON.parse_string(FileAccess.get_file_as_string(path + ".tmp"))
	if typeof(back) != TYPE_DICTIONARY or not back.has("state"):
		last_error = "La escritura quedó incompleta (¿sin espacio?)."
		DirAccess.remove_absolute(path + ".tmp")
		return false
	var dir := DirAccess.open(DIR)
	if dir == null:
		last_error = "No se pudo abrir la carpeta de guardado."
		return false
	if dir.file_exists(file):
		if dir.file_exists(file + ".bak"):
			dir.remove(file + ".bak")
		dir.rename(file, file + ".bak")
	var err := dir.rename(file + ".tmp", file)
	if err != OK:
		last_error = "No se pudo completar el guardado (%d)." % err
		return false
	last_error = ""
	return true


func load_slot(i: int) -> bool:
	var d := _read(i)
	if d.is_empty():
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
	Game.migrate_state()
	if i == AUTO:
		current_slot = int(d.get("meta", {}).get("slot", 0))
	else:
		current_slot = i
	return true


## Autoguardado. Lo llama el mundo en momentos seguros (sin escena en curso, en un
## punto caminable y sin riesgo inmediato). 'force' ignora el intervalo mínimo.
func autosave(force := false) -> bool:
	if not Settings.autosave:
		return false
	var now := Time.get_ticks_msec()
	if not force and now - _last_auto_ms < 20000:
		return false
	_last_auto_ms = now
	var ok := save(AUTO)
	if ok:
		autosaved.emit()
	return ok


func _chapter_name() -> String:
	var chapters := [
		["ending:A | ending:B | ending:C", "Epílogo"], ["quest:c6_memoria:done", "Final"], ["quest:c5_borde:done", "Capítulo 6"],
		["quest:c4_ciudad:done", "Capítulo 5"], ["quest:c3_estacion:done", "Capítulo 4"],
		["quest:c2_bosque:done", "Capítulo 3"], ["quest:c1_balizas:done", "Capítulo 2"], ["quest:p_senal:done", "Capítulo 1"],
	]
	for c in chapters:
		if Game.eval_cond(c[0]):
			return c[1]
	return "Prólogo"
