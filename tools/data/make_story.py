"""Genera diálogos, misiones, mundo, comercio y archivos de historia; valida referencias cruzadas."""
import importlib, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.join(HERE, "..", "..", "the_deep")
DATA = os.path.join(ROOT, "data")

import story_common as sc  # noqa: E402

MODULES = ["story_sys", "story_prologo", "story_c1", "story_c2", "story_c3", "story_c4", "story_c5",
           "story_final", "story_side", "story_npcs", "story_explore", "story_bonds", "story_endings", "story_world"]

files = {}
for m in MODULES:
    if not os.path.exists(os.path.join(HERE, m + ".py")):
        continue
    before = set(sc.DIALOGUES)
    importlib.import_module(m)
    files[m.replace("story_", "")] = {k: sc.DIALOGUES[k] for k in sc.DIALOGUES if k not in before}

os.makedirs(os.path.join(DATA, "dialogues"), exist_ok=True)
for name, d in files.items():
    if d:
        json.dump(d, open(os.path.join(DATA, "dialogues", name + ".json"), "w"), ensure_ascii=False, indent=1)
json.dump({"dialogues": [n for n, d in files.items() if d]}, open(os.path.join(DATA, "manifest.json"), "w"), indent=1)
json.dump(sc.QUESTS, open(os.path.join(DATA, "quests.json"), "w"), ensure_ascii=False, indent=1)
try:
    import story_world as sw
    json.dump(sw.WORLD, open(os.path.join(DATA, "world.json"), "w"), ensure_ascii=False, indent=1)
    json.dump(sw.SHOPS, open(os.path.join(DATA, "shops.json"), "w"), ensure_ascii=False, indent=1)
    json.dump(sw.LORE, open(os.path.join(DATA, "lore.json"), "w"), ensure_ascii=False, indent=1)
except ImportError:
    pass

# ------------------------------------------------------------ validación
items = json.load(open(os.path.join(DATA, "items.json")))
recipes = json.load(open(os.path.join(DATA, "recipes.json")))
creatures = json.load(open(os.path.join(DATA, "creatures.json")))
chars = json.load(open(os.path.join(DATA, "characters.json")))
props = json.load(open(os.path.join(DATA, "props.json")))
D = sc.DIALOGUES
errs = []
ATOMS = {"flag", "item", "count", "tool", "quest", "step", "seen", "known", "var", "ending", "map", "visited", "recipe", "always", "never"}
STATE_EV = {"flag", "unflag", "var", "addvar", "give", "take", "quest", "recipe", "heal", "ending", "objective", "register", "shelter"}
DIR_EV = {"wait", "move", "move_async", "face", "emote", "warp", "fade_out", "fade_in", "flash", "shake", "sfx", "music", "music_stop",
          "music_map", "jingle", "sonar_fx", "pulse", "follower", "follower_off", "hide", "refresh", "open_tile", "item_get", "discovery",
          "craft", "rest", "save_prompt", "shop", "lore", "dex", "credits", "chapter", "toast", "end", "say", "heal_fx", "scene", "open_gate"}


def check_cond(c, where):
    if not c:
        return
    for alt in c.split("|"):
        for part in alt.split("&"):
            a = part.strip().lstrip("!")
            if not a:
                continue
            if a.startswith("species"):
                continue
            head = a.split(":")[0]
            if head not in ATOMS:
                errs.append(f"{where}: condición desconocida '{a}'")
            if head in ("item", "count"):
                it = re.split(r"[<>=:]", a.split(":")[1])[0]
                if it not in items:
                    errs.append(f"{where}: objeto desconocido en condición '{it}'")
            if head == "quest" and a.split(":")[1] not in sc.QUESTS:
                errs.append(f"{where}: misión desconocida '{a}'")
            if head == "step" and re.split(r"[<>=]", a.split(":")[1])[0] not in sc.QUESTS:
                errs.append(f"{where}: misión desconocida '{a}'")


