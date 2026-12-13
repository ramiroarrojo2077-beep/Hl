extends Node
## Director de escenas: reproduce diálogos definidos en JSON y ejecuta sus eventos
## (movimientos, efectos, cambios de mapa, misiones, recompensas, menús).

var world
var busy := false
var blocking := false
var _bark_queue: Array = []
var _barking := false
var _depth := 0


func _box() -> DialogueBox:
	return world.dialogue


## Reproduce un diálogo por id. 'source' es el NPC o prop que lo inició (para "self").
func play_dialogue(id: String, source = null) -> void:
	if id == "":
		return
	if not Data.dialogues.has(id):
		push_warning("Diálogo inexistente: %s" % id)
		return
	var d = Data.dialogues[id]
	var steps: Array = d if d is Array else d.get("steps", [])
	var ambient: bool = d is Dictionary and bool(d.get("ambient", false))
	if ambient:
		bark_steps(steps, source)
		return
	if busy and _depth == 0:
		return
	var outer := _depth == 0
	if outer:
		busy = true
		blocking = true
		Controls.locked += 1
		Controls.release_all()
	_depth += 1
	await _run(steps, source)
	_depth -= 1
	if outer:
		_box().close()
		Controls.locked -= 1
		busy = false
		blocking = false
		Game.check_quests()
		world.refresh_props()
		world.respawn_npcs()
		world.hud.refresh()
		world.call_deferred("after_scene")


func _find_label(steps: Array, label: String) -> int:
	for i in steps.size():
		if steps[i] is Dictionary and steps[i].get("label", "") == label:
			return i
	push_warning("Etiqueta no encontrada: %s" % label)
	return steps.size()


func _run(steps: Array, source) -> void:
	var pc := 0
	var guard := 0
	while pc < steps.size():
		guard += 1
		if guard > 2000:
			push_error("Bucle en diálogo")
			return
		var s = steps[pc]
		pc += 1
		if s is String:
			s = {"text": s}
		var st: Dictionary = s
		var cond: String = str(st.get("if", ""))
		var ok := Game.eval_cond(cond)
		if st.has("goto") and not st.has("text") and not st.has("choices"):
			if ok:
				pc = _find_label(steps, st["goto"])
			elif st.has("else"):
				pc = _find_label(steps, st["else"])
			continue
		if not ok:
			continue
		if st.has("label") and st.size() == 1:
			continue
		if st.has("random"):
			var opts: Array = st["random"]
			await _run([opts[randi() % opts.size()]], source)
			continue
		if st.has("call"):
			await play_dialogue(st["call"], source)
			continue
		if st.has("pre"):
			await run_events(st["pre"], source)
		if st.has("text"):
			var line := st.duplicate()
			if line.get("who", "") == "self" and source is NPC:
				line["who"] = source.char_id
			if st.has("sound"):
				Audio.sfx(st["sound"])
			if st.has("choices"):
				var visible_choices: Array = []
				for c in st["choices"]:
					if Game.eval_cond(str(c.get("if", ""))):
						visible_choices.append(c)
				var labels: Array = []
				for c in visible_choices:
					labels.append(c["text"])
				line["choices"] = labels
				var idx: int = await _box().say(line)
				var ch: Dictionary = visible_choices[maxi(0, idx)]
				if ch.has("do"):
					await run_events(ch["do"], source)
				if ch.get("end", false):
					return
				if ch.has("goto"):
					pc = _find_label(steps, ch["goto"])
			else:
				await _box().say(line)
		if st.has("do"):
			var r = await run_events(st["do"], source)
			if r is String and r == "end":
				return
		if st.has("goto") and (st.has("text")):
			pc = _find_label(steps, st["goto"])
		if st.get("end", false):
			return


## Ejecuta una lista de eventos en orden. Devuelve "end" si un evento corta la escena.
func run_events(evs, source = null):
	if evs is String:
		evs = [evs]
	for ev in evs:
		var r = await run_event(str(ev), source)
		if r is String and r == "end":
			return "end"
	return ""


