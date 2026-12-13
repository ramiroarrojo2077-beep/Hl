extends Node
## Prueba automática: un "bot" juega el prólogo con entradas simuladas (mismo camino que el jugador)
## y verifica banderas, mapas y misiones. Con --shots guarda capturas.
## Uso: godot --headless res://tests/playtest.tscn   (o con xvfb para capturas)

var main
var world: World
var shots_dir := ""
var shot_n := 0
var failures: Array = []
var log_lines: Array = []
var full := false
var cheat_air := false
var map_graph := {}
var from_c6 := false
var ending := "a"
var side := false
var radio := false
const CKPT := "user://bot_checkpoint_c6.json"


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--shots="):
			shots_dir = a.substr(8)
		if a == "--full":
			full = true
		if a.begins_with("--ending="):
			ending = a.substr(9).to_lower()
		if a == "--radio":
			radio = true
		if a == "--side":
			side = true
		if a == "--from-c6":
			from_c6 = true
	Settings.text_speed = 3
	Engine.max_fps = 60
	main = load("res://scenes/main.tscn").instantiate()
	add_child(main)
	await _frames(20)
	await shot("title")
	# salta el título como si se eligiera "Nueva partida"
	var layer: Node = main.get_node_or_null("TitleLayer")
	if layer:
		layer.queue_free()
	if from_c6:
		# punto de control guardado por una corrida --full anterior (ranura 3)
		var ck := FileAccess.get_file_as_string(CKPT)
		if ck == "":
			failures.append("falta el punto de control (correr antes con --full)")
			_finish()
			return
		var fw := FileAccess.open(SaveSystem.slot_path(1), FileAccess.WRITE)
		fw.store_string(ck)
		fw.close()
		main.start_game({"mode": "load", "slot": 1})
		world = main.world
		await _frames(30)
		await pump(10.0)
		build_graph()
		cheat_air = true
		if radio:
			await run_radio()
		elif side:
			await run_side()
		else:
			await run_late()
		_finish()
		return
	test_expressions()
	SaveSystem.current_slot = 2
	main.start_game({"mode": "new", "name": "Bot", "slot": 2})
	world = main.world
	await run_prologue()
	if full and failures.is_empty():
		await run_story()
	_finish()


## Resolución de expresiones por personaje (F3).
func test_expressions() -> void:
	var eco: Array = Data.portrait_layout["eco"]
	check(Data.resolve_expression("eco", "preocupado") == eco.find("alerta"), "ECO: preocupado → alerta")
	check(Data.resolve_expression("eco", "feliz") == eco.find("calido"), "ECO: feliz → cálido")
	check(Data.resolve_expression("eco", "Cálido") == eco.find("calido"), "ECO: acentos y mayúsculas")
	check(Data.resolve_expression("eco", "neutro") == eco.find("neutro"), "ECO: neutro directo")
	var std: Array = Data.portrait_layout["nara"]
	check(Data.resolve_expression("nara", "más amable") == std.find("feliz"), "espacios y acentos → feliz")
	check(Data.resolve_expression("tomi", "mirando el sonar") == std.find("serio"), "frase con espacios → serio")
	check(Data.resolve_expression("iris", "calido") == std.find("feliz"), "expresión de ECO en humano → feliz")
	var before := Data.expression_fallbacks.size()
	var r := Data.resolve_expression("mara", "xyz_inventada")
	check(r == std.find("normal"), "expresión desconocida → neutral")
	check(Data.expression_fallbacks.size() == before + 1, "la caída queda registrada")
	Data.expression_fallbacks.erase("mara:xyz_inventada")
	for cid in Data.characters.keys():
		check(UIKit.portrait_tex(cid, "inexistente") != null, "retrato nunca vacío: " + cid)


func _finish() -> void:
	if not Data.expression_fallbacks.is_empty():
		note("caídas de expresión en la partida: " + str(Data.expression_fallbacks))
	print("----- RESULTADO -----")
	for l in log_lines:
		print(l)
	if failures.is_empty():
		print("PLAYTEST OK")
	else:
		for f in failures:
			print("FALLO: ", f)
	get_tree().quit(1 if failures.size() > 0 else 0)


func note(s: String) -> void:
	log_lines.append(s)
	print("[bot] ", s)


func check(cond: bool, what: String) -> void:
	if cond:
		note("ok  " + what)
	else:
		failures.append(what)
		note("MAL " + what)


