extends Node
## Opciones del jugador, guardadas en user://settings.cfg.

signal changed

const PATH := "user://settings.cfg"

## 0 lenta, 1 normal, 2 rápida, 3 instantánea
var text_speed := 1
var blip_enabled := true
## cada cuántas letras suena el tono de texto (1-3)
var blip_every := 2
var blip_volume := 0.7
var music_volume := 0.7
var sfx_volume := 0.8
## 0 automático, 1 siempre, 2 nunca
var touch_mode := 0
## tamaño de los botones táctiles: 0 pequeño, 1 normal, 2 grande
var touch_size := 1
## opacidad: 0 tenue, 1 normal, 2 opaca
var touch_opacity := 1
## 0 cruceta a la izquierda (diestro), 1 cruceta a la derecha (zurdo)
var touch_hand := 0
## altura de los controles: 0 abajo, 1 media, 2 alta
var touch_height := 0
const TOUCH_SCALE := [0.8, 1.0, 1.25]
const TOUCH_ALPHA := [0.4, 0.72, 0.92]
var screen_shake := true
## autoguardado en momentos seguros
var autosave := true

const TEXT_CPS := [22.0, 40.0, 70.0, 9999.0]


func _ready() -> void:
	load_settings()


func chars_per_second() -> float:
	return TEXT_CPS[clampi(text_speed, 0, 3)]


func load_settings() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(PATH) != OK:
		return
	text_speed = cfg.get_value("text", "speed", text_speed)
	blip_enabled = cfg.get_value("text", "blip_enabled", blip_enabled)
	blip_every = cfg.get_value("text", "blip_every", blip_every)
	blip_volume = cfg.get_value("audio", "blip", blip_volume)
	music_volume = cfg.get_value("audio", "music", music_volume)
	sfx_volume = cfg.get_value("audio", "sfx", sfx_volume)
	touch_mode = cfg.get_value("input", "touch_mode", touch_mode)
	touch_size = cfg.get_value("input", "touch_size", touch_size)
	touch_opacity = cfg.get_value("input", "touch_opacity", touch_opacity)
	touch_hand = cfg.get_value("input", "touch_hand", touch_hand)
	touch_height = cfg.get_value("input", "touch_height", touch_height)
	screen_shake = cfg.get_value("video", "shake", screen_shake)
	autosave = cfg.get_value("game", "autosave", autosave)


func save_settings() -> void:
	var cfg := ConfigFile.new()
	cfg.set_value("text", "speed", text_speed)
	cfg.set_value("text", "blip_enabled", blip_enabled)
	cfg.set_value("text", "blip_every", blip_every)
	cfg.set_value("audio", "blip", blip_volume)
	cfg.set_value("audio", "music", music_volume)
	cfg.set_value("audio", "sfx", sfx_volume)
	cfg.set_value("input", "touch_mode", touch_mode)
	cfg.set_value("input", "touch_size", touch_size)
	cfg.set_value("input", "touch_opacity", touch_opacity)
	cfg.set_value("input", "touch_hand", touch_hand)
	cfg.set_value("input", "touch_height", touch_height)
	cfg.set_value("video", "shake", screen_shake)
	cfg.set_value("game", "autosave", autosave)
	cfg.save(PATH)
	changed.emit()
