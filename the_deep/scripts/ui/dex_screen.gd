extends Screen
## ABYSSDEX: lista de especies (registradas, vistas como silueta, desconocidas) y ficha detallada.

const BEHAVIOR_NAMES := {
	"curious": "Curiosa", "school": "En cardumen", "shy": "Tímida", "crawl": "Rastrera", "static": "Inmóvil",
	"drift": "A la deriva", "burrow": "Se entierra", "calm": "Tranquila", "territorial": "Territorial",
	"ambush": "Al acecho", "still_only": "Sólo ante la quietud", "event": "Aparición única",
	"luminous": "Luminosa", "patient": "Sólo a oscuras y en calma",
}

var list: ListView
var preview_bg: ColorRect
var preview: TextureRect
var p_name: Label
var p_info: Label
var counts: Label
var detail: Control
var d_sprite: TextureRect
var d_title: Label
var d_info: Label
var d_text: RichTextLabel
var d_page := 0
var _ids: Array = []
var _anim := 0.0
var _sil: ShaderMaterial


func build() -> void:
	title_bar("ABYSSDEX")
	counts = UIKit.label("", Vector2(0, 2), false)
	body.add_child(counts)
	counts.text = "Registradas %d · Vistas %d / %d" % [Game.species_count(), Game.seen_count(), Data.creature_order.size()]
	counts.position.x = 234 - UIKit.text_width(counts.text)
	var lf := UIKit.frame("menu", Rect2(0, 18, 122, 142))
	body.add_child(lf)
	list = ListView.new().setup(118, 10, 13)
	list.position = Vector2(2, 6)
	lf.add_child(list)
	_ids = Data.creature_order
	var its: Array = []
	for id in _ids:
		var c: Dictionary = Data.creatures[id]
		var num := "%03d " % int(c["num"])
		if Game.species_known(id):
			its.append({"text": num + c["name"], "right": "★"})
		elif Game.species_seen(id):
			its.append({"text": num + c["name"], "right": "☆", "color": Color(0.38, 0.4, 0.5)})
		else:
			its.append({"text": num + "- - - - -", "color": UIKit.GREY})
	list.set_items(its, false)
	list.index = int(Game.get_var("_dex_idx", 0))
	list.set_items(its)
	var rf := UIKit.frame("dark", Rect2(122, 18, 118, 142))
	body.add_child(rf)
	preview_bg = UIKit.rect(Rect2(8, 8, 102, 74), Color(0.1, 0.3, 0.45))
	rf.add_child(preview_bg)
	preview = TextureRect.new()
	preview.mouse_filter = Control.MOUSE_FILTER_IGNORE
	preview.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	rf.add_child(preview)
	p_name = UIKit.label("", Vector2(8, 86), false)
	rf.add_child(p_name)
	p_info = UIKit.label("", Vector2(8, 100), false, 104)
	rf.add_child(p_info)
	_sil = ShaderMaterial.new()
	_sil.shader = preload("res://shaders/silhouette.gdshader")
	list.moved.connect(func(_i): _update_preview())
	_build_detail()
	_update_preview()


func _visited_region(r: String) -> bool:
	var maps: Array = Data.world.get("regions", {}).get(r, {}).get("maps", [r])
	for m in maps:
		if m in Game.state["visited_maps"]:
			return true
	return false


func _region_total(r: String) -> int:
	var n := 0
	for id in _ids:
		if r in Data.creatures[id]["regions"]:
			n += 1
	return n


func _region_known(r: String) -> int:
	var n := 0
	for id in _ids:
		if r in Data.creatures[id]["regions"] and Game.species_known(id):
			n += 1
	return n


func _region_name(r: String) -> String:
	return Data.world.get("regions", {}).get(r, {}).get("name", r.capitalize())


func _region_color(r: String) -> Color:
	return Color(Data.world.get("regions", {}).get(r, {}).get("color", "#1a4c6c"))


