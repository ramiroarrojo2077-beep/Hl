class_name Player
extends GridActor
## Jugador: movimiento en grilla estilo RPG portátil (tocar = girar, mantener = caminar),
## carrera con B, interacción con A y sonar.

const TURN_DELAY := 0.085
const WALK_TIME := 0.24
const SWIM_TIME := 0.25
const RUN_TIME := 0.14

var _turn_timer := 0.0
var _bump_cd := 0.0
var _bubble_cd := 0.0
var idle_time := 0.0
var running := false
var forced_dir := ""


func _ready() -> void:
	setup_sprites("player")
	z_index = 0


func _process(delta: float) -> void:
	super._process(delta)
	_bump_cd = maxf(0.0, _bump_cd - delta)
	if world == null:
		return
	# burbujas del regulador: una exhalación cada pocos segundos (más seguido al nadar rápido)
	if swim and visible:
		_bubble_cd -= delta * (1.6 if running and moving else 1.0)
		if _bubble_cd <= 0.0:
			_bubble_cd = randf_range(1.8, 3.2)
			var head := {"down": Vector2(8, 10), "up": Vector2(8, -2), "left": Vector2(2, 4), "right": Vector2(14, 4)}
			var hp: Vector2 = head.get(facing, Vector2(8, 4))
			world.spawn_bubble(position + hp)
			if randf() < 0.5:
				get_tree().create_timer(0.18).timeout.connect(func(): if is_instance_valid(world): world.spawn_bubble(position + hp + Vector2(randf_range(-2, 2), 0)))
	if moving:
		idle_time = 0.0
		return
	if world.input_blocked():
		idle_time += delta
		return
	# corriente: arrastra al jugador sin botas de anclaje
	if forced_dir != "":
		var d := forced_dir
		forced_dir = ""
		if step(d, 0.12):
			world.on_player_moved(true)
			return
	var dir := Controls.held_dir()
	if dir == "":
		_turn_timer = 0.0
		idle_time += delta
		if Controls.pressed("a"):
			world.player_interact()
		elif Controls.pressed("sonar"):
			world.use_sonar()
		return
	if Controls.pressed("a"):
		world.player_interact()
		return
	if dir != facing:
		face(dir)
		_turn_timer = TURN_DELAY
		return
	if _turn_timer > 0.0:
		_turn_timer -= delta
		if _turn_timer > 0.0:
			return
	running = Controls.held("b") and world.can_run()
	var dur := SWIM_TIME if swim else WALK_TIME
	if running:
		dur = RUN_TIME
	dur /= (1.0 + Game.swim_speed_bonus()) if swim else 1.0
	if swim and float(Game.state["energy"]) <= 0.0:
		dur *= 1.35
	if step(dir, dur):
		idle_time = 0.0
		world.on_player_moved(false)
	else:
		if _bump_cd <= 0.0:
			Audio.sfx("bump", 1.0, -6.0)
			_bump_cd = 0.35
			# caminar en el lugar contra el obstáculo
			_apply_frame(1 if _step_parity else 2)
			_step_parity = not _step_parity
			get_tree().create_timer(0.16).timeout.connect(func(): if not moving: _apply_frame(0))


func _on_step_done() -> void:
	super._on_step_done()
	if world:
		world.on_player_arrived(tile)
