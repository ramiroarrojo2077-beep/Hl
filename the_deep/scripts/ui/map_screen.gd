extends Screen
## Mapa: carta del océano (regiones descubiertas y rutas) y plano de la zona explorada.

var view := 0
var canvas: Control
var tab_label: Label
var info: Label
var _t := 0.0
var _sel := 0
var _regions: Array = []


func build() -> void:
	var tb := title_bar("")
	tab_label = UIKit.label("", Vector2(8, 2), false)
	tb.add_child(tab_label)
	canvas = Control.new()
	canvas.position = Vector2(0, 18)
	canvas.size = Vector2(240, 122)
	canvas.mouse_filter = Control.MOUSE_FILTER_IGNORE
	canvas.draw.connect(_draw_map)
	body.add_child(canvas)
	var inf := UIKit.frame("dialog", Rect2(0, 138, 240, 22))
	body.add_child(inf)
	info = UIKit.label("", Vector2(8, 4), true)
	inf.add_child(info)
	_regions = Data.world.get("regions", {}).keys()
	var cur := _region_of(Game.state["map"])
	_sel = maxi(0, _regions.find(cur))
	_refresh()


func _region_of(map_id: String) -> String:
	for r in _regions:
		if map_id in Data.world["regions"][r].get("maps", []):
			return r
	return ""


func _region_visited(r: String) -> bool:
	for m in Data.world["regions"][r].get("maps", []):
		if m in Game.state["visited_maps"]:
			return true
	return false


func _refresh() -> void:
	tab_label.text = "◀ %s ▶" % ["CARTA DEL OCÉANO", "PLANO DE ZONA"][view]
	if view == 0:
		var r: String = _regions[_sel]
		var d: Dictionary = Data.world["regions"][r]
		info.text = ("%s · %s" % [d["name"], d.get("depth", "")]) if _region_visited(r) else "Zona sin explorar"
	else:
		var meta: Dictionary = Data.get_map(Game.state["map"])["meta"]
		var n := 0
		for p in meta.get("pois", []):
			if Game.state["pois"].has("%s:%s" % [Game.state["map"], p["name"]]):
				n += 1
		info.text = "%s · lugares %d/%d" % [meta.get("name", ""), n, meta.get("pois", []).size()]
	canvas.queue_redraw()


func tick(delta: float) -> void:
	_t += delta
	canvas.queue_redraw()


func _draw_map() -> void:
	if view == 0:
		_draw_world()
	else:
		_draw_zone()


func _draw_world() -> void:
	var c := canvas
	c.draw_rect(Rect2(0, 0, 240, 122), Color(0.1, 0.22, 0.36))
	# franjas de profundidad
	for i in 6:
		c.draw_rect(Rect2(0, 10 + i * 19, 240, 19), Color(0.06, 0.16, 0.3, 0.1 + i * 0.12))
	for y in range(0, 122, 8):
		for x in range((y / 8) % 2 * 4, 240, 16):
			c.draw_rect(Rect2(x, y, 1, 1), Color(0.4, 0.6, 0.8, 0.15))
	c.draw_rect(Rect2(0, 0, 240, 4), Color(0.6, 0.85, 1.0, 0.5))
	var regs: Dictionary = Data.world["regions"]
	for r in regs.keys():
		var a: Dictionary = regs[r]
		for l in a.get("links", []):
			if not regs.has(l):
				continue
			var b: Dictionary = regs[l]
			var vis := _region_visited(r) and _region_visited(l)
			var p1 := Vector2(a["x"], a["y"])
			var p2 := Vector2(b["x"], b["y"])
			var n := int(p1.distance_to(p2) / 3.0)
			for k in n:
				if k % 2 == 0:
					var p := p1.lerp(p2, float(k) / n).floor()
					c.draw_rect(Rect2(p, Vector2(1, 1)), Color(0.9, 0.85, 0.6, 0.9 if vis else 0.25))
	var cur := _region_of(Game.state["map"])
	for i in _regions.size():
		var r: String = _regions[i]
		var a: Dictionary = regs[r]
		var p := Vector2(a["x"], a["y"]) - Vector2(4, 4)
		var vis := _region_visited(r)
		var col := Color(a.get("color", "#40a0c0")) if vis else Color(0.2, 0.28, 0.38)
		c.draw_rect(Rect2(p - Vector2(1, 1), Vector2(10, 10)), Color(0.05, 0.08, 0.14))
		c.draw_rect(Rect2(p, Vector2(8, 8)), col)
		c.draw_rect(Rect2(p, Vector2(8, 1)), col.lightened(0.35))
		if i == _sel and int(_t * 4.0) % 2 == 0:
			c.draw_rect(Rect2(p - Vector2(3, 3), Vector2(14, 14)), Color(1, 0.9, 0.4), false, 1.0)
		if r == cur:
			var bob := 1 if int(_t * 3.0) % 2 == 0 else 0
			c.draw_rect(Rect2(p + Vector2(2, -6 - bob), Vector2(4, 4)), Color(0.95, 0.35, 0.3))
			c.draw_rect(Rect2(p + Vector2(3, -2 - bob), Vector2(2, 2)), Color(0.95, 0.35, 0.3))
		if vis:
			var nm: String = a.get("short", a["name"])
			var w := UIKit.text_width(nm)
			var lp := p + Vector2(4 - w / 2.0, 9)
			c.draw_string(UIKit.FONT, lp + Vector2(1, 10), nm, HORIZONTAL_ALIGNMENT_LEFT, -1, UIKit.FS, Color(0.05, 0.08, 0.14))
			c.draw_string(UIKit.FONT, lp + Vector2(0, 9), nm, HORIZONTAL_ALIGNMENT_LEFT, -1, UIKit.FS, Color(0.95, 0.95, 0.9))