# ------------------------------------------------------------------ guion del prólogo
func run_prologue() -> void:
	await _frames(90)
	await pump(60.0)
	await shot("llegada_fin")
	check(Game.flag("pro_llegada"), "llegada: bandera pro_llegada")
	check(world.map_id == "pelagia", "llegada: en Pelagia")
	await talk("nara")
	await pump(60.0)
	check(Game.flag("pro_reunion"), "reunión con Nara")
	check(Game.quest_state("p_senal") == "active", "misión p_senal activa")
	await shot("reunion")
	note("estado: tile=%s blocked=%s busy=%s trans=%s menu=%s scan=%s locked=%d dlg=%s" % [world.player.tile, world.input_blocked(), world.director.busy, world.transitioning, world.menu_open, world.scanning, Controls.locked, world.dialogue.is_open()])
	for ch in ["k", "t", "e"]:
		await interact_marker(ch)
		await shot("item_" + ch)
		await pump(15.0)
	check(Game.has_item("traje_basico") and Game.has_item("tanque_basico") and Game.has_item("camara"), "equipo recogido")
	check(Game.flag("equipo_listo"), "paso automático equipo_listo")
	await shot("equipo")
	# abre y cierra el menú (prueba rápida de pantallas)
	await test_menus()
	await walk_to_marker("E")
	await pump(60.0)
	await _frames(30)
	await pump(30.0)
	check(Game.flag("pro_salida"), "salida con Tomi")
	check(world.map_id == "luma", "en el Arrecife de Luma")
	await shot("luma")
	# escanea una criatura
	var ok := await scan_any(4)
	check(ok, "registro de una especie")
	await pump(40.0)
	await _frames(30)
	await pump(60.0)
	check(Game.flag("pro_senal"), "señal misteriosa")
	await shot("senal")
	# vuelta a la estación
	await walk_to_marker("E")
	await pump(90.0)
	await _frames(60)
	await pump(60.0)
	check(Game.flag("pro_regreso"), "regreso a la estación")
	check(Game.quest_state("p_senal") == "done", "misión p_senal completa")
	check(world.map_id == "pelagia", "de vuelta en Pelagia")
	await shot("regreso")
	note("objetivo: " + str(Game.state.get("objective", "")))
	# guardado y carga
	var saved := SaveSystem.save(2)
	check(saved, "guardar en ranura 2")
	var before := JSON.stringify([Game.state["flags"], Game.state["inventory"], Game.state["quests"], Game.state["equipment"], Game.state["map"]])
	Game.state["flags"].erase("pro_regreso")
	SaveSystem.load_slot(2)
	check(Game.flag("pro_regreso"), "cargar restaura las banderas")
	var after := JSON.stringify([Game.state["flags"], Game.state["inventory"], Game.state["quests"], Game.state["equipment"], Game.state["map"]])
	check(JSON.stringify(JSON.parse_string(after)) == JSON.stringify(JSON.parse_string(before)), "estado cargado idéntico")
	await test_save_robustness()


## Guardado resistente a cortes: copia .bak, archivo dañado, intercambio interrumpido,
## autoguardado y que cargar no duplique recompensas.
func test_save_robustness() -> void:
	var p := SaveSystem.slot_path(2)
	check(SaveSystem.save(2), "segundo guardado")
	check(FileAccess.file_exists(p + ".bak"), "se conserva una copia .bak")
	# archivo principal dañado (cierre a mitad de escritura)
	var f := FileAccess.open(p, FileAccess.WRITE)
	f.store_string("{\"meta\": {\"name\": \"Bo")
	f.close()
	Game.state["flags"].erase("pro_regreso")
	check(SaveSystem.load_slot(2), "carga con el principal dañado (usa .bak)")
	check(Game.flag("pro_regreso"), "la copia .bak conserva el progreso")
	# intercambio interrumpido: sólo queda la .bak
	DirAccess.remove_absolute(p)
	check(SaveSystem.has_slot(2), "la ranura sigue existiendo sólo con .bak")
	check(SaveSystem.load_slot(2), "carga desde .bak tras un corte")
	check(SaveSystem.save(2), "guardar de nuevo restaura el principal")
	# cargar no duplica recompensas ni misiones
	var inv_before := JSON.stringify(Game.state["inventory"])
	var q_before := JSON.stringify(Game.state["quests"])
	SaveSystem.load_slot(2)
	Game.check_quests()
	Game.complete_quest("p_senal")
	check(JSON.stringify(Game.state["inventory"]) == inv_before, "cargar no duplica objetos")
	check(JSON.stringify(Game.state["quests"]) == q_before, "cargar no repite misiones")
	main.start_game({"mode": "load", "slot": 2})
	world = main.world
	await _frames(30)
	# autoguardado en lugar seguro
	check(world.try_autosave(true), "autoguardado en lugar seguro")
	check(SaveSystem.has_slot(SaveSystem.AUTO), "existe la ranura de autoguardado")
	check(SaveSystem.slot_info(SaveSystem.AUTO).get("location", "") != "", "el autoguardado tiene resumen")
	# partida antigua (v1) sin aletas: la migración las entrega
	Game.state["version"] = 1
	Game.state["equipment"]["fins"] = ""
	Game.state["inventory"].erase("aletas_basicas")
	Game.migrate_state()
	check(Game.equipped("fins") == "aletas_basicas", "migración v1→v2 entrega las aletas básicas")


