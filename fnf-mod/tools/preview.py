"""Simula la cámara del juego sobre el escenario (preview/).

Reproduce la cuenta de FNF: posición de personajes por sus pies, punto de foco
(centro + cameraOffsets del personaje y del escenario), parallax por capa y zoom
alrededor del centro de la pantalla. Cuenta los píxeles sin cubrir (deben ser 0).

Uso: python3 preview.py FRAMES_DIR [salida_dir]
"""

from __future__ import annotations

import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

from PIL import Image, ImageDraw

from songs import GIANT_FOCUS_BF, GIANT_FOCUS_DAD, GIANT_ZOOM

ROOT = Path(__file__).resolve().parent.parent
M = ROOT / "kairo"
W, H = 1280, 720
BF_FRAME = (411, 412)  # cuadro idle del BF del juego base
BF_DATA = {"offsets": [17, 14], "cameraOffsets": [-18, 36]}


def prop_image(asset: str) -> Image.Image:
    png = M / "images" / f"{asset}.png"
    xml = png.with_suffix(".xml")
    im = Image.open(png).convert("RGBA")
    if not xml.exists():
        return im
    # Capa animada: primer cuadro del atlas.
    sub = sorted(ET.parse(xml).getroot(), key=lambda e: e.get("name"))[0]
    x, y, w, h = (int(sub.get(k)) for k in ("x", "y", "width", "height"))
    fw, fh = int(sub.get("frameWidth", w)), int(sub.get("frameHeight", h))
    fx, fy = -int(sub.get("frameX", 0)), -int(sub.get("frameY", 0))
    out = Image.new("RGBA", (fw, fh))
    out.alpha_composite(im.crop((x, y, x + w, y + h)), (fx, fy))
    return out


def focus_points(st: dict, ch: dict, kimg: Image.Image) -> tuple[tuple[float, float], tuple[float, float]]:
    dad = st["characters"]["dad"]
    x = dad["position"][0] - kimg.width / 2 + ch["offsets"][0]
    y = dad["position"][1] - kimg.height + ch["offsets"][1]
    dfx = x + kimg.width / 2 + ch["cameraOffsets"][0] + dad["cameraOffsets"][0]
    dfy = y + kimg.height / 2 + ch["cameraOffsets"][1] + dad["cameraOffsets"][1]
    bf = st["characters"]["bf"]
    bx = bf["position"][0] - BF_FRAME[0] / 2 + BF_DATA["offsets"][0]
    by = bf["position"][1] - BF_FRAME[1] + BF_DATA["offsets"][1]
    bfx = bx + BF_FRAME[0] / 2 + BF_DATA["cameraOffsets"][0] + bf["cameraOffsets"][0]
    bfy = by + BF_FRAME[1] / 2 + BF_DATA["cameraOffsets"][1] + bf["cameraOffsets"][1]
    return (dfx, dfy), (bfx, bfy)


