extends Node
## Captura la pantalla de título y el juego con la resolución de la ventana actual
## (para revisar pantallas alargadas). Uso: --resolution 2400x1080 -- --out=DIR

var out := "user://"


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--out="):
			out = a.substr(6)
	var main = load(ProjectSettings.get_setting("application/run/main_scene")).instantiate()
	get_tree().root.add_child.call_deferred(main)
	Settings.touch_mode = 1
	await get_tree().create_timer(2.5).timeout
	_save("title")
	main.get_node("TitleLayer").queue_free()
	if main.has_node("TitleTouch"):
		main.get_node("TitleTouch").queue_free()
	Game.new_game("Bot")
	for f in ["pro_llegada", "pro_reunion", "pro_salida", "pro_tutorial_luma", "pro_senal", "equipo_listo"]:
		Game.state["flags"][f] = true
	Game.state["map"] = "luma"
	Game.state["x"] = 21
	Game.state["y"] = 8
	main.world = World.new()
	main.add_child(main.world)
	main.world.start(false)
	Settings.touch_mode = 1
	await get_tree().create_timer(3.0).timeout
	_save("luma")
	# controles táctiles: grandes, cruceta a la derecha, altos
	Settings.touch_size = 2
	Settings.touch_hand = 1
	Settings.touch_height = 2
	await get_tree().create_timer(0.3).timeout
	_save("touch_zurdo_grande")
	Settings.touch_size = 0
	Settings.touch_hand = 0
	Settings.touch_height = 0
	Settings.touch_opacity = 0
	await get_tree().create_timer(0.3).timeout
	_save("touch_pequeno_tenue")
	Settings.touch_size = 1
	Settings.touch_opacity = 1
	# toque real sobre el botón BOLSA: abre la mochila
	var tc = main.world.touch
	await get_tree().process_frame
	var p: Vector2 = tc.btn_bag.position + tc.btn_bag.size * tc.btn_bag.scale / 2.0
	var ev := InputEventScreenTouch.new()
	ev.index = 0
	ev.position = p
	ev.pressed = true
	tc._input(ev)
	await get_tree().process_frame
	await get_tree().process_frame
	ev = ev.duplicate()
	ev.pressed = false
	tc._input(ev)
	await get_tree().create_timer(0.6).timeout
	print("mochila abierta por toque: ", main.world.menu_open)
	_save("touch_menu_mochila")
	# ambiente por zona (partículas)
	for c in main.world.ui.get_children():
		if c is Screen:
			c.close()
	await get_tree().create_timer(0.3).timeout
	Settings.touch_mode = 2
	Game.give("lampara", 1, true)
	for z in [["bosque", 20, 14], ["volcan", 20, 14], ["cuevas", 20, 14], ["ciudad", 20, 14], ["olvidada", 20, 14], ["borde", 20, 14], ["fosa", 20, 14], ["nucleo", 16, 13]]:
		var w = main.world
		var t: Vector2i = w.random_water_near(Vector2(z[1] * 16, z[2] * 16), 200.0) if false else Vector2i(z[1], z[2])
		w.load_map(z[0], t, "down")
		var ok := false
		for y in w.mh:
			for x in w.mw:
				if not ok and w.tile_walkable(Vector2i(x, y)) and absi(x - w.mw / 2) + absi(y - w.mh / 2) < 6:
					w.player.place(Vector2i(x, y), "down")
					ok = true
		await get_tree().create_timer(2.0).timeout
		_save("zona_" + z[0])
	get_tree().quit()


func _save(n: String) -> void:
	var img := get_viewport().get_texture().get_image()
	img.save_png("%s/aspect_%s.png" % [out, n])
	print("captura ", n, " ", img.get_size())
