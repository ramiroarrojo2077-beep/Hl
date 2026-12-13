class_name MapBuilder
extends RefCounted
## Construye las capas de TileMapLayer de un mapa ASCII usando el atlas de su región.
##
## Leyenda de caracteres:
##  .  suelo           ,  suelo alterno     :  suelo decorado
##  #  pared A         %  pared B           "  pradera de algas (oculta criaturas)
##  0  respiradero O2  +  cristal (luz)     ~  lava (luz)        X  vacío/abismo
##  > < ^ v  corrientes                     1-8 obstáculos de la región
##  &  alga endurecida (cortador)           @  roca agrietada     =  puerta sónica
##  letras: marcadores definidos en el JSON del mapa

const T := 16
const WALLS := "#%"
## [primer cuadro, cuadros/s, inicio aleatorio]. Las praderas no usan inicio aleatorio: su base y su
## frente van en capas distintas y deben moverse juntos; la ola sale de las filas desfasadas (46-51).
const ANIM_GROUPS := [
	[Vector2i(0, 1), 3.0, false], [Vector2i(4, 1), 3.0, false], [Vector2i(8, 1), 7.0, true], [Vector2i(12, 1), 3.0, true],
	[Vector2i(0, 2), 8.0, false], [Vector2i(4, 2), 8.0, false], [Vector2i(8, 2), 8.0, false], [Vector2i(12, 2), 8.0, false],
	[Vector2i(0, 3), 4.0, true],
	[Vector2i(0, 43), 3.0, false], [Vector2i(4, 43), 3.0, false], [Vector2i(8, 43), 3.0, false], [Vector2i(12, 43), 3.0, false],
	[Vector2i(0, 46), 3.0, false], [Vector2i(4, 46), 3.0, false], [Vector2i(8, 46), 3.0, false], [Vector2i(12, 46), 3.0, false],
	[Vector2i(0, 47), 3.0, false], [Vector2i(4, 47), 3.0, false],
	[Vector2i(0, 48), 3.0, false], [Vector2i(4, 48), 3.0, false], [Vector2i(8, 48), 3.0, false], [Vector2i(12, 48), 3.0, false],
	[Vector2i(0, 49), 3.0, false], [Vector2i(4, 49), 3.0, false],
	[Vector2i(0, 50), 3.0, false], [Vector2i(4, 50), 3.0, false], [Vector2i(8, 50), 3.0, false], [Vector2i(12, 50), 3.0, false],
	[Vector2i(0, 51), 3.0, false], [Vector2i(4, 51), 3.0, false],
]
const ANIM_DECOR_ROW := 44
## Pradera: [base, frente] de cada variante (A, B, rala) en la fase 0; las fases 1-3 están en las
## filas 46-51 (ver tiles.py).
const MEADOW := {"a": [Vector2i(0, 1), Vector2i(4, 1)], "b": [Vector2i(0, 43), Vector2i(4, 43)], "s": [Vector2i(8, 43), Vector2i(12, 43)]}

static var _tilesets: Dictionary = {}


static func tileset_for(region: String) -> TileSet:
	if _tilesets.has(region):
		return _tilesets[region]
	var ts := TileSet.new()
	ts.tile_size = Vector2i(T, T)
	var src := TileSetAtlasSource.new()
	src.texture = load("res://assets/tiles/%s.png" % region)
	src.texture_region_size = Vector2i(T, T)
	ts.add_source(src, 0)
	var groups: Array = ANIM_GROUPS.duplicate()
	var speeds: Array = Data.tile_layout.get("regions", {}).get(region, {}).get("anim_decor_speed", [3.0, 4.0, 6.0, 2.5])
	for k in 4:
		groups.append([Vector2i(k * 4, ANIM_DECOR_ROW), float(speeds[k]), true])
	var skip := {}
	for g in groups:
		var base: Vector2i = g[0]
		for k in range(1, 4):
			skip[base + Vector2i(k, 0)] = true
	var rows := int(src.texture.get_height() / T)
	for y in rows:
		for x in 16:
			var c := Vector2i(x, y)
			if skip.has(c):
				continue
			src.create_tile(c)
	for g in groups:
		var base2: Vector2i = g[0]
		if base2.y >= rows:
			continue
		src.set_tile_animation_columns(base2, 0)
		src.set_tile_animation_frames_count(base2, 4)
		src.set_tile_animation_speed(base2, g[1])
		if g[2]:
			src.set_tile_animation_mode(base2, TileSetAtlasSource.TILE_ANIMATION_MODE_RANDOM_START_TIMES)
	_tilesets[region] = ts
	return ts