func test_menus() -> void:
	tap("start")
	await _frames(20)
	check(world.menu_open, "menú de pausa abierto")
	await shot("menu")
	tap("b")
	await _frames(20)
	check(not world.menu_open, "menú de pausa cerrado")


# ------------------------------------------------------------------ primitivas
func _frames(n: int) -> void:
	for i in n:
		await get_tree().process_frame


func tap(action: String) -> void:
	Input.action_press(action)
	await _frames(2)
	Input.action_release(action)
	await _frames(2)


## Avanza diálogos/escenas/menús emergentes hasta que el control vuelve al jugador.
var _dlg_shots := 0


func pump(max_s: float) -> void:
	var t0 := Time.get_ticks_msec()
	var idle := 0
	var k := 0
	while (Time.get_ticks_msec() - t0) / 1000.0 < max_s:
		var busy: bool = world.director.busy or world.transitioning or world.menu_open or world.dialogue.is_open() or Controls.locked > 0
		if busy:
			idle = 0
			k += 1
			if shots_dir != "" and world.dialogue.is_open() and k % 7 == 3 and _dlg_shots < 40:
				_dlg_shots += 1
				await _frames(25)
				await shot("dlg")
			await tap("a")
			await _frames(3)
		else:
			idle += 1
			await _frames(1)
			if idle > 45:
				return
	note("pump agotó el tiempo (%ss) en %s: director=%s trans=%s menu=%s dlg=%s locked=%d" % [max_s, world.map_id, world.director.busy, world.transitioning, world.menu_open, world.dialogue.is_open(), Controls.locked])


func find_marker(ch: String) -> Vector2i:
	for y in world.mh:
		for x in world.mw:
			if world.rows[y][x] == ch:
				return Vector2i(x, y)
	return Vector2i(-1, -1)


func path_to(goals: Array) -> Array:
	var start: Vector2i = world.player.tile
	var prev := {start: start}
	var q := [start]
	while q.size() > 0:
		var c: Vector2i = q.pop_front()
		if c in goals:
			var path := []
			while c != start:
				path.push_front(c)
				c = prev[c]
			return path
		for d in [Vector2i(0, -1), Vector2i(0, 1), Vector2i(-1, 0), Vector2i(1, 0)]:
			var n: Vector2i = c + d
			if n.x < 0 or n.y < 0 or n.x >= world.mw or n.y >= world.mh or prev.has(n):
				continue
			if not world.is_passable(n, world.player) and not (n in goals and world.tile_walkable(n)):
				continue
			if world.current_dir(n) != "" and not Game.has_anchor_boots() and not n in goals:
				continue
			prev[n] = c
			q.append(n)
	return []


func dir_of(v: Vector2i) -> String:
	if v.x > 0:
		return "right"
	if v.x < 0:
		return "left"
	if v.y > 0:
		return "down"
	return "up"


func walk_path(path: Array) -> bool:
	var map0: String = world.map_id
	for t in path:
		var d := dir_of(t - world.player.tile)
		if (t - world.player.tile).length() != 1:
			Controls.release_all()
			return false
		Input.action_press(d)
		var t0 := Time.get_ticks_msec()
		while world.player.tile != t:
			await _frames(1)
			if world.map_id != map0 or world.director.busy:
				Input.action_release(d)
				return true
			if Time.get_ticks_msec() - t0 > 3000:
				Input.action_release(d)
				note("atascado yendo a " + str(t))
				return false
		Input.action_release(d)
		await _frames(1)
	await settle()
	return true


