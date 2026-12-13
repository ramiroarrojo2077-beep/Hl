extends Screen
## Pantalla de título animada: rayos de luz, burbujas, criaturas en silueta, menú y nombre del jugador.

signal finished(result: Dictionary)

const KEYS := ["ABCDEFGHIJ", "KLMNÑOPQRS", "TUVWXYZ-'.", "abcdefghij", "klmnñopqrs", "tuvwxyz áé"]

var bg: Control
var logo: TextureRect
var sub: Label
var press: Label
var menu_box: NinePatchRect
var list: ListView
var _t := 0.0
var _state := "press"
var _bubbles: Array = []
var _fish: Array = []
var _opts: Array = []
# ingreso de nombre
var name_box: Control
var name_label: Label
var key_labels: Array = []
var key_cursor: NinePatchRect
var _kx := 0
var _ky := 0
var _name := ""
var _slot := 0


func build() -> void:
	backdrop.color = Color(0.02, 0.05, 0.1)
	bg = Control.new()
	bg.size = Vector2(_sw(), 160)
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bg.clip_contents = true
	bg.draw.connect(_draw_bg)
	body.add_child(bg)
	logo = TextureRect.new()
	logo.texture = UIKit.tex("res://assets/ui/logo.png")
	logo.position = Vector2(45, 22)
	logo.mouse_filter = Control.MOUSE_FILTER_IGNORE
	body.add_child(logo)
	sub = UIKit.label("Una señal bajo el arrecife", Vector2(0, 54), false)
	UIKit.style_label(sub, false, Color(0.7, 0.9, 1.0))
	sub.position.x = (240 - UIKit.text_width(sub.text)) / 2.0
	body.add_child(sub)
	press = UIKit.label("Pulsa A para comenzar", Vector2(0, 112), false)
	press.position.x = (240 - UIKit.text_width(press.text)) / 2.0
	body.add_child(press)
	var ver := UIKit.label("v1.2", Vector2(4, 148), false)
	ver.modulate.a = 0.5
	body.add_child(ver)
	menu_box = UIKit.frame("menu", Rect2(70, 74, 100, 62))
	menu_box.visible = false
	body.add_child(menu_box)
	list = ListView.new().setup(96, 4, 13)
	list.position = Vector2(2, 5)
	menu_box.add_child(list)
	for i in int(14 * _sw() / 240.0):
		_bubbles.append(Vector3(randf() * _sw(), randf() * 160, randf_range(6, 16)))
	var known: Array = Data.creature_order.slice(0, 12)
	for i in int(5 * _sw() / 240.0):
		_fish.append({"id": known[randi() % known.size()], "x": randf() * (_sw() + 40) - 20, "y": randf_range(70, 140), "v": randf_range(6, 14) * (1 if randi() % 2 == 0 else -1)})
	_build_name()
	Audio.play_music("title")


## Ancho real de la pantalla en píxeles del juego (más de 240 en móviles alargados).
func _sw() -> float:
	return maxf(240.0, UIKit.screen().x)


func _draw_bg() -> void:
	var W := int(ceilf(_sw()))
	# degradado por bandas (estilo 16 bits)
	var cols := [Color("#2a7cb8"), Color("#2068a4"), Color("#1a5690"), Color("#15467a"), Color("#103866"), Color("#0c2c52"), Color("#08203e"), Color("#06162c")]
	for i in cols.size():
		bg.draw_rect(Rect2(0, i * 20, W, 20), cols[i])
		if i > 0:
			for x in range(0, W, 2):
				bg.draw_rect(Rect2(x + (i % 2), i * 20, 1, 1), cols[i - 1])
	# rayos de luz
	for k in int(ceilf(W / 52.0)):
		var x0 := 20.0 + k * 52.0 + sin(_t * 0.4 + k) * 8.0
		for y in range(0, 110, 2):
			var w := 6.0 + y * 0.12
			var a := 0.10 * (1.0 - y / 110.0)
			bg.draw_rect(Rect2(x0 + y * 0.35, y, w, 2), Color(0.75, 0.95, 1.0, a))
	# criaturas en silueta
	for f in _fish:
		var tex := UIKit.creature_tex(f["id"], int(_t * 5.0) % 4)
		var sz: Vector2 = tex.region.size
		bg.draw_texture_rect(tex, Rect2(Vector2(f["x"], f["y"]).floor(), sz * (Vector2(-1, 1) if f["v"] > 0 else Vector2.ONE)), false, Color(0.05, 0.14, 0.26, 0.85))
	# arrecife inferior
	for x in range(0, W, 4):
		var h := 8 + int(5 * sin(x * 0.13) + 3 * sin(x * 0.41))
		bg.draw_rect(Rect2(x, 160 - h, 4, h), Color("#0a1c30"))
		if (x / 4) % 7 == 0:
			var sway := int(sin(_t * 1.5 + x) * 2.0)
			for y in range(0, 22, 2):
				bg.draw_rect(Rect2(x + sway * (y / 22.0), 160 - h - y, 2, 2), Color("#0e2a3c"))
	for b in _bubbles:
		bg.draw_rect(Rect2(Vector2(b.x + sin(_t * 2.0 + b.y) * 1.5, b.y).floor(), Vector2(2, 2)), Color(0.8, 0.95, 1.0, 0.6))


