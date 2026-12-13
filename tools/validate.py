#!/usr/bin/env python3
"""Validador de datos de THE DEEP.

Revisa la coherencia de todos los JSON del juego antes de exportar:
criaturas, retratos y expresiones, diálogos (personajes, etiquetas, saltos,
llamadas, eventos), mapas (marcadores, warps, conexiones, spawns), objetos,
recetas, misiones, condiciones y banderas.

Uso:  python3 tools/validate.py [--report RUTA] [--strict]
Sale con código 1 si hay ERRORES (las ADVERTENCIAS no bloquean salvo --strict).
Escribe un informe legible (por defecto build/validation_report.txt).
"""
import json
import os
import re
import struct
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = os.path.join(ROOT, "the_deep")
DATA = os.path.join(GAME, "data")

errors: list[str] = []
warnings: list[str] = []
notes: list[str] = []


def err(msg):
    errors.append(msg)


def warn(msg):
    warnings.append(msg)


def note(msg):
    notes.append(msg)


def load(rel):
    path = os.path.join(DATA, rel)
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:  # noqa: BLE001
        err(f"JSON inválido o ausente: data/{rel}: {e}")
        return None


def png_size(path):
    with open(path, "rb") as f:
        head = f.read(24)
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    return struct.unpack(">II", head[16:24])


# ------------------------------------------------------------------ carga
characters = load("characters.json") or {}
creatures = load("creatures.json") or {}
items = load("items.json") or {}
recipes = load("recipes.json") or {}
quests = load("quests.json") or {}
shops = load("shops.json") or {}
lore = load("lore.json") or {}
props_def = load("props.json") or {}
expressions = load("expressions.json") or {}
layout = load("portrait_layout.json") or {}
world = load("world.json") or {}
manifest = load("manifest.json") or {}

dialogues: dict = {}
dialogue_file: dict = {}
for name in manifest.get("dialogues", []):
    d = load(f"dialogues/{name}.json")
    if d is None:
        continue
    for k, v in d.items():
        if k in dialogues:
            err(f"Diálogo duplicado '{k}' en {name}.json y {dialogue_file[k]}.json")
        dialogues[k] = v
        dialogue_file[k] = name
for fn in os.listdir(os.path.join(DATA, "dialogues")):
    if fn.endswith(".json") and fn[:-5] not in manifest.get("dialogues", []):
        err(f"data/dialogues/{fn} no figura en manifest.json (no se carga)")

maps: dict = {}
map_rows: dict = {}
for fn in sorted(os.listdir(os.path.join(DATA, "maps"))):
    if fn.endswith(".json"):
        mid = fn[:-5]
        m = load(f"maps/{fn}")
        txt = os.path.join(DATA, "maps", mid + ".txt")
        if not os.path.exists(txt):
            err(f"Mapa {mid}: falta {mid}.txt")
            continue
        with open(txt, encoding="utf-8") as f:
            rows = f.read().split("\n")
        rows = [r for r in rows if r != ""]
        maps[mid] = m or {}
        map_rows[mid] = rows
        w = {len(r) for r in rows}
        if len(w) != 1:
            err(f"Mapa {mid}: filas de distinto ancho {sorted(w)}")

music = {f[:-4] for f in os.listdir(os.path.join(GAME, "assets/audio/music")) if f.endswith(".ogg")}
sfx = {f[:-4] for f in os.listdir(os.path.join(GAME, "assets/audio/sfx")) if f.endswith(".wav")}

# ------------------------------------------------------------------ expresiones
SPECIAL_EXPR = {}  # por personaje: {char: {expr: fila}} (se completa en data.gd si existe)
if isinstance(expressions, dict) and "global" in expressions:
    GLOBAL_ALIAS = expressions.get("global", {})
    PER_CHAR = expressions.get("characters", {})
else:
    GLOBAL_ALIAS = expressions
    PER_CHAR = {}


def norm_expr(e: str) -> str:
    e = e.strip().lower().replace(" ", "_").replace("-", "_")
    for a, b in (("á", "a"), ("é", "e"), ("í", "i"), ("ó", "o"), ("ú", "u")):
        e = e.replace(a, b)
    return e


def portrait_key(cid):
    c = characters.get(cid, {})
    return str(c.get("portrait", cid))


def resolve_expr(cid, expr):
    """Replica Data.resolve_expression. Devuelve (fila, via)."""
    key = portrait_key(cid)
    rows = layout.get(key, ["normal"])
    e = norm_expr(expr)
    if e in rows:
        return rows.index(e), "directa"
    per = PER_CHAR.get(key, {})
    if e in per and per[e] in rows:
        return rows.index(per[e]), "personaje"
    al = GLOBAL_ALIAS.get(e, "")
    if al in rows:
        return rows.index(al), "global"
    if al in per and per[al] in rows:
        return rows.index(per[al]), "personaje"
    return 0, "neutral"


expr_fallbacks: dict = {}

# ------------------------------------------------------------------ personajes / retratos
for cid, c in characters.items():
    key = c.get("portrait", cid)
    for opt in c.get("portrait_if", []):
        if opt.get("portrait") not in layout:
            err(f"Personaje {cid}: portrait_if usa retrato sin layout '{opt.get('portrait')}'")
    for k in [key] + [o.get("portrait") for o in c.get("portrait_if", [])]:
        png = os.path.join(GAME, "assets/portraits", f"{k}.png")
        if not os.path.exists(png):
            err(f"Personaje {cid}: falta retrato assets/portraits/{k}.png")
            continue
        size = png_size(png)
        rows = layout.get(k)
        if rows is None:
            err(f"Retrato {k}: no tiene filas en portrait_layout.json")
        elif size and size[1] // 40 != len(rows):
            err(f"Retrato {k}: el PNG tiene {size[1] // 40} filas y el layout {len(rows)}")
    wave = c.get("voice", {}).get("wave", "blip_a")
    if wave not in sfx:
        err(f"Personaje {cid}: voz '{wave}' sin sonido")

