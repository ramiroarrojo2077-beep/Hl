extends Screen
## Guardar / cargar en 3 ranuras.

var mode := "save"
var list: ListView
var msg: RichTextLabel
var _confirm := false
var _done := false
var loaded_slot := -1


func build() -> void:
	title_bar("GUARDAR PARTIDA" if mode == "save" else "CARGAR PARTIDA")
	var lf := UIKit.frame("menu", Rect2(0, 18, 240, 100))
	body.add_child(lf)
	list = ListView.new().setup(232, 3, 30)
	list.position = Vector2(4, 6)
	lf.add_child(list)
	var df := UIKit.frame("dialog", Rect2(0, 118, 240, 42))
	body.add_child(df)
	msg = UIKit.rich(Vector2(8, 5), Vector2(224, 34))
	df.add_child(msg)
	_fill()
	list.index = SaveSystem.current_slot
	list.refresh()
	msg.text = "¿En qué ranura quieres guardar?" if mode == "save" else "Elige una partida."


func _fill() -> void:
	var its: Array = []
	for i in SaveSystem.SLOTS:
		var inf := SaveSystem.slot_info(i)
		if inf.is_empty():
			its.append({"text": "Ranura %d — vacía" % (i + 1), "color": UIKit.GREY})
		else:
			its.append({"text": "Ranura %d  %s\n%s · %s" % [i + 1, inf.get("name", ""), inf.get("location", ""), inf.get("chapter", "")],
				"right": "%s\n%d esp." % [Game.fmt_time(float(inf.get("playtime", 0))), int(inf.get("species", 0))]})
	list.set_items(its)


func handle_input() -> void:
	if _done:
		if Controls.ui_pressed("a") or Controls.ui_pressed("b"):
			close()
		return
	if not _confirm:
		list.handle_nav()
	if Controls.ui_pressed("b"):
		Audio.sfx("menu_back")
		if _confirm:
			_confirm = false
			msg.text = "¿En qué ranura quieres guardar?"
		else:
			close()
	elif Controls.ui_pressed("a"):
		var i := list.index
		if mode == "load":
			if SaveSystem.has_slot(i):
				Audio.sfx("menu_select")
				loaded_slot = i
				close()
			else:
				Audio.sfx("cancel")
			return
		if SaveSystem.has_slot(i) and not _confirm and i != SaveSystem.current_slot:
			_confirm = true
			Audio.sfx("menu_select")
			msg.text = UIKit.markup("Ya hay una partida en la ranura %d.\n*A* para sobrescribir, *B* para volver." % (i + 1))
			return
		if SaveSystem.save(i):
			Audio.sfx("save")
			msg.text = UIKit.markup("*Partida guardada.*\nPuedes continuar desde aquí cuando quieras.")
		else:
			Audio.sfx("cancel")
			msg.text = "No se pudo guardar. Revisa el espacio disponible."
		_fill()
		_done = true
