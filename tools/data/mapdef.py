"""Registro común de mapas (lo usan los módulos maps_*.py)."""
MAPS = {}


def M(id, rows, **meta):
    assert id not in MAPS, id
    MAPS[id] = {"rows": [r for r in rows], "meta": meta}
