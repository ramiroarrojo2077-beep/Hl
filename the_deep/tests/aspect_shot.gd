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
	await get_tree().create_timer(2.5).timeout
	_save("title")
	main.get_node("TitleLayer").queue_free()
	Game.new_game("Bot")
	for f in ["pro_llegada", "pro_reunion", "pro_salida", "pro_tutorial_luma", "pro_senal", "equipo_listo"]:
		Game.state["flags"][f] = true
	Game.state["map"] = "luma"
	Game.state["x"] = 21
	Game.state["y"] = 8
	main.world = World.new()
	main.add_child(main.world)
	main.world.start(false)
	await get_tree().create_timer(3.0).timeout
	_save("luma")
	get_tree().quit()


func _save(n: String) -> void:
	var img := get_viewport().get_texture().get_image()
	img.save_png("%s/aspect_%s.png" % [out, n])
	print("captura ", n, " ", img.get_size())
