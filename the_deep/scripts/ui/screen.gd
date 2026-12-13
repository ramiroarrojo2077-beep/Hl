class_name Screen
extends Control
## Base de pantallas de menú: fondo, bloque centrado de 240x160, entrada con repetición y subpantallas.

signal closed

var world
var backdrop: ColorRect
var body: Control
var active := true
var _cool := 0.15
var use_backdrop := true


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	if use_backdrop:
		backdrop = ColorRect.new()
		backdrop.color = Color(0.05, 0.09, 0.16)
		backdrop.set_anchors_preset(Control.PRESET_FULL_RECT)
		backdrop.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(backdrop)
	body = Control.new()
	body.size = Vector2(240, 160)
	body.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(body)
	body.position = UIKit.center_offset()
	build()


func build() -> void:
	pass


func _process(delta: float) -> void:
	body.position = UIKit.center_offset()
	tick(delta)
	if not active:
		return
	if _cool > 0.0:
		_cool -= delta
		return
	handle_input()


func tick(_delta: float) -> void:
	pass


func handle_input() -> void:
	if Controls.ui_pressed("b"):
		Audio.sfx("menu_back")
		close()


func close() -> void:
	active = false
	closed.emit()
	queue_free()


## Abre otra pantalla encima y espera a que se cierre.
func open_child(script_path: String, args := {}) -> void:
	active = false
	var s = load(script_path).new()
	s.world = world
	for k in args.keys():
		s.set(k, args[k])
	get_parent().add_child(s)
	await s.closed
	active = true
	_cool = 0.1
	on_child_closed()


func on_child_closed() -> void:
	pass


## Barra de título superior.
func title_bar(text: String, kind := "tab") -> NinePatchRect:
	var f := UIKit.frame(kind, Rect2(0, 0, 240, 18))
	body.add_child(f)
	var l := UIKit.label(text, Vector2(8, 2), false)
	f.add_child(l)
	return f