func _set_sprite(tr: TextureRect, id: String, box: Rect2, frame: int) -> void:
	var c: Dictionary = Data.creatures[id]
	var w := int(c["sheet"]["w"])
	var h := int(c["sheet"]["h"])
	var sc := 3 if maxi(w, h) <= 16 else (2 if maxi(w, h) <= 32 else 2)
	if w * sc > box.size.x:
		sc = 1
	tr.texture = UIKit.creature_tex(id, frame)
	tr.size = Vector2(w * sc, h * sc)
	tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tr.stretch_mode = TextureRect.STRETCH_SCALE
	tr.position = (box.position + (box.size - tr.size) / 2.0).floor()
	tr.flip_h = true


## Fondo de la ficha: un pedacito del hábitat de la especie (o liso si todavía no se la vio).
func _paint_bg(r: ColorRect, col: Color, habitat: bool) -> void:
	r.color = col
	var tr: TextureRect = r.get_node_or_null("hab")
	if tr == null:
		tr = TextureRect.new()
		tr.name = "hab"
		tr.mouse_filter = Control.MOUSE_FILTER_IGNORE
		tr.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		r.add_child(tr)
	tr.visible = habitat
	if habitat:
		tr.texture = UIKit.habitat_texture(col, int(r.size.x), int(r.size.y))
		tr.size = r.size


func _update_preview() -> void:
	var id: String = _ids[list.index]
	var c: Dictionary = Data.creatures[id]
	var known := Game.species_known(id)
	var seen := Game.species_seen(id)
	preview.visible = seen
	_paint_bg(preview_bg, _region_color(c["regions"][0]).darkened(0.35) if seen else Color(0.08, 0.12, 0.2), seen)
	if seen:
		_set_sprite(preview, id, Rect2(8, 8, 102, 74), 0)
		preview.material = null if known else _sil
	p_name.text = c["name"] if seen else "???"
	if known:
		var reg: String = c["regions"][0]
		p_info.text = "%s\n%s\nRegión: %d/%d" % [_region_name(reg), c["depth"], _region_known(reg), _region_total(reg)]
		if int(c["rarity"]) >= 4:
			p_name.text += " ✦"
	elif seen:
		p_info.text = "Vista, sin registro.\nFotografíala."
	else:
		# pista progresiva: la región se revela cuando ya la visitaste
		var hint := ""
		for r in c["regions"]:
			if _visited_region(r):
				hint = _region_name(r)
				break
		p_info.text = ("Pista: vive en\n%s." % hint) if hint != "" else "Sin datos."


func tick(delta: float) -> void:
	_anim += delta
	if preview.visible and not detail.visible:
		var id: String = _ids[list.index]
		preview.texture = UIKit.creature_tex(id, int(_anim * 5.0) % 4)
	if detail.visible:
		var id: String = _ids[list.index]
		d_sprite.texture = UIKit.creature_tex(id, int(_anim * 5.0) % 4)
		d_sprite.position.y = d_sprite.get_meta("y0", d_sprite.position.y) + (1 if int(_anim * 2.0) % 2 == 0 else 0)


func _build_detail() -> void:
	detail = Control.new()
	detail.size = Vector2(240, 160)
	detail.mouse_filter = Control.MOUSE_FILTER_IGNORE
	detail.visible = false
	body.add_child(detail)
	detail.add_child(UIKit.rect(Rect2(0, 0, 240, 160), Color(0.05, 0.09, 0.16)))
	var tb := UIKit.frame("tab", Rect2(0, 0, 240, 18))
	detail.add_child(tb)
	d_title = UIKit.label("", Vector2(8, 2), false)
	tb.add_child(d_title)
	var sf := UIKit.frame("dark", Rect2(0, 18, 96, 76))
	detail.add_child(sf)
	var bg := UIKit.rect(Rect2(6, 6, 84, 64), Color(0.1, 0.3, 0.45))
	bg.name = "bg"
	sf.add_child(bg)
	d_sprite = TextureRect.new()
	d_sprite.mouse_filter = Control.MOUSE_FILTER_IGNORE
	sf.add_child(d_sprite)
	var inf := UIKit.frame("menu", Rect2(96, 18, 144, 76))
	detail.add_child(inf)
	d_info = UIKit.label("", Vector2(8, 5), true, 132)
	inf.add_child(d_info)
	var tf := UIKit.frame("dialog", Rect2(0, 94, 240, 66))
	detail.add_child(tf)
	d_text = UIKit.rich(Vector2(8, 5), Vector2(224, 56))
	tf.add_child(d_text)