static func hash2(x: int, y: int) -> int:
	var h := (x * 73856093) ^ (y * 19349663)
	return absi(h) % 1009


static func is_wall_char(ch: String) -> bool:
	return WALLS.contains(ch)


static func wall_mask(rows: PackedStringArray, x: int, y: int) -> int:
	var w := rows[0].length()
	var h := rows.size()
	var dirs := [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0], [16, 1, -1], [32, 1, 1], [64, -1, 1], [128, -1, -1]]
	var m := 0
	for d in dirs:
		var xx: int = x + d[1]
		var yy: int = y + d[2]
		var solid := true
		if xx >= 0 and yy >= 0 and xx < w and yy < h:
			solid = is_wall_char(rows[yy][xx])
		if solid:
			m |= d[0]
	if not (m & 1 and m & 2):
		m &= ~16
	if not (m & 4 and m & 2):
		m &= ~32
	if not (m & 4 and m & 8):
		m &= ~64
	if not (m & 1 and m & 8):
		m &= ~128
	return m


## Vecinos (N=1, E=2, S=4, O=8) del mismo suelo que (x,y); paredes y bordes cuentan como iguales
## para no fundir contra un muro.
static func same_mask(rows: PackedStringArray, markers: Dictionary, x: int, y: int, ch: String) -> int:
	var w := rows[0].length()
	var h := rows.size()
	var m := 0
	var dirs := [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]]
	for d in dirs:
		var xx: int = x + d[1]
		var yy: int = y + d[2]
		if xx < 0 or yy < 0 or xx >= w or yy >= h:
			m |= d[0]
			continue
		var c := rows[yy][xx]
		if markers.has(c):
			c = str(markers[c].get("floor", "."))
		if c == ch or is_wall_char(c):
			m |= d[0]
	return m


## Base y frente de pradera para la variante y la fase (0-3) dadas.
static func meadow_tiles(variant: String, phase: int) -> Array:
	var b: Vector2i = MEADOW[variant][0]
	var f: Vector2i = MEADOW[variant][1]
	if phase == 0:
		return [b, f]
	var ry := 46 + (phase - 1) * 2
	match variant:
		"a":
			return [Vector2i(0, ry), Vector2i(4, ry)]
		"b":
			return [Vector2i(8, ry), Vector2i(12, ry)]
	return [Vector2i(0, ry + 1), Vector2i(4, ry + 1)]


## Variante de pradera de una casilla: rala en el borde, A o B por manchas en el interior.
static func meadow_variant(rows: PackedStringArray, x: int, y: int) -> String:
	for d in [Vector2i(0, -1), Vector2i(1, 0), Vector2i(0, 1), Vector2i(-1, 0)]:
		var xx: int = x + d.x
		var yy: int = y + d.y
		if yy < 0 or yy >= rows.size() or xx < 0 or xx >= rows[0].length() or rows[yy][xx] != "\"":
			return "s"
	return "b" if hash2(x / 2, y / 2) % 3 == 0 else "a"


## Fase del vaivén: avanza en diagonal, como una ola de corriente que cruza la pradera.
static func meadow_phase(x: int, y: int) -> int:
	return posmod(-(x + y / 2), 4)


## Mancha de suelo (0 ninguna, 1 oscura, 2 clara) según un ruido suave propio de cada mapa.
static func patch_kind(noise: FastNoiseLite, x: int, y: int) -> int:
	var n := noise.get_noise_2d(x, y)
	if n > 0.22:
		return 1
	if n < -0.28:
		return 2
	return 0


