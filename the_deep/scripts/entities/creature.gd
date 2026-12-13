class_name Creature
extends Node2D
## Criatura marina con comportamiento propio. Se mueve libremente (por píxel), evitando paredes.

var species := ""
var def: Dictionary = {}
var behavior := "calm"
var speed := 16.0
var home := Vector2.ZERO
var _spawn_home := Vector2.ZERO  # dónde nació (no cambia al reaparecer)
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
var shadow: Sprite2D
var _floats := true
var _shadow_w := 1.0
var _vis := 1.0
var flash := 0.0
var _w := 16
var _h := 16
var heading := Vector2.RIGHT   # dirección del cardumen (líder)
var _turn_t := 0.0
var _scatter_t := 0.0
var _returning := false
var _warn_t := 0.0
var _startle_t := 0.0
var _glow_boost := 0.0
var _puff := 0.0
var _freeze_t := 0.0
var _cruise := Vector2.ZERO
var _trail: Array = []        # líder: últimas posiciones por las que pasó (agua segura)
var _face := -1.0             # hacia dónde mira (-1 izquierda, como en la hoja; 1 derecha)
var _face_vis := -1.0         # giro animado: pasa por 0 (de canto) al darse vuelta
var _still_t := 0.0           # tiempo quieta: después de un rato reposa (aleteo lento)
var _hop := 0.0               # respingo al asustarse
var halo: Sprite2D            # halo de las bioluminiscentes

static var _halo_tex: ImageTexture


