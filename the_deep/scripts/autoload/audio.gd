extends Node
## Música por región con fundidos, efectos de sonido y tonos de diálogo.

const MUSIC_DIR := "res://assets/audio/music/"
const SFX_DIR := "res://assets/audio/sfx/"

var _music_a: AudioStreamPlayer
var _music_b: AudioStreamPlayer
var _active: AudioStreamPlayer
var _current := ""
var _sfx: Array[AudioStreamPlayer] = []
var _blip: AudioStreamPlayer
var _cache: Dictionary = {}
var _ducked := false
var _paused_track := ""
var _paused_pos := 0.0
var _fades: Dictionary = {}   # reproductor -> Tween activo
var _danger := 0
var _lowpass: AudioEffectLowPassFilter
const DUCK_DB := -6.0


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	for bus in ["Music", "SFX", "Dialog"]:
		if AudioServer.get_bus_index(bus) == -1:
			AudioServer.add_bus()
			var i := AudioServer.bus_count - 1
			AudioServer.set_bus_name(i, bus)
			AudioServer.set_bus_send(i, "Master")
	_music_a = _make_player("Music")
	_music_b = _make_player("Music")
	_active = _music_a
	for i in 8:
		_sfx.append(_make_player("SFX"))
	_blip = _make_player("Dialog")
	apply_volumes()
	Settings.changed.connect(apply_volumes)
	# filtro de «túnel» sobre la música cuando falta aire o salud
	_lowpass = AudioEffectLowPassFilter.new()
	_lowpass.cutoff_hz = 20000.0
	AudioServer.add_bus_effect(AudioServer.get_bus_index("Music"), _lowpass)
	AudioServer.set_bus_effect_enabled(AudioServer.get_bus_index("Music"), 0, false)


func _make_player(bus: String) -> AudioStreamPlayer:
	var p := AudioStreamPlayer.new()
	p.bus = bus
	add_child(p)
	return p


func apply_volumes() -> void:
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index("Music"), linear_to_db(maxf(Settings.music_volume, 0.0001)))
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index("SFX"), linear_to_db(maxf(Settings.sfx_volume, 0.0001)))
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index("Dialog"), linear_to_db(maxf(Settings.blip_volume, 0.0001)))


func _load(path: String) -> AudioStream:
	if _cache.has(path):
		return _cache[path]
	if not ResourceLoader.exists(path):
		_cache[path] = null
		return null
	var s: AudioStream = load(path)
	_cache[path] = s
	return s


func _fade(p: AudioStreamPlayer, to_db: float, dur: float, stop_after := false) -> void:
	if _fades.has(p) and _fades[p].is_valid():
		_fades[p].kill()
	var t := create_tween()
	t.tween_property(p, "volume_db", to_db, dur)
	if stop_after:
		t.tween_callback(p.stop)
	_fades[p] = t


## Volumen de la pista activa: baja un poco durante los diálogos para que se entiendan.
func _target_db() -> float:
	return DUCK_DB if _ducked else 0.0


func play_music(name: String, fade: float = 0.8) -> void:
	if name == _current or name == "":
		return
	_current = name
	var stream := _load(MUSIC_DIR + name + ".ogg")
	var old := _active
	var nxt := _music_b if _active == _music_a else _music_a
	_active = nxt
	if stream:
		if stream is AudioStreamOggVorbis:
			(stream as AudioStreamOggVorbis).loop = true
		nxt.stream = stream
		nxt.volume_db = -40.0
		nxt.play()
		_fade(nxt, _target_db(), fade)
	if old.playing and old != nxt:
		_fade(old, -40.0, fade, true)


func stop_music(fade: float = 0.6) -> void:
	_current = ""
	_fade(_active, -40.0, fade, true)


func duck(on: bool) -> void:
	if on == _ducked:
		return
	_ducked = on
	if _active.playing and _current != "":
		_fade(_active, _target_db(), 0.35)


## Peligro (0 nada, 1 O₂ o salud bajos, 2 crítico): la música se oye ahogada.
func set_danger(level: int) -> void:
	if level == _danger:
		return
	_danger = level
	var bus := AudioServer.get_bus_index("Music")
	AudioServer.set_bus_effect_enabled(bus, 0, level > 0)
	_lowpass.cutoff_hz = [20000.0, 1400.0, 700.0][clampi(level, 0, 2)]


## Corta la música por un momento (p. ej. cuando suenan los pulsos de la señal).
func hush(duration: float) -> void:
	var p := _active
	var t := create_tween()
	t.tween_property(p, "volume_db", -36.0, 0.15)
	t.tween_interval(duration)
	t.tween_property(p, "volume_db", _target_db(), 0.8)


## Interrumpe la pista actual para una fanfarria y luego la retoma.
func jingle(name: String) -> void:
	var stream := _load(MUSIC_DIR + name + ".ogg")
	if stream == null:
		sfx(name)
		return
	var p := _active
	var pos := p.get_playback_position()
	var prev := p.stream
	p.stop()
	_blip.stop()
	var j := _sfx[0]
	j.stream = stream
	j.play()
	await j.finished
	if p.stream == prev and _current != "":
		p.play(pos)
		p.volume_db = -30.0
		_fade(p, _target_db(), 0.6)


func current_music() -> String:
	return _current


func sfx(name: String, pitch: float = 1.0, volume_db: float = 0.0) -> void:
	var stream := _load(SFX_DIR + name + ".wav")
	if stream == null:
		return
	for p in _sfx:
		if not p.playing:
			p.stream = stream
			p.pitch_scale = pitch
			p.volume_db = volume_db
			p.play()
			return
	_sfx[1].stream = stream
	_sfx[1].pitch_scale = pitch
	_sfx[1].play()


## Tono electrónico breve por letra. 'voice' elige timbre y altura por personaje.
func blip(voice: Dictionary) -> void:
	if not Settings.blip_enabled:
		return
	var wave: String = voice.get("wave", "blip_a")
	var stream := _load(SFX_DIR + wave + ".wav")
	if stream == null:
		return
	var base := float(voice.get("pitch", 1.0))
	var var_amt := float(voice.get("var", 0.06))
	_blip.stream = stream
	_blip.pitch_scale = base * (1.0 + randf_range(-var_amt, var_amt))
	_blip.play()
