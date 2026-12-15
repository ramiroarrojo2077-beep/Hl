"""Dónde dibuja el juego los retratos y las cajas de diálogo (misma cuenta que V-Slice 0.8).

El juego NO usa `offsets` como posición absoluta:
- Speaker: al cargar el atlas hace `screenCenter()` con el tamaño SIN escalar del primer
  frame del XML, después suma `offsets` y el offset de la animación, y recién ahí escala
  (`updateHitbox`), así que la esquina del frame escalado queda en esa x/y.
- DialogueBox (un grupo todavía vacío cuando se centra): queda en el centro exacto de la
  pantalla + `offsets`; el texto va en esa esquina + `text.offsets`.

En celulares con pantalla más ancha que 16:9 el juego agranda FlxG.width (hasta 20:9),
por eso todo se calcula relativo al centro y el diálogo queda centrado en cualquier pantalla.
"""

from __future__ import annotations

import xml.etree.ElementTree as ET
from pathlib import Path


def read_atlas(xml: Path) -> list[dict]:
    frames = []
    for st in ET.parse(xml).getroot().iter("SubTexture"):
        w, h = int(st.get("width")), int(st.get("height"))
        frames.append({
            "name": st.get("name"),
            "x": int(st.get("x")), "y": int(st.get("y")), "w": w, "h": h,
            "fx": int(st.get("frameX", 0)), "fy": int(st.get("frameY", 0)),
            "fw": int(st.get("frameWidth", w)), "fh": int(st.get("frameHeight", h)),
        })
    return frames


def first_frame_size(frames: list[dict]) -> tuple[int, int]:
    return frames[0]["fw"], frames[0]["fh"]


def speaker_origin(data: dict, frames: list[dict], anim: str, screen: tuple[int, int]) -> tuple[float, float]:
    """Esquina superior izquierda del frame (escalado) del speaker para una animación."""
    fw0, fh0 = first_frame_size(frames)
    a = next(a for a in data["animations"] if a["name"] == anim)
    ao = a.get("offsets") or [0, 0]
    off = data.get("offsets") or [0, 0]
    return (screen[0] - fw0) / 2 + off[0] + ao[0], (screen[1] - fh0) / 2 + off[1] + ao[1]


def anim_frames(data: dict, frames: list[dict], anim: str) -> list[dict]:
    prefix = next(a for a in data["animations"] if a["name"] == anim)["prefix"]
    return [f for f in frames if f["name"].startswith(prefix)]


def speaker_rects(data: dict, frames: list[dict], anim: str, screen: tuple[int, int]) -> list[tuple[float, float, float, float]]:
    """Rectángulos visibles (x0, y0, x1, y1) en pantalla de cada frame de la animación."""
    ox, oy = speaker_origin(data, frames, anim, screen)
    s = data.get("scale", 1.0)
    out = []
    for f in anim_frames(data, frames, anim):
        x0, y0 = ox + s * -f["fx"], oy + s * -f["fy"]
        out.append((x0, y0, x0 + s * f["w"], y0 + s * f["h"]))
    return out


def box_origin(data: dict, screen: tuple[int, int]) -> tuple[float, float]:
    off = data.get("offsets") or [0, 0]
    return screen[0] / 2 + off[0], screen[1] / 2 + off[1]


def speaker_offsets_for(top_left: list[float], frame0: tuple[int, int], screen: tuple[int, int]) -> list[int]:
    """`offsets` de speaker que ponen la esquina del retrato en `top_left` (pantalla base)."""
    return [round(top_left[0] - (screen[0] - frame0[0]) / 2), round(top_left[1] - (screen[1] - frame0[1]) / 2)]


def box_offsets_for(top_left: list[float], screen: tuple[int, int]) -> list[int]:
    """`offsets` de caja que ponen su esquina en `top_left` (pantalla base)."""
    return [round(top_left[0] - screen[0] / 2), round(top_left[1] - screen[1] / 2)]
