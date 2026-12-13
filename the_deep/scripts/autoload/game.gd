extends Node
## Estado global de la partida: inventario, equipo, banderas, especies, misiones y estadísticas.

signal inventory_changed
signal flags_changed
signal quest_changed(id: String)
signal quest_completed(id: String)
signal species_registered(id: String, first_time: bool)
signal stats_changed
signal objective_changed(text: String)
signal toast(text: String, icon: String)

const DIRS := {"down": Vector2i(0, 1), "up": Vector2i(0, -1), "left": Vector2i(-1, 0), "right": Vector2i(1, 0)}

var state: Dictionary = {}
var playing := false
## Pausa la actualización de supervivencia (menús, diálogos, escenas)
var frozen := false


func _ready() -> void:
	new_game("")


func new_game(player_name: String) -> void:
	state = {
		"version": 5,
		"player_name": player_name if player_name != "" else "Nami",
		"map": "pelagia", "x": 14, "y": 12, "dir": "up",
		"flags": {}, "vars": {},
		"inventory": {},
		"equipment": {"tank": "", "suit": "", "fins": ""},
		"o2": 100.0, "energy": 100.0, "health": 100.0,
		"species": {},
		"quests": {},
		"recipes": [],
		"opened": {},
		"explored": {},
		"visited_maps": [],
		"pois": {},
		"stats": {"steps": 0, "deepest": 0, "crafted": 0, "chests": 0, "photos": 0, "blackouts": 0, "materials": 0, "distance_m": 0, "sentinels": 0, "harpoons": 0},
		"playtime": 0.0,
		"last_shelter": {"map": "pelagia", "x": 2, "y": 16},
		"objective": "",
		"ending": "",
		"resource_timers": {},
		"follower": "",
	}
	for r in Data.recipes.keys():
		if str(Data.recipes[r].get("unlock", "")) == "default":
			state["recipes"].append(r)


func _process(delta: float) -> void:
	if playing:
		state["playtime"] = float(state.get("playtime", 0.0)) + delta


# ------------------------------------------------------------ banderas y variables
func flag(name: String) -> bool:
	return bool(state["flags"].get(name, false))


func set_flag(name: String, value: bool = true) -> void:
	state["flags"][name] = value
	flags_changed.emit()
	check_quests()


func get_var(name: String, default = 0):
	return state["vars"].get(name, default)


func set_var(name: String, value) -> void:
	state["vars"][name] = value
	flags_changed.emit()
	check_quests()


# ------------------------------------------------------------ inventario
func count(item: String) -> int:
	return int(state["inventory"].get(item, 0))


func has_item(item: String, n: int = 1) -> bool:
	if count(item) >= n:
		return true
	for slot in state["equipment"].keys():
		if state["equipment"][slot] == item:
			return true
	return false


## Adapta partidas guardadas con versiones anteriores del juego.
func migrate_state() -> void:
	var v := int(state.get("version", 1))
	if v < 2:
		# v1 no entregaba las aletas básicas: se dan a quien ya tiene su equipo inicial
		if equipped("fins") == "" and count("aletas_basicas") == 0 and equipped("suit") != "":
			give("aletas_basicas", 1, true)
	if v < 3:
		# v2 terminaba el juego sin las misiones de posfinal propias de cada final
		var q: String = {"A": "e_visitantes", "B": "", "C": "e_fenomenos"}.get(str(state.get("ending", "")), "")
		if q != "" and not state["quests"].has(q):
			state["quests"][q] = {"state": "active", "step": 0, "started": state.get("playtime", 0.0)}
	if v < 4:
		# v3 sumaba una foto por cada disparo, aunque fuera al mismo ejemplar: se recorta al tope
		for sp in state["species"].keys():
			var e: Dictionary = state["species"][sp]
			e["scans"] = mini(int(e.get("scans", 0)), SCANS_FOR_BEHAVIOR)
	if v < 5:
		# v4 no tenía arpón ni centinelas: quien ya leyó el registro de la estación recibe el arpón;
		# los centinelas que quedaron atrás en la historia se dan por desactivados.
		if flag("c3_registro") and count("arpon") == 0:
			give("arpon", 1, true)
		if "cuevas" in state.get("visited_maps", []):
			state["flags"]["centinela_1"] = true
			if not state["recipes"].has("arpon_electrico"):
				state["recipes"].append("arpon_electrico")
		if flag("nodo_3"):
			state["flags"]["centinela_2"] = true
		if flag("final_llegada") or str(state.get("ending", "")) != "":
			state["flags"]["centinela_3"] = true
		if not state["stats"].has("sentinels"):
			state["stats"]["sentinels"] = 0
		if not state["stats"].has("harpoons"):
			state["stats"]["harpoons"] = 0
	state["version"] = 5


