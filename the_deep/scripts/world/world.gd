class_name World
extends Node2D
## Mundo de juego: mapas, colisiones, interacción, supervivencia, luces, cámara y transiciones.

const T := 16
const O2_BASE_DRAIN := 100.0 / 150.0  # un tanque básico dura 150 s en el arrecife
const SCAN_RANGE := 46.0

signal map_loaded(id: String)

var map_id := ""
var map: Dictionary = {}
var meta: Dictionary = {}
var rows: PackedStringArray
var mw := 0
var mh := 0

var map_root: Node2D
var entities: Node2D
var fx_root: Node2D
var camera: Camera2D
var canvas_mod: CanvasModulate
var caustics: ColorRect
var dark_rect: ColorRect
var snow: CPUParticles2D
var zone_fx: ZoneFx
var fish_shadows: FishShadows
var player: Player
var follower: NPC = null
var npcs: Dictionary = {}
var props: Array = []
var creatures: Array = []
var static_lights: Array = []
var occupancy: Dictionary = {}
var _layers: Dictionary = {}

var hud
var ui: CanvasLayer
var dialogue
var director
var touch
var fade_rect: ColorRect
var flash_rect: ColorRect

var menu_open := false
var transitioning := false
var scanning := false
var _sonar_cd := 0.0
var _sonar_light := 0.0
var _o2_warn := 0
## Respiraderos del mapa (casillas '0'), para guiar al jugador cuando le falta aire.
var vents: Array[Vector2i] = []
var _heart_t := 0.0
var _hp_warned := false
var _vent_snd := 0.0
var _seen_t := 0.0
var _shake := 0.0
var _hurt_cd := 0.0
var _dead := false
var _poi_t := 0.0
var _skip_current := false
var pending_enter := false
var _autosave_due := false
## Diálogo pedido desde un menú (p. ej. usar la radiobaliza); se reproduce al cerrarlo.
var queued_dialogue := ""
# combate contra máquinas
var sentinels: Array = []
var _boss_def: Dictionary = {}
var _boss_starting := false
var _harpoon: Node2D = null
var _boss_cam := Vector2.ZERO
var _parted := {}   # casillas de pradera abiertas por el jugador → tile de frente original
var debug_cam = null
var _f_trail: Array = []
var _f_ptile := Vector2i.ZERO
var _f_wait := 0.0
var _f_idle := 0.0
var _f_look := 0.0
var _harpoon_cd := 0.0


func _ready() -> void:
	Game.quest_completed.connect(func(_id): _autosave_due = true)
	Game.inventory_changed.connect(_check_gear_unlocks)
	map_root = Node2D.new()
	map_root.name = "Map"
	add_child(map_root)
	entities = Node2D.new()
	entities.name = "Entities"
	entities.y_sort_enabled = true
	add_child(entities)
	fx_root = Node2D.new()
	fx_root.name = "FX"
	fx_root.z_index = 6
	add_child(fx_root)
	camera = Camera2D.new()
	camera.anchor_mode = Camera2D.ANCHOR_MODE_FIXED_TOP_LEFT
	add_child(camera)
	camera.make_current()
	canvas_mod = CanvasModulate.new()
	add_child(canvas_mod)
	# capa de oscuridad
	var dl := CanvasLayer.new()
	dl.layer = 1
	add_child(dl)
	dark_rect = ColorRect.new()
	dark_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	dark_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	var dm := ShaderMaterial.new()
	dm.shader = preload("res://shaders/darkness.gdshader")
	dark_rect.material = dm
	dl.add_child(dark_rect)
	# nieve marina
	snow = CPUParticles2D.new()
	snow.texture = preload("res://assets/fx/snow.png")
	snow.amount = 40
	snow.lifetime = 9.0
	snow.preprocess = 9.0
	snow.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
	snow.emission_rect_extents = Vector2(220, 10)
	snow.direction = Vector2(0.2, 1)
	snow.spread = 20.0
	snow.gravity = Vector2.ZERO
	snow.initial_velocity_min = 3.0
	snow.initial_velocity_max = 8.0
	snow.z_index = 4
	add_child(snow)
	zone_fx = ZoneFx.new()
	add_child(zone_fx)
	fish_shadows = FishShadows.new()
	add_child(fish_shadows)
	# jugador
	player = Player.new()
	player.name = "Player"
	player.world = self
	entities.add_child(player)
	# interfaz
	hud = preload("res://scripts/ui/hud.gd").new()
	add_child(hud)
	ui = CanvasLayer.new()
	ui.layer = 10
	add_child(ui)
	dialogue = DialogueBox.new()
	ui.add_child(dialogue)
	director = preload("res://scripts/world/director.gd").new()
	director.world = self
	add_child(director)
	touch = preload("res://scripts/ui/touch_controls.gd").new()
	add_child(touch)
	var fl := CanvasLayer.new()
	fl.layer = 30
	add_child(fl)
	fade_rect = ColorRect.new()
	fade_rect.color = Color(0.02, 0.04, 0.08, 1.0)
	fade_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	fade_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fl.add_child(fade_rect)
	flash_rect = ColorRect.new()
	flash_rect.color = Color(1, 1, 1, 0)
	flash_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	flash_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fl.add_child(flash_rect)
	Game.species_registered.connect(_on_species_registered)


## Comienza a jugar desde el estado actual de Game (nueva partida o partida cargada).
func start(new_game: bool) -> void:
	Game.playing = true
	var st: Dictionary = Game.state
	load_map(st["map"], Vector2i(int(st["x"]), int(st["y"])), st["dir"])
	await fade_in(0.6)
	if new_game:
		await director.play_dialogue("pro_llegada")
	else:
		hud.show_location(meta.get("name", ""))
		await _check_on_enter()
		check_watch()


# ------------------------------------------------------------------ carga de mapas
func load_map(id: String, at: Vector2i, dir: String) -> void:
	map_id = id
	map = Data.get_map(id)
	meta = map["meta"]
	_event_t = []
	rows = Data.rows_for(id)
	mw = map["w"]
	mh = map["h"]
	vents.clear()
	for y in rows.size():
		var x := rows[y].find("0")
		while x >= 0:
			vents.append(Vector2i(x, y))
			x = rows[y].find("0", x + 1)
	for c in map_root.get_children():
		c.queue_free()
	for c in entities.get_children():
		if c != player:
			c.queue_free()
	for c in fx_root.get_children():
		c.queue_free()
	npcs.clear()
	props.clear()
	creatures.clear()
	occupancy.clear()
	sentinels.clear()
	_boss_def = {}
	_harpoon = null
	if hud:
		hud.hide_boss()
	follower = null
	var bmap: Dictionary = map.duplicate()
	bmap["rows"] = rows
	var built := MapBuilder.build(bmap, Game.state["opened"], id)
	_layers = built["layers"]
	for k in ["floor", "patch", "detail", "shadow", "wall", "walldeco", "front"]:
		map_root.add_child(_layers[k])
	_parted.clear()
	static_lights = built["lights"]
	# cáusticas
	if meta.get("caustics", false):
		caustics = ColorRect.new()
		caustics.size = Vector2(mw * T, mh * T)
		caustics.z_index = -7
		caustics.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var cm := ShaderMaterial.new()
		cm.shader = preload("res://shaders/caustics.gdshader")
		cm.set_shader_parameter("size", caustics.size)
		cm.set_shader_parameter("strength", float(meta.get("caustics_strength", 0.16)))
		caustics.material = cm
		map_root.add_child(caustics)
	# rayos de luz desde la superficie (zonas poco profundas)
	if float(meta.get("rays", 0.0)) > 0.0:
		var rays := ColorRect.new()
		rays.name = "Rays"
		rays.size = Vector2(mw * T, mh * T)
		rays.z_index = 4
		rays.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var rm := ShaderMaterial.new()
		rm.shader = preload("res://shaders/rays.gdshader")
		rm.set_shader_parameter("size", rays.size)
		rm.set_shader_parameter("strength", float(meta["rays"]))
		rays.material = rm
		map_root.add_child(rays)
	var tint: Array = meta.get("ending_tint", {}).get(Game.state.get("ending", ""), meta.get("tint", [1, 1, 1]))
	canvas_mod.color = Color(tint[0], tint[1], tint[2])
	snow.emitting = meta.get("snow", false)
	snow.visible = snow.emitting
	zone_fx.setup(str(meta.get("tileset", "")), meta.get("underwater", false))
	fish_shadows.visible = meta.get("caustics", false) and meta.get("underwater", false)
	for f in fish_shadows.get_children():
		f.queue_free()
	fish_shadows._group.clear()
	_spawn_markers()
	_spawn_creatures()
	player.set_swim(meta.get("underwater", false))
	player.place(at, dir)
	occupancy[at] = player
	if Game.state.get("follower", "") != "":
		_spawn_follower(Game.state["follower"], at, dir)
	Game.state["map"] = id
	if not id in Game.state["visited_maps"]:
		Game.state["visited_maps"].append(id)
	Game.state["stats"]["deepest"] = maxi(int(Game.state["stats"]["deepest"]), int(meta.get("depth", 0)))
	Audio.play_music(_music_for_map())
	_update_camera(true)
	_mark_explored()
	hud.on_map_loaded(meta)
	touch.refresh()
	map_loaded.emit(id)