func _actor(name: String, source):
	if name == "player":
		return world.player
	if name == "self":
		return source
	return world.npcs.get(name)


func run_event(ev: String, source = null):
	var p := ev.split(":")
	var cmd := p[0]
	match cmd:
		"wait":
			await get_tree().create_timer(float(p[1])).timeout
		"move", "move_async":
			var a = _actor(p[1], source)
			if a:
				var dur := float(p[3]) if p.size() > 3 else 0.26
				if cmd == "move":
					await a.walk_path(p[2], dur)
				else:
					a.walk_path(p[2], dur)
		"face":
			var a = _actor(p[1], source)
			if a:
				if p[2] == "player":
					a.face_toward(world.player.tile)
				elif world.npcs.has(p[2]):
					a.face_toward(world.npcs[p[2]].tile)
				else:
					a.face(p[2])
		"emote":
			var a = _actor(p[1], source)
			if a:
				a.show_emote(p[2])
				Audio.sfx("emote", 1.0 if p[2] == "!" else 0.85, -4.0)
				await get_tree().create_timer(0.55).timeout
		"warp":
			await world.warp(p[1], Vector2i(int(p[2]), int(p[3])), p[4] if p.size() > 4 else "down", p[5] if p.size() > 5 else "fade")
		"fade_out":
			await world.fade_out(float(p[1]) if p.size() > 1 else 0.4)
		"fade_in":
			await world.fade_in(float(p[1]) if p.size() > 1 else 0.4)
		"flash":
			world.flash(Color(1, 1, 1, 0.8), 0.35)
		"shake":
			world.shake(float(p[1]) if p.size() > 1 else 2.0, float(p[2]) if p.size() > 2 else 0.4)
		"sfx":
			Audio.sfx(p[1])
		"music":
			Audio.play_music(p[1])
		"music_stop":
			Audio.stop_music()
		"music_map":
			Audio.play_music(world._music_for_map())
		"jingle":
			Audio.jingle(p[1])
		"sonar_fx":
			var pos: Vector2 = world.player.position + Vector2(8, 8)
			if p.size() > 2:
				pos = Vector2(int(p[1]) * 16 + 8, int(p[2]) * 16 + 8)
			await world.sonar_fx(pos, int(p[3]) if p.size() > 3 else 3)
		"pulse":
			# pulso misterioso de la señal: destello azul, temblor y sonido grave
			Audio.sfx("pulse")
			world.flash(Color(0.4, 0.8, 1.0, 0.45), 0.6)
			world.shake(1.5, 0.5)
			await get_tree().create_timer(0.9).timeout
		"follower":
			Game.state["follower"] = p[1] if p.size() > 1 else ""
			world.set_follower(Game.state["follower"])
		"follower_off":
			Game.state["follower"] = ""
			world.set_follower("")
		"hide":
			var n = world.npcs.get(p[1])
			if n:
				world.occupancy.erase(n.tile)
				n.queue_free()
				world.npcs.erase(p[1])
		"refresh":
			world.refresh_props()
			world.respawn_npcs()
		"open_tile":
			world.open_tile(Vector2i(int(p[1]), int(p[2])))
		"open_gate":
			var g: Array = world.meta.get("gates", {}).get(p[1], [])
			if g.size() == 2:
				world.open_tile(Vector2i(int(g[0]), int(g[1])))
		"item_get":
			await show_item_get(p[1], int(p[2]) if p.size() > 2 else 1, true)
		"discovery":
			Game.register_scan(p[1])
		"craft":
			await world.open_screen("res://scripts/ui/craft_screen.gd")
		"rest":
			await rest()
		"save_prompt":
			await world.open_screen("res://scripts/ui/save_screen.gd", {"mode": "save"})
		"shop":
			await world.open_screen("res://scripts/ui/shop_screen.gd", {"shop_id": p[1]})
		"lore":
			await world.open_screen("res://scripts/ui/lore_screen.gd", {"lore_id": p[1]})
		"dex":
			await world.open_screen("res://scripts/ui/dex_screen.gd")
		"credits":
			await world.open_screen("res://scripts/ui/credits_screen.gd")
		"chapter":
			await chapter_card(ev.substr(8))
		"toast":
			world.hud.toast(ev.substr(6))
		"end":
			return "end"
		"say":
			await _box().say({"text": ev.substr(4)})
		"heal_fx":
			Game.run_state_event("heal")
			Audio.sfx("heal")
		_:
			if not Game.run_state_event(ev):
				push_warning("Evento desconocido: %s" % ev)
	return ""


