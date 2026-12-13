extends Node2D
## Chispa de metal: salta al golpear una máquina o cuando un centinela se apaga.

var color := Color(1.0, 0.85, 0.45)
var vel := Vector2.ZERO
var life := 0.0
var max_life := 0.45


func _ready() -> void:
	if vel == Vector2.ZERO:
		vel = Vector2(randf_range(-40, 40), randf_range(-46, -8))
	z_index = 8


func _process(delta: float) -> void:
	life += delta
	vel.y += 70.0 * delta
	position += vel * delta
	modulate.a = 1.0 - life / max_life
	queue_redraw()
	if life > max_life:
		queue_free()


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, Vector2(1, 1)), color)
	if life < max_life * 0.5:
		draw_rect(Rect2(Vector2(-vel.normalized().round()), Vector2(1, 1)), color.darkened(0.35))