func give(item: String, n: int = 1, silent: bool = false) -> void:
	if not Data.items.has(item):
		push_warning("Objeto desconocido: %s" % item)
		return
	var cap: int = int(Data.items[item].get("stack", 99))
	var shown := n
	var slot: String = Data.items[item].get("slot", "")
	if slot != "" and state["equipment"].get(slot, "") == "":
		# la primera pieza de cada tipo se equipa sola
		state["equipment"][slot] = item
		n -= 1
	if n > 0:
		state["inventory"][item] = mini(count(item) + n, cap)
	if Data.items[item].get("cat", "") == "material":
		state["stats"]["materials"] = int(state["stats"]["materials"]) + n
	inventory_changed.emit()
	if not silent:
		toast.emit("%s x%d" % [Data.item_name(item), shown], item)
	check_quests()


func take(item: String, n: int = 1) -> bool:
	if count(item) < n:
		return false
	state["inventory"][item] = count(item) - n
	if state["inventory"][item] <= 0:
		state["inventory"].erase(item)
	inventory_changed.emit()
	check_quests()
	return true


func equip(item: String) -> void:
	var slot: String = Data.items.get(item, {}).get("slot", "")
	if slot == "":
		return
	var current: String = state["equipment"].get(slot, "")
	if current == item:
		return
	if not take(item, 1):
		return
	if current != "":
		state["inventory"][current] = count(current) + 1
	state["equipment"][slot] = item
	state["o2"] = minf(float(state["o2"]), o2_max())
	inventory_changed.emit()
	stats_changed.emit()


func equipped(slot: String) -> String:
	return state["equipment"].get(slot, "")


func _stat(slot: String, key: String, default: float) -> float:
	var it: String = equipped(slot)
	if it == "":
		return default
	return float(Data.items.get(it, {}).get("stats", {}).get(key, default))


func o2_max() -> float:
	return _stat("tank", "o2", 60.0)


func pressure_level() -> int:
	return int(_stat("suit", "pressure", 0.0))


func swim_speed_bonus() -> float:
	return _stat("fins", "speed", 0.0)


func lamp_on() -> bool:
	return has_item("lampara") and not bool(state.get("lamp_off", false))


func lamp_radius() -> float:
	if bool(state.get("lamp_off", false)):
		return 0.0
	var r := 0.0
	for it in state["inventory"].keys():
		r = maxf(r, float(Data.items.get(it, {}).get("stats", {}).get("light", 0.0)))
	return r


func has_anchor_boots() -> bool:
	return has_item("botas_anclaje")


func thermal_level() -> int:
	var t := 0
	for it in state["inventory"].keys():
		t = maxi(t, int(Data.items.get(it, {}).get("stats", {}).get("thermal", 0)))
	return t


func has_tool(tool: String) -> bool:
	return has_item(tool)


# ------------------------------------------------------------ especies
func species_known(id: String) -> bool:
	return state["species"].has(id) and bool(state["species"][id].get("registered", false))


func species_seen(id: String) -> bool:
	return state["species"].has(id)


func mark_seen(id: String) -> void:
	if not state["species"].has(id):
		state["species"][id] = {"registered": false, "scans": 0}


## Fotos de ejemplares distintos que desbloquean la conducta en la ABYSSDEX (tope del contador).
const SCANS_FOR_BEHAVIOR := 3


## Registra la foto de UN ejemplar nuevo (world.gd no llama dos veces por el mismo).
func register_scan(id: String) -> bool:
	mark_seen(id)
	var entry: Dictionary = state["species"][id]
	var first := not bool(entry.get("registered", false))
	entry["registered"] = true
	entry["scans"] = mini(int(entry.get("scans", 0)) + 1, SCANS_FOR_BEHAVIOR)
	if first:
		entry["time"] = state["playtime"]
		entry["map"] = state["map"]
		# especies raras: recompensa del equipo de investigación (una sola vez)
		var rw: Dictionary = Data.creatures.get(id, {}).get("reward", {})
		if not rw.is_empty() and not bool(entry.get("rewarded", false)):
			entry["rewarded"] = true
			for it in rw.keys():
				give(it, int(rw[it]), true)
				toast.emit("Hallazgo raro: %s x%d" % [Data.item_name(it), int(rw[it])], it)
	state["stats"]["photos"] = int(state["stats"]["photos"]) + 1
	species_registered.emit(id, first)
	check_quests()
	return first


func species_count() -> int:
	var n := 0
	for k in state["species"].keys():
		if bool(state["species"][k].get("registered", false)):
			n += 1
	return n


func seen_count() -> int:
	return state["species"].size()


# ------------------------------------------------------------ misiones
func quest_state(id: String) -> String:
	return state["quests"].get(id, {}).get("state", "")


func quest_step(id: String) -> int:
	return int(state["quests"].get(id, {}).get("step", 0))