def check_ev(e, where):
    head = e.split(":")[0]
    if head not in STATE_EV and head not in DIR_EV:
        errs.append(f"{where}: evento desconocido '{e}'")
    p = e.split(":")
    if head in ("give", "take", "item_get") and p[1] not in items:
        errs.append(f"{where}: objeto desconocido '{p[1]}'")
    if head == "quest" and p[2] not in sc.QUESTS:
        errs.append(f"{where}: misión desconocida '{p[2]}'")
    if head == "recipe" and p[1] not in recipes:
        errs.append(f"{where}: receta desconocida '{p[1]}'")
    if head in ("register", "discovery") and p[1] not in creatures:
        errs.append(f"{where}: especie desconocida '{p[1]}'")
    if head == "warp":
        mp = os.path.join(DATA, "maps", p[1] + ".txt")
        if not os.path.exists(mp):
            errs.append(f"{where}: warp a mapa inexistente {p[1]}")
        else:
            rows = [r for r in open(mp).read().split("\n") if r.strip()]
            x, y = int(p[2]), int(p[3])
            meta = json.load(open(os.path.join(DATA, "maps", p[1] + ".json")))
            c = rows[y][x] if y < len(rows) and x < len(rows[y]) else "#"
            mk = meta.get("markers", {})
            c = mk[c].get("floor", ".") if c in mk else c
            if c not in ".,:\"0><^v":
                errs.append(f"{where}: warp a casilla no transitable {p[1]} {x},{y} ('{c}')")
    if head in ("lore",) and p[1] not in getattr(sys.modules.get("story_world"), "LORE", {}):
        errs.append(f"{where}: archivo desconocido '{p[1]}'")


def walk(steps, did):
    labels = {s.get("label") for s in steps if isinstance(s, dict)}
    for s in steps:
        if not isinstance(s, dict):
            continue
        check_cond(s.get("if", ""), did)
        for k in ("goto", "else"):
            if k in s and s[k] not in labels:
                errs.append(f"{did}: etiqueta '{s[k]}' no existe")
        if "who" in s and s["who"] not in chars and s["who"] not in ("self", "sys", ""):
            errs.append(f"{did}: personaje desconocido '{s['who']}'")
        for e in s.get("do", []) + s.get("pre", []):
            check_ev(e, did)
        for c in s.get("choices", []):
            check_cond(c.get("if", ""), did)
            for e in c.get("do", []):
                check_ev(e, did)
            if "goto" in c and c["goto"] not in labels:
                errs.append(f"{did}: etiqueta '{c['goto']}' no existe")
        if "call" in s and s["call"] not in D:
            errs.append(f"{did}: llamada a diálogo inexistente '{s['call']}'")
        if "random" in s:
            walk(s["random"], did)
        if "text" in s and len(s["text"]) > 260:
            errs.append(f"{did}: línea demasiado larga ({len(s['text'])})")


for did, d in D.items():
    walk(d if isinstance(d, list) else d["steps"], did)

for qid, q in sc.QUESTS.items():
    for st in q["steps"]:
        check_cond(st.get("auto", ""), "quest " + qid)
        for e in st.get("on_done", []):
            check_ev(e, "quest " + qid)
    for e in q.get("rewards", []):
        check_ev(e, "quest " + qid)

# referencias desde los mapas
for f in os.listdir(os.path.join(DATA, "maps")):
    if not f.endswith(".json"):
        continue
    mid = f[:-5]
    meta = json.load(open(os.path.join(DATA, "maps", f)))
    refs = []
    for k, m in meta.get("markers", {}).items():
        w = f"mapa {mid} '{k}'"
        check_cond(m.get("cond", ""), w)
        check_cond(m.get("req", ""), w)
        for t in m.get("talk", []) + m.get("d_if", []):
            refs.append((t.get("d", ""), w))
            check_cond(t.get("if", ""), w)
        for t in m.get("sprite_if", []) + m.get("frame_if", []):
            check_cond(t.get("if", ""), w)
            if "sprite" in t and t["sprite"] not in props:
                errs.append(f"{w}: sprite desconocido {t['sprite']}")
        for key in ("d", "fail", "sonar"):
            if m.get(key):
                refs.append((m[key], w))
        if m.get("kind") in ("prop", "chest", "item", "hidden", None) and m.get("sprite") and m["sprite"] not in props:
            errs.append(f"{w}: sprite desconocido {m['sprite']}")
        if m.get("item") and m["item"] not in items:
            errs.append(f"{w}: objeto desconocido {m['item']}")
        if m.get("kind") == "npc" and m.get("char") not in chars:
            errs.append(f"{w}: personaje desconocido {m.get('char')}")
    for ev in meta.get("on_enter", []) + meta.get("watch", []):
        check_cond(ev.get("if", ""), f"mapa {mid}")
        refs.append((ev.get("d", ""), f"mapa {mid} on_enter/watch"))
    for s in meta.get("spawns", []):
        if s["s"] not in creatures:
            errs.append(f"mapa {mid}: especie desconocida {s['s']}")
        check_cond(s.get("if", ""), f"mapa {mid} spawn")
    for r, w in refs:
        if r and r not in D:
            errs.append(f"{w}: diálogo inexistente '{r}'")

if errs:
    print("\n".join(sorted(set(errs))))
    print(f"{len(set(errs))} problemas")
    if not os.environ.get("LOOSE"):
        sys.exit(1)
print(f"diálogos: {len(D)} · misiones: {len(sc.QUESTS)} · archivos: {', '.join(files)}")