func _music_for_map() -> String:
	for opt in meta.get("music_if", []):
		if Game.eval_cond(str(opt.get("if", ""))):
			return str(opt.get("m", ""))
	return str(meta.get("music", ""))


func _spawn_markers() -> void:
	var markers: Dictionary = meta.get("markers", {})
	for y in mh:
		for x in mw:
			var ch := rows[y][x]
			if not markers.has(ch):
				continue
			var d: Dictionary = markers[ch]
			var t := Vector2i(x, y)
			var kind: String = d.get("kind", "prop")
			if kind == "npc":
				if not Game.eval_cond(str(d.get("cond", ""))):
					continue
				if Game.state.get("follower", "") == d.get("char", ""):
					continue
				if npcs.has(d.get("char", "")):
					continue
				var n := NPC.new()
				n.world = self
				entities.add_child(n)
				n.setup(d.get("id", ch), d)
				n.set_swim(meta.get("underwater", false))
				n.place(t, d.get("face", "down"))
				n.home = t
				npcs[n.char_id] = n
				occupancy[t] = n
			elif kind == "warp" or kind == "spawn":
				continue
			else:
				var p := Prop.new()
				entities.add_child(p)
				p.setup(self, d, t, map_id)
				props.append(p)
	_rebuild_prop_occupancy()


func _rebuild_prop_occupancy() -> void:
	for k in occupancy.keys():
		if occupancy[k] is Prop:
			occupancy.erase(k)
	for p in props:
		if p.solid:
			for c in p.footprint():
				occupancy[c] = p


func _spawn_creatures() -> void:
	for s in meta.get("spawns", []):
		var sp: String = s.get("s", "")
		if not Data.creatures.has(sp):
			push_warning("Especie desconocida en %s: %s" % [map_id, sp])
			continue
		var cdef: Dictionary = Data.creatures[sp]
		if not Game.eval_cond(str(s.get("if", cdef.get("cond", "")))):
			continue
		if randf() > float(s.get("chance", 1.0)):
			continue
		var n := int(s.get("n", 1))
		var area: Array = s.get("area", [1, 1, mw - 2, mh - 2])
		var leader: Creature = null
		for i in n:
			var pos := Vector2.ZERO
			if leader and cdef.get("behavior", "") == "school":
				pos = leader.position + Vector2(randf_range(-14, 14), randf_range(-10, 10))
				if not creature_can_be(pos, sp):
					pos = leader.position
			else:
				for k in 40:
					var tx := randi_range(int(area[0]), int(area[0]) + int(area[2]) - 1)
					var ty := randi_range(int(area[1]), int(area[1]) + int(area[3]) - 1)
					var cand := Vector2(tx * T + 8, ty * T + 8)
					if creature_can_be(cand, sp) and cand.distance_to(player.position) > 48.0:
						pos = cand
						break
			if pos == Vector2.ZERO:
				continue
			var c := Creature.new()
			entities.add_child(c)
			c.setup(self, sp, pos)
			if s.get("visitor", false):
				c.set_meta("visitor", true)
			if cdef.get("behavior", "") == "school":
				if leader == null:
					leader = c
				else:
					c.leader = leader
					c.offset = Vector2(randf_range(-16, 16), randf_range(-12, 12))
			creatures.append(c)


func _spawn_follower(cid: String, at: Vector2i, dir: String) -> void:
	var n := NPC.new()
	n.world = self
	entities.add_child(n)
	n.setup(cid, {"char": cid, "talk": [{"d": "follow_" + cid}]})
	n.follower = true
	n.solid = false
	n.set_swim(meta.get("underwater", false))
	var back: Vector2i = at - Game.DIRS[dir]
	if not tile_walkable(back):
		back = at
	n.place(back, dir)
	follower = n
	npcs[n.char_id] = n
	_f_trail.clear()
	_f_ptile = player.tile
	_f_idle = 0.0
	_f_look = 0.0


## Quien te acompaña sigue tu rastro casilla por casilla, con una casilla libre entre los dos:
## reacciona un instante después que tú, nada un poco más lento y acelera si se queda atrás.
## Quieto, se detiene, mira alrededor y vuelve a mirarte.
func _update_follower(delta: float) -> void:
	if follower == null or not is_instance_valid(follower):
		return
	if player.tile != _f_ptile:
		var dd := player.tile - _f_ptile
		if absi(dd.x) + absi(dd.y) == 1:
			_f_trail.append(_f_ptile)
		else:
			_f_trail.clear()
		_f_ptile = player.tile
	if director.busy or follower.moving:
		return
	var dist := absi(follower.tile.x - player.tile.x) + absi(follower.tile.y - player.tile.y)
	if _f_trail.is_empty() and dist > 6:
		# se separaron (salto, escena): vuelve a ponerse detrás
		var back: Vector2i = player.tile - Game.DIRS[player.facing]
		follower.place(back if tile_walkable(back) else player.tile, player.facing)
		return
	while not _f_trail.is_empty() and _f_trail[0] == follower.tile:
		_f_trail.pop_front()
	if _f_trail.size() >= 2:
		_f_wait -= delta
		if _f_wait > 0.0:
			return
		var nxt: Vector2i = _f_trail.pop_front()
		var d := nxt - follower.tile
		if absi(d.x) + absi(d.y) != 1:
			follower.place(nxt, follower.facing)
			return
		var dir := "right" if d.x > 0 else ("left" if d.x < 0 else ("down" if d.y > 0 else "up"))
		var base: float = player.RUN_TIME if player.running else (player.SWIM_TIME if player.swim else player.WALK_TIME)
		var dur := base * (1.15 if _f_trail.size() <= 3 else 0.8)
		follower.step(dir, dur, false)
		_f_idle = 0.0
		return
	# esperando: reacción para el próximo arranque y, al rato, mirar alrededor
	_f_wait = randf_range(0.1, 0.3)
	_f_idle += delta
	if _f_idle > 0.7 and _f_look <= 0.0:
		follower.face_toward(player.tile)
		_f_look = randf_range(2.5, 5.0)
	elif _f_idle > 3.0:
		_f_look -= delta
		if _f_look <= 0.0:
			follower.face(["up", "down", "left", "right"][randi() % 4])
			_f_look = randf_range(1.2, 2.5)
			get_tree().create_timer(1.0).timeout.connect(func():
				if is_instance_valid(follower) and not follower.moving:
					follower.face_toward(player.tile))


func set_follower(cid: String) -> void:
	Game.state["follower"] = cid
	if follower:
		npcs.erase(follower.npc_id)
		follower.queue_free()
		follower = null
	if cid != "":
		# si ya hay un NPC con ese personaje en el mapa, lo reemplaza
		var back_tile: Vector2i = player.tile - Game.DIRS[player.facing]
		if npcs.has(cid):
			var old: NPC = npcs[cid]
			occupancy.erase(old.tile)
			back_tile = old.tile
			old.queue_free()
			npcs.erase(cid)
		_spawn_follower(cid, player.tile, player.facing)
		if tile_walkable(back_tile):
			follower.place(back_tile, player.facing)


func refresh_props() -> void:
	for p in props:
		p.refresh()
	for id in npcs.keys():
		var n: NPC = npcs[id]
		if n.follower or not is_instance_valid(n):
			continue
		var visible_now := Game.eval_cond(str(n.def.get("cond", "")))
		if not visible_now:
			occupancy.erase(n.tile)
			n.queue_free()
			npcs.erase(id)
	_rebuild_prop_occupancy()
	touch.refresh()


## Reaparece NPCs cuyo estado cambió (p. ej. tras una escena) recargando los marcadores sin mover al jugador.
func respawn_npcs() -> void:
	var markers: Dictionary = meta.get("markers", {})
	for y in mh:
		for x in mw:
			var ch := rows[y][x]
			if not markers.has(ch):
				continue
			var d: Dictionary = markers[ch]
			if d.get("kind", "") != "npc":
				continue
			var nid: String = d.get("id", ch)
			var cid: String = d.get("char", nid)
			if npcs.has(cid) or not Game.eval_cond(str(d.get("cond", ""))):
				continue
			if Game.state.get("follower", "") == cid:
				continue
			var t := Vector2i(x, y)
			if occupancy.has(t):
				continue
			var n := NPC.new()
			n.world = self
			entities.add_child(n)
			n.setup(nid, d)
			n.set_swim(meta.get("underwater", false))
			n.place(t, d.get("face", "down"))
			n.home = t
			npcs[cid] = n
			occupancy[t] = n


# ------------------------------------------------------------------ casillas y colisión
func char_at(t: Vector2i) -> String:
	if t.x < 0 or t.y < 0 or t.x >= mw or t.y >= mh:
		return "#"
	var ch := rows[t.y][t.x]
	var markers: Dictionary = meta.get("markers", {})
	if markers.has(ch):
		return str(markers[ch].get("floor", "."))
	return ch


func marker_at(t: Vector2i) -> Dictionary:
	if t.x < 0 or t.y < 0 or t.x >= mw or t.y >= mh:
		return {}
	return meta.get("markers", {}).get(rows[t.y][t.x], {})


