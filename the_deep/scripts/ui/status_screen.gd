extends Screen
## Ficha de exploración del jugador (estilo tarjeta).


func build() -> void:
	title_bar("FICHA DE EXPLORACIÓN")
	var f := UIKit.frame("menu", Rect2(0, 18, 240, 142))
	body.add_child(f)
	var pf := UIKit.frame("portrait", Rect2(176, 8, 52, 52))
	f.add_child(pf)
	var p := TextureRect.new()
	p.texture = UIKit.portrait_tex("player", "feliz")
	p.position = Vector2(6, 6)
	pf.add_child(p)
	var st: Dictionary = Game.state
	var s: Dictionary = st["stats"]
	var lines := [
		["Nombre", Data.char_name("player")],
		["Capítulo", SaveSystem._chapter_name()],
		["Tiempo", Game.fmt_time(float(st["playtime"]))],
		["ABYSSDEX", "%d registradas / %d vistas" % [Game.species_count(), Game.seen_count()]],
		["Récord", "%d m de profundidad" % int(s["deepest"])],
		["Fotos", str(s["photos"])],
		["Cofres", str(s["chests"])],
		["Fabricados", str(s["crafted"])],
		["Zonas", "%d visitadas" % st["visited_maps"].size()],
	]
	for i in lines.size():
		var l := UIKit.label(lines[i][0], Vector2(10, 7 + i * 12))
		UIKit.style_label(l, true, UIKit.BLUE)
		f.add_child(l)
		f.add_child(UIKit.label(str(lines[i][1]), Vector2(70, 7 + i * 12)))
	var obj := UIKit.label("▶ " + (st["objective"] if st["objective"] != "" else "Explorá libremente."), Vector2(10, 118), true, 222)
	UIKit.style_label(obj, true, UIKit.ACCENT)
	f.add_child(obj)