# ------------------------------------------------------------------ condiciones
COND_ATOMS = {"flag", "item", "count", "tool", "quest", "step", "species", "seen",
              "known", "var", "ending", "map", "visited", "recipe"}
flags_read: dict = {}
flags_set: set = set()
vars_read: set = set()
vars_set: set = set()


def check_cond(expr, where):
    if expr is None:
        return
    expr = str(expr).strip()
    if expr == "":
        return
    if "(" in expr or ")" in expr:
        err(f"{where}: la condición '{expr}' usa paréntesis (no soportados)")
    for alt in expr.split("|"):
        for part in alt.split("&"):
            a = part.strip()
            if a.startswith("!"):
                a = a[1:].strip()
            if a in ("", "always", "never"):
                continue
            if a.startswith("species"):
                if not re.fullmatch(r"species(>=|<=|==|>|<)\d+", a):
                    err(f"{where}: átomo de especies mal formado '{a}'")
                continue
            p = a.split(":")
            kind = p[0]
            if kind not in COND_ATOMS:
                err(f"{where}: átomo desconocido '{a}'")
                continue
            if len(p) < 2 or p[1] == "":
                err(f"{where}: átomo incompleto '{a}'")
                continue
            if kind == "flag":
                flags_read.setdefault(p[1], where)
            elif kind in ("item", "tool"):
                if p[1] not in items:
                    err(f"{where}: objeto inexistente en condición '{a}'")
            elif kind == "count":
                iid = re.split(r">=|<=|==|>|<", p[1])[0]
                if iid not in items:
                    err(f"{where}: objeto inexistente en condición '{a}'")
            elif kind == "quest":
                if p[1] not in quests:
                    err(f"{where}: misión inexistente en condición '{a}'")
                if len(p) > 2 and p[2] not in ("active", "done", "none", "started"):
                    err(f"{where}: estado de misión inválido '{a}'")
            elif kind == "step":
                m = re.fullmatch(r"([a-z0-9_]+)(>=|<=|==|>|<)(\d+)", p[1])
                if not m:
                    err(f"{where}: átomo step mal formado '{a}'")
                elif m.group(1) not in quests:
                    err(f"{where}: misión inexistente en '{a}'")
                elif int(m.group(3)) > len(quests[m.group(1)].get("steps", [])):
                    err(f"{where}: '{a}' supera los pasos de la misión")
            elif kind in ("seen", "known"):
                if p[1] not in creatures:
                    err(f"{where}: especie inexistente en '{a}'")
            elif kind == "var":
                vars_read.add(re.split(r">=|<=|==|>|<", p[1])[0])
            elif kind == "ending":
                if p[1] not in ("A", "B", "C"):
                    err(f"{where}: final desconocido '{a}'")
            elif kind in ("map", "visited"):
                if p[1] not in maps:
                    err(f"{where}: mapa inexistente '{a}'")
            elif kind == "recipe":
                if p[1] not in recipes:
                    err(f"{where}: receta inexistente '{a}'")


# ------------------------------------------------------------------ eventos
DIRECTOR_EVENTS = {"wait", "move", "move_async", "face", "emote", "warp", "fade_out", "fade_in",
                   "flash", "shake", "sfx", "music", "music_stop", "music_map", "jingle",
                   "sonar_fx", "pulse", "follower", "follower_off", "hide", "refresh", "open_tile",
                   "item_get", "discovery", "craft", "rest", "save_prompt", "shop", "lore", "dex",
                   "credits", "chapter", "toast", "end", "say", "heal_fx", "open_gate"}
STATE_EVENTS = {"flag", "unflag", "var", "addvar", "give", "take", "quest", "recipe", "heal",
                "ending", "objective", "register", "shelter"}
EXTRA_EVENTS: set = set()  # eventos añadidos por fases posteriores (ver director.gd)
called_dialogues: set = set()
warp_edges: list = []  # (from_map, to_map, origen)


def tile_ok(mid, x, y):
    rows = map_rows.get(mid)
    if rows is None:
        return False, "mapa inexistente"
    if y < 0 or y >= len(rows) or x < 0 or x >= len(rows[0]):
        return False, "fuera del mapa"
    ch = rows[y][x]
    if ch in "#%~X+" or "1" <= ch <= "8":
        return False, f"tile no caminable '{ch}'"
    return True, ch


