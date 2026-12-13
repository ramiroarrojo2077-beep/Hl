extends CanvasLayer
## Controles táctiles: cruceta, A, B, MENÚ y SONAR. Multitáctil; pulsan acciones del InputMap.
## Durante un diálogo, tocar fuera de los botones avanza el texto (como A).

var root: Control
var dpad: TextureRect
var btn_a: TextureRect
var btn_b: TextureRect
var btn_menu: TextureRect
var btn_sonar: NinePatchRect
var sonar_label: Label
var _fingers := {}   # índice -> acción(es)
var _dpad_finger := -1
var _dpad_dir := ""
var world


func _ready() -> void:
	layer = 20
	world = get_parent()
	root = Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)
	dpad = _tex("res://assets/ui/touch_dpad.png")
	btn_a = _tex("res://assets/ui/touch_a.png")
	btn_b = _tex("res://assets/ui/touch_b.png")
	btn_menu = _tex("res://assets/ui/touch_menu.png")
	btn_sonar = UIKit.frame("dark", Rect2(0, 0, 34, 14))
	root.add_child(btn_sonar)
	sonar_label = UIKit.label("SONAR", Vector2(5, 1), false)
	btn_sonar.add_child(sonar_label)
	for c in [dpad, btn_a, btn_b, btn_menu, btn_sonar]:
		c.modulate.a = 0.72
	refresh()


func _tex(p: String) -> TextureRect:
	var t := TextureRect.new()
	t.texture = UIKit.tex(p)
	t.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(t)
	return t


func enabled() -> bool:
	match Settings.touch_mode:
		1:
			return true
		2:
			return false
	return Controls.touch_active or OS.has_feature("mobile")


func refresh() -> void:
	var s := UIKit.screen()
	dpad.position = Vector2(5, s.y - 57)
	btn_a.position = Vector2(s.x - 30, s.y - 46)
	btn_b.position = Vector2(s.x - 56, s.y - 30)
	btn_menu.position = Vector2(s.x - 33, 3)
	btn_sonar.position = Vector2(s.x - 37, s.y - 64)
	if world and "map" in world and not world.map.is_empty():
		btn_sonar.visible = Game.has_item("sonar") and world.meta.get("underwater", false)
	else:
		btn_sonar.visible = false


func _process(_d: float) -> void:
	root.visible = enabled() and Game.playing
	if root.visible:
		refresh()


func _hit(c: Control, p: Vector2, pad := 4.0) -> bool:
	return c.visible and Rect2(c.position - Vector2(pad, pad), c.size + Vector2(pad * 2, pad * 2)).has_point(p)


func _input(event: InputEvent) -> void:
	if not (event is InputEventScreenTouch or event is InputEventScreenDrag):
		return
	Controls.touch_active = true
	if not root.visible:
		return
	var idx: int = event.index
	var p: Vector2 = event.position
	if event is InputEventScreenTouch:
		if event.pressed:
			_press(idx, p)
		else:
			_release(idx)
	elif event is InputEventScreenDrag and idx == _dpad_finger:
		_set_dpad(p)


func _press(idx: int, p: Vector2) -> void:
	var dlg: DialogueBox = world.dialogue if world else null
	if dlg and dlg.is_choosing() and dlg.touch_choice(p):
		return
	if _hit(dpad, p, 10.0):
		_dpad_finger = idx
		_set_dpad(p)
		return
	var action := ""
	if _hit(btn_a, p, 6.0):
		action = "a"
	elif _hit(btn_b, p, 5.0):
		action = "b"
	elif _hit(btn_menu, p, 5.0):
		action = "start"
	elif _hit(btn_sonar, p, 3.0):
		action = "sonar"
	elif dlg and dlg.is_open():
		action = "a"
	if action != "":
		_fingers[idx] = action
		Input.action_press(action)


func _release(idx: int) -> void:
	if idx == _dpad_finger:
		_dpad_finger = -1
		_set_dir("")
		return
	if _fingers.has(idx):
		Input.action_release(_fingers[idx])
		_fingers.erase(idx)


func _set_dpad(p: Vector2) -> void:
	var c := dpad.position + dpad.size / 2.0
	var d := p - c
	if d.length() < 5.0:
		_set_dir("")
		return
	if absf(d.x) > absf(d.y):
		_set_dir("right" if d.x > 0 else "left")
	else:
		_set_dir("down" if d.y > 0 else "up")


func _set_dir(dir: String) -> void:
	if dir == _dpad_dir:
		return
	if _dpad_dir != "":
		Input.action_release(_dpad_dir)
	_dpad_dir = dir
	if dir != "":
		Input.action_press(dir)
