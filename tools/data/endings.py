"""Finales que cambian el mundo (F7). Se aplica después de explore.py, sobre los mapas ya definidos.

Por mapa y final se añade, sin tocar el trazado base:
  ending_rows[E]  parches de casillas que world.gd aplica al cargar el mapa con ese final:
                  A  «ruta de la red»: un carril de corriente que lleva hacia la salida principal
                  C  la misma franja empuja al revés (rutas más difíciles) y se apagan las
                     corrientes artificiales (salvo las que cierran cámaras secretas)
  ending_tint[E]  tono del agua según el final
  spawns          especies viajeras (A), recuperación parcial (B) o apariciones inesperadas (C),
                  con "if": "ending:X" y "visitor": true
  events          A: llegadas por las rutas restauradas · C: fenómenos naturales (cuentan para
                  e_fenomenos)
  markers         B: balizas de supervisión (4) y Ruy en el Borde azul
Además inserta en las listas de charla los temas de bonds_data.py y las entregas de posfinal.
Las botas de anclaje se obtienen antes del final, así que ninguna corriente puede encerrar.
"""
from mapdef import MAPS
from bonds_data import TOPICS
import explore as X

CFG = {
    "luma": {
        "A": dict(lane=True, tint=[1.04, 1.06, 1.0], visitors=[("cabrilla", 1), ("rayaeco", 1)],
                  events=[{"type": "recovery", "s": "tortuluma", "n": 2, "every": [70, 120]}]),
        "B": dict(tint=[1.02, 1.04, 1.0], visitors=[("musgoral", 1)]),
        "C": dict(lane=True, strip=True, tint=[0.92, 1.02, 0.95], visitors=[("lumiluz", 2)],
                  events=[{"type": "current_shift", "every": [50, 90]}]),
    },
    "bosque": {
        "A": dict(lane=True, tint=[0.9, 1.04, 0.92], visitors=[("tortuluma", 1), ("coralito", 2)],
                  events=[{"type": "recovery", "s": "rayaluz", "n": 5, "every": [60, 100]}]),
        "B": dict(tint=[0.88, 1.02, 0.9], visitors=[("coralito", 1)]),
        "C": dict(lane=True, tint=[0.8, 0.95, 0.85], visitors=[("calamar", 1)],
                  events=[{"type": "current_shift", "every": [55, 95]}]),
    },
    "olvidada": {
        "A": dict(lane=True, visitors=[("pulpin", 1)]),
        "C": dict(lane=True, tint=[0.8, 0.88, 0.95], visitors=[("ciegolum", 1)],
                  events=[{"type": "tremor", "every": [60, 100], "text": "Un crujido recorre la estación: el agua natural empuja las paredes."}]),
    },
    "cuevas": {
        "A": dict(lane=True, visitors=[("peine", 1)]),
        "B": dict(beacon=True),
        "C": dict(lane=True, visitors=[("hacha", 3)],
                  events=[{"type": "glow", "every": [45, 80], "text": "Los cristales vibran sin señal de la red: una corriente natural los roza."}]),
    },
    "ciudad": {
        "A": dict(tint=[0.95, 1.04, 1.08], visitors=[("tortuluma", 1), ("flamaleta", 1)],
                  events=[{"type": "recovery", "s": "rayaluz", "n": 6, "every": [55, 95]}]),
        "C": dict(strip=True, tint=[0.85, 0.95, 0.98], visitors=[("dumbo", 1)],
                  events=[{"type": "current_shift", "every": [60, 100]}]),
    },
    "borde": {
        "A": dict(lane=True, visitors=[("rayaeco", 1)]),
        "B": dict(beacon=True, ruy=True),
        "C": dict(lane=True, tint=[0.75, 0.85, 1.1], visitors=[("medulina", 2)],
                  events=[{"type": "current_shift", "every": [45, 80]}]),
    },
    "volcan": {
        "B": dict(beacon=True),
        "C": dict(lane=True, visitors=[("isopodo", 2)],
                  events=[{"type": "tremor", "every": [35, 60], "item": "azufre",
                           "text": "Sin la red que lo enfriaba, el volcán respira más fuerte."}]),
    },
    "fosa": {
        "A": dict(visitors=[("guardian", 1)]),
        "B": dict(beacon=True),
        "C": dict(lane=True, visitors=[("medulina", 2)],
                  events=[{"type": "current_shift", "every": [50, 85]}]),
    },
}

# entregas de posfinal y ajustes de NPCs: (diálogo ancla, entrada nueva)
EXTRA_TALK = [
    ("iris_final", {"if": "quest:e_visitantes:active & var:visitantes>=3", "d": "e_visitantes_entrega"}),
    ("orin_senal", {"if": "quest:e_fenomenos:active & var:fenomenos>=4", "d": "e_fenomenos_entrega"}),
]

REPORT = []
LANE = 6


def _warp_cells(g, markers):
    return [(x, y) for y, r in enumerate(g) for x, c in enumerate(r)
            if c in markers and markers[c].get("kind") == "warp"]


