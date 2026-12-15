"""Arma el mod completo en fnf-mod/kairo/ (arte, datos y scripts) y el zip.

Uso: python3 build_mod.py [--skip-audio]
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

from PIL import Image

import build_songs
from pack_atlas import Frame, pack
from songs import SONGS, STEPS_PER_BAR

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parent
MOD = ROOT / "kairo"
ART = TOOLS / "art"

ANIM_NAMES = {"idle": "idle", "left": "singLEFT", "down": "singDOWN", "up": "singUP", "right": "singRIGHT"}


def write_json(rel: str, data: dict) -> None:
    p = MOD / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def node(script: str, out: Path) -> None:
    subprocess.run(["node", str(ART / script), str(out)], check=True)


# ---------------------------------------------------------------------------

def build_character(tmp: Path) -> None:
    frames_dir = tmp / "frames"
    node("render.cjs", frames_dir)
    manifest = json.loads((frames_dir / "manifest.json").read_text())

    for awakened, atlas_name in ((False, "kairo"), (True, "kairo-awakened")):
        frames = [
            Frame(f"kairo {'aw ' if awakened else ''}{m['anim']}{m['index']:04d}", Image.open(m["file"]).convert("RGBA"))
            for m in manifest if m["awakened"] == awakened
        ]
        size = pack(frames, MOD / "images" / "characters" / f"{atlas_name}.png")
        print(f"atlas {atlas_name}: {size[0]}x{size[1]}")

    animations = []
    for awakened in (False, True):
        for anim, game_name in ANIM_NAMES.items():
            entry = {
                "name": game_name + ("-awakened" if awakened else ""),
                "prefix": f"kairo {'aw ' if awakened else ''}{anim}",
                "frameRate": 24,
                "offsets": [0, 0],
            }
            if awakened:
                entry["assetPath"] = "characters/kairo-awakened"
            animations.append(entry)

    write_json("data/characters/kairo.json", {
        "version": "1.0.0",
        "name": "Kairo",
        "renderType": "multisparrow",
        "assetPath": "characters/kairo",
        "startingAnimation": "idle",
        "singTime": 6.0,
        "scale": 1.0,
        # El lienzo es de 640x820 con los pies en (295, 780): se corrige para que
        # el punto de apoyo del escenario quede justo entre los pies.
        "offsets": [25, 40],
        "cameraOffsets": [40, 60],
        "flipX": False,
        "isPixel": False,
        "healthIcon": {"id": "kairo", "isPixel": False, "flipX": False, "scale": 1.0, "offsets": [0, 0]},
        "animations": animations,
    })


def build_extras(tmp: Path) -> None:
    ex = tmp / "extras"
    node("render_extras.cjs", ex)
    img = lambda n: Image.open(ex / f"{n}.png").convert("RGBA")

    # Íconos de vida: formato de 2 cuadros (normal | perdiendo), 300x150.
    for suffix, a, b in (("", "icon_normal", "icon_losing"), ("-awakened", "icon_aw_normal", "icon_aw_losing")):
        icon = Image.new("RGBA", (300, 150))
        icon.alpha_composite(img(a), (0, 0))
        icon.alpha_composite(img(b), (150, 0))
        out = MOD / "images" / "icons" / f"icon-kairo{suffix}.png"
        out.parent.mkdir(parents=True, exist_ok=True)
        icon.save(out, optimize=True)

    # Ícono pixelado para Freeplay (el juego lo escala x2).
    src = img("pixel_src")
    px = src.resize((48, 48), Image.LANCZOS)
    alpha = px.getchannel("A").point(lambda a: 255 if a > 110 else 0)
    px = px.convert("RGB").quantize(colors=16, method=Image.Quantize.MEDIANCUT).convert("RGBA")
    px.putalpha(alpha)
    out = MOD / "images" / "freeplay" / "icons" / "kairopixel.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    px.save(out)

    (MOD / "images" / "storymenu" / "titles").mkdir(parents=True, exist_ok=True)
    img("title").save(MOD / "images" / "storymenu" / "titles" / "kairo-week.png", optimize=True)
    img("mod_icon").save(MOD / "_polymod_icon.png", optimize=True)

    stage_dir = MOD / "images" / "kairoArena"
    stage_dir.mkdir(parents=True, exist_ok=True)
    for n in ("sky", "mountains", "floor"):
        im = img(n)
        if n == "sky":
            im = im.convert("RGB")  # opaco: pesa menos en memoria/disco
        im.save(stage_dir / f"{n}.png", optimize=True)


def build_story_prop(tmp: Path) -> None:
    """Kairo pequeño bailando en el menú del Modo Historia."""
    manifest = json.loads((tmp / "frames" / "manifest.json").read_text())
    frames = []
    for m in manifest:
        if m["awakened"] or m["anim"] != "idle":
            continue
        im = Image.open(m["file"]).convert("RGBA")
        im = im.resize((im.width * 9 // 20, im.height * 9 // 20), Image.LANCZOS)
        frames.append(Frame(f"idle0{m['index'] + 1:03d}", im))
    pack(frames, MOD / "images" / "storymenu" / "props" / "kairo.png")


def build_data() -> None:
    write_json("_polymod_meta.json", {
        "title": "Semana Kairo",
        "description": "Kairo, un luchador que domina el ki, te reta a un duelo de ritmo en la cima de la montania. 3 canciones originales y una transformacion.",
        "contributors": [{"name": "Kairo Mod"}],
        "api_version": "0.8.0",
        "mod_version": "1.0.0",
        "license": "CC-BY-4.0",
    })

    write_json("data/stages/kairoArena.json", {
        "version": "1.0.0",
        "name": "Arena de la Montania",
        "cameraZoom": 0.9,
        "props": [
            {"name": "sky", "assetPath": "kairoArena/sky", "position": [-1150, -700], "zIndex": 10,
             "scroll": [0.15, 0.15], "scale": [1, 1], "animType": "sparrow", "isPixel": False, "danceEvery": 0, "animations": []},
            {"name": "mountains", "assetPath": "kairoArena/mountains", "position": [-1150, 60], "zIndex": 20,
             "scroll": [0.45, 0.45], "scale": [1, 1], "animType": "sparrow", "isPixel": False, "danceEvery": 0, "animations": []},
            {"name": "floor", "assetPath": "kairoArena/floor", "position": [-1000, 470], "zIndex": 30,
             "scroll": [0.95, 0.95], "scale": [1, 1], "animType": "sparrow", "isPixel": False, "danceEvery": 0, "animations": []},
        ],
        "characters": {
            "bf": {"zIndex": 300, "position": [989.5, 885], "cameraOffsets": [-100, -100]},
            "dad": {"zIndex": 200, "position": [335, 885], "cameraOffsets": [150, -100]},
            "gf": {"zIndex": 100, "position": [751.5, 787], "cameraOffsets": [0, 0]},
        },
    })

    write_json("data/levels/kairo-week.json", {
        "version": "1.0.0",
        "name": "EL DESAFIO DE KAIRO",
        "titleAsset": "storymenu/titles/kairo-week",
        "visible": True,
        "background": "#B8304A",
        "props": [
            {"assetPath": "storymenu/props/kairo", "scale": 1.0, "offsets": [120, 40],
             "animations": [{"name": "idle", "prefix": "idle0", "frameRate": 24}]},
            # BF y GF del juego base (no se copian, se referencian).
            {"assetPath": "storymenu/props/bf", "scale": 1.0, "offsets": [150, 80],
             "animations": [{"name": "idle", "prefix": "idle0", "frameRate": 24},
                            {"name": "confirm", "prefix": "confirm0", "frameRate": 24}]},
            {"assetPath": "storymenu/props/gf", "scale": 1.0, "offsets": [200, 80],
             "animations": [{"name": "danceLeft", "prefix": "idle0", "frameIndices": [30, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]},
                            {"name": "danceRight", "prefix": "idle0", "frameIndices": [15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29]}]},
        ],
        "songs": [s.song_id for s in SONGS],
    })

    nk = MOD / "scripts" / "notekinds" / "kairo-awakened.hxc"
    nk.parent.mkdir(parents=True, exist_ok=True)
    nk.write_text("""import funkin.play.notes.notekind.NoteKind;

