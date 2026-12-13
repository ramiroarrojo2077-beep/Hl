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
var creatures_mode := false
var explore_mode := false
var endings_mode := false
var boss_mode := false
var cheat_hp := true          # con cheat_air: también repone la salud (se apaga para pelear de verdad)
var boss_hits := 0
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
		if a == "--creatures":
			creatures_mode = true
		if a == "--explore":
			explore_mode = true
		if a == "--endings":
			endings_mode = true
		if a == "--boss":
			boss_mode = true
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
	if creatures_mode:
		await run_creatures()
		_finish()
		return
	if explore_mode:
		await run_explore()
		_finish()
		return
	if endings_mode:
		await run_endings()
		_finish()
		return
	if boss_mode:
		await run_boss()
		_finish()
		return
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


# ------------------------------------------------------------------ criaturas (F4)
func _spawn_c(sp: String, off: Vector2) -> Creature:
	var c := Creature.new()
	world.entities.add_child(c)
	c.setup(world, sp, world.player.position + Vector2(8, 8) + off)
	world.creatures.append(c)
	return c


func _wait(s: float) -> void:
	await get_tree().create_timer(s).timeout


func _open_area(r: int) -> Vector2i:
	var best := Vector2i(-1, -1)
	for y in range(r, world.mh - r):
		for x in range(r, world.mw - r):
			var ok := true
			for dy in range(-r, r + 1):
				for dx in range(-r, r + 1):
					if not world.tile_walkable(Vector2i(x + dx, y + dy)):
						ok = false
						break
				if not ok:
					break
			if ok:
				return Vector2i(x, y)
	return best


func run_creatures() -> void:
	Game.new_game("Bot")
	for f in ["pro_llegada", "pro_reunion", "pro_salida", "pro_tutorial_luma", "pro_senal", "equipo_listo"]:
		Game.state["flags"][f] = true
	Game.give("camara", 1, true)
	Game.give("lampara", 1, true)
	Game.give("traje_basico", 1, true)
	Game.give("tanque_basico", 1, true)
	Game.state["map"] = "luma"
	Game.state["x"] = 21
	Game.state["y"] = 8
	main.world = World.new()
	main.add_child(main.world)
	main.world.start(false)
	world = main.world
	cheat_air = true
	await _wait(1.5)
	var open := _open_area(4)
	check(open.x >= 0, "zona abierta para las pruebas")
	world.player.place(open, "down")
	for c in world.creatures:
		if is_instance_valid(c):
			c.queue_free()
	world.creatures.clear()
	await _frames(5)
	# cardumen: giros coordinados
	var lead := _spawn_c("rayaluz", Vector2(0, -40))
	var mates: Array = []
	for i in 4:
		var m := _spawn_c("rayaluz", Vector2(randf_range(-10, 10), -40 + randf_range(-8, 8)))
		m.leader = lead
		m.offset = Vector2(randf_range(-16, 16), randf_range(-12, 12))
		mates.append(m)
	var h0 := lead.heading
	var turned := false
	for k in 30:
		await _wait(0.2)
		if lead.heading.distance_to(h0) > 0.3:
			turned = true
	check(turned, "cardumen: el líder cambia de rumbo")
	var maxd := 0.0
	for m in mates:
		maxd = maxf(maxd, m.position.distance_to(lead.position))
	check(maxd < 48.0, "cardumen: los demás mantienen la formación (%.0f px)" % maxd)
	var m0: Creature = mates[0]
	var expected: Vector2 = lead.position + m0.offset.rotated(lead.heading.angle())
	if m0._catchup:
		check(m0.target.distance_to(lead.position) < 1.0 or lead._trail.has(m0.target), "cardumen: el rezagado sigue el rastro del líder")
	else:
		check(m0.target.distance_to(expected) < 2.0, "cardumen: la formación gira con el rumbo")
	# un pez que quedó muy atrás (p. ej. detrás de una roca) vuelve por el rastro del líder
	var tr: Array = lead._trail
	check(tr.size() >= 4, "cardumen: el líder deja rastro (%d puntos)" % tr.size())
	if tr.size() >= 4:
		m0.position = tr[0]
		m0.vel = Vector2.ZERO
		var d0: float = m0.position.distance_to(lead.position)
		var back := false
		for k in 40:
			await _wait(0.2)
			if m0.position.distance_to(lead.position) < 40.0:
				back = true
				break
		check(back, "cardumen: el rezagado alcanza al grupo (estaba a %.0f px)" % d0)
	lead.scatter(Vector2.LEFT)
	await _frames(2)
	check(lead._scatter_t > 0.0 and mates[0].target.distance_to(lead.position + mates[0].offset.rotated(lead.heading.angle())) > 2.0, "cardumen: se dispersa al asustarse")
	for c in [lead] + mates:
		c.queue_free()
	world.creatures.clear()
	# curiosa: se acerca y rodea
	var cu := _spawn_c("burbujin", Vector2(64, 0))
	await _wait(4.0)
	var dcu := cu.position.distance_to(world.player.position + Vector2(8, 8))
	check(dcu < 40.0, "curiosa: se acerca y te rodea (%.0f px)" % dcu)
	cu.queue_free()
	world.creatures.clear()
	# territorial: aviso, embestida, regreso
	Game.state["health"] = 100.0
	cheat_air = false
	var te := _spawn_c("flamaleta", Vector2(30, 0))
	var warned := false
	var charged := false
	var returned := false
	for k in 60:
		await _wait(0.05)
		warned = warned or te._warn_t > 0.0
		charged = charged or te._charging
		returned = returned or te._returning
	check(warned, "territorial: avisa antes de atacar")
	check(charged, "territorial: embiste")
	check(returned, "territorial: vuelve a su sitio")
	check(float(Game.state["health"]) < 100.0, "territorial: el golpe resta salud")
	cheat_air = true
	check(world._cause_t.size() > 0, "aviso de causa del daño mostrado")
	te.queue_free()
	world.creatures.clear()
	Game.state["health"] = 100.0
	# reacción con tinta
	var pu := _spawn_c("pulpin", Vector2(30, 0))
	var ink_script := preload("res://scripts/fx/ink.gd")
	var inks_before := world.fx_root.get_children().filter(func(n): return n.get_script() == ink_script).size()
	pu.react("ink")
	await _frames(2)
	var inks_after := world.fx_root.get_children().filter(func(n): return n.get_script() == ink_script).size()
	check(inks_after > inks_before, "pulpo: suelta tinta al asustarse")
	pu.queue_free()
	world.creatures.clear()
	# luminosa en zona oscura: se acerca a la lámpara encendida
	world.meta["dark"] = true
	Game.state["lamp_off"] = false
	var lu := _spawn_c("lumiluz", Vector2(70, 0))
	await _wait(5.0)
	var dlu := lu.position.distance_to(world.player.position + Vector2(8, 8))
	check(dlu < 50.0, "luminosa: sigue a la lámpara (%.0f px)" % dlu)
	check(lu._glow_boost > 0.3, "luminosa: brilla más cerca de la luz")
	check(float(lu.light().get("r", 0.0)) > 30.0, "luminosa: ilumina la zona oscura")
	lu.queue_free()
	world.creatures.clear()
	# paciencia: con la lámpara encendida no aparece; apagada y quieto, sí
	var pa := _spawn_c("dragon", Vector2(50, 0))
	await _wait(5.0)
	check(pa._vis < 0.1, "paciente: con la lámpara encendida no aparece")
	Game.state["lamp_off"] = true
	check(not Game.lamp_on() and Game.lamp_radius() == 0.0, "la lámpara se apaga")
	var seen := false
	for k in 40:
		await _wait(0.25)
		if pa.is_scannable():
			seen = true
			break
	check(seen, "paciente: aparece a oscuras si te quedas quieto")
	check(pa.position.distance_to(world.player.position + Vector2(8, 8)) > 20.0, "paciente: guarda distancia")
	Game.state["lamp_off"] = false
	pa.queue_free()
	world.creatures.clear()
	world.meta["dark"] = false
	# especie de evento: recorre trayectos largos
	var ev := _spawn_c("ballena", Vector2(0, 0))
	await _wait(0.5)
	check(ev.target.distance_to(ev.position) > 24.0, "evento: trayecto largo")
	ev.queue_free()
	world.creatures.clear()
	# recompensa única por especie rara
	var p0 := Game.count("perla")
	Game.register_scan("dragoncillo")
	check(Game.count("perla") == p0 + 2, "especie rara: recompensa al primer registro")
	Game.register_scan("dragoncillo")
	check(Game.count("perla") == p0 + 2, "especie rara: la recompensa no se repite")
	await _wait(1.0)
	# fotos repetidas al MISMO ejemplar no suman (antes: registro 2, 3, 4… sin fin)
	for c in world.creatures:
		if is_instance_valid(c):
			c.queue_free()
	world.creatures.clear()
	world.player.facing = "right"
	var e1 := _spawn_c("estrellon", Vector2(18, -4))
	for k in 5:
		await world.try_scan()
		await _wait(0.3)
	var sc1 := int(Game.state["species"].get("estrellon", {}).get("scans", 0))
	check(Game.species_known("estrellon") and sc1 == 1, "foto: el mismo ejemplar cuenta una sola vez (%d)" % sc1)
	e1.queue_free()
	world.creatures.clear()
	for k in 4:
		var ek := _spawn_c("estrellon", Vector2(18, -4))
		await world.try_scan()
		await _wait(0.3)
		ek.queue_free()
		world.creatures.clear()
	var sc2 := int(Game.state["species"]["estrellon"]["scans"])
	check(sc2 == Game.SCANS_FOR_BEHAVIOR, "foto: ejemplares distintos suman hasta el tope (%d)" % sc2)
	Game.state["species"]["estrellon"]["scans"] = 57
	Game.state["version"] = 3
	Game.migrate_state()
	check(int(Game.state["species"]["estrellon"]["scans"]) == Game.SCANS_FOR_BEHAVIOR, "partida vieja: contador inflado se recorta")