## Devuelve {floor, patch, detail, shadow, wall, walldeco, front} (TileMapLayer) y las luces de tiles.
static func build(map: Dictionary, opened: Dictionary, map_id: String) -> Dictionary:
	var meta: Dictionary = map["meta"]
	var rows: PackedStringArray = map["rows"]
	var region: String = meta.get("tileset", "luma")
	var ts := tileset_for(region)
	var L: Dictionary = Data.tile_layout
	var layers := {}
	for n in ["floor", "patch", "detail", "shadow", "wall", "walldeco", "front"]:
		var l := TileMapLayer.new()
		l.name = n.capitalize()
		l.tile_set = ts
		layers[n] = l
	layers["floor"].z_index = -10
	layers["patch"].z_index = -10
	layers["detail"].z_index = -10
	layers["walldeco"].z_index = -8
	layers["shadow"].z_index = -9
	layers["wall"].z_index = -8
	layers["front"].z_index = 5
	var markers: Dictionary = meta.get("markers", {})
	var lights: Array = []
	var w: int = map["w"]
	var h: int = map["h"]
	var blend: bool = L.get("regions", {}).get(region, {}).get("blend", false)
	var decor_row: int = L.get("decor_row", 38)
	var rich: bool = meta.get("detail", true)
	# riqueza visual de la guía de arte (filas 40-51): sólo en atlas que la tienen y bajo el agua
	var lush: bool = ts.get_source(0).texture.get_height() >= 52 * T and meta.get("underwater", false)
	var noise := FastNoiseLite.new()
	noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	noise.seed = hash(map_id) & 0xffff
	noise.frequency = 0.085
	var patch_rows: Array = L.get("patch_rows", [41, 42])
	var wall_decor_row: int = L.get("wall_decor_row", 40)
	for y in h:
		var row := rows[y]
		for x in w:
			var ch := row[x]
			var cell := Vector2i(x, y)
			var hh := hash2(x, y)
			if markers.has(ch):
				ch = str(markers[ch].get("floor", "."))
			# suelo base
			var fl := Vector2i(hh % 6, 0)
			if hh % 23 == 0 and meta.get("detail", true):
				fl = Vector2i(6 + hh % 2, 0)
			if ch == ",":
				fl = Vector2i(8 + hh % 4, 0)
				# bordes fundidos con el suelo base (sólo suelos naturales; ver tiles.py)
				if blend:
					var em := same_mask(rows, markers, x, y, ch)
					if em != 15:
						fl = Vector2i(em, L.get("alt_edge_row", 37))
			elif ch == ":":
				fl = Vector2i(12 + hh % 4, 0)
			layers["floor"].set_cell(cell, 0, fl)
			var key := "%s:%d:%d" % [map_id, x, y]
			match ch:
				"\"":
					var mt: Array = [Vector2i(0, 1), Vector2i(4, 1)]
					if lush:
						mt = meadow_tiles(meadow_variant(rows, x, y), meadow_phase(x, y))
					layers["floor"].set_cell(cell, 0, mt[0])
					layers["front"].set_cell(cell, 0, mt[1])
				"0":
					layers["floor"].set_cell(cell, 0, Vector2i(8, 1))
				"+":
					layers["floor"].set_cell(cell, 0, Vector2i(12, 1))
					lights.append({"pos": Vector2(x * T + 8, y * T + 8), "r": 40.0, "color": Color(0.55, 0.95, 1.0), "flicker": 0.15})
				">":
					layers["floor"].set_cell(cell, 0, Vector2i(0, 2))
				"<":
					layers["floor"].set_cell(cell, 0, Vector2i(4, 2))
				"^":
					layers["floor"].set_cell(cell, 0, Vector2i(8, 2))
				"v":
					layers["floor"].set_cell(cell, 0, Vector2i(12, 2))
				"~":
					layers["floor"].set_cell(cell, 0, Vector2i(0, 3))
					if (x + y) % 2 == 0:
						lights.append({"pos": Vector2(x * T + 8, y * T + 8), "r": 34.0, "color": Color(1.0, 0.55, 0.25), "flicker": 0.25})
				"X":
					layers["floor"].set_cell(cell, 0, Vector2i(4 + hh % 4, 3))
				"&":
					layers["floor"].set_cell(cell, 0, Vector2i(1, 4) if opened.has(key) else Vector2i(0, 4))
				"@":
					layers["floor"].set_cell(cell, 0, Vector2i(3, 4) if opened.has(key) else Vector2i(2, 4))
				"=":
					layers["floor"].set_cell(cell, 0, Vector2i(7, 4) if opened.has(key) else Vector2i(6, 4))
				"#", "%":
					var m := wall_mask(rows, x, y)
					var base_row: int = L.get("wallA_row", 5) if ch == "#" else L.get("wallB_row", 21)
					if m == 255:
						layers["wall"].set_cell(cell, 0, Vector2i((8 if ch == "#" else 12) + hh % 4, 4))
					else:
						layers["wall"].set_cell(cell, 0, Vector2i(m % 16, base_row + m / 16))
					if lush:
						var hw := hash2(x * 5 + 3, y * 3 + 17)
						if m & 4 == 0 and m & 1 and hw % 100 < 32:
							# algo cuelga de la cara del acantilado
							layers["walldeco"].set_cell(cell, 0, Vector2i(4 + hw % 4, 45))
						elif m & 15 == 15 and hw % 100 < 12:
							# corales, conchas o cristales sobre la superficie
							layers["walldeco"].set_cell(cell, 0, Vector2i(hash2(y + 7, x + 3) % 16, wall_decor_row))
				_:
					if ch >= "1" and ch <= "8":
						layers["floor"].set_cell(cell, 0, Vector2i(7 + int(ch), 3))
			# manchas de suelo con bordes fundidos (rompen las superficies lisas)
			if lush and ch == ".":
				var pk := patch_kind(noise, x, y)
				if pk > 0:
					var pm := 0
					for d in [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]]:
						var xx: int = x + d[1]
						var yy: int = y + d[2]
						if xx < 0 or yy < 0 or xx >= w or yy >= h or is_wall_char(rows[yy][xx]):
							pm |= d[0]
						elif rows[yy][xx] == "." and patch_kind(noise, xx, yy) == pk:
							pm |= d[0]
					layers["patch"].set_cell(cell, 0, Vector2i(pm, int(patch_rows[pk - 1])))
			# detalles sueltos: más al pie de los muros, pocos en el suelo abierto
			if (ch == "." or ch == ",") and not markers.has(row[x]):
				var walls := 0
				for d in [Vector2i(0, -1), Vector2i(1, 0), Vector2i(0, 1), Vector2i(-1, 0)]:
					var q: Vector2i = cell + d
					if q.x >= 0 and q.y >= 0 and q.x < w and q.y < h and is_wall_char(rows[q.y][q.x]):
						walls += 1
				var hd := hash2(x * 3 + 11, y * 7 + 5)
				var pct := (30 if walls > 0 else 7) if rich else (8 if walls > 0 else 0)
				if hd % 100 < pct:
					if lush and hd % 4 == 0:
						# algunas piezas vivas: algas que se mecen, anémonas, burbujeo, plantas que brillan
						layers["detail"].set_cell(cell, 0, Vector2i((hash2(x + 5, y + 9) % 4) * 4, ANIM_DECOR_ROW))
					else:
						layers["detail"].set_cell(cell, 0, Vector2i(hash2(y + 37, x + 91) % 16, decor_row))
			# sombra de las paredes vecinas: arriba, izquierda y derecha
			if not is_wall_char(ch):
				var sb := 0
				if y > 0 and is_wall_char(rows[y - 1][x]):
					sb |= 1
				if x > 0 and is_wall_char(rows[y][x - 1]):
					sb |= 2
				if x < w - 1 and is_wall_char(rows[y][x + 1]):
					sb |= 4
				if sb != 0:
					layers["shadow"].set_cell(cell, 0, Vector2i(sb, L.get("shadow_row", 39)))
	return {"layers": layers, "lights": lights}
