class_name Creature
extends Node2D
## Criatura marina con comportamiento propio. Se mueve libremente (por píxel), evitando paredes.

var species := ""
var def: Dictionary = {}
var behavior := "calm"
var speed := 16.0
var home := Vector2.ZERO
var target := Vector2.ZERO
var vel := Vector2.ZERO
var sprite: Sprite2D
var world
var leader: Creature = null
var offset := Vector2.ZERO
var hidden_state := false   # escondida (no se puede fotografiar)
var _t := 0.0
var _anim := 0.0
var _retarget := 0.0
var _cooldown := 0.0
var _charging := false
var _hide_t := 0.0
var _vis := 1.0
var flash := 0.0
var _w := 16
var _h := 16


func setup(w, sp: String, pos: Vector2) -> void:
	world = w
	species = sp
	def = Data.creatures[sp]
	behavior = def.get("behavior", "calm")
	if behavior == "event":
		behavior = "calm" if def.get("arch", "") not in ["snail"] else "static"
	speed = float(def.get("speed", 16))
	position = pos
	home = pos
	target = pos
	var sh: Dictionary = def["sheet"]
	_w = int(sh["w"])
	_h = int(sh["h"])
	sprite = Sprite2D.new()
	sprite.texture = preload("res://assets/sprites/creatures.png")
	sprite.region_enabled = true
	sprite.region_rect = Rect2(sh["x"], sh["y"], _w, _h)
	sprite.position = Vector2(0, -_h / 2.0 + 4)
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://shaders/flash.gdshader")
	sprite.material = mat
	add_child(sprite)
	_anim = randf() * 4.0
	if behavior == "still_only":
		_vis = 0.0
	_retarget = randf_range(0.5, 2.0)


func is_scannable() -> bool:
	return visible and not hidden_state and _vis > 0.6


func center() -> Vector2:
	return position + sprite.position


func _process(delta: float) -> void:
	if world == null or world.paused_world():
		return
	_t += delta
	_cooldown = maxf(0.0, _cooldown - delta)
	var p: Vector2 = world.player.position + Vector2(8, 8)
	var to_p := p - position
	var dist := to_p.length()
	match behavior:
		"calm", "crawl":
			_wander(delta, 3.0 * 16.0 if behavior == "calm" else 2.0 * 16.0)
		"school":
			if leader and is_instance_valid(leader):
				target = leader.position + offset
				if dist < 26.0 and world.player.running:
					target = position - to_p.normalized() * 40.0
			else:
				_wander(delta, 5.0 * 16.0)
		"drift":
			_wander(delta, 2.5 * 16.0)
			var cur: Vector2 = world.current_at(position)
			if cur != Vector2.ZERO:
				vel += cur * 30.0 * delta
		"shy":
			if hidden_state:
				_hide_t -= delta
				if _hide_t <= 0.0 and dist > 44.0:
					hidden_state = false
			elif (dist < 64.0 and world.player.running) or dist < 18.0:
				_hide()
			else:
				_wander(delta, 2.5 * 16.0)
		"curious":
			if dist < 96.0 and _cooldown <= 0.0:
				var orbit := Vector2(cos(_t * 0.9), sin(_t * 0.9)) * 22.0
				target = p + orbit
				if _t > 14.0:
					_cooldown = 6.0
					_t = 0.0
			else:
				_wander(delta, 3.0 * 16.0)
		"territorial", "ambush":
			_aggressive(delta, dist, to_p, p)
		"static":
			target = position
			if dist < 12.0 and def.get("arch", "") == "urchin" and _cooldown <= 0.0:
				world.hurt_player(6.0, position)
				_cooldown = 1.5
		"burrow":
			if hidden_state:
				_hide_t -= delta
				if _hide_t <= 0.0 and (dist > 48.0 or world.player.idle_time > 2.0):
					hidden_state = false
			elif dist < 34.0 and not world.player.idle_time > 2.0:
				hidden_state = true
				_hide_t = 2.5
			target = position
		"still_only":
			var want: bool = world.player.idle_time > 4.0 and dist < 96.0
			_vis = move_toward(_vis, 1.0 if want else 0.0, delta * (0.8 if want else 2.5))
			if want and _vis < 0.1:
				# aparece cerca del jugador, entre las algas
				var spot: Vector2 = world.random_water_near(p, 40.0)
				if spot != Vector2.ZERO:
					position = spot
					target = spot
			_wander(delta, 1.0 * 16.0)
	_move(delta)
	_animate(delta)


