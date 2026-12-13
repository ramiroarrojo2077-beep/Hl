"""Fuente de verdad de los mapas de THE DEEP -> the_deep/data/maps/<id>.txt + <id>.json

Cada mapa es ASCII (ver leyenda en scripts/world/map_builder.gd) + metadatos.
Los marcadores son letras definidas en "markers". Las coordenadas de destino de los warps se
pueden indicar con "at": letra del marcador destino (+ dx/dy) y se resuelven aquí.
"""
import json, os, sys
from collections import deque

ROOT = os.path.join(os.path.dirname(__file__), "..", "..", "the_deep")
OUT = os.path.join(ROOT, "data", "maps")
sys.path.insert(0, os.path.dirname(__file__))
from mapdef import MAPS  # noqa: E402
import importlib  # noqa: E402
for _m in ("maps_station", "maps_reef", "maps_forest", "maps_ruins", "maps_deep"):
    if os.path.exists(os.path.join(os.path.dirname(__file__), _m + ".py")):
        importlib.import_module(_m)
import explore  # noqa: E402  capa de exploración (secretos, bitácoras, descanso, eventos)
explore.apply()
import endings  # noqa: E402,F401  consecuencias de los finales A/B/C y charlas que vuelven

LEGAL = set(".,:#%\"0+~X><^v12345678&@=")
WALK = set(".,:\"0><^v")


def find(rows, ch):
    out = []
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c == ch:
                out.append((x, y))
    return out


def build():
    os.makedirs(OUT, exist_ok=True)
    errors = []
    for mid, m in MAPS.items():
        rows = m["rows"]
        w = max(len(r) for r in rows)
        for i, r in enumerate(rows):
            if len(r) != w:
                errors.append(f"{mid}: fila {i} mide {len(r)} (esperado {w})")
        markers = m["meta"].get("markers", {})
        for y, r in enumerate(rows):
            for x, c in enumerate(r):
                if c not in LEGAL and c not in markers:
                    errors.append(f"{mid}: carácter desconocido '{c}' en {x},{y}")
        for k in markers:
            if k in LEGAL:
                errors.append(f"{mid}: marcador '{k}' choca con la leyenda")
    # resolver destinos de warps
    for mid, m in MAPS.items():
        for k, d in m["meta"].get("markers", {}).items():
            if d.get("kind") == "warp" and "at" in d:
                to = d["to"]
                if to not in MAPS:
                    print(f"AVISO {mid}: warp '{k}' a mapa aún inexistente {to}")
                    continue
                pos = find(MAPS[to]["rows"], d["at"])
                if not pos:
                    errors.append(f"{mid}: warp '{k}' -> {to} marcador '{d['at']}' no encontrado")
                    continue
                x, y = pos[0]
                d["tx"] = x + d.get("dx", 0)
                d["ty"] = y + d.get("dy", 0)
                tr = MAPS[to]["rows"]
                if not (0 <= d["ty"] < len(tr) and 0 <= d["tx"] < len(tr[0])):
                    errors.append(f"{mid}: warp '{k}' destino fuera del mapa")
                else:
                    c = tr[d["ty"]][d["tx"]]
                    tm = MAPS[to]["meta"].get("markers", {})
                    fc = tm[c].get("floor", ".") if c in tm else c
                    if fc not in WALK:
                        errors.append(f"{mid}: warp '{k}' -> {to} cae en '{c}' ({d['tx']},{d['ty']})")
                del d["at"]
                d.pop("dx", None)
                d.pop("dy", None)
    for mid, m in MAPS.items():
        meta = m["meta"]
        for poi in meta.get("pois", []):
            if "at" in poi:
                x, y = find(m["rows"], poi.pop("at"))[0]
                poi["x"], poi["y"] = x, y
    if errors:
        print("\n".join(errors))
        sys.exit(1)
    for mid, m in MAPS.items():
        with open(os.path.join(OUT, mid + ".txt"), "w") as f:
            f.write("\n".join(m["rows"]) + "\n")
        with open(os.path.join(OUT, mid + ".json"), "w") as f:
            json.dump(m["meta"], f, ensure_ascii=False, indent=1)
    print("mapas:", ", ".join(f"{k} {len(v['rows'][0])}x{len(v['rows'])}" for k, v in MAPS.items()))


def reach(mid, start, opened=True):
    """Casillas alcanzables (para validar). opened=True considera abiertas las puertas con llave."""
    m = MAPS[mid]
    rows = m["rows"]
    markers = m["meta"].get("markers", {})
    h, w = len(rows), len(rows[0])
    seen = {start}
    q = deque([start])
    solid_props = set()
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if not (0 <= nx < w and 0 <= ny < h) or (nx, ny) in seen:
                continue
            c = rows[ny][nx]
            if c in markers:
                d = markers[c]
                if d.get("kind") in ("npc",) or (d.get("kind", "prop") in ("prop", "chest") and d.get("solid", True)):
                    continue
                c = d.get("floor", ".")
            ok = c in WALK or (opened and c in "&@=")
            if ok:
                seen.add((nx, ny))
                q.append((nx, ny))
    return seen


if __name__ == "__main__":
    build()
