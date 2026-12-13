extends CanvasLayer
## HUD: barras de oxígeno/energía/salud, profundidad, cartel de zona, avisos y comentarios ambientales.

var root: Control
var bars: Control
var depth_label: Label
var depth_icon: TextureRect
var cam_icon: TextureRect
var banner: NinePatchRect
var banner_label: Label
var toast_box: NinePatchRect
var toast_label: Label
var toast_icon: TextureRect
var bark_box: NinePatchRect
var bark_name: Label
var bark_text: RichTextLabel
var _toasts: Array = []
var _toasting := false
var _t := 0.0
var _scan_t := 0.0
var _meta: Dictionary = {}
var _banner_tw: Tween
var saved_label: Label
var _saved_tw: Tween
# barra del centinela (arriba, al centro)
var boss_box: Control
var boss_label: Label
var _boss_hp := 0.0
var _boss_shown_hp := 0.0
var _boss_max := 1.0


func _ready() -> void:
	layer = 5
	root = Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)
	bars = Control.new()
	bars.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bars.position = Vector2(3, 3)
	bars.size = Vector2(70, 30)
	bars.draw.connect(_draw_bars)
	root.add_child(bars)
	depth_icon = TextureRect.new()
	depth_icon.texture = UIKit.icon_hud(5)
	depth_icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(depth_icon)
	depth_label = UIKit.label("", Vector2(0, 1), false)
	root.add_child(depth_label)
	cam_icon = TextureRect.new()
	cam_icon.texture = UIKit.icon_hud(6)
	cam_icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	cam_icon.visible = false
	root.add_child(cam_icon)
	banner = UIKit.frame("dark", Rect2(-120, 4, 110, 20))
	root.add_child(banner)
	banner_label = UIKit.label("", Vector2(8, 3), false)
	banner.add_child(banner_label)
	toast_box = UIKit.frame("dark", Rect2(60, 128, 120, 20))
	toast_box.visible = false
	root.add_child(toast_box)
	toast_icon = TextureRect.new()
	toast_icon.position = Vector2(4, 2)
	toast_icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	toast_box.add_child(toast_icon)
	toast_label = UIKit.label("", Vector2(8, 3), false)
	toast_box.add_child(toast_label)
	bark_box = UIKit.frame("dark", Rect2(20, 26, 200, 34))
	bark_box.visible = false
	root.add_child(bark_box)
	bark_name = UIKit.label("", Vector2(7, 3), false)
	UIKit.style_label(bark_name, false, UIKit.GOLD)
	bark_box.add_child(bark_name)
	bark_text = UIKit.rich(Vector2(7, 15), Vector2(188, 24), false)
	bark_box.add_child(bark_text)
	saved_label = UIKit.label("Guardado automático", Vector2(0, 0), false)
	UIKit.style_label(saved_label, false, UIKit.GOLD)
	saved_label.modulate.a = 0.0
	root.add_child(saved_label)
	boss_box = Control.new()
	boss_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	boss_box.size = Vector2(104, 20)
	boss_box.visible = false
	boss_box.draw.connect(_draw_boss)
	root.add_child(boss_box)
	boss_label = UIKit.label("", Vector2(0, 0), false)
	UIKit.style_label(boss_label, false, UIKit.GOLD)
	boss_box.add_child(boss_label)
	Game.toast.connect(func(t, i): toast(t, i))
	Game.objective_changed.connect(_on_objective)


## Indicador discreto de autoguardado (esquina inferior derecha).
func show_saved() -> void:
	var vs := root.get_viewport_rect().size
	saved_label.position = Vector2(vs.x - saved_label.get_minimum_size().x - 4, vs.y - 14)
	if _saved_tw:
		_saved_tw.kill()
	saved_label.modulate.a = 1.0
	_saved_tw = create_tween()
	_saved_tw.tween_interval(1.4)
	_saved_tw.tween_property(saved_label, "modulate:a", 0.0, 0.6)


func on_map_loaded(meta: Dictionary) -> void:
	_meta = meta
	refresh()


func refresh() -> void:
	var d := int(_meta.get("depth", 0))
	depth_label.text = ("%d m" % -d) if d > 0 else "Superficie" if not _meta.get("underwater", false) else "0 m"
	if not _meta.get("underwater", false):
		depth_label.text = _meta.get("short", "Estación")
	_place_depth()
	depth_icon.visible = _meta.get("underwater", false) and not boss_box.visible
	depth_label.visible = not boss_box.visible
	bars.queue_redraw()


func _place_depth() -> void:
	var sx := UIKit.screen().x
	var right := sx - 3.0
	if Controls.touch_active or Settings.touch_mode == 1 or (Settings.touch_mode == 0 and OS.has_feature("mobile")):
		right -= 36.0 * float(Settings.TOUCH_SCALE[clampi(Settings.touch_size, 0, 2)])
	var w := UIKit.text_width(depth_label.text)
	depth_label.position = Vector2(right - w, 2)
	depth_icon.position = Vector2(right - w - 10, 4)
	cam_icon.position.x = right - 8