def _lane(mid, g, markers, keep):
    """Franja horizontal de suelo libre (≥ LANE+2) lejos de marcadores; devuelve (x0, y, dir A)."""
    base = X._reach(g, markers, X._starts(g, markers))
    pts = X._marker_cells(g, markers)
    warps = _warp_cells(g, markers)
    best = None
    for y in range(1, len(g) - 1):
        x = 1
        while x < len(g[0]) - 1:
            if g[y][x] in X.FLOOR and (x, y) in base:
                x1 = x
                while x1 < len(g[0]) - 1 and g[y][x1] in X.FLOOR and (x1, y) in base:
                    x1 += 1
                run = x1 - x
                if run >= LANE + 2:
                    x0 = x + (run - LANE) // 2
                    cells = [(i, y) for i in range(x0, x0 + LANE)]
                    if not any(c in keep for c in cells):
                        dmin = min((abs(i - a) + abs(y - b) for i, _ in cells for a, b in pts), default=99)
                        # que haya paso por arriba o por abajo (la corriente nunca es el único camino)
                        side = all(X._walkable(g, markers, i, y - 1) for i, _ in cells) or \
                            all(X._walkable(g, markers, i, y + 1) for i, _ in cells)
                        if dmin >= 2 and side:
                            key = (min(dmin, 6), run, -y)
                            if best is None or key > best[0]:
                                best = (key, x0, y)
                x = x1
            else:
                x += 1
    if best is None:
        REPORT.append(f"{mid}: sin franja libre para una corriente (sólo eventos)")
        return None
    _, x0, y = best
    cx = x0 + LANE // 2
    wx = min(warps, key=lambda w: abs(w[0] - cx) + abs(w[1] - y))[0] if warps else len(g[0])
    return x0, y, (">" if wx >= cx else "<")


def _inject_talk():
    by_anchor = {}
    for t in TOPICS:
        by_anchor.setdefault(t["before"], []).append({"if": t["cond"], "d": t["id"]})
    for anchor, entry in EXTRA_TALK:
        by_anchor.setdefault(anchor, []).append(entry)
    done = set()
    for mid, m in MAPS.items():
        for mk in m["meta"].get("markers", {}).values():
            talk = mk.get("talk")
            if not isinstance(talk, list):
                continue
            ids = [e.get("d") for e in talk]
            for anchor, entries in by_anchor.items():
                if anchor in ids and not any(e["d"] in ids for e in entries):
                    i = ids.index(anchor)
                    talk[i:i] = [dict(e) for e in entries]
                    ids = [e.get("d") for e in talk]
                    done.add(anchor)
    missing = set(by_anchor) - done
    if missing:
        raise RuntimeError(f"anclas de charla sin NPC: {sorted(missing)}")


def apply():
    _inject_talk()
    for mid, per in CFG.items():
        m = MAPS[mid]
        meta = m["meta"]
        g = X._grid(mid)
        markers = meta["markers"]
        keep = set()
        for s in meta.get("secrets", []):
            keep.add(tuple(s["entrance"]))
        lane = None
        for E, cfg in per.items():
            cond = f"ending:{E}"
            rows = []
            if cfg.get("lane") and lane is None:
                lane = _lane(mid, g, markers, keep) or False
            if cfg.get("lane") and lane:
                x0, y, d = lane
                if E == "C":
                    d = "<" if d == ">" else ">"
                rows += [[x0 + i, y, d] for i in range(LANE)]
            if cfg.get("strip"):
                lane_cells = {(lane[0] + i, lane[1]) for i in range(LANE)} if lane else set()
                for yy, r in enumerate(g):
                    for xx, c in enumerate(r):
                        if c in "<>^v" and (xx, yy) not in keep and (xx, yy) not in lane_cells:
                            rows.append([xx, yy, "."])
            if rows:
                meta.setdefault("ending_rows", {})[E] = rows
            if cfg.get("tint"):
                meta.setdefault("ending_tint", {})[E] = cfg["tint"]
            for sp, n in cfg.get("visitors", []):
                meta["spawns"].append({"s": sp, "n": n, "if": cond, "visitor": True})
            for ev in cfg.get("events", []):
                e = dict(ev)
                e["if"] = cond
                if E == "C":
                    e["count"] = "fenomenos"
                if E == "A" and e["type"] == "recovery":
                    e["visitor"] = True
                meta["events"].append(e)
            if cfg.get("beacon"):
                ch = X._free_letter(markers, g)
                markers[ch] = {"kind": "prop", "sprite": "beacon_off", "id": f"baliza_sup_{mid}", "cond": cond,
                               "sprite_if": [{"if": f"flag:baliza_sup_{mid}", "sprite": "beacon"}],
                               "d": f"b_baliza_{mid}"}
                pos = X._place(mid, g, markers, ch, True, [])
                meta["pois"].append({"name": "Baliza de supervisión", "x": pos[0], "y": pos[1], "if": cond})
            if cfg.get("ruy"):
                ch = X._free_letter(markers, g)
                markers[ch] = {"kind": "npc", "char": "tecnico", "face": "down", "cond": cond,
                               "talk": [{"d": "ruy_borde"}]}
                X._place(mid, g, markers, ch, True, [])
        m["rows"] = ["".join(r) for r in g]
        REPORT.append(f"{mid}: " + ", ".join(f"{E}:{len(meta.get('ending_rows', {}).get(E, []))}" for E in per))
    # Ruy se muda al Borde en el final B
    for mk in MAPS["refugio"]["meta"]["markers"].values():
        if mk.get("char") == "tecnico":
            mk["cond"] = "!ending:B"


apply()
