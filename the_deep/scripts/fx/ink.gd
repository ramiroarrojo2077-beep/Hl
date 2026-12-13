extends Node2D
## Nube de tinta: varias manchas oscuras que se expanden y se disipan.

var life := 0.0
var _blobs: Array = []


func _ready() -> void:
	z_index = 8
	for i in 7:
		_blobs.append([Vector2(randf_range(-6, 6), randf_range(-5, 5)), randf_range(2.0, 4.0), Vector2(randf_range(-10, 10), randf_range(-8, 8))])


func _process(delta: float) -> void:
	life += delta
	for b in _blobs:
		b[0] += b[2] * delta
		b[1] += delta * 5.0
	modulate.a = clampf(1.2 - life / 1.4, 0.0, 1.0)
	queue_redraw()
	if life > 1.6:
		queue_free()


func _draw() -> void:
	for b in _blobs:
		draw_circle(b[0], b[1], Color(0.06, 0.05, 0.12, 0.85))
