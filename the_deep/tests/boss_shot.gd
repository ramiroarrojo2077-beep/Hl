extends Node
## Capturas de los combates con los centinelas (revisión visual).
## Uso: xvfb-run ... res://tests/boss_shot.tscn -- --out=DIR

var out := "user://"
var main
var w


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--out="):
			out = a.substr(6)
	main = load(ProjectSettings.get_setting("application/run/main_scene")).instantiate()
	get_tree().root.add_child.call_deferred(main)
	await get_tree().create_timer(2.0).timeout
	main.get_node("TitleLayer").queue_free()
	if main.has_node("TitleTouch"):
		main.get_node("TitleTouch").queue_free()
	Game.new_game("Bot")
	for f in ["pro_llegada", "pro_reunion", "pro_salida", "pro_tutorial_luma", "pro_senal", "equipo_listo", "c3_registro"]:
		Game.state["flags"][f] = true
	Game.give("arpon", 1, true)
	Game.give("sonar", 1, true)
	Game.state["map"] = "olvidada"
	Game.state["x"] = 33
	Game.state["y"] = 21
	Settings.touch_mode = 1
	main.world = World.new()
	main.add_child(main.world)
	main.world.start(false)
	w = main.world
	await get_tree().create_timer(1.5).timeout
	await _fight("centinela_1", Vector2i(33, 21), "mant", true)
	Settings.touch_mode = 2
	Game.give("arpon_electrico", 1, true)
	Game.start_quest("c6_memoria")
	w.load_map("fosa", Vector2i(10, 28), "up")
	await get_tree().create_timer(1.0).timeout
	await _fight("centinela_2", Vector2i(10, 28), "abisal", false)
	Game.state["flags"]["nodo_3"] = true
	Game.complete_quest("c6_memoria")
	Game.start_quest("final")
	w.load_map("fosa", Vector2i(23, 36), "up")
	await get_tree().create_timer(1.0).timeout
	await _fight("centinela_3", Vector2i(23, 36), "nucleo", false)
	get_tree().quit()


func _fight(id: String, at: Vector2i, tag: String, touch: bool) -> void:
	var b: Dictionary = {}
	for x in w.meta.get("bosses", []):
		if x["id"] == id:
			b = x.duplicate()
	b["intro"] = ""
	b["again"] = ""
	w.player.place(at, "up")
	w.start_boss(b)
	await get_tree().create_timer(1.2).timeout
	_save(tag + "_1_aparece")
	var s = w.sentinels[0] if not w.sentinels.is_empty() else null
	if s == null:
		print("sin centinela ", id)
		return
	# mantener vivo al jugador para las capturas
	for i in 40:
		Game.state["health"] = 100.0
		var col := Vector2i(int(s.position.x / 16.0), int(s.position.y / 16.0))
		if absi(col.x - w.player.tile.x) > 0 and w.tile_walkable(Vector2i(col.x, w.player.tile.y)):
			w.player.place(Vector2i(col.x, w.player.tile.y), "up")
		w.player.facing = "up" if s.position.y < w.player.position.y else "down"
		if s.shielded and i % 8 == 2:
			w.use_sonar()
		w.fire_harpoon()
		await get_tree().create_timer(0.15).timeout
		if i == 4:
			_save(tag + "_2_arpon")
		if i == 12:
			_save(tag + "_3_combate")
		if i == 24:
			_save(tag + "_4_combate")
		if not is_instance_valid(s) or s.state == "down":
			break
	await get_tree().create_timer(0.3).timeout
	_save(tag + "_5_final")


func _save(n: String) -> void:
	var img := get_viewport().get_texture().get_image()
	img.save_png("%s/boss_%s.png" % [out, n])
	print("captura ", n, " ", img.get_size())
