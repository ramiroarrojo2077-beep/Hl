"""Tilesets procedurales por región para THE DEEP.

Disposición del atlas (16 columnas de 16 px), compartida con el motor vía data/tile_layout.json:
  fila 0: suelo 0-7 | suelo alterno 8-11 | suelo decorado 12-15
  fila 1: pradera de algas (anim 0-3) | capa frontal de algas (anim 4-7) | respiradero (anim 8-11) | cristal (anim 12-15)
  fila 2: corriente → (0-3) ← (4-7) ↑ (8-11) ↓ (12-15)
  fila 3: lava (anim 0-3) | vacío 4-7 | obstáculos 8-15
  fila 4: alga endurecida 0 | tocón 1 | roca agrietada 2 | escombros 3 | sombra 4 | brillo 5 | puerta sónica 6 | puerta abierta 7 |
          pared A llena 8-11 | pared B llena 12-15
  filas 5-20: pared A por máscara de 8 vecinos (0-255)
  filas 21-36: pared B por máscara (0-255)
  fila 37: suelo alterno con bordes fundidos hacia el suelo base, por máscara de 4 vecinos iguales (0-15)
  fila 38: detalles sueltos sobre el suelo (transparentes, 16 por región; ver DECOR)
  fila 39: sombras de pared por lados (bit 1 arriba, 2 izquierda, 4 derecha: 0-7)
  fila 40: decoración sobre la superficie de las paredes (16, transparentes)
  filas 41-42: manchas de suelo A (oscura) y B (clara) por máscara de 4 vecinos, bordes tramados a transparente
  fila 43: pradera variante B (anim 0-3, frente 4-7) | pradera rala de borde (anim 8-11, frente 12-15)
  fila 44: decoración animada: 4 piezas de 4 cuadros (alga que se mece, anémona, burbujeo, planta que brilla)
  fila 45: pradera abierta por el jugador (frente 0, rala 1) | colgantes de la cara de los acantilados 4-7
  filas 46-51: praderas con el ciclo desfasado 1/2/3 cuadros (fila par: A 0-7 y B 8-15; impar: rala 0-7)
"""
import json
import math
import os

from px import Canvas, hexc, shade, mix, hue_shift_dark, dither, rng, ROOT, BAYER4

T = 16
N, E, S, W, NE, SE, SW, NW = 1, 2, 4, 8, 16, 32, 64, 128

REGIONS = {
    "luma": dict(
        floor="sand", floor_c=["#f0dca8", "#e4cc94", "#f8ecc4"], alt_c=["#e8d098", "#d8bc80", "#f0dcac"], alt="ripple",
        deco="shells", wallA="rock", wallA_c=["#8a8aa8", "#6a6a8a", "#4a4a6a", "#b0b0c8"], wallA_extra=["#f08aa0", "#f8b060", "#70d0c0"],
        wallB="reef", wallB_c=["#e06a8a", "#b84a6a", "#7a2a4a", "#f8a0b8"], wallB_extra=["#f8c848", "#58c8b8", "#a878e0"],
        meadow=["#58b858", "#3a8a48", "#88d878"], obstacles=["brain", "fan", "tube", "stag", "boulder", "sponge", "brain2", "fan2"],
        crystal=["#78e8f8", "#3ab0d8", "#d0fcff"], void="#1a3a5a",
    ),
    "bosque": dict(
        floor="moss", floor_c=["#7a9a68", "#6a8a58", "#8aaa78"], alt_c=["#a89870", "#988860", "#b8a880"], alt="pebbles",
        deco="sprouts", wallA="rock", wallA_c=["#6a7a6a", "#4a5a4a", "#2a3a32", "#8a9a7a"], wallA_extra=["#5aa858", "#88c858", "#3a7a3a"],
        wallB="kelpwall", wallB_c=["#3a8a3a", "#2a6a2a", "#1a4a22", "#6ab858"], wallB_extra=["#a8c848", "#c8a838", "#2a5a28"],
        meadow=["#4aa848", "#2a7a38", "#7ad068"], obstacles=["kelpbulb", "mossrock", "sponge", "boulder", "fern", "kelpbulb2", "mossrock2", "fern2"],
        crystal=["#a8f878", "#58c848", "#e8ffd0"], void="#13301e",
    ),
    "cuevas": dict(
        floor="gravel", floor_c=["#5a4a6a", "#4a3a5a", "#6a5a7a"], alt_c=["#4a4058", "#3a3048", "#5a5068"], alt="pebbles",
        deco="glints", wallA="rock", wallA_c=["#6a5a82", "#4a3a62", "#2a2042", "#8a7aa2"], wallA_extra=["#a878e8", "#68d8f0", "#5a4a7a"],
        wallB="crystalrock", wallB_c=["#5a4a7a", "#3a2a5a", "#1e1636", "#7a6a9a"], wallB_extra=["#78e8f8", "#c898f8", "#f8f8ff"],
        meadow=["#5a8a9a", "#3a5a7a", "#7ab0c0"], obstacles=["stalag", "crystal_s", "boulder", "stalag2", "crystal_s2", "mushroom", "boulder2", "mushroom2"],
        crystal=["#88f0ff", "#48a8e8", "#e8ffff"], void="#0e0a1a",
    ),
    "ciudad": dict(
        floor="sand", floor_c=["#c8b890", "#b8a880", "#d8c8a0"], alt_c=["#a8a8a0", "#909088", "#c0c0b8"], alt="slabs",
        deco="mosaic", wallA="bricks", wallA_c=["#a8a090", "#888070", "#585048", "#c8c0b0"], wallA_extra=["#58a888", "#e8b848", "#4a8a78"],
        wallB="rock", wallB_c=["#7a8090", "#5a6070", "#3a4050", "#9aa0b0"], wallB_extra=["#58b8a8", "#a8d8c8", "#4a6a7a"],
        meadow=["#58a888", "#3a7a68", "#88d0b0"], obstacles=["column", "statue", "urn", "block", "column2", "lamp", "urn2", "garden"],
        crystal=["#f8d878", "#d8a838", "#fff8d0"], void="#1a2830",
    ),
    "olvidada": dict(
        floor="plates", floor_c=["#6a7478", "#5a6468", "#7a8488"], alt_c=["#5a6460", "#4a5450", "#6a7470"], alt="grate",
        deco="rust", wallA="metal", wallA_c=["#7a8490", "#5a6470", "#3a4450", "#9aa4b0"], wallA_extra=["#a86838", "#58a878", "#c8c048"],
        wallB="rock", wallB_c=["#5a6470", "#3a4450", "#222a36", "#7a8490"], wallB_extra=["#58a878", "#3a6a58", "#2a3a48"],
        meadow=["#4a8a6a", "#2a5a48", "#6ab090"], obstacles=["crate", "pipe", "console_off", "barrel", "crate2", "debris", "locker", "pipe2"],
        crystal=["#78f8b8", "#38b878", "#d8ffe8"], void="#101820",
    ),
    "borde": dict(
        floor="silt", floor_c=["#344a6a", "#2a3e5c", "#3e5678"], alt_c=["#2e3a58", "#26304a", "#3a4868"], alt="silt",
        deco="snow", wallA="rock", wallA_c=["#4a5a7a", "#34425e", "#1e2840", "#6a7a9a"], wallA_extra=["#58a8e8", "#88c8f8", "#2a3a5a"],
        wallB="tubeworms", wallB_c=["#4a4a6a", "#34344e", "#1e1e32", "#6a6a8a"], wallB_extra=["#e84848", "#f8f0e8", "#a83030"],
        meadow=["#4a6a9a", "#2a4a7a", "#7a9ac8"], obstacles=["glasssponge", "tubeworm", "boulder", "seapen", "glasssponge2", "tubeworm2", "boulder2", "seapen2"],
        crystal=["#58d8f8", "#2888d8", "#d8f8ff"], void="#070e1e",
    ),
    "volcan": dict(
        floor="ash", floor_c=["#4a3a3a", "#3a2c2c", "#5a4848"], alt_c=["#5a4a3a", "#4a3a2c", "#6a5a48"], alt="cracks",
        deco="embers", wallA="basalt", wallA_c=["#5a4a4a", "#3a2e30", "#22181c", "#7a6868"], wallA_extra=["#f86828", "#f8b848", "#a83818"],
        wallB="obsidian", wallB_c=["#3a3048", "#2a2038", "#140e20", "#5a5068"], wallB_extra=["#c868f8", "#f86828", "#8a58c8"],
        meadow=["#8a7a48", "#5a4a28", "#b8a868"], obstacles=["chimney", "sulfur", "boulder", "chimney2", "sulfur2", "boulder2", "obsidian_s", "obsidian_s2"],
        crystal=["#f8a848", "#e85818", "#fff0b0"], void="#1a0808",
    ),
    "fosa": dict(
        floor="silt", floor_c=["#1e2436", "#181c2c", "#262e44"], alt_c=["#1a1e30", "#141826", "#22283c"], alt="silt",
        deco="biolum", wallA="rock", wallA_c=["#2a3248", "#1e2436", "#0e1220", "#3e4862"], wallA_extra=["#48f8d8", "#88a8f8", "#1a2a3a"],
        wallB="biorock", wallB_c=["#262a40", "#1a1e30", "#0a0c18", "#3a3e58"], wallB_extra=["#48f8d8", "#f878e8", "#78a8f8"],
        meadow=["#2a5a7a", "#1a3a5a", "#48a8c8"], obstacles=["biocoral", "boulder", "biocoral2", "seapen", "glasssponge", "boulder2", "biocoral3", "seapen2"],
        crystal=["#48f8d8", "#18b8a8", "#d8fff8"], void="#020408",
    ),
    "pelagia": dict(
        floor="plates", floor_c=["#c8ccd0", "#b0b4bc", "#dcdfe4"], alt_c=["#8a9aa8", "#7a8a98", "#9aaab8"], alt="carpet",
        deco="hazard", wallA="metal", wallA_c=["#9aa8b8", "#7a889a", "#4a5868", "#c0ccd8"], wallA_extra=["#58c8e8", "#e8b848", "#3a98b8"],
        wallB="window", wallB_c=["#7a889a", "#5a687a", "#3a4858", "#a0b0c0"], wallB_extra=["#1a6a9a", "#58b8e8", "#c8f0ff"],
        meadow=["#58a858", "#3a7a48", "#88d078"], obstacles=["crate", "plant", "console", "barrel", "locker", "tank", "bench", "pipe"],
        crystal=["#78e8f8", "#3ab0d8", "#d0fcff"], void="#1a3a5a",
    ),
    "nucleo": dict(
        floor="plates", floor_c=["#2a3448", "#222a3c", "#323e54"], alt_c=["#1e2a3a", "#18222e", "#263446"], alt="circuit",
        deco="lights", wallA="metal", wallA_c=["#3a4a62", "#2a364c", "#161e2e", "#5a6a86"], wallA_extra=["#48f8d8", "#f8d848", "#2898a8"],
        wallB="biorock", wallB_c=["#262a40", "#1a1e30", "#0a0c18", "#3a3e58"], wallB_extra=["#48f8d8", "#f878e8", "#78a8f8"],
        meadow=["#2a5a7a", "#1a3a5a", "#48a8c8"], obstacles=["console", "pipe", "crate", "tank", "console2", "pipe2", "debris", "barrel"],
        crystal=["#48f8d8", "#18b8a8", "#d8fff8"], void="#020408",
    ),
}