# ------------------------------------------------------------------ escenas comunes
func show_item_get(item: String, n: int, give := false) -> void:
	if give:
		Game.give(item, n, true)
	var was_busy := busy
	if not was_busy:
		busy = true
		blocking = true
		Controls.locked += 1
	Audio.jingle("item")
	var it: Dictionary = Data.items.get(item, {})
	var txt := "¡Obtuviste *%s*!" % it.get("name", item) if n == 1 else "¡Obtuviste *%s* x%d!" % [it.get("name", item), n]
	if it.get("key", false) or it.get("cat", "") in ["herramienta", "especial", "equipo"]:
		txt += "\n" + str(it.get("desc", ""))
	await _box().say({"text": txt, "item": item})
	if not was_busy:
		_box().close()
		Controls.locked -= 1
		busy = false
		blocking = false
		world.hud.refresh()


func discovery(species: String) -> void:
	# Espera a que termine lo que esté en pantalla y luego muestra el registro.
	while busy:
		await get_tree().process_frame
	busy = true
	blocking = true
	Controls.locked += 1
	var pop = preload("res://scripts/ui/discovery_popup.gd").new()
	pop.species = species
	world.ui.add_child(pop)
	await pop.closed
	Controls.locked -= 1
	busy = false
	blocking = false
	Game.check_quests()
	world.refresh_props()
	world.call_deferred("check_watch")


func rest() -> void:
	await world.fade_out(0.5)
	Game.run_state_event("heal")
	Game.state["last_shelter"] = {"map": world.map_id, "x": world.player.tile.x, "y": world.player.tile.y}
	Audio.jingle("rest")
	await get_tree().create_timer(1.2).timeout
	await world.fade_in(0.5)
	await _box().say({"text": "Descansaste. Oxígeno, energía y salud recuperados."})
	world._autosave_due = true
	await world.open_screen("res://scripts/ui/save_screen.gd", {"mode": "save"})


func chapter_card(title: String) -> void:
	var card = preload("res://scripts/ui/chapter_card.gd").new()
	card.title = title
	world.ui.add_child(card)
	await card.closed


# ------------------------------------------------------------------ comentarios ambientales (no bloquean)
func bark_steps(steps: Array, source) -> void:
	for s in steps:
		var st: Dictionary = s if s is Dictionary else {"text": str(s)}
		if not Game.eval_cond(str(st.get("if", ""))):
			continue
		var who: String = st.get("who", "")
		if who == "self" and source is NPC:
			who = source.char_id
		_bark_queue.append({"who": who, "text": st.get("text", ""), "radio": st.get("radio", false)})
		if st.has("do"):
			for ev in st["do"]:
				Game.run_state_event(str(ev))
	if not _barking:
		_run_barks()


func bark(who: String, text: String, radio := false) -> void:
	_bark_queue.append({"who": who, "text": text, "radio": radio})
	if not _barking:
		_run_barks()


func _run_barks() -> void:
	_barking = true
	while not _bark_queue.is_empty():
		var b: Dictionary = _bark_queue.pop_front()
		await world.hud.show_bark(b["who"], b["text"], b["radio"])
	_barking = false
