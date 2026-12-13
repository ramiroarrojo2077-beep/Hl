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
	canvas.size = Vector2(240, 110)
	canvas.mouse_filter = Control.MOUSE_FILTER_IGNORE
	canvas.draw.connect(_draw_map)
	body.add_child(canvas)
	var inf := UIKit.frame("dialog", Rect2(0, 128, 240, 32))
	body.add_child(inf)
	info = UIKit.label("", Vector2(8, 3), true)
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


const SUIT_NAMES := {1: "Traje reforzado", 2: "Traje abisal"}


## Equipo que exige una región: [texto, cumplido].
func _requirements(r: String) -> Array:
	var press := 0
	var dark := false
	var hot := false
	for m in Data.world["regions"][r].get("maps", []):
		var meta: Dictionary = Data.get_map(m)["meta"]
		press = maxi(press, int(meta.get("pressure", 0)))
		dark = dark or bool(meta.get("dark", false))
		hot = hot or str(meta.get("temp", "normal")) != "normal"
	var out := []
	if press > 0:
		out.append([SUIT_NAMES.get(press, "Traje"), Game.pressure_level() >= press])
	if dark:
		out.append(["Lámpara", Game.has_item("lampara")])
	if hot:
		out.append(["Módulo térmico", Game.thermal_level() >= 1])
	return out


## ¿Hay alguna entrada a la región desde un mapa ya visitado cuya condición se cumple?
func _route_open(r: String) -> bool:
	var targets: Array = Data.world["regions"][r].get("maps", [])
	for vm in Game.state["visited_maps"]:
		for mk in Data.get_map(vm)["meta"].get("markers", {}).values():
			if mk.get("kind", "") != "warp" or not (mk.get("to", "") in targets):
				continue
			if not Game.eval_cond(str(mk.get("req", ""))):
				continue
			var blocked := false
			for opt in mk.get("d_if", []):
				if Game.eval_cond(str(opt.get("if", ""))):
					blocked = true
			if not blocked:
				return true
	return false


## visited · open (nueva, se puede ir) · blocked (conocida pero cerrada) · unknown
func _region_state(r: String) -> String:
	if _region_visited(r):
		return "visited"
	var regs: Dictionary = Data.world["regions"]
	var adj := false
	for o in regs.keys():
		if _region_visited(o) and (r in regs[o].get("links", []) or o in regs[r].get("links", [])):
			adj = true
	if not adj:
		return "unknown"
	var gear := true
	for q in _requirements(r):
		gear = gear and bool(q[1])
	return "open" if gear and _route_open(r) else "blocked"


## Cofres y escondites encontrados en la región.
func _secrets(r: String) -> Vector2i:
	var found := 0
	var total := 0
	for m in Data.world["regions"][r].get("maps", []):
		var mp: Dictionary = Data.get_map(m)
		var markers: Dictionary = mp["meta"].get("markers", {})
		for y in mp["h"]:
			var row: String = mp["rows"][y]
			for x in mp["w"]:
				var ch := row[x]
				if markers.has(ch) and str(markers[ch].get("kind", "")) in ["chest", "hidden"]:
					total += 1
					var pid: String = markers[ch].get("id", "%s:%d:%d" % [m, x, y])
					if Game.state["opened"].has(pid):
						found += 1
	return Vector2i(found, total)


func _rpos(a: Dictionary) -> Vector2:
	return Vector2(float(a["x"]), 4.0 + float(a["y"]) * 0.86).floor()


