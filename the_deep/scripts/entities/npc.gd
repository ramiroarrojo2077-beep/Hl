class_name NPC
extends GridActor
## Personaje no jugador. Su diálogo depende del progreso (lista "talk" con condiciones).

var npc_id := ""
var def: Dictionary = {}
var home := Vector2i.ZERO
var wander := 0
var _wander_t := 0.0
var follower := false
var talking := false


func setup(id: String, d: Dictionary) -> void:
	npc_id = id
	def = d
	var cid: String = d.get("char", id)
	setup_sprites(Data.characters.get(cid, {}).get("sprite", cid))
	char_id = cid
	wander = int(d.get("wander", 0))
	_wander_t = randf_range(1.5, 4.0)


func dialogue_id() -> String:
	for opt in def.get("talk", []):
		if Game.eval_cond(str(opt.get("if", ""))):
			return str(opt.get("d", ""))
	return ""


func _process(delta: float) -> void:
	super._process(delta)
	if wander <= 0 or moving or talking or follower or world == null or world.input_blocked():
		return
	_wander_t -= delta
	if _wander_t > 0.0:
		return
	_wander_t = randf_range(1.8, 4.5)
	var dirs := ["up", "down", "left", "right"]
	var d: String = dirs[randi() % 4]
	var target: Vector2i = tile + Game.DIRS[d]
	if (target - home).length() > wander:
		face(d)
		return
	if randf() < 0.35:
		face(d)
	else:
		step(d, 0.3)