# ------------------------------------------------------------------ exploración (F5)
func _marker_for(pred: Callable) -> String:
	for k in world.meta.get("markers", {}).keys():
		if pred.call(world.meta["markers"][k]):
			return k
	return ""


func _start_at(map_id: String, flags: Array) -> void:
	Game.new_game("Bot")
	for f in flags:
		Game.state["flags"][f] = true
	for it in ["camara", "lampara", "sonar", "traje_basico", "tanque_basico"]:
		Game.give(it, 1, true)
	Game.state["map"] = map_id
	var ent: Vector2i = Vector2i(-1, -1)
	var mp: Dictionary = Data.get_map(map_id)
	for y in mp["h"]:
		for x in mp["w"]:
			var mk: Dictionary = mp["meta"].get("markers", {}).get(mp["rows"][y][x], {})
			if mk.get("kind", "") == "warp" and ent.x < 0:
				ent = Vector2i(x, y)
	Game.state["x"] = ent.x
	Game.state["y"] = ent.y + 1
	if main.world:
		main.world.queue_free()
	main.world = World.new()
	main.add_child(main.world)
	main.world.start(false)
	world = main.world
	await _frames(30)
	await pump(20.0)
	build_graph()


func run_explore() -> void:
	cheat_air = true
	var base_flags := ["pro_llegada", "pro_reunion", "pro_salida", "pro_tutorial_luma", "pro_senal", "pro_regreso", "equipo_listo"]
	await _start_at("luma", base_flags)
	# bitácora: se lee, cuenta una vez e inicia la misión
	var lg := _marker_for(func(m): return m.get("d", "") == "bitacora_1")
	check(lg != "", "luma tiene bitácora")
	await interact_marker(lg)
	await pump(20.0)
	check(int(Game.get_var("bitacoras", 0)) == 1, "bitácora leída y contada")
	check(Game.quest_state("s_bitacoras") == "active", "misión de bitácoras iniciada")
	await interact_marker(lg)
	await pump(20.0)
	check(int(Game.get_var("bitacoras", 0)) == 1, "releer no cuenta dos veces")
	# piedras resonantes con el sonar real
	var gate: Array = world.meta["gates"]["luma"]
	for i in [1, 2, 3]:
		var st := _marker_for(func(m): return m.get("id", "") == "eco_luma_%d" % i)
		var t := find_marker(st)
		check(await approach(t), "llegar a la piedra %d" % i)
		await _frames(10)
		world._sonar_cd = 0.0
		await tap("sonar")
		await pump(20.0)
		check(Game.flag("eco_luma_%d" % i), "la piedra %d responde al sonar" % i)
	check(Game.state["opened"].has(world._key(Vector2i(gate[0], gate[1]))), "las tres piedras abren la roca agrietada")
	check(world.tile_walkable(Vector2i(gate[0], gate[1])), "la entrada de la cámara es transitable")
	var chest := _marker_for(func(m): return m.get("id", "") == "luma_camara")
	var n0 := Game.count("capsula_o2")
	await interact_marker(chest)
	await pump(20.0)
	check(Game.count("capsula_o2") >= n0 + 3, "cofre de la cámara secreta abierto")
	# escondite revelado por sonar
	var hid := _marker_for(func(m): return m.get("id", "") == "luma_escondite2")
	var ht := find_marker(hid)
	check(await approach(ht), "llegar al escondite")
	world._sonar_cd = 0.0
	await tap("sonar")
	await pump(10.0)
	var p0 := Game.count("perla")
	await face_and_a(ht)
	await pump(10.0)
	check(Game.count("perla") >= p0 + 2, "escondite revelado y recogido")
	# eventos ambientales
	var o2 := Game.o2_max() * 0.5
	cheat_air = false
	Game.state["o2"] = o2
	world.run_ambient_event({"type": "bubbles"})
	check(float(Game.state["o2"]) > o2, "columna de burbujas recupera O2")
	cheat_air = true
	var nc := world.creatures.size()
	world.run_ambient_event({"type": "school_pass", "s": "rayaluz", "n": 5})
	check(world.creatures.size() >= nc + 3, "pasa un cardumen fotografiable")
	var az := Game.count("azufre")
	world.run_ambient_event({"type": "tremor", "item": "azufre"})
	check(Game.count("azufre") == az + 1, "el temblor desprende material")
	# carta regional: zona nueva y zona bloqueada por equipo
	var ms = load("res://scripts/ui/map_screen.gd").new()
	world.ui.add_child(ms)
	await _frames(3)
	check(ms._region_state("luma") == "visited", "carta: Luma visitada")
	var reqs: Array = ms._requirements("borde")
	check(reqs.size() > 0 and not reqs[0][1], "carta: el Borde exige traje que aún no tienes")
	ms.close()
	await _frames(3)
	# paso con corriente: sin botas te empuja fuera; con botas entras
	await _start_at("bosque", base_flags + ["c2_inicio", "c2_mara"])
	var sec: Dictionary = world.meta["secrets"][0]
	var e := Vector2i(sec["entrance"][0], sec["entrance"][1])
	var cur := world.current_dir(e)
	check(cur != "", "la cámara del bosque tiene una corriente en la entrada")
	var outside: Vector2i = e + Game.DIRS[cur]
	world.player.place(outside, "down")
	var into: String = {"left": "right", "right": "left", "up": "down", "down": "up"}[cur]
	await _frames(5)
	world.player.step(into, 0.2)
	await _frames(40)
	check(world.player.tile == outside, "sin botas la corriente te devuelve (%s)" % str(world.player.tile))
	Game.give("botas_anclaje", 1, true)
	world.player.step(into, 0.2)
	await _frames(30)
	world.player.step(into, 0.2)
	await _frames(30)
	check(world.player.tile == e + Game.DIRS[into], "con botas entras en la cámara (%s)" % str(world.player.tile))
	# entrega de bitácoras a Elías (la misión sigue activa tras cambiar de mapa)
	if Game.quest_state("s_bitacoras") == "":
		Game.start_quest("s_bitacoras")
	Game.set_var("bitacoras", 8)
	Game.check_quests()
	check(Game.quest_step("s_bitacoras") >= 1, "8 bitácoras completan el primer paso")
	var pr := Game.count("perla")
	world.director.play_dialogue("s_bitacoras_entrega")
	await pump(30.0)
	check(Game.quest_state("s_bitacoras") == "done", "Elías recibe las bitácoras")
	check(Game.has_item("doc_bitacoras") and Game.count("perla") == pr + 4, "recompensa de bitácoras")
	# formato de variables en textos
	check(Game.format_text("{bitacoras}/8") == "8/8", "las variables se muestran en los textos")
	await test_survival_craft()
	await test_blocked_current()


