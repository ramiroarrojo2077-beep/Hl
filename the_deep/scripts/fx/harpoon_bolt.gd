extends Node2D
## Arpón con cable de retorno. Sale en la dirección en que mira el jugador, se detiene en muros,
## rocas o al llegar al alcance, y vuelve recogiendo el cable.
##   - Centinela: le hace daño (o rebota en el escudo).
##   - Criatura: no la lastima; la asusta y la aparta.
##   - Objeto suelto (recurso): lo engancha y lo trae.

const SPEED := 250.0
const BACK_SPEED := 320.0
const RANGE := 104.0   # 6,5 casillas

var world
var dir := Vector2.RIGHT
var damage := 1
var electric := false
var spr: Sprite2D
var _dist := 0.0
var _back := false
var _hit_done := false
var _hooked: Sprite2D = null
var _t := 0.0


func _ready() -> void:
	z_index = 7
	spr = Sprite2D.new()
	spr.texture = preload("res://assets/fx/harpoon.png")
	spr.region_enabled = true
	spr.region_rect = Rect2(0, 5 if electric else 0, 12, 5)
	spr.rotation = dir.angle()
	add_child(spr)


func _origin() -> Vector2:
	return world.player.position + Vector2(8, 8)


func _process(delta: float) -> void:
	if world == null or not is_instance_valid(world.player):
		queue_free()
		return
	_t += delta
	if world.paused_world():
		queue_redraw()
		return
	if not _back:
		var step := SPEED * delta
		position += dir * step
		_dist += step
		_check_hits()
		var t := Vector2i(floori(position.x / 16.0), floori(position.y / 16.0))
		if _dist >= RANGE or not world.tile_walkable(t):
			if not world.tile_walkable(t) and not _hit_done:
				Audio.sfx("bump", 1.4, -8.0)
				_sparks(3, Color(0.8, 0.85, 0.9))
			_retract()
	else:
		var to := _origin() - position
		var step2 := BACK_SPEED * delta
		if to.length() <= step2 + 2.0:
			_finish()
			return
		position += to.normalized() * step2
		spr.rotation = (-to).angle()
	queue_redraw()


func _retract() -> void:
	if _back:
		return
	_back = true
	Audio.sfx("harpoon_back", 1.0, -6.0)


func _finish() -> void:
	world.harpoon_returned(self)
	queue_free()


func _check_hits() -> void:
	if _hit_done:
		return
	# centinelas
	for s in world.sentinels:
		if is_instance_valid(s) and position.distance_to(s.center()) < Sentinel.HIT_R:
			_hit_done = true
			if s.harpoon_hit(damage, electric):
				_sparks(6, Color(1.0, 0.85, 0.45) if not electric else Color(0.55, 0.95, 1.0))
			else:
				_sparks(4, Color(0.6, 0.95, 1.0))
			_retract()
			return
	# criaturas: no se lastiman, se asustan
	for c in world.creatures:
		if is_instance_valid(c) and c.visible and c.modulate.a > 0.3 and position.distance_to(c.center()) < 9.0:
			_hit_done = true
			if c.has_method("react"):
				c.react("flee")
			_retract()
			return
	# objetos sueltos: el arpón los engancha
	var t := Vector2i(floori(position.x / 16.0), floori(position.y / 16.0))
	for p in world.props:
		if p.kind == "item" and p.tile == t and p.visible and not p.is_done():
			_hit_done = true
			_hooked = Sprite2D.new()
			_hooked.texture = p.sprite.texture if "sprite" in p and p.sprite else null
			if _hooked.texture and p.sprite.region_enabled:
				_hooked.region_enabled = true
				_hooked.region_rect = p.sprite.region_rect
			add_child(_hooked)
			world.harpoon_grab(p)
			_retract()
			return


func _sparks(n: int, col: Color) -> void:
	for i in n:
		var s := preload("res://scripts/fx/spark.gd").new()
		s.position = position
		s.color = col
		s.vel = (-dir * randf_range(20, 50)).rotated(randf_range(-1.0, 1.0))
		world.fx_root.add_child(s)


func _draw() -> void:
	# cable: línea de 1 px desde el jugador hasta la punta, con un leve vaivén
	var a := to_local(_origin())
	var n := 8
	var prev := a
	for i in range(1, n + 1):
		var k := float(i) / n
		var p := a.lerp(Vector2.ZERO, k)
		p += dir.orthogonal() * sin(k * PI) * sin(_t * 18.0) * (1.5 if not _back else 0.6)
		draw_line(prev.round(), p.round(), Color(0.78, 0.84, 0.9, 0.85), 1.0)
		prev = p
	if electric and int(_t * 20.0) % 2 == 0:
		draw_rect(Rect2(Vector2(-2, -1), Vector2(1, 1)), Color(0.55, 0.95, 1.0))
