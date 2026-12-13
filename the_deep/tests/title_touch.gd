extends Node
## Empieza una partida nueva SÓLO con toques de pantalla (InputEventScreenTouch enviados por
## Input.parse_input_event, el mismo camino que usa Android): título → menú → nombre → juego.
## Uso: xvfb-run ... --resolution 1200x540 res://tests/title_touch.tscn

var main
var fails := 0
var finger := 0


func check(c: bool, what: String) -> void:
	print(("ok  " if c else "MAL ") + what)
	if not c:
		fails += 1


func _ready() -> void:
	Settings.touch_mode = 0  # automático, como en el teléfono: se activa al primer toque
	main = load(ProjectSettings.get_setting("application/run/main_scene")).instantiate()
	get_tree().root.add_child.call_deferred(main)
	await _wait(2.0)
	var tc = main.get_node_or_null("TitleTouch")
	check(tc != null, "título: existen controles táctiles")
	if tc == null:
		_end()
		return
	# primer toque en cualquier parte: en PC activa el modo táctil (en Android ya lo está)
	await _touch(Vector2(120, 40))
	await _wait(0.3)
	check(tc.root.visible and tc.btn_a.visible and tc.dpad.visible, "título: cruceta y A visibles")
	var title = main.title
	await _touch(_center(tc.btn_a))
	await _wait(0.4)
	check(title._state == "menu", "título: A abre el menú")
	# botón «atrás» de Android en el menú: lo cierra como B (antes cerraba la app)
	_back()
	await _wait(0.4)
	check(title._state == "press", "atrás: cierra el menú del título sin salir")
	await _touch(_center(tc.btn_a))
	await _wait(0.4)
	var idx: int = title._opts.find("Nueva partida")
	for i in idx:
		await _dpad(tc, Vector2(0, 1))
	await _wait(0.2)
	check(title.list.index == idx, "menú: la cruceta baja hasta Nueva partida")
	await _touch(_center(tc.btn_a))
	await _wait(0.4)
	check(title._state == "name", "menú: A entra a elegir nombre")
	await _touch(_center(tc.btn_a))  # primera letra
	await _wait(0.2)
	check(title._name.length() == 1, "nombre: A escribe una letra")
	await _touch(_center(tc.btn_menu))  # START salta a LISTO
	await _wait(0.2)
	await _touch(_center(tc.btn_a))
	var t0 := Time.get_ticks_msec()
	while not Game.playing and Time.get_ticks_msec() - t0 < 8000:
		await _wait(0.2)
	await _wait(1.5)
	check(Game.playing and main.world != null, "la partida empieza")
	check(main.get_node_or_null("TitleTouch") == null or main.get_node("TitleTouch").is_queued_for_deletion(), "los controles del título se retiran")
	if main.world:
		var wt = main.world.touch
		check(wt.root.visible and wt.dpad.visible, "juego: controles táctiles visibles")
		# el prólogo abre con escenas: se avanzan tocando la pantalla fuera de los botones
		var w = main.world
		var t1 := Time.get_ticks_msec()
		var taps := 0
		while Time.get_ticks_msec() - t1 < 90000:
			if w.director.busy or w.dialogue.is_open():
				if w.dialogue.is_choosing():
					await _touch(_center(wt.btn_a))
				else:
					await _touch(Vector2(150, 60))
				taps += 1
				await _wait(0.25)
			else:
				await _wait(0.5)
				if not w.director.busy and not w.transitioning:
					break
		print("toques en escenas: %d" % taps)
		check(not w.director.busy, "escenas del prólogo avanzadas sólo con toques")
		_back()
		await _wait(0.5)
		check(w.menu_open, "atrás en el juego: abre la pausa")
		_back()
		await _wait(0.5)
		check(not w.menu_open, "atrás en la pausa: la cierra")
		var t0p: Vector2i = w.player.tile
		for i in 3:
			await _dpad_hold(wt, Vector2(0, 1), 0.5)
			await _dpad_hold(wt, Vector2(1, 0), 0.5)
		check(w.player.tile != t0p, "cruceta táctil: el buzo se mueve (%s → %s)" % [t0p, w.player.tile])
	_end()


func _end() -> void:
	print("TITLE TOUCH " + ("OK" if fails == 0 else "FALLO (%d)" % fails))
	get_tree().quit(0 if fails == 0 else 1)


func _center(c: Control) -> Vector2:
	return c.position + c.size * c.scale / 2.0


func _back() -> void:
	get_tree().root.propagate_notification(NOTIFICATION_WM_GO_BACK_REQUEST)


## Mantiene el dedo en la cruceta un rato (caminar).
func _dpad_hold(tc, dir: Vector2, secs: float) -> void:
	var p: Vector2 = _center(tc.dpad) + dir * tc.dpad.size.x * tc.dpad.scale.x * 0.35
	var ev := InputEventScreenTouch.new()
	ev.index = 3
	ev.position = get_tree().root.get_final_transform() * p
	ev.pressed = true
	Input.parse_input_event(ev)
	await _wait(secs)
	var up := ev.duplicate()
	up.pressed = false
	Input.parse_input_event(up)
	await _wait(0.1)


func _dpad(tc, dir: Vector2) -> void:
	var p: Vector2 = _center(tc.dpad) + dir * tc.dpad.size.x * tc.dpad.scale.x * 0.35
	await _touch(p)
	await _wait(0.15)


## Toque completo (bajar y subir) en coordenadas del juego, convertido a la ventana real.
func _touch(p: Vector2) -> void:
	var win: Vector2 = get_tree().root.get_final_transform() * p
	var ev := InputEventScreenTouch.new()
	ev.index = finger
	ev.position = win
	ev.pressed = true
	Input.parse_input_event(ev)
	await _wait(0.08)
	var up := ev.duplicate()
	up.pressed = false
	Input.parse_input_event(up)
	await _wait(0.08)


func _wait(s: float) -> void:
	await get_tree().create_timer(s).timeout
