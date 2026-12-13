class_name Burst
extends Node2D
## Estallido de píxeles reutilizable: destello en cruz, anillo que se expande y partículas.
## Sin texturas: todo se dibuja con rectángulos de 1 px (nítido a cualquier escala entera).
##   kind "find"    hallazgo/objeto: destello y chispitas que suben
##   kind "rare"    objeto raro: destello dorado grande, anillo doble y estrellitas
##   kind "machine" máquina que se enciende: anillo y chispas del color de su luz
##   kind "door"    puerta sónica que se abre: dos anillos y partículas hacia afuera
##   kind "dust"    roca que se rompe: polvo que cae

var kind := "find"
var color := Color(1.0, 0.95, 0.7)
var _t := 0.0
var _parts: Array = []      # [pos, vel, life, max, col]
var _dur := 0.7


func _ready() -> void:
	z_index = 9
	var n := 8
	var up := Vector2(0, -12)
	match kind:
		"rare":
			n = 16
			_dur = 1.1
		"machine":
			n = 12
			_dur = 0.9
		"door":
			n = 14
			_dur = 0.8
			up = Vector2.ZERO
		"dust":
			n = 12
			_dur = 0.8
			up = Vector2(0, 10)
	for i in n:
		var a := TAU * i / n + randf_range(-0.2, 0.2)
		var sp := randf_range(18.0, 34.0) if kind != "dust" else randf_range(8.0, 20.0)
		var v := Vector2(cos(a), sin(a)) * sp + up
		var col := color if i % 3 else color.lightened(0.4)
		if kind == "dust":
			col = color.darkened(randf_range(0.0, 0.35))
		_parts.append([Vector2.ZERO, v, 0.0, randf_range(0.4, _dur), col])


func _process(delta: float) -> void:
	_t += delta
	for p in _parts:
		p[2] += delta
		p[1] *= 1.0 - delta * (2.5 if kind != "dust" else 1.2)
		if kind == "dust":
			p[1].y += 40.0 * delta
		p[0] += p[1] * delta
	queue_redraw()
	if _t > _dur + 0.1:
		queue_free()


func _draw() -> void:
	var k := _t / _dur
	# destello en cruz (4 cuadros: crece, máximo, encoge, punto)
	if kind != "dust" and _t < 0.32:
		var f := int(_t / 0.08)
		var arm: int = [2, 4, 3, 1][mini(f, 3)] * (2 if kind == "rare" else 1)
		var c := Color(1, 1, 1, 0.95)
		draw_rect(Rect2(-arm, 0, arm * 2 + 1, 1), c)
		draw_rect(Rect2(0, -arm, 1, arm * 2 + 1), c)
		if f < 2:
			draw_rect(Rect2(-1, -1, 3, 3), color.lightened(0.5))
	# anillo(s) de píxeles
	if kind in ["rare", "machine", "door"]:
		var rings := 2 if kind != "machine" else 1
		for j in rings:
			var rk := k - j * 0.18
			if rk <= 0.0 or rk >= 1.0:
				continue
			var r := 4.0 + rk * (22.0 if kind != "rare" else 30.0)
			var a := (1.0 - rk) * 0.9
			var steps := int(r * 4.0)
			for s in steps:
				var ang := TAU * s / steps
				var p := Vector2(cos(ang), sin(ang)) * r
				draw_rect(Rect2(p.round(), Vector2.ONE), Color(color.r, color.g, color.b, a))
	# partículas
	for p in _parts:
		if p[2] >= p[3]:
			continue
		var a2: float = 1.0 - p[2] / p[3]
		var col: Color = p[4]
		draw_rect(Rect2(p[0].round(), Vector2.ONE), Color(col.r, col.g, col.b, a2))
		if kind == "rare" and int(p[2] * 12.0) % 2 == 0:
			# estrellita: cruz de 3 px que titila
			draw_rect(Rect2(p[0].round() + Vector2(-1, 0), Vector2(3, 1)), Color(col.r, col.g, col.b, a2 * 0.6))
			draw_rect(Rect2(p[0].round() + Vector2(0, -1), Vector2(1, 3)), Color(col.r, col.g, col.b, a2 * 0.6))