def check_event(ev, where, src_map=None):
    ev = str(ev)
    p = ev.split(":")
    cmd = p[0]
    if cmd not in DIRECTOR_EVENTS and cmd not in STATE_EVENTS and cmd not in EXTRA_EVENTS:
        err(f"{where}: evento desconocido '{ev}'")
        return
    if cmd in ("flag",):
        flags_set.add(p[1])
    elif cmd == "unflag":
        pass
    elif cmd in ("var",):
        vars_set.add(p[1].split("=")[0])
    elif cmd == "addvar":
        vars_set.add(p[1])
    elif cmd in ("give", "take", "item_get"):
        if len(p) < 2 or p[1] not in items:
            err(f"{where}: objeto inexistente en '{ev}'")
    elif cmd == "quest":
        if len(p) < 3 or p[1] not in ("start", "step", "next", "done") or p[2] not in quests:
            err(f"{where}: evento de misión inválido '{ev}'")
    elif cmd == "recipe":
        if p[1] not in recipes:
            err(f"{where}: receta inexistente '{ev}'")
    elif cmd in ("register", "discovery"):
        if p[1] not in creatures:
            err(f"{where}: especie inexistente '{ev}'")
    elif cmd == "ending":
        if p[1] not in ("A", "B", "C"):
            err(f"{where}: final inválido '{ev}'")
    elif cmd == "shelter":
        ok, why = tile_ok(p[1], int(p[2]), int(p[3]))
        if not ok:
            err(f"{where}: refugio inválido '{ev}' ({why})")
    elif cmd == "warp":
        if len(p) < 4:
            err(f"{where}: warp incompleto '{ev}'")
            return
        ok, why = tile_ok(p[1], int(p[2]), int(p[3]))
        if not ok:
            err(f"{where}: warp a destino inválido '{ev}' ({why})")
        warp_edges.append((src_map, p[1], where))
    elif cmd in ("sfx",):
        if p[1] not in sfx:
            err(f"{where}: sonido inexistente '{ev}'")
    elif cmd in ("music", "jingle"):
        if p[1] not in music and not (cmd == "jingle" and p[1] in sfx):
            err(f"{where}: música inexistente '{ev}'")
    elif cmd == "shop":
        if p[1] not in shops:
            err(f"{where}: tienda inexistente '{ev}'")
    elif cmd == "lore":
        if p[1] not in lore:
            err(f"{where}: documento inexistente '{ev}'")
    elif cmd == "open_gate":
        if not any(p[1] in mm.get("gates", {}) for mm in maps.values()):
            err(f"{where}: compuerta inexistente '{ev}'")
    elif cmd == "open_tile":
        if src_map and len(p) >= 3:
            rows = map_rows.get(src_map, [])
            x, y = int(p[1]), int(p[2])
            if not (0 <= y < len(rows) and 0 <= x < len(rows[0])):
                err(f"{where}: open_tile fuera del mapa '{ev}'")
    elif cmd in ("move", "move_async"):
        if len(p) < 3 or not re.fullmatch(r"[UDLRudlr0-9]*", p[2]):
            err(f"{where}: ruta de movimiento inválida '{ev}'")
    elif cmd == "emote":
        if len(p) < 3:
            err(f"{where}: emote incompleto '{ev}'")


# ------------------------------------------------------------------ diálogos
dialogue_maps: dict = {}  # diálogo -> mapas desde donde se dispara


def steps_of(d):
    return d if isinstance(d, list) else d.get("steps", [])


def check_dialogue(did, d):
    steps = steps_of(d)
    if not steps:
        warn(f"Diálogo '{did}' vacío")
    labels = set()
    for s in steps:
        if isinstance(s, dict) and "label" in s:
            if s["label"] in labels:
                err(f"Diálogo '{did}': etiqueta duplicada '{s['label']}'")
            labels.add(s["label"])
    src_maps = dialogue_maps.get(did, {None})
    src = next(iter(src_maps)) if len(src_maps) == 1 else None

    def walk(st, where):
        if isinstance(st, str):
            return
        if not isinstance(st, dict):
            err(f"{where}: paso con tipo inválido")
            return
        known = {"text", "who", "expr", "radio", "choices", "do", "if", "goto", "else", "label",
                 "call", "random", "pre", "sound", "end", "name"}
        for k in st:
            if k not in known:
                err(f"{where}: clave desconocida '{k}'")
        check_cond(st.get("if"), where)
        for k in ("goto", "else"):
            if k in st and st[k] not in labels:
                err(f"{where}: {k} a etiqueta inexistente '{st[k]}'")
        if "call" in st:
            called_dialogues.add(st["call"])
            if st["call"] not in dialogues:
                err(f"{where}: call a diálogo inexistente '{st['call']}'")
        for k in ("do", "pre"):
            if k in st:
                evs = st[k] if isinstance(st[k], list) else [st[k]]
                for ev in evs:
                    check_event(ev, where, src)
        if "sound" in st and st["sound"] not in sfx:
            err(f"{where}: sonido inexistente '{st['sound']}'")
        who = st.get("who")
        if who and who != "self":
            if who not in characters:
                err(f"{where}: personaje inexistente '{who}'")
            elif "text" in st:
                expr = str(st.get("expr", ""))
                if expr:
                    row, via = resolve_expr(who, expr)
                    if via == "neutral" and norm_expr(expr) not in ("normal", "neutro"):
                        expr_fallbacks.setdefault((portrait_key(who), norm_expr(expr)), []).append(where)
        if "choices" in st:
            if "text" not in st:
                err(f"{where}: choices sin text")
            if not st["choices"]:
                err(f"{where}: choices vacío")
            for i, c in enumerate(st["choices"]):
                cw = f"{where} opción {i + 1}"
                if "text" not in c:
                    err(f"{cw}: sin texto")
                check_cond(c.get("if"), cw)
                if "goto" in c and c["goto"] not in labels:
                    err(f"{cw}: goto a etiqueta inexistente '{c['goto']}'")
                for ev in (c.get("do", []) if isinstance(c.get("do", []), list) else [c["do"]]):
                    check_event(ev, cw, src)
            if all(c.get("if") for c in st["choices"]):
                warn(f"{where}: todas las opciones tienen condición (podría quedar sin opciones)")
        if "random" in st:
            for j, r in enumerate(st["random"]):
                walk(r, f"{where} random {j + 1}")

    for i, s in enumerate(steps):
        walk(s, f"Diálogo '{did}' paso {i + 1}")


# ------------------------------------------------------------------ mapas
def map_dialogue_refs(mid, m):
    refs = []
    for ch, mk in m.get("markers", {}).items():
        w = f"Mapa {mid} marcador '{ch}'"
        if mk.get("d"):
            refs.append((mk["d"], w))
        for t in mk.get("talk", []):
            refs.append((t.get("d", ""), w))
        for t in mk.get("d_if", []):
            refs.append((t.get("d", ""), w))
        if mk.get("sonar"):
            s = mk["sonar"]
            refs.append((s if isinstance(s, str) else s.get("d", ""), w))
        if mk.get("fail"):
            refs.append((mk["fail"], w))
    for i, wt in enumerate(m.get("watch", [])):
        refs.append((wt.get("d", ""), f"Mapa {mid} watch {i + 1}"))
    for i, wt in enumerate(m.get("on_enter", [])):
        refs.append((wt.get("d", ""), f"Mapa {mid} on_enter {i + 1}"))
    for i, bs in enumerate(m.get("bosses", [])):
        for k in ("intro", "again", "outro"):
            refs.append((bs.get(k, ""), f"Mapa {mid} centinela {bs.get('id', i + 1)} ({k})"))
    return refs


