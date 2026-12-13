extends Node
## Mapa de entrada (teclado, mando y controles táctiles) y dirección con prioridad al último botón.

const ACTIONS := {
	"up": [KEY_UP, KEY_W],
	"down": [KEY_DOWN, KEY_S],
	"left": [KEY_LEFT, KEY_A],
	"right": [KEY_RIGHT, KEY_D],
	"a": [KEY_Z, KEY_SPACE, KEY_ENTER, KEY_KP_ENTER, KEY_E],
	"b": [KEY_X, KEY_SHIFT, KEY_BACKSPACE, KEY_Q],
	"start": [KEY_ESCAPE, KEY_M, KEY_TAB],
	"sonar": [KEY_C, KEY_F],
	"bag": [KEY_I],
	"fire": [KEY_R, KEY_V],
}
const PAD := {
	"up": [JOY_BUTTON_DPAD_UP], "down": [JOY_BUTTON_DPAD_DOWN],
	"left": [JOY_BUTTON_DPAD_LEFT], "right": [JOY_BUTTON_DPAD_RIGHT],
	"a": [JOY_BUTTON_A], "b": [JOY_BUTTON_B], "start": [JOY_BUTTON_START], "sonar": [JOY_BUTTON_Y, JOY_BUTTON_X], "bag": [JOY_BUTTON_BACK],
	"fire": [JOY_BUTTON_RIGHT_SHOULDER, JOY_BUTTON_LEFT_SHOULDER],
}

var _dir_stack: Array[String] = []
## Bloqueo de entrada (escenas, transiciones)
var locked := 0
var touch_active := false
var _hold := {}
var _rep_fire := {}


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	for action in ACTIONS.keys():
		if not InputMap.has_action(action):
			InputMap.add_action(action, 0.4)
		for k in ACTIONS[action]:
			var ev := InputEventKey.new()
			ev.physical_keycode = k
			InputMap.action_add_event(action, ev)
		for b in PAD.get(action, []):
			var jb := InputEventJoypadButton.new()
			jb.button_index = b
			InputMap.action_add_event(action, jb)
	var axes := {"left": [JOY_AXIS_LEFT_X, -1.0], "right": [JOY_AXIS_LEFT_X, 1.0], "up": [JOY_AXIS_LEFT_Y, -1.0], "down": [JOY_AXIS_LEFT_Y, 1.0]}
	for action in axes.keys():
		var jm := InputEventJoypadMotion.new()
		jm.axis = axes[action][0]
		jm.axis_value = axes[action][1]
		InputMap.action_add_event(action, jm)


func _process(delta: float) -> void:
	for d in ["up", "down", "left", "right"]:
		var held := Input.is_action_pressed(d)
		var prev: float = _hold.get(d, -1.0)
		_rep_fire[d] = false
		if held:
			var now := prev + delta if prev >= 0.0 else 0.0
			if prev >= 0.0 and now >= 0.34:
				var k_prev := int((prev - 0.34) / 0.075) if prev >= 0.34 else -1
				var k_now := int((now - 0.34) / 0.075)
				_rep_fire[d] = k_now != k_prev
			_hold[d] = now
		else:
			_hold[d] = -1.0
		if held and not d in _dir_stack:
			_dir_stack.append(d)
		elif not held and d in _dir_stack:
			_dir_stack.erase(d)


func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		touch_active = true


## Botón o gesto «atrás» de Android: no cierra el juego (se perdería lo no guardado).
## En el juego abre la pausa; en menús, diálogos y el título hace de B.
func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		var w = get_tree().root.find_child("World", true, false) if get_tree() else null
		var free_roam: bool = w != null and w.player != null and not w.menu_open and not w.director.busy and not w.transitioning
		_tap("start" if free_roam else "b")


## Pulsación completa por la cola de entrada (así cuenta como «recién pulsado» en el frame siguiente).
func _tap(action: String) -> void:
	var ev := InputEventAction.new()
	ev.action = action
	ev.pressed = true
	Input.parse_input_event(ev)
	await get_tree().process_frame
	await get_tree().process_frame
	var up := InputEventAction.new()
	up.action = action
	up.pressed = false
	Input.parse_input_event(up)


## Dirección sostenida con prioridad a la última pulsada ("" si ninguna).
func held_dir() -> String:
	if locked > 0:
		return ""
	return _dir_stack[-1] if _dir_stack.size() > 0 else ""


func pressed(action: String) -> bool:
	return locked == 0 and Input.is_action_just_pressed(action)


func held(action: String) -> bool:
	return locked == 0 and Input.is_action_pressed(action)


## Para menús: ignora el bloqueo global.
func ui_pressed(action: String) -> bool:
	return Input.is_action_just_pressed(action)


## Para menús: dirección con repetición al mantener pulsado.
func ui_dir(action: String) -> bool:
	return Input.is_action_just_pressed(action) or bool(_rep_fire.get(action, false))


func release_all() -> void:
	for a in ACTIONS.keys():
		Input.action_release(a)
	_dir_stack.clear()
