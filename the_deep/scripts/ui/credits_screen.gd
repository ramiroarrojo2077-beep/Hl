extends Screen
## Créditos finales con desplazamiento y criaturas registradas desfilando.

var scroll: Control
var _y := 170.0
var _h := 0.0
var _speed := 14.0
var _sprites: Array = []


func build() -> void:
	backdrop.color = Color(0.02, 0.04, 0.08)
	scroll = Control.new()
	scroll.mouse_filter = Control.MOUSE_FILTER_IGNORE
	body.add_child(scroll)
	body.clip_contents = true
	var ending: String = Game.state.get("ending", "")
	var ending_name: String = {"A": "La red restaurada", "B": "Una red pequeña y segura", "C": "El silencio del océano"}.get(ending, "")
	var lines := [
		["THE DEEP", UIKit.GOLD], ["", null],
		[ending_name, UIKit.LIGHT], ["", null], ["", null],
		["— Un juego de exploración submarina —", UIKit.LIGHT], ["", null],
		["Diseño, historia y programación", UIKit.GOLD], ["Equipo de THE DEEP", UIKit.LIGHT], ["", null],
		["Pixel art y animación", UIKit.GOLD], ["Generado a mano, píxel por píxel", UIKit.LIGHT], ["", null],
		["Música y sonido", UIKit.GOLD], ["Chiptune original", UIKit.LIGHT], ["", null],
		["Personajes", UIKit.GOLD],
		["Nara Vega", UIKit.LIGHT], ["Tomi Reef", UIKit.LIGHT], ["Dra. Iris Sol", UIKit.LIGHT], ["Elías Voss", UIKit.LIGHT],
		["Mara", UIKit.LIGHT], ["Orin", UIKit.LIGHT], ["ECO", UIKit.LIGHT], ["Guardiana Sena", UIKit.LIGHT], ["", null],
		["Especies registradas: %d / %d" % [Game.species_count(), Data.creature_order.size()], UIKit.GOLD], ["", null],
		["Tiempo de juego: %s" % Game.fmt_time(float(Game.state["playtime"])), UIKit.LIGHT], ["", null], ["", null],
		["Gracias por escuchar al océano, %s." % Data.char_name("player"), UIKit.LIGHT], ["", null], ["", null],
		["FIN", UIKit.GOLD],
	]
	var y := 0.0
	for l in lines:
		if l[0] != "":
			var lab := UIKit.label(l[0], Vector2(0, y), false)
			UIKit.style_label(lab, false, l[1])
			lab.position.x = (240 - UIKit.text_width(l[0])) / 2.0
			scroll.add_child(lab)
		y += 13
	_h = y
	# desfile de especies registradas
	var known: Array = []
	for id in Data.creature_order:
		if Game.species_known(id):
			known.append(id)
	for i in known.size():
		var t := TextureRect.new()
		t.texture = UIKit.creature_tex(known[i])
		t.position = Vector2(-40 - i * 46, 140 - (i % 3) * 6)
		t.set_meta("id", known[i])
		t.mouse_filter = Control.MOUSE_FILTER_IGNORE
		body.add_child(t)
		_sprites.append(t)
	Audio.play_music("ending")


func tick(delta: float) -> void:
	var sp := _speed * (4.0 if Input.is_action_pressed("a") else 1.0)
	_y -= sp * delta
	scroll.position.y = _y
	for t in _sprites:
		t.position.x += 18.0 * delta
		t.flip_h = true
		var k := int(Time.get_ticks_msec() / 160) % 4
		t.texture = UIKit.creature_tex(t.get_meta("id"), k)
	if _y < -_h + 60:
		_speed = 0.0
		if not has_meta("ended"):
			set_meta("ended", true)
			await get_tree().create_timer(3.0).timeout
			close()


func handle_input() -> void:
	pass