for mid, m in maps.items():
    for did, w in map_dialogue_refs(mid, m):
        if did:
            dialogue_maps.setdefault(did, set()).add(mid)

used_dialogues: set = set()
for mid, m in maps.items():
    rows = map_rows[mid]
    H, W = len(rows), len(rows[0]) if rows else 0
    present = {ch for r in rows for ch in r}
    markers = m.get("markers", {})
    for k in ("name", "region", "tileset", "music"):
        if k not in m:
            err(f"Mapa {mid}: falta '{k}'")
    if m.get("music") and m["music"] not in music:
        err(f"Mapa {mid}: música inexistente '{m['music']}'")
    for mi in m.get("music_if", []):
        check_cond(mi.get("if"), f"Mapa {mid} music_if")
        if mi.get("m") not in music:
            err(f"Mapa {mid}: music_if con música inexistente '{mi.get('m')}'")
    for ch, mk in markers.items():
        w = f"Mapa {mid} marcador '{ch}'"
        if ch not in present:
            warn(f"{w}: definido pero no aparece en el mapa")
        kind = mk.get("kind", "prop")
        check_cond(mk.get("cond"), w)
        check_cond(mk.get("req"), w)
        for t in mk.get("talk", []) + mk.get("d_if", []):
            check_cond(t.get("if"), w)
        for fi in mk.get("frame_if", []) + mk.get("sprite_if", []):
            check_cond(fi.get("if"), w)
            if "sprite" in fi and fi["sprite"] not in props_def:
                err(f"{w}: sprite_if con sprite inexistente '{fi['sprite']}'")
        if mk.get("once"):
            flags_set.add(mk["once"])
        if mk.get("id"):
            pass
        if kind == "npc":
            if mk.get("char") not in characters:
                err(f"{w}: NPC con personaje inexistente '{mk.get('char')}'")
        elif kind == "warp":
            to = mk.get("to")
            if to not in maps:
                err(f"{w}: warp a mapa inexistente '{to}'")
                continue
            for y, r in enumerate(rows):
                for x, c in enumerate(r):
                    if c != ch:
                        continue
                    tx = mk["tx"] if "tx" in mk else x + mk.get("dx", 0)
                    ty = mk["ty"] if "ty" in mk else y + mk.get("dy", 0)
                    ok, why = tile_ok(to, tx, ty)
                    if not ok:
                        err(f"{w} ({x},{y}): destino {to}:{tx},{ty} inválido ({why})")
                    else:
                        tm = maps[to].get("markers", {}).get(why, {})
                        if tm.get("kind") == "warp":
                            err(f"{w} ({x},{y}): destino {to}:{tx},{ty} cae sobre otro warp (bucle)")
            warp_edges.append((mid, to, w))
            if mk.get("dir") and mk["dir"] not in ("up", "down", "left", "right"):
                err(f"{w}: dirección inválida '{mk['dir']}'")
        elif kind in ("item", "chest", "hidden"):
            if mk.get("item", "concha") not in items:
                err(f"{w}: objeto inexistente '{mk.get('item')}'")
        elif kind in ("prop", "trigger"):
            spr = mk.get("sprite")
            if spr and spr not in props_def:
                err(f"{w}: sprite de prop inexistente '{spr}'")
        elif kind == "spawn":
            pass
        else:
            err(f"{w}: tipo de marcador desconocido '{kind}'")
    for did, w in map_dialogue_refs(mid, m):
        if did == "":
            continue
        used_dialogues.add(did)
        if did not in dialogues:
            err(f"{w}: diálogo inexistente '{did}'")
    for i, wt in enumerate(m.get("watch", []) + m.get("on_enter", [])):
        check_cond(wt.get("if"), f"Mapa {mid} watch/on_enter {i + 1}")
        if wt.get("once"):
            flags_set.add(wt["once"])
    # centinelas: tipo conocido, arena dentro del mapa, punto de aparición libre, recompensas reales
    SENTINEL_KINDS = {"mantenimiento", "abisal", "nucleo"}
    for i, bs in enumerate(m.get("bosses", [])):
        w = f"Mapa {mid} centinela {bs.get('id', i + 1)}"
        if bs.get("kind") not in SENTINEL_KINDS:
            err(f"{w}: tipo de centinela desconocido '{bs.get('kind')}'")
        check_cond(bs.get("if"), w)
        if bs.get("id"):
            flags_set.add(bs["id"])
            flags_set.add("visto_" + bs["id"])
        ax, ay, aw, ah = bs.get("area", [0, 0, 0, 0])
        if ax < 0 or ay < 0 or ax + aw > W or ay + ah > H or aw < 5 or ah < 5:
            err(f"{w}: arena fuera del mapa o demasiado chica {bs.get('area')}")
        at = bs.get("at", [-1, -1])
        if not (ax <= at[0] < ax + aw and ay <= at[1] < ay + ah):
            err(f"{w}: aparece fuera de su arena {at}")
        elif rows[at[1]][at[0]] in "#%X":
            err(f"{w}: aparece dentro de un muro {at}")
        free = sum(1 for yy in range(ay, ay + ah) for xx in range(ax, ax + aw)
                   if 0 <= yy < H and 0 <= xx < W and rows[yy][xx] not in "#%X~+12345678")
        if free < 30:
            err(f"{w}: arena con muy poco espacio libre ({free} casillas)")
        for it in bs.get("reward", {}):
            if it not in items:
                err(f"{w}: recompensa inexistente '{it}'")
        if not bs.get("outro"):
            warn(f"{w}: sin diálogo de cierre (la bandera la pone el código)")
    for i, sp in enumerate(m.get("spawns", [])):
        w = f"Mapa {mid} spawn {i + 1}"
        if sp.get("s") not in creatures:
            err(f"{w}: especie inexistente '{sp.get('s')}'")
        check_cond(sp.get("if"), w)
        a = sp.get("area")
        if a:
            if a[0] < 0 or a[1] < 0 or a[0] + a[2] > W or a[1] + a[3] > H:
                err(f"{w}: área fuera del mapa {a}")
            else:
                free = sum(1 for yy in range(a[1], a[1] + a[3]) for xx in range(a[0], a[0] + a[2])
                           if tile_ok(mid, xx, yy)[0])
                if free == 0:
                    err(f"{w}: área sin agua libre {a}")
        ch = float(sp.get("chance", 1.0))
        if not 0 < ch <= 1:
            err(f"{w}: probabilidad inválida {ch}")
    for i, ev in enumerate(m.get("events", [])):
        w = f"Mapa {mid} evento {i + 1}"
        if ev.get("count"):
            vars_set.add(ev["count"])
        if ev.get("type") not in ("school_pass", "recovery", "current_shift", "bubbles", "glow", "flicker", "tremor", "song"):
            err(f"{w}: tipo desconocido '{ev.get('type')}'")
        if ev.get("s") and ev["s"] not in creatures:
            err(f"{w}: especie inexistente '{ev['s']}'")
        if ev.get("item") and ev["item"] not in items:
            err(f"{w}: objeto inexistente '{ev['item']}'")
        check_cond(ev.get("if"), w)
    for gid, gt in m.get("gates", {}).items():
        ok, why = (True, "")
        rows_ = map_rows[mid]
        if rows_[gt[1]][gt[0]] not in "@&=":
            err(f"Mapa {mid}: compuerta '{gid}' no está sobre roca/puerta ({rows_[gt[1]][gt[0]]})")
    for i, poi in enumerate(m.get("pois", [])):
        if isinstance(poi, dict):
            x, y = poi.get("x", -1), poi.get("y", -1)
            if not (0 <= y < H and 0 <= x < W):
                err(f"Mapa {mid} POI {i + 1}: fuera del mapa")

