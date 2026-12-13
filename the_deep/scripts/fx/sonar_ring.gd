extends Node2D
## Anillo de sonar pixelado que se expande y se desvanece.

var r := 4.0
var life := 0.0
const DUR := 1.1
const MAXR := 120.0


func _process(delta: float) -> void:
	life += delta
	r = 4.0 + (MAXR - 4.0) * ease(life / DUR, 0.6)
	queue_redraw()
	if life >= DUR:
		queue_free()


func _draw() -> void:
	var a := 1.0 - life / DUR
	var n := int(clampf(r * 0.9, 16, 96))
	for i in n:
		var ang := TAU * i / n
		var p := (Vector2(cos(ang), sin(ang)) * r).round()
		draw_rect(Rect2(p, Vector2(1, 1)), Color(0.55, 1.0, 0.9, a))
		if i % 2 == 0:
			var p2 := (Vector2(cos(ang), sin(ang)) * (r - 3.0)).round()
			draw_rect(Rect2(p2, Vector2(1, 1)), Color(0.3, 0.8, 0.9, a * 0.5))