func tick(delta: float) -> void:
	_t += delta
	for i in _bubbles.size():
		var b: Vector3 = _bubbles[i]
		b.y -= b.z * delta
		if b.y < -4:
			b = Vector3(randf() * _sw(), 164, randf_range(6, 16))
		_bubbles[i] = b
	for f in _fish:
		f["x"] += f["v"] * delta
		if f["x"] > _sw() + 30:
			f["x"] = -30
		elif f["x"] < -30:
			f["x"] = _sw() + 30
	# el fondo ocupa todo el ancho real; el contenido sigue centrado
	bg.position = Vector2(-UIKit.center_offset().x, 0)
	bg.size = Vector2(_sw(), 160)
	logo.position.y = 22 + (1 if int(_t * 1.5) % 2 == 0 else 0)
	press.visible = _state == "press" and int(_t * 2.0) % 2 == 0
	bg.queue_redraw()


func _open_menu() -> void:
	_state = "menu"
	_opts = []
	if SaveSystem.any_save():
		_opts.append("Continuar")
	_opts.append("Nueva partida")
	if SaveSystem.any_save():
		_opts.append("Cargar")
	_opts.append("Opciones")
	var its: Array = []
	for o in _opts:
		its.append({"text": o})
	list.rows = _opts.size()
	list.set_items(its, false)
	menu_box.size.y = 10 + _opts.size() * 13
	menu_box.visible = true


func handle_input() -> void:
	match _state:
		"press":
			if Controls.ui_pressed("a") or Controls.ui_pressed("start"):
				Audio.sfx("menu_select")
				_open_menu()
		"menu":
			list.handle_nav()
			if Controls.ui_pressed("b"):
				menu_box.visible = false
				_state = "press"
			elif Controls.ui_pressed("a"):
				Audio.sfx("menu_select")
				match _opts[list.index]:
					"Continuar":
						_finish({"mode": "load", "slot": SaveSystem.latest_slot()})
					"Nueva partida":
						_slot = _free_slot()
						_start_name()
					"Cargar":
						var s = load("res://scripts/ui/save_screen.gd").new()
						s.mode = "load"
						active = false
						get_parent().add_child(s)
						await s.closed
						active = true
						_cool = 0.1
						if s.loaded_slot >= 0:
							_finish({"mode": "load", "slot": s.loaded_slot})
					"Opciones":
						await open_child("res://scripts/ui/options_screen.gd")
		"name":
			_name_input()


func _free_slot() -> int:
	for i in SaveSystem.SLOTS:
		if not SaveSystem.has_slot(i):
			return i
	return SaveSystem.latest_slot()


func _finish(r: Dictionary) -> void:
	active = false
	Audio.stop_music(0.8)
	var t := create_tween()
	t.tween_property(self, "modulate", Color(0, 0, 0, 1), 0.8)
	await t.finished
	finished.emit(r)
	queue_free()


