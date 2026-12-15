"""Empaqueta frames PNG en un atlas Sparrow (PNG + XML) como los que usa FNF.

Recorta el borde transparente de cada frame y guarda frameX/frameY para que el
juego reconstruya el tamaño original (todos los frames comparten ancla).
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from xml.sax.saxutils import quoteattr

from PIL import Image


@dataclass
class Frame:
    name: str  # p. ej. "kairo idle0003"
    image: Image.Image  # RGBA sin recortar


def _trim(im: Image.Image) -> tuple[Image.Image, int, int]:
    bbox = im.getchannel("A").point(lambda a: 255 if a > 2 else 0).getbbox()
    if bbox is None:
        return im.crop((0, 0, 1, 1)), 0, 0
    return im.crop(bbox), bbox[0], bbox[1]


def pack(frames: list[Frame], png_path: Path, max_width: int = 4096, padding: int = 2) -> tuple[int, int]:
    """Escribe png_path y su .xml. Devuelve el tamaño del atlas."""
    entries = []
    cache: dict[bytes, int] = {}
    for f in frames:
        trimmed, ox, oy = _trim(f.image)
        key = trimmed.tobytes() + bytes(f"{ox},{oy},{trimmed.size}", "ascii")
        entries.append({"name": f.name, "img": trimmed, "ox": ox, "oy": oy, "fw": f.image.width, "fh": f.image.height, "dup": cache.get(key)})
        if key not in cache:
            cache[key] = len(entries) - 1

    # Empaquetado por estantes, de mayor a menor altura.
    order = sorted((i for i, e in enumerate(entries) if e["dup"] is None), key=lambda i: -entries[i]["img"].height)
    x = y = shelf_h = 0
    width_used = 0
    for i in order:
        w, h = entries[i]["img"].size
        if x + w > max_width:
            x, y, shelf_h = 0, y + shelf_h + padding, 0
        entries[i]["x"], entries[i]["y"] = x, y
        x += w + padding
        shelf_h = max(shelf_h, h)
        width_used = max(width_used, x)
    height = y + shelf_h
    atlas = Image.new("RGBA", (width_used, height), (0, 0, 0, 0))
    for i in order:
        atlas.paste(entries[i]["img"], (entries[i]["x"], entries[i]["y"]))
    png_path.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(png_path, optimize=True)

    lines = ['<?xml version="1.0" encoding="utf-8"?>', f'<TextureAtlas imagePath="{png_path.name}">']
    for e in entries:
        src = entries[e["dup"]] if e["dup"] is not None else e
        w, h = src["img"].size
        lines.append(
            f'  <SubTexture name={quoteattr(e["name"])} x="{src["x"]}" y="{src["y"]}" width="{w}" height="{h}" '
            f'frameX="{-e["ox"]}" frameY="{-e["oy"]}" frameWidth="{e["fw"]}" frameHeight="{e["fh"]}"/>'
        )
    lines.append("</TextureAtlas>")
    png_path.with_suffix(".xml").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return atlas.size