func _key(t: Vector2i) -> String:
	return "%s:%d:%d" % [map_id, t.x, t.y]


func tile_walkable(t: Vector2i) -> bool:
	var ch := char_at(t)
	if ch in ["#", "%", "~", "X", "+"]:
		return false
	if ch >= "1" and ch <= "8":
		return false
	if ch in ["&", "@", "="]:
		return Game.state["opened"].has(_key(t))
	return true


func is_passable(t: Vector2i, actor = null) -> bool:
	if not tile_walkable(t):
		return false
	var o = occupancy.get(t)
	if o != null and o != actor and is_instance_valid(o):
		if o is NPC and o.follower:
			return true
		if o is Prop and not o.solid:
			return true
		return false
	return true


func reserve(actor, from: Vector2i, to: Vector2i) -> void:
	if actor is NPC and actor.follower:
		return
	if occupancy.get(from) == actor:
		occupancy.erase(from)
	occupancy[to] = actor


func release(_actor) -> void:
	pass


func current_dir(t: Vector2i) -> String:
	match char_at(t):
		">":
			return "right"
		"<":
			return "left"
		"^":
			return "up"
		"v":
			return "down"
	return ""


func current_at(pos: Vector2) -> Vector2:
	var d := current_dir(Vector2i(int(pos.x) / T, int(pos.y) / T))
	return Vector2(Game.DIRS[d]) if d != "" else Vector2.ZERO


func creature_can_be(pos: Vector2, sp: String) -> bool:
	if pos.x < 4 or pos.y < 4 or pos.x > mw * T - 4 or pos.y > mh * T - 4:
		return false
	var t := Vector2i(int(pos.x) / T, int(pos.y) / T)
	if not tile_walkable(t):
		return false
	var ch := char_at(t)
	if ch == "0":
		return true
	var arch: String = Data.creatures[sp].get("arch", "")
	if arch in ["crab", "starfish", "nudibranch", "cucumber", "isopod", "snail", "urchin", "hermit", "gardeneel"]:
		return ch != "\"" or arch == "hermit"
	return true


func random_water_near(p: Vector2, r: float) -> Vector2:
	for i in 12:
		var c := p + Vector2(randf_range(-r, r), randf_range(-r, r))
		if c.distance_to(p) > 20.0 and tile_walkable(Vector2i(int(c.x) / T, int(c.y) / T)):
			return c
	return Vector2.ZERO


func nearest_meadow(pos: Vector2, radius: int) -> Vector2:
	var t0 := Vector2i(int(pos.x) / T, int(pos.y) / T)
	var best := Vector2.ZERO
	var bd := 9999.0
	for dy in range(-radius, radius + 1):
		for dx in range(-radius, radius + 1):
			var t := t0 + Vector2i(dx, dy)
			if char_at(t) == "\"":
				var d := Vector2(dx, dy).length()
				if d < bd:
					bd = d
					best = Vector2(t * T) + Vector2(8, 10)
	return best


# ------------------------------------------------------------------ estado de juego
func input_blocked() -> bool:
	return menu_open or transitioning or scanning or director.busy or _dead or Controls.locked > 0


func paused_world() -> bool:
	return menu_open or transitioning or (director.busy and director.blocking)


func can_run() -> bool:
	return not meta.get("underwater", false) or float(Game.state["energy"]) > 0.0


func player_safe() -> bool:
	return not meta.get("underwater", false) or director.busy


func on_player_moved(_forced: bool) -> void:
	Game.state["stats"]["steps"] = int(Game.state["stats"]["steps"]) + 1
	if player.swim:
		Audio.sfx("swim", randf_range(0.9, 1.1), -14.0)
	else:
		if Game.state["stats"]["steps"] % 2 == 0:
			Audio.sfx("step", randf_range(0.95, 1.05), -12.0)


func on_player_arrived(t: Vector2i) -> void:
	occupancy[t] = player
	Game.state["x"] = t.x
	Game.state["y"] = t.y
	Game.state["dir"] = player.facing
	_mark_explored()
	if director.busy:
		return
	check_watch()
	var ch := char_at(t)
	_part_meadow(t)
	if ch == "\"":
		Audio.sfx("rustle", randf_range(0.9, 1.15), -8.0)
		_spawn_leaf_fx(t)
	# corrientes (no empujan justo después de un retroceso por un paso bloqueado)
	var cd := current_dir(t)
	if _skip_current:
		_skip_current = false
		cd = ""
	if cd != "" and not Game.has_anchor_boots():
		var nxt: Vector2i = t + Game.DIRS[cd]
		if is_passable(nxt, player):
			player.forced_dir = cd
			player.facing = cd
			warn_cause("La corriente te arrastra. Con botas de anclaje podrías avanzar contra ella.", 30.0)
	_check_boss_start(t)
	# marcadores al pisar
	var m := marker_at(t)
	if m.get("kind", "") == "warp":
		_try_warp(m, t)
		return
	for p in props:
		if p.kind == "trigger" and p.tile == t and p.visible:
			var once: String = p.def.get("once", "")
			if once != "" and Game.flag(once):
				continue
			if once != "":
				Game.set_flag(once)
			var did: String = p.dialogue_id()
			if did != "":
				director.play_dialogue(did)
			return
		if p.kind == "item" and p.tile == t and p.visible and p.def.get("auto", false):
			_pickup(p)


## La pradera se abre donde está el jugador y se vuelve a cerrar detrás de él.
func _part_meadow(t: Vector2i) -> void:
	var front: TileMapLayer = _layers.get("front")
	if front == null:
		return
	for c in _parted.keys():
		if c != t:
			var orig: Vector2i = _parted[c]
			_parted.erase(c)
			get_tree().create_timer(0.35).timeout.connect(func():
				if is_instance_valid(front) and not _parted.has(c):
					front.set_cell(c, 0, orig))
	if char_at(t) != "\"" or _parted.has(t):
		return
	var cur := front.get_cell_atlas_coords(t)
	if cur.y < 0 or front.tile_set.get_source(0).texture.get_height() < 46 * T:
		return
	_parted[t] = cur
	var sparse := MapBuilder.meadow_variant(rows, t.x, t.y) == "s"
	front.set_cell(t, 0, Vector2i(1 if sparse else 0, 45))


func _try_warp(m: Dictionary, at: Vector2i) -> void:
	for opt in m.get("d_if", []):
		if Game.eval_cond(str(opt.get("if", ""))):
			await director.play_dialogue(str(opt.get("d", "")))
			if Game.state["map"] == map_id and player.tile == at:
				_step_back()
			return
	if not Game.eval_cond(str(m.get("req", ""))):
		var fail: String = m.get("fail", "sys_bloqueado")
		await director.play_dialogue(fail)
		_step_back()
		return
	var to: String = m.get("to", "")
	var dest: Dictionary = Data.get_map(to)["meta"]
	# requisitos de equipo para el destino
	var need := ""
	if int(dest.get("pressure", 0)) > Game.pressure_level():
		need = "presion"
	elif dest.get("dark", false) and not Game.has_item("lampara"):
		need = "oscuro"
	elif dest.get("temp", "normal") != "normal" and Game.thermal_level() < 1:
		need = "temperatura"
	if need != "":
		_explain_requirement(need, dest)
		Game.state["vars"]["_gear_blocked_" + to] = 1
		await director.play_dialogue({"presion": "sys_presion", "oscuro": "sys_oscuro", "temperatura": "sys_temperatura"}[need])
		_step_back()
		return
	var tx: int = int(m["tx"]) if m.has("tx") else at.x + int(m.get("dx", 0))
	var ty: int = int(m["ty"]) if m.has("ty") else at.y + int(m.get("dy", 0))
	await warp(to, Vector2i(tx, ty), m.get("dir", player.facing), m.get("style", "fade"))


## Rellena las variables que usan los avisos sys_presion/oscuro/temperatura: qué pieza
## falta, cuánto aguanta la actual y cómo conseguirla (receta conocida o no).
## Avisa cuando el equipo nuevo permite entrar a una zona en la que el jugador ya chocó.
func _check_gear_unlocks() -> void:
	for k in Game.state["vars"].keys():
		if not str(k).begins_with("_gear_blocked_"):
			continue
		var to := str(k).substr(14)
		if gear_ok(Data.get_map(to)["meta"]):
			Game.state["vars"].erase(k)
			Audio.sfx("discover_small")
			hud.toast("Con tu nuevo equipo ya puedes entrar a %s." % Data.get_map(to)["meta"].get("name", to))


static func gear_ok(dest: Dictionary) -> bool:
	if int(dest.get("pressure", 0)) > Game.pressure_level():
		return false
	if dest.get("dark", false) and not Game.has_item("lampara"):
		return false
	return dest.get("temp", "normal") == "normal" or Game.thermal_level() >= 1