## Corriente que lleva a una salida cerrada (Luma → Bosque antes del cap. 2): el jugador debía
## quedar atrapado (aviso, paso atrás sobre la corriente, la corriente lo devuelve, otra vez…).
func test_blocked_current() -> void:
	await _start_at("luma", ["pro_llegada", "pro_reunion", "pro_salida", "pro_tutorial_luma", "pro_senal", "pro_regreso", "equipo_listo"])
	Game.take("botas_anclaje", Game.count("botas_anclaje"))
	check(not Game.flag("c2_inicio") and not Game.has_anchor_boots(), "corriente: salida al bosque aún cerrada, sin botas")
	world.load_map("luma", Vector2i(37, 16), "right")
	await _frames(10)
	await tap("right")  # entra en la corriente '>' que empuja hacia la salida
	var shown := 0
	var t0 := Time.get_ticks_msec()
	while Time.get_ticks_msec() - t0 < 12000:
		if world.director.busy:
			shown += 1
			await pump(10.0)
		elif shown > 0:
			await tap("left")  # como la persona: intenta alejarse de la salida
		await _frames(5)
	# dejar que termine el paso en curso (una corriente corta de la fila 17 lleva a agua quieta)
	for i in 60:
		if not world.player.moving and world.current_dir(world.player.tile) == "":
			break
		await _frames(5)
	note("aviso mostrado %d veces; jugador en %s" % [shown, world.player.tile])
	check(shown >= 1, "corriente: aparece el aviso de no alejarse")
	check(shown <= 1, "corriente: el aviso no se repite en bucle")
	check(world.map_id == "luma" and world.current_dir(world.player.tile) == "", "corriente: el jugador queda en agua quieta")
	check(not world.director.busy and world.player.tile.x < 41, "corriente: el jugador se aleja de la salida")


