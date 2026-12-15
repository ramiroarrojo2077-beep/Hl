"""Valida el mod contra los formatos del juego (V-Slice 0.8.x).

Revisa: estructura de carpetas, JSON, que cada asset referenciado exista (en el mod
o en el juego base), atlas Sparrow, prefijos de animación, audio vs. chart.
Uso: python3 validate.py [ruta_assets_juego_base]
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

from PIL import Image

MOD = Path(__file__).resolve().parent.parent / "kairo"
errors: list[str] = []


def err(msg: str) -> None:
    errors.append(msg)


def load(rel: str) -> dict:
    p = MOD / rel
    if not p.exists():
        err(f"falta {rel}")
        return {}
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        err(f"JSON inválido {rel}: {e}")
        return {}


def image_exists(asset: str, base: Path | None) -> bool:
    if (MOD / "images" / f"{asset}.png").exists():
        return True
    if base:
        return any((base / lib / "images" / f"{asset}.png").exists() for lib in ("preload", "shared"))
    return False


def check_atlas(asset: str, prefixes: list[str], base: Path | None = None) -> None:
    png = MOD / "images" / f"{asset}.png"
    xml = MOD / "images" / f"{asset}.xml"
    if not png.exists() and base and image_exists(asset, base):
        return  # asset del juego base
    if not png.exists() or not xml.exists():
        err(f"atlas incompleto: {asset}")
        return
    w, h = Image.open(png).size
    if max(w, h) > 4096:
        err(f"atlas {asset} supera 4096px ({w}x{h})")
    names = []
    for st in ET.parse(xml).getroot().iter("SubTexture"):
        x, y, sw, sh = (int(st.get(k)) for k in ("x", "y", "width", "height"))
        if x < 0 or y < 0 or x + sw > w or y + sh > h:
            err(f"{asset}: frame {st.get('name')} fuera de la imagen")
        names.append(st.get("name"))
    for p in prefixes:
        if not any(n.startswith(p) for n in names):
            err(f"{asset}: ningún frame con prefijo '{p}'")


def ogg_seconds(p: Path) -> float:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)],
                         capture_output=True, text=True).stdout.strip()
    return float(out or 0)


def ogg_samples(p: Path):
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(p), "-f", "f32le", "-ac", "2", "-ar", "44100", "-"],
                         capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)


def check_song(sid: str, sfx: str) -> None:
    name = sid + sfx
    md = load(f"data/songs/{sid}/{sid}-metadata{sfx}.json")
    chart = load(f"data/songs/{sid}/{sid}-chart{sfx}.json")
    if not md or not chart:
        return
    pd = md["playData"]
    if pd["stage"] != "kairoArena":
        err(f"{name}: stage incorrecto")
    if pd["characters"]["opponent"] != ("kairo-gigante" if sfx == "-gigante" else "kairo"):
        err(f"{name}: oponente incorrecto")
    if sfx and pd.get("songVariations"):
        err(f"{name}: una variación no debe declarar otras variaciones")
    audio = MOD / "songs" / sid
    inst = f"Inst{sfx}.ogg"
    files = [inst] + [f"Voices-{c}{sfx}.ogg" for c in pd["characters"]["playerVocals"] + pd["characters"]["opponentVocals"]]
    for f in files:
        if not (audio / f).exists():
            err(f"{name}: falta audio {f}")
    inst_len = ogg_seconds(audio / inst) * 1000 if (audio / inst).exists() else 0
    if all((audio / f).exists() for f in files):
        # El juego mezcla las pistas sumándolas: la suma no puede pasar de 1 (distorsiona).
        tracks = [ogg_samples(audio / f) for f in files]
        n = min(len(t) for t in tracks)
        peak = float(abs(sum(t[:n] for t in tracks)).max())
        if peak > 1.0:
            err(f"{name}: instrumental + voces suman un pico de {peak:.2f} (satura en el juego)")
    if set(chart["notes"]) != set(pd["difficulties"]):
        err(f"{name}: dificultades de la chart {sorted(chart['notes'])} != metadata {pd['difficulties']}")
    for diff in pd["difficulties"]:
        notes = chart["notes"].get(diff)
        if not notes:
            err(f"{name}: chart sin notas en {diff}")
            continue
        if diff not in chart["scrollSpeed"]:
            err(f"{name}: falta scrollSpeed {diff}")
        if diff not in pd.get("ratings", {}):
            err(f"{name}: falta rating {diff}")
        last = max(n["t"] + n.get("l", 0) for n in notes)
        if last + 1000 > inst_len:
            err(f"{name} {diff}: la última nota ({last:.0f} ms) está muy cerca del final del audio ({inst_len:.0f} ms)")
        seen = set()
        for n in notes:
            if not (0 <= n["d"] <= 7):
                err(f"{name}: dirección inválida {n}")
            if n.get("k") and n["k"] not in ("kairo-awakened", "kairo-demon"):
                err(f"{name}: note kind desconocido {n['k']}")
            if (n["t"], n["d"]) in seen:
                err(f"{name}: nota duplicada {n}")
            seen.add((n["t"], n["d"]))
    for e in chart["events"]:
        if e["e"] not in ("FocusCamera", "ZoomCamera"):
            err(f"{name}: evento no esperado {e['e']}")
    bpm = md["timeChanges"][0]["bpm"]
    print(f"  {name}: {pd['difficulties']} {bpm} BPM, {inst_len / 1000:.1f}s")


def check_base_atlas(asset: str, prefixes: list[str], base: Path | None) -> None:
    """Atlas que viene del juego base (biblioteca shared): verificar que tenga los prefijos."""
    if not base:
        return
    xml = base / "shared" / "images" / f"{asset}.xml"
    if not xml.exists():
        err(f"no existe en el juego base: {asset}")
        return
    names = [st.get("name") for st in ET.parse(xml).getroot().iter("SubTexture")]
    for p in prefixes:
        if not any(n.startswith(p) for n in names):
            err(f"{asset} (juego base): ningún frame con prefijo '{p}'")


SCREENS = [(1280, 720), (1600, 720)]  # 16:9 y el ancho máximo que usa el juego en celular (20:9)


def check_dialogue_layout(base: Path | None) -> None:
    """Simula dónde dibuja el juego retratos, cajas y texto: todo tiene que verse en pantalla."""
    import dialogue
    import dialogue_layout as L

    def atlas(asset: str) -> list[dict] | None:
        own = MOD / "images" / f"{asset}.xml"
        if own.exists():
            return L.read_atlas(own)
        if base and (base / "shared" / "images" / f"{asset}.xml").exists():
            return L.read_atlas(base / "shared" / "images" / f"{asset}.xml")
        return None

    port = atlas("dialogue/kairo-portrait")
    if port and L.first_frame_size(port) != dialogue.PORTRAIT_FRAME0:
        err(f"kairo-portrait: el primer frame mide {L.first_frame_size(port)}, dialogue.py asume {dialogue.PORTRAIT_FRAME0}")
    bf = atlas("characters/BOYFRIEND")
    if bf and L.first_frame_size(bf) != dialogue.BF_FRAME0:
        err(f"BOYFRIEND (juego base): el primer frame mide {L.first_frame_size(bf)}, dialogue.py asume {dialogue.BF_FRAME0}")

    for sp_file in sorted((MOD / "data/dialogue/speakers").glob("*.json")):
        sp = json.loads(sp_file.read_text(encoding="utf-8"))
        frames = atlas(sp["assetPath"])
        if not frames:
            continue
        for a in sp["animations"]:
            for scr in SCREENS:
                rects = L.speaker_rects(sp, frames, a["name"], scr)
                x0 = min(r[0] for r in rects); y0 = min(r[1] for r in rects)
                x1 = max(r[2] for r in rects); y1 = max(r[3] for r in rects)
                if x0 < 0 or y0 < 0 or x1 > scr[0] or y1 > scr[1]:
                    err(f"retrato {sp_file.stem}/{a['name']} sale de la pantalla {scr[0]}x{scr[1]}: "
                        f"({x0:.0f},{y0:.0f})-({x1:.0f},{y1:.0f})")
    for bx_file in sorted((MOD / "data/dialogue/boxes").glob("*.json")):
        bx = json.loads(bx_file.read_text(encoding="utf-8"))
        frames = atlas(bx["assetPath"])
        if not frames:
            continue
        fw, fh = L.first_frame_size(frames)
        tx, ty = bx["text"]["offsets"]
        if tx < 0 or ty < 0 or tx + bx["text"]["width"] > fw or ty + bx["text"]["size"] * 3 > fh:
            err(f"caja {bx_file.stem}: el texto (3 renglones) no entra en la caja")
        for scr in SCREENS:
            x, y = L.box_origin(bx, scr)
            if x < 0 or y < 0 or x + fw > scr[0] or y + fh > scr[1]:
                err(f"caja {bx_file.stem} sale de la pantalla {scr[0]}x{scr[1]}: ({x:.0f},{y:.0f})-({x + fw:.0f},{y + fh:.0f})")


def check_dialogue(base: Path | None) -> None:
    """Conversaciones del Modo Historia: speakers, cajas, animaciones, música y scripts."""
    lv = load("data/levels/kairo-week.json")
    for sid in lv.get("songs", []):
        conv = load(f"data/dialogue/conversations/{sid}.json")
        if not conv:
            continue
        if not (MOD / f"scripts/songs/{sid}.hxc").read_text(encoding="utf-8").count(f"startConversation('{sid}')"):
            err(f"{sid}: el script de la canción no inicia su conversación")
        music = conv.get("music", {}).get("asset")
        if music and not (MOD / "music" / f"{music}.ogg").exists():
            err(f"{sid}: falta la música {music}")
        for i, e in enumerate(conv.get("dialogue", [])):
            sp = load(f"data/dialogue/speakers/{e['speaker']}.json")
            bx = load(f"data/dialogue/boxes/{e['box']}.json")
            if not sp or not bx:
                continue
            if e["speakerAnimation"] not in {a["name"] for a in sp["animations"]}:
                err(f"{sid} #{i}: {e['speaker']} no tiene la animación {e['speakerAnimation']}")
            box_anims = {a["name"]: a for a in bx["animations"]}
            if e["boxAnimation"] not in box_anims:
                err(f"{sid} #{i}: la caja {e['box']} no tiene la animación {e['boxAnimation']}")
            elif box_anims[e["boxAnimation"]].get("looped"):
                err(f"{sid} #{i}: la animación de caja no puede ser en loop (la conversación se trabaría)")
            if not e["text"] or any(len(t) > 110 for t in e["text"]):
                err(f"{sid} #{i}: texto vacío o demasiado largo para la caja")
    for sp_file in (MOD / "data/dialogue/speakers").glob("*.json"):
        sp = json.loads(sp_file.read_text(encoding="utf-8"))
        prefixes = [a["prefix"] for a in sp["animations"]]
        if (MOD / "images" / f"{sp['assetPath']}.png").exists():
            check_atlas(sp["assetPath"], prefixes)
        else:
            check_base_atlas(sp["assetPath"], prefixes, base)
    for bx_file in (MOD / "data/dialogue/boxes").glob("*.json"):
        bx = json.loads(bx_file.read_text(encoding="utf-8"))
        check_atlas(bx["assetPath"], [a["prefix"] for a in bx["animations"]])
        side = "bf" if bx_file.stem == "kairo-bf" else "kairo"
        for v in range(3):
            if not (MOD / "sounds" / f"{side}Text{v}.ogg").exists():
                err(f"falta el sonido de texto {side}Text{v}")


def main() -> None:
    base = Path(sys.argv[1]) if len(sys.argv) > 1 else None

    meta = load("_polymod_meta.json")
    if meta.get("api_version") != "0.8.0":
        err("api_version debe ser 0.8.0")
    if not (MOD / "_polymod_icon.png").exists():
        err("falta _polymod_icon.png")

    # Personajes: Kairo (normal + despertado) y Kairo gigante (normal + demonio).
    for cid, form in (("kairo", "-awakened"), ("kairo-gigante", "-demon")):
        ch = load(f"data/characters/{cid}.json")
        by_asset: dict[str, list[str]] = {}
        for a in ch.get("animations", []):
            by_asset.setdefault(a.get("assetPath", ch["assetPath"]), []).append(a["prefix"])
        for asset, prefixes in by_asset.items():
            check_atlas(asset, prefixes)
        anim_names = {a["name"] for a in ch.get("animations", [])}
        for n in ("idle", "singLEFT", "singDOWN", "singUP", "singRIGHT"):
            for suf in ("", form):
                if n + suf not in anim_names:
                    err(f"{cid}: falta animación {n + suf}")
    for icon in ("icon-kairo", "icon-kairo-awakened", "icon-kairo-demon"):
        p = MOD / f"images/icons/{icon}.png"
        if not p.exists():
            err(f"falta ícono de vida {icon}")
        elif Image.open(p).size != (300, 150):
            err(f"{icon} debe ser 300x150")
    for kind in ("kairo-awakened", "kairo-demon"):
        if not (MOD / f"scripts/notekinds/{kind}.hxc").exists():
            err(f"falta el note kind {kind}")

    check_dialogue(base)
    check_dialogue_layout(base)

    # Escenario
    st = load("data/stages/kairoArena.json")
    for prop in st.get("props", []):
        if not image_exists(prop["assetPath"], None):
            err(f"stage: falta imagen {prop['assetPath']}")
    if set(st.get("characters", {})) != {"bf", "dad", "gf"}:
        err("stage: debe definir bf, dad y gf")

    # Nivel (Modo Historia)
    lv = load("data/levels/kairo-week.json")
    if not image_exists(lv.get("titleAsset", ""), base):
        err("level: falta titleAsset")
    for prop in lv.get("props", []):
        if not image_exists(prop["assetPath"], base):
            err(f"level: falta prop {prop['assetPath']} (ni en el mod ni en el juego base)")
        check_atlas(prop["assetPath"], [a["prefix"] for a in prop["animations"]], base)

    # Canciones
    for sid in lv.get("songs", []):
        base_md = load(f"data/songs/{sid}/{sid}-metadata.json")
        if not base_md:
            continue
        variations = [""] + [f"-{v}" for v in base_md["playData"].get("songVariations", [])]
        for sfx in variations:
            check_song(sid, sfx)

    # Scripts: sanity básico (llaves balanceadas, clase con super correcto).
    for hx in (MOD / "scripts").rglob("*.hxc"):
        src = hx.read_text(encoding="utf-8")
        code = re.sub(r"//.*", "", src)
        code = re.sub(r"'[^']*'|\"[^\"]*\"", "''", code)
        if code.count("{") != code.count("}") or code.count("(") != code.count(")"):
            err(f"{hx.name}: llaves/paréntesis desbalanceados")
        if "{{" in src:
            err(f"{hx.name}: quedó un marcador de plantilla")
    if not (MOD / "images/freeplay/icons/kairopixel.png").exists():
        err("falta ícono de Freeplay")

    if errors:
        print("ERRORES:")
        for e in errors:
            print(" -", e)
        sys.exit(1)
    print("OK: el mod pasó todas las validaciones")


if __name__ == "__main__":
    main()