func _explain_requirement(kind: String, dest: Dictionary) -> void:
	var item: String = {"oscuro": "lampara", "temperatura": "modulo_termico"}.get(kind, "")
	var place: String = dest.get("short", dest.get("name", "esa zona"))
	if kind == "presion":
		var lvl := int(dest.get("pressure", 0))
		for id in Data.items.keys():
			var d: Dictionary = Data.items[id]
			if d.get("slot", "") == "suit" and int(d.get("stats", {}).get("pressure", 0)) >= lvl:
				if item == "" or int(d["stats"]["pressure"]) < int(Data.items[item]["stats"]["pressure"]):
					item = id
		Game.state["vars"]["_req_n"] = lvl
		Game.state["vars"]["_req_h"] = Game.pressure_level()
	Game.state["vars"]["_req"] = Data.item_name(item)
	Game.state["vars"]["_req_lugar"] = place
	var how := ""
	if Game.count(item) > 0:
		how = "¡Ya lo tienes en la mochila! Equípalo desde el menú."
	elif item in Game.state["recipes"]:
		how = "Ya conoces la receta: fabrícalo en un banco de trabajo." if not Game.can_craft(item) else "Tienes los materiales: ve a un banco de trabajo y fabrícalo."
	else:
		how = "Todavía no sabes fabricarlo; sigue la historia o pregunta en Pelagia."
	Game.state["vars"]["_req_como"] = how


func _step_back() -> void:
	var back: String = {"up": "down", "down": "up", "left": "right", "right": "left"}[player.facing]
	player.forced_dir = ""
	# Si el paso atrás cae sobre una corriente, esa corriente te devolvería a la salida cerrada
	# una y otra vez (el jugador quedaba atrapado). Se sale hasta el agua quieta más cercana.
	# Si una criatura se cruza a mitad de camino, el paso falla: se recalcula desde donde quedó
	# (antes se cortaba y el jugador podía quedar otra vez sobre la corriente).
	for attempt in 4:
		var path := _calm_path(player.tile, back)
		if path.is_empty():
			if attempt == 0:
				path = [back]
			else:
				break
		var blocked := false
		for d in path:
			_skip_current = true
			if not player.step(d, 0.2):
				blocked = true
				break
			await player.step_finished
		if not blocked or current_dir(player.tile) == "":
			break
		await get_tree().create_timer(0.15).timeout
	_skip_current = false
	player.forced_dir = ""
	player.face(back)


## Camino corto (direcciones) hasta una casilla sin corriente ni salida, empezando hacia 'first'.
func _calm_path(from: Vector2i, first: String) -> Array:
	var order: Array = [first]
	for d in ["up", "down", "left", "right"]:
		if d != first:
			order.append(d)
	var prev := {from: null}
	var q: Array = [from]
	while not q.is_empty():
		var t: Vector2i = q.pop_front()
		if t != from and current_dir(t) == "" and marker_at(t).get("kind", "") != "warp":
			var out: Array = []
			while prev[t] != null:
				out.push_front(prev[t][1])
				t = prev[t][0]
			return out
		if absi(t.x - from.x) + absi(t.y - from.y) >= 8:
			continue
		for d in order:
			var n: Vector2i = t + Game.DIRS[d]
			if prev.has(n) or not is_passable(n, player) or marker_at(n).get("kind", "") == "warp":
				continue
			prev[n] = [t, d]
			q.append(n)
	return []


func warp(to: String, t: Vector2i, dir: String, style := "fade") -> void:
	transitioning = true
	Controls.locked += 1
	match style:
		"door":
			Audio.sfx("door")
		"cave":
			Audio.sfx("cave")
		_:
			Audio.sfx("transition", 1.0, -6.0)
	var prev_name: String = meta.get("name", "")
	# el fundido toma el color de las aguas de destino (las puertas siguen siendo a negro)
	var rc: String = Data.world.get("regions", {}).get(to, {}).get("color", "")
	if style == "door" or rc == "":
		fade_rect.color = Color(0.02, 0.04, 0.08, fade_rect.color.a)
	else:
		var dc := Color(rc).darkened(0.82)
		fade_rect.color = Color(dc.r, dc.g, dc.b, fade_rect.color.a)
	await fade_out(0.28 if style != "cave" else 0.45)
	load_map(to, t, dir)
	await get_tree().process_frame
	await fade_in(0.28)
	Controls.locked -= 1
	transitioning = false
	if meta.get("name", "") != prev_name:
		hud.show_location(meta.get("name", ""))
	if not director.busy:
		await _check_on_enter()
		check_watch()
		try_autosave()
	else:
		pending_enter = true


## Tras una escena que cambió de mapa: escenas de llegada pendientes y vigilancias.
func after_scene() -> void:
	if pending_enter and not director.busy and not transitioning:
		pending_enter = false
		await _check_on_enter()
	check_watch()
	if _autosave_due:
		try_autosave(true)


## Autoguardado sólo en momentos seguros: sin escena, sin transición, con vida y
## oxígeno suficientes. Si no es seguro ahora, queda pendiente para la próxima ocasión.
func try_autosave(force := false) -> bool:
	if director.busy or transitioning or _dead or Controls.locked > 0 or not sentinels.is_empty() or _boss_starting:
		if force:
			_autosave_due = true
		return false
	if float(Game.state["health"]) < 35.0:
		return false
	if meta.get("underwater", false) and float(Game.state["o2"]) < Game.o2_max() * 0.4:
		return false
	if not tile_walkable(player.tile):
		return false
	Game.state["x"] = player.tile.x
	Game.state["y"] = player.tile.y
	Game.state["dir"] = player.facing
	if SaveSystem.autosave(force):
		_autosave_due = false
		hud.show_saved()
		return true
	return false


func _exit_tree() -> void:
	Audio.set_danger(0)
	Audio.duck(false)


func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_WM_CLOSE_REQUEST:
		if is_inside_tree() and player != null:
			try_autosave(true)


## Escenas que se disparan cuando se cumple una condición (tras diálogos, registros o pasos).
func check_watch() -> void:
	if director.busy or transitioning or _dead:
		return
	var lists: Array = [meta.get("watch", []), Data.world.get("watch", [])]
	for lst in lists:
		for ev in lst:
			var once: String = ev.get("once", "")
			if once != "" and Game.flag(once):
				continue
			if Game.eval_cond(str(ev.get("if", ""))):
				if once != "":
					Game.set_flag(once)
				await director.play_dialogue(ev.get("d", ""))
				return


func _check_on_enter() -> void:
	for ev in meta.get("on_enter", []):
		var once: String = ev.get("once", "")
		if once != "" and Game.flag(once):
			continue
		if Game.eval_cond(str(ev.get("if", ""))):
			if once != "":
				Game.set_flag(once)
			await director.play_dialogue(ev.get("d", ""))
			return


# ------------------------------------------------------------------ interacción
func front_tile() -> Vector2i:
	return player.tile + Game.DIRS[player.facing]


func entity_at(t: Vector2i):
	var o = occupancy.get(t)
	if o != null and is_instance_valid(o) and o != player:
		return o
	for p in props:
		if p.visible and t in p.footprint() and p.kind not in ["trigger"]:
			return p
	for id in npcs.keys():
		if npcs[id].tile == t:
			return npcs[id]
	return null


func player_interact() -> void:
	if input_blocked():
		return
	var ft := front_tile()
	var e = entity_at(ft)
	if e != null or char_at(ft) in ["&", "="]:
		player.gesture()
	if e is NPC:
		await _talk_to(e)
		return
	if e is Prop:
		await interact_prop(e)
		return
	var ch := char_at(ft)
	if ch == "&" and not Game.state["opened"].has(_key(ft)):
		if Game.has_item("cortador"):
			await _cut_kelp(ft)
		else:
			await director.play_dialogue("sys_alga")
		return
	if ch == "=" and not Game.state["opened"].has(_key(ft)):
		await director.play_dialogue("sys_puerta_sonica" if not Game.has_item("sonar_res") else "sys_puerta_sonica_res")
		return
	if ch == "~":
		await director.play_dialogue("sys_lava")
		return
	await try_scan()


func _talk_to(n: NPC) -> void:
	var did := n.dialogue_id()
	if did == "":
		return
	n.talking = true
	n.face_toward(player.tile)
	await director.play_dialogue(did, n)
	if is_instance_valid(n):
		n.talking = false


func interact_prop(p: Prop) -> void:
	match p.kind:
		"chest":
			if p.is_done():
				await director.play_dialogue("sys_cofre_vacio")
				return
			Controls.locked += 1
			Audio.sfx("chest")
			p.mark_done()
			p.refresh()
			var citem := str(p.def.get("item", "concha"))
			spawn_burst(p.position + Vector2(8, 6), "rare" if item_is_rare(citem) else "find", Color(1.0, 0.85, 0.35))
			Game.state["stats"]["chests"] = int(Game.state["stats"]["chests"]) + 1
			await get_tree().create_timer(0.35).timeout
			Controls.locked -= 1
			await _receive_item(p.def.get("item", "concha"), int(p.def.get("n", 1)))
			Game.check_quests()
		"item":
			await _pickup(p)
		"hidden":
			p.revealed = true
			await _pickup(p)
		_:
			var did := p.dialogue_id()
			if did != "":
				await director.play_dialogue(did, p)


