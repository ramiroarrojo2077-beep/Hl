extends Node
## Capturas del nado (cuadros sucesivos en las 4 direcciones) para revisar la animación.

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
	Game.state["map"] = "luma"
	Game.state["x"] = 20
	Game.state["y"] = 12
	Settings.touch_mode = 2
	main.world = World.new()
	main.add_child(main.world)
	main.world.start(false)
	var w = main.world
	await get_tree().create_timer(1.0).timeout
	w.hud.visible = false
	w.set_follower("tomi")
	var i := 0
	for d in ["left", "left", "left", "down", "down", "right", "right", "up", "up"]:
		w.player.step(d, w.player.SWIM_TIME)
		for k in 3:
			await get_tree().create_timer(w.player.SWIM_TIME / 3.0).timeout
			var img := get_viewport().get_texture().get_image()
			img.save_png("%s/swim_%02d.png" % [out, i])
			i += 1
		w.on_player_moved(false)
	await get_tree().create_timer(1.5).timeout
	get_viewport().get_texture().get_image().save_png("%s/swim_%02d.png" % [out, i])
	get_tree().quit()
