extends Node
## Capturas en vivo de un mapa (efectos y animaciones del escenario) para revisar el arte.
## Uso: xvfb-run ... res://tests/fx_shot.tscn -- --out=DIR [--map=luma] [--x=7 --y=7]
##      [--steps=left,left,down] [--frames=12] [--every=0.5]

var out := "user://"
var map_id := "luma"
var at := Vector2i(7, 9)
var steps: Array = []
var frames := 12
var every := 0.5
var bursts: Array = []


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		var kv: PackedStringArray = a.trim_prefix("--").split("=")
		if kv.size() < 2:
			continue
		match kv[0]:
			"out": out = kv[1]
			"map": map_id = kv[1]
			"x": at.x = int(kv[1])
			"y": at.y = int(kv[1])
			"steps": steps = Array(kv[1].split(","))
			"frames": frames = int(kv[1])
			"every": every = float(kv[1])
			"bursts": bursts = Array(kv[1].split(","))
	var main = load(ProjectSettings.get_setting("application/run/main_scene")).instantiate()
	get_tree().root.add_child.call_deferred(main)
	await get_tree().create_timer(1.5).timeout
	main.get_node("TitleLayer").queue_free()
	if main.has_node("TitleTouch"):
		main.get_node("TitleTouch").queue_free()
	Game.new_game("Bot")
	for f in ["pro_llegada", "pro_reunion", "pro_salida", "pro_tutorial_luma", "pro_senal", "equipo_listo"]:
		Game.state["flags"][f] = true
	Game.give("lampara", 1, true)
	Game.state["map"] = map_id
	Game.state["x"] = at.x
	Game.state["y"] = at.y
	Settings.touch_mode = 2
	main.world = World.new()
	main.add_child(main.world)
	main.world.start(false)
	var w = main.world
	await get_tree().create_timer(1.0).timeout
	w.hud.visible = false
	var i := 0
	for d in steps:
		w.player.step(d, w.player.SWIM_TIME)
		await get_tree().create_timer(w.player.SWIM_TIME + 0.05).timeout
		get_viewport().get_texture().get_image().save_png("%s/fx_%02d.png" % [out, i])
		i += 1
	for bk in bursts:
		w.spawn_burst(w.player.position + Vector2(8, -4), bk, Color(1.0, 0.85, 0.35) if bk == "rare" else Color(0.55, 0.95, 1.0))
		for q in 5:
			await get_tree().create_timer(0.09).timeout
			get_viewport().get_texture().get_image().save_png("%s/fx_%02d.png" % [out, i])
			i += 1
	for k in frames:
		await get_tree().create_timer(every).timeout
		get_viewport().get_texture().get_image().save_png("%s/fx_%02d.png" % [out, i])
		i += 1
	get_tree().quit()