func _pickup(p: Prop) -> void:
	if p.is_done():
		return
	p.mark_done()
	p.refresh()
	_rebuild_prop_occupancy()
	Audio.sfx("pickup")
	var item: String = p.def.get("item", "concha")
	if item_is_rare(item):
		spawn_burst(p.position + Vector2(8, 8), "rare", Color(1.0, 0.85, 0.35))
	else:
		spawn_burst(p.position + Vector2(8, 8), "find")
	var n := int(p.def.get("n", 1))
	if p.def.get("quiet", true) and Data.items.get(item, {}).get("cat", "") == "material":
		Game.give(item, n)
		player.show_emote("♪", 0.5)
	else:
		await _receive_item(item, n)
	Game.check_quests()
	check_watch()


## Pose de "objeto recibido" con texto, al estilo de los RPG portátiles.
func _receive_item(item: String, n: int) -> void:
	Game.give(item, n, true)
	await director.show_item_get(item, n)


func _cut_kelp(t: Vector2i) -> void:
	Controls.locked += 1
	Audio.sfx("cut")
	Game.state["opened"][_key(t)] = true
	Game.set_var("algas_cortadas", int(Game.get_var("algas_cortadas", 0)) + 1)
	_layers["floor"].set_cell(t, 0, Vector2i(1, 4))
	_spawn_leaf_fx(t, 10)
	await get_tree().create_timer(0.3).timeout
	Controls.locked -= 1
	Game.check_quests()


func open_tile(t: Vector2i) -> void:
	Game.state["opened"][_key(t)] = true
	var ch := char_at(t)
	var c := Vector2(t * T) + Vector2(8, 8)
	if ch == "=":
		_layers["floor"].set_cell(t, 0, Vector2i(7, 4))
		spawn_burst(c, "door", Color(0.5, 0.95, 1.0))
	elif ch == "@":
		_layers["floor"].set_cell(t, 0, Vector2i(3, 4))
		spawn_burst(c, "dust", Color(0.62, 0.6, 0.66))
	elif ch == "&":
		_layers["floor"].set_cell(t, 0, Vector2i(1, 4))


# ------------------------------------------------------------------ cámara-escáner
func scan_target() -> Creature:
	var origin := player.position + Vector2(8, 4)
	var fdir := Vector2(Game.DIRS[player.facing])
	var best: Creature = null
	var bd := 9999.0
	for c in creatures:
		if not is_instance_valid(c) or not c.is_scannable():
			continue
		var d: Vector2 = c.center() - origin
		var dist := d.length()
		if dist > SCAN_RANGE:
			continue
		# prioriza lo que está delante
		var score := dist - d.normalized().dot(fdir) * 14.0
		if score < bd:
			bd = score
			best = c
	return best


func try_scan() -> void:
	if not Game.has_item("camara"):
		return
	var c := scan_target()
	if c == null:
		if meta.get("underwater", false):
			Audio.sfx("cancel", 1.0, -8.0)
		return
	scanning = true
	var ret := Sprite2D.new()
	ret.texture = preload("res://assets/fx/reticle.png")
	ret.region_enabled = true
	ret.region_rect = Rect2(0, 0, 24, 24)
	ret.z_index = 30
	fx_root.add_child(ret)
	Audio.sfx("scan")
	var t := 0.0
	var ok := true
	while t < 0.85:
		await get_tree().process_frame
		var dt := get_process_delta_time()
		t += dt
		if not is_instance_valid(c) or not c.is_scannable() or c.center().distance_to(player.position + Vector2(8, 4)) > SCAN_RANGE + 18.0:
			ok = false
			break
		ret.position = c.center()
		ret.region_rect.position.x = 24 if int(t * 10.0) % 2 == 0 else 0
	ret.queue_free()
	if not ok:
		Audio.sfx("cancel")
		hud.toast("Se alejó antes de la foto...")
		scanning = false
		return
	Audio.sfx("shutter")
	flash(Color(1, 1, 1, 0.75), 0.25)
	c.flash = 1.0
	c.react()
	_note_visitor(c)
	var nm: String = Data.creatures[c.species]["name"]
	if c.has_meta("photographed"):
		# el mismo ejemplar no cuenta dos veces: hay que encontrar otro
		var have := int(Game.state["species"].get(c.species, {}).get("scans", 0))
		if have < Game.SCANS_FOR_BEHAVIOR:
			hud.toast("Ya fotografiaste a este ejemplar. Busca otro %s (%d/%d)." % [nm, have, Game.SCANS_FOR_BEHAVIOR])
		else:
			hud.toast("Ya fotografiaste a este ejemplar.")
		scanning = false
		return
	c.set_meta("photographed", true)
	var before := int(Game.state["species"].get(c.species, {}).get("scans", 0))
	var first := Game.register_scan(c.species)
	if not first:
		var sc := int(Game.state["species"][c.species]["scans"])
		if sc > before:
			hud.toast("%s: otro ejemplar (%d/%d)" % [nm, sc, Game.SCANS_FOR_BEHAVIOR] + (" · ¡conducta completa!" if sc == Game.SCANS_FOR_BEHAVIOR else ""))
		else:
			hud.toast("%s: ya está completa en la ABYSSDEX." % nm)
	scanning = false


## Especie viajera (rutas del final A): cuenta para «Especies viajeras» una vez por especie.
func _note_visitor(c: Creature) -> void:
	if not c.has_meta("visitor") or Game.state.get("ending", "") != "A":
		return
	var f := "viajera_" + c.species
	if Game.flag(f):
		return
	Game.state["flags"][f] = true
	Game.set_var("visitantes", int(Game.get_var("visitantes", 0)) + 1)
	hud.toast("Especie viajera registrada: %s fuera de su región." % Data.creatures[c.species]["name"])


func _on_species_registered(id: String, first: bool) -> void:
	if first:
		director.discovery(id)


# ------------------------------------------------------------------ sonar
func use_sonar() -> void:
	if input_blocked() or _sonar_cd > 0.0 or not Game.has_item("sonar"):
		return
	_sonar_cd = 2.2
	Game.state["energy"] = maxf(0.0, float(Game.state["energy"]) - 2.0)
	var res := Game.has_item("sonar_res")
	sonar_fx(player.position + Vector2(8, 8), 3 if res else 1)
	for s in sentinels:
		if is_instance_valid(s):
			s.sonar_pulse(player.position + Vector2(8, 8))
	_sonar_light = 1.0
	var origin := player.tile
	for p in props:
		if p.kind == "hidden" and p.visible and Vector2(p.tile - origin).length() <= 7.0:
			p.revealed = true
			p.refresh()
	for c in creatures:
		if is_instance_valid(c) and c.position.distance_to(player.position) < 112.0:
			if c.behavior in ["burrow", "shy"]:
				c.hidden_state = false
			if c.behavior == "luminous":
				c.react("glow")
			if c.species == "rayaeco" or c.species == "ciegolum":
				c.target = player.position
	if res:
		for dy in range(-3, 4):
			for dx in range(-3, 4):
				var t := origin + Vector2i(dx, dy)
				if char_at(t) == "=" and not Game.state["opened"].has(_key(t)):
					await get_tree().create_timer(0.5).timeout
					Audio.sfx("door_sonic")
					open_tile(t)
					shake(2.0, 0.3)
	for p in props:
		if p.visible and p.def.get("sonar", "") != "" and Vector2(p.tile - origin).length() <= 4.0:
			await director.play_dialogue(p.def["sonar"], p)
			break


func sonar_fx(pos: Vector2, pulses := 1) -> void:
	for i in pulses:
		var ring := preload("res://scripts/fx/sonar_ring.gd").new()
		ring.position = pos
		fx_root.add_child(ring)
		Audio.sfx("sonar", 1.0 + i * 0.06)
		await get_tree().create_timer(0.42).timeout


# ------------------------------------------------------------------ arpón y centinelas
## El arpón que se usa: el eléctrico si ya se fabricó.
func harpoon_item() -> String:
	if Game.has_item("arpon_electrico"):
		return "arpon_electrico"
	if Game.has_item("arpon"):
		return "arpon"
	return ""


func can_fire() -> bool:
	return harpoon_item() != "" and meta.get("underwater", false)


func fire_harpoon() -> void:
	if not can_fire() or _harpoon != null or _harpoon_cd > 0.0:
		return
	var electric := harpoon_item() == "arpon_electrico"
	_harpoon_cd = 0.45 if electric else 0.6
	var b := preload("res://scripts/fx/harpoon_bolt.gd").new()
	b.world = self
	b.dir = Vector2(Game.DIRS[player.facing])
	b.damage = 2 if electric else 1
	b.electric = electric
	b.position = player.position + Vector2(8, 8) + b.dir * 6.0
	fx_root.add_child(b)
	_harpoon = b
	Audio.sfx("harpoon", randf_range(0.96, 1.04))
	Game.state["stats"]["harpoons"] = int(Game.state["stats"].get("harpoons", 0)) + 1


func harpoon_returned(b: Node2D) -> void:
	if _harpoon == b:
		_harpoon = null


## El arpón enganchó un recurso suelto: se recoge como si lo hubieras tocado.
func harpoon_grab(p: Prop) -> void:
	_pickup(p)