func start_quest(id: String) -> void:
	if not Data.quests.has(id) or state["quests"].has(id):
		return
	state["quests"][id] = {"state": "active", "step": 0, "started": state["playtime"]}
	if Data.quests[id].get("type", "") == "main":
		state["objective_manual"] = ""
	quest_changed.emit(id)
	toast.emit("Nueva misión: %s" % Data.quests[id]["title"], "quest")
	_update_objective()
	check_quests()


func set_quest_step(id: String, step: int) -> void:
	if not state["quests"].has(id):
		start_quest(id)
	var q: Dictionary = state["quests"][id]
	if q["state"] == "done":
		return
	var steps: Array = Data.quests[id].get("steps", [])
	if step >= steps.size():
		complete_quest(id)
		return
	if step > int(q["step"]):
		q["step"] = step
		quest_changed.emit(id)
		_update_objective()


func advance_quest(id: String) -> void:
	set_quest_step(id, quest_step(id) + 1)


func complete_quest(id: String) -> void:
	if not state["quests"].has(id):
		state["quests"][id] = {"state": "active", "step": 0}
	var q: Dictionary = state["quests"][id]
	if q["state"] == "done":
		return
	q["state"] = "done"
	q["step"] = Data.quests[id].get("steps", []).size()
	for r in Data.quests[id].get("rewards", []):
		run_state_event(str(r))
	quest_changed.emit(id)
	quest_completed.emit(id)
	toast.emit("Misión completada: %s" % Data.quests[id]["title"], "quest")
	_update_objective()
	check_quests()


var _checking := false


## Avanza pasos con condición automática ("auto") cuando se cumplen.
func check_quests() -> void:
	if _checking:
		return
	_checking = true
	var changed := true
	var guard := 0
	while changed and guard < 20:
		changed = false
		guard += 1
		for id in state["quests"].keys():
			var q: Dictionary = state["quests"][id]
			if q["state"] != "active":
				continue
			var steps: Array = Data.quests[id].get("steps", [])
			var s := int(q["step"])
			if s < steps.size():
				var auto: String = steps[s].get("auto", "")
				if auto != "" and eval_cond(auto):
					for ev in steps[s].get("on_done", []):
						run_state_event(str(ev))
					if s + 1 >= steps.size():
						complete_quest(id)
					else:
						q["step"] = s + 1
						quest_changed.emit(id)
						_update_objective()
					changed = true
	_checking = false


func _update_objective() -> void:
	# El objetivo en pantalla es el paso actual de la misión principal activa más reciente.
	var best := ""
	var best_t := -1.0
	for id in state["quests"].keys():
		var q: Dictionary = state["quests"][id]
		if q["state"] != "active":
			continue
		var def: Dictionary = Data.quests[id]
		var w := float(q.get("started", 0.0)) + (100000.0 if def.get("type", "") == "main" else 0.0)
		if w > best_t:
			best_t = w
			var steps: Array = def.get("steps", [])
			var s := int(q["step"])
			best = format_text(steps[s]["text"]) if s < steps.size() else ""
	if best == "":
		best = str(state.get("objective_manual", ""))
	if best == state.get("objective", "") :
		return
	state["objective"] = best
	objective_changed.emit(best)


## Sustituye {player}, {n} (materiales perdidos) y {variable} por su valor actual.
func format_text(t: String) -> String:
	if t.find("{") < 0:
		return t
	t = t.replace("{player}", Data.char_name("player")).replace("{n}", str(get_var("materiales_perdidos", 0)))
	var re := RegEx.new()
	re.compile("\\{([a-z_0-9]+)\\}")
	for m in re.search_all(t):
		t = t.replace(m.get_string(0), str(get_var(m.get_string(1), 0)))
	return t


# ------------------------------------------------------------ condiciones
## Sintaxis: "a & b | !c". Átomos: flag:X, item:X[:n], quest:ID:active|done|none, step:ID>=N,
## species>=N, seen:ID, known:ID, var:X>=N, ending:A, tool:X, map:ID, always, never
func eval_cond(expr: String) -> bool:
	expr = expr.strip_edges()
	if expr == "":
		return true
	for alt in expr.split("|"):
		var ok := true
		for part in alt.split("&"):
			if not _atom(part.strip_edges()):
				ok = false
				break
		if ok:
			return true
	return false