func walk_to(t: Vector2i) -> bool:
	for attempt in 6:
		if world.player.tile == t:
			return true
		var p := path_to([t])
		if p.is_empty():
			await _frames(30)
			continue
		var ok := await walk_path(p)
		await _frames(4)
		if world.director.busy or world.transitioning:
			return true
		if ok and world.player.tile == t:
			return true
	note("no se pudo llegar a " + str(t))
	return false


func walk_to_marker(ch: String) -> void:
	var t := find_marker(ch)
	check(t.x >= 0, "marcador " + ch + " existe en " + world.map_id)
	await walk_to(t)


func settle() -> void:
	var n := 0
	while (world.player.moving or world.input_blocked()) and n < 600:
		await _frames(1)
		n += 1


func face_and_a(target: Vector2i) -> void:
	await settle()
	var d := dir_of(target - world.player.tile)
	if world.player.facing != d:
		await tap(d)
		await _frames(8)
	await tap("a")
	await _frames(6)


func approach(target: Vector2i) -> bool:
	for attempt in 4:
		var goals := []
		for d in [Vector2i(0, 1), Vector2i(0, -1), Vector2i(1, 0), Vector2i(-1, 0)]:
			var n: Vector2i = target + d
			if world.is_passable(n, world.player) or n == world.player.tile:
				goals.append(n)
		if world.player.tile in goals:
			return true
		var p := path_to(goals)
		if p.is_empty():
			note("sin camino hacia " + str(target))
			return false
		await walk_path(p)
		await _frames(4)
		await pump(30.0)
		if (world.player.tile - target).length() == 1:
			return true
	note("approach falló hacia %s (en %s)" % [target, world.player.tile])
	return false


func talk(char_id: String) -> void:
	for attempt in 4:
		var n = world.npcs.get(char_id)
		if n == null:
			note("no hay NPC " + char_id)
			return
		if await approach(n.tile):
			await face_and_a(n.tile)
			if world.director.busy:
				return
		await _frames(20)
	note("no se pudo hablar con " + char_id)


func interact_marker(ch: String) -> void:
	var t := find_marker(ch)
	note("interact %s en %s desde %s" % [ch, t, world.player.tile])
	if t.x < 0:
		note("marcador no encontrado " + ch)
		return
	if await approach(t):
		var e = world.entity_at(t)
		note("  frente=%s facing=%s ent=%s vis=%s" % [world.front_tile(), world.player.facing, e, e.visible if e else "-"])
		await face_and_a(t)
		note("  tras A: facing=%s busy=%s inv=%s eq=%s" % [world.player.facing, world.director.busy, Game.state["inventory"], Game.state["equipment"]])


func scan_any(tries: int) -> bool:
	var n0 := Game.species_count()
	for i in tries:
		var best = null
		var bd := 1e9
		for c in world.creatures:
			if is_instance_valid(c) and c.visible:
				var d: float = c.global_position.distance_to(world.player.global_position)
				if d < bd:
					bd = d
					best = c
		if best == null:
			await _frames(60)
			continue
		var ct := Vector2i(int(best.global_position.x) / 16, int(best.global_position.y) / 16)
		await approach(ct)
		var dv: Vector2 = best.global_position - world.player.global_position
		var d := ("right" if dv.x > 0 else "left") if absf(dv.x) > absf(dv.y) else ("down" if dv.y > 0 else "up")
		if world.player.facing != d:
			await tap(d)
			await _frames(8)
		await tap("a")
		await _frames(70)
		await pump(10.0)
		if Game.species_count() > n0:
			return true
	return false


func shot(name: String) -> void:
	if shots_dir == "":
		return
	await RenderingServer.frame_post_draw
	var img := get_viewport().get_texture().get_image()
	shot_n += 1
	img.save_png("%s/%02d_%s.png" % [shots_dir, shot_n, name])
	# volver a la fase de proceso: una pulsación simulada tras el dibujado se perdería
	await get_tree().process_frame



# ================================================================== historia completa
func _process(_d: float) -> void:
	if cheat_air and Game.state.has("o2"):
		Game.state["o2"] = Game.o2_max()
		Game.state["energy"] = 100.0
		Game.state["health"] = 100.0