## F6: avisos de supervivencia con causa y consejo, requisitos de equipo explicados y
## banco de trabajo (confirmación, faltantes, comparación y equipar).
func test_survival_craft() -> void:
	await _start_at("luma", ["pro_salida"])
	cheat_air = false
	world._explain_requirement("presion", Data.get_map("borde")["meta"])
	var txt := Game.format_text(str(Data.dialogues["sys_presion"][0]["text"]))
	check(txt.find("Traje") >= 0 and txt.find("{") < 0, "aviso de presión nombra la pieza: " + txt.substr(0, 70))
	check(str(Game.get_var("_req_como", "")).find("fabricarlo") >= 0, "explica cómo conseguirla")
	check(world.vents.size() > 0, "Luma tiene respiraderos registrados")
	var adv: String = world.o2_advice()
	check(adv.find("Respiradero a") >= 0 or adv.find("Quédate") >= 0, "consejo de O2: " + adv)
	Game.state["o2"] = Game.o2_max() * 0.2
	await _frames(10)
	check(world._o2_warn == 1, "O2 bajo activa el aviso")
	Game.state["o2"] = 0.0
	var hp := float(Game.state["health"])
	await _wait(1.0)
	check(float(Game.state["health"]) < hp, "sin O2 se pierde salud")
	check(world._cause_t.keys().any(func(k): return str(k).begins_with("¡Sin oxígeno!")), "se explica la causa del daño")
	Game.state["o2"] = Game.o2_max()
	Game.state["health"] = 20.0
	await _frames(10)
	check(world._hp_warned, "salud baja avisa con latido y consejo")
	Game.state["health"] = 100.0
	cheat_air = true
	await pump(5.0)
	# banco de trabajo
	for r in ["capsula_o2", "traje_reforzado"]:
		Game.state["recipes"].append(r)
		for it in Data.recipes[r]["in"].keys():
			Game.give(it, int(Data.recipes[r]["in"][it]), true)
	Game.state["vars"]["_gear_blocked_borde"] = 1
	var cs = load("res://scripts/ui/craft_screen.gd").new()
	cs.world = world
	world.ui.add_child(cs)
	await _frames(15)
	check(cs._ids.size() >= 2, "el banco lista las recetas aprendidas")
	cs.list.index = cs._ids.find("capsula_o2")
	cs._upd()
	var caps := Game.count("capsula_o2")
	await tap("a")
	check(cs._state == "confirm" and Game.count("capsula_o2") == caps, "pide confirmación antes de fabricar")
	await tap("a")
	await _frames(3)
	check(Game.count("capsula_o2") > caps, "fabricar tras confirmar")
	cs.list.index = cs._ids.find("traje_reforzado")
	cs._upd()
	check(cs.desc.text.find("Presión") >= 0, "compara con el traje actual")
	await shot("banco_comparacion")
	await tap("a")
	await tap("a")
	await _frames(3)
	check(cs._state == "equip", "ofrece equipar la pieza nueva")
	await tap("a")
	await _frames(3)
	check(Game.equipped("suit") == "traje_reforzado", "equipar desde el banco")
	check(not Game.state["vars"].has("_gear_blocked_borde") == world.gear_ok(Data.get_map("borde")["meta"]), "avisa cuando el equipo abre una zona antes bloqueada")
	cs.list.index = 0
	await tap("right")
	await _frames(3)
	check(cs._tab == 1 and cs._ids.size() >= 1, "pestañas por categoría")
	Game.state["inventory"].clear()
	cs._fill()
	cs.list.index = maxi(0, cs._ids.find("capsula_o2"))
	cs._upd()
	await shot("banco_faltantes")
	check(cs.desc.text.find("Falta") >= 0, "indica materiales faltantes y dónde conseguirlos: " + cs.desc.text.substr(0, 80))
	cs.close()
	await _frames(3)


# ------------------------------------------------------------------ finales (F7)
const STORY_DONE := ["pro_llegada", "pro_reunion", "pro_salida", "pro_tutorial_luma", "pro_senal", "pro_regreso",
	"equipo_listo", "c1_inicio", "c1_completo", "c2_inicio", "c3_llegada", "c3_registro", "c4_sena", "c4_completo",
	"conducto_reparado", "eco_contacto", "c6_completo", "final_hecho", "sonar_res_dado"]


func _start_ending(e: String, map_id: String) -> void:
	await _start_at(map_id, STORY_DONE)
	Game.state["ending"] = e
	Game.give("botas_anclaje", 1, true)
	world.load_map(map_id, world.player.tile, "down")
	await _frames(10)


func _talk_first(ch: String) -> String:
	for n in world.npcs.values():
		if n.char_id == ch:
			return n.dialogue_id()
	return ""


func _talk_prop(d_anchor: String) -> String:
	for p in world.props:
		for opt in p.def.get("talk", []):
			if str(opt.get("d", "")) == d_anchor:
				for o in p.def["talk"]:
					if Game.eval_cond(str(o.get("if", ""))):
						return str(o.get("d", ""))
	return ""


func _visitors_here() -> Array:
	return world.creatures.filter(func(c): return is_instance_valid(c) and c.has_meta("visitor"))