func _atom(a: String) -> bool:
	if a == "" or a == "always":
		return true
	if a == "never":
		return false
	if a.begins_with("!"):
		return not _atom(a.substr(1))
	var p := a.split(":")
	match p[0]:
		"flag":
			return flag(p[1])
		"item":
			return has_item(p[1], int(p[2]) if p.size() > 2 else 1)
		"count":
			for op in [">=", "<=", "==", ">", "<"]:
				if p[1].find(op) >= 0:
					var kv3 := p[1].split(op)
					return _cmp(count(kv3[0]), op, int(kv3[1]))
			return count(p[1]) >= (int(p[2]) if p.size() > 2 else 1)
		"tool":
			return has_tool(p[1])
		"quest":
			var st := quest_state(p[1])
			var want: String = p[2] if p.size() > 2 else "active"
			if want == "none":
				return st == ""
			if want == "started":
				return st != ""
			return st == want
		"step":
			# step:ID>=N
			var rest := p[1]
			var ops := [">=", "<=", "==", ">", "<"]
			for op in ops:
				if rest.find(op) >= 0:
					var kv := rest.split(op)
					var cur := quest_step(kv[0]) if quest_state(kv[0]) != "done" else 999
					return _cmp(cur, op, int(kv[1]))
			return false
		"species":
			return _cmp_expr(species_count(), a.substr(7))
		"seen":
			return species_seen(p[1])
		"known":
			return species_known(p[1])
		"var":
			var rest2 := p[1]
			for op in [">=", "<=", "==", ">", "<"]:
				if rest2.find(op) >= 0:
					var kv2 := rest2.split(op)
					return _cmp(int(get_var(kv2[0], 0)), op, int(kv2[1]))
			return bool(get_var(rest2, false))
		"ending":
			return state["ending"] == p[1]
		"map":
			return state["map"] == p[1]
		"visited":
			return p[1] in state["visited_maps"]
		"recipe":
			return p[1] in state["recipes"]
	if a.begins_with("species"):
		return _cmp_expr(species_count(), a.substr(7))
	push_warning("Condición desconocida: %s" % a)
	return false


func _cmp_expr(v: int, rest: String) -> bool:
	for op in [">=", "<=", "==", ">", "<"]:
		if rest.begins_with(op):
			return _cmp(v, op, int(rest.substr(op.length())))
	return false


func _cmp(a: int, op: String, b: int) -> bool:
	match op:
		">=":
			return a >= b
		"<=":
			return a <= b
		"==":
			return a == b
		">":
			return a > b
		"<":
			return a < b
	return false


# ------------------------------------------------------------ eventos de estado
## Ejecuta un evento que sólo modifica el estado. Devuelve false si no es de estado
## (lo resuelve el director de escenas del mundo).
func run_state_event(ev: String) -> bool:
	var p := ev.split(":")
	match p[0]:
		"flag":
			set_flag(p[1], true)
		"unflag":
			set_flag(p[1], false)
		"var":
			var kv := p[1].split("=")
			set_var(kv[0], int(kv[1]) if kv[1].is_valid_int() else kv[1])
		"addvar":
			set_var(p[1], int(get_var(p[1], 0)) + (int(p[2]) if p.size() > 2 else 1))
		"give":
			give(p[1], int(p[2]) if p.size() > 2 else 1)
		"take":
			take(p[1], int(p[2]) if p.size() > 2 else 1)
		"quest":
			match p[1]:
				"start":
					start_quest(p[2])
				"step":
					set_quest_step(p[2], int(p[3]))
				"next":
					advance_quest(p[2])
				"done":
					complete_quest(p[2])
		"recipe":
			unlock_recipe(p[1])
		"heal":
			state["o2"] = o2_max()
			state["energy"] = 100.0
			state["health"] = 100.0
			stats_changed.emit()
		"ending":
			state["ending"] = p[1]
		"objective":
			state["objective_manual"] = ev.substr(10)
			_update_objective()
		"register":
			register_scan(p[1])
		"follower":
			state["follower"] = p[1] if p.size() > 1 else ""
		"follower_off":
			state["follower"] = ""
		"shelter":
			state["last_shelter"] = {"map": p[1], "x": int(p[2]), "y": int(p[3])}
		_:
			return false
	return true


func unlock_recipe(id: String) -> void:
	if not Data.recipes.has(id):
		return
	if not id in state["recipes"]:
		state["recipes"].append(id)
		toast.emit("Receta: %s" % Data.item_name(Data.recipes[id]["out"]), "recipe")


func can_craft(id: String) -> bool:
	var r: Dictionary = Data.recipes.get(id, {})
	for it in r.get("in", {}).keys():
		if count(it) < int(r["in"][it]):
			return false
	return true


func craft(id: String) -> bool:
	if not can_craft(id):
		return false
	var r: Dictionary = Data.recipes[id]
	for it in r["in"].keys():
		take(it, int(r["in"][it]))
	give(r["out"], int(r.get("n", 1)), true)
	state["stats"]["crafted"] = int(state["stats"]["crafted"]) + 1
	check_quests()
	return true


func fmt_time(t: float) -> String:
	var s := int(t)
	return "%d:%02d" % [s / 3600, (s / 60) % 60]
