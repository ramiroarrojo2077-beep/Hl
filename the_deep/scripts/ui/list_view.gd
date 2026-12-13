class_name ListView
extends Control
## Lista con cursor y desplazamiento (estilo menús de RPG portátil).
## items: [{text, icon (Texture2D), right, color, disabled}]

signal moved(index: int)

var items: Array = []
var index := 0
var top := 0
var rows := 6
var row_h := 13
var width := 120.0
var dark := true
var _labels: Array = []
var _rights: Array = []
var _icons: Array = []
var _cursor: TextureRect
var _up: TextureRect
var _down: TextureRect
var _t := 0.0
var icon_w := 0


func setup(w: float, r: int, rh := 13, is_dark := true, iw := 0) -> ListView:
	width = w
	rows = r
	row_h = rh
	dark = is_dark
	icon_w = iw
	size = Vector2(w, r * rh)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	for i in rows:
		var ic := TextureRect.new()
		ic.position = Vector2(10, i * row_h + (row_h - 16) / 2.0)
		ic.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(ic)
		_icons.append(ic)
		var l := UIKit.label("", Vector2(10 + icon_w, i * row_h), dark)
		add_child(l)
		_labels.append(l)
		var rl := UIKit.label("", Vector2(0, i * row_h), dark)
		add_child(rl)
		_rights.append(rl)
	_cursor = UIKit.cursor() if dark else TextureRect.new()
	if not dark:
		_cursor.texture = UIKit.tex("res://assets/ui/cursor_white.png")
		_cursor.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_cursor)
	_up = _arrow(true)
	_down = _arrow(false)
	return self


func _arrow(up: bool) -> TextureRect:
	var t := TextureRect.new()
	var a := AtlasTexture.new()
	a.atlas = UIKit.tex("res://assets/ui/arrow_down.png")
	a.region = Rect2(0, 0, 8, 8)
	t.texture = a
	t.flip_v = up
	t.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(t)
	return t


## Recorta 't' para que entre en 'room' píxeles, terminando en «…».
static func fit_text(t: String, room: float) -> String:
	if room <= 0.0 or UIKit.text_width(t) <= room:
		return t
	var s := t
	while s.length() > 1 and UIKit.text_width(s.strip_edges() + "…") > room:
		s = s.substr(0, s.length() - 1)
	return s.strip_edges() + "…"


func set_items(list: Array, keep := true) -> void:
	items = list
	if not keep:
		index = 0
		top = 0
	index = clampi(index, 0, maxi(0, items.size() - 1))
	_fix_scroll()
	refresh()


func _fix_scroll() -> void:
	if index < top:
		top = index
	if index >= top + rows:
		top = index - rows + 1
	top = clampi(top, 0, maxi(0, items.size() - rows))


func refresh() -> void:
	for i in _labels.size():
		var k := top + i if i < rows else 1 << 30
		var l: Label = _labels[i]
		var rl: Label = _rights[i]
		var ic: TextureRect = _icons[i]
		if k < items.size():
			var it: Dictionary = items[k]
			# el texto no puede invadir la columna de la derecha: se recorta con «…»
			var room := width - (10 + icon_w) - 4 - (UIKit.text_width(str(it.get("right", ""))) + 4 if str(it.get("right", "")) != "" else 0.0)
			l.text = fit_text(str(it.get("text", "")), room)
			var col: Color = it.get("color", Color(0, 0, 0, 0))
			if it.get("disabled", false):
				col = UIKit.GREY
			UIKit.style_label(l, dark, col)
			rl.text = str(it.get("right", ""))
			UIKit.style_label(rl, dark, col)
			rl.position.x = width - 6 - UIKit.text_width(rl.text)
			ic.texture = it.get("icon", null)
		else:
			l.text = ""
			rl.text = ""
			ic.texture = null
	_cursor.visible = not items.is_empty()
	_cursor.position = Vector2(1, (index - top) * row_h + (row_h - 8) / 2.0)
	_up.visible = top > 0
	_down.visible = top + rows < items.size()
	_up.position = Vector2(width / 2.0 - 4, -7)
	_down.position = Vector2(width / 2.0 - 4, rows * row_h - 1)


func _process(delta: float) -> void:
	_t += delta
	var o := 1 if int(_t * 3.0) % 2 == 0 else 0
	_up.position.y = -7 - o
	_down.position.y = rows * row_h - 1 + o


## Procesa arriba/abajo. Devuelve true si se movió.
func handle_nav() -> bool:
	if items.is_empty():
		return false
	var prev := index
	if Controls.ui_dir("up"):
		index = (index - 1 + items.size()) % items.size() if Input.is_action_just_pressed("up") else maxi(0, index - 1)
	elif Controls.ui_dir("down"):
		index = (index + 1) % items.size() if Input.is_action_just_pressed("down") else mini(items.size() - 1, index + 1)
	if index != prev:
		Audio.sfx("menu_move")
		_fix_scroll()
		refresh()
		moved.emit(index)
		return true
	return false


func current() -> Dictionary:
	return items[index] if index < items.size() else {}
