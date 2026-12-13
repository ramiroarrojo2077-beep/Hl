extends Screen
## Banco de trabajo: recetas por categoría, materiales con faltantes marcados y dónde
## conseguirlos, comparación con el equipo actual, confirmación y equipar al terminar.

const TABS := [["", "Todo"], ["consumible", "Consumibles"], ["equipo", "Equipo"], ["herramienta", "Herramientas"]]
const STAT_NAMES := {"o2": "O₂", "pressure": "Presión", "speed": "Velocidad", "light": "Luz", "thermal": "Calor"}

var list: ListView
var req: Control
var desc: RichTextLabel
var tab_label: Label
var _ids: Array = []
var _tab := 0
var _state := "list"   # list · confirm · equip
var _pending := ""
static var _sources: Dictionary = {}


func build() -> void:
	var tb := title_bar("")
	tab_label = UIKit.label("", Vector2(8, 2), false)
	tb.add_child(tab_label)
	var lf := UIKit.frame("menu", Rect2(0, 18, 128, 100))
	body.add_child(lf)
	list = ListView.new().setup(124, 7, 13, true, 16)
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
	_tab = int(Game.get_var("_craft_tab", 0))
	_build_sources()
	_fill()


## Dónde se consigue cada material (mapas con recursos/escondites y tiendas).
static func _build_sources() -> void:
	if not _sources.is_empty():
		return
	for mid in ["luma", "bosque", "olvidada", "cuevas", "ciudad", "borde", "volcan", "fosa"]:
		var mp: Dictionary = Data.get_map(mid)
		for mk in mp["meta"].get("markers", {}).values():
			if str(mk.get("kind", "")) in ["item", "hidden"] and mk.has("respawn"):
				var it: String = mk.get("item", "")
				var arr: Array = _sources.get(it, [])
				var nm: String = mp["meta"].get("short", mp["meta"].get("name", mid))
				if not nm in arr:
					arr.append(nm)
				_sources[it] = arr
	for sid in Data.shops.keys():
		for o in Data.shops[sid].get("offers", []):
			var it: String = o.get("item", "")
			var arr: Array = _sources.get(it, [])
			if not "tienda" in arr:
				arr.append("tienda")
			_sources[it] = arr


func _fill() -> void:
	tab_label.text = "◀ BANCO · %s ▶" % TABS[_tab][1].to_upper()
	_ids.clear()
	var its: Array = []
	for r in Data.recipe_order:
		if not r in Game.state["recipes"]:
			continue
		var out: String = Data.recipes[r]["out"]
		var cat: String = Data.items[out].get("cat", "")
		if TABS[_tab][0] != "" and cat != TABS[_tab][0]:
			continue
		_ids.append(r)
		var owned: bool = Data.items[out].get("key", false) and Game.has_item(out)
		var ok := Game.can_craft(r)
		var mark := "★" if owned else ("✓" if ok else "✗")
		its.append({"text": Data.item_name(out), "right": mark, "icon": UIKit.icon_item(out),
			"color": UIKit.GREY if (not ok or owned) else Color(0, 0, 0, 0)})
	if its.is_empty():
		its.append({"text": "(sin recetas)", "color": UIKit.GREY})
	list.set_items(its)
	_upd()


func _upd() -> void:
	for c in req.get_children():
		c.queue_free()
	if _ids.is_empty():
		desc.text = "Aún no aprendiste recetas de este tipo." if Game.state["recipes"].size() > 0 else "Aún no aprendiste recetas."
		return
	var r: Dictionary = Data.recipes[_ids[list.index]]
	var y := 0
	var missing: Array = []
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
		if have < need:
			missing.append(it)
		y += 16
	desc.text = UIKit.markup("\n".join(UIKit.wrap(_describe(r, missing), 222).slice(0, 3)))


