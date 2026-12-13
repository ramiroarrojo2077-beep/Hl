class_name ZoneFx
extends CPUParticles2D
## Partículas de ambiente por zona, en coordenadas del mundo y sobre toda la vista.
## Píxeles de 1–2 px sin suavizado: bosque (esporas), cuevas (destellos de cristal),
## ciudad (sedimento), volcán (brasas que suben), fosa (bioluminiscencia), etc.

const PRESETS := {
	"luma": {"n": 14, "life": 7.0, "dir": Vector2(0.3, -1), "v": [2.0, 5.0], "col": [Color(1, 1, 0.9, 0.0), Color(1, 1, 0.9, 0.55), Color(1, 1, 0.9, 0.0)], "px": 1},
	"bosque": {"n": 26, "life": 8.0, "dir": Vector2(0.2, -1), "v": [2.0, 6.0], "col": [Color(0.7, 1, 0.5, 0.0), Color(0.75, 1, 0.55, 0.7), Color(0.6, 0.9, 0.4, 0.0)], "px": 1},
	"olvidada": {"n": 16, "life": 9.0, "dir": Vector2(1, 0.3), "v": [1.0, 3.0], "col": [Color(0.8, 0.85, 0.9, 0.0), Color(0.8, 0.85, 0.9, 0.45), Color(0.8, 0.85, 0.9, 0.0)], "px": 1},
	"cuevas": {"n": 22, "life": 2.5, "dir": Vector2(0, -1), "v": [0.0, 1.5], "col": [Color(0.6, 1, 1, 0.0), Color(0.75, 1, 1, 0.95), Color(0.6, 0.9, 1, 0.0)], "px": 1},
	"ciudad": {"n": 24, "life": 10.0, "dir": Vector2(1, 0.15), "v": [2.0, 5.0], "col": [Color(0.75, 0.8, 0.85, 0.0), Color(0.78, 0.82, 0.88, 0.5), Color(0.7, 0.75, 0.8, 0.0)], "px": 1},
	"borde": {"n": 18, "life": 9.0, "dir": Vector2(-0.4, 1), "v": [2.0, 4.0], "col": [Color(0.6, 0.8, 1, 0.0), Color(0.65, 0.85, 1, 0.5), Color(0.6, 0.8, 1, 0.0)], "px": 1},
	"volcan": {"n": 30, "life": 4.0, "dir": Vector2(0.1, -1), "v": [6.0, 14.0], "col": [Color(1, 0.8, 0.3, 0.0), Color(1, 0.6, 0.2, 0.9), Color(0.8, 0.2, 0.1, 0.0)], "px": 1},
	"fosa": {"n": 26, "life": 5.0, "dir": Vector2(0, -1), "v": [0.5, 2.0], "col": [Color(0.4, 0.6, 1, 0.0), Color(0.55, 0.75, 1, 0.95), Color(0.7, 0.4, 1, 0.0)], "px": 1},
	"nucleo": {"n": 20, "life": 3.0, "dir": Vector2(0, -1), "v": [1.0, 3.0], "col": [Color(0.5, 1, 0.9, 0.0), Color(0.6, 1, 0.95, 0.8), Color(0.5, 1, 0.9, 0.0)], "px": 1},
}

var kind := ""


static func _dot(px: int) -> ImageTexture:
	var img := Image.create(px, px, false, Image.FORMAT_RGBA8)
	img.fill(Color.WHITE)
	return ImageTexture.create_from_image(img)


func _ready() -> void:
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	emission_shape = EMISSION_SHAPE_RECTANGLE
	gravity = Vector2.ZERO
	spread = 25.0
	z_index = 4
	local_coords = false


## Configura para la zona (tileset del mapa). Sin preset o en superficie: apagado.
func setup(zone: String, underwater: bool) -> void:
	kind = zone
	var p: Dictionary = PRESETS.get(zone, {})
	emitting = false
	visible = underwater and not p.is_empty()
	if not visible:
		return
	texture = _dot(int(p["px"]))
	amount = int(p["n"])
	lifetime = float(p["life"])
	preprocess = lifetime
	direction = p["dir"]
	initial_velocity_min = float(p["v"][0])
	initial_velocity_max = float(p["v"][1])
	var g := Gradient.new()
	var cols: Array = p["col"]
	g.offsets = PackedFloat32Array([0.0, 0.5, 1.0])
	g.colors = PackedColorArray(cols)
	color_ramp = g
	restart()
	emitting = true


## Sigue a la cámara cubriendo toda la vista (vale para pantallas alargadas).
func follow(cam_pos: Vector2, vs: Vector2) -> void:
	position = cam_pos + vs / 2.0
	emission_rect_extents = vs / 2.0 + Vector2(12, 12)