class Tile(Canvas):
    def __init__(self):
        super().__init__(T, T)

    def wset(self, x, y, c):
        self.set(int(x) % T, int(y) % T, c)


def cols(lst):
    return [hexc(c) for c in lst]


# ------------------------------------------------------------------ suelos
def floor_tile(kind, palette, seed, detail=None, extra=None):
    r = rng(seed)
    base, dark, light = palette
    t = Tile()
    t.rect(0, 0, T, T, base)
    if kind in ("sand", "moss", "ash", "silt", "gravel"):
        # moteado sutil
        for _ in range({"sand": 10, "moss": 12, "ash": 12, "silt": 8, "gravel": 6}[kind]):
            x, y = r.randrange(T), r.randrange(T)
            t.wset(x, y, dark if r.random() < 0.6 else light)
        if kind == "gravel":
            for _ in range(5):
                x, y = r.randrange(T), r.randrange(T)
                t.wset(x, y, light)
                t.wset(x + 1, y, light)
                t.wset(x, y + 1, dark)
                t.wset(x + 1, y + 1, dark)
        if kind == "moss":
            for _ in range(3):
                x, y = r.randrange(T), r.randrange(T)
                t.wset(x, y, light)
                t.wset(x + 1, y + 1, light)
    elif kind == "ripple":
        for k in range(3):
            y0 = 2 + k * 5 + r.randint(-1, 1)
            ph = r.random() * 6
            for x in range(T):
                y = y0 + round(math.sin(x / 16 * math.tau + ph) * 1.2)
                t.wset(x, y, light)
                t.wset(x, y + 1, dark)
    elif kind == "pebbles":
        for _ in range(4):
            x, y = r.randrange(T), r.randrange(T)
            t.wset(x, y, light)
            t.wset(x + 1, y, light)
            t.wset(x, y + 1, dark)
            t.wset(x + 1, y + 1, dark)
    elif kind == "slabs":
        t.rect(0, 0, T, T, base)
        t.hline(0, 15, 0, dark)
        t.vline(0, 0, 15, dark)
        t.hline(1, 15, 1, light)
        t.vline(1, 1, 15, light)
        if r.random() < 0.5:
            x = r.randint(4, 12)
            t.line(x, 3, x + 2, 9, dark)
            t.line(x + 2, 9, x + 1, 13, dark)
    elif kind == "plates":
        t.hline(0, 15, 0, dark)
        t.vline(0, 0, 15, dark)
        t.hline(1, 15, 1, light)
        t.vline(1, 1, 15, light)
        for (x, y) in [(3, 3), (12, 3), (3, 12), (12, 12)]:
            t.set(x, y, dark)
            t.set(x - 1, y - 1, light)
        for _ in range(4):
            t.set(r.randrange(2, 15), r.randrange(2, 15), shade(base, 0.94))
    elif kind == "grate":
        for y in range(1, T, 3):
            t.hline(1, 14, y, dark)
        t.hline(0, 15, 0, shade(dark, 0.8))
        t.vline(0, 0, 15, shade(dark, 0.8))
    elif kind == "carpet":
        for y in range(T):
            for x in range(T):
                if (x + y) % 4 == 0:
                    t.set(x, y, dark)
        t.hline(0, 15, 0, light)
    elif kind == "cracks":
        x, y = r.randrange(T), r.randrange(T)
        for _ in range(9):
            t.wset(x, y, dark)
            x += r.choice([-1, 0, 1])
            y += r.choice([0, 1])
        for _ in range(6):
            t.wset(r.randrange(T), r.randrange(T), light)
    elif kind == "circuit":
        t.hline(0, 15, 8, dark)
        t.vline(8, 0, 15, dark)
        t.set(8, 8, light)
        t.hline(2, 5, 3, light)
        t.vline(12, 10, 14, light)
    # detalles decorativos
    if detail and extra:
        draw_floor_detail(t, detail, r, extra, base, dark, light)
    return t