def view(frames: Path, target: str, zoom_event: float, frame: str, out: Path, dad_scale: float = 1.0,
         focus_offset: dict | None = None, tints: dict | None = None) -> int:
    st = json.load(open(M / "data/stages/kairoArena.json"))
    ch = json.load(open(M / "data/characters/kairo.json"))
    kimg = Image.open(frames / frame).convert("RGBA")
    dad_f, bf_f = focus_points(st, ch, kimg)
    fx, fy = dad_f if target == "dad" else bf_f
    if focus_offset:
        fx += focus_offset.get("x", 0)
        fy += focus_offset.get("y", 0)
    zoom = st["cameraZoom"] * zoom_event

    def tinted(p):
        im = prop_image(p["assetPath"])
        col = (tints or {}).get(p["name"])
        if col is None:
            return im
        r, g, b = ((col >> 16) & 255) / 255, ((col >> 8) & 255) / 255, (col & 255) / 255
        ch = im.split()
        out = [c.point(lambda v, k=k: round(v * k)) for c, k in zip(ch[:3], (r, g, b))]
        return Image.merge("RGBA", (*out, ch[3]))

    layers = [(p["zIndex"], tinted(p), p["position"], p["scroll"]) for p in st["props"]]
    dad = st["characters"]["dad"]
    feet_x = dad["position"][0] + ch["offsets"][0]
    feet_y = dad["position"][1] + ch["offsets"][1]
    if dad_scale != 1.0:
        kimg = kimg.resize((round(kimg.width * dad_scale), round(kimg.height * dad_scale)), Image.LANCZOS)
    layers.append((dad["zIndex"], kimg, [feet_x - kimg.width / 2, feet_y - kimg.height], [1, 1]))

    canvas = Image.new("RGBA", (W, H), (255, 0, 255, 255))
    for _, img, (x, y), (sx, sy) in sorted(layers, key=lambda l: l[0]):
        ux = x - (fx - W / 2) * sx
        uy = y - (fy - H / 2) * sy
        zx = W / 2 + (ux - W / 2) * zoom
        zy = H / 2 + (uy - H / 2) * zoom
        im = img.resize((max(1, round(img.width * zoom)), max(1, round(img.height * zoom))))
        tmp = Image.new("RGBA", (W, H))
        tmp.paste(im, (round(zx), round(zy)))
        canvas = Image.alpha_composite(canvas, tmp)

    # Lugares de BF y GF (son del juego base: se marcan con un recuadro).
    d = ImageDraw.Draw(canvas)
    for who, size in (("bf", BF_FRAME), ("gf", (700, 650))):
        px, py = st["characters"][who]["position"]
        x0 = W / 2 + ((px - size[0] / 2 - (fx - W / 2)) - W / 2) * zoom
        x1 = W / 2 + ((px + size[0] / 2 - (fx - W / 2)) - W / 2) * zoom
        y0 = H / 2 + ((py - size[1] - (fy - H / 2)) - H / 2) * zoom
        y1 = H / 2 + ((py - (fy - H / 2)) - H / 2) * zoom
        for yy in range(int(y0), int(y1), 16):
            d.line([x0, yy, x0, yy + 8], fill=(255, 255, 255, 200), width=3)
            d.line([x1, yy, x1, yy + 8], fill=(255, 255, 255, 200), width=3)
        d.text((x0 + 6, y0 + 4), f"({who.upper()})", fill=(255, 255, 255, 255))

    missing = sum(1 for px in canvas.getdata() if px[:3] == (255, 0, 255))
    canvas.convert("RGB").save(out)
    print(f"{out.name}: sin cubrir {missing}")
    return missing


# Tintes del escenario en la forma demonio (mismos valores que limite-roto-gigante.hxc).
DEMON_TINT = {"sky": 0xB02848, "mountains": 0x5A1838, "floor": 0x9C6878, "far": 0x6E3050, "temple": 0x6E3050, "crowd": 0x6E3050}

STATES = [
    ("vista-kairo.png", "dad", 1.0, "n_right_0.png", 1.0, None),
    ("vista-bf.png", "bf", 1.0, "n_idle_0.png", 1.0, None),
    ("vista-kairo-despertado.png", "dad", 1.0, "aw_up_2.png", 1.0, None),
    ("vista-tension.png", "dad", 1.3, "n_idle_0.png", 1.0, None),
    ("vista-gigante.png", "dad", GIANT_ZOOM, "dm_down_2.png", 2.0, GIANT_FOCUS_DAD, DEMON_TINT),
    ("vista-gigante-bf.png", "bf", GIANT_ZOOM, "dm_idle_0.png", 2.0, GIANT_FOCUS_BF, DEMON_TINT),
]

if __name__ == "__main__":
    frames = Path(sys.argv[1])
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "preview"
    out.mkdir(exist_ok=True)
    total = 0
    for name, target, z, fr, scale, off, *tint in STATES:
        total += view(frames, target, z, fr, out / name, scale, off, tint[0] if tint else None)
    sys.exit(1 if total else 0)