func build_graph() -> void:
	var d := DirAccess.open("res://data/maps")
	for f in d.get_files():
		if not f.ends_with(".json"):
			continue
		var id := f.get_basename()
		var m: Dictionary = Data.get_map(id)
		var edges := {}
		for k in m["meta"].get("markers", {}).keys():
			var mk: Dictionary = m["meta"]["markers"][k]
			if mk.get("kind", "") == "warp":
				if not edges.has(mk["to"]):
					edges[mk["to"]] = []
				edges[mk["to"]].append([k, str(mk.get("req", ""))])
		map_graph[id] = edges


func _usable_warp(from: String, to: String) -> String:
	for e in map_graph.get(from, {}).get(to, []):
		if Game.eval_cond(e[1]):
			return e[0]
	return ""


func route(from: String, to: String) -> Array:
	var prev := {from: ""}
	var q := [from]
	while q.size() > 0:
		var c: String = q.pop_front()
		if c == to:
			var path := []
			while c != from:
				path.push_front(c)
				c = prev[c]
			return path
		for n in map_graph.get(c, {}).keys():
			if _usable_warp(c, n) != "" and not prev.has(n):
				prev[n] = c
				q.append(n)
	return []


const SUB_HUBS := {"luma": ["Arrecife de Luma", ""], "bosque": ["Refugio del bosque", "flag:c2_mara"],
	"olvidada": ["Estación olvidada", "flag:c3_llegada"], "ciudad": ["Ciudad de las corrientes", "flag:c4_llegada"],
	"borde": ["Borde azul", "flag:c5_llegada"]}


## Elige en el cuadro de opciones la que contiene 'text'.
func pick(text: String) -> bool:
	var t0 := Time.get_ticks_msec()
	while not world.dialogue._choosing:
		if Time.get_ticks_msec() - t0 > 20000:
			note("no apareció la elección " + text)
			return false
		await tap("a")
		await _frames(4)
	await _frames(10)
	var idx := -1
	for i in world.dialogue._choices.size():
		if str(world.dialogue._choices[i]).find(text) >= 0:
			idx = i
	if idx < 0:
		note("opción no disponible: %s en %s" % [text, world.dialogue._choices])
		return false
	for i in idx:
		await tap("down")
		await _frames(4)
	await tap("a")
	await _frames(6)
	return true


## Usa el minisubmarino (radiobaliza + muelle de Pelagia) si acorta el viaje.
func sub_travel(target: String) -> bool:
	if Game.count("radiobaliza") == 0:
		return false
	var direct := route(world.map_id, target).size()
	var best := ""
	if direct == 0:
		direct = 999
	var best_cost := direct
	for hub in SUB_HUBS.keys():
		if not Game.eval_cond(SUB_HUBS[hub][1]):
			continue
		var r := route(hub, target)
		if hub != target and r.is_empty():
			continue
		var c := 2 + r.size()
		if c < best_cost:
			best_cost = c
			best = hub
	if target == "pelagia" and direct > 2:
		best = "pelagia"
	if best == "":
		return false
	note("submarino hacia %s (para %s)" % [best, target])
	if world.map_id != "pelagia":
		world.director.play_dialogue("sub_llamar")
		await pick("Volver")
		await pump(30.0)
		if world.map_id != "pelagia":
			note("la radiobaliza no llevó a Pelagia")
			return false
		if best == "pelagia":
			return true
	var u := find_marker("U") + Vector2i(0, -1)
	if not await approach(u):
		return false
	await face_and_a(u)
	await pick(SUB_HUBS[best][0])
	await pump(30.0)
	return world.map_id == best


## Viaja entre mapas caminando hasta las casillas de warp.
func goto_map(target: String) -> bool:
	if world.map_id != target:
		await sub_travel(target)
	for hop in route(world.map_id, target):
		var ch: String = _usable_warp(world.map_id, hop)
		var tiles := []
		for y in world.mh:
			for x in world.mw:
				if world.rows[y][x] == ch:
					tiles.append(Vector2i(x, y))
		var arrived := false
		for t in tiles:
			var p := path_to([t])
			if p.is_empty():
				continue
			await walk_path(p)
			await _frames(10)
			await pump(30.0)
			await _frames(10)
			if world.map_id == hop:
				arrived = true
				break
		if not arrived:
			note("no se pudo pasar de %s a %s" % [world.map_id, hop])
			return false
		await pump(30.0)
	return world.map_id == target


