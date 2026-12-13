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
const ANIM_GROUPS := [
	[Vector2i(0, 1), 3.0], [Vector2i(4, 1), 3.0], [Vector2i(8, 1), 7.0], [Vector2i(12, 1), 3.0],
	[Vector2i(0, 2), 8.0], [Vector2i(4, 2), 8.0], [Vector2i(8, 2), 8.0], [Vector2i(12, 2), 8.0],
	[Vector2i(0, 3), 4.0],
]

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
	var skip := {}
	for g in ANIM_GROUPS:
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
	for g in ANIM_GROUPS:
		var base2: Vector2i = g[0]
		src.set_tile_animation_columns(base2, 0)
		src.set_tile_animation_frames_count(base2, 4)
		src.set_tile_animation_speed(base2, g[1])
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


## Devuelve {floor, shadow, wall, front} (TileMapLayer) y la lista de luces de tiles.
static func build(map: Dictionary, opened: Dictionary, map_id: String) -> Dictionary:
	var meta: Dictionary = map["meta"]
	var rows: PackedStringArray = map["rows"]
	var region: String = meta.get("tileset", "luma")
	var ts := tileset_for(region)
	var L: Dictionary = Data.tile_layout
	var layers := {}
	for n in ["floor", "detail", "shadow", "wall", "front"]:
		var l := TileMapLayer.new()
		l.name = n.capitalize()
		l.tile_set = ts
		layers[n] = l
	layers["floor"].z_index = -10
	layers["detail"].z_index = -10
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
					layers["floor"].set_cell(cell, 0, Vector2i(0, 1))
					layers["front"].set_cell(cell, 0, Vector2i(4, 1))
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
				_:
					if ch >= "1" and ch <= "8":
						layers["floor"].set_cell(cell, 0, Vector2i(7 + int(ch), 3))
			# detalles sueltos: más al pie de los muros, pocos en el suelo abierto
			if (ch == "." or ch == ",") and not markers.has(row[x]):
				var walls := 0
				for d in [Vector2i(0, -1), Vector2i(1, 0), Vector2i(0, 1), Vector2i(-1, 0)]:
					var q: Vector2i = cell + d
					if q.x >= 0 and q.y >= 0 and q.x < w and q.y < h and is_wall_char(rows[q.y][q.x]):
						walls += 1
				var hd := hash2(x * 3 + 11, y * 7 + 5)
				var pct := (30 if walls > 0 else 5) if rich else (8 if walls > 0 else 0)
				if hd % 100 < pct:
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
