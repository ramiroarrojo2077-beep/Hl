class_name DialogueBox
extends Control
## Ventana de diálogo pixel art: marco, retrato con expresiones (parpadeo y boca), pestaña de nombre,
## texto con máquina de escribir, sonido por letra, indicador de continuar y elecciones.

signal line_done
signal choice_made(index: int)

const BOX := Rect2(2, 108, 236, 50)
const LINES_PER_PAGE := 3
const DEBOUNCE := 0.12

var box: NinePatchRect
var text: RichTextLabel
var tab: NinePatchRect
var tab_label: Label
var pframe: NinePatchRect
var portrait: TextureRect
var static_fx: Control
var arrow: TextureRect
var icon: TextureRect
var choice_box: NinePatchRect
var choice_labels: Array = []
var choice_cursor: TextureRect

var _pages: Array = []
var _page := 0
var _shown := 0.0
var _total := 0
var _plain := ""
var _cps := 40.0
var _typing := false
var _waiting := false
var _cooldown := 0.0
var _blip_count := 0
var _voice: Dictionary = {}
var _pause := 0.0
var _who := ""
var _expr := "normal"
var _mouth_t := 0.0
var _blink_t := 2.0
var _blink_on := 0.0
var _arrow_t := 0.0
var _radio := false
var _choices: Array = []
var _choice_i := 0
var _choosing := false
var _open := false


func _ready() -> void:
	size = Vector2(240, 160)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	box = UIKit.frame("dialog", BOX)
	add_child(box)
	pframe = UIKit.frame("portrait", Rect2(BOX.position.x + 3, BOX.position.y + 3, 44, 44))
	add_child(pframe)
	portrait = TextureRect.new()
	portrait.position = pframe.position + Vector2(2, 2)
	portrait.size = Vector2(40, 40)
	portrait.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(portrait)
	static_fx = Control.new()
	static_fx.position = portrait.position
	static_fx.size = portrait.size
	static_fx.mouse_filter = Control.MOUSE_FILTER_IGNORE
	static_fx.draw.connect(_draw_static)
	add_child(static_fx)
	text = UIKit.rich(Vector2(0, 0), Vector2(200, 40))
	add_child(text)
	tab = UIKit.frame("tab", Rect2(4, BOX.position.y - 13, 60, 16))
	add_child(tab)
	tab_label = UIKit.label("", Vector2(10, BOX.position.y - 12), false)
	add_child(tab_label)
	icon = TextureRect.new()
	icon.size = Vector2(16, 16)
	icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(icon)
	arrow = TextureRect.new()
	var at := AtlasTexture.new()
	at.atlas = UIKit.tex("res://assets/ui/arrow_down.png")
	at.region = Rect2(0, 0, 8, 8)
	arrow.texture = at
	arrow.position = Vector2(BOX.end.x - 13, BOX.end.y - 11)
	arrow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(arrow)
	choice_box = UIKit.frame("menu", Rect2(0, 0, 80, 30))
	add_child(choice_box)
	choice_box.visible = false
	choice_cursor = UIKit.cursor()
	choice_box.add_child(choice_cursor)
	visible = false


func is_open() -> bool:
	return _open