// Notas de Kairo transformado: usan las animaciones con sufijo "-awakened".
class KairoAwakenedNoteKind extends NoteKind
{
  public function new()
  {
    super('kairo-awakened', 'Kairo Despertado', null, null, false, 'awakened');
  }
}
""", encoding="utf-8")

    spec = next(s for s in SONGS if s.song_id == "limite-roto")
    beat = spec.transform_step // 4
    tension = beat - 8
    song_script = (TOOLS / "templates" / "limite-roto.hxc").read_text(encoding="utf-8")
    song_script = song_script.replace("{{TRANSFORM_BEAT}}", str(beat)).replace("{{TENSION_BEAT}}", str(tension))
    out = MOD / "scripts" / "songs" / "limite-roto.hxc"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(song_script, encoding="utf-8")


def build_zip() -> Path:
    """kairo.zip: el juego carga mods directamente desde un .zip dentro de mods/
    (Polymod usa el nombre del zip como id del mod y lee los archivos desde la raíz
    del zip). Así no hace falta descomprimir y no se pueden perder las carpetas."""
    dist = ROOT / "dist"
    dist.mkdir(parents=True, exist_ok=True)
    old = dist / "kairo-mod.zip"
    if old.exists():
        old.unlink()
    zpath = dist / "kairo.zip"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(MOD.rglob("*")):
            if f.is_file():
                z.write(f, f.relative_to(MOD).as_posix())
    return zpath


def main() -> None:
    skip_audio = "--skip-audio" in sys.argv
    if not skip_audio:
        if MOD.exists():
            shutil.rmtree(MOD)
        build_songs.main([])
    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td)
        build_character(tmp)
        build_extras(tmp)
        build_story_prop(tmp)
    build_data()
    z = build_zip()
    print(f"zip: {z} ({z.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