func run_endings() -> void:
	cheat_air = true
	# --- A: rutas restauradas, especies viajeras, charlas
	await _start_ending("A", "luma")
	var lane: Array = Data.get_map("luma")["meta"]["ending_rows"]["A"]
	var p0: Array = lane[0]
	check(world.rows[int(p0[1])][int(p0[0])] == str(p0[2]), "A: la ruta de la red aparece en Luma")
	var tint: Array = Data.get_map("luma")["meta"]["ending_tint"]["A"]
	check(world.canvas_mod.color.is_equal_approx(Color(tint[0], tint[1], tint[2])), "A: el agua cambia de tono")
	var vis := _visitors_here()
	check(vis.size() > 0, "A: hay especies viajeras en Luma (%d)" % vis.size())
	if vis.size() > 0:
		world._note_visitor(vis[0])
		world._note_visitor(vis[0])
		check(int(Game.get_var("visitantes", 0)) == 1, "A: una viajera cuenta una sola vez")
	world.run_ambient_event({"type": "recovery", "s": "tortuluma", "n": 2, "visitor": true})
	check(_visitors_here().size() > vis.size(), "A: llegan criaturas por la ruta restaurada")
	Game.start_quest("e_visitantes")
	Game.set_var("visitantes", 3)
	Game.check_quests()
	check(Game.quest_step("e_visitantes") == 1, "A: 3 viajeras completan el primer paso")
	await _start_ending("A", "pelagia")
	Game.start_quest("e_visitantes")
	Game.set_var("visitantes", 3)
	Game.check_quests()
	check(_talk_first("nara") == "nara_tf", "A: Nara comenta el final")
	world.director.play_dialogue("nara_tf")
	await pump(15.0)
	check(Game.flag("nara_tf") and _talk_first("nara") == "nara_final", "A: el tema se ve una vez y vuelve la charla final")
	check(_talk_first("iris") == "iris_tf", "A: Iris tiene tema propio del final")
	Game.state["flags"]["iris_tf"] = true
	check(_talk_first("iris") == "e_visitantes_entrega", "A: Iris recibe el informe de viajeras")
	world.director.play_dialogue("e_visitantes_entrega")
	await pump(15.0)
	check(Game.quest_state("e_visitantes") == "done", "A: misión de viajeras completa")
	# --- B: balizas de supervisión y Ruy
	await _start_ending("B", "cuevas")
	var beacon = null
	for p in world.props:
		if str(p.def.get("d", "")) == "b_baliza_cuevas":
			beacon = p
	check(beacon != null, "B: baliza de supervisión en las cuevas")
	world.director.play_dialogue("b_baliza_cuevas")
	await pump(15.0)
	check(int(Game.get_var("balizas_sup", 0)) == 1 and Game.quest_state("e_balizas") == "active", "B: revisar una baliza cuenta y abre la misión")
	world.director.play_dialogue("b_baliza_cuevas")
	await pump(15.0)
	check(int(Game.get_var("balizas_sup", 0)) == 1, "B: revisar dos veces no cuenta doble")
	await _start_ending("B", "borde")
	check(world.npcs.has("tecnico"), "B: Ruy coordina desde el Borde azul")
	await _start_ending("B", "refugio")
	check(not world.npcs.has("tecnico"), "B: Ruy ya no está en el refugio")
	await _start_ending("A", "cuevas")
	var bc := 0
	for p in world.props:
		if str(p.def.get("d", "")).begins_with("b_baliza") and p.is_visible_now():
			bc += 1
	check(bc == 0, "A: sin balizas de supervisión (sólo existen en B)")
	# --- C: corrientes naturales, fenómenos, ECO
	await _start_ending("C", "ciudad")
	var arrows := 0
	for r in world.rows:
		for c in ["^", "v", "<", ">"]:
			arrows += r.count(c)
	check(arrows <= 1, "C: se apagan las corrientes de la red en la ciudad (%d)" % arrows)
	var before := int(Game.get_var("fenomenos", 0))
	for i in world._event_t.size():
		world._event_t[i] = 0.0
	world._ambient_events(0.01)
	await _frames(5)
	check(int(Game.get_var("fenomenos", 0)) > before, "C: los fenómenos naturales se registran")
	await _start_ending("C", "luma")
	var lc: Array = Data.get_map("luma")["meta"]["ending_rows"]["C"]
	var la: Array = Data.get_map("luma")["meta"]["ending_rows"]["A"]
	check(str(lc[0][2]) != str(la[0][2]), "C: la ruta empuja al revés que en A")
	check(_visitors_here().any(func(c): return c.species == "lumiluz"), "C: aparece una especie inesperada en Luma")
	Game.give("botas_anclaje", 1, true)
	world.run_ambient_event({"type": "current_shift"})
	await _frames(20)
	check(world.player.tile.x >= 0, "C: el cambio de corriente no rompe el control")
	await _start_ending("C", "borde")
	check(_talk_prop("eco_final") == "eco_final", "C: el terminal de ECO responde al final")
	await _start_ending("C", "pelagia")
	Game.start_quest("e_fenomenos")
	Game.set_var("fenomenos", 4)
	Game.check_quests()
	Game.state["flags"]["orin_t2"] = true
	check(_talk_first("orin") == "orin_tf", "C: Orin tiene tema propio")
	Game.state["flags"]["orin_tf"] = true
	check(_talk_first("orin") == "e_fenomenos_entrega", "C: Orin recibe el registro")
	world.director.play_dialogue("e_fenomenos_entrega")
	await pump(15.0)
	check(Game.quest_state("e_fenomenos") == "done", "C: misión de fenómenos completa")
	# --- elecciones y charlas a mitad de historia
	await _start_at("pelagia", ["pro_llegada", "pro_reunion", "pro_salida", "pro_regreso", "equipo_listo", "c1_inicio", "c1_completo", "c2_inicio", "c1_pregunta_peligro"])
	Game.state["quests"]["c2_bosque"] = {"state": "done", "step": 9}
	check(_talk_first("nara") == "nara_t1", "charla de Nara recuerda tu pregunta")
	var steps: Array = Data.dialogues["nara_t1"]
	check(JSON.stringify(steps).find("peligroso") >= 0, "la charla reacciona a la elección de c1")
	Game.state["flags"]["c4_completo"] = true
	Game.state["flags"]["sena_directo"] = true
	world.director.play_dialogue("sena_t1")
	var caps := Game.count("capsula_o2")
	await pump(15.0)
	check(Game.count("capsula_o2") == caps + 3, "la elección con Sena cambia su recompensa")
	# --- migración: partida v2 terminada en C recibe su misión de posfinal
	Game.state["version"] = 2
	Game.state["ending"] = "C"
	Game.state["quests"].erase("e_fenomenos")
	Game.migrate_state()
	check(Game.quest_state("e_fenomenos") == "active", "migración v2→v3 da la misión del final")
	# 30 especies en todos los finales: validado por tools/validate.py (40/40 por final)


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


# ------------------------------------------------------------------ arpón y centinelas
## Casillas en línea recta (misma fila o columna) con el objetivo, a distancia entre rmin y rmax,
## libres y con la línea despejada hasta él.
func _line_spots(target: Vector2i, rmin: int, rmax: int, area := Rect2i()) -> Array:
	var out := []
	for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
		for r in range(1, rmax + 1):
			var t: Vector2i = target + d * r
			if not world.tile_walkable(t):
				break
			if r < rmin:
				continue
			if area.size.x > 0 and not area.has_point(t):
				break
			if world.is_passable(t, world.player) and world.current_dir(t) == "":
				out.append(t)
	return out


func _boss_tile(s: Sentinel) -> Vector2i:
	return Vector2i(floori(s.position.x / 16.0), floori(s.position.y / 16.0))


## Paso de una casilla con la misma entrada que un jugador (mantener la dirección).
func _step(d: String) -> void:
	var t0: Vector2i = world.player.tile
	Input.action_press(d)
	var n := 0
	while not world.player.moving and n < 14:
		await _frames(1)
		n += 1
	Input.action_release(d)
	n = 0
	while world.player.moving and n < 40:
		await _frames(1)
		n += 1
	if world.player.tile == t0:
		await _frames(2)