## Muestra una línea y espera a que el jugador avance. Si hay elecciones, devuelve el índice elegido.
## line: {who, expr, text, speed, voice, radio, choices:[texto], item}
func say(line: Dictionary) -> int:
	_open = true
	visible = true
	_who = str(line.get("who", ""))
	_expr = str(line.get("expr", "normal"))
	_radio = bool(line.get("radio", false))
	var cdef: Dictionary = Data.characters.get(_who, {})
	_voice = cdef.get("voice", {"wave": "blip_a", "pitch": 1.0})
	if line.has("voice"):
		_voice = line["voice"]
	if _radio:
		_voice = _voice.duplicate()
		_voice["wave"] = "blip_radio"
	if _who == "" or _who == "sys":
		_voice = {"wave": "blip_sys", "pitch": 1.0, "var": 0.0}
	_cps = Settings.chars_per_second() * float(line.get("speed", 1.0))
	var has_portrait: bool = _who != "" and _who != "sys" and UIKit.portrait_tex(_who, _expr) != null and not line.get("no_portrait", false)
	pframe.visible = has_portrait
	portrait.visible = has_portrait
	static_fx.visible = has_portrait and _radio
	var name_txt := ""
	if _who != "" and _who != "sys":
		name_txt = str(line.get("name", Data.char_name(_who)))
		if _radio:
			name_txt += " · radio"
	tab.visible = name_txt != ""
	tab_label.visible = tab.visible
	tab_label.text = name_txt
	tab.size.x = UIKit.text_width(name_txt) + 14
	var item: String = line.get("item", "")
	icon.visible = item != ""
	var tx := BOX.position.x + (52.0 if has_portrait else 9.0)
	if item != "":
		icon.texture = UIKit.icon_item(item)
		icon.position = Vector2(tx, BOX.position.y + 17)
		tx += 20.0
	var tw := BOX.end.x - tx - 12.0
	text.position = Vector2(tx, BOX.position.y + 5)
	text.size = Vector2(tw + 6, 42)
	_set_portrait(0)
	var lines := UIKit.wrap(_fill(str(line.get("text", ""))), tw)
	_pages.clear()
	var i := 0
	while i < lines.size():
		_pages.append("\n".join(lines.slice(i, i + LINES_PER_PAGE)))
		i += LINES_PER_PAGE
	if _pages.is_empty():
		_pages.append("")
	_choices = line.get("choices", [])
	_page = 0
	_show_page()
	await line_done
	if not _choices.is_empty():
		var idx: int = await _choose()
		return idx
	return -1


func _fill(t: String) -> String:
	return t.replace("{player}", Data.char_name("player")).replace("{n}", str(Game.get_var("materiales_perdidos", 0)))


func _show_page() -> void:
	var p: String = _pages[_page]
	text.text = UIKit.markup(p)
	_plain = p.replace("*", "")
	_total = _plain.length()
	_shown = 0.0
	text.visible_characters = 0
	_typing = true
	_waiting = false
	_cooldown = DEBOUNCE
	_blip_count = 0
	_pause = 0.0
	arrow.visible = false
	if _cps >= 9000.0:
		_finish_page()


func _finish_page() -> void:
	_shown = _total
	text.visible_characters = -1
	_typing = false
	_waiting = true
	_cooldown = DEBOUNCE
	_set_portrait(0)
	var last := _page >= _pages.size() - 1
	arrow.visible = not (last and not _choices.is_empty())


func _process(delta: float) -> void:
	if not _open:
		return
	var sc := UIKit.screen()
	position = Vector2(floorf((sc.x - 240.0) / 2.0), sc.y - 160.0)
	_cooldown = maxf(0.0, _cooldown - delta)
	_arrow_t += delta
	if arrow.visible:
		var at: AtlasTexture = arrow.texture
		at.region.position.x = 8 if int(_arrow_t * 3.0) % 2 == 1 else 0
	_animate_portrait(delta)
	if static_fx.visible:
		static_fx.queue_redraw()
	if _choosing:
		_choice_input()
		return
	var adv := Controls.ui_pressed("a") or Controls.ui_pressed("b")
	if _typing:
		if adv and _cooldown <= 0.0:
			_finish_page()
			return
		if _pause > 0.0:
			_pause -= delta
			return
		var before := int(_shown)
		_shown += _cps * delta
		var now := mini(int(_shown), _total)
		for k in range(before, now):
			var ch := _plain[k]
			if ch != " " and ch != "\n":
				_blip_count += 1
				if _blip_count % maxi(1, Settings.blip_every) == 1 or Settings.blip_every <= 1:
					Audio.blip(_voice)
			if ch in [".", "!", "?", "…"] and k < _total - 1 and _plain[k + 1] in [" ", "\n"]:
				_pause = 0.22 if _cps < 9000.0 else 0.0
				_shown = k + 1
				now = k + 1
				break
			if ch == "," and k < _total - 1:
				_pause = 0.08
				_shown = k + 1
				now = k + 1
				break
		text.visible_characters = now
		if now >= _total:
			_finish_page()
	elif _waiting and adv and _cooldown <= 0.0:
		if _page < _pages.size() - 1:
			Audio.sfx("text_next", 1.0, -8.0)
			_page += 1
			_show_page()
		else:
			_waiting = false
			arrow.visible = false
			if _choices.is_empty():
				Audio.sfx("text_next", 1.0, -8.0)
			line_done.emit()