func _show_detail() -> void:
	var id: String = _ids[list.index]
	var c: Dictionary = Data.creatures[id]
	var e: Dictionary = Game.state["species"].get(id, {})
	var scans := int(e.get("scans", 0))
	d_title.text = "N.º %03d  %s" % [int(c["num"]), c["name"]] + ("   ✦ ESPECIE RARA" if int(c["rarity"]) >= 4 else "")
	UIKit.style_label(d_title, false, UIKit.GOLD if int(c["rarity"]) >= 4 else Color(0, 0, 0, 0))
	var sf: NinePatchRect = d_sprite.get_parent()
	_paint_bg(sf.get_node("bg") as ColorRect, _region_color(c["regions"][0]).darkened(0.35), true)
	_set_sprite(d_sprite, id, Rect2(6, 6, 84, 64), 0)
	d_sprite.set_meta("y0", d_sprite.position.y)
	var stars := "★".repeat(int(c["rarity"])) + "☆".repeat(5 - int(c["rarity"]))
	var regs: Array = []
	for r in c["regions"]:
		regs.append(_region_name(r))
	var beh: String = BEHAVIOR_NAMES.get(c["behavior"], "") if scans >= 3 or c["behavior"] == "event" else "???"
	d_info.text = "Hábitat: %s\nProfundidad: %s\nRareza: %s\nConducta: %s\nEjemplares: %d" % [", ".join(regs), c["depth"], stars, beh, scans]
	d_page = 0
	_detail_text()
	detail.visible = true


func _detail_text() -> void:
	var id: String = _ids[list.index]
	var c: Dictionary = Data.creatures[id]
	var scans := int(Game.state["species"].get(id, {}).get("scans", 0))
	var t := ""
	var pages := 3 if c.has("note") else 2
	if d_page == 0:
		t = str(c["desc"])
	elif d_page == 2:
		t = "*Nota de campo* — " + str(c["note"])
	elif scans >= 3 or c["behavior"] == "event":
		t = "*Conducta:* %s\n*Rasgo:* %s" % [c["behavior_text"], c["special"]]
	else:
		t = "*Conducta:* se desbloquea al fotografiar 3 ejemplares distintos (%d/3).\n*Rasgo:* %s" % [scans, c["special"]]
	var lines := UIKit.wrap(t, 222)
	d_text.text = UIKit.markup("\n".join(lines.slice(0, 4)), UIKit.BLUE) + ("  ▶" if d_page < pages - 1 else "")


func handle_input() -> void:
	if detail.visible:
		if Controls.ui_pressed("b"):
			Audio.sfx("menu_back")
			detail.visible = false
			return
		var pages := 3 if Data.creatures[_ids[list.index]].has("note") else 2
		if Controls.ui_pressed("a") or Controls.ui_dir("right") and d_page < pages - 1:
			d_page = (d_page + 1) % pages
			Audio.sfx("menu_move")
			_detail_text()
			return
		if Controls.ui_dir("up") or Controls.ui_dir("down"):
			var step := -1 if Input.is_action_pressed("up") else 1
			var i := list.index
			for k in _ids.size():
				i = (i + step + _ids.size()) % _ids.size()
				if Game.species_seen(_ids[i]) and Game.species_known(_ids[i]):
					break
			if i != list.index:
				list.index = i
				list._fix_scroll()
				list.refresh()
				Audio.sfx("menu_move")
				_update_preview()
				_show_detail()
		return
	list.handle_nav()
	if Controls.ui_pressed("b"):
		Audio.sfx("menu_back")
		Game.set_var("_dex_idx", list.index)
		close()
	elif Controls.ui_pressed("a"):
		if Game.species_known(_ids[list.index]):
			Audio.sfx("menu_select")
			_show_detail()
		else:
			Audio.sfx("cancel")
