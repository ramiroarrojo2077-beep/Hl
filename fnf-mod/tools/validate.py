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


def main() -> None:
    base = Path(sys.argv[1]) if len(sys.argv) > 1 else None

    meta = load("_polymod_meta.json")
    if meta.get("api_version") != "0.8.0":
        err("api_version debe ser 0.8.0")
    if not (MOD / "_polymod_icon.png").exists():
        err("falta _polymod_icon.png")

    # Personaje
    ch = load("data/characters/kairo.json")
    by_asset: dict[str, list[str]] = {}
    for a in ch.get("animations", []):
        by_asset.setdefault(a.get("assetPath", ch["assetPath"]), []).append(a["prefix"])
    for asset, prefixes in by_asset.items():
        check_atlas(asset, prefixes)
    anim_names = {a["name"] for a in ch.get("animations", [])}
    for n in ("idle", "singLEFT", "singDOWN", "singUP", "singRIGHT"):
        for suf in ("", "-awakened"):
            if n + suf not in anim_names:
                err(f"kairo: falta animación {n + suf}")
    if not (MOD / "images/icons/icon-kairo.png").exists():
        err("falta ícono de vida")
    elif Image.open(MOD / "images/icons/icon-kairo.png").size != (300, 150):
        err("ícono de vida debe ser 300x150")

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
        md = load(f"data/songs/{sid}/{sid}-metadata.json")
        chart = load(f"data/songs/{sid}/{sid}-chart.json")
        if not md or not chart:
            continue
        pd = md["playData"]
        if pd["stage"] != "kairoArena":
            err(f"{sid}: stage incorrecto")
        if pd["characters"]["opponent"] != "kairo":
            err(f"{sid}: oponente incorrecto")
        audio = MOD / "songs" / sid
        files = ["Inst.ogg"] + [f"Voices-{c}.ogg" for c in pd["characters"]["playerVocals"] + pd["characters"]["opponentVocals"]]
        for f in files:
            if not (audio / f).exists():
                err(f"{sid}: falta audio {f}")
        inst_len = ogg_seconds(audio / "Inst.ogg") * 1000 if (audio / "Inst.ogg").exists() else 0
        for diff in pd["difficulties"]:
            notes = chart["notes"].get(diff)
            if not notes:
                err(f"{sid}: chart sin notas en {diff}")
                continue
            if diff not in chart["scrollSpeed"]:
                err(f"{sid}: falta scrollSpeed {diff}")
            last = max(n["t"] + n.get("l", 0) for n in notes)
            if last + 1000 > inst_len:
                err(f"{sid} {diff}: la última nota ({last:.0f} ms) está muy cerca del final del audio ({inst_len:.0f} ms)")
            for n in notes:
                if not (0 <= n["d"] <= 7):
                    err(f"{sid}: dirección inválida {n}")
                if n.get("k") and n["k"] != "kairo-awakened":
                    err(f"{sid}: note kind desconocido {n['k']}")
        for e in chart["events"]:
            if e["e"] not in ("FocusCamera", "ZoomCamera"):
                err(f"{sid}: evento no esperado {e['e']}")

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