func _refresh() -> void:
	tab_label.text = "◀ %s ▶" % ["CARTA DEL OCÉANO", "PLANO DE ZONA"][view]
	if view == 0:
		var r: String = _regions[_sel]
		var d: Dictionary = Data.world["regions"][r]
		var st := _region_state(r)
		var l1 := ""
		match st:
			"visited":
				var sc := _secrets(r)
				l1 = "%s · %s · secretos %d/%d" % [d["name"], d.get("depth", ""), sc.x, sc.y]
			"open":
				l1 = "¡Nueva zona accesible! (%s)" % d.get("depth", "")
			"blocked":
				l1 = "Ruta bloqueada · %s" % d.get("depth", "")
			_:
				l1 = "Zona sin explorar"
		var reqs := _requirements(r)
		var parts: Array = []
		for q in reqs:
			parts.append("%s %s" % [q[0], "✓" if q[1] else "✗"])
		var l2: String = ("Equipo: " + ", ".join(parts)) if not parts.is_empty() else "Sin equipo especial"
		if st == "blocked" and parts.all(func(x): return x.ends_with("✓")):
			l2 = "La historia todavía no abre este paso."
		info.text = l1 + "\n" + (l2 if st != "unknown" else "")
	else:
		var meta: Dictionary = Data.get_map(Game.state["map"])["meta"]
		var n := 0
		var tot := 0
		for p in meta.get("pois", []):
			if not Game.eval_cond(str(p.get("if", ""))):
				continue
			tot += 1
			if Game.state["pois"].has("%s:%s" % [Game.state["map"], p["name"]]):
				n += 1
		info.text = "%s · lugares %d/%d" % [meta.get("name", ""), n, tot]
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
	c.draw_rect(Rect2(0, 0, 240, 110), Color(0.1, 0.22, 0.36))
	# franjas de profundidad
	for i in 6:
		c.draw_rect(Rect2(0, 10 + i * 17, 240, 17), Color(0.06, 0.16, 0.3, 0.1 + i * 0.12))
	for y in range(0, 110, 8):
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
			var p1 := _rpos(a)
			var p2 := _rpos(b)
			var sa := _region_state(r)
			var sb := _region_state(l)
			var col := Color(0.9, 0.85, 0.6, 0.9 if vis else 0.25)
			var touches := (sa == "visited" and sb in ["open", "blocked"]) or (sb == "visited" and sa in ["open", "blocked"])
			if touches:
				var blocked := sa == "blocked" or sb == "blocked"
				col = Color(0.95, 0.35, 0.3, 0.9) if blocked else Color(1.0, 0.92, 0.5, 0.6 + 0.4 * float(int(_t * 3.0) % 2))
			var n := int(p1.distance_to(p2) / 3.0)
			for k in n:
				if k % 2 == 0:
					var p := p1.lerp(p2, float(k) / n).floor()
					c.draw_rect(Rect2(p, Vector2(1, 1)), col)
			if touches and (sa == "blocked" or sb == "blocked"):
				var mpt := p1.lerp(p2, 0.5).floor()
				for k in range(-2, 3):
					c.draw_rect(Rect2(mpt + Vector2(k, k), Vector2(1, 1)), Color(1, 0.3, 0.25))
					c.draw_rect(Rect2(mpt + Vector2(k, -k), Vector2(1, 1)), Color(1, 0.3, 0.25))
	var cur := _region_of(Game.state["map"])
	for i in _regions.size():
		var r: String = _regions[i]
		var a: Dictionary = regs[r]
		var p := _rpos(a) - Vector2(4, 4)
		var vis := _region_visited(r)
		var st := _region_state(r)
		var col := Color(a.get("color", "#40a0c0")) if vis else Color(0.2, 0.28, 0.38)
		if st == "open":
			col = Color(a.get("color", "#40a0c0")).darkened(0.35)
		c.draw_rect(Rect2(p - Vector2(1, 1), Vector2(10, 10)), Color(0.05, 0.08, 0.14))
		c.draw_rect(Rect2(p, Vector2(8, 8)), col)
		c.draw_rect(Rect2(p, Vector2(8, 1)), col.lightened(0.35))
		if st == "open" and int(_t * 2.0) % 2 == 0:
			c.draw_rect(Rect2(p - Vector2(2, 2), Vector2(12, 12)), Color(1, 1, 1, 0.9), false, 1.0)
			c.draw_string(UIKit.FONT, p + Vector2(-6, -3), "¡NUEVO!", HORIZONTAL_ALIGNMENT_LEFT, -1, UIKit.FS, Color(1, 0.95, 0.5))
		elif st == "blocked":
			c.draw_rect(Rect2(p + Vector2(2, 2), Vector2(4, 4)), Color(0.9, 0.3, 0.25))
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
	c.draw_rect(Rect2(0, 0, 240, 110), Color(0.04, 0.06, 0.1))
	var mid: String = Game.state["map"]
	var m: Dictionary = Data.get_map(mid)
	var w: int = m["w"]
	var h: int = m["h"]
	var s := maxi(1, mini(int(236 / w), int(106 / h)))
	var off := Vector2((240 - w * s) / 2, (110 - h * s) / 2).floor()
	var ex: String = Game.state["explored"].get(mid, "")
	var meta: Dictionary = m["meta"]
	var region: String = meta.get("region", "")
	var base := Color(Data.world.get("regions", {}).get(region, {}).get("color", "#3a7ca0"))
	var markers: Dictionary = meta.get("markers", {})
	var mrows := Data.rows_for(mid)
	for y in h:
		var row: String = mrows[y]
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
