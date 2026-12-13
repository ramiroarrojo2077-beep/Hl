class_name GridActor
extends Node2D
## Personaje que se mueve de casilla en casilla (jugador, NPCs, acompañantes).
## Hoja: 3 filas (abajo, arriba, izquierda) x 3 cuadros (quieto, paso A, paso B); derecha = espejo.

signal step_finished(tile: Vector2i)

const T := 16
const DIR_ROW := {"down": 0, "up": 1, "left": 2, "right": 2}
const SWIM_FRAMES := 4
const SWIM_Y := -6.0   # al nadar el cuerpo flota un poco sobre su sombra

var tile := Vector2i.ZERO
var facing := "down"
var moving := false
var swim := false
var sheet_dry: Texture2D
var sheet_swim: Texture2D
var sprite: Sprite2D
var shadow: Sprite2D
var emote: Sprite2D
var world  # World
var _step_parity := false
var _swim_t := 0.0
var _float_t := 0.0
var _gesture := 0.0   # gesto de alcanzar algo (interactuar): el cuerpo se inclina hacia adelante
var _base_x := 0.0
var _move_tween: Tween
var solid := true
var char_id := ""


func setup_sprites(id: String) -> void:
	char_id = id
	sheet_dry = load("res://assets/sprites/chars/%s.png" % id)
	var sp := "res://assets/sprites/chars/%s_swim.png" % id
	sheet_swim = load(sp) if ResourceLoader.exists(sp) else sheet_dry
	shadow = Sprite2D.new()
	shadow.texture = preload("res://assets/fx/shadow.png")
	shadow.position = Vector2(8, 15)
	add_child(shadow)
	sprite = Sprite2D.new()
	sprite.centered = false
	sprite.region_enabled = true
	sprite.position = Vector2(0, -9)
	add_child(sprite)
	emote = Sprite2D.new()
	emote.texture = preload("res://assets/fx/emotes.png")
	emote.region_enabled = true
	emote.centered = false
	emote.position = Vector2(0, -26)
	emote.visible = false
	emote.z_index = 20
	add_child(emote)
	_apply_frame(0)


func place(t: Vector2i, dir: String = "") -> void:
	tile = t
	position = Vector2(t * T)
	if dir != "":
		facing = dir
	_apply_frame(0)


func set_swim(v: bool) -> void:
	swim = v
	_apply_frame(0)


func face(dir: String) -> void:
	facing = dir
	_apply_frame(0)


func face_toward(t: Vector2i) -> void:
	var d := t - tile
	if absi(d.x) > absi(d.y):
		face("right" if d.x > 0 else "left")
	elif d.y != 0:
		face("down" if d.y > 0 else "up")


## Ancho de cuadro de la hoja activa: las hojas de nado usan cuadros de 24 px (el buzo va horizontal).
func _frame_w() -> int:
	if swim and sheet_swim != sheet_dry:
		return sheet_swim.get_width() / SWIM_FRAMES
	return 16


func _apply_frame(f: int) -> void:
	if sprite == null:
		return
	sprite.texture = sheet_swim if swim else sheet_dry
	var row: int = DIR_ROW[facing]
	if swim and sheet_swim != sheet_dry:
		# nado: la hoja tiene su propio ciclo de 4 cuadros (patada y brazada); no hay pasos
		f = int(_swim_t) % SWIM_FRAMES
	var fw := _frame_w()
	sprite.region_rect = Rect2(f * fw, row * 24, fw, 24)
	_base_x = -(fw - 16) / 2
	sprite.position.x = _base_x
	sprite.flip_h = facing == "right"


## Gesto breve de alcanzar algo hacia donde mira (al hablar, recoger, tocar una máquina).
func gesture() -> void:
	_gesture = 1.0


## Mueve una casilla en 'dir' durante 'dur' segundos. Devuelve false si está bloqueado.
func step(dir: String, dur: float, check := true) -> bool:
	if moving:
		return false
	facing = dir
	var target: Vector2i = tile + Game.DIRS[dir]
	if check and world and not world.is_passable(target, self):
		_apply_frame(0)
		return false
	moving = true
	if world:
		world.reserve(self, tile, target)
	tile = target
	_step_parity = not _step_parity
	var f := 1 if _step_parity else 2
	_apply_frame(f)
	if _move_tween:
		_move_tween.kill()
	_move_tween = create_tween()
	if swim:
		# cada casilla es una brazada: arranca con impulso y se desliza hasta frenar
		_move_tween.tween_property(self, "position", Vector2(target * T), dur).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	else:
		_move_tween.tween_property(self, "position", Vector2(target * T), dur)
		_move_tween.parallel().tween_callback(_apply_frame.bind(0)).set_delay(dur * 0.55)
	_move_tween.tween_callback(_on_step_done)
	return true


func _on_step_done() -> void:
	moving = false
	if world:
		world.release(self)
	step_finished.emit(tile)


func _process(delta: float) -> void:
	# Nado: patada y brazada continuas (rápidas al avanzar, lentas al mantenerse en el lugar)
	# y flotación suave; la sombra queda en el fondo.
	if swim and sprite and sheet_swim != sheet_dry:
		_swim_t += delta * (8.0 if moving else 3.0)
		sprite.region_rect.position.x = (int(_swim_t) % SWIM_FRAMES) * _frame_w()
		_float_t += delta
		sprite.position.y = SWIM_Y + roundf(sin(_float_t * 2.2) * 1.0)
		shadow.scale = Vector2(1.0 - 0.08 * sin(_float_t * 2.2), 1.0)
	elif sprite:
		# en seco, quieto: respira (los hombros bajan un píxel cada tanto)
		_float_t += delta
		var breath := 1.0 if not moving and fmod(_float_t, 2.4) > 2.05 else 0.0
		sprite.position.y = -9 + breath
		shadow.scale = Vector2.ONE
	if sprite and _gesture > 0.0:
		_gesture = maxf(0.0, _gesture - delta * 5.0)
		var lean: Vector2 = Vector2(Game.DIRS.get(facing, Vector2i.ZERO)) * roundf(sin(_gesture * PI) * 2.0)
		sprite.position.x = _base_x + lean.x
		sprite.position.y += lean.y
	elif sprite:
		sprite.position.x = _base_x


func show_emote(kind: String, dur := 1.2) -> void:
	var idx: int = {"!": 0, "?": 1, "...": 2, "♪": 3}.get(kind, 0)
	emote.region_rect = Rect2(idx * 16, 0, 16, 16)
	emote.visible = true
	emote.position = Vector2(0, -22)
	var t := create_tween()
	t.tween_property(emote, "position:y", -28.0, 0.12)
	t.tween_property(emote, "position:y", -26.0, 0.08)
	t.tween_interval(dur)
	t.tween_callback(func(): emote.visible = false)


## Recorre un camino tipo "UULLD" (para escenas). Ignora colisiones con otros actores si force.
func walk_path(path: String, dur := 0.25) -> void:
	for c in path:
		var dir: String = {"U": "up", "D": "down", "L": "left", "R": "right"}.get(c, "")
		if dir == "":
			continue
		var tries := 0
		while not step(dir, dur):
			tries += 1
			await get_tree().create_timer(0.15).timeout
			if tries > 12:
				step(dir, dur, false)
				break
		await step_finished
