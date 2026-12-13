extends Node
## Mide por mapa: llamadas de dibujo y objetos por cuadro, nodos y tiempo de armado del mapa.
## Lo que importa en Android es el número de llamadas de dibujo y de nodos (no los FPS de esta
## máquina, que dibuja por software). Uso: xvfb-run ... res://tests/perf_shot.tscn

func _ready() -> void:
	var main = load(ProjectSettings.get_setting("application/run/main_scene")).instantiate()
	get_tree().root.add_child.call_deferred(main)
	await get_tree().create_timer(1.5).timeout
	main.get_node("TitleLayer").queue_free()
	if main.has_node("TitleTouch"):
		main.get_node("TitleTouch").queue_free()
	Game.new_game("Bot")
	Game.give("lampara", 1, true)
	Game.state["map"] = "luma"
	Game.state["x"] = 21
	Game.state["y"] = 8
	Settings.touch_mode = 1
	main.world = World.new()
	main.add_child(main.world)
	main.world.start(false)
	var w = main.world
	await get_tree().create_timer(1.0).timeout
	for m in ["pelagia", "luma", "bosque", "cuevas", "ciudad", "olvidada", "volcan", "borde", "fosa", "nucleo"]:
		var data: Dictionary = Data.get_map(m)
		var t0 := Time.get_ticks_usec()
		w.load_map(m, Vector2i(int(data["w"]) / 2, int(data["h"]) / 2), "down")
		var build_ms := (Time.get_ticks_usec() - t0) / 1000.0
		await get_tree().create_timer(1.5).timeout
		var dc := 0
		var ob := 0
		var n := 0
		for k in 30:
			await get_tree().process_frame
			dc = maxi(dc, RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME))
			ob = maxi(ob, RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_OBJECTS_IN_FRAME))
		n = get_tree().get_node_count()
		var cells := 0
		for l in w._layers.values():
			cells += (l as TileMapLayer).get_used_cells().size()
		print("PERF %-9s armado %6.1f ms  draw_calls %4d  objetos %4d  nodos %4d  celdas %5d  criaturas %d  fps(sw) %d" % [m, build_ms, dc, ob, n, cells, w.creatures.size(), Engine.get_frames_per_second()])
	print("PERF memoria estática %.1f MB, vídeo %.1f MB" % [OS.get_static_memory_usage() / 1048576.0, RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED) / 1048576.0])
	get_tree().quit()
