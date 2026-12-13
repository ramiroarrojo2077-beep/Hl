extends Screen
## Equipo: tanque, traje y aletas intercambiables; herramientas obtenidas; estadísticas de buceo.

const SLOTS := [["tank", "Tanque"], ["suit", "Traje"], ["fins", "Aletas"]]
const TOOLS := ["camara", "sonar", "sonar_res", "cortador", "lampara", "botas_anclaje", "modulo_termico"]

var list: ListView
var pick_box: NinePatchRect
var pick: ListView
var _pick_ids: Array = []
var stats: Label
var tools_box: NinePatchRect
var desc: RichTextLabel


func build() -> void:
	title_bar("EQUIPO DE BUCEO")
	var sf := UIKit.frame("menu", Rect2(0, 18, 140, 50))
	body.add_child(sf)
	list = ListView.new().setup(134, 3, 13, true, 18)
	list.position = Vector2(3, 5)
	sf.add_child(list)
	var stf := UIKit.frame("dark", Rect2(0, 68, 140, 50))
	body.add_child(stf)
	stats = UIKit.label("", Vector2(8, 4), false)
	stf.add_child(stats)
	tools_box = UIKit.frame("menu", Rect2(140, 18, 100, 100))
	body.add_child(tools_box)
	tools_box.add_child(UIKit.label("Herramientas", Vector2(8, 4)))
	var df := UIKit.frame("dialog", Rect2(0, 118, 240, 42))
	body.add_child(df)
	desc = UIKit.rich(Vector2(8, 5), Vector2(226, 34))
	df.add_child(desc)
	pick_box = UIKit.frame("menu", Rect2(20, 30, 150, 60))
	pick_box.visible = false
	body.add_child(pick_box)
	pick = ListView.new().setup(144, 4, 13, true, 18)
	pick.position = Vector2(3, 5)
	pick_box.add_child(pick)
	list.moved.connect(func(_i): _update_desc())
	_fill()


func _fill() -> void:
	var its: Array = []
	for s in SLOTS:
		var it := Game.equipped(s[0])
		its.append({"text": "%s: %s" % [s[1], Data.item_name(it) if it != "" else "—"], "icon": UIKit.icon_item(it) if it != "" else null})
	list.set_items(its)
	for i in list._icons.size():
		list._icons[i].position.x = 8
		list._labels[i].position.x = 26
	var y := 18
	for c in tools_box.get_children():
		if c.has_meta("tool"):
			c.queue_free()
	for t in TOOLS:
		if not Game.has_item(t):
			continue
		var ic := TextureRect.new()
		ic.texture = UIKit.icon_item(t)
		ic.position = Vector2(6, y)
		ic.set_meta("tool", true)
		tools_box.add_child(ic)
		var l := UIKit.label(Data.item_name(t).split(" ")[0], Vector2(24, y + 2))
		l.set_meta("tool", true)
		tools_box.add_child(l)
		y += 11
	var sp := Game.swim_speed_bonus()
	stats.text = "Oxígeno máx.: %d\nPresión: nivel %d\nVelocidad: +%d%%\nLuz: %s · Térmico: %s" % [
		int(Game.o2_max()), Game.pressure_level(), int(sp * 100.0),
		"sí" if Game.has_item("lampara") else "no", "sí" if Game.thermal_level() > 0 else "no"]
	_update_desc()


func _update_desc() -> void:
	var it := Game.equipped(SLOTS[list.index][0])
	desc.text = UIKit.markup("\n".join(UIKit.wrap(str(Data.items.get(it, {}).get("desc", "Sin equipar.")), 222).slice(0, 3)))


func handle_input() -> void:
	if pick_box.visible:
		pick.handle_nav()
		if Controls.ui_pressed("b"):
			Audio.sfx("menu_back")
			pick_box.visible = false
		elif Controls.ui_pressed("a"):
			if pick.index < _pick_ids.size():
				Game.equip(_pick_ids[pick.index])
				Audio.sfx("equip")
			pick_box.visible = false
			_fill()
		return
	list.handle_nav()
	if Controls.ui_pressed("b"):
		Audio.sfx("menu_back")
		close()
	elif Controls.ui_pressed("a"):
		var slot: String = SLOTS[list.index][0]
		_pick_ids = []
		var its: Array = []
		for it in Game.state["inventory"].keys():
			if Data.items.get(it, {}).get("slot", "") == slot:
				_pick_ids.append(it)
				its.append({"text": Data.item_name(it), "icon": UIKit.icon_item(it)})
		if its.is_empty():
			Audio.sfx("cancel")
			desc.text = "No tienes otra pieza de este tipo. Fabrica mejoras en un banco de trabajo."
			return
		Audio.sfx("menu_select")
		pick.set_items(its, false)
		for i in pick._icons.size():
			pick._icons[i].position.x = 8
			pick._labels[i].position.x = 26
		pick_box.size.y = 10 + mini(4, its.size()) * 13
		pick_box.visible = true
