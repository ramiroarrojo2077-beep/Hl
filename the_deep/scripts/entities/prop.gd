class_name Prop
extends Node2D
## Objeto del mapa definido por datos: cofres, recursos, carteles, balizas, terminales,
## bancos de trabajo, disparadores, etc. Su aspecto y su diálogo pueden depender del progreso.

var id := ""          # identificador persistente (mapa:x:y o "flag" del JSON)
var def: Dictionary = {}
var tile := Vector2i.ZERO
var kind := "prop"
var sprite: Sprite2D
var _sdef: Dictionary = {}
var _sprite_key := ""
var _anim_t := 0.0
var _frame := 0
var solid := true
var world
var sparkle: Sprite2D
var _spark_t := 0.0
var revealed := false


func setup(w, d: Dictionary, t: Vector2i, map_id: String) -> void:
	world = w
	def = d
	tile = t
	kind = d.get("kind", "prop")
	id = d.get("id", "%s:%d:%d" % [map_id, t.x, t.y])
	position = Vector2(t * 16)
	sprite = Sprite2D.new()
	sprite.centered = false
	sprite.region_enabled = true
	sprite.texture = preload("res://assets/sprites/props.png")
	add_child(sprite)
	if kind in ["item", "hidden"]:
		sparkle = Sprite2D.new()
		sparkle.texture = preload("res://assets/fx/sparkle.png")
		sparkle.region_enabled = true
		sparkle.region_rect = Rect2(0, 0, 8, 8)
		sparkle.position = Vector2(8, 4)
		sparkle.z_index = 2
		add_child(sparkle)
	refresh()


func current_sprite() -> String:
	for opt in def.get("sprite_if", []):
		if Game.eval_cond(str(opt.get("if", ""))):
			return str(opt.get("sprite", ""))
	if kind == "chest" and is_done():
		return "chest"
	return str(def.get("sprite", ""))


func is_done() -> bool:
	return Game.state["opened"].has(id)


func is_visible_now() -> bool:
	if not Game.eval_cond(str(def.get("cond", ""))):
		return false
	if kind in ["item", "hidden"] and is_done():
		# los recursos reaparecen tras un tiempo de juego
		if def.has("respawn"):
			var t: float = float(Game.state["resource_timers"].get(id, 0.0))
			if float(Game.state["playtime"]) >= t:
				Game.state["opened"].erase(id)
				return true
		return false
	return true


func refresh() -> void:
	var was_off := _sprite_key.ends_with("_off") and visible
	visible = is_visible_now()
	_sprite_key = current_sprite()
	# una máquina que se enciende (baliza, terminal, farol, nodo de memoria): anillo y chispas
	if was_off and visible and not _sprite_key.ends_with("_off") and world and world.has_method("spawn_burst"):
		var lc: Array = Data.props.get(_sprite_key, {}).get("light", {}).get("color", [0.55, 0.95, 1.0])
		world.spawn_burst(position + Vector2(8, 6), "machine", Color(lc[0], lc[1], lc[2]))
	_sdef = Data.props.get(_sprite_key, {})
	if _sdef.is_empty() and kind == "item" and def.has("item"):
		# objeto suelto sin sprite propio: se dibuja su icono del inventario
		var i := int(Data.items.get(str(def["item"]), {}).get("icon", 0))
		sprite.texture = preload("res://assets/sprites/items.png")
		sprite.region_rect = Rect2((i % 16) * 16, int(i / 16) * 16, 16, 16)
		sprite.position = Vector2(0, -2)
		sprite.visible = true
	elif _sdef.is_empty():
		sprite.visible = false
	else:
		sprite.visible = kind != "hidden" or revealed
		var h: int = int(_sdef["h"])
		var w: int = int(_sdef["w"])
		sprite.position = Vector2(0, 16 - h)
		if w > 16:
			sprite.position.x = -int((w - 16) / 2) if def.get("center", false) else 0
		_set_frame(_static_frame())
	solid = visible and bool(def.get("solid", _sdef.get("solid", true))) and kind not in ["item", "hidden", "trigger"]
	if kind == "hidden" and sparkle:
		sparkle.visible = revealed and visible
	z_index = int(def.get("z", 0))


func _static_frame() -> int:
	if kind == "chest":
		return 1 if is_done() else 0
	for opt in def.get("frame_if", []):
		if Game.eval_cond(str(opt.get("if", ""))):
			return int(opt.get("frame", 0))
	return int(def.get("frame", 0))


func _set_frame(f: int) -> void:
	_frame = f
	if _sdef.is_empty():
		return
	sprite.region_rect = Rect2(int(_sdef["x"]) + f * int(_sdef["w"]), int(_sdef["y"]), int(_sdef["w"]), int(_sdef["h"]))


func _process(delta: float) -> void:
	if not visible:
		return
	var fps := float(_sdef.get("fps", 0))
	if fps > 0.0 and int(_sdef.get("frames", 1)) > 1 and not def.has("frame") and def.get("frame_if", []).is_empty():
		_anim_t += delta * fps
		_set_frame(int(_anim_t) % int(_sdef["frames"]))
	if sparkle and sparkle.visible:
		_spark_t += delta
		var k := int(_spark_t * 6.0) % 12
		sparkle.visible = true
		sparkle.region_rect.position.x = (k % 4) * 8 if k < 4 else 0
		sparkle.modulate.a = 1.0 if k < 4 else 0.0


## Tamaño en casillas para bloquear (objetos anchos ocupan varias).
func footprint() -> Array[Vector2i]:
	var cells: Array[Vector2i] = [tile]
	var w := int(_sdef.get("w", 16))
	if w > 16 and not def.get("center", false):
		for k in range(1, int(w / 16)):
			cells.append(tile + Vector2i(k, 0))
	for extra in def.get("block", []):
		cells.append(tile + Vector2i(int(extra[0]), int(extra[1])))
	return cells


func light() -> Dictionary:
	if not visible or not _sdef.has("light"):
		return {}
	var l: Dictionary = _sdef["light"]
	var c: Array = l.get("color", [1, 1, 1])
	return {"pos": position + Vector2(float(_sdef["w"]) / 2.0, 16.0 - float(_sdef["h"]) / 2.0), "r": float(l.get("r", 30)),
		"color": Color(c[0], c[1], c[2]), "flicker": 0.1}


func dialogue_id() -> String:
	for opt in def.get("talk", []):
		if Game.eval_cond(str(opt.get("if", ""))):
			return str(opt.get("d", ""))
	return str(def.get("d", ""))


## Marca el objeto como usado (cofres, recursos) y programa su reaparición si corresponde.
func mark_done() -> void:
	Game.state["opened"][id] = true
	if def.has("respawn"):
		Game.state["resource_timers"][id] = float(Game.state["playtime"]) + float(def["respawn"])
