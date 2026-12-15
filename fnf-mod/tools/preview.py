"""Genera vistas simuladas de la cámara del juego (preview/). Uso: python3 preview.py FRAMES_DIR"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
M = ROOT / "kairo"


def view(frames: Path, focus, zoom, frame, out):
    st = json.load(open(M / "data/stages/kairoArena.json"))
    ch = json.load(open(M / "data/characters/kairo.json"))
    W, H = 1280, 720
    canvas = Image.new("RGBA", (W, H), (255, 0, 255, 255))
    layers = [(p["zIndex"], Image.open(M / "images" / (p["assetPath"] + ".png")).convert("RGBA"), p["position"], p["scroll"]) for p in st["props"]]
    kimg = Image.open(frames / frame).convert("RGBA")
    pos = st["characters"]["dad"]["position"]
    layers.append((200, kimg, [pos[0] - kimg.width / 2 + ch["offsets"][0], pos[1] - kimg.height + ch["offsets"][1]], [1, 1]))
    for _, img, (x, y), (sx, sy) in sorted(layers, key=lambda l: l[0]):
        ux = x - (focus[0] - W / 2) * sx
        uy = y - (focus[1] - H / 2) * sy
        zx = W / 2 + (ux - W / 2) * zoom
        zy = H / 2 + (uy - H / 2) * zoom
        im = img.resize((round(img.width * zoom), round(img.height * zoom)))
        tmp = Image.new("RGBA", (W, H))
        tmp.paste(im, (round(zx), round(zy)))
        canvas = Image.alpha_composite(canvas, tmp)
    d = ImageDraw.Draw(canvas)
    bx, by = st["characters"]["bf"]["position"]
    sx = W / 2 + ((bx - (focus[0] - W / 2)) - W / 2) * zoom
    sy = H / 2 + ((by - (focus[1] - H / 2)) - H / 2) * zoom
    for yy in range(int(sy - 420 * zoom), int(sy), 18):
        d.line([sx - 130 * zoom, yy, sx - 130 * zoom, yy + 9], fill=(255, 255, 255, 180), width=3)
        d.line([sx + 130 * zoom, yy, sx + 130 * zoom, yy + 9], fill=(255, 255, 255, 180), width=3)
    d.text((sx - 38, sy - 420 * zoom - 18), "(aqui va BF)", fill=(255, 255, 255, 255))
    missing = sum(1 for px in canvas.getdata() if px[:3] == (255, 0, 255))
    canvas.convert("RGB").save(out)
    print(out, "sin cubrir:", missing)


if __name__ == "__main__":
    frames = Path(sys.argv[1])
    out = ROOT / "preview"
    out.mkdir(exist_ok=True)
    view(frames, (575, 475), 0.9, "n_right_0.png", out / "vista-kairo.png")
    view(frames, (730, 520), 0.9, "aw_up_2.png", out / "vista-kairo-despertado.png")
