class_name Sentinel
extends Node2D
## Centinela de contención: máquina automática del protocolo de aislamiento.
##
## No es una criatura: flota, dispara descargas lentas y se desactiva con el arpón.
## Las que tienen escudo sólo reciben daño después de un pulso de sonar cercano.
## La posición del nodo es el centro de la máquina (32x32).

const KINDS := {
	"mantenimiento": {"name": "Centinela de mantenimiento", "row": 0, "hp": 10, "speed": 24.0,
		"shield": false, "cd": 1.9, "orb_speed": 52.0, "patterns": ["aimed3", "cross"]},
	"abisal": {"name": "Centinela abisal", "row": 1, "hp": 12, "speed": 28.0,
		"shield": true, "shield_down": 5.0, "cd": 1.7, "orb_speed": 56.0, "patterns": ["ring8", "spread3", "aimed3"]},
	"nucleo": {"name": "Centinela del núcleo", "row": 2, "hp": 16, "speed": 30.0,
		"shield": true, "shield_down": 4.5, "cd": 1.6, "orb_speed": 58.0, "patterns": ["ring10", "spread3", "aimed3"],
		"phase2": {"cd": 1.15, "orb_speed": 64.0, "patterns": ["spiral", "spread5", "ring10"]}},
}
const HIT_R := 13.0          # radio en el que el arpón alcanza el núcleo
const TOUCH_R := 15.0        # contacto con el jugador
const TOUCH_DMG := 10.0
const ORB_DMG := 8.0
const SONAR_R := 120.0

signal defeated(s: Sentinel)
signal hp_changed(s: Sentinel)

var world
var id := ""                 # bandera que se activa al desactivarla (p. ej. centinela_1)
var kind := "mantenimiento"
var def: Dictionary = {}
var area := Rect2i()         # arena en casillas
var hp := 10
var max_hp := 10
var shielded := false
var phase := 1
var state := "intro"         # intro, move, telegraph, attack, stunned, down
var sprite: Sprite2D
var shield_spr: Sprite2D
var shadow: Sprite2D

var _t := 0.0
var _state_t := 0.0
var _cd := 1.5
var _target := Vector2.ZERO
var _retarget := 0.0
var _pattern_i := 0
var _hurt_t := 0.0
var _shield_t := 0.0
var _anim := 0.0
var _blocked_hint := false
var _spiral_a := 0.0


func setup(w, kind_id: String, flag_id: String, arena: Rect2i, at: Vector2) -> void:
	world = w
	kind = kind_id
	id = flag_id
	def = KINDS[kind]
	area = arena
	max_hp = int(def["hp"])
	hp = max_hp
	shielded = bool(def.get("shield", false))
	position = at
	_target = at
	shadow = Sprite2D.new()
	shadow.texture = preload("res://assets/fx/shadow.png")
	shadow.position = Vector2(0, 17)
	shadow.scale = Vector2(2.2, 1.6)
	shadow.modulate.a = 0.5
	add_child(shadow)
	sprite = Sprite2D.new()
	sprite.texture = preload("res://assets/sprites/sentinels.png")
	sprite.region_enabled = true
	add_child(sprite)
	shield_spr = Sprite2D.new()
	shield_spr.texture = preload("res://assets/fx/shield.png")
	shield_spr.region_enabled = true
	shield_spr.region_rect = Rect2(0, 0, 44, 44)
	shield_spr.visible = shielded
	add_child(shield_spr)
	_frame(0)
	# entrada: baja desde arriba encendiendo las luces
	modulate.a = 0.0
	state = "intro"
	_state_t = 1.4


func center() -> Vector2:
	return position


func _frame(f: int) -> void:
	sprite.region_rect = Rect2(f * 32, int(def["row"]) * 32, 32, 32)


