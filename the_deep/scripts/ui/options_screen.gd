extends Screen
## Opciones: velocidad de texto, sonido de diálogo (activar, frecuencia, volumen), música, efectos, táctil, vibración de pantalla.

var list: ListView
var desc: Label
var _opts: Array = []


func build() -> void:
	title_bar("OPCIONES")
	var lf := UIKit.frame("menu", Rect2(0, 18, 240, 118))
	body.add_child(lf)
	list = ListView.new().setup(232, 8, 13)
	list.position = Vector2(4, 6)
	lf.add_child(list)
	var df := UIKit.frame("dark", Rect2(0, 136, 240, 24))
	body.add_child(df)
	desc = UIKit.label("", Vector2(8, 5), false)
	df.add_child(desc)
	_opts = [
		["Velocidad de texto", "text_speed", ["Lenta", "Normal", "Rápida", "Instantánea"], "Qué tan rápido aparecen las letras."],
		["Sonido de diálogo", "blip_enabled", ["No", "Sí"], "Pitido electrónico al escribir el texto."],
		["Frecuencia del sonido", "blip_every", ["Cada letra", "Cada 2", "Cada 3", "Cada 4"], "Cada cuántas letras suena el pitido."],
		["Volumen de diálogo", "blip_volume", "vol", "Volumen del sonido de las letras."],
		["Música", "music_volume", "vol", "Volumen de la música."],
		["Efectos", "sfx_volume", "vol", "Volumen de los efectos de sonido."],
		["Controles táctiles", "touch_mode", ["Auto", "Siempre", "Nunca"], "Mostrar la cruceta y botones en pantalla."],
		["Tamaño táctil", "touch_size", ["Pequeño", "Normal", "Grande"], "Tamaño de la cruceta y los botones."],
		["Opacidad táctil", "touch_opacity", ["Tenue", "Normal", "Opaca"], "Transparencia de los controles táctiles."],
		["Cruceta", "touch_hand", ["Izquierda", "Derecha"], "Lado de la cruceta (los botones van al otro lado)."],
		["Altura táctil", "touch_height", ["Abajo", "Media", "Alta"], "Altura de la cruceta y los botones A/B."],
		["Temblor de pantalla", "screen_shake", ["No", "Sí"], "Sacudidas en golpes y eventos."],
		["Autoguardado", "autosave", ["No", "Sí"], "Guarda al cambiar de zona y tras eventos."],
	]
	list.moved.connect(func(_i): _upd())
	_fill()
	_upd()


func _value_text(o: Array) -> String:
	var v = Settings.get(o[1])
	if o[2] is String:
		var n := int(roundf(float(v) * 10.0))
		return "%d%%" % (n * 10)
	if v is bool:
		return o[2][1 if v else 0]
	if o[1] == "blip_every":
		return o[2][clampi(int(v) - 1, 0, 3)]
	return o[2][clampi(int(v), 0, o[2].size() - 1)]


func _fill() -> void:
	var its: Array = []
	for o in _opts:
		its.append({"text": o[0], "right": "◀ %s ▶" % _value_text(o)})
	list.set_items(its)


func _upd() -> void:
	desc.text = _opts[list.index][3]


func _change(d: int) -> void:
	var o: Array = _opts[list.index]
	var v = Settings.get(o[1])
	if o[2] is String:
		Settings.set(o[1], clampf(snappedf(float(v) + d * 0.1, 0.1), 0.0, 1.0))
	elif v is bool:
		Settings.set(o[1], not v)
	elif o[1] == "blip_every":
		Settings.set(o[1], clampi(int(v) + d, 1, 4))
	else:
		Settings.set(o[1], (int(v) + d + o[2].size()) % o[2].size())
	Settings.save_settings()
	Audio.apply_volumes()
	if o[1] in ["blip_volume", "blip_enabled", "blip_every"]:
		Audio.blip({"wave": "blip_a", "pitch": 1.0})
	else:
		Audio.sfx("menu_move")
	_fill()


func handle_input() -> void:
	list.handle_nav()
	if Controls.ui_dir("left"):
		_change(-1)
	elif Controls.ui_dir("right") or Controls.ui_pressed("a"):
		_change(1)
	elif Controls.ui_pressed("b"):
		Audio.sfx("menu_back")
		close()
