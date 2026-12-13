class_name UIKit
extends RefCounted
## Utilidades para construir la interfaz pixel art por código (marcos 9-slice, textos, iconos).

const FONT := preload("res://assets/fonts/deep_font.fnt")
const FS := 11
const DARK := Color(0.2, 0.2, 0.27)
const DARK_SHADOW := Color(0.84, 0.81, 0.72)
const LIGHT := Color(0.97, 0.96, 0.92)
const LIGHT_SHADOW := Color(0.06, 0.1, 0.18)
const ACCENT := Color(0.86, 0.36, 0.22)
const BLUE := Color(0.2, 0.44, 0.78)
const GOLD := Color(0.98, 0.78, 0.32)
const GREY := Color(0.55, 0.55, 0.6)

static var _tex_cache := {}


## Tamaño visible real (con aspecto "expand" puede ser más ancho que 240x160).
static func screen() -> Vector2:
	var ml := Engine.get_main_loop() as SceneTree
	return ml.root.get_visible_rect().size if ml else Vector2(240, 160)


## Desplazamiento para centrar un bloque de 240x160.
static func center_offset() -> Vector2:
	var s := screen()
	return ((s - Vector2(240, 160)) / 2.0).floor()


static func tex(path: String) -> Texture2D:
	if not _tex_cache.has(path):
		_tex_cache[path] = load(path)
	return _tex_cache[path]


static func frame(kind: String, r: Rect2) -> NinePatchRect:
	var n := NinePatchRect.new()
	n.texture = tex("res://assets/ui/frame_%s.png" % kind)
	n.patch_margin_left = 8
	n.patch_margin_top = 8
	n.patch_margin_right = 8
	n.patch_margin_bottom = 8
	n.position = r.position
	n.size = r.size
	n.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return n


static func label(text: String, pos: Vector2, dark := true, width := 0.0) -> Label:
	var l := Label.new()
	l.text = text
	l.position = pos
	l.add_theme_font_override("font", FONT)
	l.add_theme_font_size_override("font_size", FS)
	style_label(l, dark)
	if width > 0.0:
		l.size.x = width
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


static func style_label(l: Control, dark: bool, color := Color(0, 0, 0, 0)) -> void:
	var c := color if color.a > 0.0 else (DARK if dark else LIGHT)
	l.add_theme_color_override("font_color", c)
	l.add_theme_color_override("font_shadow_color", DARK_SHADOW if dark else LIGHT_SHADOW)
	l.add_theme_constant_override("shadow_offset_x", 1)
	l.add_theme_constant_override("shadow_offset_y", 1)
	l.add_theme_constant_override("line_spacing", 0)


static func rich(pos: Vector2, size: Vector2, dark := true) -> RichTextLabel:
	var r := RichTextLabel.new()
	r.bbcode_enabled = true
	r.scroll_active = false
	r.position = pos
	r.size = size
	r.clip_contents = false
	r.autowrap_mode = TextServer.AUTOWRAP_OFF
	r.add_theme_font_override("normal_font", FONT)
	r.add_theme_font_size_override("normal_font_size", FS)
	r.add_theme_color_override("default_color", DARK if dark else LIGHT)
	r.add_theme_color_override("font_shadow_color", DARK_SHADOW if dark else LIGHT_SHADOW)
	r.add_theme_constant_override("shadow_offset_x", 1)
	r.add_theme_constant_override("shadow_offset_y", 1)
	r.add_theme_constant_override("line_separation", 1)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return r


static func text_width(t: String) -> float:
	return FONT.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, FS).x


## Parte un texto en líneas que entran en 'width' px. Respeta saltos "\n". Los '*' marcan resaltado y no ocupan ancho.
static func wrap(t: String, width: float) -> PackedStringArray:
	var out := PackedStringArray()
	for para in t.split("\n"):
		var line := ""
		for word in para.split(" ", false):
			var cand := word if line == "" else line + " " + word
			if text_width(cand.replace("*", "")) <= width or line == "":
				line = cand
			else:
				out.append(line)
				line = word
		out.append(line)
	return out


## Convierte *resaltado* a BBCode, cerrando el color al final de cada página.
static func markup(t: String, color := ACCENT) -> String:
	var res := ""
	var on := false
	for ch in t:
		if ch == "*":
			on = not on
			res += ("[color=#%s]" % color.to_html(false)) if on else "[/color]"
		elif ch == "[":
			res += "[lb]"
		else:
			res += ch
	if on:
		res += "[/color]"
	return res


