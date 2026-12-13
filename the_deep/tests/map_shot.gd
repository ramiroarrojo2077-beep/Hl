extends Node
## Captura mapas completos tal como los dibuja el juego (cámara recorriendo el mapa, sin HUD).
## Uso: xvfb-run ... res://tests/map_shot.tscn -- --out=DIR [--maps=luma,bosque] [--t=3.0]
## Sirve para comparar el arte antes y después de un cambio.

var out := "user://"
var maps: Array = []
var settle := 2.0


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--out="):
			out = a.substr(6)
		elif a.begins_with("--maps="):
			maps = a.substr(7).split(",")
		elif a.begins_with("--t="):
			settle = float(a.substr(4))
	if maps.is_empty():
		maps = ["pelagia", "luma", "bosque", "cuevas", "ciudad", "olvidada", "volcan", "borde", "fosa", "nucleo"]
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
	Settings.touch_mode = 2
	main.world = World.new()
	main.add_child(main.world)
	main.world.start(false)
	var w = main.world
	await get_tree().create_timer(1.0).timeout
	w.ui.visible = false
	if w.touch:
		w.touch.visible = false
	for m in maps:
		var data: Dictionary = Data.get_map(m)
		var start := Vector2i(int(data["w"]) / 2, int(data["h"]) / 2)
		w.load_map(m, start, "down")
		w.ui.visible = false
		w.hud.visible = false
		# jugador fuera de la vista para que no tape (queda en una casilla transitable cualquiera)
		w.player.visible = false
		await get_tree().create_timer(settle).timeout
		var vs: Vector2 = w.view_size()
		var mwpx: int = w.mw * 16
		var mhpx: int = w.mh * 16
		var img := Image.create(mwpx, mhpx, false, Image.FORMAT_RGBA8)
		var y := 0
		while y < mhpx:
			var x := 0
			while x < mwpx:
				var cx := mini(x, maxi(0, mwpx - int(vs.x)))
				var cy := mini(y, maxi(0, mhpx - int(vs.y)))
				w.debug_cam = Vector2(cx, cy)
				await get_tree().process_frame
				await get_tree().process_frame
				await get_tree().process_frame
				var shot := get_viewport().get_texture().get_image()
				shot.convert(Image.FORMAT_RGBA8)
				img.blit_rect(shot, Rect2i(0, 0, mini(int(vs.x), mwpx), mini(int(vs.y), mhpx)), Vector2i(cx, cy))
				x += int(vs.x)
			y += int(vs.y)
		w.debug_cam = null
		w.player.visible = true
		img.save_png("%s/map_%s.png" % [out, m])
		print("mapa ", m, " ", img.get_size())
	get_tree().quit()