def draw_floor_detail(t, detail, r, extra, base, dark, light):
    e0, e1, e2 = extra
    x, y = r.randint(3, 11), r.randint(3, 11)
    if detail == "shells":
        k = r.randrange(3)
        if k == 0:  # concha
            t.ellipse(x + 1, y + 1, 2.5, 2, e0)
            t.hline(x - 1, x + 3, y + 2, shade(e0, 0.7))
            t.set(x, y, shade(e0, 1.3))
            t.set(x + 1, y + 3, dark)
        elif k == 1:  # estrella
            for (dx, dy) in [(0, -2), (0, -1), (-2, 0), (-1, 0), (1, 0), (2, 0), (-1, 1), (1, 1), (-2, 2), (2, 2), (0, 0)]:
                t.set(x + dx, y + dy, e1)
            t.set(x, y, shade(e1, 1.3))
        else:  # piedritas
            for _ in range(3):
                px, py = x + r.randint(-3, 3), y + r.randint(-3, 3)
                t.set(px, py, shade(base, 0.75))
                t.set(px + 1, py, shade(base, 0.85))
    elif detail == "sprouts":
        for _ in range(2):
            px, py = x + r.randint(-3, 3), y + r.randint(-2, 3)
            t.vline(px, py - 2, py, e0)
            t.set(px - 1, py - 2, e1)
            t.set(px + 1, py - 1, e1)
    elif detail == "glints":
        t.set(x, y, e1)
        t.set(x + 1, y, shade(e1, 0.6))
        t.set(x, y - 1, shade(e1, 0.6))
        t.set(x + 4, y + 3, e0)
    elif detail == "mosaic":
        for yy in range(T):
            for xx in range(T):
                d = abs(xx - 7.5) + abs(yy - 7.5)
                if 5 < d < 7:
                    t.set(xx, yy, e0)
                elif d < 2:
                    t.set(xx, yy, e1)
    elif detail == "rust":
        for _ in range(7):
            t.set(x + r.randint(-3, 3), y + r.randint(-3, 3), e0)
    elif detail == "snow":
        for _ in range(4):
            t.set(r.randrange(T), r.randrange(T), shade(light, 1.3))
    elif detail == "embers":
        for _ in range(3):
            px, py = r.randrange(1, 15), r.randrange(1, 15)
            t.set(px, py, e0)
            t.set(px + 1, py, e2)
    elif detail == "biolum":
        for _ in range(3):
            t.set(r.randrange(T), r.randrange(T), e0 if r.random() < 0.6 else e1)
    elif detail == "hazard":
        for xx in range(T):
            for yy in range(12, 16):
                t.set(xx, yy, e1 if ((xx + yy) // 2) % 2 == 0 else hexc("#303030"))
    elif detail == "lights":
        t.rect(6, 6, 4, 4, shade(base, 0.7))
        t.rect(7, 7, 2, 2, e0)


# ------------------------------------------------------------------ texturas continuas de pared
_COBBLE = {}


def cobble_cells(seed, nx=2, ny=3, wrap=T, squash=1.25):
    """Celdas de Voronoi repetibles cada 16 px (las piedras siguen de un tile al siguiente).

    Devuelve (cell[y][x], edge[y][x], light[y][x], shadow[y][x]): número de piedra, grieta,
    borde iluminado (arriba/izquierda de la piedra) y borde en sombra (abajo/derecha).
    """
    key = (seed, nx, ny, squash)
    if key in _COBBLE:
        return _COBBLE[key]
    r = rng(seed)
    pts = []
    for j in range(ny):
        for i in range(nx):
            pts.append(((i + 0.2 + r.random() * 0.6) * wrap / nx, (j + 0.2 + r.random() * 0.6) * wrap / ny))
    cell = [[0] * T for _ in range(T)]
    edge = [[False] * T for _ in range(T)]
    for y in range(T):
        for x in range(T):
            ds = []
            for k, (px_, py_) in enumerate(pts):
                dx = min(abs(x + 0.5 - px_), wrap - abs(x + 0.5 - px_))
                dy = min(abs(y + 0.5 - py_), wrap - abs(y + 0.5 - py_)) * squash
                ds.append((dx * dx + dy * dy, k))
            ds.sort()
            cell[y][x] = ds[0][1]
            edge[y][x] = math.sqrt(ds[1][0]) - math.sqrt(ds[0][0]) < 1.1
    light = [[False] * T for _ in range(T)]
    shadow = [[False] * T for _ in range(T)]
    for y in range(T):
        for x in range(T):
            if edge[y][x]:
                continue
            if edge[(y - 1) % T][x] or edge[y][(x - 1) % T]:
                light[y][x] = True
            elif edge[(y + 1) % T][x] or edge[y][(x + 1) % T]:
                shadow[y][x] = True
    _COBBLE[key] = (cell, edge, light, shadow)
    return _COBBLE[key]


def paint_cobble(t, top, mid, seed, tones=(0.95, 1.0, 1.05, 0.92, 1.02, 0.98, 1.04, 0.96, 1.0), crack=None,
                 nx=2, ny=3, squash=1.25):
    cell, edge, light, shadow = cobble_cells(seed, nx, ny, squash=squash)
    crack = crack or shade(mid, 0.9)
    for y in range(T):
        for x in range(T):
            if edge[y][x]:
                t.set(x, y, crack)
                continue
            c = shade(top, tones[cell[y][x] % len(tones)])
            if light[y][x]:
                c = shade(c, 1.12)
            elif shadow[y][x]:
                c = mix(c, mid, 0.55)
            t.set(x, y, c)


# ------------------------------------------------------------------ paredes autotile
def wall_tile(style, palette, extra, mask, seed):
    top, mid, dark, hi = palette
    r = rng(seed * 977 + mask)
    t = Tile()
    n = mask & N
    e = mask & E
    s = mask & S
    w = mask & W
    face = 0 if s else 8  # altura de la cara frontal (acantilado en 3/4)
    # superficie superior
    for y in range(T):
        for x in range(T):
            t.set(x, y, top)
    texture_top(t, style, palette, extra, r, mask)
    # cara frontal (vista 3/4)
    if face:
        fy = T - face
        for y in range(fy, T):
            for x in range(T):
                c = mix(mid, dark, 0.22) if y < T - 2 else dark
                if y in (fy + 1, fy + 2):
                    c = mid                      # luz que baja por la cara
                if y == T - 3 and dither(x, y, 0.5):
                    c = dark                     # base en sombra, tramada
                if style in ("bricks",):
                    c = mid if (y - fy) % 3 else dark
                t.set(x, y, c)
        texture_face(t, style, palette, extra, r, fy)
        t.hline(0, 15, fy, hi if style not in ("kelpwall",) else shade(top, 1.15))
        t.hline(0, 15, fy - 1, shade(top, 0.92))
        t.hline(0, 15, T - 1, hexc("#101018"))
    # bordes
    OUTC = hexc("#101018")
    if not n:
        t.hline(0, 15, 0, OUTC)
        t.hline(0, 15, 1, hi)
    if not w:
        t.vline(0, 0, 15, OUTC)
        t.vline(1, 1 if not n else 0, 15 - (1 if face else 0), shade(top, 1.06))
    if not e:
        t.vline(15, 0, 15, OUTC)
        t.vline(14, 1 if not n else 0, 15 - (1 if face else 0), shade(top, 0.82))
    # esquinas exteriores redondeadas
    clear = (0, 0, 0, 0)
    if not n and not w:
        t.px[0, 0] = clear
        t.px[1, 0] = clear
        t.px[0, 1] = clear
        t.px[1, 1] = OUTC
    if not n and not e:
        t.px[15, 0] = clear
        t.px[14, 0] = clear
        t.px[15, 1] = clear
        t.px[14, 1] = OUTC
    if not s and not w:
        t.px[0, 15] = clear
        t.px[0, 14] = clear
        t.px[1, 15] = clear
        t.px[1, 14] = OUTC
    if not s and not e:
        t.px[15, 15] = clear
        t.px[15, 14] = clear
        t.px[14, 15] = clear
        t.px[14, 14] = OUTC
    # esquinas interiores (vecinos ortogonales sólidos, diagonal libre)
    if n and w and not (mask & NW):
        t.px[0, 0] = OUTC
        t.px[1, 0] = OUTC
        t.px[0, 1] = OUTC
    if n and e and not (mask & NE):
        t.px[15, 0] = OUTC
        t.px[14, 0] = OUTC
        t.px[15, 1] = OUTC
    if s and w and not (mask & SW):
        # la cara del vecino inferior-izquierdo se ve: pequeño escalón
        t.px[0, 15] = mid
        t.px[0, 14] = OUTC
    if s and e and not (mask & SE):
        t.px[15, 15] = mid
        t.px[15, 14] = OUTC
    return t


def texture_top(t, style, palette, extra, r, mask):
    top, mid, dark, hi = palette
    e0, e1, e2 = extra
    if style == "rock":
        # piedras encastradas que siguen de un tile a otro, con su borde de luz y de sombra
        paint_cobble(t, top, mid, 4242, tones=(0.97, 1.03, 1.0, 0.95, 1.05, 0.99), crack=mix(top, mid, 0.6))
        if r.random() < 0.5:
            x, y = r.randrange(2, 13), r.randrange(2, 9)
            c = e0 if r.random() < 0.5 else e1
            t.ellipse(x + 1, y + 1, 1.6, 1.3, c)
            t.set(x, y + 1, shade(c, 1.3))
            t.set(x + 2, y + 2, shade(c, 0.7))
    elif style == "reef":
        # cabezas de coral redondeadas: celdas con luz arriba y surcos oscuros entre ellas
        paint_cobble(t, top, mid, 777, tones=(1.0, 0.92, 1.07, 0.96, 1.03, 0.9, 1.05), crack=mix(mid, dark, 0.3),
                     nx=4, ny=4, squash=1.0)
        cell, edge, light, shadow = cobble_cells(777, 4, 4, squash=1.0)
        for _ in range(5):
            x, y = r.randrange(T), r.randrange(T)
            if not edge[y][x]:
                c = [e0, e1, e2, hi][r.randrange(4)]
                t.set(x, y, c)
                t.set(x, (y + 1) % T, shade(c, 0.7))
        for y in range(1, T, 3):
            for x in range((y // 3) % 2, T, 4):
                if not edge[y][x] and not light[y][x]:
                    t.set(x, y, shade(top, 0.86))   # pólipos
    elif style == "kelpwall":
        for x in range(0, T, 3):
            off = r.randrange(3)
            for y in range(T):
                if (y + off) % 5 != 0:
                    t.set(x + (1 if (y // 4) % 2 else 0), y, mid)
            t.set(x, r.randrange(T), e0)
        for _ in range(5):
            t.set(r.randrange(T), r.randrange(T), hi)
    elif style == "crystalrock":
        texture_top(t, "rock", palette, extra, r, mask)
        if r.random() < 0.7:
            x, y = r.randrange(3, 12), r.randrange(3, 10)
            t.poly([(x, y + 4), (x + 2, y), (x + 4, y + 4)], e0)
            t.vline(x + 2, y + 1, y + 3, e2)
    elif style == "bricks":
        for y in range(T):
            row = y // 4
            for x in range(T):
                if y % 4 == 0 or (x + (4 if row % 2 else 0)) % 8 == 0:
                    t.set(x, y, mid)
                elif y % 4 == 1:
                    t.set(x, y, shade(top, 1.08))       # canto superior iluminado
                elif y % 4 == 3:
                    t.set(x, y, mix(top, mid, 0.4))     # canto inferior en sombra
        for _ in range(3):
            t.set(r.randrange(T), r.randrange(T), e0)
        if r.random() < 0.3:
            x = r.randrange(2, 13)
            t.vline(x, 3, 9, e0)
            t.set(x + 1, 5, e0)
    elif style == "metal":
        t.hline(0, 15, 7, mid)
        t.hline(0, 15, 8, hi)
        for (x, y) in [(2, 2), (13, 2), (2, 12), (13, 12)]:
            t.set(x, y, mid)
        if r.random() < 0.25:
            t.rect(5, 2, 6, 3, e0)
            t.hline(5, 10, 2, shade(e0, 1.3))
    elif style == "basalt":
        for y in range(T):
            for x in range(T):
                if (x + (y // 4) * 2) % 6 == 0 or y % 4 == 0 and (x // 6) % 2 == 0:
                    t.set(x, y, mid)
        if r.random() < 0.6:
            x, y = r.randrange(T), r.randrange(T)
            for _ in range(6):
                t.wset(x, y, e0)
                x += r.choice([-1, 1, 0])
                y += 1
    elif style == "obsidian":
        for _ in range(4):
            x, y = r.randrange(T), r.randrange(T)
            t.line(x, y, x + 3, y + 2, hi)
        for _ in range(2):
            t.set(r.randrange(T), r.randrange(T), e0)
    elif style == "tubeworms":
        texture_top(t, "rock", palette, extra, r, mask)
        for _ in range(4):
            x, y = r.randrange(1, 15), r.randrange(1, 14)
            t.vline(x, y, y + 2, e1)
            t.set(x, y, e0)
    elif style == "biorock":
        texture_top(t, "rock", palette, extra, r, mask)
        for _ in range(4):
            c = [e0, e1, e2][r.randrange(3)]
            t.set(r.randrange(T), r.randrange(T), c)
    elif style == "window":
        texture_top(t, "metal", palette, extra, r, mask)


def texture_face(t, style, palette, extra, r, fy):
    top, mid, dark, hi = palette
    e0, e1, e2 = extra
    if style in ("rock", "crystalrock", "tubeworms", "biorock", "basalt"):
        # vetas verticales con canto de luz y una línea de estrato
        for _ in range(3):
            x = r.randrange(1, T - 1)
            y0 = fy + 2 + r.randrange(2)
            t.vline(x, y0, T - 3, dark)
            t.vline(x + 1, y0, T - 4, shade(mid, 1.12))
        sy = fy + 4
        for x in range(T):
            if (x + r.randrange(3)) % 7 != 0:
                t.set(x, sy, mix(mid, dark, 0.5))
        if style == "crystalrock" and r.random() < 0.6:
            x = r.randrange(2, 13)
            t.vline(x, fy + 2, fy + 4, e0)
        if style == "biorock":
            t.set(r.randrange(T), fy + 2, e0)
        if style == "basalt":
            for x in range(0, T, 4):
                t.vline(x, fy + 1, T - 2, dark)
    elif style == "reef":
        for _ in range(4):
            x = r.randrange(T)
            c = [e0, e1, e2][r.randrange(3)]
            t.vline(x, fy + 1, fy + 3, c)
    elif style == "kelpwall":
        for x in range(0, T, 2):
            t.vline(x, fy + 1, T - 2, dark)
    elif style == "metal":
        t.rect(0, fy + 1, T, T - fy - 2, mid)
        for x in (0, 8):
            t.vline(x, fy + 1, T - 2, dark)
        t.set(4, fy + 3, e0)
    elif style == "window":
        t.rect(1, fy + 1, 14, T - fy - 2, e0)
        t.hline(1, 14, fy + 1, e1)
        t.set(3, fy + 2, e2)
        t.set(10, fy + 3, e2)
        t.vline(8, fy + 1, T - 2, mid)
    elif style == "obsidian":
        t.line(2, fy + 1, 5, T - 2, hi)


# ------------------------------------------------------------------ animados y objetos
def meadow_tiles(palette, base_floor, frames=4):
    """Devuelve (base[4], frente[4]) de la pradera de algas."""
    g, gd, gl = palette
    bases, fronts = [], []
    blades = [(2, 11), (5, 13), (8, 10), (11, 12), (14, 11), (4, 8), (10, 7), (13, 8)]
    for f in range(frames):
        b = base_floor.copy()
        fr = Tile()
        sway = [0, 1, 0, -1][f]
        for i, (x, h) in enumerate(blades):
            col = g if i % 2 == 0 else gd
            top = T - h
            for y in range(top, T):
                k = (T - y) / h
                dx = round(sway * k * (1 if i % 2 else 0.6) + (k * k * (1 if i % 3 else -1)))
                b.set(x + dx, y, col)
                if y > T - 7:
                    fr.set(x + dx, y, col)
            b.set(x + round(sway * (1 if i % 2 else 0.6)), top, gl)
        bases.append(b)
        fronts.append(fr)
    return bases, fronts


def current_tiles(base_floor, direction, color):
    out = []
    streaks = [(1, 3, 5), (7, 8, 4), (3, 12, 6), (10, 1, 3), (12, 13, 4)]
    for f in range(4):
        t = base_floor.copy()
        for (sx, sy, ln) in streaks:
            for k in range(ln):
                off = f * 4
                if direction == "R":
                    x, y = sx + k + off, sy
                elif direction == "L":
                    x, y = sx - k - off, sy
                elif direction == "U":
                    x, y = sy, sx - k - off
                else:
                    x, y = sy, sx + k + off
                c = color if k > 0 else shade(color, 1.3)
                t.wset(x, y, c)
        # pequeñas flechas guía
        out.append(t)
    return out


def vent_tiles(base_floor, rock):
    out = []
    for f in range(4):
        t = base_floor.copy()
        t.ellipse(8, 11, 5, 3, shade(rock, 0.6))
        t.ellipse(8, 10.5, 4, 2, shade(rock, 0.35))
        for k, (bx, ph) in enumerate([(6, 0), (9, 2), (8, 5)]):
            y = 10 - ((f * 3 + ph * 2) % 11)
            r = 1 if y > 5 else 1.5
            t.ellipse(bx + (1 if (f + k) % 2 else 0), y, r, r, hexc("#d8f8ff"), fill=False)
            t.set(bx, y, hexc("#ffffff"))
        out.append(t)
    return out


def crystal_tiles(base_floor, palette):
    c0, c1, c2 = palette
    out = []
    for f in range(4):
        t = base_floor.copy()
        glow = [0.0, 0.3, 0.6, 0.3][f]
        for (x, y, h, w) in [(4, 14, 9, 3), (8, 15, 12, 4), (12, 14, 7, 3)]:
            pts = [(x - w / 2, y), (x - w / 2, y - h + 2), (x, y - h), (x + w / 2, y - h + 2), (x + w / 2, y)]
            t.poly(pts, c1)
            t.vline(int(x), y - h + 1, y - 1, mix(c0, c2, glow))
            t.set(int(x - 1), y - h + 3, c2)
        t.outline(hexc("#101828"))
        out.append(t)
    return out


def lava_tiles():
    out = []
    for f in range(4):
        t = Tile()
        for y in range(T):
            for x in range(T):
                v = math.sin((x + f * 2) * 0.7) + math.cos((y - f) * 0.8) + math.sin((x + y) * 0.4 + f)
                if v > 1.2:
                    c = hexc("#fff0a0")
                elif v > 0.3:
                    c = hexc("#f8a830")
                elif v > -0.8:
                    c = hexc("#e85818")
                else:
                    c = hexc("#a82810")
                t.set(x, y, c)
        for (x, y) in [(3, 4), (10, 9), (6, 13)]:
            t.rect(x, y, 3, 2, hexc("#3a1810"))
            t.hline(x, x + 2, y, hexc("#5a2a18"))
        out.append(t)
    return out


def void_tiles(color, seed):
    out = []
    for v in range(4):
        r = rng(seed + v)
        t = Tile()
        base = hexc(color)
        t.rect(0, 0, T, T, base)
        for _ in range(3):
            t.set(r.randrange(T), r.randrange(T), shade(base, 1.6))
        out.append(t)
    return out


def obstacle(kind, region, base_floor, seed):
    """Obstáculos sólidos de un tile con volumen 3/4."""
    r = rng(seed)
    p = REGIONS[region]
    t = base_floor.copy()
    o = Tile()
    ex = cols(p["wallA_extra"]) + cols(p["wallB_extra"])
    wa = cols(p["wallA_c"])
    k = kind.rstrip("23")
    alt = kind[-1] in "23"
    OUTC = hexc("#101018")
    if k == "brain":
        c = ex[1] if not alt else ex[4]
        o.ellipse(8, 9, 6.5, 5.5, c)
        for y in range(4, 15):
            for x in range(1, 15):
                if o.opaque(x, y) and ((x + (y // 2) * 2) % 4 == 0):
                    o.set(x, y, shade(c, 0.75))
        o.hline(5, 10, 4, shade(c, 1.3))
    elif k == "fan":
        c = ex[0] if not alt else ex[5]
        for a in range(-60, 61, 12):
            rad = math.radians(a - 90)
            o.line(8, 14, 8 + math.cos(rad) * 7, 14 + math.sin(rad) * 11, c)
        o.ellipse(8, 7, 5, 5, None)
        for y in range(2, 14, 3):
            for x in range(2, 15):
                if o.opaque(x, y):
                    o.set(x, y, shade(c, 1.2))
        o.vline(8, 11, 15, shade(c, 0.6))
    elif k == "tube":
        c = ex[2]
        for (x, h) in [(4, 10), (8, 13), (12, 8), (6, 7)]:
            o.rect(x - 1, 15 - h, 3, h, c)
            o.hline(x - 1, x + 1, 15 - h, shade(c, 0.5))
            o.set(x, 15 - h, shade(c, 0.3))
            o.vline(x - 1, 16 - h, 14, shade(c, 1.25))
    elif k == "stag":
        c = ex[0]
        o.line(8, 15, 8, 6, c)
        o.line(8, 11, 3, 5, c)
        o.line(8, 9, 13, 3, c)
        o.line(5, 8, 4, 2, c)
        o.line(11, 6, 13, 9, c)
        for (x, y) in [(8, 5), (3, 4), (13, 2), (4, 1)]:
            o.set(x, y, shade(c, 1.35))
    elif k in ("boulder", "mossrock"):
        c = wa[0] if k == "boulder" else hexc("#6a7a5a")
        o.ellipse(8, 10, 6.5 if not alt else 5, 5 if not alt else 4, c)
        o.ellipse(7, 8.5, 4, 2.5, shade(c, 1.15))
        o.hline(3, 12, 14, shade(c, 0.6))
        if k == "mossrock":
            o.hline(4, 11, 5, hexc("#78c058"))
            o.set(6, 6, hexc("#58a048"))
    elif k == "sponge":
        c = ex[1] if region != "bosque" else hexc("#d8a838")
        o.rect(4, 4, 8, 11, c)
        o.ellipse(8, 4, 4, 2, shade(c, 0.5))
        for y in range(6, 14, 3):
            o.set(6, y, shade(c, 0.75))
            o.set(10, y + 1, shade(c, 0.75))
        o.vline(4, 4, 14, shade(c, 1.2))
    elif k in ("kelpbulb",):
        c = hexc("#5a9a3a")
        o.vline(8, 4, 15, shade(c, 0.7))
        o.ellipse(8, 5, 3, 3, hexc("#c8a838") if not alt else hexc("#a8c848"))
        o.set(7, 4, hexc("#f8e8a0"))
        o.line(8, 10, 4, 7, c)
        o.line(8, 12, 12, 9, c)
    elif k == "fern":
        c = hexc("#58b858") if not alt else hexc("#88c848")
        for i, a in enumerate(range(-70, 71, 28)):
            rad = math.radians(a - 90)
            o.line(8, 15, 8 + math.cos(rad) * 7, 15 + math.sin(rad) * 12, c if i % 2 else shade(c, 0.75))
    elif k == "stalag":
        c = wa[0]
        o.poly([(3, 15), (8, 1 if not alt else 5), (13, 15)], c)
        o.line(8, 2 if not alt else 6, 5, 14, shade(c, 1.2))
        o.line(9, 4, 11, 14, shade(c, 0.7))
    elif k == "crystal_s":
        c = cols(p["crystal"])
        o.poly([(5, 15), (5, 6), (7, 3), (9, 6), (9, 15)], c[1])
        o.poly([(9, 15), (10, 9), (12, 7), (13, 10), (13, 15)], c[0])
        o.vline(7, 4, 13, c[2])
    elif k == "mushroom":
        c = hexc("#58d0c8") if not alt else hexc("#c878e0")
        o.rect(7, 9, 2, 6, hexc("#d8d0c0"))
        o.ellipse(8, 8, 6, 3.5, c)
        o.set(5, 7, shade(c, 1.4))
        o.set(10, 7, shade(c, 1.4))
    elif k == "column":
        c = wa[3]
        h = 13 if not alt else 8
        o.rect(4, 15 - h, 8, h, c)
        for x in (6, 9):
            o.vline(x, 16 - h, 14, wa[1])
        o.rect(3, 15 - h, 10, 2, wa[0])
        if alt:
            o.poly([(4, 15 - h), (8, 15 - h - 3), (11, 15 - h)], c)
    elif k == "statue":
        c = wa[0]
        o.rect(4, 11, 8, 4, wa[1])
        o.ellipse(8, 7, 4, 5, c)
        o.set(6, 6, wa[2])
        o.set(9, 6, wa[2])
        o.hline(6, 9, 9, wa[2])
        o.hline(4, 11, 2, ex[1])
    elif k == "urn":
        c = hexc("#c87848") if not alt else hexc("#58a8a0")
        o.ellipse(8, 10, 4.5, 4.5, c)
        o.rect(6, 3, 4, 4, c)
        o.hline(5, 10, 3, shade(c, 0.6))
        o.hline(4, 11, 10, shade(c, 1.3))
    elif k == "block":
        o.rect(2, 5, 12, 10, wa[0])
        o.rect(2, 5, 12, 4, wa[3])
        o.hline(4, 11, 11, wa[2])
        o.set(7, 7, ex[0])
    elif k == "lamp":
        o.rect(7, 6, 2, 9, wa[1])
        o.ellipse(8, 5, 3, 3, hexc("#f8e8a0"))
        o.set(7, 4, hexc("#ffffff"))
    elif k == "garden":
        o.rect(2, 9, 12, 6, wa[1])
        o.hline(2, 13, 9, wa[3])
        for x in range(3, 13, 2):
            o.vline(x, 4 + (x % 3), 8, hexc("#58c878"))
            o.set(x, 3 + (x % 3), hexc("#f8a8c8"))
    elif k in ("crate",):
        c = hexc("#b88850") if region == "pelagia" else hexc("#7a6040")
        o.rect(2, 4, 12, 11, c)
        o.rect(2, 4, 12, 3, shade(c, 1.2))
        o.line(3, 8, 12, 14, shade(c, 0.7))
        o.hline(2, 13, 8, shade(c, 0.7))
    elif k in ("pipe",):
        c = wa[0]
        o.rect(0, 7, 16, 6, c)
        o.hline(0, 15, 7, shade(c, 1.3))
        o.hline(0, 15, 12, shade(c, 0.6))
        o.rect(6, 6, 3, 8, wa[1])
    elif k in ("console", "console_off"):
        o.rect(2, 5, 12, 10, wa[1])
        o.rect(2, 3, 12, 4, wa[0])
        scr = hexc("#2a3a48") if k == "console_off" else hexc("#48d8e8")
        o.rect(4, 4, 8, 2, scr)
        for x in range(4, 12, 3):
            o.set(x, 9, ex[1] if k != "console_off" else wa[2])
            o.set(x + 1, 11, ex[0] if k != "console_off" else wa[2])
    elif k == "barrel":
        c = hexc("#3a78a8") if region == "pelagia" else hexc("#8a5a38")
        o.rect(4, 4, 8, 11, c)
        o.ellipse(8, 4, 4, 1.6, shade(c, 1.3))
        o.hline(4, 11, 8, shade(c, 0.6))
        o.hline(4, 11, 12, shade(c, 0.6))
    elif k == "debris":
        o.poly([(2, 15), (5, 8), (9, 12), (13, 7), (14, 15)], wa[1])
        o.line(5, 8, 9, 12, wa[3])
    elif k == "locker":
        o.rect(3, 1, 10, 14, wa[0])
        o.vline(8, 2, 14, wa[2])
        o.hline(4, 7, 4, wa[2])
        o.hline(9, 12, 4, wa[2])
    elif k == "plant":
        o.rect(5, 11, 6, 4, hexc("#c87848"))
        for a in range(-60, 61, 30):
            rad = math.radians(a - 90)
            o.line(8, 11, 8 + math.cos(rad) * 6, 11 + math.sin(rad) * 9, hexc("#58b858"))
    elif k == "tank":
        o.rect(4, 2, 8, 13, hexc("#58b8e8"))
        o.rect(4, 2, 8, 2, wa[0])
        o.rect(4, 13, 8, 2, wa[0])
        o.set(6, 8, hexc("#ffffff"))
        o.set(9, 6, hexc("#f8a848"))
    elif k == "bench":
        o.rect(1, 8, 14, 4, hexc("#a87848"))
        o.hline(1, 14, 8, hexc("#c89868"))
        o.vline(2, 12, 14, wa[1])
        o.vline(13, 12, 14, wa[1])
    elif k == "glasssponge":
        c = hexc("#d8e8f8")
        o.ellipse(8, 9, 3.5 if not alt else 2.5, 6, c, fill=False)
        o.vline(8, 4, 15, shade(c, 0.7))
        o.hline(5, 11, 3, c)
    elif k == "tubeworm":
        for x in (5, 8, 11):
            o.vline(x, 6 + (x % 3), 15, hexc("#f0e8e0"))
            o.ellipse(x, 5 + (x % 3), 1.5, 1.5, hexc("#e84848"))
    elif k == "seapen":
        c = hexc("#f8a868") if not alt else hexc("#a8d8f8")
        o.vline(8, 2, 15, shade(c, 0.6))
        for y in range(3, 11, 2):
            o.hline(6, 10, y, c)
    elif k == "chimney":
        c = wa[0]
        o.poly([(3, 15), (5, 3), (11, 3), (13, 15)], c)
        o.rect(5, 2, 6, 2, wa[2])
        o.rect(6, 2, 4, 1, hexc("#f86828"))
        o.vline(6, 5, 14, shade(c, 1.2))
    elif k == "sulfur":
        o.ellipse(8, 11, 6, 3.5, hexc("#d8c838"))
        o.ellipse(7, 10, 3, 1.5, hexc("#f8f078"))
    elif k == "obsidian_s":
        o.poly([(4, 15), (6, 5), (9, 2), (12, 15)], hexc("#3a3048"))
        o.line(7, 5, 9, 13, hexc("#8a78a8"))
    elif k == "biocoral":
        c = ex[0] if not alt else ex[1]
        for (x0, y1) in [(4, 4), (8, 2), (12, 5)]:
            o.line(8, 15, x0, y1, hexc("#2a3a5a"))
            o.ellipse(x0, y1, 1.5, 1.5, c)
    # sombra en el suelo + contorno
    o.outline(OUTC)
    t.ellipse(8, 14.5, 6, 1.5, (0, 0, 0, 70))
    t.blit(o, 0, 0)
    return t


def special_tiles(region, base_floor):
    p = REGIONS[region]
    out = []
    # alga endurecida
    t = base_floor.copy()
    o = Tile()
    for i, x in enumerate([2, 5, 8, 11, 14, 4, 10]):
        c = hexc("#2a5a2a") if i % 2 else hexc("#3a7a2a")
        o.vline(x, 1 + (i % 3), 15, c)
        o.vline(x + 1, 3 + (i % 2), 15, shade(c, 0.7))
    o.line(1, 6, 15, 9, hexc("#5a8a2a"))
    o.line(1, 11, 15, 5, hexc("#4a7a22"))
    o.set(6, 2, hexc("#c8d848"))
    o.set(12, 3, hexc("#c8d848"))
    o.outline(hexc("#0a1a0a"))
    t.blit(o, 0, 0)
    out.append(t)
    # tocón
    t = base_floor.copy()
    for x in (4, 8, 11):
        t.rect(x, 12, 2, 3, hexc("#2a5a2a"))
        t.set(x, 12, hexc("#88b848"))
    out.append(t)
    # roca agrietada
    t = base_floor.copy()
    o = Tile()
    rc = cols(p["wallA_c"])
    o.ellipse(8, 9, 7, 6, rc[0])
    o.ellipse(7, 7, 4.5, 3, rc[3])
    o.line(8, 3, 6, 8, rc[2])
    o.line(6, 8, 9, 11, rc[2])
    o.line(9, 11, 7, 14, rc[2])
    o.line(6, 8, 3, 9, rc[2])
    o.outline(hexc("#101018"))
    t.blit(o, 0, 0)
    out.append(t)
    # escombros
    t = base_floor.copy()
    for (x, y) in [(3, 11), (9, 12), (12, 9), (6, 7)]:
        t.rect(x, y, 2, 2, rc[1])
        t.set(x, y, rc[3])
    out.append(t)
    # sombra (bajo paredes)
    t = Tile()
    for y in range(4):
        for x in range(T):
            if y < 2 or dither(x, y, 0.5):
                t.set(x, y, (0, 0, 16, 70 if y < 2 else 50))
    out.append(t)
    # brillo
    t = Tile()
    t.ellipse(8, 8, 6, 6, (255, 255, 220, 40))
    out.append(t)
    # puerta sónica cerrada / abierta
    rc2 = cols(p["wallA_c"])
    for opened in (False, True):
        t = base_floor.copy()
        if not opened:
            t.rect(0, 0, T, T, rc2[1])
            t.rect(1, 1, 14, 14, rc2[0])
            for k, rr in enumerate([5.5, 3.5, 1.5]):
                t.ellipse(8, 8, rr, rr, hexc("#58e8d8") if k != 1 else rc2[0], fill=(k == 2))
            t.ellipse(8, 8, 5.5, 5.5, hexc("#58e8d8"), fill=False)
            t.ellipse(8, 8, 3.5, 3.5, hexc("#3aa8b8"), fill=False)
            t.rect(7, 7, 2, 2, hexc("#d8fff8"))
            t.hline(0, 15, 15, hexc("#101018"))
        else:
            t.hline(0, 15, 0, rc2[1])
            t.hline(0, 15, 15, rc2[1])
            for x in range(0, T, 4):
                t.set(x, 1, hexc("#58e8d8"))
        out.append(t)
    return out


# ------------------------------------------------------------------ transiciones y sombras
# suelos «naturales» que se funden con el base; los construidos (rejilla, alfombra…) mantienen el borde
BLEND_KINDS = ("ripple", "pebbles", "cracks", "slabs", "silt", "sand", "moss", "ash", "gravel")


def edge_dist(x, y, mask, width, jx=0.0, jy=0.0):
    """Distancia de (x,y) al borde libre más cercano, con las esquinas libres redondeadas.

    Con dos bordes libres que se tocan (p. ej. N y O) la distancia es radial desde la esquina
    interior del fundido: la mancha termina en curva y no en ángulo recto.
    """
    dn = y + jx if not mask & N else 99
    ds = T - 1 - y - jx if not mask & S else 99
    dw = x - jy if not mask & W else 99
    de = T - 1 - x + jy if not mask & E else 99
    d = min(dn, ds, dw, de)
    for a, b in ((dn, dw), (dn, de), (ds, dw), (ds, de)):
        if a < width and b < width:
            d = min(d, width - math.hypot(width - a, width - b))
    return d


def blend_edges(top, base, mask, width=4):
    """'top' con los bordes que NO tocan a otro igual fundidos hacia 'base' (tramado ordenado)."""
    t = Tile()
    if mask == 0:
        width = 6   # casilla suelta: mancha redonda
    for y in range(T):
        for x in range(T):
            d = edge_dist(x, y, mask, width)
            k = 1.0 - d / width if d < width else 0.0
            use_base = (BAYER4[y % 4][x % 4] + 0.5) / 16.0 < k
            t.set(x, y, base.get(x, y) if use_base else top.get(x, y))
    return t


def wall_shadow(bits):
    """Sombra proyectada por paredes vecinas: arriba (1), izquierda (2), derecha (4)."""
    t = Tile()
    for y in range(T):
        for x in range(T):
            a = 0
            if bits & 1 and y < 4:
                a = max(a, 70 if y < 2 else (50 if dither(x, y, 0.5) else 0))
            if bits & 2 and x < 3:
                a = max(a, 42 if x < 1 else (30 if dither(x, y, 0.5) else 0))
            if bits & 4 and x > T - 4:
                a = max(a, 42 if x > T - 2 else (30 if dither(x, y, 0.5) else 0))
            if a:
                t.set(x, y, (0, 0, 16, a))
    return t


# ------------------------------------------------------------------ detalles sueltos
# Ocho tipos por región (dos variantes de cada uno): se dibujan sobre el suelo en una capa propia,
# al pie de los muros y salpicados por el fondo. Sólo decoran: no bloquean ni se recogen.
DECOR = {
    "luma": ["shell", "star", "pebbles", "coral", "anemone", "seagrass", "bone", "pebbles"],
    "bosque": ["sprout", "seagrass", "pebbles", "mushroom", "leaf", "sprout", "shell", "pebbles"],
    "cuevas": ["crystal", "pebbles", "mushroom", "crystal", "bone", "pebbles", "glowdots", "crystal"],
    "ciudad": ["chips", "pebbles", "seagrass", "shell", "scrap", "coral", "chips", "pebbles"],
    "olvidada": ["scrap", "bolt", "cable", "pebbles", "chips", "seagrass", "scrap", "bolt"],
    "borde": ["pebbles", "bone", "crystal", "seagrass", "shell", "pebbles", "chips", "bone"],
    "volcan": ["ember", "pebbles", "sulfur", "bone", "chips", "ember", "pebbles", "sulfur"],
    "fosa": ["glowdots", "pebbles", "bone", "anemone", "crystal", "pebbles", "glowdots", "bone"],
    "pelagia": ["bolt", "cable", "scrap", "chips", "bolt", "cable", "scrap", "chips"],
    "nucleo": ["cable", "bolt", "glowdots", "scrap", "cable", "bolt", "glowdots", "scrap"],
}
OUTLINE_DARK = 0.45


def decor_sprite(kind, region, base, seed):
    """Detalle de 16x16 con fondo transparente, sombreado con la paleta de la región."""
    p = REGIONS[region]
    r = rng(seed)
    ex = cols(p["wallA_extra"])
    wc = cols(p["wallA_c"])
    mc = cols(p["meadow"])
    cc = cols(p["crystal"])
    t = Tile()
    cx, cy = 8 + r.randint(-3, 3), 9 + r.randint(-3, 3)
    ground = shade(base, 0.72)
    if kind == "pebbles":
        for _ in range(r.randint(2, 3)):
            x, y = cx + r.randint(-4, 3), cy + r.randint(-3, 3)
            c = mix(wc[0], base, 0.35)
            w = r.choice([2, 3])
            t.rect(x, y, w, 2, c)
            t.hline(x, x + w - 1, y, shade(c, 1.25))
            t.hline(x, x + w - 1, y + 2, ground)
    elif kind == "shell":
        # vieira: abanico con costillas y bisagra
        c = ex[0] if r.random() < 0.6 else ex[1]
        rows = [(-1, 1), (-2, 2), (-2, 2), (-1, 1)]
        for j, (a, b) in enumerate(rows):
            for x in range(cx + a, cx + b + 1):
                t.set(x, cy - 3 + j, shade(c, 0.8) if (x - cx) % 2 else c)
        t.set(cx - 1, cy - 3, shade(c, 1.35))
        t.set(cx, cy - 3, shade(c, 1.2))
        t.hline(cx - 1, cx + 1, cy + 1, shade(c, 0.65))
        t.hline(cx - 2, cx + 2, cy + 2, ground)
    elif kind == "star":
        c = ex[1]
        for (dx, dy) in [(0, -2), (0, -1), (-2, 0), (-1, 0), (1, 0), (2, 0), (-1, 1), (1, 1), (-2, 2), (2, 2), (0, 0)]:
            t.set(cx + dx, cy + dy, c)
        t.set(cx, cy, shade(c, 1.3))
        t.set(cx, cy - 2, shade(c, 1.2))
        t.hline(cx - 2, cx + 2, cy + 3, ground)
    elif kind == "coral":
        c = ex[0] if r.random() < 0.5 else ex[2]
        t.vline(cx, cy - 4, cy + 1, c)
        t.line(cx, cy - 1, cx - 2, cy - 3, c)
        t.line(cx, cy - 2, cx + 2, cy - 4, c)
        t.set(cx - 2, cy - 4, shade(c, 1.3))
        t.set(cx + 2, cy - 5, shade(c, 1.3))
        t.set(cx, cy - 5, shade(c, 1.3))
        t.hline(cx - 1, cx + 1, cy + 2, ground)
    elif kind == "anemone":
        c = ex[2] if region != "fosa" else ex[0]
        t.rect(cx - 1, cy - 1, 3, 2, shade(c, 0.7))
        for k in range(-2, 3):
            t.set(cx + k, cy - 2 - (k % 2), c)
            t.set(cx + k, cy - 3 - (k % 2), shade(c, 1.3) if k % 2 == 0 else c)
        t.hline(cx - 2, cx + 2, cy + 1, ground)
    elif kind == "seagrass":
        for k in range(r.randint(2, 4)):
            x = cx - 2 + k * 2 + r.randint(0, 1)
            hgt = r.randint(3, 6)
            c = mc[k % 2]
            t.vline(x, cy - hgt, cy, c)
            t.set(x + (1 if k % 2 else -1), cy - hgt, mc[2])
            t.set(x, cy + 1, ground)
    elif kind == "sprout":
        c = ex[0]
        t.vline(cx, cy - 3, cy, shade(c, 0.8))
        t.set(cx - 1, cy - 3, c)
        t.set(cx - 2, cy - 4, c)
        t.set(cx + 1, cy - 2, c)
        t.set(cx + 2, cy - 3, ex[1])
        t.hline(cx - 1, cx + 1, cy + 1, ground)
    elif kind == "leaf":
        c = mix(ex[1], hexc("#a88838"), 0.5)
        t.line(cx - 3, cy, cx + 2, cy - 2, c)
        t.line(cx - 2, cy + 1, cx + 3, cy - 1, shade(c, 0.8))
        t.set(cx - 3, cy, shade(c, 1.2))
    elif kind == "mushroom":
        c = ex[0] if region != "cuevas" else ex[1]
        t.vline(cx, cy - 1, cy + 1, hexc("#d8d0c0"))
        t.hline(cx - 2, cx + 2, cy - 2, c)
        t.hline(cx - 1, cx + 1, cy - 3, shade(c, 1.3))
        t.set(cx - 1, cy - 2, shade(c, 1.4))
        t.hline(cx - 1, cx + 1, cy + 2, ground)
    elif kind == "crystal":
        c = cc[0]
        for (dx, hgt) in [(0, 5), (2, 3), (-2, 2)]:
            t.vline(cx + dx, cy - hgt, cy, c)
            t.set(cx + dx, cy - hgt, cc[2])
            t.set(cx + dx + 1, cy - hgt + 1, cc[1])
            t.vline(cx + dx + 1, cy - hgt + 2, cy, cc[1])
        t.hline(cx - 2, cx + 3, cy + 1, ground)
    elif kind == "glowdots":
        for _ in range(3):
            x, y = cx + r.randint(-4, 4), cy + r.randint(-3, 3)
            t.set(x, y, ex[0])
            t.set(x + 1, y, shade(ex[0], 0.6))
    elif kind == "bone":
        c = hexc("#d8d0bc")
        t.hline(cx - 3, cx + 3, cy, c)
        for k in (-2, 0, 2):
            t.vline(cx + k, cy - 1, cy + 1, shade(c, 0.85))
        t.rect(cx + 3, cy - 1, 2, 3, c)
        t.set(cx + 4, cy - 1, shade(c, 0.7))
        t.hline(cx - 3, cx + 4, cy + 2, ground)
    elif kind == "chips":
        for _ in range(3):
            x, y = cx + r.randint(-4, 3), cy + r.randint(-3, 3)
            c = wc[3] if r.random() < 0.5 else wc[0]
            t.set(x, y, c)
            t.set(x + 1, y, shade(c, 0.8))
            t.set(x, y + 1, ground)
    elif kind == "scrap":
        c = wc[3] if len(wc) > 3 else wc[0]
        t.rect(cx - 2, cy - 1, 5, 3, shade(c, 0.85))
        t.hline(cx - 2, cx + 2, cy - 1, shade(c, 1.15))
        t.set(cx - 1, cy, ex[0])
        t.hline(cx - 2, cx + 2, cy + 2, ground)
    elif kind == "bolt":
        c = wc[3] if len(wc) > 3 else wc[0]
        t.rect(cx - 1, cy - 1, 3, 3, shade(c, 0.9))
        t.set(cx, cy, shade(c, 0.6))
        t.set(cx - 1, cy - 1, shade(c, 1.25))
        t.hline(cx - 1, cx + 1, cy + 2, ground)
    elif kind == "cable":
        c = hexc("#3a3a44")
        for x in range(cx - 5, cx + 5):
            y = cy + round(math.sin((x - cx) / 2.2) * 1.0)
            t.set(x, y, c)
            t.set(x, y - 1, shade(ex[0], 0.7) if x == cx else None)
    elif kind == "ember":
        c = shade(base, 0.5)
        x, y = cx - 3, cy
        for _ in range(7):
            t.set(x, y, c)
            if r.random() < 0.4:
                t.set(x, y - 1, ex[0])
            x += 1
            y += r.choice([-1, 0, 0, 1])
        t.set(cx, cy, ex[1])
    elif kind == "sulfur":
        c = hexc("#e8d048")
        for (dx, dy) in [(0, 0), (1, 0), (0, -1), (-1, 1), (2, 1)]:
            t.set(cx + dx, cy + dy, c)
        t.set(cx, cy - 1, hexc("#fff8a8"))
        t.hline(cx - 1, cx + 2, cy + 2, ground)
    return t


# ------------------------------------------------------------------ filas 40-45: riqueza visual
WALL_DECOR = {
    "luma": ["coral", "anemone", "shell", "star", "seagrass", "coral", "pebbles", "anemone"],
    "bosque": ["seagrass", "sprout", "mushroom", "seagrass", "leaf", "sprout", "pebbles", "seagrass"],
    "cuevas": ["crystal", "mushroom", "crystal", "pebbles", "glowdots", "crystal", "mushroom", "pebbles"],
    "ciudad": ["seagrass", "coral", "chips", "shell", "seagrass", "anemone", "chips", "coral"],
    "olvidada": ["bolt", "seagrass", "scrap", "cable", "chips", "seagrass", "bolt", "scrap"],
    "borde": ["crystal", "pebbles", "anemone", "chips", "crystal", "seagrass", "pebbles", "anemone"],
    "volcan": ["sulfur", "chips", "ember", "pebbles", "sulfur", "chips", "pebbles", "ember"],
    "fosa": ["glowdots", "anemone", "crystal", "glowdots", "pebbles", "anemone", "crystal", "glowdots"],
    "pelagia": ["bolt", "chips", "bolt", "scrap", "bolt", "chips", "bolt", "scrap"],
    "nucleo": ["glowdots", "bolt", "cable", "glowdots", "bolt", "chips", "glowdots", "cable"],
}
FACE_DECOR = {
    "luma": ["algae", "algae2", "barnacle", "coralface"],
    "bosque": ["algae", "algae2", "algae", "barnacle"],
    "cuevas": ["crystalface", "drip", "crystalface", "barnacle"],
    "ciudad": ["algae", "barnacle", "algae2", "drip"],
    "olvidada": ["rust", "drip", "algae", "rust"],
    "borde": ["barnacle", "crystalface", "drip", "barnacle"],
    "volcan": ["glowcrack", "drip", "glowcrack", "barnacle"],
    "fosa": ["crystalface", "barnacle", "glowcrack", "drip"],
    "pelagia": ["rust", "drip", "rust", "drip"],
    "nucleo": ["glowcrack", "drip", "glowcrack", "rust"],
}
ANIM_DECOR = {
    "luma": ["kelp", "anemone", "bubbles", "fanworm"],
    "bosque": ["kelp", "kelp", "bubbles", "glowplant"],
    "cuevas": ["glowplant", "bubbles", "fanworm", "glowplant"],
    "ciudad": ["kelp", "anemone", "bubbles", "fanworm"],
    "olvidada": ["kelp", "bubbles", "fanworm", "bubbles"],
    "borde": ["fanworm", "bubbles", "anemone", "glowplant"],
    "volcan": ["bubbles", "bubbles", "fanworm", "glowplant"],
    "fosa": ["glowplant", "anemone", "bubbles", "glowplant"],
    "pelagia": ["bubbles", "bubbles", "bubbles", "bubbles"],
    "nucleo": ["glowplant", "bubbles", "glowplant", "bubbles"],
}
ANIM_DECOR_SPEED = {"kelp": 3.0, "anemone": 4.0, "bubbles": 6.0, "fanworm": 2.5, "glowplant": 2.0}
PATCH_KIND = {"sand": ("ripple", "pebbles"), "moss": ("moss", "pebbles"), "gravel": ("pebbles", "silt"),
              "silt": ("silt", "pebbles"), "ash": ("cracks", "pebbles"), "plates": ("plates", "plates")}


def patch_overlay(top, mask, width=4, seed=0):
    """Mancha de suelo: 'top' con los bordes libres tramados hacia transparente, curvos e irregulares."""
    r = rng(seed * 31 + mask)
    jit = [r.randint(-1, 1) * 0.8 for _ in range(T)]
    if mask == 0:
        width = 6
    t = Tile()
    for y in range(T):
        for x in range(T):
            d = edge_dist(x, y, mask, width, jit[x], jit[y])
            k = 1.0 - d / width if d < width else 0.0
            if (BAYER4[y % 4][x % 4] + 0.5) / 16.0 < k:
                continue
            t.set(x, y, top.get(x, y))
    return t


def patch_tiles(p, region, seed):
    fc = cols(p["floor_c"])
    base, dark, light = fc
    ka, kb = PATCH_KIND.get(p["floor"], ("silt", "pebbles"))
    pa = (mix(base, dark, 0.72), shade(dark, 0.88), mix(base, light, 0.15))
    pb = (mix(base, light, 0.6), mix(base, dark, 0.55), shade(light, 1.06))
    a = floor_tile(ka, pa, seed + 41)
    b = floor_tile(kb, pb, seed + 42)
    if p["floor"] == "sand":
        # arena gruesa con conchillas en la mancha clara
        r = rng(seed + 43)
        for _ in range(7):
            x, y = r.randrange(T), r.randrange(T)
            b.wset(x, y, shade(light, 1.1))
            b.wset(x + 1, y, mix(base, dark, 0.6))
            b.wset(x, y + 1, mix(base, dark, 0.45))
    return [patch_overlay(a, m, seed=seed) for m in range(16)], [patch_overlay(b, m, seed=seed + 7) for m in range(16)]


def meadow_variant(palette, base_floor, seed, sparse=False, frames=4):
    """Pradera con otra disposición de hojas; 'sparse' = borde de la pradera (menos hojas, más bajas)."""
    g, gd, gl = palette
    r = rng(seed)
    n = 5 if sparse else 9
    blades = []
    for i in range(n):
        x = 1 + (i * 14) // max(1, n - 1) + r.randint(-1, 1)
        h = r.randint(5, 9) if sparse else r.randint(7, 14)
        blades.append((max(1, min(14, x)), h, r.random() < 0.5))
    bases, fronts = [], []
    for f in range(frames):
        b = base_floor.copy()
        fr = Tile()
        sway = [0, 1, 0, -1][f]
        for i, (x, h, curl) in enumerate(blades):
            col = g if i % 2 == 0 else gd
            top = T - h
            for y in range(top, T):
                k = (T - y) / h
                dx = round(sway * k * (1 if i % 2 else 0.6) + (k * k * (1 if curl else -1)))
                b.set(x + dx, y, col)
                if y > T - 7:
                    fr.set(x + dx, y, col)
            b.set(x + round(sway * (1 if i % 2 else 0.6) + (1 if curl else -1)), top, gl)
        bases.append(b)
        fronts.append(fr)
    return bases, fronts


def meadow_parted(palette, sparse=False):
    """Frente de la pradera cuando el jugador la atraviesa: las hojas se abren hacia los costados."""
    g, gd, gl = palette
    fr = Tile()
    xs = [1, 3, 12, 14] if not sparse else [2, 13]
    for i, x in enumerate(xs):
        out = -1 if x < 8 else 1
        col = g if i % 2 == 0 else gd
        for k, y in enumerate(range(T - 6, T)):
            fr.set(x + out * (5 - k) // 3, y, col)
        fr.set(x + out * 2, T - 7, gl)
    return fr


def face_decor(kind, region, seed):
    """Colgantes sobre la cara del acantilado (mitad inferior del tile de pared)."""
    p = REGIONS[region]
    r = rng(seed)
    ex = cols(p["wallA_extra"])
    wc = cols(p["wallA_c"])
    mc = cols(p["meadow"])
    cc = cols(p["crystal"])
    t = Tile()
    fy = 8
    if kind in ("algae", "algae2"):
        n = 3 if kind == "algae" else 2
        for k in range(n):
            x = 2 + k * 5 + r.randint(0, 2)
            ln = r.randint(4, 7)
            for j in range(ln):
                xx = x + (1 if (j // 2) % 2 else 0)
                t.set(xx, fy + j, mc[k % 2])
            t.set(x, fy + ln, mc[2])
            t.set(x - 1, fy, mc[2])
    elif kind == "barnacle":
        for _ in range(3):
            x, y = r.randint(2, 12), r.randint(fy + 1, T - 4)
            c = shade(wc[3], 1.05)
            t.rect(x, y, 2, 2, c)
            t.set(x, y, shade(c, 1.2))
            t.set(x + 1, y + 1, wc[2])
    elif kind == "coralface":
        c = ex[0]
        x = r.randint(3, 10)
        t.hline(x, x + 3, fy + 1, c)
        t.hline(x + 1, x + 2, fy + 2, shade(c, 0.8))
        t.set(x, fy, shade(c, 1.3))
        t.set(x + 3, fy, shade(c, 1.3))
        t.set(x + 5, fy + 3, ex[1])
    elif kind == "crystalface":
        x = r.randint(3, 11)
        for dx, h in ((0, 4), (2, 2)):
            t.vline(x + dx, fy + 1, fy + h, cc[0])
            t.set(x + dx, fy + h, cc[2])
            t.vline(x + dx + 1, fy + 1, fy + h - 1, cc[1])
    elif kind == "drip":
        for _ in range(2):
            x = r.randint(2, 13)
            t.vline(x, fy + 1, fy + r.randint(2, 5), shade(wc[2], 0.85))
    elif kind == "rust":
        c = ex[0]
        x = r.randint(2, 11)
        for j in range(r.randint(3, 6)):
            t.set(x + (j % 2), fy + j, c)
            t.set(x + 1 + (j % 2), fy + j, shade(c, 0.75))
    elif kind == "glowcrack":
        c = ex[0]
        x = r.randint(3, 12)
        for j in range(5):
            t.set(x, fy + j, c if j % 2 == 0 else shade(c, 1.25))
            x += r.choice([-1, 0, 1])
    return t


def anim_decor(kind, region, seed, frames=4):
    """Decoración de suelo animada (4 cuadros, fondo transparente)."""
    p = REGIONS[region]
    r = rng(seed)
    ex = cols(p["wallA_extra"])
    mc = cols(p["meadow"])
    cc = cols(p["crystal"])
    fc = cols(p["floor_c"])
    ground = shade(fc[0], 0.72)
    out = []
    cx, cy = 8, 13
    for f in range(frames):
        t = Tile()
        if kind == "kelp":
            # alga alta que se mece desde la base
            sway = [0, 1, 2, 1][f]
            for j in range(11):
                k = j / 10
                x = cx + round(sway * k * k * 1.5)
                t.set(x, cy - j, mc[0] if j % 3 else mc[1])
                if j in (3, 6, 9):
                    t.set(x + (1 if j % 2 else -1), cy - j, mc[2])
                    t.set(x + (2 if j % 2 else -2), cy - j - 1, mc[1])
            t.hline(cx - 1, cx + 1, cy + 1, ground)
        elif kind == "anemone":
            c = ex[2] if region not in ("fosa",) else ex[0]
            t.rect(cx - 2, cy - 1, 5, 2, shade(c, 0.65))
            for k in range(-2, 3):
                ph = (f + k) % 4
                h = [2, 3, 4, 3][ph]
                lean = [-1, 0, 1, 0][ph] if abs(k) == 2 else 0
                t.vline(cx + k * 1 + lean, cy - 1 - h, cy - 2, c)
                t.set(cx + k + lean, cy - 1 - h, shade(c, 1.35))
            t.hline(cx - 2, cx + 2, cy + 1, ground)
        elif kind == "bubbles":
            # grieta en el fondo que suelta burbujas en hilera
            t.hline(cx - 2, cx + 2, cy, shade(fc[1], 0.6))
            t.set(cx, cy - 1, shade(fc[1], 0.5))
            for b in range(2):
                y = cy - 2 - ((f + b * 2) % 4) * 3
                x = cx + (1 if (f + b) % 2 else 0)
                t.set(x, y, hexc("#e8f8ff"))
                if (f + b) % 4 >= 2:
                    t.set(x + 1, y, hexc("#a8d8f0"))
        elif kind == "fanworm":
            # gusano abanico: se abre y se esconde despacio
            c = ex[1]
            t.vline(cx, cy - 2, cy, shade(c, 0.5))
            o = [3, 2, 1, 2][f]
            for k in range(-o, o + 1):
                t.set(cx + k, cy - 3 - (o - abs(k)) // 2, c if k % 2 else shade(c, 1.3))
            t.hline(cx - 1, cx + 1, cy + 1, ground)
        elif kind == "glowplant":
            # planta con bulbos que laten
            b = [0.75, 1.0, 1.25, 1.0][f]
            t.vline(cx, cy - 5, cy, mc[1])
            t.line(cx, cy - 2, cx - 3, cy - 4, mc[1])
            t.line(cx, cy - 3, cx + 3, cy - 5, mc[1])
            for (x, y) in ((cx, cy - 6), (cx - 3, cy - 5), (cx + 3, cy - 6)):
                t.set(x, y, shade(cc[0], b))
                t.set(x, y - 1, shade(cc[2], b) if f == 2 else shade(cc[0], b * 0.85))
            t.hline(cx - 1, cx + 1, cy + 1, ground)
        out.append(t)
    return out


# ------------------------------------------------------------------ armado del atlas
def build(region):
    p = REGIONS[region]
    atlas = Canvas(16 * T, 52 * T)
    seed = sum(ord(c) for c in region) * 31

    fc = cols(p["floor_c"])
    ac = cols(p["alt_c"])
    ex = cols(p["wallA_extra"])
    floors = []
    for v in range(8):
        detail = p["deco"] if v >= 6 else None
        f = floor_tile(p["floor"], fc, seed + v)
        if v >= 6:
            draw_floor_detail(f, p["deco"], rng(seed + v * 3), ex, *fc)
        floors.append(f)
    for v in range(8):
        atlas.blit(floors[v], v * T, 0)
    for v in range(4):
        atlas.blit(floor_tile(p["alt"] if p["alt"] not in ("silt",) else p["floor"], ac, seed + 100 + v), (8 + v) * T, 0)
    for v in range(4):
        f = floor_tile(p["floor"], fc, seed + 200 + v)
        draw_floor_detail(f, p["deco"], rng(seed + 300 + v), ex, *fc)
        if p["deco"] in ("mosaic", "hazard", "lights"):
            f = floor_tile(p["alt"] if p["alt"] not in ("silt",) else p["floor"], ac, seed + 200 + v)
            draw_floor_detail(f, p["deco"], rng(seed + 300 + v), ex, *ac)
        atlas.blit(f, (12 + v) * T, 0)
    # fila 1
    bases, fronts = meadow_tiles(cols(p["meadow"]), floors[0])
    for i in range(4):
        atlas.blit(bases[i], i * T, T)
        atlas.blit(fronts[i], (4 + i) * T, T)
    for i, v in enumerate(vent_tiles(floors[0], cols(p["wallA_c"])[0])):
        atlas.blit(v, (8 + i) * T, T)
    for i, v in enumerate(crystal_tiles(floors[0], cols(p["crystal"]))):
        atlas.blit(v, (12 + i) * T, T)
    # fila 2: corrientes
    cc = shade(fc[2], 1.35) if p["floor"] not in ("silt",) else hexc("#6ab0e0")
    if region in ("fosa", "borde", "cuevas", "volcan"):
        cc = hexc("#78c8f0")
    for d, dname in enumerate(("R", "L", "U", "D")):
        for i, t in enumerate(current_tiles(floors[1], dname, cc)):
            atlas.blit(t, (d * 4 + i) * T, 2 * T)
    # fila 3
    for i, t in enumerate(lava_tiles()):
        atlas.blit(t, i * T, 3 * T)
    for i, t in enumerate(void_tiles(p["void"], seed)):
        atlas.blit(t, (4 + i) * T, 3 * T)
    for i, kind in enumerate(p["obstacles"]):
        atlas.blit(obstacle(kind, region, floors[i % 4], seed + i), (8 + i) * T, 3 * T)
    # fila 4
    for i, t in enumerate(special_tiles(region, floors[0])):
        atlas.blit(t, i * T, 4 * T)
    wa = cols(p["wallA_c"])
    wb = cols(p["wallB_c"])
    for v in range(4):
        atlas.blit(wall_tile(p["wallA"], wa, ex, 255, seed + 500 + v), (8 + v) * T, 4 * T)
        atlas.blit(wall_tile(p["wallB"], wb, cols(p["wallB_extra"]), 255, seed + 600 + v), (12 + v) * T, 4 * T)
    # paredes
    for m in range(256):
        atlas.blit(wall_tile(p["wallA"], wa, ex, m, seed), (m % 16) * T, (5 + m // 16) * T)
        atlas.blit(wall_tile(p["wallB"], wb, cols(p["wallB_extra"]), m, seed + 1), (m % 16) * T, (21 + m // 16) * T)
    # transiciones (fila 37: alterno) y sombras laterales (fila 39)
    alt_kind = p["alt"] if p["alt"] not in ("silt",) else p["floor"]
    alt0 = floor_tile(alt_kind, ac, seed + 100)
    blend = alt_kind in BLEND_KINDS
    for m in range(16):
        atlas.blit(blend_edges(alt0, floors[0], m) if blend else alt0, m * T, 37 * T)
    for b in range(8):
        atlas.blit(wall_shadow(b), b * T, 39 * T)
    for i, kind in enumerate(DECOR.get(region, DECOR["luma"])):
        for v in range(2):
            atlas.blit(decor_sprite(kind, region, fc[0], seed + 900 + i * 7 + v * 131), (i * 2 + v) * T, 38 * T)
    # fila 40: decoración sobre las paredes (se apoya en la superficie de la pared A)
    for i, kind in enumerate(WALL_DECOR.get(region, WALL_DECOR["luma"])):
        for v in range(2):
            atlas.blit(decor_sprite(kind, region, wa[0], seed + 1400 + i * 11 + v * 97), (i * 2 + v) * T, 40 * T)
    # filas 41-42: manchas de suelo
    pa, pb = patch_tiles(p, region, seed)
    for m in range(16):
        atlas.blit(pa[m], m * T, 41 * T)
        atlas.blit(pb[m], m * T, 42 * T)
    # fila 43: praderas variante y rala
    mcol = cols(p["meadow"])
    vb, vf = meadow_variant(mcol, floors[1], seed + 1500)
    sb, sf = meadow_variant(mcol, floors[2], seed + 1600, sparse=True)
    for i in range(4):
        atlas.blit(vb[i], i * T, 43 * T)
        atlas.blit(vf[i], (4 + i) * T, 43 * T)
        atlas.blit(sb[i], (8 + i) * T, 43 * T)
        atlas.blit(sf[i], (12 + i) * T, 43 * T)
    # filas 46-51: las tres praderas con el ciclo corrido 1, 2 y 3 cuadros, para que el vaivén
    # avance como una ola (el motor elige la fase por posición)
    ma, maf = bases, fronts
    for k in range(1, 4):
        ry = 46 + (k - 1) * 2
        for i in range(4):
            j = (i + k) % 4
            atlas.blit(ma[j], i * T, ry * T)
            atlas.blit(maf[j], (4 + i) * T, ry * T)
            atlas.blit(vb[j], (8 + i) * T, ry * T)
            atlas.blit(vf[j], (12 + i) * T, ry * T)
            atlas.blit(sb[j], i * T, (ry + 1) * T)
            atlas.blit(sf[j], (4 + i) * T, (ry + 1) * T)
    # fila 44: decoración animada
    for k, kind in enumerate(ANIM_DECOR.get(region, ANIM_DECOR["luma"])):
        for i, t in enumerate(anim_decor(kind, region, seed + 1700 + k)):
            atlas.blit(t, (k * 4 + i) * T, 44 * T)
    # fila 45: pradera abierta + colgantes de acantilado
    atlas.blit(meadow_parted(mcol), 0, 45 * T)
    atlas.blit(meadow_parted(mcol, sparse=True), T, 45 * T)
    for k, kind in enumerate(FACE_DECOR.get(region, FACE_DECOR["luma"])):
        atlas.blit(face_decor(kind, region, seed + 1800 + k), (4 + k) * T, 45 * T)
    atlas.save(f"assets/tiles/{region}.png")


def main():
    for r in REGIONS:
        build(r)
    layout = {
        "tile": T, "floor": [0, 0, 8], "alt": [8, 0, 4], "deco": [12, 0, 4],
        "meadow": [0, 1], "meadow_front": [4, 1], "vent": [8, 1], "crystal": [12, 1],
        "current": {"R": [0, 2], "L": [4, 2], "U": [8, 2], "D": [12, 2]},
        "lava": [0, 3], "void": [4, 3, 4], "obstacle": [8, 3, 8],
        "kelp_gate": [0, 4], "kelp_stump": [1, 4], "cracked": [2, 4], "rubble": [3, 4], "shadow": [4, 4], "glow": [5, 4],
        "sonic_door": [6, 4], "sonic_open": [7, 4], "wallA_full": [8, 4, 4], "wallB_full": [12, 4, 4],
        "wallA_row": 5, "wallB_row": 21, "alt_edge_row": 37, "decor_row": 38, "shadow_row": 39,
        "wall_decor_row": 40, "patch_rows": [41, 42], "meadow_b": [0, 43], "meadow_b_front": [4, 43],
        "meadow_sparse": [8, 43], "meadow_sparse_front": [12, 43], "anim_decor_row": 44,
        "meadow_parted": [0, 45], "meadow_parted_sparse": [1, 45], "face_decor": [4, 45, 4],
        "meadow_phase_row": 46,
        "regions": {k: {"obstacles": v["obstacles"],
                        "blend": (v["alt"] if v["alt"] != "silt" else v["floor"]) in BLEND_KINDS,
                        "anim_decor_speed": [ANIM_DECOR_SPEED[a] for a in ANIM_DECOR.get(k, ANIM_DECOR["luma"])]}
                    for k, v in REGIONS.items()},
    }
    with open(os.path.join(ROOT, "data/tile_layout.json"), "w") as f:
        json.dump(layout, f, indent=1)
    print("tilesets:", list(REGIONS))


if __name__ == "__main__":
    main()
