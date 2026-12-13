extends Node2D
## Partícula de hoja/alga que salta al pisar pradera o cortar algas.

var color := Color(0.35, 0.72, 0.35)
var vel := Vector2.ZERO
var life := 0.0


func _ready() -> void:
	vel = Vector2(randf_range(-18, 18), randf_range(-30, -14))
	z_index = 7


func _process(delta: float) -> void:
	life += delta
	vel.y += 50.0 * delta
	vel.x *= 0.96
	position += vel * delta
	modulate.a = 1.0 - life / 0.5
	queue_redraw()
	if life > 0.5:
		queue_free()


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, Vector2(2, 1)), color)
	draw_rect(Rect2(Vector2(1, 1), Vector2(1, 1)), color.darkened(0.3))