# world.json: regiones y conexiones
world_maps = set()
for rid, r in world.get("regions", {}).items():
    for mm in r.get("maps", []):
        world_maps.add(mm)
        if mm not in maps:
            err(f"world.json región {rid}: mapa inexistente '{mm}'")
    for ln in r.get("links", []):
        if ln not in world.get("regions", {}):
            err(f"world.json región {rid}: enlace a región inexistente '{ln}'")
for mid in maps:
    if mid not in world_maps:
        warn(f"Mapa {mid} no pertenece a ninguna región de world.json (no aparece en la carta)")
    reg = maps[mid].get("region")
    if reg and reg not in world.get("regions", {}):
        warn(f"Mapa {mid}: región '{reg}' no está en world.json")
for i, wt in enumerate(world.get("watch", [])):
    check_cond(wt.get("if"), f"world.json watch {i + 1}")
    if wt.get("d") and wt["d"] not in dialogues:
        err(f"world.json watch {i + 1}: diálogo inexistente '{wt['d']}'")
    used_dialogues.add(wt.get("d", ""))

# ------------------------------------------------------------------ diálogos (con contexto de mapa)
for did, d in dialogues.items():
    check_dialogue(did, d)

# diálogos referenciados desde GDScript
gd_dialogue_refs = set()
gd_flag_sets = set()
for base, _, files in os.walk(os.path.join(GAME, "scripts")):
    for fn in files:
        if not fn.endswith(".gd"):
            continue
        src = open(os.path.join(base, fn), encoding="utf-8").read()
        for m_ in re.finditer(r'play_dialogue\(\s*"([a-z0-9_]+)"', src):
            gd_dialogue_refs.add(m_.group(1))
        for m_ in re.finditer(r'"(sys_[a-z0-9_]+|sub_[a-z0-9_]+)"', src):
            gd_dialogue_refs.add(m_.group(1))
        for m_ in re.finditer(r'set_flag\(\s*"([a-z0-9_]+)"', src):
            gd_flag_sets.add(m_.group(1))
        for m_ in re.finditer(r'set_flag\(\s*"([a-z0-9_]+)"\s*\+', src):
            gd_flag_sets.add(m_.group(1) + "*")
for did in gd_dialogue_refs:
    used_dialogues.add(did)
    if did not in dialogues:
        err(f"GDScript referencia el diálogo inexistente '{did}'")
flags_set |= gd_flag_sets

# objetos con diálogo de uso
for iid, it in items.items():
    u = it.get("use", {})
    if isinstance(u, dict) and u.get("dialogue"):
        used_dialogues.add(u["dialogue"])
        if u["dialogue"] not in dialogues:
            err(f"Objeto {iid}: diálogo de uso inexistente '{u['dialogue']}'")

# el motor arma "follow_<personaje>" al hablarle a quien te acompaña (world.gd, _spawn_follower)
for did in dialogues:
    if did.startswith("follow_"):
        used_dialogues.add(did)

reachable = set(used_dialogues) | called_dialogues
for did, d in dialogues.items():
    for s in steps_of(d):
        if isinstance(s, dict):
            for c in s.get("choices", []):
                pass
orphans = sorted(set(dialogues) - reachable)
for did in orphans:
    warn(f"Diálogo '{did}' ({dialogue_file[did]}.json) no se referencia desde ningún mapa, objeto, script ni call")