func _draw_zone() -> void:
	var c := canvas
	c.draw_rect(Rect2(0, 0, 240, 122), Color(0.04, 0.06, 0.1))
	var mid: String = Game.state["map"]
	var m: Dictionary = Data.get_map(mid)
	var w: int = m["w"]
	var h: int = m["h"]
	var s := maxi(1, mini(int(236 / w), int(118 / h)))
	var off := Vector2((240 - w * s) / 2, (122 - h * s) / 2).floor()
	var ex: String = Game.state["explored"].get(mid, "")
	var meta: Dictionary = m["meta"]
	var region: String = meta.get("region", "")
	var base := Color(Data.world.get("regions", {}).get(region, {}).get("color", "#3a7ca0"))
	var markers: Dictionary = meta.get("markers", {})
	for y in h:
		var row: String = m["rows"][y]
		for x in w:
			if ex.length() == w * h and ex[y * w + x] != "1":
				continue
			var ch := row[x]
			if markers.has(ch):
				ch = str(markers[ch].get("floor", "."))
			var col: Color
			match ch:
				"#", "%", "X", "+":
					col = base.darkened(0.7)
				"~":
					col = Color(0.9, 0.35, 0.15)
				"\"":
					col = base.lerp(Color(0.3, 0.7, 0.35), 0.5)
				"0":
					col = Color(0.6, 0.9, 1.0)
				">", "<", "^", "v":
					col = base.lightened(0.25)
				_:
					col = base
			c.draw_rect(Rect2(off + Vector2(x * s, y * s), Vector2(s, s)), col)
	for p in meta.get("pois", []):
		if Game.state["pois"].has("%s:%s" % [mid, p["name"]]):
			c.draw_rect(Rect2(off + Vector2(int(p["x"]) * s - 1, int(p["y"]) * s - 1), Vector2(s + 2, s + 2)), Color(1, 0.85, 0.3))
	if int(_t * 4.0) % 2 == 0:
		c.draw_rect(Rect2(off + Vector2(int(Game.state["x"]) * s - 1, int(Game.state["y"]) * s - 1), Vector2(s + 2, s + 2)), Color(1, 0.3, 0.3))


func handle_input() -> void:
	if Controls.ui_pressed("b"):
		Audio.sfx("menu_back")
		close()
	elif Controls.ui_pressed("a"):
		view = 1 - view
		Audio.sfx("menu_select")
		_refresh()
	elif view == 0 and (Controls.ui_dir("left") or Controls.ui_dir("right") or Controls.ui_dir("up") or Controls.ui_dir("down")):
		_sel = (_sel + (1 if Input.is_action_pressed("right") or Input.is_action_pressed("down") else -1) + _regions.size()) % _regions.size()
		Audio.sfx("menu_move")
		_refresh()
