extends Screen
## Menú de pausa (columna a la derecha, como en los RPG portátiles).

var frame: NinePatchRect
var list: ListView
var info: NinePatchRect
var info_label: Label
var _entries: Array = []


func _init() -> void:
	use_backdrop = false


func build() -> void:
	_entries = []
	if Game.has_item("camara"):
		_entries.append(["ABYSSDEX", "res://scripts/ui/dex_screen.gd", "Enciclopedia de especies registradas."])
	_entries.append(["MOCHILA", "res://scripts/ui/bag_screen.gd", "Objetos, materiales y archivos."])
	_entries.append(["EQUIPO", "res://scripts/ui/equip_screen.gd", "Tanque, traje, aletas y herramientas."])
	_entries.append(["MISIONES", "res://scripts/ui/quest_screen.gd", "Historia principal y encargos."])
	if Game.flag("mapa_regional"):
		_entries.append(["MAPA", "res://scripts/ui/map_screen.gd", "Mapa del océano y de la zona."])
	_entries.append([Data.char_name("player").to_upper(), "res://scripts/ui/status_screen.gd", "Tu ficha de exploración."])
	_entries.append(["GUARDAR", "res://scripts/ui/save_screen.gd", "Guardar el progreso."])
	_entries.append(["OPCIONES", "res://scripts/ui/options_screen.gd", "Texto, sonido y controles."])
	_entries.append(["SALIR", "", "Volver al juego."])
	var h := 10 + _entries.size() * 13
	frame = UIKit.frame("menu", Rect2(0, 2, 84, h))
	add_child(frame)
	list = ListView.new().setup(80, _entries.size(), 13)
	list.position = Vector2(4, 5)
	frame.add_child(list)
	var its: Array = []
	for e in _entries:
		its.append({"text": e[0]})
	list.set_items(its, false)
	list.index = int(Game.get_var("_menu_idx", 0)) % its.size()
	list.refresh()
	info = UIKit.frame("dark", Rect2(0, 0, 200, 22))
	add_child(info)
	info_label = UIKit.label("", Vector2(8, 4), false)
	info.add_child(info_label)
	list.moved.connect(func(_i): _update_info())
	_update_info()


func _update_info() -> void:
	info_label.text = _entries[list.index][2]


func tick(_d: float) -> void:
	var s := UIKit.screen()
	frame.position = Vector2(s.x - 86, 2)
	info.position = Vector2(2, s.y - 24)
	info.size.x = s.x - 4
	frame.visible = active
	info.visible = active


func handle_input() -> void:
	list.handle_nav()
	if Controls.ui_pressed("b") or Controls.ui_pressed("start"):
		Audio.sfx("menu_back")
		close()
	elif Controls.ui_pressed("a"):
		Audio.sfx("menu_select")
		Game.set_var("_menu_idx", list.index)
		var e: Array = _entries[list.index]
		if e[1] == "":
			close()
			return
		var args := {"mode": "save"} if e[0] == "GUARDAR" else {}
		await open_child(e[1], args)


func on_child_closed() -> void:
	if world.queued_dialogue != "":
		close()
		return
	Game.check_quests()
