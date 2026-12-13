extends Screen
## Trueque en la ciudad de las corrientes: objetos a cambio de materiales.

var shop_id := ""
var list: ListView
var desc: RichTextLabel
var _offers: Array = []


func build() -> void:
	var sh: Dictionary = Data.shops.get(shop_id, {})
	title_bar(str(sh.get("name", "TRUEQUE")).to_upper())
	var lf := UIKit.frame("menu", Rect2(0, 18, 240, 100))
	body.add_child(lf)
	list = ListView.new().setup(234, 7, 13, true, 0)
	list.position = Vector2(2, 5)
	lf.add_child(list)
	var df := UIKit.frame("dialog", Rect2(0, 118, 240, 42))
	body.add_child(df)
	desc = UIKit.rich(Vector2(8, 5), Vector2(224, 34))
	df.add_child(desc)
	list.moved.connect(func(_i): _upd())
	_offers = []
	for o in sh.get("offers", []):
		if Game.eval_cond(str(o.get("if", ""))):
			_offers.append(o)
	_fill()


func _cost_text(o: Dictionary) -> String:
	var parts: Array = []
	for it in o["cost"].keys():
		parts.append("%s x%d" % [Data.item_name(it), int(o["cost"][it])])
	return ", ".join(parts)


func _affordable(o: Dictionary) -> bool:
	for it in o["cost"].keys():
		if Game.count(it) < int(o["cost"][it]):
			return false
	return true


func _sold_out(o: Dictionary) -> bool:
	return o.get("once", false) and Game.flag("shop_" + o["item"])


func _fill() -> void:
	var its: Array = []
	for o in _offers:
		var sold := _sold_out(o)
		its.append({"text": Data.item_name(o["item"]) + (" x%d" % int(o.get("n", 1)) if int(o.get("n", 1)) > 1 else ""),
			"right": "agotado" if sold else "", "color": UIKit.GREY if sold or not _affordable(o) else Color(0, 0, 0, 0)})
	list.set_items(its)
	_upd()


func _upd() -> void:
	if _offers.is_empty():
		desc.text = "No hay nada para intercambiar ahora."
		return
	var o: Dictionary = _offers[list.index]
	desc.text = UIKit.markup("A cambio de: *%s*\n%s" % [_cost_text(o), "\n".join(UIKit.wrap(str(Data.items[o["item"]].get("desc", "")), 222).slice(0, 1))])


func handle_input() -> void:
	list.handle_nav()
	if Controls.ui_pressed("b"):
		Audio.sfx("menu_back")
		close()
	elif Controls.ui_pressed("a") and not _offers.is_empty():
		var o: Dictionary = _offers[list.index]
		if _sold_out(o) or not _affordable(o):
			Audio.sfx("cancel")
			return
		for it in o["cost"].keys():
			Game.take(it, int(o["cost"][it]))
		Game.give(o["item"], int(o.get("n", 1)), true)
		if o.get("once", false):
			Game.set_flag("shop_" + o["item"])
		Audio.sfx("buy")
		desc.text = UIKit.markup("¡Intercambio hecho! Recibiste *%s*." % Data.item_name(o["item"]))
		_fill()