## Halo de píxeles: anillos concéntricos tramados que se desvanecen hacia afuera.
static func halo_texture() -> ImageTexture:
	if _halo_tex:
		return _halo_tex
	var n := 32
	var img := Image.create(n, n, false, Image.FORMAT_RGBA8)
	var bayer := [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
	for y in n:
		for x in n:
			var d := Vector2(x + 0.5 - n / 2.0, y + 0.5 - n / 2.0).length() / (n / 2.0)
			if d >= 1.0:
				continue
			var k := 1.0 - d
			var a := 0.0
			if k > 0.55:
				a = 0.9
			elif k > 0.3:
				a = 0.55
			elif (bayer[y % 4][x % 4] + 0.5) / 16.0 < k / 0.3:
				a = 0.3
			if a > 0.0:
				img.set_pixel(x, y, Color(1, 1, 1, a))
	_halo_tex = ImageTexture.create_from_image(img)
	return _halo_tex
var _catchup := false         # seguidor: va rezagado y sigue el rastro del líder


func setup(w, sp: String, pos: Vector2) -> void:
	world = w
	species = sp
	def = Data.creatures[sp]
	behavior = def.get("behavior", "calm")
	if behavior == "event" and def.get("arch", "") == "snail":
		behavior = "static"
	speed = float(def.get("speed", 16))
	position = pos
	home = pos
	_spawn_home = pos
	target = pos
	var sh: Dictionary = def["sheet"]
	_w = int(sh["w"])
	_h = int(sh["h"])
	# sombra en el fondo: separada del cuerpo en las que nadan, pegada en las que reptan
	shadow = Sprite2D.new()
	shadow.texture = preload("res://assets/fx/shadow.png")
	_floats = behavior not in ["static", "crawl", "burrow"]
	_shadow_w = clampf(_w / 12.0 * (0.75 if _floats else 0.95), 0.6, 4.0)
	shadow.scale = Vector2(_shadow_w, 1.0 if _w <= 24 else 1.5)
	shadow.position = Vector2(0, 7 if _floats else 4)
	shadow.modulate.a = 0.55 if _floats else 0.8
	add_child(shadow)
	sprite = Sprite2D.new()
	sprite.texture = preload("res://assets/sprites/creatures.png")
	sprite.region_enabled = true
	sprite.region_rect = Rect2(sh["x"], sh["y"], _w, _h)
	sprite.position = Vector2(0, -_h / 2.0 + 4)
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://shaders/flash.gdshader")
	sprite.material = mat
	if def.get("glow", false):
		halo = Sprite2D.new()
		halo.texture = halo_texture()
		var hm := CanvasItemMaterial.new()
		hm.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
		halo.material = hm
		var hs := clampf(maxf(_w, _h) / 16.0, 0.8, 3.0)
		halo.scale = Vector2(hs, hs)
		halo.position = sprite.position
		halo.modulate = Color(def["colors"][1])
		halo.modulate.a = 0.0
		add_child(halo)
	add_child(sprite)
	# aparece: entra desvaneciéndose
	modulate.a = 0.0
	_anim = randf() * 4.0
	if behavior in ["still_only", "patient"]:
		_vis = 0.0
	heading = Vector2.RIGHT.rotated(randf() * TAU)
	_turn_t = randf_range(1.5, 3.5)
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
	_startle_t = maxf(0.0, _startle_t - delta)
	_glow_boost = maxf(0.0, _glow_boost - delta * 0.8)
	_puff = maxf(0.0, _puff - delta * 1.5)
	if _freeze_t > 0.0:
		_freeze_t -= delta
		target = position
		vel = Vector2.ZERO
		_animate(delta)
		return
	match behavior:
		"calm", "crawl":
			if behavior == "calm" and dist < 30.0 and world.player.running:
				target = position - to_p.normalized() * 36.0
			else:
				_wander(delta, 3.0 * 16.0 if behavior == "calm" else 2.0 * 16.0)
		"school":
			_school(delta, dist, to_p)
		"drift":
			_wander(delta, 2.5 * 16.0)
			_drift_current(delta)
		"luminous":
			_luminous(delta, dist, p)
		"shy":
			if hidden_state:
				_hide_t -= delta
				if _hide_t <= 0.0 and dist > 44.0 and not world.player.running:
					hidden_state = false
			elif (dist < 64.0 and world.player.running) or dist < 18.0:
				_hide()
			else:
				_wander(delta, 2.5 * 16.0)
		"curious":
			if _startle_t > 0.0:
				target = position - to_p.normalized() * 30.0
			elif dist < 40.0 and world.player.running:
				# un movimiento brusco la asusta: retrocede y vuelve más tarde
				_startle_t = 2.5
				_cooldown = 4.0
				_t = 0.0
			elif dist < 96.0 and _cooldown <= 0.0:
				# se acerca y te rodea
				var r := 18.0 + _w * 0.4
				var orbit := Vector2(cos(_t * 0.9), sin(_t * 0.9)) * r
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
				world.hurt_player(6.0, position, "Te pinchaste con un erizo.")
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
		"still_only", "patient":
			_patient(delta, dist, p)
		"event":
			_event_cruise(delta)
	_move(delta)
	_animate(delta)


## Cardumen: el líder cambia de rumbo cada pocos segundos y todos giran a la vez,
## manteniendo la formación rotada según el rumbo. Si algo grande se acerca deprisa,
## el grupo se dispersa y se reagrupa más lejos.
func _school(delta: float, dist: float, to_p: Vector2) -> void:
	var lead: Creature = leader if leader and is_instance_valid(leader) else self
	if dist < 30.0 and world.player.running and lead._scatter_t <= 0.0:
		lead.scatter(-to_p.normalized())
	if lead == self:
		_scatter_t = maxf(0.0, _scatter_t - delta)
		_turn_t -= delta
		var ahead := position + heading * 28.0
		if _turn_t <= 0.0 or not world.creature_can_be(ahead, species) or position.distance_to(home) > 7.0 * 16.0:
			_turn_t = randf_range(2.0, 4.0)
			var back_home := (home - position).normalized() if position.distance_to(home) > 5.0 * 16.0 else Vector2.ZERO
			for i in 8:
				var h := (heading.rotated(randf_range(-2.2, 2.2)) + back_home).normalized()
				if world.creature_can_be(position + h * 28.0, species):
					heading = h
					break
		target = position + heading * (40.0 if _scatter_t > 0.0 else 22.0)
		if _trail.is_empty() or position.distance_to(_trail[-1]) > 6.0:
			_trail.append(position)
			if _trail.size() > 24:
				_trail.pop_front()
	else:
		_catchup = false
		if lead._scatter_t > 0.0:
			# dispersión: cada uno sale por su lado, en el rumbo general de huida
			target = position + (lead.heading + offset.normalized() * 0.9).normalized() * 34.0
		else:
			var slot := lead.position + offset.rotated(lead.heading.angle())
			if position.distance_to(lead.position) < 36.0 and world.creature_can_be(slot, species):
				target = slot
			else:
				# rezagado o con su lugar dentro de una roca: sigue el rastro del líder,
				# que siempre es agua por la que ya pasó, hasta volver a la formación
				_catchup = true
				target = lead.position
				var tr: Array = lead._trail
				var best := -1
				var bd := INF
				for i in tr.size():
					var dd: float = position.distance_squared_to(tr[i])
					if dd < bd:
						bd = dd
						best = i
				if best >= 0 and best < tr.size() - 1:
					target = tr[best + 1]


func scatter(away: Vector2) -> void:
	heading = away
	_scatter_t = 1.6
	_turn_t = 1.6


func _drift_current(delta: float) -> void:
	var cur: Vector2 = world.current_at(position)
	if cur != Vector2.ZERO:
		vel += cur * 30.0 * delta


## Luminosa: en zonas oscuras se acerca a la lámpara y brilla más; ilumina su entorno.
func _luminous(delta: float, dist: float, p: Vector2) -> void:
	var dark: bool = world.meta.get("dark", false)
	if dark and Game.lamp_on() and dist < 88.0:
		var side := Vector2(cos(_t * 0.5 + home.x), sin(_t * 0.5 + home.y)) * 26.0
		target = p + side
		_glow_boost = minf(1.0, _glow_boost + delta * 1.2)
	else:
		_wander(delta, 2.5 * 16.0)
	_drift_current(delta)


## Paciencia: sólo aparece si te quedas quieto un rato, a distancia, y —en zonas
## oscuras— con la lámpara apagada. Si te acercas demasiado o corres, se desvanece.
func _patient(delta: float, dist: float, p: Vector2) -> void:
	var need_idle := 4.0 if behavior == "still_only" else 2.5
	var dark: bool = world.meta.get("dark", false)
	var light_ok: bool = not (dark and Game.lamp_on()) if behavior == "patient" else true
	# acude a quien espera quieto en su zona, aunque en ese momento esté algo más lejos
	var near: bool = dist < 104.0 or _spawn_home.distance_to(p) < 200.0
	var want: bool = world.player.idle_time > need_idle and near and light_ok
	if behavior == "patient" and not light_ok:
		want = false
	if dist < 20.0 or world.player.running:
		want = false
	_vis = move_toward(_vis, 1.0 if want else 0.0, delta * (0.8 if want else 2.5))
	if want and _vis < 0.1:
		var spot: Vector2 = world.random_water_near(p, 44.0)
		if spot != Vector2.ZERO and spot.distance_to(p) > 26.0:
			position = spot
			target = spot
			home = spot
	_wander(delta, 1.0 * 16.0)


## Especies de evento: recorren el mapa en trayectos largos y lentos, sin huir.
func _event_cruise(delta: float) -> void:
	_retarget -= delta
	if _retarget <= 0.0 or position.distance_to(target) < 6.0:
		_retarget = randf_range(6.0, 10.0)
		for i in 10:
			var cand := home + Vector2(randf_range(-10, 10), randf_range(-7, 7)) * 16.0
			if world.creature_can_be(cand, species):
				target = cand
				break


## Reacción visible al ser fotografiada (o al pulso de sonar).
func react(kind := "") -> void:
	if kind == "":
		kind = def.get("react", "none")
	var p: Vector2 = world.player.position + Vector2(8, 8)
	var away := (position - p).normalized()
	match kind:
		"approach":
			target = p + away * 14.0
		"scatter":
			var lead: Creature = leader if leader and is_instance_valid(leader) else self
			lead.scatter(away)
			_hop = 1.0
		"flee", "ink":
			target = position + away * 56.0
			_startle_t = 2.0
			_hop = 1.0
			if kind == "ink":
				world.spawn_ink(center())
		"freeze":
			_freeze_t = 1.6
			_hop = 1.0
		"puff":
			_puff = 1.0
		"glow":
			_glow_boost = 1.0
		"hide":
			hidden_state = true
			_hide_t = 2.5
		"fade":
			_vis = 0.7


func _wander(delta: float, radius: float) -> void:
	_retarget -= delta
	if _retarget <= 0.0 or position.distance_to(target) < 3.0:
		_retarget = randf_range(2.0, 5.0)
		for i in 6:
			var cand := home + Vector2(randf_range(-radius, radius), randf_range(-radius, radius))
			if world.creature_can_be(cand, species):
				target = cand
				break


## Territorial/emboscada: primero avisa (se infla y parpadea), luego embiste y
## vuelve a su sitio. Mientras regresa no ataca: es el momento de pasar.
func _aggressive(delta: float, dist: float, to_p: Vector2, p: Vector2) -> void:
	var trigger := 3.0 * 16.0 if behavior == "territorial" else 1.6 * 16.0
	if _returning:
		target = home
		if position.distance_to(home) < 6.0:
			_returning = false
		return
	if _warn_t > 0.0:
		_warn_t -= delta
		target = position
		_puff = 1.0
		if dist > trigger * 1.4:
			_warn_t = 0.0
		elif _warn_t <= 0.0:
			_charging = true
		return
	if _charging:
		target = p
		if dist < 11.0:
			world.hurt_player(8.0, position, "%s defiende su territorio." % def.get("name", ""))
			_charging = false
			_returning = true
			_cooldown = 3.0
		elif position.distance_to(home) > 6.0 * 16.0:
			_charging = false
			_returning = true
			_cooldown = 2.0
	elif _cooldown <= 0.0 and dist < trigger and not world.player_safe():
		_warn_t = 0.8 if behavior == "territorial" else 0.35
		Audio.sfx("emote", 0.7, -10.0)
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
	var spd := speed * (1.8 if _charging else 1.0) * (1.5 if _catchup else 1.0)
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
			_returning = true
			_cooldown = 1.5
	if absf(vel.x) > 2.0:
		_face = 1.0 if vel.x > 0.0 else -1.0


func _animate(delta: float) -> void:
	# reposo: tras un rato quieta aletea despacio y flota más lento
	if vel.length() < 1.5:
		_still_t += delta
	else:
		_still_t = 0.0
	var resting := _still_t > 1.5 and behavior not in ["static", "burrow"]
	var fps := 3.0 + clampf(vel.length() / 6.0, 0.0, 6.0)
	if behavior in ["static", "burrow"]:
		fps = 2.0
	elif resting:
		fps = 1.5
	_anim += delta * fps
	var f := int(_anim) % 4
	var sh: Dictionary = def["sheet"]
	sprite.region_rect = Rect2(int(sh["x"]) + f * _w, int(sh["y"]), _w, _h)
	# flotación suave (más lenta en reposo) y respingo al asustarse
	var bob := 0.0
	if behavior not in ["static", "crawl", "burrow"]:
		bob = round(sin(_t * (1.2 if resting else 2.0) + home.x) * 1.0)
	_hop = maxf(0.0, _hop - delta * 5.0)
	sprite.position.y = -_h / 2.0 + 4 + bob - round(sin(_hop * PI) * 3.0)
	# al subir, la sombra se achica un poco
	shadow.scale.x = _shadow_w * (1.0 + bob * 0.08)
	shadow.visible = not (hidden_state and behavior == "burrow")
	# giro: el cuerpo se pone de canto y sale hacia el otro lado (en pasos de 1/4 para no borronear)
	_face_vis = move_toward(_face_vis, _face, delta * 9.0)
	var turn := maxf(0.25, roundf(absf(_face_vis) * 4.0) / 4.0)
	sprite.flip_h = _face_vis > 0.0
	var sc := 1.0 + _puff * 0.25
	sprite.scale = Vector2(sc * turn, sc)
	var a := _vis
	if hidden_state:
		a = 0.0 if behavior == "burrow" else 0.35
	modulate.a = move_toward(modulate.a, a, delta * (2.5 if modulate.a < a else 4.0))
	if halo:
		halo.position = sprite.position
		var pulse := 0.5 + 0.5 * sin(_t * 2.4 + home.y)
		halo.modulate.a = (0.16 + pulse * 0.12 + _glow_boost * 0.3) * modulate.a
	if flash > 0.0:
		flash = maxf(0.0, flash - delta * 3.0)
		sprite.material.set_shader_parameter("amount", flash)
	elif _charging or _warn_t > 0.0:
		sprite.material.set_shader_parameter("amount", 0.35 if int(_t * 12.0) % 2 == 0 else 0.0)
	else:
		sprite.material.set_shader_parameter("amount", 0.0)


func light() -> Dictionary:
	if not def.get("glow", false) or modulate.a < 0.3:
		return {}
	var c: Color = Color(def["colors"][1])
	var r := 26.0 if _w <= 16 else 40.0
	if world.meta.get("dark", false):
		r *= 1.5   # en la oscuridad su luz alumbra el entorno
	r *= 1.0 + _glow_boost * 0.8
	return {"pos": center(), "r": r, "color": c, "flicker": 0.2 + _glow_boost * 0.3}
