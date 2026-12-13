"""Capa de exploración (F5): añade a los mapas ya definidos, sin tocar su trazado principal:

- bitácoras antiguas de la red (8, una por región exterior) → misión "Bitácoras de la red"
- cápsulas de descanso (refugio + guardado) en zonas profundas
- escondites que revela el sonar
- una cámara secreta tallada en la roca por mapa, con un cofre y una de tres llaves:
    stones   tres piedras resonantes que hay que tocar con el sonar (abre roca agrietada '@')
    current  una corriente que empuja hacia fuera: hacen falta las botas de anclaje
    sonic    puerta sónica '=': hace falta el sonar de resonancia
- eventos ambientales por mapa (los ejecuta world.gd)

Las posiciones se eligen solas: lejos de los marcadores existentes (llena los tramos vacíos)
y comprobando que cada objeto sólido no corta ningún paso. Es determinista.
"""
from collections import deque

from mapdef import MAPS

FLOOR = set(".,:")
WALK = set(".,:\"0><^v")
WALLS = set("#%")
POOL = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
DIRS = [(1, 0), (-1, 0), (0, 1), (0, -1)]
PUSH = {(1, 0): "<", (-1, 0): ">", (0, 1): "^", (0, -1): "v"}  # corriente que empuja hacia fuera

CFG = {
    "luma": dict(log=1, rest=False, cache=("perla", 2), chamber="stones", chest=("capsula_o2", 3),
                 events=[{"type": "school_pass", "s": "rayaluz", "n": 7, "every": [50, 90]},
                         {"type": "bubbles", "every": [35, 70]}]),
    "bosque": dict(log=2, rest=False, cache=("biogel", 2), chamber="current", chest=("perla", 3),
                   events=[{"type": "school_pass", "s": "rayaluz", "n": 5, "every": [60, 100]}]),
    "olvidada": dict(log=3, rest=True, cache=("circuito", 1), chamber="sonic", chest=("aleacion", 2),
                     events=[{"type": "flicker", "every": [40, 80]}]),
    "cuevas": dict(log=4, rest=True, cache=("cristal", 2), chamber="stones", chest=("circuito", 2),
                   events=[{"type": "glow", "every": [30, 60]}]),
    "ciudad": dict(log=5, rest=False, cache=("perla", 2), chamber="sonic", chest=("aleacion", 3),
                   events=[{"type": "school_pass", "s": "rayaluz", "n": 6, "every": [50, 90]}]),
    "borde": dict(log=6, rest=True, cache=("mineral", 3), chamber="current", chest=("perla", 4),
                  events=[{"type": "song", "every": [70, 120], "if": "flag:eco_contacto"},
                          {"type": "school_pass", "s": "hacha", "n": 5, "every": [60, 100]}]),
    "volcan": dict(log=7, rest=True, cache=("azufre", 2), chamber="stones", chest=("obsidiana", 3),
                   events=[{"type": "tremor", "every": [40, 75], "item": "azufre"}]),
    "fosa": dict(log=8, rest=True, cache=("biogel", 2), chamber="sonic", chest=("perla", 5),
                 events=[{"type": "glow", "every": [45, 80]}]),
}

REPORT = []

# Casillas extra que ocupan los objetos sólidos anchos (p. ej. la cápsula mide 32 px:
# tapa su casilla y la de la derecha). Se recalcula por mapa en apply().
_EXTRA = set()
_PROPS = None


def _prop_defs():
    global _PROPS
    if _PROPS is None:
        import json, os
        path = os.path.join(os.path.dirname(__file__), "..", "..", "the_deep", "data", "props.json")
        with open(path) as f:
            _PROPS = json.load(f)
    return _PROPS