## ¿Viene una descarga hacia el jugador? Devuelve hacia dónde apartarse ("" si no hace falta).
func _dodge_dir(area: Rect2i, s: Sentinel) -> String:
	var pc: Vector2 = world.player.position + Vector2(8, 8)
	var threat: Node2D = null
	var best := INF
	for o in world.fx_root.get_children():
		if not ("vel" in o and o.has_method("fizzle")) or o._dying > 0.0:
			continue
		var rel: Vector2 = pc - o.position
		if rel.length() > 54.0 or o.vel.dot(rel) <= 0.0:
			continue
		var side: float = absf(o.vel.normalized().cross(rel))
		if side < 10.0 and rel.length() < best:
			best = rel.length()
			threat = o
	if threat == null:
		return ""
	var v: Vector2 = threat.vel.normalized()
	var opts := ["left", "right"] if absf(v.y) > absf(v.x) else ["up", "down"]
	var away: Vector2 = pc - s.position
	opts.sort_custom(func(a, b): return Vector2(Game.DIRS[a]).dot(away) > Vector2(Game.DIRS[b]).dot(away))
	for d in opts:
		var t: Vector2i = world.player.tile + Game.DIRS[d]
		if world.is_passable(t, world.player) and area.has_point(t) and world.current_dir(t) == "":
			return d
	return ""


## Pelea contra el centinela activo con las mismas entradas que un jugador: esquiva descargas,
## apaga el escudo con el sonar, se alinea con la máquina y dispara el arpón.
func fight_boss(max_s := 180.0) -> bool:
	var t0 := Time.get_ticks_msec()
	var hp_prev := float(Game.state["health"])
	var area := Rect2i()
	while (Time.get_ticks_msec() - t0) / 1000.0 < max_s:
		var hp_now := float(Game.state["health"])
		if hp_now < hp_prev - 0.5:
			boss_hits += 1
		hp_prev = hp_now
		if world.director.busy or world.dialogue.is_open() or world.transitioning:
			await pump(40.0)
			if world.sentinels.is_empty():
				return true
			continue
		if world.sentinels.is_empty():
			await _frames(10)
			if world.director.busy:
				await pump(40.0)
			note("DBG fin pelea: tile=%s area=%s hp=%.0f t=%.1fs" % [world.player.tile, area, float(Game.state["health"]), (Time.get_ticks_msec() - t0) / 1000.0])
			return true
		var s: Sentinel = world.sentinels[0]
		if not is_instance_valid(s):
			await _frames(5)
			continue
		var a: Array = world._boss_def.get("area", [0, 0, 0, 0])
		area = Rect2i(int(a[0]), int(a[1]), int(a[2]), int(a[3]))
		if s.state in ["down", "gone", "intro"] or world.player.moving:
			await _frames(1)
			continue
		var dodge := _dodge_dir(area, s)
		if dodge != "":
			await _step(dodge)
			continue
		var pc: Vector2 = world.player.position + Vector2(8, 8)
		if s.shielded and pc.distance_to(s.position) < 100.0 and world._sonar_cd <= 0.0:
			await tap("sonar")
			await _frames(3)
			continue
		var bt := _boss_tile(s)
		var spots := _line_spots(bt, 2, 5, area)
		if world.player.tile in spots:
			var d := dir_of(bt - world.player.tile)
			if world.player.facing != d:
				await tap(d)
				await _frames(2)
			if not s.shielded:
				await tap("fire")
			await _frames(2)
			continue
		var path := path_to(spots) if not spots.is_empty() else []
		if path.size() > 0 and area.has_point(path[0]):
			await _step(dir_of(path[0] - world.player.tile))
		else:
			await _frames(4)
	note("la pelea agotó el tiempo")
	return false


## Entra a la arena del centinela indicado, pasa la presentación y pelea.
func boss_fight(id: String) -> bool:
	var bs: Dictionary = {}
	for b in world.meta.get("bosses", []):
		if b["id"] == id:
			bs = b
	if bs.is_empty():
		note("no hay centinela " + id + " en " + world.map_id)
		return false
	var a: Array = bs["area"]
	var area := Rect2i(int(a[0]), int(a[1]), int(a[2]), int(a[3]))
	var goals := []
	for y in range(area.position.y, area.end.y):
		for x in range(area.position.x, area.end.x):
			var t := Vector2i(x, y)
			if world.is_passable(t, world.player) and world.char_at(t) != "0":
				goals.append(t)
	var path := path_to(goals)
	if path.is_empty():
		note("no hay camino a la arena de " + id)
		return false
	await walk_path(path)
	await pump(40.0)
	if world.sentinels.is_empty() and not Game.flag(id):
		note("el centinela %s no apareció (cond=%s)" % [id, Game.eval_cond(str(bs.get("if", "")))])
		return false
	var won := await fight_boss()
	await pump(40.0)
	return won and Game.flag(id)