func _process(delta: float) -> void:
	if world == null:
		return
	_t += delta
	_hurt_t = maxf(0.0, _hurt_t - delta)
	if world.paused_world() or world.director.busy:
		_animate(delta)
		return
	_state_t -= delta
	match state:
		"intro":
			modulate.a = minf(1.0, modulate.a + delta * 1.5)
			if _state_t <= 0.0:
				state = "move"
				_cd = 1.2
		"move":
			_move(delta)
			_cd -= delta
			if _cd <= 0.0:
				state = "telegraph"
				_state_t = 0.55 if phase == 1 else 0.4
				Audio.sfx("charge", 1.0 + 0.1 * (phase - 1), -4.0)
		"telegraph":
			_move(delta * 0.3)
			if _state_t <= 0.0:
				_attack()
				state = "move"
				_cd = float(_cur("cd")) * randf_range(0.85, 1.15)
		"stunned":
			if _state_t <= 0.0:
				state = "move"
		"down":
			_down_fx(delta)
			return
		"gone":
			return
	# escudo que vuelve
	if bool(def.get("shield", false)) and not shielded:
		_shield_t -= delta
		if _shield_t <= 0.0:
			shielded = true
			Audio.sfx("shield_block", 0.8, -6.0)
	# contacto
	if state != "intro" and _player_center().distance_to(position) < TOUCH_R:
		world.hurt_player(TOUCH_DMG, position, "%s te embistió." % def["name"])
	_animate(delta)


func _cur(key: String):
	if phase == 2 and def.has("phase2") and def["phase2"].has(key):
		return def["phase2"][key]
	return def[key]


func _player_center() -> Vector2:
	return world.player.position + Vector2(8, 8)


func _animate(delta: float) -> void:
	_anim += delta * 6.0
	var f := int(_anim) % 4
	if state == "telegraph":
		f = 4 if int(_t * 10.0) % 2 == 0 else 1
	if _hurt_t > 0.0:
		f = 5
	_frame(f)
	sprite.position.y = sin(_t * 2.6) * 1.5
	shadow.scale.x = 2.2 + sin(_t * 2.6) * 0.1
	shield_spr.visible = shielded and state != "down"
	if shield_spr.visible:
		shield_spr.region_rect = Rect2((int(_t * 5.0) % 2) * 44, 0, 44, 44)
		shield_spr.position.y = sprite.position.y
		shield_spr.modulate.a = 0.75 + 0.25 * sin(_t * 8.0)
	if state == "stunned":
		sprite.position.x = (1.0 if int(_t * 20.0) % 2 == 0 else -1.0)
	else:
		sprite.position.x = 0.0


## Se mueve hacia un punto de la arena a media distancia del jugador.
func _move(delta: float) -> void:
	_retarget -= delta
	if _retarget <= 0.0 or position.distance_to(_target) < 3.0:
		_retarget = randf_range(1.6, 2.8)
		_target = _pick_spot()
	var d := _target - position
	var spd := float(def["speed"]) * (1.25 if phase == 2 else 1.0)
	if d.length() > 1.0:
		var np := position + d.normalized() * minf(spd * delta, d.length())
		if _free(np):
			position = np
		else:
			_retarget = 0.0


func _pick_spot() -> Vector2:
	var pc := _player_center()
	var best := position
	var best_s := -INF
	for i in 14:
		var t := Vector2i(randi_range(area.position.x, area.end.x - 1), randi_range(area.position.y, area.end.y - 1))
		var p := Vector2(t) * 16.0 + Vector2(8, 8)
		if not _free(p):
			continue
		var dp := p.distance_to(pc)
		var s := -absf(dp - 64.0) - p.distance_to(position) * 0.15
		if dp < 36.0:
			s -= 200.0
		if s > best_s:
			best_s = s
			best = p
	return best


## La máquina flota: le basta con que su centro y sus bordes no estén dentro de un muro.
func _free(p: Vector2) -> bool:
	for o in [Vector2.ZERO, Vector2(-9, 0), Vector2(9, 0), Vector2(0, -9), Vector2(0, 9)]:
		var q: Vector2 = p + o
		var t := Vector2i(floori(q.x / 16.0), floori(q.y / 16.0))
		if not area.has_point(t):
			return false
		if MapBuilder.is_wall_char(world.char_at(t)) or world.char_at(t) == "X":
			return false
	return true


# ------------------------------------------------------------------ ataques
func _attack() -> void:
	var pats: Array = _cur("patterns")
	var pat: String = pats[_pattern_i % pats.size()]
	_pattern_i += 1
	var sp := float(_cur("orb_speed"))
	var aim := (_player_center() - position).normalized()
	match pat:
		"aimed3":
			for i in 3:
				if state == "down" or not is_inside_tree():
					return
				_shoot((_player_center() - position).normalized(), sp)
				await get_tree().create_timer(0.28).timeout
		"cross":
			var rot := 0.0 if _pattern_i % 2 == 0 else PI / 4.0
			for k in 4:
				_shoot(Vector2.RIGHT.rotated(rot + k * PI / 2.0), sp * 0.9)
		"ring8":
			for k in 8:
				_shoot(Vector2.RIGHT.rotated(k * TAU / 8.0 + _t), sp * 0.85)
		"ring10":
			for k in 10:
				_shoot(Vector2.RIGHT.rotated(k * TAU / 10.0 + _t), sp * 0.85)
		"spread3":
			for k in [-1, 0, 1]:
				_shoot(aim.rotated(k * 0.32), sp)
		"spread5":
			for k in [-2, -1, 0, 1, 2]:
				_shoot(aim.rotated(k * 0.26), sp)
		"spiral":
			for i in 12:
				if state == "down" or not is_inside_tree():
					return
				_spiral_a += 0.55
				_shoot(Vector2.RIGHT.rotated(_spiral_a), sp * 0.8)
				_shoot(Vector2.RIGHT.rotated(_spiral_a + PI), sp * 0.8)
				await get_tree().create_timer(0.1).timeout