## Centinelas definidos en el JSON del mapa: "bosses": [{"id", "kind", "area": [x, y, w, h],
## "at": [x, y], "if", "intro", "again", "outro", "reward": {item: n}}]. Al pisar su arena,
## si la condición se cumple y su bandera no está activa, se enciende.
func _check_boss_start(t: Vector2i) -> void:
	if not sentinels.is_empty() or _boss_starting or director.busy:
		return
	for b in meta.get("bosses", []):
		var a: Array = b["area"]
		if not Rect2i(int(a[0]), int(a[1]), int(a[2]), int(a[3])).has_point(t):
			continue
		if Game.flag(str(b["id"])) or not Game.eval_cond(str(b.get("if", ""))):
			continue
		start_boss(b)
		return


func start_boss(b: Dictionary) -> void:
	_boss_starting = true
	var seen := "visto_" + str(b["id"])
	var d: String = str(b.get("intro", "")) if not Game.flag(seen) else str(b.get("again", ""))
	Game.set_flag(seen)
	Audio.play_music("centinela")
	if d != "":
		await director.play_dialogue(d)
	_boss_starting = false
	if Game.flag(str(b["id"])) or map.is_empty():
		return
	var a: Array = b["area"]
	var s := Sentinel.new()
	var at: Array = b["at"]
	s.setup(self, str(b["kind"]), str(b["id"]), Rect2i(int(a[0]), int(a[1]), int(a[2]), int(a[3])),
		Vector2(int(at[0]) * T + 8, int(at[1]) * T + 8))
	s.defeated.connect(_on_sentinel_defeated)
	s.hp_changed.connect(func(x): hud.show_boss(x.def["name"], x.hp, x.max_hp))
	entities.add_child(s)
	sentinels.append(s)
	_boss_def = b
	hud.show_boss(s.def["name"], s.hp, s.max_hp)
	shake(2.0, 0.6)


## Si el jugador sale de la arena, la máquina vuelve a su sitio y se repara: hay que empezar de nuevo.
func _check_boss_leave() -> void:
	if sentinels.is_empty() or _boss_def.is_empty() or director.busy:
		return
	var a: Array = _boss_def["area"]
	if Rect2i(int(a[0]), int(a[1]), int(a[2]), int(a[3])).has_point(player.tile):
		return
	for s in sentinels:
		if is_instance_valid(s) and s.state != "down":
			s.queue_free()
	sentinels.clear()
	for o in fx_root.get_children():
		if o.has_method("fizzle"):
			o.fizzle()
	_boss_def = {}
	hud.hide_boss()
	Audio.play_music(_music_for_map())
	hud.toast("El centinela vuelve a su puesto y se repara.")


func _on_sentinel_defeated(s: Sentinel) -> void:
	sentinels.erase(s)
	var b := _boss_def
	_boss_def = {}
	hud.hide_boss()
	Game.set_flag(s.id)
	Game.state["stats"]["sentinels"] = int(Game.state["stats"].get("sentinels", 0)) + 1
	Audio.play_music(_music_for_map())
	var rw: Dictionary = b.get("reward", {})
	for it in rw.keys():
		Game.give(str(it), int(rw[it]))
	if str(b.get("outro", "")) != "":
		await director.play_dialogue(str(b["outro"]))
	Game.check_quests()
	try_autosave(true)


# ------------------------------------------------------------------ supervivencia
func _process(delta: float) -> void:
	if map.is_empty():
		return
	_update_camera(false)
	_update_lights(delta)
	_sonar_cd = maxf(0.0, _sonar_cd - delta)
	_hurt_cd = maxf(0.0, _hurt_cd - delta)
	if not Game.playing or paused_world() or _dead:
		return
	_update_follower(delta)
	if Controls.pressed("start") and not input_blocked():
		open_menu()
		return
	if Controls.pressed("bag") and not input_blocked():
		open_bag()
		return
	_harpoon_cd = maxf(0.0, _harpoon_cd - delta)
	if Controls.pressed("fire") and not input_blocked():
		fire_harpoon()
	_check_boss_leave()
	_survival(delta)
	_seen_t -= delta
	if _seen_t <= 0.0:
		_seen_t = 0.5
		for c in creatures:
			if is_instance_valid(c) and c.modulate.a > 0.5 and c.position.distance_to(player.position) < 90.0:
				if not Game.species_seen(c.species):
					Game.mark_seen(c.species)
		_check_pois()
	_ambient_events(delta)
	# las burbujas del regulador las suelta el jugador (player.gd), desde la cabeza según hacia dónde mira


# ------------------------------------------------------------------ eventos ambientales
## Cada mapa puede definir "events": [{"type", "every": [min, max], "if"?, ...}].
##   school_pass  un cardumen real (fotografiable) cruza el mapa y se va
##   bubbles      columna de burbujas junto al jugador: recupera algo de oxígeno
##   glow         los cristales/organismos destellan: la oscuridad se aclara unos segundos
##   flicker      las luces de la estación parpadean (aviso de la red)
##   tremor       temblor: desprende un material de la roca
##   song         canto lejano (ballena) que se escucha en todo el mapa
var _event_t: Array = []
var _visitors: Array = []


func _reset_events() -> void:
	_event_t = []
	for ev in meta.get("events", []):
		var every: Array = ev.get("every", [60, 90])
		_event_t.append(randf_range(float(every[0]) * 0.5, float(every[1])))
	_visitors = []


func _ambient_events(delta: float) -> void:
	var evs: Array = meta.get("events", [])
	if _event_t.size() != evs.size():
		_reset_events()
	for i in evs.size():
		_event_t[i] -= delta
		if _event_t[i] > 0.0:
			continue
		var ev: Dictionary = evs[i]
		var every: Array = ev.get("every", [60, 90])
		_event_t[i] = randf_range(float(every[0]), float(every[1]))
		if Game.eval_cond(str(ev.get("if", ""))):
			run_ambient_event(ev)
			if ev.has("count"):
				Game.set_var(str(ev["count"]), int(Game.get_var(str(ev["count"]), 0)) + 1)
	# los visitantes de paso se van cuando salen de la vista
	for c in _visitors.duplicate():
		if not is_instance_valid(c):
			_visitors.erase(c)
		elif c.position.distance_to(player.position) > 260.0:
			creatures.erase(c)
			_visitors.erase(c)
			c.queue_free()


func run_ambient_event(ev: Dictionary) -> void:
	var txt: String = ev.get("text", "")
	match str(ev.get("type", "")):
		"current_shift":
			# corriente natural (final C): cambia de rumbo de golpe
			if not meta.get("underwater", false) or director.busy or transitioning:
				return
			Audio.sfx("bubbles", 0.7)
			shake(1.5, 0.4)
			for k in 10:
				spawn_bubble(player.position + Vector2(randf_range(-12, 28), randf_range(-6, 18)))
			if Game.has_anchor_boots():
				hud.toast(txt if txt != "" else "Una corriente natural cambia de rumbo de golpe. Las botas te sujetan.")
			else:
				var dirs := ["up", "down", "left", "right"]
				dirs.shuffle()
				for d in dirs:
					if not player.moving and is_passable(player.tile + Game.DIRS[d], player):
						var keep := player.facing
						player.step(d, 0.15)
						player.facing = keep
						break
				hud.toast(txt if txt != "" else "Una corriente natural cambia de rumbo y te arrastra.")
		"recovery", "school_pass":
			var sp: String = ev.get("s", "rayaluz")
			if not Data.creatures.has(sp):
				return
			var side := -1.0 if randf() < 0.5 else 1.0
			var start: Vector2 = player.position + Vector2(side * 150.0, randf_range(-40, 40))
			var lead: Creature = null
			for k in int(ev.get("n", 5)):
				var pos := start + Vector2(randf_range(-12, 12), randf_range(-10, 10))
				if not creature_can_be(pos, sp):
					pos = random_water_near(player.position, 90.0)
					if pos == Vector2.ZERO:
						continue
				var c := Creature.new()
				entities.add_child(c)
				c.setup(self, sp, pos)
				c.behavior = "school"
				c.heading = Vector2(-side, 0)
				c.home = player.position
				if lead == null:
					lead = c
				else:
					c.leader = lead
					c.offset = Vector2(randf_range(-16, 16), randf_range(-12, 12))
				if ev.get("visitor", false):
					c.set_meta("visitor", true)
				creatures.append(c)
				_visitors.append(c)
			if str(ev.get("type", "")) == "recovery":
				hud.toast(txt if txt != "" else "Por la ruta restaurada llegan %s." % Data.creatures[sp]["name"].to_lower())
			else:
				hud.toast("Pasa un cardumen de %s." % Data.creatures[sp]["name"])
		"bubbles":
			if not meta.get("underwater", false):
				return
			Audio.sfx("bubbles")
			for k in 14:
				spawn_bubble(player.position + Vector2(randf_range(-10, 26), randf_range(-4, 16)))
			Game.state["o2"] = minf(Game.o2_max(), float(Game.state["o2"]) + Game.o2_max() * 0.1)
			hud.toast("Una columna de burbujas: +O₂")
		"glow":
			_sonar_light = 1.0
			Audio.sfx("discover_small", 0.7, -6.0)
			hud.toast(txt if txt != "" else "Las paredes destellan un instante.")
		"flicker":
			Audio.sfx("panel", 0.8, -4.0)
			for k in 3:
				flash(Color(0.4, 0.9, 1.0, 0.2), 0.12)
				await get_tree().create_timer(0.2).timeout
		"tremor":
			Audio.sfx("rumble")
			shake(2.5, 0.8)
			if txt != "":
				hud.toast(txt)
			var it: String = ev.get("item", "")
			if it != "" and Data.items.has(it):
				Game.give(it, 1, true)
				hud.toast("El temblor desprende %s de la roca." % Data.item_name(it).to_lower(), it)
		"song":
			Audio.sfx("pulse", 0.6, -8.0)
			hud.toast("A lo lejos se oye un canto de tres notas.")