def _extra_cells(markers, ch, x, y):
    """Casillas que ocupa un marcador además de la suya (igual que Prop.footprint())."""
    d = markers.get(ch)
    if d is None or not _blocking(markers, ch) or d.get("kind") != "prop":
        return []
    out = []
    w = int(_prop_defs().get(d.get("sprite", ""), {}).get("w", 16))
    if w > 16 and not d.get("center", False):
        out += [(x + k, y) for k in range(1, w // 16)]
    out += [(x + int(b[0]), y + int(b[1])) for b in d.get("block", [])]
    return out


def _all_extra(g, markers):
    out = set()
    for y, r in enumerate(g):
        for x, c in enumerate(r):
            if c in markers:
                out.update(_extra_cells(markers, c, x, y))
    return out


def _grid(mid):
    return [list(r) for r in MAPS[mid]["rows"]]


def _blocking(markers, ch):
    d = markers.get(ch)
    if d is None:
        return False
    k = d.get("kind", "prop")
    if k == "npc":
        return True
    if k in ("prop", "chest") and d.get("solid", True):
        return True
    return False


def _walkable(g, markers, x, y):
    if (x, y) in _EXTRA:
        return False
    c = g[y][x]
    if c in markers:
        d = markers[c]
        if _blocking(markers, c) or d.get("kind") == "warp":
            return False
        c = d.get("floor", ".")
    return c in WALK or c in "&@="


def _reach(g, markers, start):
    h, w = len(g), len(g[0])
    seen = set(start)
    q = deque(start)
    while q:
        x, y = q.popleft()
        for dx, dy in DIRS:
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in seen and _walkable(g, markers, nx, ny):
                seen.add((nx, ny))
                q.append((nx, ny))
    return seen


def _starts(g, markers):
    out = []
    for y, r in enumerate(g):
        for x, c in enumerate(r):
            if c in markers and markers[c].get("kind") == "warp":
                for dx, dy in DIRS:
                    nx, ny = x + dx, y + dy
                    if 0 <= ny < len(g) and 0 <= nx < len(g[0]) and _walkable(g, markers, nx, ny):
                        out.append((nx, ny))
    return out


def _marker_cells(g, markers):
    return [(x, y) for y, r in enumerate(g) for x, c in enumerate(r) if c in markers]


def _free_letter(markers, g):
    used = set(markers) | {c for r in g for c in r}
    for ch in POOL:
        if ch not in used:
            return ch
    raise RuntimeError("sin letras libres")


def _openness(g, markers, x, y):
    n = 0
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if (dx or dy) and 0 <= y + dy < len(g) and 0 <= x + dx < len(g[0]) and _walkable(g, markers, x + dx, y + dy):
                n += 1
    return n


def _place(mid, g, markers, ch, solid, avoid, min_open=6):
    """Coloca 'ch' en el suelo alcanzable más alejado de lo existente sin cortar pasos."""
    starts = _starts(g, markers)
    base = _reach(g, markers, starts)
    pts = _marker_cells(g, markers) + list(avoid)
    cands = []
    for (x, y) in base:
        if g[y][x] not in FLOOR or _openness(g, markers, x, y) < min_open:
            continue
        if any(abs(x - sx) + abs(y - sy) <= 1 for sx, sy in starts):
            continue
        dmin = min((abs(x - a) + abs(y - b) for a, b in pts), default=99)
        cands.append((dmin, -y, -x, x, y))
    cands.sort(reverse=True)
    for _, _, _, x, y in cands:
        extra = _extra_cells(markers, ch, x, y)
        if any(not (0 <= i < len(g[0]) and 0 <= j < len(g)) or g[j][i] not in FLOOR or (i, j) not in base
               or any(abs(i - sx) + abs(j - sy) <= 1 for sx, sy in starts) for i, j in extra):
            continue
        old = g[y][x]
        g[y][x] = ch
        _EXTRA.update(extra)
        if solid:
            after = _reach(g, markers, _starts(g, markers))
            # todo lo que antes era alcanzable (menos las casillas ocupadas) debe seguir siéndolo
            if len(after) < len(base) - 1 - len(extra):
                g[y][x] = old
                _EXTRA.difference_update(extra)
                continue
        return (x, y)
    raise RuntimeError(f"{mid}: no hay sitio para '{ch}'")


def _chamber(mid, g, markers):
    """Busca roca maciza junto a un pasillo alcanzable y talla una sala de 3 de ancho
    (3 de fondo si cabe; si no, 2). Devuelve (pasillo, entrada, casillas de la sala, cofre, dir)."""
    h, w = len(g), len(g[0])
    base = _reach(g, markers, _starts(g, markers))
    pts = _marker_cells(g, markers)
    for depth in (3, 2):
        best = None
        for (fx, fy) in base:
            if g[fy][fx] not in FLOOR:
                continue
            for dx, dy in DIRS:
                ex, ey = fx + dx, fy + dy
                if not (0 <= ex < w and 0 <= ey < h) or g[ey][ex] not in WALLS:
                    continue
                lx, ly = dy, dx  # eje lateral
                cells = []
                ok = True
                for k in range(0, depth + 2):          # entrada .. borde del fondo
                    for s_ in range(-2, 3):           # borde lateral incluido
                        i, j = ex + dx * k + lx * s_, ey + dy * k + ly * s_
                        if not (0 <= i < w and 0 <= j < h) or g[j][i] not in WALLS:
                            ok = False
                        elif 1 <= k <= depth and -1 <= s_ <= 1:
                            if not (1 <= i < w - 1 and 1 <= j < h - 1):
                                ok = False
                            cells.append((i, j))
                if not ok:
                    continue
                dmin = min((abs(fx - a) + abs(fy - b) for a, b in pts), default=99)
                key = (dmin, fy, fx)
                if best is None or key > best[0]:
                    chest = (ex + dx * depth, ey + dy * depth)
                    best = (key, (fx, fy), (ex, ey), cells, chest, (dx, dy))
        if best is not None:
            return best[1:]
    raise RuntimeError(f"{mid}: no hay roca para una cámara")


def apply():
    for mid, cfg in CFG.items():
        m = MAPS[mid]
        meta = m["meta"]
        markers = meta.setdefault("markers", {})
        g = _grid(mid)
        _EXTRA.clear()
        _EXTRA.update(_all_extra(g, markers))
        placed = []
        # bitácora
        ch = _free_letter(markers, g)
        markers[ch] = {"kind": "prop", "sprite": "old_log", "d": f"bitacora_{cfg['log']}", "id": f"bitacora_{cfg['log']}"}
        placed.append(_place(mid, g, markers, ch, True, placed))
        meta.setdefault("pois", []).append({"name": "Bitácora antigua", "x": placed[-1][0], "y": placed[-1][1]})
        # cápsula de descanso
        if cfg["rest"]:
            ch = _free_letter(markers, g)
            markers[ch] = {"kind": "prop", "sprite": "shelter_pod", "d": "capsula_descanso"}
            placed.append(_place(mid, g, markers, ch, True, placed))
            meta["pois"].append({"name": "Cápsula de descanso", "x": placed[-1][0], "y": placed[-1][1]})
        # escondite (lo revela el sonar)
        ch = _free_letter(markers, g)
        it, n = cfg["cache"]
        markers[ch] = {"kind": "hidden", "item": it, "n": n, "id": f"{mid}_escondite2", "quiet": False}
        placed.append(_place(mid, g, markers, ch, False, placed, min_open=4))
        # cámara secreta
        (fx, fy), (ex, ey), cells, (cx, cy), (dx, dy) = _chamber(mid, g, markers)
        for (i, j) in cells:
            g[j][i] = "."
        ch = _free_letter(markers, g)
        it, n = cfg["chest"]
        markers[ch] = {"kind": "chest", "item": it, "n": n, "id": f"{mid}_camara"}
        g[cy][cx] = ch  # cofre al fondo de la sala
        kind = cfg["chamber"]
        if kind == "stones":
            g[ey][ex] = "@"
            meta.setdefault("gates", {})[mid] = [ex, ey]
            for i in (1, 2, 3):
                ch = _free_letter(markers, g)
                markers[ch] = {"kind": "prop", "sprite": "echo_stone_off", "id": f"eco_{mid}_{i}",
                               "sprite_if": [{"if": f"flag:eco_{mid}_{i}", "sprite": "echo_stone"}],
                               "d": "eco_piedra_toca", "sonar": f"eco_{mid}_{i}"}
                placed.append(_place(mid, g, markers, ch, True, placed))
        elif kind == "current":
            g[ey][ex] = PUSH[(dx, dy)]
        elif kind == "sonic":
            g[ey][ex] = "="
        meta["pois"].append({"name": "Cámara oculta", "x": cx, "y": cy})
        meta.setdefault("secrets", []).append({"kind": kind, "entrance": [ex, ey], "room": [cx, cy], "chest": f"{mid}_camara"})
        # eventos ambientales
        meta["events"] = cfg["events"]
        m["rows"] = ["".join(r) for r in g]
        REPORT.append(f"{mid}: bitácora {placed[0]}, cámara {kind} en {cx},{cy}")


