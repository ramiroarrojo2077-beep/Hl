extends Screen
## Registro de misiones: principal y secundarias, con pasos cumplidos y actuales.

var tab := 0
var tab_label: Label
var list: ListView
var detail: RichTextLabel
var _ids: Array = []


func build() -> void:
	var tb := title_bar("")
	tab_label = UIKit.label("", Vector2(8, 2), false)
	tb.add_child(tab_label)
	var lf := UIKit.frame("menu", Rect2(0, 18, 104, 142))
	body.add_child(lf)
	list = ListView.new().setup(100, 10, 13)
	list.position = Vector2(2, 6)
	lf.add_child(list)
	var df := UIKit.frame("dialog", Rect2(104, 18, 136, 142))
	body.add_child(df)
	detail = UIKit.rich(Vector2(7, 5), Vector2(124, 132))
	df.add_child(detail)
	list.moved.connect(func(_i): _update())
	_fill()


func _fill() -> void:
	tab_label.text = "◀ %s ▶" % ["HISTORIA", "ENCARGOS"][tab]
	_ids.clear()
	var its: Array = []
	var order: Array = Data.quest_order.duplicate()
	order.sort_custom(func(a, b): return float(Game.state["quests"].get(a, {}).get("started", 0)) > float(Game.state["quests"].get(b, {}).get("started", 0)))
	for id in order:
		var q: Dictionary = Data.quests[id]
		if (q.get("type", "side") == "main") != (tab == 0):
			continue
		var st := Game.quest_state(id)
		if st == "none":
			continue
		_ids.append(id)
		its.append({"text": q["title"], "color": UIKit.GREY if st == "done" else Color(0, 0, 0, 0), "right": "✓" if st == "done" else ""})
	if its.is_empty():
		its.append({"text": "(nada aún)", "color": UIKit.GREY})
	list.set_items(its, false)
	_update()


func _update() -> void:
	if _ids.is_empty():
		detail.text = "Habla con la gente de Pelagia para conseguir encargos." if tab == 1 else ""
		return
	var id: String = _ids[list.index]
	var q: Dictionary = Data.quests[id]
	var st := Game.quest_state(id)
	var step := Game.quest_step(id)
	var t := "*%s*\n%s\n" % [q["title"], q.get("desc", "")]
	var steps: Array = q.get("steps", [])
	for i in steps.size():
		if i < step or st == "done":
			t += "\n✓ " + Game.format_text(str(steps[i]["text"]))
		elif i == step:
			t += "\n▶ " + Game.format_text(str(steps[i]["text"]))
	var lines := UIKit.wrap(t, 122)
	detail.text = UIKit.markup("\n".join(lines.slice(0, 11)), UIKit.BLUE)


func handle_input() -> void:
	list.handle_nav()
	if Controls.ui_pressed("left") or Controls.ui_pressed("right"):
		tab = 1 - tab
		Audio.sfx("menu_move")
		_fill()
	elif Controls.ui_pressed("b"):
		Audio.sfx("menu_back")
		close()