func show_boss(name: String, hp: float, max_hp: float) -> void:
	if not boss_box.visible:
		_boss_shown_hp = hp
	boss_box.visible = true
	# en 240 px el nombre largo pisaría la profundidad: se oculta durante el combate
	depth_label.visible = false
	depth_icon.visible = false
	boss_label.text = name
	_boss_hp = hp
	_boss_max = maxf(1.0, max_hp)


func hide_boss() -> void:
	boss_box.visible = false
	refresh()


func _draw_boss() -> void:
	var w := boss_box.size.x
	var r := Rect2(Vector2(0, 11), Vector2(w, 6))
	boss_box.draw_rect(r, Color(0.06, 0.06, 0.12, 0.92))
	var inner := w - 2.0
	var lag := clampf(_boss_shown_hp / _boss_max, 0.0, 1.0)
	var f := clampf(_boss_hp / _boss_max, 0.0, 1.0)
	boss_box.draw_rect(Rect2(r.position + Vector2(1, 1), Vector2(inner * lag, 4)), Color(1.0, 0.92, 0.7))
	var c := Color(1.0, 0.36, 0.44)
	boss_box.draw_rect(Rect2(r.position + Vector2(1, 1), Vector2(inner * f, 4)), c)
	boss_box.draw_rect(Rect2(r.position + Vector2(1, 1), Vector2(inner * f, 1)), c.lightened(0.4))
	# marcas cada 25 %
	for k in range(1, 4):
		var x := 1.0 + inner * k / 4.0
		boss_box.draw_rect(Rect2(Vector2(x, 12), Vector2(1, 4)), Color(0.06, 0.06, 0.12, 0.6))
	boss_box.draw_rect(r, Color(0.85, 0.92, 1.0, 0.85), false, 1.0)


func _process(delta: float) -> void:
	_t += delta
	_place_depth()
	if boss_box.visible:
		var sx := UIKit.screen().x
		boss_box.position = Vector2(floorf((sx - boss_box.size.x) / 2.0), 3)
		boss_label.position.x = floorf((boss_box.size.x - UIKit.text_width(boss_label.text)) / 2.0)
		_boss_shown_hp = move_toward(_boss_shown_hp, _boss_hp, delta * _boss_max * 0.6)
		boss_box.queue_redraw()
	var w = get_parent()
	var hide_all: bool = w.menu_open if w and "menu_open" in w else false
	root.visible = Game.playing and not hide_all
	bars.queue_redraw()
	_scan_t -= delta
	if _scan_t <= 0.0 and w and w.has_method("scan_target"):
		_scan_t = 0.2
		var c = w.scan_target() if Game.has_item("camara") and not w.director.busy else null
		cam_icon.visible = c != null
		if c != null:
			var registered := Game.species_known(c.species)
			cam_icon.modulate = Color(1, 1, 1) if registered else Color(1, 0.9, 0.4)
	if cam_icon.visible:
		cam_icon.position.y = 15 + (1 if int(_t * 3.0) % 2 == 0 else 0)


func _bar(at: Vector2, icon: int, value: float, maxv: float, col: Color, warn := false) -> void:
	var tex := UIKit.icon_hud(icon)
	bars.draw_texture(tex, at)
	var bw := 40.0
	var r := Rect2(at + Vector2(10, 2), Vector2(bw + 2, 5))
	bars.draw_rect(r, Color(0.06, 0.1, 0.16, 0.9))
	var f := clampf(value / maxv, 0.0, 1.0)
	var c := col
	if warn and int(_t * 4.0) % 2 == 0:
		c = Color(1, 0.25, 0.2)
	bars.draw_rect(Rect2(r.position + Vector2(1, 1), Vector2(bw * f, 3)), c)
	bars.draw_rect(Rect2(r.position + Vector2(1, 1), Vector2(bw * f, 1)), c.lightened(0.35))
	bars.draw_rect(r, Color(0.85, 0.92, 1.0, 0.8), false, 1.0)


func _draw_bars() -> void:
	var st: Dictionary = Game.state
	var y := 0.0
	var under: bool = _meta.get("underwater", false)
	var maxo := Game.o2_max()
	if under or float(st["o2"]) < maxo - 0.5:
		_bar(Vector2(0, y), 0, float(st["o2"]), maxo, Color(0.35, 0.8, 1.0), float(st["o2"]) / maxo < 0.25)
		if under and float(st["o2"]) / maxo < 0.25:
			_vent_arrow(Vector2(58, y + 4))
		y += 9
	_bar(Vector2(0, y), 1, float(st["energy"]), 100.0, Color(1.0, 0.82, 0.3), float(st["energy"]) < 15.0)
	y += 9
	if float(st["health"]) < 99.5 or under:
		_bar(Vector2(0, y), 2, float(st["health"]), 100.0, Color(1.0, 0.42, 0.45), float(st["health"]) < 30.0)