func _survival(delta: float) -> void:
	var st: Dictionary = Game.state
	var maxo := Game.o2_max()
	if meta.get("underwater", false):
		var rate := O2_BASE_DRAIN * float(meta.get("o2", 1.0))
		if player.running and player.moving:
			rate *= 1.5
		var on_vent := char_at(player.tile) == "0"
		if on_vent:
			st["o2"] = minf(maxo, float(st["o2"]) + 38.0 * delta)
			_vent_snd -= delta
			if _vent_snd <= 0.0:
				_vent_snd = 0.45
				Audio.sfx("bubbles", randf_range(0.9, 1.1), -6.0)
				spawn_bubble(player.position + Vector2(randf_range(2, 14), 4))
		elif not director.busy:
			st["o2"] = maxf(0.0, float(st["o2"]) - rate * delta)
		var e_rate := 0.05 + (0.9 if (player.running and player.moving) else 0.0)
		if not director.busy:
			st["energy"] = maxf(0.0, float(st["energy"]) - e_rate * delta)
		var pct := float(st["o2"]) / maxo
		var lvl := 0 if pct > 0.25 else (1 if pct > 0.1 else 2)
		if lvl > _o2_warn:
			Audio.sfx("danger" if lvl == 2 else "alarm", 1.0)
			hud.toast(("¡Oxígeno bajo! " if lvl == 1 else "¡Oxígeno crítico! ") + o2_advice(), "warn")
		_o2_warn = lvl
		if lvl >= 1 and player.running and player.moving:
			warn_cause("Nadar rápido gasta un 50% más de oxígeno.", 25.0)
		if float(st["energy"]) <= 0.0:
			warn_cause("Sin energía: nadas más lento y no puedes acelerar. Come una ración o descansa.", 30.0)
		if float(st["o2"]) <= 0.0 and not director.busy:
			warn_cause("¡Sin oxígeno! Pierdes salud cada segundo. " + o2_advice(), 6.0)
			st["health"] = maxf(0.0, float(st["health"]) - 7.0 * delta)
			if _hurt_cd <= 0.0:
				_hurt_cd = 1.0
				Audio.sfx("hurt", 0.9, -4.0)
				shake(1.0, 0.2)
		if float(st["health"]) <= 0.0:
			blackout()
	_health_alarm(delta)
	var danger := 0
	if float(st["health"]) < 15.0 or (meta.get("underwater", false) and _o2_warn >= 2):
		danger = 2
	elif float(st["health"]) < 30.0 or (meta.get("underwater", false) and _o2_warn >= 1):
		danger = 1
	Audio.set_danger(0 if _dead or director.busy else danger)
	if not meta.get("underwater", false):
		st["o2"] = minf(maxo, float(st["o2"]) + 40.0 * delta)
		st["health"] = minf(100.0, float(st["health"]) + 0.6 * delta)
		_o2_warn = 0


## Consejo concreto para recuperar aire: cápsula en la mochila o respiradero más cercano.
func o2_advice() -> String:
	var caps := Game.count("capsula_o2")
	var v := nearest_vent()
	if v.x >= 0:
		var d := v - player.tile
		var dist := absi(d.x) + absi(d.y)
		var txt := "Respiradero a %d casillas %s." % [dist, dir_name(d)] if dist > 0 else "Quédate sobre el respiradero."
		return txt + (" O usa una cápsula de O₂ (%d)." % caps if caps > 0 else "")
	if caps > 0:
		return "Usa una cápsula de O₂ desde la mochila (tienes %d)." % caps
	return "No hay respiraderos aquí: vuelve por donde viniste."


func nearest_vent() -> Vector2i:
	var best := Vector2i(-1, -1)
	var bd := 1 << 30
	for v in vents:
		var d := absi(v.x - player.tile.x) + absi(v.y - player.tile.y)
		if d < bd:
			bd = d
			best = v
	return best


static func dir_name(d: Vector2i) -> String:
	var parts: Array = []
	if absi(d.y) * 2 >= absi(d.x):
		parts.append("arriba" if d.y < 0 else "abajo")
	if absi(d.x) * 2 >= absi(d.y):
		parts.append("a la izquierda" if d.x < 0 else "a la derecha")
	return "hacia " + " y ".join(parts)


## Latido y aviso cuando la salud es baja (por cualquier causa).
func _health_alarm(delta: float) -> void:
	var hp := float(Game.state["health"])
	if hp >= 30.0 or director.busy or _dead:
		if hp >= 45.0:
			_hp_warned = false
		return
	_heart_t -= delta
	if _heart_t <= 0.0:
		_heart_t = 0.7 if hp < 15.0 else 1.1
		Audio.sfx("heartbeat", 1.0, -2.0)
	if not _hp_warned:
		_hp_warned = true
		var kits := Game.count("botiquin")
		hud.toast("Salud baja. " + ("Usa un botiquín (%d) desde la mochila." % kits if kits > 0 else "Descansa en Pelagia o en una cápsula de descanso; el biogel cura en el taller."), "warn")


## Avisos de causa (por qué baja la salud o el oxígeno), sin repetirlos seguido.
var _cause_t: Dictionary = {}


func warn_cause(text: String, every := 8.0) -> void:
	if text == "":
		return
	var now := Time.get_ticks_msec() / 1000.0
	if now - float(_cause_t.get(text, -999.0)) < every:
		return
	_cause_t[text] = now
	hud.toast(text, "warn")


func spawn_ink(pos: Vector2) -> void:
	var ink := preload("res://scripts/fx/ink.gd").new()
	ink.position = pos
	fx_root.add_child(ink)
	Audio.sfx("bubbles", 0.8, -6.0)


func hurt_player(amount: float, from: Vector2, cause := "") -> void:
	if _hurt_cd > 0.0 or director.busy or transitioning:
		return
	_hurt_cd = 1.2
	warn_cause(cause)
	Game.state["health"] = maxf(0.0, float(Game.state["health"]) - amount)
	Audio.sfx("hurt")
	shake(2.0, 0.25)
	flash(Color(1, 0.3, 0.3, 0.35), 0.2)
	# empujón lejos de la criatura
	var away: Vector2 = (player.position + Vector2(8, 8)) - from
	var dir := "left"
	if absf(away.x) > absf(away.y):
		dir = "right" if away.x > 0 else "left"
	else:
		dir = "down" if away.y > 0 else "up"
	var dest: Vector2i = player.tile + Game.DIRS[dir]
	# en la arena de un centinela el golpe no te saca: salir lo repara y la pelea se reinicia,
	# y eso tiene que ser una decisión del jugador, no un empujón
	var in_arena := true
	if not sentinels.is_empty() and not _boss_def.is_empty():
		var a: Array = _boss_def["area"]
		in_arena = Rect2i(int(a[0]), int(a[1]), int(a[2]), int(a[3])).has_point(dest)
	if not player.moving and in_arena and is_passable(dest, player):
		var keep := player.facing
		player.step(dir, 0.12)
		player.facing = keep
	if float(Game.state["health"]) <= 0.0:
		blackout()


func blackout() -> void:
	if _dead:
		return
	_dead = true
	Controls.locked += 1
	Audio.sfx("faint")
	await fade_out(1.0)
	Game.state["stats"]["blackouts"] = int(Game.state["stats"]["blackouts"]) + 1
	# pierde parte de los materiales sueltos
	var lost := 0
	for it in Game.state["inventory"].keys():
		if Data.items.get(it, {}).get("cat", "") == "material":
			var n := int(Game.state["inventory"][it])
			var l := int(n * 0.25)
			if l > 0:
				Game.take(it, l)
				lost += l
	var sh: Dictionary = Game.state["last_shelter"]
	Game.state["o2"] = Game.o2_max()
	Game.state["health"] = 100.0
	Game.state["energy"] = maxf(50.0, float(Game.state["energy"]))
	load_map(sh["map"], Vector2i(int(sh["x"]), int(sh["y"])), "down")
	await fade_in(0.8)
	Controls.locked -= 1
	_dead = false
	Game.set_var("materiales_perdidos", lost)
	await director.play_dialogue("sys_desmayo")


# ------------------------------------------------------------------ cámara, luces y efectos
func view_size() -> Vector2:
	return get_viewport_rect().size