func craft(id: String) -> void:
	var r: Dictionary = Data.recipes[id]
	for it in r["in"].keys():
		var need := int(r["in"][it]) - Game.count(it)
		if need > 0:
			Game.give(it, need, true)
	var ok := Game.craft(id)
	check(ok, "fabricar " + id)


func cut_kelp() -> void:
	var gates := []
	for y in world.mh:
		for x in world.mw:
			if world.rows[y][x] == "&" and not Game.state["opened"].has("%s:%d:%d" % [world.map_id, x, y]):
				gates.append(Vector2i(x, y))
	gates.sort_custom(func(a, b): return a.x < b.x)
	for g in gates:
		if await approach(g):
			await face_and_a(g)
			await pump(5.0)


func sonar_near(ch: String) -> void:
	var t := find_marker(ch)
	await approach(t)
	await settle()
	await tap("sonar")
	await _frames(90)
	await pump(10.0)


func run_story() -> void:
	build_graph()
	cheat_air = true
	# ---------------- capítulo 1
	await talk("nara")
	await pump(60.0)
	check(Game.quest_state("c1_balizas") == "active", "c1: misión activa")
	check(Game.has_item("sonar"), "c1: sonar recibido")
	await goto_map("luma")
	for b in ["a", "b", "c"]:
		await interact_marker(b)
		await pump(30.0)
	await _frames(30)
	await pump(30.0)
	check(Game.count("modulo_baliza") >= 3, "c1: tres módulos")
	check(Game.flag("c1_puerta"), "c1: puerta del jardín abierta")
	await interact_marker("H")
	await pump(20.0)
	check(Game.flag("puerta_marcada"), "c1: puerta marcada")
	await shot("c1_puerta")
	await goto_map("pelagia")
	await talk("nara")
	await pump(40.0)
	check(Game.quest_state("c1_balizas") == "done", "c1: completado")
	# ---------------- capítulo 2
	await talk("nara")
	await pump(40.0)
	check(Game.quest_state("c2_bosque") == "active", "c2: misión activa")
	await goto_map("bosque")
	check(world.map_id == "bosque", "c2: en el bosque")
	await shot("bosque")
	await walk_to_marker("Y")
	await pump(40.0)
	check(Game.flag("c2_mara"), "c2: encuentro con Mara")
	craft("cortador")
	await _frames(10)
	await cut_kelp()
	check(int(Game.get_var("algas_cortadas", 0)) >= 3, "c2: tres matas cortadas")
	await pump(20.0)
	await interact_marker("d")
	await pump(20.0)
	check(Game.has_item("doc_corazon"), "c2: registro del Corazón")
	await goto_map("refugio")
	await shot("refugio")
	await talk("mara")
	await pump(40.0)
	check(Game.has_item("fragmento_emblema"), "c2: fragmento del emblema")
	await goto_map("pelagia")
	await talk("elias")
	await pump(40.0)
	check(Game.quest_state("c2_bosque") == "done", "c2: completado")
	check(Game.quest_state("c3_estacion") == "active", "c3: misión activa")
	# ---------------- capítulo 3
	await goto_map("luma")
	await interact_marker("H")
	await pump(60.0)
	await _frames(30)
	await pump(60.0)
	check(world.map_id == "olvidada", "c3: en la estación olvidada")
	check(Game.flag("c3_compuerta"), "c3: compuerta abierta")
	await shot("olvidada")
	await interact_marker("T")
	await pump(60.0)
	check(Game.has_item("doc_protocolo"), "c3: protocolo de aislamiento")
	check(Game.has_item("radiobaliza"), "c3: radiobaliza recibida")
	check(Game.quest_state("c4_ciudad") == "active", "c4: misión activa")
	# ---------------- capítulo 4
	craft("lampara")
	await goto_map("cuevas")
	check(world.map_id == "cuevas", "c4: en las cuevas")
	await shot("cuevas")
	await goto_map("ciudad")
	check(world.map_id == "ciudad", "c4: en la ciudad")
	await walk_to_marker("Y")
	await pump(60.0)
	check(Game.flag("c4_sena"), "c4: Sena")
	await shot("ciudad")
	craft("pieza_conducto")
	await interact_marker("U")
	await pump(40.0)
	check(Game.flag("conducto_reparado"), "c4: conducto reparado")
	await talk("sena")
	await pump(60.0)
	check(Game.flag("c4_completo"), "c4: completado")
	check(Game.has_item("botas_anclaje"), "c4: botas de anclaje")
	# ---------------- capítulo 5
	craft("traje_reforzado")
	Game.equip("traje_reforzado")
	await goto_map("borde")
	check(world.map_id == "borde", "c5: en el borde azul")
	await interact_marker("T")
	await pump(60.0)
	check(Game.flag("eco_contacto"), "c5: contacto con ECO")
	await shot("borde")
	if failures.is_empty():
		SaveSystem.save(1)
		var fw := FileAccess.open(CKPT, FileAccess.WRITE)
		fw.store_string(FileAccess.get_file_as_string(SaveSystem.slot_path(1)))
		fw.close()
		note("punto de control guardado")
	await run_late()


