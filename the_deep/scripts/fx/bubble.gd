extends Sprite2D
## Burbuja que sube oscilando y revienta.

var life := 0.0
var dur := 1.6
var _x0 := 0.0
var _ph := 0.0


func _ready() -> void:
	texture = preload("res://assets/fx/bubbles.png")
	region_enabled = true
	region_rect = Rect2((randi() % 2) * 8, 0, 8, 8)
	dur = randf_range(1.2, 2.0)
	_x0 = position.x
	_ph = randf() * TAU
	z_index = 7


func _process(delta: float) -> void:
	life += delta
	position.y -= 14.0 * delta
	position.x = roundf(_x0 + sin(_ph + life * 5.0) * 1.5)
	if life > dur - 0.2:
		region_rect.position.x = 24 if life < dur - 0.1 else 16
	if life >= dur:
		queue_free()