# ------------------------------------------------------------------ objetos / recetas / tiendas
ICON_COLS = None
items_png = os.path.join(GAME, "assets/sprites/items.png")
if os.path.exists(items_png):
    s = png_size(items_png)
    if s:
        ICON_COLS = (s[0] // 16) * (s[1] // 16)
VALID_CATS = {"consumible", "equipo", "herramienta", "material", "archivo", "especial"}
for iid, it in items.items():
    for k in ("name", "cat", "desc"):
        if not it.get(k):
            err(f"Objeto {iid}: falta '{k}'")
    if it.get("cat") not in VALID_CATS:
        err(f"Objeto {iid}: categoría inválida '{it.get('cat')}'")
    if ICON_COLS is not None and int(it.get("icon", 0)) >= ICON_COLS:
        err(f"Objeto {iid}: icono {it.get('icon')} fuera de items.png")
    if it.get("cat") == "equipo" and it.get("slot") not in ("tank", "suit", "fins"):
        err(f"Objeto {iid}: equipo sin ranura válida ({it.get('slot')})")
    if it.get("read") and it["read"] not in lore:
        err(f"Objeto {iid}: documento inexistente '{it['read']}'")

obtainable = set()
# fuentes: cofres/objetos de mapa, give/item_get en diálogos, recetas, tiendas, recompensas
for mid, m in maps.items():
    for ch, mk in m.get("markers", {}).items():
        if mk.get("kind") in ("item", "chest", "hidden"):
            obtainable.add(mk.get("item", "concha"))
respawning = set()
for mid, m in maps.items():
    for ch, mk in m.get("markers", {}).items():
        if mk.get("kind") in ("item", "hidden") and mk.get("respawn"):
            respawning.add(mk.get("item", "concha"))


def scan_events(evs):
    for ev in evs if isinstance(evs, list) else [evs]:
        p = str(ev).split(":")
        if p[0] in ("give", "item_get") and len(p) > 1:
            obtainable.add(p[1])


for did, d in dialogues.items():
    for s in steps_of(d):
        if isinstance(s, dict):
            scan_events(s.get("do", []))
            scan_events(s.get("pre", []))
            for c in s.get("choices", []):
                scan_events(c.get("do", []))
for q in quests.values():
    scan_events(q.get("rewards", []))
    for st in q.get("steps", []):
        scan_events(st.get("on_done", []))
for r in recipes.values():
    obtainable.add(r.get("out"))
for sh in shops.values():
    for o in sh.get("offers", []):
        obtainable.add(o.get("item"))
# materiales renovables: los que reaparecen, y lo que se compra/fabrica sólo con renovables
renewable = set(respawning)
changed = True
while changed:
    changed = False
    for sh in shops.values():
        for o in sh.get("offers", []):
            if o.get("item") not in renewable and all(i in renewable for i in o.get("cost", {})):
                renewable.add(o.get("item"))
                changed = True
    for r in recipes.values():
        if r.get("out") not in renewable and all(i in renewable for i in r.get("in", {})):
            renewable.add(r.get("out"))
            changed = True
note("Materiales renovables: " + ", ".join(sorted(i for i in renewable if items.get(i, {}).get("cat") == "material")))
for rid, r in recipes.items():
    w = f"Receta {rid}"
    if r.get("out") not in items:
        err(f"{w}: produce un objeto inexistente '{r.get('out')}'")
    for iid, n in r.get("in", {}).items():
        if iid not in items:
            err(f"{w}: ingrediente inexistente '{iid}'")
        elif items[iid].get("cat") == "material" and iid not in renewable:
            # un material de receta que no reaparece puede agotarse
            warn(f"{w}: el material '{iid}' no tiene ninguna fuente que reaparezca")
    if r.get("unlock") not in ("default", "story"):
        err(f"{w}: unlock inválido '{r.get('unlock')}'")
for sid, sh in shops.items():
    for o in sh.get("offers", []):
        if o.get("item") not in items:
            err(f"Tienda {sid}: oferta de objeto inexistente '{o.get('item')}'")
        for iid in o.get("cost", {}):
            if iid not in items:
                err(f"Tienda {sid}: coste con objeto inexistente '{iid}'")
        if o.get("cond"):
            check_cond(o["cond"], f"Tienda {sid}")
for iid, it in items.items():
    if iid not in obtainable:
        warn(f"Objeto {iid} no se puede obtener en ningún lado")

# recetas de historia: alguien debe desbloquearlas
unlocked = set()
for did, d in dialogues.items():
    for s in steps_of(d):
        if isinstance(s, dict):
            for ev in (s.get("do", []) if isinstance(s.get("do", []), list) else [s["do"]]):
                if str(ev).startswith("recipe:"):
                    unlocked.add(str(ev).split(":")[1])
            for c in s.get("choices", []):
                for ev in c.get("do", []):
                    if str(ev).startswith("recipe:"):
                        unlocked.add(str(ev).split(":")[1])
for q in quests.values():
    for ev in q.get("rewards", []):
        if str(ev).startswith("recipe:"):
            unlocked.add(str(ev).split(":")[1])
for rid, r in recipes.items():
    if r.get("unlock") == "story" and rid not in unlocked:
        err(f"Receta {rid}: es de historia pero nada la desbloquea")

# ------------------------------------------------------------------ misiones
for qid, q in quests.items():
    w = f"Misión {qid}"
    for k in ("title", "type", "steps"):
        if k not in q:
            err(f"{w}: falta '{k}'")
    for i, st in enumerate(q.get("steps", [])):
        check_cond(st.get("auto"), f"{w} paso {i + 1}")
        for ev in st.get("on_done", []):
            check_event(ev, f"{w} paso {i + 1} on_done")
    for ev in q.get("rewards", []):
        check_event(ev, f"{w} recompensa")
started = set()
for did, d in dialogues.items():
    for s in steps_of(d):
        if not isinstance(s, dict):
            continue
        evs = list(s.get("do", []) if isinstance(s.get("do", []), list) else [s["do"]])
        for c in s.get("choices", []):
            evs += c.get("do", [])
        for ev in evs:
            p = str(ev).split(":")
            if p[0] == "quest" and len(p) > 2 and p[1] in ("start", "step", "next", "done"):
                started.add(p[2])
for q in quests.values():
    for ev in q.get("rewards", []):
        p = str(ev).split(":")
        if p[0] == "quest" and len(p) > 2:
            started.add(p[2])
for qid in quests:
    if qid not in started:
        err(f"Misión {qid}: ningún diálogo la inicia")

# ------------------------------------------------------------------ criaturas
BEHAVIORS = {"calm", "crawl", "school", "drift", "shy", "curious", "territorial", "ambush",
             "static", "burrow", "still_only", "event", "luminous", "patient"}
region_ids = set(world.get("regions", {}).keys())
spawn_maps: dict = {}
for mid, m in maps.items():
    for sp in m.get("spawns", []):
        spawn_maps.setdefault(sp.get("s"), []).append((mid, sp))
nums = {}
for sid, c in creatures.items():
    w = f"Criatura {sid}"
    for k in ("num", "name", "regions", "behavior", "desc", "behavior_text", "sheet", "rarity"):
        if k not in c:
            err(f"{w}: falta '{k}'")
    if c.get("num") in nums:
        err(f"{w}: número de ABYSSDEX repetido con {nums[c['num']]}")
    nums[c.get("num")] = sid
    if c.get("behavior") not in BEHAVIORS:
        err(f"{w}: comportamiento desconocido '{c.get('behavior')}'")
    for r in c.get("regions", []):
        if r not in region_ids and r not in maps:
            err(f"{w}: región inexistente '{r}'")
    check_cond(c.get("cond"), w)
    if sid not in spawn_maps:
        # puede registrarse por recompensa
        if not any(f"register:{sid}" in json.dumps(q.get("rewards", [])) for q in quests.values()) \
                and not any(f"register:{sid}" in json.dumps(d) or f"discovery:{sid}" in json.dumps(d)
                            for d in dialogues.values()):
            err(f"{w}: no aparece en ningún mapa ni se registra por evento")
    else:
        for mid, sp in spawn_maps[sid]:
            reg = maps[mid].get("region")
            if isinstance(sp, dict) and sp.get("visitor"):
                continue  # especie viajera de un final: aparece fuera de su región a propósito
            if c.get("regions") and reg not in c["regions"] and mid not in c["regions"]:
                warn(f"{w}: aparece en {mid} (región {reg}) pero su ficha dice {c['regions']}")
if sorted(n for n in nums if isinstance(n, int)) != list(range(1, len(creatures) + 1)):
    err("ABYSSDEX: la numeración de especies no es 1..N continua")


# 30 especies alcanzables en cada final (para s_censo / logro)
def spawn_possible(cond, ending):
    """Evalúa una condición de spawn de forma optimista con el final fijado."""
    if not cond:
        return True
    for alt in str(cond).split("|"):
        ok = True
        for part in alt.split("&"):
            a = part.strip()
            neg = a.startswith("!")
            a = a.lstrip("!").strip()
            if a == "never":
                v = False
            elif a.startswith("ending:"):
                v = a.split(":")[1].lower() == ending
            else:
                v = None  # otros átomos: alcanzables en algún momento
            if v is None:
                continue
            if neg:
                v = not v
            if not v:
                ok = False
        if ok:
            return True
    return False


for ending in ("a", "b", "c"):
    reach = set()
    for sid, c in creatures.items():
        for mid, sp in spawn_maps.get(sid, []):
            if spawn_possible(sp.get("if", c.get("cond", "")), ending):
                reach.add(sid)
        if any(f"register:{sid}" in json.dumps(q.get("rewards", [])) for q in quests.values()):
            reach.add(sid)
    note(f"Final {ending.upper()}: {len(reach)}/{len(creatures)} especies registrables")
    if len(reach) < 30:
        err(f"Final {ending.upper()}: sólo {len(reach)} especies registrables (< 30)")

# ------------------------------------------------------------------ banderas
DYNAMIC_PREFIX = ("shop_",)
for f, w in sorted(flags_read.items()):
    if f in flags_set or f.startswith(DYNAMIC_PREFIX):
        continue
    if any(x.endswith("*") and f.startswith(x[:-1]) for x in flags_set):
        continue
    err(f"Bandera '{f}' se consulta ({w}) pero nada la activa")
for v in sorted(vars_read - vars_set):
    if v in ("algas_cortadas", "materiales_perdidos", "visitantes"):  # las escribe world.gd
        continue
    warn(f"Variable '{v}' se consulta pero ningún evento la escribe")

# ------------------------------------------------------------------ conexiones de mapas
graph: dict = {}
for a, b, _ in warp_edges:
    if a and b:
        graph.setdefault(a, set()).add(b)
start = "pelagia"
seen = {start}
stack = [start]
while stack:
    n = stack.pop()
    for nb in graph.get(n, ()):
        if nb not in seen:
            seen.add(nb)
            stack.append(nb)
for mid in maps:
    if mid not in seen:
        err(f"Mapa {mid}: no es alcanzable desde {start} por ningún warp")
for mid in maps:
    if mid != start and mid in seen and not graph.get(mid):
        warn(f"Mapa {mid}: no tiene salidas (warps de vuelta)")

# ------------------------------------------------------------------ objetos anchos que tapan pasos
# Prop.footprint(): un objeto sólido de más de 16 px de ancho ocupa también las casillas de
# su derecha. Si esas casillas eran el único paso, parte del mapa queda inaccesible.
sys.path.insert(0, os.path.join(ROOT, "tools", "data"))
try:
    import explore as _ex
except Exception as e:  # noqa: BLE001
    _ex = None
    warn(f"No se pudo cargar explore.py para comprobar pasos: {e}")
if _ex is not None:
    for mid, rows in map_rows.items():
        g = [list(r) for r in rows]
        mk = maps[mid].get("markers", {})
        starts = _ex._starts(g, mk)
        _ex._EXTRA.clear()
        free = _ex._reach(g, mk, starts)
        _ex._EXTRA.update(_ex._all_extra(g, mk))
        blocked = _ex._reach(g, mk, starts)
        lost = free - blocked - _ex._EXTRA
        if lost:
            ex = sorted(lost)[:3]
            err(f"Mapa {mid}: un objeto ancho tapa el paso; quedan {len(lost)} casillas sin acceso (p. ej. {ex})")
        _ex._EXTRA.clear()

# matriz de expresiones canónicas por retrato (para detectar equivalencias pobres)
CANON = ["normal", "feliz", "sorprendido", "preocupado", "enojado", "asustado", "triste", "serio",
         "pensativo", "bromeando", "neutro", "alerta", "interferencia", "calido"]
expr_matrix = []
for key, rows in sorted(layout.items()):
    cid = next((c for c, d in characters.items() if d.get("portrait", c) == key), key)
    line = []
    for e in CANON:
        r, via = resolve_expr(cid, e)
        line.append(f"{e}→{rows[r]}" + ("*" if via == "neutral" and e not in ("normal", "neutro") else ""))
        if via == "neutral" and e not in ("normal", "neutro"):
            warn(f"Retrato {key}: la expresión canónica '{e}' no tiene equivalencia")
    expr_matrix.append(f"  {key}: " + ", ".join(line))

# ------------------------------------------------------------------ fuente
# Todo texto visible debe tener glifo en la fuente pixel (si no, se ve un recuadro vacío).
_fnt = open(os.path.join(GAME, "assets", "fonts", "deep_font.fnt"), encoding="utf-8").read()
font_chars = {chr(int(m_.group(1))) for m_ in re.finditer(r"char id=(\d+)", _fnt)}
_missing_glyph = {}


def _scan_text(txt, where, only_non_ascii=False):
    for ch in re.sub(r"\{[a-z_0-9]+\}", "", str(txt)):
        if only_non_ascii and ord(ch) < 128:
            continue
        if ch not in font_chars and ch not in "\n\t\r" and ord(ch) >= 32:
            _missing_glyph.setdefault(ch, where)


def _walk_text(obj, where):
    if isinstance(obj, str):
        _scan_text(obj, where)
    elif isinstance(obj, dict):
        for k, v in obj.items():
            if k not in ("id", "if", "cond", "do", "goto", "label", "sound", "expr", "who", "call", "sprite", "music", "ambient", "auto", "on_done", "rewards", "req", "use", "react", "behavior"):
                _walk_text(v, where)
    elif isinstance(obj, list):
        for v in obj:
            _walk_text(v, where)


for did, d in dialogues.items():
    _walk_text(d, "diálogo " + did)
_walk_text(items, "items.json")
_walk_text(quests, "quests.json")
_walk_text(creatures, "creatures.json")
for fn in ("lore.json", "shops.json", "world.json", "characters.json"):
    try:
        _walk_text(json.load(open(os.path.join(DATA, fn), encoding="utf-8")), fn)
    except FileNotFoundError:
        pass
for root_, _d, files in os.walk(os.path.join(GAME, "scripts")):
    for fn in files:
        if fn.endswith(".gd"):
            src = open(os.path.join(root_, fn), encoding="utf-8").read()
            for m_ in re.finditer(r'"((?:[^"\\\n]|\\.)*)"', src):
                _scan_text(m_.group(1), fn, True)
for ch, where in sorted(_missing_glyph.items()):
    err(f"El carácter '{ch}' (U+{ord(ch):04X}) no está en la fuente; aparece en {where}")

# ------------------------------------------------------------------ informe
fallback_lines = []
for (key, e), wh in sorted(expr_fallbacks.items()):
    fallback_lines.append(f"  {key}: '{e}' → neutral ({len(wh)} usos, p.ej. {wh[0]})")
if fallback_lines:
    for ln in fallback_lines:
        warn("Expresión sin equivalencia:" + ln[1:])

report = ["THE DEEP — informe de validación", "=" * 40, ""]
report.append(f"Mapas: {len(maps)}  Diálogos: {len(dialogues)}  Especies: {len(creatures)}  "
              f"Objetos: {len(items)}  Recetas: {len(recipes)}  Misiones: {len(quests)}  "
              f"Personajes: {len(characters)}")
report.append("")
for n in notes:
    report.append("· " + n)
report.append("")
report.append("Expresiones canónicas por retrato (* = cae a neutral):")
report += expr_matrix
report.append("")
report.append(f"ERRORES ({len(errors)})")
report += ["  ✗ " + e for e in errors]
report.append("")
report.append(f"ADVERTENCIAS ({len(warnings)})")
report += ["  ! " + w for w in warnings]
text = "\n".join(report) + "\n"

out = os.path.join(ROOT, "build", "validation_report.txt")
args = sys.argv[1:]
if "--report" in args:
    out = args[args.index("--report") + 1]
os.makedirs(os.path.dirname(out), exist_ok=True)
with open(out, "w", encoding="utf-8") as f:
    f.write(text)
print(text if "-v" in args or errors else text.split("Expresiones canónicas")[0] + f"ERRORES {len(errors)} · ADVERTENCIAS {len(warnings)}")
print(f"Informe: {out}")
strict = "--strict" in args
sys.exit(1 if errors or (strict and warnings) else 0)