func run_boss() -> void:
	cheat_air = true
	cheat_hp = false
	# ---------------- estación olvidada: arpón y centinela 1
	await _start_at("olvidada", ["pro_llegada", "pro_reunion", "pro_salida", "pro_tutorial_luma", "pro_senal",
		"equipo_listo", "c3_llegada", "c3_compuerta"])
	for q in ["p_senal", "c1_balizas", "c2_bosque"]:
		Game.complete_quest(q)
	Game.start_quest("c3_estacion")
	world.load_map("olvidada", Vector2i(20, 12), "down")
	await _frames(20)
	await pump(10.0)
	# el registro de la terminal entrega el arpón
	await interact_marker("T")
	await pump(60.0)
	check(Game.has_item("arpon"), "arpón recibido en la estación olvidada")
	check(Game.quest_state("c3_estacion") == "active" and Game.quest_step("c3_estacion") == 2, "c3 sigue activa: falta la unidad de contención")
	check(not Game.eval_cond(str(world.meta["markers"]["K"]["req"])), "el pasaje a las cuevas sigue cerrado")
	check(world.can_fire(), "se puede disparar bajo el agua")
	# disparo: sale, llega a un muro y vuelve
	await walk_to(Vector2i(20, 12))
	await tap("left")
	await _frames(4)
	await tap("fire")
	await _frames(6)
	check(world._harpoon != null, "el arpón sale disparado")
	await _wait(1.4)
	check(world._harpoon == null, "el arpón vuelve con el cable")
	# a las criaturas no les hace daño: se asustan
	world._harpoon_cd = 0.0
	var c := _spawn_c("babosin", Vector2(-40, 0))
	# la criatura aparece con un fundido: el arpón la ignora mientras es casi transparente
	var fw := 0
	while c.modulate.a < 0.9 and fw < 120:
		await _frames(1)
		fw += 1
	# las criaturas salvajes de la zona pueden cruzarse antes; se apartan solo para esta prueba
	var aside := []
	for o in world.creatures:
		if o != c and is_instance_valid(o) and o.visible and o.center().distance_to(world.player.position + Vector2(8, 8)) < 96.0:
			o.visible = false
			aside.append(o)
	c.position = world.player.position + Vector2(8 - 40, 8)
	await tap("fire")
	await _wait(0.5)
	for o in aside:
		if is_instance_valid(o):
			o.visible = true
	check(is_instance_valid(c) and c in world.creatures, "el arpón no lastima a la criatura")
	check(is_instance_valid(c) and c._startle_t > 0.0, "la criatura se asusta y se aparta (apartadas: %d)" % aside.size())
	await _wait(0.8)
	# engancha un recurso suelto a distancia
	var item_p: Prop = null
	var spots := []
	for p in world.props:
		if p.kind == "item" and p.visible and not p.is_done():
			spots = _line_spots(p.tile, 2, 5)
			if not spots.is_empty():
				item_p = p
				break
	check(item_p != null, "hay un recurso suelto para enganchar")
	if item_p:
		var it: String = item_p.def.get("item", "")
		var n0 := Game.count(it)
		await walk_to(path_to(spots)[-1] if path_to(spots).size() > 0 else world.player.tile)
		await settle()
		var d := dir_of(item_p.tile - world.player.tile)
		await tap(d)
		await _frames(4)
		# una criatura que deambula puede cruzarse en la línea: el arpón la asusta y vuelve
		# (es lo esperado), así que se reintenta hasta 3 veces informando qué lo frenó
		for intento in 3:
			while world._harpoon != null:
				await _frames(2)
			world._harpoon_cd = 0.0
			var hp0: int = int(Game.state["stats"].get("harpoons", 0))
			await tap("fire")
			var fired: bool = int(Game.state["stats"].get("harpoons", 0)) > hp0
			await _wait(1.2)
			await pump(10.0)
			if Game.count(it) > n0 or item_p.is_done():
				break
			var near := []
			for cr in world.creatures:
				if is_instance_valid(cr) and cr.center().distance_to(world.player.position + Vector2(8, 8)) < 112.0:
					near.append("%s@%s a=%.1f" % [cr.species, Vector2i(cr.center() / 16.0), cr.modulate.a])
			note("    el arpón no enganchó en el intento %d (disparó: %s): jugador %s mirando %s, recurso %s, cd %.2f, criaturas %s" % [
				intento + 1, fired, world.player.tile, world.player.facing, item_p.tile, world._harpoon_cd, near])
		check(Game.count(it) > n0, "el arpón trae el recurso (%s %d -> %d)" % [it, n0, Game.count(it)])
	# centinela 1: aparece al entrar a su arena
	await walk_to(Vector2i(33, 12))
	await walk_to(Vector2i(33, 14))
	await pump(40.0)
	check(world.sentinels.size() == 1, "aparece el centinela de mantenimiento")
	check(world.hud.boss_box.visible, "barra de vida del centinela visible")
	# un golpe en el borde de la arena no te empuja afuera (eso reiniciaría la pelea)
	var edge: Vector2i = world.player.tile
	world._hurt_cd = 0.0
	world.hurt_player(1.0, world.player.position + Vector2(8, 8 + 16), "prueba")
	await _frames(20)
	check(world.player.tile == edge and world.sentinels.size() == 1,
		"un golpe en el borde no te saca de la arena (%s -> %s)" % [edge, world.player.tile])
	world._hurt_cd = 0.0
	# salir de la arena lo repara y lo devuelve a su puesto
	await walk_to(Vector2i(33, 12))
	await _frames(10)
	check(world.sentinels.is_empty() and not world.hud.boss_box.visible, "al salir de la arena el centinela se retira")
	Game.state["health"] = 100.0
	boss_hits = 0
	var won := await boss_fight("centinela_1")
	check(won, "el bot desactiva el centinela de mantenimiento (golpes recibidos: %d, salud %.0f)" % [boss_hits, float(Game.state["health"])])
	check(Game.quest_state("c3_estacion") == "done" and Game.quest_state("c4_ciudad") == "active", "c3 completa y c4 activa")
	check(Game.state["recipes"].has("arpon_electrico"), "receta del arpón eléctrico")
	check(Game.eval_cond(str(world.meta["markers"]["K"]["req"])), "el pasaje a las cuevas se abre")
	check(int(Game.state["stats"].get("sentinels", 0)) == 1, "estadística de centinelas")
	# vuelve a pisar la arena: ya no aparece
	await walk_to(Vector2i(33, 15))
	await _frames(20)
	check(world.sentinels.is_empty(), "el centinela desactivado no vuelve")
	# ---------------- la fosa: centinela abisal (escudo) con el arpón básico
	cheat_hp = true
	Game.state["flags"]["c6_completo"] = false
	for q in ["c3_estacion", "c4_ciudad", "c5_borde"]:
		Game.complete_quest(q)
	Game.start_quest("c6_memoria")
	for it in ["traje_abisal", "tanque_abisal", "modulo_termico", "botas_anclaje"]:
		Game.give(it, 1, true)
	Game.equip("traje_abisal")
	Game.equip("tanque_abisal")
	world.load_map("fosa", Vector2i(8, 14), "down")
	await _frames(20)
	await pump(10.0)
	build_graph()
	cheat_hp = false
	Game.state["health"] = 100.0
	boss_hits = 0
	# el escudo desvía el arpón
	await walk_to(Vector2i(8, 19))
	await walk_to(Vector2i(8, 22))
	await pump(40.0)
	check(world.sentinels.size() == 1 and world.sentinels[0].shielded, "aparece el centinela abisal con escudo")
	if world.sentinels.size() == 1:
		var s2: Sentinel = world.sentinels[0]
		var hp0 := s2.hp
		s2.harpoon_hit(1, false)
		check(s2.hp == hp0, "con escudo el arpón no le hace daño")
		s2.sonar_pulse(s2.position)
		check(not s2.shielded, "el pulso de sonar apaga el escudo")
		s2.harpoon_hit(1, false)
		check(s2.hp == hp0 - 1, "sin escudo el arpón le hace daño")
	won = await fight_boss()
	await pump(40.0)
	check(won and Game.flag("centinela_2"), "el bot desactiva el centinela abisal (golpes recibidos: %d, salud %.0f)" % [boss_hits, float(Game.state["health"])])
	await interact_marker("N")
	await pump(40.0)
	check(Game.flag("nodo_3"), "el nodo de la fosa se activa después")
	# ---------------- centinela del núcleo con el arpón eléctrico (dos fases)
	cheat_hp = true
	Game.give("arpon_electrico", 1, true)
	Game.complete_quest("c6_memoria")
	Game.state["flags"]["c6_completo"] = true
	Game.start_quest("final")
	var zreq: String = str(world.meta["markers"]["Z"]["req"])
	check(not Game.eval_cond(zreq), "la compuerta del núcleo sigue cerrada con el centinela")
	cheat_hp = false
	Game.state["health"] = 100.0
	boss_hits = 0
	# las lambdas capturan locales por valor: usar un arreglo compartido
	var phase2 := [false]
	var watcher := func():
		for s3 in world.sentinels:
			if is_instance_valid(s3) and s3.phase == 2:
				phase2[0] = true
	get_tree().process_frame.connect(watcher)
	won = await boss_fight("centinela_3")
	get_tree().process_frame.disconnect(watcher)
	check(won, "el bot desactiva el centinela del núcleo (golpes recibidos: %d, salud %.0f)" % [boss_hits, float(Game.state["health"])])
	check(phase2[0], "el centinela del núcleo pasa a su segunda fase")
	check(Game.eval_cond(zreq), "la compuerta del núcleo se abre")
	cheat_hp = true
	await goto_map("nucleo")
	await pump(60.0)
	check(Game.flag("final_llegada"), "llegada al núcleo después del centinela")
	# ---------------- partidas guardadas anteriores
	Game.new_game("Bot")
	Game.state["version"] = 4
	Game.state["flags"]["c3_registro"] = true
	Game.state["visited_maps"].append("cuevas")
	Game.state["stats"].erase("sentinels")
	Game.migrate_state()
	check(Game.has_item("arpon") and Game.flag("centinela_1") and Game.state["recipes"].has("arpon_electrico"),
		"una partida v4 ya pasada la estación recibe el arpón y no queda trabada")