static func icon_item(item: String) -> AtlasTexture:
	var a := AtlasTexture.new()
	a.atlas = tex("res://assets/sprites/items.png")
	var i := int(Data.items.get(item, {}).get("icon", 0))
	a.region = Rect2((i % 16) * 16, int(i / 16) * 16, 16, 16)
	return a


static func icon_hud(i: int) -> AtlasTexture:
	var a := AtlasTexture.new()
	a.atlas = tex("res://assets/ui/hud_icons.png")
	a.region = Rect2(i * 8, 0, 8, 8)
	return a


static func creature_tex(sp: String, frame := 0) -> AtlasTexture:
	var a := AtlasTexture.new()
	a.atlas = tex("res://assets/sprites/creatures.png")
	var s: Dictionary = Data.creatures[sp]["sheet"]
	a.region = Rect2(int(s["x"]) + frame * int(s["w"]), int(s["y"]), int(s["w"]), int(s["h"]))
	return a


static func portrait_tex(char_id: String, expr: String, col := 0) -> AtlasTexture:
	var key := Data.portrait_key(char_id)
	var path := "res://assets/portraits/%s.png" % key
	if not ResourceLoader.exists(path):
		return null
	var a := AtlasTexture.new()
	a.atlas = tex(path)
	var row := Data.resolve_expression(char_id, expr)
	a.region = Rect2(col * 40, row * 40, 40, 40)
	return a


static func cursor() -> TextureRect:
	var c := TextureRect.new()
	c.texture = tex("res://assets/ui/cursor.png")
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return c


static func rect(r: Rect2, color: Color) -> ColorRect:
	var c := ColorRect.new()
	c.position = r.position
	c.size = r.size
	c.color = color
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return c


static var _habitat_cache := {}


## Fondo marino en pixel art para fichas de criaturas: bandas de profundidad tramadas,
## dos rayos de luz y un suelo con piedritas, todo en el tono de la región.
static func habitat_texture(col: Color, w: int, h: int) -> ImageTexture:
	var key := "%s:%d:%d" % [col.to_html(), w, h]
	if _habitat_cache.has(key):
		return _habitat_cache[key]
	var bayer := [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
	# el color de la región tiñe el agua, pero el agua sigue siendo agua (azul)
	var sand0 := col
	col = col.lerp(Color(0.1, 0.32, 0.48), 0.6)
	var bands: Array = [col.lightened(0.22), col.lightened(0.08), col, col.darkened(0.2)]
	var floor_h := maxi(6, h / 7)
	var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
	for y in h:
		var t := float(y) / float(h - floor_h) * (bands.size() - 1)
		var b0 := clampi(int(t), 0, bands.size() - 1)
		var b1 := mini(b0 + 1, bands.size() - 1)
		var fr := t - b0
		for x in w:
			var c: Color = bands[b1] if (bayer[y % 4][x % 4] + 0.5) / 16.0 < fr else bands[b0]
			# rayos de luz desde la superficie, más tenues con la profundidad
			for r0 in [w * 0.25, w * 0.62]:
				var rx: float = r0 + y * 0.45
				var dx := absf(x - rx)
				if dx < 3.5 and y < h - floor_h and (bayer[y % 4][x % 4] + 0.5) / 16.0 < 0.55 * (1.0 - float(y) / h):
					c = c.lightened(0.18)
			img.set_pixel(x, y, c)
	# suelo
	var sand := sand0.darkened(0.3).lerp(Color(0.55, 0.48, 0.36), 0.45)
	for y in range(h - floor_h, h):
		for x in w:
			var c2 := sand
			if y == h - floor_h:
				c2 = sand.lightened(0.18)
			elif (x * 7 + y * 13) % 23 == 0:
				c2 = sand.darkened(0.25)
			img.set_pixel(x, y, c2)
	# unas burbujas
	for p in [Vector2i(w - 9, h / 3), Vector2i(w - 7, h / 3 - 4), Vector2i(7, h / 2)]:
		if p.x > 0 and p.y > 0 and p.x < w - 1 and p.y < h - 1:
			img.set_pixel(p.x, p.y, Color(0.85, 0.95, 1.0))
			img.set_pixel(p.x + 1, p.y, col.lightened(0.45))
	var tex := ImageTexture.create_from_image(img)
	_habitat_cache[key] = tex
	return tex

