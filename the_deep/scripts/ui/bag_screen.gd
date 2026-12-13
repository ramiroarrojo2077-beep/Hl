extends Screen
## Mochila con bolsillos (izquierda/derecha), lista de objetos e información.

const POCKETS := [["material", "Materiales"], ["consumible", "Consumibles"], ["herramienta", "Herramientas"],
	["equipo", "Equipo"], ["especial", "Especiales"], ["archivo", "Archivos"]]

var pocket := 0
var pocket_label: Label
var list: ListView
var icon_big: TextureRect
var desc: RichTextLabel
var dots: Label
var action_box: NinePatchRect
var action_list: ListView
var _ids: Array = []
var _actions: Array = []
var msg_box: NinePatchRect
var msg_label: Label
var _msg_t := 0.0


func build() -> void:
	var tb := title_bar("")
	pocket_label = UIKit.label("", Vector2(8, 2), false)
	tb.add_child(pocket_label)
	dots = UIKit.label("", Vector2(150, 2), false)
	tb.add_child(dots)
	var lf := UIKit.frame("menu", Rect2(64, 18, 176, 100))
	body.add_child(lf)
	list = ListView.new().setup(170, 7, 13, true, 16)
	list.position = Vector2(3, 5)
	lf.add_child(list)
	var icf := UIKit.frame("dark", Rect2(0, 18, 64, 100))
	body.add_child(icf)
	icon_big = TextureRect.new()
	icon_big.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icon_big.stretch_mode = TextureRect.STRETCH_SCALE
	icon_big.size = Vector2(32, 32)
	icon_big.position = Vector2(16, 30)
	icf.add_child(icon_big)
	var df := UIKit.frame("dialog", Rect2(0, 118, 240, 42))
	body.add_child(df)
	desc = UIKit.rich(Vector2(8, 5), Vector2(226, 34))
	df.add_child(desc)
	action_box = UIKit.frame("menu", Rect2(160, 70, 80, 48))
	action_box.visible = false
	body.add_child(action_box)
	action_list = ListView.new().setup(76, 4, 13)
	action_list.position = Vector2(3, 5)
	action_box.add_child(action_list)
	msg_box = UIKit.frame("dark", Rect2(20, 60, 200, 22))
	msg_box.visible = false
	body.add_child(msg_box)
	msg_label = UIKit.label("", Vector2(8, 4), false)
	msg_box.add_child(msg_label)
	list.moved.connect(func(_i): _update_desc())
	pocket = int(Game.get_var("_bag_pocket", 0))
	_fill()


func _fill(keep := false) -> void:
	var cat: String = POCKETS[pocket][0]
	pocket_label.text = "◀ %s ▶" % POCKETS[pocket][1]
	var d := ""
	for i in POCKETS.size():
		d += "●" if i == pocket else "·"
	dots.text = d
	dots.position.x = 232 - UIKit.text_width(d)
	_ids.clear()
	var its: Array = []
	var inv: Dictionary = Game.state["inventory"]
	var ids: Array = []
	for it in Data.items.keys():
		if Data.items[it].get("cat", "") != cat:
			continue
		var eq: bool = Game.state["equipment"].values().has(it)
		if inv.has(it) or eq:
			ids.append(it)
	for it in ids:
		var def: Dictionary = Data.items[it]
		var right := ""
		if Game.state["equipment"].values().has(it):
			right = "EQ"
		elif int(def.get("stack", 99)) > 1:
			right = "x%d" % Game.count(it)
		_ids.append(it)
		its.append({"text": def["name"], "right": right})
	if its.is_empty():
		its.append({"text": "(vacío)", "color": UIKit.GREY})
	list.set_items(its, keep)
	_update_icons()
	_update_desc()


func _update_icons() -> void:
	for i in list.rows:
		var k: int = list.top + i
		var ic: TextureRect = list._icons[i]
		ic.position.x = 9
		ic.texture = UIKit.icon_item(_ids[k]) if k < _ids.size() else null