func _update_camera(snap: bool) -> void:
	var vs := view_size()
	var target := player.position + Vector2(8, 8) - vs / 2.0
	if debug_cam != null:   # sólo herramientas de captura (tests/map_shot.gd)
		camera.position = debug_cam
		return
	# en combate la cámara se corre hacia el centinela (suave) para que no quede bajo la HUD
	var want := Vector2.ZERO
	if not sentinels.is_empty() and is_instance_valid(sentinels[0]):
		want = (sentinels[0].position - (player.position + Vector2(8, 8))) * 0.45
		want += Vector2(0, -10)
		want = want.clamp(-vs * 0.28, vs * 0.28)
	if snap:
		_boss_cam = want
	else:
		_boss_cam = _boss_cam.lerp(want, clampf(get_process_delta_time() * 3.0, 0.0, 1.0))
	target += _boss_cam.round()
	var mwpx := mw * T
	var mhpx := mh * T
	if mwpx <= vs.x:
		target.x = (mwpx - vs.x) / 2.0
	else:
		target.x = clampf(target.x, 0.0, mwpx - vs.x)
	if mhpx <= vs.y:
		target.y = (mhpx - vs.y) / 2.0
	else:
		target.y = clampf(target.y, 0.0, mhpx - vs.y)
	if _shake > 0.0:
		target += Vector2(randf_range(-_shake, _shake), randf_range(-_shake, _shake))
	camera.position = target.round()
	snow.position = camera.position + Vector2(vs.x / 2.0, -10)
	snow.emission_rect_extents = Vector2(vs.x / 2.0 + 20, 10)
	zone_fx.follow(camera.position, vs)
	fish_shadows.set_view(Rect2(camera.position, vs))


func shake(strength: float, dur: float) -> void:
	if not Settings.screen_shake:
		return
	_shake = strength
	var t := create_tween()
	t.tween_property(self, "_shake", 0.0, dur)


func _update_lights(delta: float) -> void:
	var mat: ShaderMaterial = dark_rect.material
	var amb := float(meta.get("ambient", 1.0))
	_sonar_light = maxf(0.0, _sonar_light - delta * 0.7)
	if amb >= 0.999 and _sonar_light <= 0.0:
		dark_rect.visible = false
		return
	dark_rect.visible = true
	var vs := view_size()
	var cam := camera.position
	var ls: Array = []
	var cs: Array = []
	var tnow := Time.get_ticks_msec() / 1000.0
	var lamp := Game.lamp_radius() if Game.has_item("lampara") else 0.0
	var pr := 22.0 if lamp <= 0.0 else lamp
	if not meta.get("underwater", false):
		pr = 40.0
	var pc := player.position + Vector2(8, 4) - cam
	ls.append(Vector4(pc.x, pc.y, pr + sin(tnow * 3.0) * 1.0, 1.0))
	cs.append(Vector4(1.0, 0.95, 0.8, 0.25 if lamp > 0.0 else 0.05))
	if _sonar_light > 0.0:
		ls.append(Vector4(pc.x, pc.y, 40.0 + (1.0 - _sonar_light) * 140.0, _sonar_light * 0.8))
		cs.append(Vector4(0.4, 1.0, 0.8, 0.4))
	var cand: Array = []
	for l in static_lights:
		cand.append(l)
	for p in props:
		var pl: Dictionary = p.light()
		if not pl.is_empty():
			cand.append(pl)
	for c in creatures:
		if is_instance_valid(c):
			var cl: Dictionary = c.light()
			if not cl.is_empty():
				cand.append(cl)
	# centinelas y sus descargas brillan: en zonas oscuras tienen que poder verse y esquivarse
	for sn in sentinels:
		if is_instance_valid(sn):
			cand.push_front(sn.light())
	for f in fx_root.get_children():
		if f.has_method("light"):
			cand.push_front(f.light())
	for l in cand:
		var sp: Vector2 = l["pos"] - cam
		var r: float = l["r"]
		if sp.x < -r or sp.y < -r or sp.x > vs.x + r or sp.y > vs.y + r:
			continue
		if ls.size() >= 32:
			break
		var fl := float(l.get("flicker", 0.0))
		var rr := r * (1.0 + sin(tnow * 5.0 + sp.x * 0.1) * fl * 0.3)
		# las luces del escenario se avivan cuando el jugador se acerca
		var dpl: float = (sp - pc).length()
		if dpl < 48.0:
			rr *= 1.0 + 0.22 * (1.0 - dpl / 48.0)
		ls.append(Vector4(sp.x, sp.y, rr, 1.0))
		var col: Color = l["color"]
		cs.append(Vector4(col.r, col.g, col.b, 0.6))
	while ls.size() < 32:
		ls.append(Vector4.ZERO)
		cs.append(Vector4.ZERO)
	mat.set_shader_parameter("screen_size", vs)
	mat.set_shader_parameter("ambient", minf(1.0, amb))
	mat.set_shader_parameter("lights", ls)
	mat.set_shader_parameter("light_colors", cs)
	mat.set_shader_parameter("light_count", ls.size())
	var dc: Array = meta.get("dark_color", [0.01, 0.02, 0.06])
	mat.set_shader_parameter("dark_color", Color(dc[0], dc[1], dc[2]))


## Estallido de píxeles (ver fx/burst.gd): hallazgos, objetos raros, máquinas, puertas, rocas.
func spawn_burst(pos: Vector2, kind := "find", color := Color(1.0, 0.95, 0.7)) -> void:
	var b := Burst.new()
	b.kind = kind
	b.color = color
	b.position = pos
	fx_root.add_child(b)


## Los objetos de historia, equipo y herramientas brillan en dorado al recogerlos.
static func item_is_rare(item: String) -> bool:
	return str(Data.items.get(item, {}).get("cat", "")) in ["especial", "archivo", "equipo", "herramienta"]


func spawn_bubble(pos: Vector2) -> void:
	var b := preload("res://scripts/fx/bubble.gd").new()
	b.position = pos
	fx_root.add_child(b)


func _spawn_leaf_fx(t: Vector2i, n := 3) -> void:
	for i in n:
		var b := preload("res://scripts/fx/leaf.gd").new()
		b.position = Vector2(t * T) + Vector2(randf_range(2, 14), randf_range(6, 14))
		b.color = Color(Data.tile_layout.get("leaf_color", "#58b858"))
		fx_root.add_child(b)


func fade_out(dur: float) -> void:
	var t := create_tween()
	t.tween_property(fade_rect, "color:a", 1.0, dur)
	await t.finished


func fade_in(dur: float) -> void:
	var t := create_tween()
	t.tween_property(fade_rect, "color:a", 0.0, dur)
	await t.finished


func flash(color: Color, dur: float) -> void:
	flash_rect.color = color
	var t := create_tween()
	t.tween_property(flash_rect, "color:a", 0.0, dur)


# ------------------------------------------------------------------ exploración
func _mark_explored() -> void:
	var ex: Dictionary = Game.state["explored"]
	var s: String = ex.get(map_id, "")
	if s.length() != mw * mh:
		s = "0".repeat(mw * mh)
	var arr := s.to_ascii_buffer()
	var changed := false
	for dy in range(-5, 6):
		for dx in range(-7, 8):
			var x := player.tile.x + dx
			var y := player.tile.y + dy
			if x >= 0 and y >= 0 and x < mw and y < mh:
				var i := y * mw + x
				if arr[i] != 49:
					arr[i] = 49
					changed = true
	if changed or not ex.has(map_id):
		ex[map_id] = arr.get_string_from_ascii()


func _check_pois() -> void:
	for poi in meta.get("pois", []):
		if not Game.eval_cond(str(poi.get("if", ""))):
			continue
		var key := "%s:%s" % [map_id, poi["name"]]
		if Game.state["pois"].has(key):
			continue
		if Vector2(player.tile - Vector2i(int(poi["x"]), int(poi["y"]))).length() <= 4.0:
			Game.state["pois"][key] = true
			Audio.sfx("discover_small")
			hud.toast("Lugar descubierto: %s" % poi["name"])


# ------------------------------------------------------------------ menú
func open_menu() -> void:
	if menu_open:
		return
	menu_open = true
	Audio.sfx("menu_open")
	var m = preload("res://scripts/ui/pause_menu.gd").new()
	m.world = self
	ui.add_child(m)
	await m.closed
	menu_open = false
	touch.refresh()
	if queued_dialogue != "":
		var qd := queued_dialogue
		queued_dialogue = ""
		await get_tree().process_frame
		await director.play_dialogue(qd)


## Atajo directo a la mochila (botón MOCHILA o tecla I).
func open_bag() -> void:
	if menu_open:
		return
	menu_open = true
	Audio.sfx("menu_open")
	var s = preload("res://scripts/ui/bag_screen.gd").new()
	s.world = self
	ui.add_child(s)
	await s.closed
	menu_open = false
	touch.refresh()
	if queued_dialogue != "":
		var qd := queued_dialogue
		queued_dialogue = ""
		await get_tree().process_frame
		await director.play_dialogue(qd)


## Abre un submenú desde eventos (fabricar, descansar, guardar, comerciar).
func open_screen(path: String, args := {}) -> void:
	var was := menu_open
	menu_open = true
	var s = load(path).new()
	s.world = self
	for k in args.keys():
		s.set(k, args[k])
	ui.add_child(s)
	await s.closed
	menu_open = was
