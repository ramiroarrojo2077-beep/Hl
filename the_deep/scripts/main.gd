extends Node
## Escena raíz: pantalla de título y mundo de juego.

var world: World
var title


func _ready() -> void:
	get_tree().root.content_scale_factor = 1.0
	show_title()


func show_title() -> void:
	Game.playing = false
	if world:
		world.queue_free()
		world = null
	var layer := CanvasLayer.new()
	layer.layer = 10
	layer.name = "TitleLayer"
	add_child(layer)
	title = preload("res://scripts/ui/title_screen.gd").new()
	layer.add_child(title)
	# controles táctiles también en el título, el nombre, cargar y opciones
	var touch := preload("res://scripts/ui/touch_controls.gd").new()
	touch.name = "TitleTouch"
	add_child(touch)
	var res: Dictionary = await title.finished
	touch.queue_free()
	Controls.release_all()
	layer.queue_free()
	start_game(res)


func start_game(res: Dictionary) -> void:
	var new_game := false
	if res.get("mode", "") == "new":
		Game.new_game(res.get("name", ""))
		SaveSystem.current_slot = int(res.get("slot", 0))
		new_game = true
	else:
		SaveSystem.load_slot(int(res.get("slot", 0)))
	world = World.new()
	world.name = "World"
	add_child(world)
	world.start(new_game)