# ------------------------------------------------------------------ nombre
func _build_name() -> void:
	name_box = Control.new()
	name_box.size = Vector2(240, 160)
	name_box.visible = false
	name_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	body.add_child(name_box)
	name_box.add_child(UIKit.rect(Rect2(0, 0, 240, 160), Color(0.05, 0.09, 0.16)))
	var top := UIKit.frame("dialog", Rect2(0, 0, 240, 40))
	name_box.add_child(top)
	var pf := UIKit.frame("portrait", Rect2(2, 2, 36, 36))
	top.add_child(pf)
	var p := TextureRect.new()
	var pt := UIKit.portrait_tex("player", "normal")
	if pt:
		var a := AtlasTexture.new()
		a.atlas = pt.atlas
		a.region = Rect2(pt.region.position + Vector2(4, 2), Vector2(32, 32))
		p.texture = a
	p.position = Vector2(2, 2)
	pf.add_child(p)
	top.add_child(UIKit.label("¿Cómo te llamas?", Vector2(44, 5)))
	name_label = UIKit.label("", Vector2(44, 20))
	UIKit.style_label(name_label, true, UIKit.BLUE)
	top.add_child(name_label)
	var kf := UIKit.frame("menu", Rect2(0, 40, 240, 120))
	name_box.add_child(kf)
	key_cursor = UIKit.frame("select", Rect2(0, 0, 18, 16))
	kf.add_child(key_cursor)
	for j in KEYS.size():
		for i in KEYS[j].length():
			var ch: String = KEYS[j][i]
			var l := UIKit.label(ch, Vector2(16 + i * 18, 6 + j * 15))
			if ch == " ":
				l.text = "_"
			kf.add_child(l)
	var row := KEYS.size()
	for i in 3:
		var txt: String = ["BORRAR", "AL AZAR", "LISTO"][i]
		var l := UIKit.label(txt, Vector2(20 + i * 70, 8 + row * 15))
		UIKit.style_label(l, true, UIKit.ACCENT if i == 2 else UIKit.DARK)
		kf.add_child(l)


func _start_name() -> void:
	_state = "name"
	_name = ""
	_kx = 0
	_ky = 0
	name_box.visible = true
	menu_box.visible = false
	_upd_name()


func _upd_name() -> void:
	name_label.text = _name + ("_" if _name.length() < 10 and int(_t * 3) % 2 == 0 else "")
	if _ky < KEYS.size():
		key_cursor.position = Vector2(12 + _kx * 18, 4 + _ky * 15)
		key_cursor.size = Vector2(16, 15)
	else:
		key_cursor.position = Vector2(14 + _kx * 70, 6 + _ky * 15)
		key_cursor.size = Vector2(UIKit.text_width(["BORRAR", "AL AZAR", "LISTO"][_kx]) + 12, 15)


func _name_input() -> void:
	_upd_name()
	var rows := KEYS.size() + 1
	var moved := false
	if Controls.ui_dir("up"):
		_ky = (_ky - 1 + rows) % rows
		moved = true
	elif Controls.ui_dir("down"):
		_ky = (_ky + 1) % rows
		moved = true
	elif Controls.ui_dir("left"):
		_kx -= 1
		moved = true
	elif Controls.ui_dir("right"):
		_kx += 1
		moved = true
	var cols := 3 if _ky == KEYS.size() else 10
	if moved:
		_kx = (_kx + cols) % cols if _kx < 0 or _kx >= cols else _kx
		if _ky == KEYS.size() and _kx > 2:
			_kx = 2
		Audio.sfx("menu_move")
		_upd_name()
	if Controls.ui_pressed("b"):
		if _name.length() > 0:
			_name = _name.substr(0, _name.length() - 1)
			Audio.sfx("menu_back")
		else:
			name_box.visible = false
			_open_menu()
	elif Controls.ui_pressed("start"):
		_ky = KEYS.size()
		_kx = 2
	elif Controls.ui_pressed("a"):
		if _ky < KEYS.size():
			if _name.length() < 10:
				_name += KEYS[_ky][_kx]
				Audio.sfx("menu_select")
		else:
			match _kx:
				0:
					_name = _name.substr(0, maxi(0, _name.length() - 1))
					Audio.sfx("menu_back")
				1:
					_name = ["Nami", "Leo", "Sol", "Iker", "Luz", "Mar", "Teo", "Ada", "Río", "Noa"][randi() % 10]
					Audio.sfx("menu_select")
				2:
					var n := _name.strip_edges()
					if n == "":
						n = "Nami"
					Audio.sfx("save")
					_finish({"mode": "new", "name": n, "slot": _slot})