## Flecha junto a la barra de O₂ que apunta al respiradero más cercano del mapa.
func _vent_arrow(c: Vector2) -> void:
	var w = get_parent()
	if w == null or not w.has_method("nearest_vent"):
		return
	var v: Vector2i = w.nearest_vent()
	if v.x < 0:
		return
	var d := Vector2(v - w.player.tile)
	var col := Color(0.55, 0.95, 1.0) if int(_t * 3.0) % 2 == 0 else Color(1, 1, 1)
	if d.length() < 0.5:
		bars.draw_circle(c, 2.5, col)
		return
	var a := d.angle()
	var tip := c + Vector2.from_angle(a) * 4.0
	var l := c + Vector2.from_angle(a + 2.5) * 3.5
	var r := c + Vector2.from_angle(a - 2.5) * 3.5
	bars.draw_colored_polygon(PackedVector2Array([tip, l, r]), col)


func show_location(name: String) -> void:
	if name == "":
		return
	banner_label.text = name
	banner.size.x = UIKit.text_width(name) + 18
	if _banner_tw:
		_banner_tw.kill()
	banner.position.x = -banner.size.x
	_banner_tw = create_tween()
	_banner_tw.tween_property(banner, "position:x", 4.0, 0.25).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_banner_tw.tween_interval(2.2)
	_banner_tw.tween_property(banner, "position:x", -banner.size.x - 4, 0.25)
	banner.position.y = 34 if bars.visible else 4


func toast(text: String, icon := "") -> void:
	_toasts.append([text, icon])
	if not _toasting:
		_run_toasts()


func _run_toasts() -> void:
	_toasting = true
	while not _toasts.is_empty():
		var t: Array = _toasts.pop_front()
		var txt: String = t[0]
		var ic: String = t[1]
		var has_icon := Data.items.has(ic)
		UIKit.style_label(toast_label, false, Color(1.0, 0.62, 0.45) if ic == "warn" else Color(0, 0, 0, 0))
		if ic == "warn":
			Audio.sfx("alarm", 1.3, -12.0)
		toast_icon.visible = has_icon
		if has_icon:
			toast_icon.texture = UIKit.icon_item(ic)
		var sc := UIKit.screen()
		var pad := 30 if has_icon else 16
		var lines := UIKit.wrap(txt, minf(sc.x - 16.0, 300.0) - pad)
		toast_label.text = "\n".join(lines)
		toast_label.position.x = 22 if has_icon else 8
		var w := 0.0
		for ln in lines:
			w = maxf(w, UIKit.text_width(ln))
		toast_box.size = Vector2(w + pad, 8 + 12 * lines.size())
		toast_box.position = Vector2(floorf((sc.x - toast_box.size.x) / 2.0), sc.y - 64 - toast_box.size.y)
		toast_box.visible = true
		toast_box.modulate.a = 0.0
		var tw := create_tween()
		tw.tween_property(toast_box, "modulate:a", 1.0, 0.12)
		tw.tween_interval(1.6 + 0.6 * (lines.size() - 1))
		tw.tween_property(toast_box, "modulate:a", 0.0, 0.2)
		await tw.finished
		toast_box.visible = false
	_toasting = false


func _on_objective(text: String) -> void:
	if text != "" and Game.playing:
		toast("Objetivo: " + text)


func show_bark(who: String, text: String, radio: bool) -> void:
	var nm := Data.char_name(who) if who != "" else ""
	if radio and nm != "":
		nm += " · radio"
	bark_name.text = nm
	bark_name.visible = nm != ""
	var lines := UIKit.wrap(text.replace("{player}", Data.char_name("player")), 186)
	var h := 10 + lines.size() * 12 + (12 if nm != "" else 0)
	bark_box.size = Vector2(200, h)
	bark_box.position.x = floorf((UIKit.screen().x - 200) / 2.0)
	bark_text.position.y = 15 if nm != "" else 4
	bark_text.size.y = lines.size() * 12 + 4
	bark_text.text = UIKit.markup("\n".join(lines), UIKit.GOLD)
	bark_text.visible_characters = 0
	bark_box.visible = true
	bark_box.modulate.a = 1.0
	var voice: Dictionary = Data.characters.get(who, {}).get("voice", {"wave": "blip_a"})
	if radio:
		voice = voice.duplicate()
		voice["wave"] = "blip_radio"
	var total := text.length()
	var shown := 0.0
	var n := 0
	while shown < total:
		await get_tree().process_frame
		shown += Settings.chars_per_second() * get_process_delta_time()
		var k := mini(int(shown), total)
		if k > n:
			if (k / 3) != (n / 3):
				Audio.blip(voice)
			n = k
		bark_text.visible_characters = k
	bark_text.visible_characters = -1
	await get_tree().create_timer(1.4 + total * 0.03).timeout
	var tw := create_tween()
	tw.tween_property(bark_box, "modulate:a", 0.0, 0.25)
	await tw.finished
	bark_box.visible = false