func _shoot(dir: Vector2, speed: float) -> void:
	if state == "down":
		return
	var o := preload("res://scripts/fx/orb_shot.gd").new()
	o.world = world
	o.position = position + dir * 10.0
	o.vel = dir * speed
	o.damage = ORB_DMG
	o.cause = "Una descarga del centinela te alcanzó."
	world.fx_root.add_child(o)
	Audio.sfx("orb", randf_range(0.95, 1.08), -8.0)


# ------------------------------------------------------------------ daño
## El arpón llega al núcleo. Devuelve true si hizo daño (false si lo desvió el escudo).
func harpoon_hit(dmg: int, stun: bool) -> bool:
	if state in ["down", "intro"]:
		return false
	if shielded:
		Audio.sfx("shield_block")
		_hurt_t = 0.0
		if not _blocked_hint:
			_blocked_hint = true
			world.hud.toast("El escudo desvía el arpón. Un pulso de SONAR cerca lo apaga.")
		return false
	hp = maxi(0, hp - dmg)
	_hurt_t = 0.14
	Audio.sfx("hit_metal", randf_range(0.95, 1.1))
	world.shake(1.5, 0.15)
	hp_changed.emit(self)
	if hp <= 0:
		_go_down()
		return true
	if stun and state != "stunned":
		state = "stunned"
		_state_t = 0.6
	if phase == 1 and def.has("phase2") and hp * 2 <= max_hp:
		phase = 2
		state = "stunned"
		_state_t = 0.9
		shielded = true
		world.flash(Color(1, 0.4, 0.6, 0.4), 0.25)
		Audio.sfx("alarm", 1.2, -4.0)
		world.hud.toast("¡El centinela acelera sus descargas!")
	return true


## Luz propia para la capa de oscuridad (zonas profundas).
func light() -> Dictionary:
	var col := Color(1.0, 0.45, 0.5) if state == "telegraph" or phase == 2 else Color(0.55, 0.85, 1.0)
	return {"pos": position, "r": 34.0 if state != "down" else 20.0, "color": col, "flicker": 0.15}


## Pulso de sonar del jugador: apaga el escudo unos segundos si está cerca.
func sonar_pulse(from: Vector2) -> void:
	if state == "down" or not shielded:
		return
	if from.distance_to(position) > SONAR_R:
		return
	shielded = false
	_shield_t = float(def.get("shield_down", 5.0))
	state = "stunned"
	_state_t = 0.5
	Audio.sfx("shield_break")
	world.flash(Color(0.6, 1, 1, 0.25), 0.15)


var _down_t := 0.0


func _go_down() -> void:
	state = "down"
	_down_t = 0.0
	Audio.sfx("machine_down")
	world.shake(3.0, 0.8)
	for o in world.fx_root.get_children():
		if o.has_method("fizzle"):
			o.fizzle()


func _down_fx(delta: float) -> void:
	_down_t += delta
	_frame(5 if int(_down_t * 12.0) % 2 == 0 else 4)
	sprite.position = Vector2(randf_range(-1.5, 1.5), randf_range(-1.5, 1.5) + _down_t * 6.0)
	if randf() < 0.35:
		var s := preload("res://scripts/fx/spark.gd").new()
		s.position = position + Vector2(randf_range(-12, 12), randf_range(-10, 10))
		world.fx_root.add_child(s)
	if _down_t > 1.0:
		modulate.a = maxf(0.0, 1.0 - (_down_t - 1.0) * 1.6)
	if _down_t > 1.7 and state == "down":
		state = "gone"
		world.flash(Color(1, 1, 1, 0.5), 0.2)
		defeated.emit(self)
		queue_free()
