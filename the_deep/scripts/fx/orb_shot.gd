extends Node2D
## Descarga de un centinela: avanza en línea recta, la frenan muros y rocas (sirven de cobertura)
## y daña al jugador si lo toca.

const R := 6.0

var world
var vel := Vector2.ZERO
var damage := 8.0
var cause := ""
var life := 0.0
var spr: Sprite2D
var _dying := 0.0


func _ready() -> void:
	z_index = 7
	spr = Sprite2D.new()
	spr.texture = preload("res://assets/fx/orb.png")
	spr.region_enabled = true
	spr.region_rect = Rect2(0, 0, 8, 8)
	add_child(spr)


func fizzle() -> void:
	if _dying <= 0.0:
		_dying = 0.25


func _process(delta: float) -> void:
	if world == null:
		queue_free()
		return
	if world.paused_world() or world.director.busy:
		return
	life += delta
	spr.region_rect = Rect2((int(life * 12.0) % 4) * 8, 0, 8, 8)
	if _dying > 0.0:
		_dying -= delta
		modulate.a = _dying / 0.25
		scale = Vector2.ONE * (1.0 + (0.25 - _dying) * 3.0)
		if _dying <= 0.0:
			queue_free()
		return
	position += vel * delta
	var t := Vector2i(floori(position.x / 16.0), floori(position.y / 16.0))
	if life > 6.0 or not world.tile_walkable(t):
		fizzle()
		return
	if position.distance_to(world.player.position + Vector2(8, 8)) < R:
		world.hurt_player(damage, position, cause)
		fizzle()


## Las descargas iluminan un poco a su alrededor para que se vean en la oscuridad.
func light() -> Dictionary:
	return {"pos": position, "r": 12.0, "color": Color(1.0, 0.5, 0.7), "flicker": 0.3}
