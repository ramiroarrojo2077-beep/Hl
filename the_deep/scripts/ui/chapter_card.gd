extends Screen
## Tarjeta de capítulo (pantalla negra con título).

var title := ""


func build() -> void:
	backdrop.color = Color(0.01, 0.02, 0.05)
	var parts := title.split("|")
	var y := 62.0
	for i in parts.size():
		var l := UIKit.label(parts[i], Vector2(0, y), false)
		UIKit.style_label(l, false, UIKit.GOLD if i == 0 else UIKit.LIGHT)
		l.position.x = (240 - UIKit.text_width(parts[i])) / 2.0
		body.add_child(l)
		y += 16
	modulate.a = 0.0
	var t := create_tween()
	t.tween_property(self, "modulate:a", 1.0, 0.6)
	t.tween_interval(2.2)
	t.tween_property(self, "modulate:a", 0.0, 0.6)
	t.tween_callback(close)
	Audio.sfx("chapter")


func handle_input() -> void:
	pass