# ------------------------------------------------------------------ guion del prólogo
## Tomi acompaña la primera inmersión: no va pegado, no se pierde y se detiene a una casilla libre.
func test_follower() -> void:
	check(world.follower != null and world.follower.char_id == "tomi", "Tomi acompaña la primera inmersión")
	if world.follower == null:
		return
	var goals := []
	var pt: Vector2i = world.player.tile
	for y in world.mh:
		for x in world.mw:
			var t := Vector2i(x, y)
			var md := absi(x - pt.x) + absi(y - pt.y)
			if md >= 7 and md <= 9 and world.is_passable(t, world.player) and world.char_at(t) == ".":
				goals.append(t)
	var path := path_to(goals)
	if path.is_empty():
		note("sin camino para probar al acompañante")
		return
	var stats := {"max": 0, "glued": 0, "frames": 0, "on_player": 0}
	var watcher := func():
		var f = world.follower
		if f == null or not is_instance_valid(f):
			return
		var dd: int = absi(f.tile.x - world.player.tile.x) + absi(f.tile.y - world.player.tile.y)
		stats["max"] = maxi(int(stats["max"]), dd)
		stats["frames"] = int(stats["frames"]) + 1
		if dd <= 1:
			stats["glued"] = int(stats["glued"]) + 1
		if dd == 0:
			stats["on_player"] = int(stats["on_player"]) + 1
	get_tree().process_frame.connect(watcher)
	await walk_path(path)
	await pump(2.0)
	get_tree().process_frame.disconnect(watcher)
	var f2 = world.follower
	var rest: int = absi(f2.tile.x - world.player.tile.x) + absi(f2.tile.y - world.player.tile.y)
	note("acompañante: distancia máx %d, pegado %d de %d cuadros, en reposo a %d" % [stats["max"], stats["glued"], stats["frames"], rest])
	check(rest == 2, "en reposo queda a dos casillas (una libre entre los dos)")
	check(int(stats["max"]) <= 5, "no se queda atrás ni se pierde")
	check(int(stats["on_player"]) == 0, "nunca se superpone con el jugador")
	check(float(stats["glued"]) / maxf(1.0, float(stats["frames"])) < 0.25, "no va pegado al jugador")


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
	await test_follower()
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
	for attempt in 3:
		if not await approach(t):
			break
		var e = world.entity_at(t)
		note("  frente=%s facing=%s ent=%s vis=%s" % [world.front_tile(), world.player.facing, e, e.visible if e else "-"])
		var hp0 := float(Game.state["health"])
		var did0: String = e.dialogue_id() if e is Prop else ""
		await face_and_a(t)
		# respondió: hay escena, controles bloqueados (objeto recogido, animación) o la charla cambió
		if world.director.busy or Controls.locked > 0 or (e is Prop and is_instance_valid(e) and e.dialogue_id() != did0):
			break
		var fe = world.entity_at(world.front_tile())
		note("  sin respuesta (intento %d): tile=%s front=%s ent=%s did=%s moving=%s scan=%s locked=%d trans=%s menu=%s salud=%.0f->%.0f" % [attempt + 1, world.player.tile, world.front_tile(), fe, fe.dialogue_id() if fe is Prop else "-", world.player.moving, world.scanning, Controls.locked, world.transitioning, world.menu_open, hp0, float(Game.state["health"])])
		# la pulsación se perdió (golpe de una criatura, giro, foto en curso…):
		# se vuelve a acercar y a pulsar, como haría una persona
		await settle()
		await pump(5.0)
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
		if cheat_hp:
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
	check(Game.has_item("arpon"), "c3: arpón de servicio")
	check(await boss_fight("centinela_1"), "c3: unidad de contención desactivada")
	check(Game.quest_state("c4_ciudad") == "active", "c4: misión activa")
	# ---------------- capítulo 4
	craft("arpon_electrico")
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
	check(await boss_fight("centinela_2"), "c6: centinela abisal desactivado")
	await interact_marker("N")
	await pump(60.0)
	check(Game.flag("nodo_3"), "c6: nodo 3")
	await shot("fosa")
	await goto_map("pelagia")
	await talk("nara")
	await pump(60.0)
	check(Game.flag("c6_completo"), "c6: confesión y núcleo abierto")
	# ---------------- final
	await goto_map("fosa")
	check(await boss_fight("centinela_3"), "final: centinela del núcleo desactivado")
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