func _animate_portrait(delta: float) -> void:
	if not portrait.visible:
		return
	_blink_t -= delta
	if _blink_on > 0.0:
		_blink_on -= delta
		if _blink_on <= 0.0:
			_set_portrait(0)
	elif _blink_t <= 0.0:
		_blink_t = randf_range(2.2, 4.8)
		_blink_on = 0.12
		_set_portrait(2)
		return
	if _typing and _pause <= 0.0:
		_mouth_t += delta
		_set_portrait(1 if int(_mouth_t * 8.0) % 2 == 0 else 0)


func _set_portrait(col: int) -> void:
	if _who == "" or _who == "sys":
		return
	var t := UIKit.portrait_tex(_who, _expr, col)
	if t:
		portrait.texture = t


func _draw_static() -> void:
	# interferencia de radio: líneas horizontales que parpadean
	var r := RandomNumberGenerator.new()
	r.seed = int(Time.get_ticks_msec() / 70)
	for i in 5:
		var y := r.randi_range(0, 39)
		static_fx.draw_rect(Rect2(0, y, 40, 1), Color(0.7, 0.95, 1.0, r.randf_range(0.15, 0.4)))
	static_fx.draw_rect(Rect2(0, 0, 40, 40), Color(0.2, 0.5, 0.6, 0.12))


# ------------------------------------------------------------------ elecciones
func _choose() -> int:
	_choosing = true
	_choice_i = 0
	for l in choice_labels:
		l.queue_free()
	choice_labels.clear()
	var w := 40.0
	for c in _choices:
		w = maxf(w, UIKit.text_width(str(c)))
	var h := 10 + _choices.size() * 13
	choice_box.size = Vector2(w + 26, h)
	choice_box.position = Vector2(BOX.end.x - choice_box.size.x, BOX.position.y - h - 1)
	for i in _choices.size():
		var l := UIKit.label(str(_choices[i]).replace("{player}", Data.char_name("player")), Vector2(16, 4 + i * 13))
		choice_box.add_child(l)
		choice_labels.append(l)
	choice_box.visible = true
	_update_choice_cursor()
	_cooldown = 0.2
	var idx: int = await choice_made
	choice_box.visible = false
	_choosing = false
	return idx


func _update_choice_cursor() -> void:
	choice_cursor.position = Vector2(7, 6 + _choice_i * 13)


func _choice_input() -> void:
	if _cooldown > 0.0:
		return
	if Controls.ui_dir("up"):
		_choice_i = (_choice_i - 1 + _choices.size()) % _choices.size()
		Audio.sfx("menu_move")
		_update_choice_cursor()
	elif Controls.ui_dir("down"):
		_choice_i = (_choice_i + 1) % _choices.size()
		Audio.sfx("menu_move")
		_update_choice_cursor()
	elif Controls.ui_pressed("a"):
		Audio.sfx("menu_select")
		choice_made.emit(_choice_i)


## Selección táctil directa de una opción.
func touch_choice(pos: Vector2) -> bool:
	if not _choosing:
		return false
	var local := pos - position - choice_box.position
	var i := int((local.y - 4) / 13)
	if local.x >= 0 and local.x <= choice_box.size.x and i >= 0 and i < _choices.size():
		_choice_i = i
		_update_choice_cursor()
		Audio.sfx("menu_select")
		choice_made.emit(_choice_i)
		return true
	return false


func is_choosing() -> bool:
	return _choosing


func close() -> void:
	_open = false
	visible = false
	choice_box.visible = false
	_typing = false
	_waiting = false