func _update_desc() -> void:
	_update_icons()
	if _ids.is_empty():
		desc.text = "No tienes nada en este bolsillo."
		icon_big.texture = null
		return
	var it: String = _ids[list.index]
	icon_big.texture = UIKit.icon_item(it)
	var t := str(Data.items[it].get("desc", ""))
	desc.text = UIKit.markup("\n".join(UIKit.wrap(t, 222).slice(0, 3)))


func _toast(t: String) -> void:
	msg_label.text = t
	msg_box.size.x = UIKit.text_width(t) + 16
	msg_box.position.x = (240 - msg_box.size.x) / 2.0
	msg_box.visible = true
	_msg_t = 1.4


func tick(delta: float) -> void:
	if _msg_t > 0.0:
		_msg_t -= delta
		if _msg_t <= 0.0:
			msg_box.visible = false


func handle_input() -> void:
	if action_box.visible:
		action_list.handle_nav()
		if Controls.ui_pressed("b"):
			Audio.sfx("menu_back")
			action_box.visible = false
		elif Controls.ui_pressed("a"):
			var a: String = _actions[action_list.index]
			action_box.visible = false
			await _do(a, _ids[list.index])
		return
	if list.handle_nav():
		return
	if Controls.ui_pressed("left") or Controls.ui_pressed("right"):
		pocket = (pocket + (1 if Input.is_action_just_pressed("right") else -1) + POCKETS.size()) % POCKETS.size()
		Game.set_var("_bag_pocket", pocket)
		Audio.sfx("menu_move")
		_fill()
	elif Controls.ui_pressed("b"):
		Audio.sfx("menu_back")
		close()
	elif Controls.ui_pressed("a") and not _ids.is_empty():
		var it: String = _ids[list.index]
		var def: Dictionary = Data.items[it]
		_actions = []
		if def.has("use"):
			if def["use"].get("toggle", "") == "lamp":
				_actions.append("Apagar" if Game.lamp_on() else "Encender")
			else:
				_actions.append("Usar")
		if def.has("read"):
			_actions.append("Leer")
		if def.has("slot") and not Game.state["equipment"].values().has(it):
			_actions.append("Equipar")
		_actions.append("Volver")
		var its: Array = []
		for a in _actions:
			its.append({"text": a})
		action_box.size.y = 10 + _actions.size() * 13
		action_box.position.y = 118 - action_box.size.y
		action_list.rows = _actions.size()
		action_list.set_items(its, false)
		action_box.visible = true
		Audio.sfx("menu_select")


func _do(a: String, it: String) -> void:
	var def: Dictionary = Data.items[it]
	match a:
		"Usar":
			var u: Dictionary = def["use"]
			if u.has("dialogue"):
				Audio.sfx("menu_select")
				world.queued_dialogue = str(u["dialogue"])
				close()
				return
			var st: Dictionary = Game.state
			var full := true
			if u.has("o2") and float(st["o2"]) < Game.o2_max() - 0.5:
				full = false
			if u.has("energy") and float(st["energy"]) < 99.5:
				full = false
			if u.has("health") and float(st["health"]) < 99.5:
				full = false
			if full:
				Audio.sfx("cancel")
				_toast("No lo necesitas ahora.")
				return
			Game.take(it, 1)
			st["o2"] = minf(Game.o2_max(), float(st["o2"]) + float(u.get("o2", 0)))
			st["energy"] = minf(100.0, float(st["energy"]) + float(u.get("energy", 0)))
			st["health"] = minf(100.0, float(st["health"]) + float(u.get("health", 0)))
			Audio.sfx("heal")
			_toast("Usaste %s." % def["name"])
			_fill(true)
		"Apagar", "Encender":
			Game.state["lamp_off"] = a == "Apagar"
			Audio.sfx("menu_select")
			_toast("Lámpara apagada. Quédate quieto y escucha." if a == "Apagar" else "Lámpara encendida.")
			_fill(true)
		"Leer":
			await open_child("res://scripts/ui/lore_screen.gd", {"lore_id": def["read"]})
		"Equipar":
			Game.equip(it)
			Audio.sfx("equip")
			_toast("Equipaste %s." % def["name"])
			_fill(true)
		_:
			Audio.sfx("menu_back")