func _wander(delta: float, radius: float) -> void:
	_retarget -= delta
	if _retarget <= 0.0 or position.distance_to(target) < 3.0:
		_retarget = randf_range(2.0, 5.0)
		for i in 6:
			var cand := home + Vector2(randf_range(-radius, radius), randf_range(-radius, radius))
			if world.creature_can_be(cand, species):
				target = cand
				break


func _aggressive(delta: float, dist: float, to_p: Vector2, p: Vector2) -> void:
	var trigger := 3.0 * 16.0 if behavior == "territorial" else 1.6 * 16.0
	if _charging:
		target = p
		if dist < 11.0:
			world.hurt_player(8.0, position)
			_charging = false
			_cooldown = 3.0
		elif position.distance_to(home) > 6.0 * 16.0:
			_charging = false
			_cooldown = 2.0
	elif _cooldown <= 0.0 and dist < trigger and not world.player_safe():
		_charging = true
		sprite.material.set_shader_parameter("amount", 0.0)
	else:
		if behavior == "ambush":
			target = home
		else:
			_wander(delta, 2.0 * 16.0)


func _hide() -> void:
	hidden_state = true
	_hide_t = 4.0
	var spot: Vector2 = world.nearest_meadow(position, 6)
	if spot != Vector2.ZERO:
		target = spot
		home = spot


func _move(delta: float) -> void:
	var spd := speed * (1.8 if _charging else 1.0)
	if behavior == "shy" and hidden_state:
		spd *= 2.2
	var d := target - position
	if d.length() > 1.0:
		vel = vel.lerp(d.normalized() * spd, minf(1.0, delta * 3.0))
	else:
		vel = vel.lerp(Vector2.ZERO, minf(1.0, delta * 4.0))
	var np := position + vel * delta
	if world.creature_can_be(np, species):
		position = np
	else:
		vel = -vel * 0.3
		_retarget = 0.0
		if _charging:
			_charging = false
			_cooldown = 1.5
	if absf(vel.x) > 2.0:
		sprite.flip_h = vel.x > 0.0


func _animate(delta: float) -> void:
	var fps := 3.0 + clampf(vel.length() / 6.0, 0.0, 6.0)
	if behavior in ["static", "burrow"]:
		fps = 2.0
	_anim += delta * fps
	var f := int(_anim) % 4
	var sh: Dictionary = def["sheet"]
	sprite.region_rect = Rect2(int(sh["x"]) + f * _w, int(sh["y"]), _w, _h)
	# flotación suave
	var bob := 0.0
	if behavior not in ["static", "crawl", "burrow"]:
		bob = round(sin(_t * 2.0 + home.x) * 1.0)
	sprite.position.y = -_h / 2.0 + 4 + bob
	var a := _vis
	if hidden_state:
		a = 0.0 if behavior == "burrow" else 0.35
	modulate.a = move_toward(modulate.a, a, delta * 4.0)
	if flash > 0.0:
		flash = maxf(0.0, flash - delta * 3.0)
		sprite.material.set_shader_parameter("amount", flash)
	elif _charging:
		sprite.material.set_shader_parameter("amount", 0.25 if int(_t * 10.0) % 2 == 0 else 0.0)
	else:
		sprite.material.set_shader_parameter("amount", 0.0)


func light() -> Dictionary:
	if not def.get("glow", false) or modulate.a < 0.3:
		return {}
	var c: Color = Color(def["colors"][1])
	return {"pos": center(), "r": 26.0 if _w <= 16 else 40.0, "color": c, "flicker": 0.2}
