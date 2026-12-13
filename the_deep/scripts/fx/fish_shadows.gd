class_name FishShadows
extends Node2D
## Sombras de peces que nadan cerca de la superficie y cruzan el fondo iluminado.
## Puro ambiente: no son criaturas, no se pueden fotografiar ni bloquean nada.
## Sólo en mapas con cáusticas (aguas poco profundas). Un grupo a la vez, cada 7-16 s.

const FISH := [
	"...##....",
	"#.#####..",
	"#########",
	"#.#####..",
	"...##....",
]

var _tex: ImageTexture
var _wait := 1.5
var _group: Array = []      # [{node, vel, phase}]
var _view := Rect2()


func _ready() -> void:
	z_index = -7
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var img := Image.create(9, 5, false, Image.FORMAT_RGBA8)
	for y in FISH.size():
		for x in FISH[y].length():
			if FISH[y][x] == "#":
				img.set_pixel(x, y, Color(0.02, 0.06, 0.12, 1.0))
	_tex = ImageTexture.create_from_image(img)


## Rectángulo visible en coordenadas del mundo (lo actualiza World cada cuadro).
func set_view(r: Rect2) -> void:
	_view = r


func _process(delta: float) -> void:
	if not visible or _view.size == Vector2.ZERO:
		return
	if _group.is_empty():
		_wait -= delta
		if _wait <= 0.0:
			_spawn()
		return
	var alive := false
	var t := Time.get_ticks_msec() / 1000.0
	for f in _group:
		var n: Sprite2D = f["node"]
		n.position += f["vel"] * delta
		n.position.y += sin(t * 1.6 + f["phase"]) * 3.0 * delta
		if _view.grow(48).has_point(n.position):
			alive = true
	if not alive:
		for f in _group:
			f["node"].queue_free()
		_group.clear()
		_wait = randf_range(7.0, 16.0)


func _spawn() -> void:
	var from_left := randf() < 0.5
	var y0 := randf_range(_view.position.y + 10, _view.end.y - 10)
	var x0 := _view.position.x - 20 if from_left else _view.end.x + 20
	var dir := Vector2(1 if from_left else -1, randf_range(-0.25, 0.25)).normalized()
	var speed := randf_range(16.0, 26.0)
	var n := randi_range(3, 7)
	for i in n:
		var s := Sprite2D.new()
		s.texture = _tex
		s.flip_h = not from_left
		s.modulate.a = 0.17
		s.position = Vector2(x0 - dir.x * randf_range(0, 26), y0 + randf_range(-12, 12))
		add_child(s)
		_group.append({"node": s, "vel": dir * speed * randf_range(0.92, 1.08), "phase": randf() * TAU})
