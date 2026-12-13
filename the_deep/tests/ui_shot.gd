extends Node
## Captura cada pantalla de la interfaz (menú, mochila, ABYSSDEX, mapa, misiones, equipo,
## fabricar, opciones, estado, guardar) y el aviso de descubrimiento, para revisar el arte.
## Uso: xvfb-run ... res://tests/ui_shot.tscn -- --out=DIR

var out := "user://"


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--out="):
			out = a.substr(6)
	var main = load(ProjectSettings.get_setting("application/run/main_scene")).instantiate()
	get_tree().root.add_child.call_deferred(main)
	await get_tree().create_timer(1.5).timeout
	main.get_node("TitleLayer").queue_free()
	if main.has_node("TitleTouch"):
		main.get_node("TitleTouch").queue_free()
	Game.new_game("Bot")
	for f in ["pro_llegada", "pro_reunion", "pro_salida", "pro_tutorial_luma", "pro_senal", "equipo_listo"]:
		Game.state["flags"][f] = true
	for it in ["camara", "sonar", "cortador", "lampara", "capsula_o2", "arpon", "doc_corazon"]:
		Game.give(it, 2 if it == "capsula_o2" else 1, true)
	var n := 0
	for sp in Data.creatures.keys():
		if n >= 9:
			break
		Game.register_scan(sp)
		n += 1
	Game.state["map"] = "luma"
	Game.state["x"] = 21
	Game.state["y"] = 8
	Settings.touch_mode = 2
	main.world = World.new()
	main.add_child(main.world)
	main.world.start(false)
	var w = main.world
	await get_tree().create_timer(1.2).timeout
	_save("juego")
	var screens := {
		"menu": "res://scripts/ui/pause_menu.gd", "mochila": "res://scripts/ui/bag_screen.gd",
		"abyssdex": "res://scripts/ui/dex_screen.gd", "mapa": "res://scripts/ui/map_screen.gd",
		"misiones": "res://scripts/ui/quest_screen.gd", "equipo": "res://scripts/ui/equip_screen.gd",
		"fabricar": "res://scripts/ui/craft_screen.gd", "opciones": "res://scripts/ui/options_screen.gd",
		"estado": "res://scripts/ui/status_screen.gd",
	}
	for k in screens.keys():
		var s = load(screens[k]).new()
		s.world = w
		w.ui.add_child(s)
		await get_tree().create_timer(0.6).timeout
		_save(k)
		s.queue_free()
		await get_tree().create_timer(0.2).timeout
	get_tree().quit()


func _save(name: String) -> void:
	get_viewport().get_texture().get_image().save_png("%s/ui_%s.png" % [out, name])