func run_late() -> void:
	# ---------------- capítulo 6
	craft("modulo_termico")
	craft("traje_abisal")
	Game.equip("traje_abisal")
	craft("tanque_abisal")
	Game.equip("tanque_abisal")
	await goto_map("volcan")
	await interact_marker("N")
	await pump(40.0)
	check(Game.flag("nodo_1"), "c6: nodo 1")
	await shot("volcan")
	await goto_map("pelagia")
	await talk("orin")
	await pump(30.0)
	check(Game.flag("sonar_res_dado"), "c6: receta sonar resonante")
	craft("sonar_res")
	await goto_map("borde")
	await sonar_near("=")
	check(Game.state["opened"].has("borde:3:23") or Game.state["opened"].has("borde:4:23"), "c6: puerta sónica")
	await interact_marker("N")
	await pump(40.0)
	check(Game.flag("nodo_2"), "c6: nodo 2")
	await goto_map("fosa")
	await interact_marker("N")
	await pump(60.0)
	check(Game.flag("nodo_3"), "c6: nodo 3")
	await shot("fosa")
	await goto_map("pelagia")
	await talk("nara")
	await pump(60.0)
	check(Game.flag("c6_completo"), "c6: confesión y núcleo abierto")
	# ---------------- final
	await goto_map("nucleo")
	await pump(60.0)
	check(Game.flag("final_llegada"), "final: llegada al núcleo")
	await shot("nucleo")
	await interact_marker(ending)
	await pump(240.0)
	await _frames(60)
	await pump(60.0)
	check(Game.state.get("ending", "") == ending.to_upper(), "final: final " + ending.to_upper())
	check(world.map_id == "pelagia", "final: modo libre en Pelagia")
	var epi: String = {"a": "e_rutas", "b": "e_seguimiento", "c": "e_natural"}[ending]
	check(Game.quest_state(epi) == "active", "final: misión de epílogo " + epi)
	await shot("epilogo")


# ------------------------------------------------------------------ misiones secundarias
## Desde el punto de control del capítulo 6: las cinco misiones de la biblia.
func run_side() -> void:
	# --- ofertas en Pelagia
	await goto_map("pelagia")
	await talk("iris")
	await pump(20.0)
	check(Game.quest_state("s_foto") == "active", "s_foto: aceptada")
	await talk("elias")
	await pump(20.0)
	check(Game.quest_state("s_caja") == "active", "s_caja: aceptada")
	# --- caja de Elías en la estación olvidada
	await goto_map("olvidada")
	await interact_marker("c")
	await pump(20.0)
	check(Game.has_item("caja_elias"), "s_caja: caja encontrada")
	# --- ofertas en el refugio
	await goto_map("refugio")
	for who in ["peri", "abel", "mara"]:
		await talk(who)
		await pump(20.0)
	check(Game.quest_state("s_concha") == "active", "s_concha: aceptada")
	check(Game.quest_state("s_jardin") == "active" and Game.has_item("llave_valvula"), "s_jardin: aceptada con llave")
	check(Game.quest_state("s_luces") == "active" and "baliza_portatil" in Game.state["recipes"], "s_luces: aceptada con receta")
	# --- vivero y postes en el bosque
	await goto_map("bosque")
	for v in ["J", "u", "w"]:
		await interact_marker(v)
		await pump(15.0)
	check(int(Game.get_var("valvulas", 0)) >= 3, "s_jardin: tres válvulas")
	craft("baliza_portatil")
	craft("baliza_portatil")
	craft("baliza_portatil")
	for pst in ["l", "n", "o"]:
		await interact_marker(pst)
		await pump(15.0)
	check(Game.state["opened"].has("bosque:46:17"), "s_luces: atajo abierto")
	# --- fotografía imposible en la pradera sur
	var ok := await photo_still("dragoncillo", Vector2i(10, 25))
	check(ok, "s_foto: dragoncillo registrado")
	# --- concha cantora por el atajo nuevo
	await goto_map("cuevas")
	check(world.map_id == "cuevas", "s_luces: atajo bosque-cuevas transitable")
	await interact_marker("q")
	await pump(20.0)
	await _frames(30)
	await pump(20.0)
	check(Game.has_item("concha_cantora"), "s_concha: concha encontrada")
	check(Game.flag("concha_sonido"), "s_concha: la concha canta")
	# --- entregas en el refugio
	await goto_map("refugio")
	for who in ["peri", "abel", "mara"]:
		await talk(who)
		await pump(20.0)
	check(Game.quest_state("s_concha") == "done", "s_concha: completada")
	check(Game.quest_state("s_jardin") == "done" and Game.has_item("semillas_coral"), "s_jardin: completada")
	check(Game.quest_state("s_luces") == "done", "s_luces: completada")
	# --- entregas en Pelagia
	await goto_map("pelagia")
	await talk("elias")
	await pump(20.0)
	check(Game.quest_state("s_caja") == "done" and Game.has_item("doc_elias"), "s_caja: completada")
	await talk("iris")
	await pump(20.0)
	check(Game.quest_state("s_foto") == "done", "s_foto: completada")
	check(Game.flag("deco_concha"), "s_concha: concha decorativa en Pelagia")
	await shot("pelagia_deco")


