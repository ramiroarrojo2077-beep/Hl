extends Screen
## Banco de trabajo: recetas desbloqueadas, materiales necesarios y fabricación.

var list: ListView
var req: Control
var desc: RichTextLabel
var _ids: Array = []
var _flash := 0.0


func build() -> void:
	title_bar("BANCO DE TRABAJO")
	var lf := UIKit.frame("menu", Rect2(0, 18, 128, 100))
	body.add_child(lf)
	list = ListView.new().setup(124, 7, 13, true, 0)
	list.position = Vector2(2, 5)
	lf.add_child(list)
	var rf := UIKit.frame("dark", Rect2(128, 18, 112, 100))
	body.add_child(rf)
	rf.add_child(UIKit.label("Necesitas:", Vector2(8, 4), false))
	req = Control.new()
	req.position = Vector2(6, 18)
	req.mouse_filter = Control.MOUSE_FILTER_IGNORE
	rf.add_child(req)
	var df := UIKit.frame("dialog", Rect2(0, 118, 240, 42))
	body.add_child(df)
	desc = UIKit.rich(Vector2(8, 5), Vector2(224, 34))
	df.add_child(desc)
	list.moved.connect(func(_i): _upd())
	_fill()


func _fill() -> void:
	_ids.clear()
	var its: Array = []
	for r in Data.recipe_order:
		if r in Game.state["recipes"]:
			_ids.append(r)
			var out: String = Data.recipes[r]["out"]
			var have_tool: bool = Data.items[out].get("key", false) and Game.has_item(out)
			its.append({"text": Data.item_name(out), "color": UIKit.GREY if (not Game.can_craft(r) or have_tool) else Color(0, 0, 0, 0)})
	if its.is_empty():
		its.append({"text": "(sin recetas)", "color": UIKit.GREY})
	list.set_items(its)
	_upd()


func _upd() -> void:
	for c in req.get_children():
		c.queue_free()
	if _ids.is_empty():
		desc.text = "Aún no aprendiste recetas."
		return
	var r: Dictionary = Data.recipes[_ids[list.index]]
	var y := 0
	for it in r["in"].keys():
		var ic := TextureRect.new()
		ic.texture = UIKit.icon_item(it)
		ic.position = Vector2(0, y)
		req.add_child(ic)
		var need := int(r["in"][it])
		var have := Game.count(it)
		var l := UIKit.label("%s %d/%d" % [Data.item_name(it).split(" ")[0], have, need], Vector2(18, y + 2), false)
		UIKit.style_label(l, false, UIKit.LIGHT if have >= need else Color(1, 0.5, 0.45))
		req.add_child(l)
		y += 16
	var out: String = r["out"]
	var t := str(Data.items[out].get("desc", ""))
	if int(r.get("n", 1)) > 1:
		t = "(x%d) " % int(r["n"]) + t
	desc.text = UIKit.markup("\n".join(UIKit.wrap(t, 222).slice(0, 3)))


func handle_input() -> void:
	list.handle_nav()
	if Controls.ui_pressed("b"):
		Audio.sfx("menu_back")
		close()
	elif Controls.ui_pressed("a") and not _ids.is_empty():
		var id: String = _ids[list.index]
		var out: String = Data.recipes[id]["out"]
		if Data.items[out].get("key", false) and Game.has_item(out):
			Audio.sfx("cancel")
			desc.text = "Ya tienes este objeto."
			return
		if Game.craft(id):
			Audio.sfx("craft")
			desc.text = UIKit.markup("¡Fabricaste *%s*!" % Data.item_name(out))
			if Data.items[out].has("slot"):
				desc.text += "\nEquipalo desde EQUIPO."
			_fill()
		else:
			Audio.sfx("cancel")
			desc.text = "Te faltan materiales."
