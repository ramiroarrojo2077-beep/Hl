extends Screen
## Registro de una especie nueva: destello, fanfarria, sprite ampliado y descripción.

var species := ""
var spr: TextureRect
var _t := 0.0
var _sparks: Array = []
var _ready_close := false


func _init() -> void:
	use_backdrop = false


func build() -> void:
	var dim := UIKit.rect(Rect2(-200, -200, 640, 560), Color(0.02, 0.05, 0.1, 0.0))
	body.add_child(dim)
	create_tween().tween_property(dim, "color:a", 0.6, 0.25)
	var c: Dictionary = Data.creatures[species]
	var f := UIKit.frame("menu", Rect2(30, 14, 180, 130))
	body.add_child(f)
	var ban := UIKit.frame("tab", Rect2(40, 6, 160, 18))
	body.add_child(ban)
	var bl := UIKit.label("¡NUEVA ESPECIE REGISTRADA!", Vector2(0, 2), false)
	UIKit.style_label(bl, false, UIKit.GOLD)
	bl.position.x = (160 - UIKit.text_width(bl.text)) / 2.0
	ban.add_child(bl)
	var bcol := Color(Data.world.get("regions", {}).get(c["regions"][0], {}).get("color", "#2a6c8c")).darkened(0.35)
	var bg := UIKit.rect(Rect2(8, 14, 164, 58), bcol)
	f.add_child(bg)
	var hab := TextureRect.new()
	hab.texture = UIKit.habitat_texture(bcol, 164, 58)
	hab.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	hab.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bg.add_child(hab)
	spr = TextureRect.new()
	spr.texture = UIKit.creature_tex(species)
	var w := int(c["sheet"]["w"])
	var h := int(c["sheet"]["h"])
	var sc := 3 if maxi(w, h) <= 16 else 2
	spr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	spr.stretch_mode = TextureRect.STRETCH_SCALE
	spr.size = Vector2(w * sc, h * sc)
	spr.position = (Vector2(90, 43) - spr.size / 2.0).floor()
	spr.flip_h = true
	f.add_child(spr)
	for i in 6:
		var s := TextureRect.new()
		var a := AtlasTexture.new()
		a.atlas = UIKit.tex("res://assets/fx/sparkle.png")
		a.region = Rect2(0, 0, 8, 8)
		s.texture = a
		s.mouse_filter = Control.MOUSE_FILTER_IGNORE
		f.add_child(s)
		_sparks.append(s)
	var nm := UIKit.label("N.º %03d  %s" % [int(c["num"]), c["name"]], Vector2(10, 74))
	UIKit.style_label(nm, true, UIKit.BLUE)
	f.add_child(nm)
	var d := UIKit.rich(Vector2(10, 87), Vector2(162, 40))
	d.text = UIKit.markup("\n".join(UIKit.wrap(str(c["desc"]), 160).slice(0, 3)))
	f.add_child(d)
	var cnt := UIKit.label("ABYSSDEX: %d registradas" % Game.species_count(), Vector2(0, 146), false)
	cnt.position.x = (240 - UIKit.text_width(cnt.text)) / 2.0
	body.add_child(cnt)
	body.scale = Vector2(1, 0.1)
	body.pivot_offset = Vector2(120, 80)
	create_tween().tween_property(body, "scale", Vector2.ONE, 0.18).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	Audio.jingle("discovery")
	get_tree().create_timer(1.0).timeout.connect(func(): _ready_close = true)


func tick(delta: float) -> void:
	_t += delta
	if spr:
		spr.texture = UIKit.creature_tex(species, int(_t * 6.0) % 4)
	for i in _sparks.size():
		var s: TextureRect = _sparks[i]
		var ang := _t * 1.6 + TAU * i / _sparks.size()
		s.position = (Vector2(86, 39) + Vector2(cos(ang) * 60, sin(ang) * 22)).floor()
		(s.texture as AtlasTexture).region.position.x = (int(_t * 8.0 + i) % 4) * 8


func handle_input() -> void:
	if _ready_close and (Controls.ui_pressed("a") or Controls.ui_pressed("b")):
		Audio.sfx("menu_select")
		close()