## Espera quieto cerca de 'spot' hasta que aparece la especie y la registra.
func photo_still(species: String, spot: Vector2i) -> bool:
	var p := path_to([spot])
	if not p.is_empty():
		await walk_path(p)
	await settle()
	for attempt in 4:
		var t0 := Time.get_ticks_msec()
		var found = null
		while Time.get_ticks_msec() - t0 < 12000:
			await _frames(5)
			for c in world.creatures:
				if is_instance_valid(c) and c.species == species and c.is_scannable():
					found = c
			if found != null:
				break
		if found == null:
			note("no apareció " + species)
			continue
		var dv: Vector2 = found.center() - (world.player.position + Vector2(8, 4))
		var d := ("right" if dv.x > 0 else "left") if absf(dv.x) > absf(dv.y) else ("down" if dv.y > 0 else "up")
		if world.player.facing != d:
			await tap(d)
			await _frames(4)
		await tap("a")
		await _frames(80)
		await pump(10.0)
		if Game.species_known(species):
			return true
	return false


## Usa la radiobaliza desde el menú real (START → MOCHILA → Herramientas → Usar) y el muelle de Pelagia.
func run_radio() -> void:
	await goto_map("luma")
	check(world.map_id == "luma", "radio: en Luma")
	await settle()
	await tap("start")
	await _frames(20)
	var menu: Node = null
	for c in world.ui.get_children():
		if c.get("_entries") != null:
			menu = c
	check(menu != null, "radio: menú de pausa abierto")
	if menu == null:
		return
	var mi := -1
	for i in menu._entries.size():
		if menu._entries[i][0] == "MOCHILA":
			mi = i
	while menu.list.index != mi:
		await tap("down" if menu.list.index < mi else "up")
		await _frames(6)
	await tap("a")
	await _frames(20)
	var bag: Node = null
	for c in world.ui.get_children():
		if c.get("_ids") != null:
			bag = c
	check(bag != null, "radio: mochila abierta")
	for k in 6:
		if "radiobaliza" in bag._ids:
			break
		await tap("right")
		await _frames(8)
	var idx: int = bag._ids.find("radiobaliza")
	check(idx >= 0, "radio: radiobaliza en Herramientas")
	while bag.list.index != idx:
		await tap("down")
		await _frames(6)
	await _frames(20)
	await shot("bolsa_radiobaliza")
	await tap("a")
	await _frames(20)
	await shot("bolsa_usar")
	await tap("a")
	await _frames(60)
	await shot("radiobaliza_dialogo")
	await pick("Volver")
	await pump(30.0)
	check(world.map_id == "pelagia", "radio: de vuelta en Pelagia")
	check(not world.menu_open, "radio: menús cerrados")
	var u := find_marker("U") + Vector2i(0, -1)
	await approach(u)
	await face_and_a(u)
	await _frames(40)
	await shot("muelle_submarino")
	await pick("Borde azul")
	await pump(30.0)
	check(world.map_id == "borde", "radio: submarino al Borde azul")