## Texto inferior: comparación con lo equipado, descripción y dónde conseguir lo que falta.
func _describe(r: Dictionary, missing: Array) -> String:
	var out: String = r["out"]
	var def: Dictionary = Data.items[out]
	var t := ""
	if def.has("slot"):
		var cur: String = Game.equipped(def["slot"])
		var parts: Array = []
		for k in def.get("stats", {}).keys():
			var nv := float(def["stats"][k])
			var ov := float(Data.items.get(cur, {}).get("stats", {}).get(k, 0.0)) if cur != "" else 0.0
			var arrow := "▲" if nv > ov else ("▼" if nv < ov else "=")
			parts.append("%s %s→%s %s" % [STAT_NAMES.get(k, k), _fmt(k, ov), _fmt(k, nv), arrow])
		t = "*%s* (ahora: %s). " % [", ".join(parts), Data.item_name(cur) if cur != "" else "nada"]
	elif def.get("key", false) and Game.has_item(out):
		t = "*Ya lo tienes.* "
	elif int(r.get("n", 1)) > 1:
		t = "(x%d) " % int(r["n"])
	if not missing.is_empty():
		var hints: Array = []
		for it in missing:
			var src: Array = _sources.get(it, [])
			hints.append("%s: %s" % [Data.item_name(it), ", ".join(src.slice(0, 2)) if not src.is_empty() else "fabrícalo"])
		return t + "Falta → " + "; ".join(hints)
	return t + str(def.get("desc", ""))


func _fmt(k: String, v: float) -> String:
	if k == "speed":
		return "+%d%%" % int(v * 100.0)
	return str(int(v))


func handle_input() -> void:
	match _state:
		"confirm":
			if Controls.ui_pressed("a"):
				_do_craft(_pending)
			elif Controls.ui_pressed("b"):
				Audio.sfx("menu_back")
				_state = "list"
				_upd()
			return
		"equip":
			if Controls.ui_pressed("a"):
				Game.equip(_pending)
				Audio.sfx("equip")
				desc.text = UIKit.markup("Equipaste *%s*." % Data.item_name(_pending))
				_state = "list"
				_fill()
			elif Controls.ui_pressed("b"):
				Audio.sfx("menu_back")
				_state = "list"
				_upd()
			return
	list.handle_nav()
	if Controls.ui_dir("left") or Controls.ui_dir("right"):
		_tab = (_tab + (1 if Input.is_action_pressed("right") else -1) + TABS.size()) % TABS.size()
		Game.set_var("_craft_tab", _tab)
		Audio.sfx("menu_move")
		list.index = 0
		_fill()
	elif Controls.ui_pressed("b"):
		Audio.sfx("menu_back")
		close()
	elif Controls.ui_pressed("a") and not _ids.is_empty():
		var id: String = _ids[list.index]
		var out: String = Data.recipes[id]["out"]
		if Data.items[out].get("key", false) and Game.has_item(out):
			Audio.sfx("cancel")
			desc.text = "Ya tienes este objeto."
			return
		if not Game.can_craft(id):
			Audio.sfx("cancel")
			_upd()
			return
		Audio.sfx("menu_select")
		_pending = id
		_state = "confirm"
		desc.text = UIKit.markup("¿Fabricar *%s*? Se usarán los materiales.\n*A* fabricar · *B* volver" % Data.item_name(out))


func _do_craft(id: String) -> void:
	var out: String = Data.recipes[id]["out"]
	var slot: String = Data.items[out].get("slot", "")
	var before: String = Game.equipped(slot) if slot != "" else ""
	if not Game.craft(id):
		Audio.sfx("cancel")
		_state = "list"
		_upd()
		return
	Audio.sfx("craft")
	_fill()
	if slot != "" and Game.equipped(slot) != out:
		_pending = out
		_state = "equip"
		desc.text = UIKit.markup("¡Fabricaste *%s*! ¿Equiparlo ahora en lugar de %s?\n*A* equipar · *B* más tarde" % [Data.item_name(out), Data.item_name(before)])
	else:
		_state = "list"
		desc.text = UIKit.markup("¡Fabricaste *%s*!" % Data.item_name(out) + ("\nYa lo llevas equipado." if slot != "" else ""))
