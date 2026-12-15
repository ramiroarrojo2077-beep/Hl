"""Vista previa de los diálogos con la MISMA cuenta de posiciones que usa el juego.

Lee los JSON y atlas ya armados en kairo/ (no las constantes de dialogue.py), así que si
algo queda corrido en el juego, también queda corrido acá.

Uso: python3 tools/preview_dialogue.py <carpeta assets del juego base> [carpeta de salida]
(el retrato de BF sale del atlas characters/BOYFRIEND del juego base).
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

import dialogue
import dialogue_layout as L

ROOT = Path(__file__).resolve().parent.parent
MOD = ROOT / "kairo"


def crop(atlas_png: Image.Image, f: dict) -> Image.Image:
    return atlas_png.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))


def render(base: Path, entry: dict, screen: tuple[int, int], bg: Image.Image) -> Image.Image:
    W, H = screen
    # Fondo: el escenario centrado (en pantallas anchas el juego muestra más a los costados).
    canvas = Image.new("RGBA", screen, (0, 0, 0, 255))
    scaled = bg.resize((round(bg.width * H / bg.height), H))
    canvas.alpha_composite(scaled, ((W - scaled.width) // 2, 0))
    conv = json.loads((MOD / f"data/dialogue/conversations/{entry['conv']}.json").read_text(encoding="utf-8"))
    col = conv["backdrop"]["color"].lstrip("#")
    a, r, g, b = (int(col[i:i + 2], 16) for i in (0, 2, 4, 6))
    canvas.alpha_composite(Image.new("RGBA", screen, (r, g, b, a)))

    e = conv["dialogue"][entry["line"]]
    sp = json.loads((MOD / f"data/dialogue/speakers/{e['speaker']}.json").read_text(encoding="utf-8"))
    own = MOD / "images" / f"{sp['assetPath']}"
    src = own if own.with_suffix(".xml").exists() else base / "shared" / "images" / sp["assetPath"]
    frames = L.read_atlas(src.with_suffix(".xml"))
    png = Image.open(src.with_suffix(".png")).convert("RGBA")
    s = sp.get("scale", 1.0)
    ox, oy = L.speaker_origin(sp, frames, e["speakerAnimation"], screen)
    f = L.anim_frames(sp, frames, e["speakerAnimation"])[0]
    img = crop(png, f)
    img = img.resize((round(img.width * s), round(img.height * s)))
    canvas.alpha_composite(img, (round(ox - s * f["fx"]), round(oy - s * f["fy"])))

    bx = json.loads((MOD / f"data/dialogue/boxes/{e['box']}.json").read_text(encoding="utf-8"))
    bframes = L.read_atlas((MOD / "images" / bx["assetPath"]).with_suffix(".xml"))
    bpng = Image.open((MOD / "images" / bx["assetPath"]).with_suffix(".png")).convert("RGBA")
    bf = [fr for fr in bframes if fr["name"].startswith("box idle0")][0]
    x, y = L.box_origin(bx, screen)
    canvas.alpha_composite(crop(bpng, bf), (round(x - bf["fx"]), round(y - bf["fy"])))

    t = bx["text"]
    font = ImageFont.truetype(str(base / "fonts" / "vcr.ttf"), t["size"])
    d = ImageDraw.Draw(canvas)
    lines = [""]
    for word in " ".join(e["text"]).split():
        cand = (lines[-1] + " " + word).strip()
        if d.textlength(cand, font=font) > t["width"]:
            lines.append(word)
        else:
            lines[-1] = cand
    tx, ty = x + t["offsets"][0], y + t["offsets"][1]
    for i, line in enumerate(lines):
        sh = t.get("shadowWidth", 2)
        d.text((tx + sh, ty + sh + i * t["size"] * 1.15), line, font=font, fill=t["shadowColor"])
        d.text((tx, ty + i * t["size"] * 1.15), line, font=font, fill=t["color"])
    return canvas.convert("RGB")


SHOTS = {
    "dialogo-kairo": {"conv": "calentamiento", "who": "kairo"},
    "dialogo-bf": {"conv": "calentamiento", "who": "kairo-bf"},
    "dialogo-despertado": {"conv": "limite-roto", "who": "kairo-aw"},
}


def main() -> None:
    base = Path(sys.argv[1])
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "preview"
    bg = Image.open(ROOT / "preview" / "vista-kairo.png").convert("RGBA")
    for name, shot in SHOTS.items():
        conv = json.loads((MOD / f"data/dialogue/conversations/{shot['conv']}.json").read_text(encoding="utf-8"))
        line = next(i for i, e in enumerate(conv["dialogue"]) if e["box"] == shot["who"])
        entry = {"conv": shot["conv"], "line": line}
        a = render(base, entry, (1280, 720), bg)
        b = render(base, entry, (1600, 720), bg)
        # Arriba 16:9, abajo un celular 20:9 (mismo alto, más ancho).
        sheet = Image.new("RGB", (1600, 720 * 2 + 20), (30, 30, 30))
        sheet.paste(a, (160, 0))
        sheet.paste(b, (0, 740))
        sheet.save(out / f"{name}.png")
        print(out / f"{name}.png")


if __name__ == "__main__":
    main()
