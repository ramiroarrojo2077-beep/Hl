extends CanvasLayer
## Controles táctiles: cruceta, A, B, MENÚ, SONAR, MOCHILA y ARPÓN (cuando lo tienes). Multitáctil; pulsan acciones del InputMap.
## Durante un diálogo, tocar fuera de los botones avanza el texto (como A).
## Tamaño, opacidad, lado de la cruceta y altura se ajustan en Opciones. En los menús quedan
## más tenues y sin SONAR/MOCHILA, para no tapar el contenido (siguen sirviendo para navegar).

var root: Control
var dpad: TextureRect
var btn_a: TextureRect
var btn_b: TextureRect
var btn_menu: TextureRect
var btn_sonar: NinePatchRect
var sonar_label: Label
var btn_bag: NinePatchRect
var btn_fire: NinePatchRect
var _fingers := {}   # índice -> acción(es)
var _dpad_finger := -1
var _dpad_dir := ""
var world


func _ready() -> void:
	layer = 20
	# en la pantalla de título no hay mundo: los controles sirven para los menús
	world = get_parent() if get_parent() is World else null
	root = Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)
	dpad = _tex("res://assets/ui/touch_dpad.png")
	btn_a = _tex("res://assets/ui/touch_a.png")
	btn_b = _tex("res://assets/ui/touch_b.png")
	btn_menu = _tex("res://assets/ui/touch_menu.png")
	btn_sonar = UIKit.frame("dark", Rect2(0, 0, 38, 14))
	root.add_child(btn_sonar)
	sonar_label = UIKit.label("SONAR", Vector2(6, 1), false)
	btn_sonar.add_child(sonar_label)
	btn_bag = UIKit.frame("dark", Rect2(0, 0, 38, 14))
	root.add_child(btn_bag)
	btn_bag.add_child(UIKit.label("BOLSA", Vector2(7, 1), false))
	btn_fire = UIKit.frame("dark", Rect2(0, 0, 38, 14))
	root.add_child(btn_fire)
	btn_fire.add_child(UIKit.label("ARPÓN", Vector2(5, 1), false))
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
	var k: float = Settings.TOUCH_SCALE[clampi(Settings.touch_size, 0, 2)]
	var lift: float = [0.0, 18.0, 36.0][clampi(Settings.touch_height, 0, 2)]
	var left := Settings.touch_hand == 0
	for c in [dpad, btn_a, btn_b, btn_menu, btn_sonar, btn_bag, btn_fire]:
		c.scale = Vector2(k, k)
	var dw := dpad.size.x * k
	var dh := dpad.size.y * k
	var dx := 5.0 if left else s.x - 5.0 - dw
	dpad.position = Vector2(dx, s.y - 5.0 - dh - lift)
	# A y B en el lado contrario, en diagonal como en una consola (espejados si la cruceta va a la derecha)
	var ax := s.x - 30.0 * k
	var bx := s.x - 56.0 * k
	if not left:
		ax = s.x - ax - btn_a.size.x * k
		bx = s.x - bx - btn_b.size.x * k
	btn_a.position = Vector2(ax, s.y - 46.0 * k - lift)
	btn_b.position = Vector2(bx, s.y - 30.0 * k - lift)
	btn_menu.position = Vector2(s.x - 3.0 - btn_menu.size.x * k, 3)
	var side_x := s.x - 3.0 - 38.0 * k if left else 3.0
	btn_sonar.position = Vector2(side_x, minf(btn_a.position.y, btn_b.position.y) - 18.0 * k)
	btn_sonar.position.y = maxf(btn_sonar.position.y, 30.0)
	# BOLSA al lado de SONAR (hacia el centro) para no subir hasta las barras del HUD
	btn_bag.position = Vector2(side_x - 41.0 * k if left else side_x + 41.0 * k, btn_sonar.position.y)
	# ARPÓN junto a B, hacia el centro de la pantalla (el pulgar va de uno a otro)
	btn_fire.position = Vector2(bx - 42.0 * k if left else bx + btn_b.size.x * k + 4.0 * k, btn_b.position.y + 8.0 * k)
	var in_menu: bool = world != null and "menu_open" in world and world.menu_open
	var alpha: float = Settings.TOUCH_ALPHA[clampi(Settings.touch_opacity, 0, 2)]
	for c in [dpad, btn_a, btn_b, btn_menu, btn_sonar, btn_bag, btn_fire]:
		c.modulate.a = alpha * (0.55 if in_menu else 1.0)
	if world and "map" in world and not world.map.is_empty():
		btn_sonar.visible = not in_menu and Game.has_item("sonar") and world.meta.get("underwater", false)
	else:
		btn_sonar.visible = false
	btn_bag.visible = not in_menu and world != null and "map" in world and not world.map.is_empty()
	btn_fire.visible = not in_menu and world != null and world.has_method("can_fire") and not world.map.is_empty() and world.can_fire()
	btn_menu.visible = not in_menu


func _process(_d: float) -> void:
	root.visible = enabled() and (Game.playing or world == null)
	if root.visible:
		refresh()


func _hit(c: Control, p: Vector2, pad := 4.0) -> bool:
	return c.visible and Rect2(c.position - Vector2(pad, pad), c.size * c.scale + Vector2(pad * 2, pad * 2)).has_point(p)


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
	elif _hit(btn_bag, p, 3.0):
		action = "bag"
	elif _hit(btn_fire, p, 4.0):
		action = "fire"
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
	var c := dpad.position + dpad.size * dpad.scale / 2.0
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
