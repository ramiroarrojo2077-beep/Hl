extends Screen
## Lector de archivos y registros encontrados.

var lore_id := ""
var text: RichTextLabel
var page_label: Label
var _pages: Array = []
var _page := 0


func build() -> void:
	var d: Dictionary = Data.lore.get(lore_id, {"title": "Archivo", "text": "(dañado)"})
	title_bar(str(d.get("title", "")).to_upper(), "tab")
	var f := UIKit.frame("dark", Rect2(0, 18, 240, 142))
	body.add_child(f)
	for y in range(6, 136, 3):
		f.add_child(UIKit.rect(Rect2(4, y, 232, 1), Color(0.2, 0.5, 0.6, 0.08)))
	text = UIKit.rich(Vector2(10, 6), Vector2(222, 120), false)
	text.add_theme_color_override("default_color", Color(0.75, 0.95, 0.9))
	f.add_child(text)
	page_label = UIKit.label("", Vector2(0, 126), false)
	f.add_child(page_label)
	var lines := UIKit.wrap(str(d.get("text", "")), 218)
	var i := 0
	while i < lines.size():
		_pages.append("\n".join(lines.slice(i, i + 9)))
		i += 9
	_show()
	Audio.sfx("terminal")


func _show() -> void:
	text.text = UIKit.markup(_pages[_page], UIKit.GOLD)
	text.visible_characters = 0
	page_label.text = "%d/%d  %s" % [_page + 1, _pages.size(), "▶" if _page < _pages.size() - 1 else "B: cerrar"]
	page_label.position.x = 232 - UIKit.text_width(page_label.text)


func tick(delta: float) -> void:
	if text.visible_characters >= 0:
		text.visible_characters += maxi(1, int(delta * 220.0))
		if text.visible_characters >= text.get_total_character_count():
			text.visible_characters = -1


func handle_input() -> void:
	if Controls.ui_pressed("a") or Controls.ui_dir("right"):
		if text.visible_characters >= 0:
			text.visible_characters = -1
		elif _page < _pages.size() - 1:
			_page += 1
			Audio.sfx("page")
			_show()
		elif Controls.ui_pressed("a"):
			close()
	elif Controls.ui_dir("left") and _page > 0:
		_page -= 1
		Audio.sfx("page")
		_show()
	elif Controls.ui_pressed("b"):
		Audio.sfx("menu_back")
		close()
