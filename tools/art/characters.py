"""Sprites de personajes (16x24) y retratos (40x40) de THE DEEP.

Hojas de sprites: 3 filas (abajo, arriba, izquierda) x 3 columnas (quieto, paso A, paso B).
La derecha se obtiene espejando la izquierda en el motor.
El jugador tiene además una hoja de buceo con aletas, máscara y tanque.

Retratos: por cada expresión, 3 cuadros (base, hablando, parpadeo).
"""
import json
import os

from px import Canvas, hexc, shade, hue_shift_dark, mix, ROOT, volume, selout

OUT = hexc("#181828")
EYE = hexc("#202030")
WHITE = hexc("#ffffff")

EXPRESSIONS = ["normal", "feliz", "sorprendido", "preocupado", "enojado", "asustado", "triste", "serio", "pensativo", "bromeando"]

# ----------------------------------------------------------------- definiciones
CHARS = {
    "player": dict(skin="#f0c8a0", hair="#3a5a78", hair_style="short_messy", top="#2e8c9c", top2="#e8e8e0", pants="#30405c",
                   shoes="#283040", iris="#3c78b8", outfit="jacket", accessory=None, gender="n"),
    "nara": dict(skin="#d8a878", hair="#2a2030", hair_style="bun", top="#1f5a6a", top2="#d8e0e0", pants="#283848",
                 shoes="#202028", iris="#5a3a28", outfit="jacket", accessory=None),
    "tomi": dict(skin="#f0c098", hair="#7a4a28", hair_style="messy", top="#e8782a", top2="#f8d070", pants="#c86020",
                 shoes="#4a3a30", iris="#3a6a40", outfit="jumpsuit", accessory="glasses"),
    "iris": dict(skin="#f8d8c0", hair="#8a58c8", hair_style="bob", top="#e8f0f0", top2="#88c8d8", pants="#4a5a7a",
                 shoes="#384058", iris="#7a48b0", outfit="coat", accessory="tablet"),
    "elias": dict(skin="#d0a080", hair="#a8a8b0", hair_style="short_grey", top="#5a6a58", top2="#8a9a78", pants="#3a4438",
                  shoes="#2a2a28", iris="#4a5a6a", outfit="uniform", accessory="beard"),
    "mara": dict(skin="#e8b890", hair="#c0502a", hair_style="long_wavy", top="#6a4a38", top2="#3a9a58", pants="#4a3a50",
                 shoes="#3a2a28", iris="#3a8a50", outfit="scarf", accessory="scarf"),
    "orin": dict(skin="#b08060", hair="#18181c", hair_style="short_neat", top="#3a3a5a", top2="#6a6a9a", pants="#2a2a38",
                 shoes="#1a1a20", iris="#2a2a2a", outfit="jacket", accessory="headphones"),
    "sena": dict(skin="#7a5038", hair="#e8e8f0", hair_style="braid", top="#2a7a8a", top2="#e8a848", pants="#24485a",
                 shoes="#2a2a30", iris="#c89838", outfit="mantle", accessory="circlet"),
    "peri": dict(skin="#f0c8a8", hair="#d8a038", hair_style="pigtails", top="#e86888", top2="#f8f0f0", pants="#5a4a8a",
                 shoes="#4a3048", iris="#4a7ab8", outfit="jacket", accessory=None, child=True),
    "abel": dict(skin="#c89068", hair="#4a6a2a", hair_style="short_neat", top="#7a9a3a", top2="#c8b870", pants="#5a4a2a",
                 shoes="#3a3020", iris="#3a5a2a", outfit="jumpsuit", accessory="hat"),
    "cora": dict(skin="#e0b090", hair="#2a5a6a", hair_style="bob", top="#a85878", top2="#f0d0a0", pants="#4a3858",
                 shoes="#2a2030", iris="#2a6a6a", outfit="coat", accessory=None),
    "vecino1": dict(skin="#a87050", hair="#3a2818", hair_style="short_neat", top="#3a7a6a", top2="#a8c8b0", pants="#3a4a50",
                    shoes="#2a2828", iris="#3a2818", outfit="mantle", accessory=None),
    "vecino2": dict(skin="#f0d0b0", hair="#b8b8b0", hair_style="bun", top="#7a5a8a", top2="#d8b8e0", pants="#4a3a58",
                    shoes="#2a2030", iris="#5a5a7a", outfit="mantle", accessory=None),
    "tecnico": dict(skin="#d8a880", hair="#5a3a20", hair_style="short_neat", top="#e8782a", top2="#f8d070", pants="#5a5a68",
                    shoes="#2a2a30", iris="#3a3a3a", outfit="jumpsuit", accessory=None),
}


def pal(d):
    skin = hexc(d["skin"])
    hair = hexc(d["hair"])
    top = hexc(d["top"])
    return {
        "skin": skin, "skin_lo": hue_shift_dark(skin, 0.8), "skin_hi": shade(skin, 1.12),
        "hair": hair, "hair_lo": hue_shift_dark(hair, 0.62), "hair_hi": shade(hair, 1.3),
        "top": top, "top_lo": hue_shift_dark(top, 0.66), "top_hi": shade(top, 1.2),
        "top2": hexc(d["top2"]), "top2_lo": hue_shift_dark(hexc(d["top2"]), 0.72),
        "pants": hexc(d["pants"]), "pants_lo": hue_shift_dark(hexc(d["pants"]), 0.65),
        "shoes": hexc(d["shoes"]), "iris": hexc(d["iris"]),
    }


# ----------------------------------------------------------------- sprites 16x24
def draw_hair_down(c, p, style, oy):
    H, Hl, Hh = p["hair"], p["hair_lo"], p["hair_hi"]
    # casquete superior
    c.ellipse(8, 6.5 + oy, 5.5, 5, H)
    # recorte de cara (piel) en la parte baja
    for y in range(7 + oy, 12 + oy):
        for x in range(4, 12):
            pass
    if style in ("bun",):
        c.ellipse(8, 1.8 + oy, 2.2, 1.8, H)
    if style in ("long_wavy", "braid"):
        c.rect(2, 7 + oy, 2, 7, H)
        c.rect(12, 7 + oy, 2, 7, H)
    if style == "pigtails":
        c.rect(1, 6 + oy, 2, 5, H)
        c.rect(13, 6 + oy, 2, 5, H)
    if style == "bob":
        c.rect(3, 7 + oy, 2, 5, H)
        c.rect(11, 7 + oy, 2, 5, H)
    if style in ("messy", "short_messy"):
        c.set(4, 1 + oy, H)
        c.set(10, 1 + oy, H)
        c.set(12, 2 + oy, H)
    # brillo
    c.hline(6, 9, 2 + oy, Hh)
    c.set(5, 3 + oy, Hh)


def draw_face_down(c, p, d, oy, blink=False):
    S = p["skin"]
    # cara
    for y in range(6 + oy, 12 + oy):
        x0 = 4 if y < 10 + oy else 5
        x1 = 11 if y < 10 + oy else 10
        c.hline(x0, x1, y, S)
    # flequillo según estilo
    H = p["hair"]
    st = d["hair_style"]
    if st in ("short_messy", "messy"):
        c.hline(4, 11, 6 + oy, H)
        c.set(5, 7 + oy, H)
        c.set(8, 7 + oy, H)
        c.set(11, 7 + oy, H)
    elif st == "bob":
        c.hline(4, 11, 6 + oy, H)
        c.hline(4, 6, 7 + oy, H)
    elif st in ("bun", "short_neat", "short_grey", "braid"):
        c.hline(4, 11, 6 + oy, H)
        c.set(4, 7 + oy, H)
        c.set(11, 7 + oy, H)
    else:
        c.hline(4, 11, 6 + oy, H)
        c.set(4, 7 + oy, H)
        c.set(10, 7 + oy, H)
        c.set(11, 7 + oy, H)
    # ojos
    if blink:
        c.hline(5, 6, 9 + oy, EYE)
        c.hline(9, 10, 9 + oy, EYE)
    else:
        for x in (6, 9):
            c.set(x, 8 + oy, EYE)
            c.set(x, 9 + oy, EYE)
    # mejillas / sombra
    c.set(4, 10 + oy, p["skin_lo"])
    c.set(11, 10 + oy, p["skin_lo"])
    acc = d.get("accessory")
    if acc == "glasses":
        g = hexc("#d8e8f0")
        c.rect(5, 8 + oy, 2, 2, g)
        c.rect(9, 8 + oy, 2, 2, g)
        c.set(6, 9 + oy, EYE)
        c.set(9, 9 + oy, EYE)
        c.hline(7, 8, 8 + oy, OUT)
    if acc == "beard":
        b = hexc(d["hair"])
        c.hline(5, 10, 11 + oy, b)
        c.hline(6, 9, 10 + oy, shade(b, 0.85))
    if acc == "headphones":
        hp = hexc("#3a3a40")
        c.rect(2, 7 + oy, 2, 3, hp)
        c.rect(12, 7 + oy, 2, 3, hp)
        c.hline(4, 11, 1 + oy, hp)
    if acc == "hat":
        hc = hexc("#c8a858")
        c.hline(2, 13, 4 + oy, hc)
        c.rect(4, 1 + oy, 8, 3, hc)
    if acc == "circlet":
        c.hline(4, 11, 5 + oy, hexc("#e8c048"))


def draw_body_down(c, p, d, frame, oy, swim=False):
    T, Tl, T2 = p["top"], p["top_lo"], p["top2"]
    P, Pl = p["pants"], p["pants_lo"]
    child = d.get("child")
    by = 12 + oy
    # torso
    c.rect(4, by, 8, 6 if not child else 5, T)
    # sombreado lateral
    c.vline(4, by, by + 5, Tl)
    c.vline(11, by, by + 5, Tl)
    outfit = d["outfit"]
    if outfit in ("jacket",):
        c.vline(8, by + 1, by + 5, T2)
        c.vline(7, by + 1, by + 5, T2)
        c.hline(5, 10, by, T2)
    elif outfit == "coat":
        c.rect(5, by, 6, 7, T)
        c.vline(7, by, by + 6, p["top2"])
        c.vline(8, by, by + 6, p["top2"])
        c.rect(4, by + 5, 8, 2, T)
    elif outfit == "jumpsuit":
        c.hline(4, 11, by + 3, Tl)
        c.set(6, by + 1, T2)
        c.set(9, by + 1, T2)
    elif outfit == "uniform":
        c.hline(5, 10, by, T2)
        c.set(6, by + 2, hexc("#c8b048"))
    elif outfit == "scarf":
        c.hline(4, 11, by, T2)
        c.hline(5, 10, by + 1, T2)
        c.vline(10, by + 1, by + 4, T2)
    elif outfit == "mantle":
        c.rect(3, by, 10, 5, T)
        c.hline(3, 12, by + 4, T2)
        c.hline(5, 10, by, T2)
    if swim:
        # traje de buceo: franjas y arnés
        c.hline(4, 11, by + 2, hexc("#f0c040"))
        c.vline(5, by, by + 5, hexc("#203040"))
        c.vline(10, by, by + 5, hexc("#203040"))
    # brazos: se balancean en los pasos
    sw = 0 if frame == 0 else (1 if frame == 1 else -1)
    arm_len = 5 if not child else 4
    c.rect(3, by + (sw if sw > 0 else 0), 1, arm_len, T)
    c.rect(12, by + (-sw if sw < 0 else 0), 1, arm_len, T)
    c.set(3, by + arm_len + (sw if sw > 0 else 0), p["skin"])
    c.set(12, by + arm_len + (-sw if sw < 0 else 0), p["skin"])
    # piernas
    ly = by + (6 if not child else 5)
    lh = 3 if not child else 2
    l_off = 1 if frame == 1 else 0
    r_off = 1 if frame == 2 else 0
    c.rect(5, ly, 3, lh - l_off + 1, P)
    c.rect(8, ly, 3, lh - r_off + 1, P)
    c.vline(7, ly, ly + 1, Pl)
    # zapatos / aletas
    if swim:
        fin = hexc("#f0c040")
        fin_lo = hexc("#b08020")
        k = 1 if frame == 1 else 0
        k2 = 1 if frame == 2 else 0
        c.rect(4, ly + lh + 1 - l_off - k, 4, 2 + k, fin)
        c.rect(8, ly + lh + 1 - r_off - k2, 4, 2 + k2, fin)
        c.set(4, ly + lh + 2 - l_off, fin_lo)
        c.set(11, ly + lh + 2 - r_off, fin_lo)
    else:
        c.rect(5, ly + lh + 1 - l_off, 3, 1, p["shoes"])
        c.rect(8, ly + lh + 1 - r_off, 3, 1, p["shoes"])


def draw_hair_up(c, p, style, oy):
    H, Hh = p["hair"], p["hair_hi"]
    c.ellipse(8, 6.5 + oy, 5.5, 5, H)
    if style == "bun":
        c.ellipse(8, 3 + oy, 2.3, 2, p["hair_lo"])
        c.ellipse(8, 2.6 + oy, 1.6, 1.3, H)
    if style in ("long_wavy",):
        c.rect(3, 8 + oy, 10, 7, H)
    if style == "braid":
        c.rect(7, 10 + oy, 2, 7, H)
        for k in range(3):
            c.set(7 + (k % 2), 11 + k * 2 + oy, p["hair_lo"])
    if style == "pigtails":
        c.rect(1, 6 + oy, 2, 5, H)
        c.rect(13, 6 + oy, 2, 5, H)
    if style == "bob":
        c.rect(3, 7 + oy, 10, 5, H)
    c.hline(6, 9, 2 + oy, Hh)
    c.hline(4, 11, 10 + oy, p["hair_lo"])


def draw_body_up(c, p, d, frame, oy, swim=False):
    draw_body_down(c, p, d, frame, oy, swim)
    by = 12 + oy
    # espalda: sin cierre; en buceo, el tanque
    T = p["top"]
    if d["outfit"] in ("jacket", "coat"):
        c.rect(5, by, 6, 5 if d["outfit"] == "jacket" else 7, T)
    if swim:
        tank = hexc("#e8d048")
        c.rect(6, by - 1, 4, 6, tank)
        c.vline(6, by - 1, by + 4, hexc("#a89020"))
        c.hline(6, 9, by - 1, hexc("#f8f0a0"))
        c.rect(7, by - 2, 2, 1, hexc("#808890"))


def draw_side(c, p, d, frame, oy, swim=False, blink=False):
    """Perfil mirando a la izquierda."""
    H, S = p["hair"], p["skin"]
    T, Tl = p["top"], p["top_lo"]
    P = p["pants"]
    st = d["hair_style"]
    child = d.get("child")
    # cabeza
    c.ellipse(8, 6.5 + oy, 5.3, 5, H)
    if st == "bun":
        c.ellipse(12, 3.5 + oy, 1.8, 1.8, H)
    if st in ("long_wavy",):
        c.rect(9, 8 + oy, 4, 7, H)
    if st == "braid":
        c.rect(11, 9 + oy, 2, 7, H)
    if st == "pigtails":
        c.rect(12, 6 + oy, 2, 6, H)
    if st == "bob":
        c.rect(8, 7 + oy, 5, 5, H)
    # cara de perfil
    for y in range(6 + oy, 12 + oy):
        x1 = 8 if y < 10 + oy else 7
        c.hline(3, x1, y, S)
    c.set(2, 9 + oy, S)  # nariz
    c.hline(3, 8, 6 + oy, H)
    c.set(3, 7 + oy, H)
    c.set(8, 7 + oy, H)
    c.vline(9, 6 + oy, 10 + oy, H)
    # oreja
    c.set(9, 9 + oy, p["skin_lo"])
    if blink:
        c.hline(4, 5, 9 + oy, EYE)
    else:
        c.set(5, 8 + oy, EYE)
        c.set(5, 9 + oy, EYE)
    acc = d.get("accessory")
    if acc == "glasses":
        c.rect(4, 8 + oy, 3, 2, hexc("#d8e8f0"))
        c.set(5, 9 + oy, EYE)
        c.hline(7, 9, 8 + oy, OUT)
    if acc == "beard":
        c.hline(3, 7, 11 + oy, H)
        c.hline(4, 7, 10 + oy, shade(H, 0.85))
    if acc == "headphones":
        c.rect(9, 7 + oy, 2, 3, hexc("#3a3a40"))
        c.vline(9, 2 + oy, 6 + oy, hexc("#3a3a40"))
    if acc == "hat":
        hc = hexc("#c8a858")
        c.hline(1, 12, 4 + oy, hc)
        c.rect(4, 1 + oy, 8, 3, hc)
    if acc == "circlet":
        c.hline(3, 9, 5 + oy, hexc("#e8c048"))
    # cuerpo
    by = 12 + oy
    c.rect(5, by, 6, 6 if not child else 5, T)
    c.vline(10, by, by + 5, Tl)
    if d["outfit"] == "coat":
        c.rect(5, by + 5, 6, 2, T)
    if d["outfit"] == "mantle":
        c.rect(4, by, 8, 5, T)
        c.hline(4, 11, by + 4, p["top2"])
    if d["outfit"] == "scarf":
        c.hline(4, 10, by, p["top2"])
        c.vline(9, by, by + 3, p["top2"])
    if swim:
        tank = hexc("#e8d048")
        c.rect(10, by - 1, 3, 6, tank)
        c.vline(12, by - 1, by + 4, hexc("#a89020"))
        c.hline(5, 9, by + 2, hexc("#f0c040"))
    # brazo con balanceo
    ax = {0: 7, 1: 6, 2: 8}[frame]
    c.rect(ax, by + 1, 2, 4, Tl)
    c.set(ax, by + 5, S)
    # piernas con zancada
    ly = by + (6 if not child else 5)
    if frame == 0:
        c.rect(6, ly, 4, 3 if not child else 2, P)
        feet = [(5, 4)]
    elif frame == 1:
        c.rect(4, ly, 3, 3 if not child else 2, P)
        c.rect(8, ly, 3, 3 if not child else 2, p["pants_lo"])
        feet = [(3, 3), (8, 3)]
    else:
        c.rect(5, ly, 3, 3 if not child else 2, p["pants_lo"])
        c.rect(7, ly, 3, 3 if not child else 2, P)
        feet = [(4, 3), (7, 3)]
    fy = ly + (3 if not child else 2)
    for fx, fw in feet:
        if swim:
            c.rect(fx - 1, fy, fw + 2, 1, hexc("#f0c040"))
            c.set(fx - 2, fy, hexc("#b08020"))
        else:
            c.rect(fx, fy, fw, 1, p["shoes"])
    if swim:
        # máscara de buceo de perfil
        c.rect(3, 7 + oy, 3, 3, hexc("#9ce0f8"))
        c.set(4, 8 + oy, WHITE)
        c.vline(6, 7 + oy, 9 + oy, OUT)


# ----------------------------------------------------------------- nado (hoja de 4 cuadros de 24x24)
SWIM_FRAMES = 4
SWIM_W = 24
GLASS = hexc("#9ce0f8")
GLASS_LO = hexc("#5aa8d0")
STRAP = hexc("#203040")
TANK = hexc("#e8d048")
TANK_LO = hexc("#a89020")
TANK_HI = hexc("#f8f0a0")
VALVE = hexc("#8890a0")
FIN = hexc("#4a6070")
FIN_HI = hexc("#7090a4")
FIN_TIP = hexc("#f0c040")


def _swim_pal(p):
    return dict(suit=p["top"], suit_lo=p["top_lo"], suit_hi=p["top_hi"], legs=p["pants"], legs_lo=p["pants_lo"],
                hair=p["hair"], hair_lo=p["hair_lo"], hair_hi=p["hair_hi"], skin=p["skin"], skin_lo=p["skin_lo"])


def _fin_v(c, x0, y0, length, up, side):
    """Aleta vista de frente/espalda: pala que se ensancha hacia la punta y se abre hacia afuera.

    up=True crece hacia arriba; side=-1 aleta izquierda, +1 derecha (la punta se abre hacia ese lado).
    """
    widths = [2, 2, 3, 3, 4, 4, 4]
    for i in range(length):
        y = y0 - i if up else y0 + i
        w = widths[min(i, len(widths) - 1)]
        xa = x0 - (w - 1) // 2 + (side if i >= 3 else 0) - (1 if side > 0 and w == 4 else 0)
        c.hline(xa, xa + w - 1, y, FIN)
        if i == length - 1:
            c.hline(xa, xa + w - 1, y, FIN_TIP)
        elif w >= 3:
            c.set(xa + w // 2, y, FIN_HI)


def _fin_h(c, x0, y0, length, dy):
    """Aleta de perfil hacia la derecha; dy inclina la punta (tijera)."""
    for i in range(length):
        x = x0 + i
        y = y0 + round(dy * i / max(1, length - 1))
        col = FIN_TIP if i == length - 1 else FIN
        c.set(x, y, col)
        if i >= 2:
            c.set(x, y + (1 if dy >= 0 else -1), FIN_HI if i < length - 1 else FIN_TIP)


def draw_swim(c, p, d, direction, frame):
    """Buzo nadando boca abajo, visto desde arriba en 3/4 (cuadro de 24x24).

    Ciclo de 4 cuadros: 0 brazada abierta + patada, 1 deslizamiento (brazos al frente),
    2 brazada abierta + patada inversa, 3 deslizamiento. Cabeza grande como los sprites
    de pie; aletas oscuras con punta amarilla para que la patada se lea. El perfil mira a la izquierda.
    """
    q = _swim_pal(p)
    st = d["hair_style"]
    kick = [1, 0, -1, 0][frame]
    open_arms = frame in (0, 2)
    H, Hl, Hh = q["hair"], q["hair_lo"], q["hair_hi"]
    S, Sl = q["skin"], q["skin_lo"]
    long_hair = st in ("long_wavy", "braid", "pigtails")

    if direction == "left":
        cy = 14
        # aletas en tijera (atrás, a la derecha)
        _fin_h(c, 17, cy - 1, 5, -1 - kick)
        _fin_h(c, 17, cy + 1, 5, 1 - kick)
        # piernas
        c.hline(14, 16, cy - 1, q["legs"])
        c.hline(14, 16, cy + 1, q["legs_lo"])
        c.hline(14, 16, cy, q["legs_lo"])
        # torso
        c.rect(7, cy - 2, 8, 5, q["suit"])
        c.hline(7, 14, cy + 2, q["suit_lo"])
        c.hline(8, 13, cy - 2, q["suit_hi"])
        # tanque sobre la espalda
        c.rect(8, cy - 5, 7, 3, TANK)
        c.hline(8, 14, cy - 5, TANK_HI)
        c.hline(8, 14, cy - 3, TANK_LO)
        c.rect(6, cy - 5, 2, 2, VALVE)
        # pelo largo que flota hacia atrás
        if long_hair:
            w = [0, 1, 0, -1][frame]
            c.hline(7, 11, cy - 6 + (1 if w > 0 else 0), H)
            c.hline(11, 13, cy - 7 + (1 if w < 0 else 0), Hl)
        # brazo: abierto = barrido hacia atrás bajo el cuerpo; deslizando = estirado al frente
        if open_arms:
            c.line(8, cy + 2, 12, cy + 4, q["suit_lo"])
            c.set(13, cy + 4, S)
        else:
            c.hline(0, 6, cy + 2, q["suit"])
            c.set(0, cy + 2, S)
            c.set(1, cy + 2, S)
        # cabeza: pelo arriba y atrás, máscara al frente con el ojo visible
        c.ellipse(4.5, cy - 1.0, 3.8, 3.6, H)
        c.hline(3, 6, cy - 4, Hh)
        c.rect(1, cy - 1, 5, 3, S)
        c.hline(1, 5, cy + 2, Sl)
        c.rect(0, cy - 2, 4, 3, GLASS)
        c.set(0, cy - 2, WHITE)
        c.set(2, cy - 1, EYE)
        c.hline(0, 3, cy, GLASS_LO)
        c.vline(5, cy - 3, cy, STRAP)
        c.set(1, cy + 2, VALVE)          # regulador
        c.set(2, cy + 3, VALVE)
        if st == "bun":
            c.ellipse(7, cy - 4, 1.5, 1.3, H)
    elif direction == "down":
        # hacia la cámara: aletas arriba, cabeza abajo y por delante del cuerpo
        _fin_v(c, 9, 6, 6 + kick, True, -1)
        _fin_v(c, 14, 6, 6 - kick, True, 1)
        c.rect(8, 6, 3, 2, q["legs"])
        c.rect(13, 6, 3, 2, q["legs_lo"])
        c.rect(6, 8, 12, 6, q["suit"])
        c.vline(6, 8, 13, q["suit_lo"])
        c.vline(17, 8, 13, q["suit_lo"])
        c.rect(9, 7, 6, 6, TANK)
        c.vline(9, 7, 12, TANK_LO)
        c.hline(9, 14, 7, TANK_HI)
        if long_hair:
            w = [0, 1, 0, 1][frame]
            c.rect(10, 10 - w, 4, 3, H)
            c.hline(10, 13, 10 - w, Hh)
        if open_arms:
            # brazada: brazos abiertos a los lados, manos atrás
            c.line(6, 13, 2, 11, q["suit"])
            c.line(17, 13, 21, 11, q["suit"])
            c.set(1, 10, S)
            c.set(22, 10, S)
        else:
            # deslizamiento: brazos estirados hacia adelante junto a la cabeza
            c.rect(5, 13, 2, 8, q["suit"])
            c.rect(17, 13, 2, 8, q["suit"])
            c.hline(5, 6, 21, S)
            c.hline(17, 18, 21, S)
        # cabeza
        c.ellipse(11.5, 17.0, 5.0, 4.6, H)
        c.hline(8, 15, 13, Hh)
        c.rect(8, 17, 8, 4, S)
        c.hline(7, 16, 16, STRAP)
        c.rect(8, 17, 8, 3, GLASS)
        c.hline(8, 9, 17, WHITE)
        c.set(10, 18, EYE)
        c.set(13, 18, EYE)
        c.hline(8, 15, 19, GLASS_LO)
        c.hline(9, 14, 21, Sl)
        c.rect(11, 21, 2, 1, VALVE)      # regulador
        if st == "bun":
            c.ellipse(11.5, 12.5, 1.6, 1.3, H)
    else:  # up: de espaldas, cabeza arriba, aletas abajo
        if open_arms:
            c.line(6, 10, 2, 12, q["suit"])
            c.line(17, 10, 21, 12, q["suit"])
            c.set(1, 13, S)
            c.set(22, 13, S)
        else:
            c.rect(5, 1, 2, 9, q["suit"])
            c.rect(17, 1, 2, 9, q["suit"])
            c.hline(5, 6, 0, S)
            c.hline(17, 18, 0, S)
        c.rect(6, 9, 12, 7, q["suit"])
        c.vline(6, 9, 15, q["suit_lo"])
        c.vline(17, 9, 15, q["suit_lo"])
        c.ellipse(11.5, 5.5, 5.0, 4.6, H)
        c.hline(8, 15, 1, Hh)
        c.hline(7, 16, 6, STRAP)
        c.rect(9, 9, 6, 7, TANK)
        c.vline(9, 9, 15, TANK_LO)
        c.hline(9, 14, 9, TANK_HI)
        c.rect(11, 8, 2, 1, VALVE)
        if long_hair:
            w = [0, 1, 0, 1][frame]
            c.rect(10, 10, 4, 2 + w, H)
            c.hline(10, 13, 11 + w, Hl)
        if st == "bun":
            c.ellipse(11.5, 2.0, 1.6, 1.3, H)
        c.rect(8, 16, 3, 2, q["legs"])
        c.rect(13, 16, 3, 2, q["legs_lo"])
        _fin_v(c, 9, 18, 6 + kick, False, -1)
        _fin_v(c, 14, 18, 6 - kick, False, 1)


def make_swim_sheet(key, d):
    p = pal(d)
    s = Canvas(SWIM_W * SWIM_FRAMES, 72)
    for row, direction in enumerate(("down", "up", "left")):
        for f in range(SWIM_FRAMES):
            c = Canvas(SWIM_W, 24)
            draw_swim(c, p, d, direction, f)
            if direction == "left":
                # un píxel de margen a la izquierda para que la máscara conserve el contorno
                m = Canvas(SWIM_W, 24)
                m.blit(c, 1, 0)
                c = m
            s.blit(finish(c), f * SWIM_W, row * 24)
    s.save(f"assets/sprites/chars/{key}_swim.png")
    return s


def finish(c):
    # pasada gráfica 2: luz suave desde arriba en cada pieza y contorno selectivo
    volume(c, hi=1.12, lo=0.8, skip=[OUT, EYE, WHITE], dither=False)
    c.outline(OUT)
    selout(c, OUT, t=0.42, side_t=0.2)
    return c


def make_sheet(key, d, swim=False):
    p = pal(d)
    frames = []
    for direction in ("down", "up", "left"):
        for frame in range(3):
            c = Canvas(16, 24)
            oy = 0 if frame == 0 else 0
            bob = 1 if frame != 0 else 0
            if d.get("child"):
                bob += 2
            if direction == "down":
                draw_body_down(c, p, d, frame, bob, swim)
                draw_hair_down(c, p, d["hair_style"], bob)
                draw_face_down(c, p, d, bob)
                if swim:
                    m = hexc("#9ce0f8")
                    c.rect(5, 8 + bob, 6, 2, m)
                    c.set(5, 8 + bob, WHITE)
                    c.set(6, 9 + bob, EYE)
                    c.set(9, 9 + bob, EYE)
                    c.hline(4, 11, 7 + bob, hexc("#203040"))
                    c.set(4, 8 + bob, hexc("#203040"))
                    c.set(11, 8 + bob, hexc("#203040"))
                    c.set(12, 10 + bob, hexc("#808890"))  # regulador
            elif direction == "up":
                draw_body_up(c, p, d, frame, bob, swim)
                draw_hair_up(c, p, d["hair_style"], bob)
                if swim:
                    c.hline(3, 12, 8 + bob, hexc("#203040"))
                if d.get("accessory") == "headphones":
                    c.hline(4, 11, 1 + bob, hexc("#3a3a40"))
                    c.rect(2, 7 + bob, 2, 3, hexc("#3a3a40"))
                    c.rect(12, 7 + bob, 2, 3, hexc("#3a3a40"))
                if d.get("accessory") == "hat":
                    hc = hexc("#c8a858")
                    c.hline(2, 13, 4 + bob, hc)
                    c.rect(4, 1 + bob, 8, 3, hc)
            else:
                draw_side(c, p, d, frame, bob, swim)
            frames.append(finish(c))
    s = Canvas(48, 72)
    for i, f in enumerate(frames):
        s.blit(f, (i % 3) * 16, (i // 3) * 24)
    name = f"assets/sprites/chars/{key}{'_swim' if swim else ''}.png"
    s.save(name)
    return s


# ----------------------------------------------------------------- retratos 40x40
def portrait(key, d, expr, mode):
    """mode: 0 base, 1 hablando, 2 parpadeo."""
    p = pal(d)
    c = Canvas(40, 40)
    S, Sl, Sh = p["skin"], p["skin_lo"], p["skin_hi"]
    H, Hl, Hh = p["hair"], p["hair_lo"], p["hair_hi"]
    T, Tl, T2 = p["top"], p["top_lo"], p["top2"]
    st = d["hair_style"]
    child = d.get("child")
    oy = 3 if child else 0
    # pelo de atrás
    if st in ("long_wavy",):
        c.ellipse(20, 22 + oy, 15, 16, H)
        c.rect(6, 20 + oy, 28, 18, H)
        for k in range(6):
            c.set(6 + k * 5, 37, Hl)
    if st == "braid":
        c.ellipse(20, 17 + oy, 13, 12, H)
        c.rect(29, 18 + oy, 5, 20, H)
        for k in range(5):
            c.hline(29, 33, 20 + k * 4 + oy, Hl)
    if st == "bob":
        c.ellipse(20, 18 + oy, 14, 14, H)
        c.rect(6, 18 + oy, 28, 11, H)
    if st == "pigtails":
        c.ellipse(5, 22 + oy, 4, 7, H)
        c.ellipse(35, 22 + oy, 4, 7, H)
    if st == "bun":
        c.ellipse(20, 4 + oy, 6, 4.5, H)
        c.ellipse(19, 3 + oy, 3, 1.5, Hh)
    # hombros / ropa
    c.ellipse(20, 41, 17, 9, T)
    c.rect(3, 36, 34, 4, T)
    outfit = d["outfit"]
    if outfit == "jacket":
        c.poly([(16, 31), (24, 31), (20, 40)], T2)
        c.line(16, 32, 19, 40, Tl)
        c.line(24, 32, 21, 40, Tl)
        c.hline(4, 12, 36, Tl)
    elif outfit == "coat":
        c.poly([(14, 31), (26, 31), (22, 40), (18, 40)], hexc("#a8c8d0"))
        c.line(14, 31, 18, 40, hue_shift_dark(T, 0.75))
        c.line(26, 31, 22, 40, hue_shift_dark(T, 0.75))
    elif outfit == "jumpsuit":
        c.rect(15, 31, 10, 3, T2)
        c.rect(8, 35, 4, 3, T2)
        c.rect(28, 35, 4, 3, T2)
    elif outfit == "uniform":
        c.poly([(15, 31), (25, 31), (20, 37)], T2)
        c.rect(26, 34, 4, 3, hexc("#c8b048"))
        c.set(27, 35, hexc("#f8e898"))
    elif outfit == "scarf":
        c.ellipse(20, 33, 11, 4, T2)
        c.rect(23, 33, 4, 7, T2)
        c.hline(23, 26, 36, hue_shift_dark(T2, 0.7))
    elif outfit == "mantle":
        c.ellipse(20, 35, 16, 5, T2)
        c.ellipse(20, 35, 14, 3.4, T)
        for k in range(5):
            c.set(9 + k * 5, 36, hexc("#f8e0a0"))
    # sombra de ropa
    for x in range(3, 37):
        if c.get(x, 39)[3]:
            c.set(x, 39, Tl)
    # cuello
    c.rect(16, 27 + oy, 8, 6, S)
    c.hline(16, 23, 28 + oy, Sl)
    # cabeza
    hx, hy = 20, 17 + oy
    c.ellipse(hx, hy, 11, 12, S)
    # orejas
    c.ellipse(9, hy + 1, 2, 3, S)
    c.ellipse(31, hy + 1, 2, 3, S)
    c.set(9, hy + 1, Sl)
    c.set(31, hy + 1, Sl)
    # sombra lateral de mejilla
    for y in range(hy - 4, hy + 11):
        for x in range(hx + 6, hx + 12):
            if c.get(x, y)[:3] == S[:3] and not c.opaque(x + 1, y):
                c.set(x, y, Sl)
    # pelo de adelante
    draw_portrait_hair(c, st, H, Hl, Hh, hx, hy)
    # rasgos
    draw_face(c, p, d, expr, mode, hx, hy)
    # accesorios
    acc = d.get("accessory")
    if acc == "glasses":
        gc = hexc("#3a3040")
        for ex in (hx - 5, hx + 5):
            c.rect(ex - 4, hy + 1, 9, 7, gc)
            c.rect(ex - 3, hy + 2, 7, 5, (200, 230, 245, 255))
        c.hline(hx - 1, hx + 1, hy + 3, gc)
        # redibujar ojos sobre el vidrio
        draw_eyes(c, p, expr, mode, hx, hy, on_glass=True)
    if acc == "beard":
        bc = mix(H, Sl, 0.3)
        for y in range(hy + 7, hy + 13):
            for x in range(hx - 9, hx + 10):
                if c.get(x, y)[:3] in (S[:3], Sl[:3]) and (y > hy + 9 or abs(x - hx) > 5):
                    c.set(x, y, bc if (x + y) % 3 else shade(bc, 0.85))
        draw_mouth(c, expr, mode, hx, hy, beard=True)
    if acc == "headphones":
        hp = hexc("#34343c")
        hp2 = hexc("#5a5a68")
        c.ellipse(20, hy - 2, 13.5, 13, hp, fill=False)
        for y in range(hy - 2, hy + 20):
            for x in range(0, 40):
                if c.get(x, y) == hp:
                    c.px[x, y] = (0, 0, 0, 0) if y > hy - 3 else hp
        c.ellipse(8, hy + 2, 3.5, 5, hp)
        c.ellipse(32, hy + 2, 3.5, 5, hp)
        c.ellipse(8, hy + 1, 2, 3, hp2)
        c.ellipse(32, hy + 1, 2, 3, hp2)
        c.ellipse(20, hy - 9, 12, 4, hp, fill=False)
    if acc == "hat":
        hc = hexc("#c8a858")
        c.ellipse(20, hy - 7, 15, 3.5, hc)
        c.ellipse(20, hy - 10, 9, 5, hc)
        c.hline(12, 28, hy - 8, hexc("#8a6a30"))
    if acc == "circlet":
        c.hline(hx - 9, hx + 9, hy - 6, hexc("#e8c048"))
        c.ellipse(hx, hy - 6, 1.5, 1.5, hexc("#58d8e8"))
    if acc == "tablet":
        c.rect(27, 30, 11, 9, hexc("#2a3040"))
        c.rect(28, 31, 9, 6, hexc("#58c8e8"))
        c.hline(29, 33, 32, hexc("#c8f8ff"))
    c.outline(OUT)
    return c


def draw_portrait_hair(c, st, H, Hl, Hh, hx, hy):
    # casquete
    for y in range(hy - 13, hy - 1):
        for x in range(hx - 12, hx + 13):
            dx = (x + 0.5 - hx) / 12.2
            dy = (y + 0.5 - (hy - 1)) / 12.5
            if dx * dx + dy * dy <= 1:
                c.set(x, y, H)
    if st in ("short_messy", "messy"):
        spikes = [(-10, 2), (-7, 4), (-3, 3), (1, 5), (5, 3), (8, 4), (11, 2)]
        for sx, ln in spikes:
            c.line(hx + sx, hy - 3, hx + sx - 1, hy - 3 + ln, H)
            c.line(hx + sx + 1, hy - 3, hx + sx, hy - 3 + ln - 1, H)
        c.rect(hx - 12, hy - 4, 3, 8, H)
        c.rect(hx + 10, hy - 4, 3, 8, H)
        if st == "messy":
            for sx in (-9, -2, 6):
                c.line(hx + sx, hy - 13, hx + sx - 2, hy - 15, H)
    elif st == "bob":
        c.rect(hx - 12, hy - 4, 5, 13, H)
        c.rect(hx + 8, hy - 4, 5, 13, H)
        c.poly([(hx - 10, hy - 4), (hx + 4, hy - 4), (hx - 3, hy + 1)], H)
    elif st == "bun":
        c.poly([(hx - 12, hy - 3), (hx - 2, hy - 7), (hx - 11, hy + 4)], H)
        c.poly([(hx + 12, hy - 3), (hx + 2, hy - 7), (hx + 11, hy + 4)], H)
        c.line(hx - 9, hy + 2, hx - 10, hy + 7, H)
    elif st in ("short_neat", "short_grey"):
        c.rect(hx - 12, hy - 4, 3, 6, H)
        c.rect(hx + 10, hy - 4, 3, 6, H)
        c.poly([(hx - 11, hy - 4), (hx + 11, hy - 4), (hx + 8, hy - 2), (hx - 6, hy - 1)], H)
    elif st == "long_wavy":
        c.rect(hx - 13, hy - 4, 4, 18, H)
        c.rect(hx + 10, hy - 4, 4, 18, H)
        c.poly([(hx - 11, hy - 4), (hx + 6, hy - 4), (hx - 6, hy + 1)], H)
        c.poly([(hx + 1, hy - 4), (hx + 11, hy - 4), (hx + 9, hy)], H)
    elif st == "braid":
        c.poly([(hx - 12, hy - 4), (hx + 12, hy - 4), (hx + 4, hy - 2), (hx - 8, hy)], H)
        c.rect(hx - 12, hy - 4, 3, 7, H)
    elif st == "pigtails":
        c.poly([(hx - 11, hy - 4), (hx + 11, hy - 4), (hx + 6, hy - 1), (hx, hy - 3), (hx - 6, hy - 1)], H)
        c.rect(hx - 12, hy - 4, 3, 7, H)
        c.rect(hx + 10, hy - 4, 3, 7, H)
    # mechones y brillos
    for y in range(hy - 13, hy + 18):
        for x in range(40):
            if c.get(x, y)[:3] == H[:3]:
                above = c.get(x, y - 1)
                if above[3] == 0:
                    pass
    c.line(hx - 6, hy - 10, hx - 1, hy - 11, Hh)
    c.line(hx - 8, hy - 8, hx - 6, hy - 9, Hh)
    c.line(hx + 3, hy - 11, hx + 6, hy - 10, Hh)
    # sombra inferior del flequillo
    for x in range(hx - 9, hx + 10):
        for y in range(hy - 6, hy + 4):
            if c.get(x, y)[:3] == H[:3] and c.get(x, y + 1)[:3] not in (H[:3], Hl[:3], Hh[:3]) and c.get(x, y + 1)[3]:
                c.set(x, y, Hl)


def draw_eyes(c, p, expr, mode, hx, hy, on_glass=False):
    iris = p["iris"]
    iris_hi = shade(iris, 1.4)
    blink = mode == 2
    for side in (-1, 1):
        ex = hx + side * 5
        ey = hy + 2
        if blink or expr in ("feliz",) or (expr == "bromeando" and side == 1):
            # arco cerrado ^
            c.hline(ex - 2, ex + 2, ey + 2, EYE)
            if expr in ("feliz", "bromeando"):
                c.set(ex - 2, ey + 3, EYE)
                c.set(ex + 2, ey + 3, EYE)
                c.hline(ex - 1, ex + 1, ey + 1, EYE)
                c.set(ex - 2, ey + 2, None)
            continue
        if expr in ("sorprendido", "asustado"):
            c.rect(ex - 2, ey, 4, 5, WHITE)
            c.rect(ex - 1, ey + 1, 2, 3, EYE if expr == "asustado" else iris)
            c.set(ex - 1, ey + 1, WHITE)
            c.hline(ex - 2, ex + 1, ey - 1, EYE)
            continue
        top = ey
        h = 4
        if expr in ("serio", "triste", "pensativo", "enojado"):
            top = ey + 1
            h = 3
        c.rect(ex - 2, top, 4, h, WHITE)
        c.rect(ex - 1, top, 3 if side < 0 else 3, h, iris)
        c.rect(ex - 1 + (0 if side < 0 else 0), top + h - 2, 2, 2, EYE)
        c.set(ex, top, iris_hi)
        c.hline(ex - 2, ex + 1, top - 1, EYE)
        if expr == "pensativo":
            # mirada hacia un lado
            c.rect(ex - 2, top, 2, h, iris)
            c.rect(ex, top, 2, h, WHITE)


def draw_brows(c, p, expr, hx, hy):
    bc = hue_shift_dark(p["hair"], 0.55)
    for side in (-1, 1):
        ex = hx + side * 5
        by = hy - 2
        if expr in ("sorprendido", "asustado"):
            c.hline(ex - 2, ex + 1, by - 2, bc)
        elif expr == "enojado":
            c.line(ex - 2 * side, by - 1, ex + 2 * side, by + 1, bc) if side > 0 else c.line(ex - 2, by + 1, ex + 1, by - 1, bc)
            if side < 0:
                c.line(ex - 2, by - 1, ex + 1, by + 1, bc)
                c.line(ex - 2, by - 2, ex - 2, by - 2, None)
        elif expr in ("preocupado", "triste", "asustado"):
            if side < 0:
                c.line(ex - 2, by, ex + 1, by - 2, bc)
            else:
                c.line(ex - 1, by - 2, ex + 2, by, bc)
        elif expr == "serio":
            c.hline(ex - 2, ex + 2, by, bc)
        elif expr == "bromeando" and side == 1:
            c.line(ex - 2, by - 2, ex + 2, by - 1, bc)
        else:
            c.hline(ex - 2, ex + 1, by - 1, bc)
            c.set(ex + (2 if side > 0 else -3), by, bc)


def fix_angry_brows(c, p, hx, hy):
    bc = hue_shift_dark(p["hair"], 0.55)
    by = hy - 2
    # izquierda: baja hacia el centro
    c.line(hx - 8, by - 1, hx - 4, by + 1, bc)
    c.line(hx + 4, by + 1, hx + 8, by - 1, bc)


def draw_mouth(c, expr, mode, hx, hy, beard=False):
    mx, my = hx, hy + 9
    dark = hexc("#7a3038")
    lip = hexc("#c86060")
    talking = mode == 1
    if expr in ("sorprendido", "asustado"):
        c.rect(mx - 1, my - 1, 3, 3 + (1 if talking else 0), dark)
        if expr == "asustado":
            c.hline(mx - 2, mx + 2, my - 1, dark)
        return
    if talking:
        if expr in ("feliz", "bromeando"):
            c.rect(mx - 2, my, 5, 3, dark)
            c.hline(mx - 1, mx + 1, my + 2, lip)
            c.hline(mx - 2, mx + 2, my, WHITE)
        else:
            c.rect(mx - 1, my, 3, 2, dark)
            c.set(mx, my + 1, lip)
        return
    if expr in ("feliz",):
        c.hline(mx - 2, mx + 2, my + 1, dark)
        c.set(mx - 3, my, dark)
        c.set(mx + 3, my, dark)
    elif expr == "bromeando":
        c.hline(mx - 1, mx + 2, my + 1, dark)
        c.set(mx + 3, my, dark)
    elif expr in ("preocupado", "triste"):
        c.hline(mx - 1, mx + 1, my, dark)
        c.set(mx - 2, my + 1, dark)
        c.set(mx + 2, my + 1, dark)
    elif expr == "enojado":
        c.hline(mx - 2, mx + 2, my + 1, dark)
        c.set(mx - 2, my + 1, dark)
    elif expr == "pensativo":
        c.hline(mx, mx + 2, my + 1, dark)
    else:
        c.hline(mx - 1, mx + 1, my + 1, dark)


def draw_face(c, p, d, expr, mode, hx, hy):
    draw_eyes(c, p, expr, mode, hx, hy)
    if expr == "enojado":
        fix_angry_brows(c, p, hx, hy)
    else:
        draw_brows(c, p, expr, hx, hy)
    # nariz
    c.set(hx, hy + 6, p["skin_lo"])
    c.set(hx + 1, hy + 6, p["skin_lo"])
    if d.get("accessory") != "beard":
        draw_mouth(c, expr, mode, hx, hy)
    # extras
    if expr in ("feliz", "bromeando"):
        blush = hexc("#f09090")
        c.hline(hx - 8, hx - 6, hy + 7, blush)
        c.hline(hx + 6, hx + 8, hy + 7, blush)
    if expr in ("preocupado", "asustado"):
        sw = hexc("#a8e0f8")
        c.set(hx + 10, hy - 3, sw)
        c.vline(hx + 10, hy - 2, hy - 1, sw)
        c.set(hx + 9, hy - 1, sw)
    if expr == "enojado":
        am = hexc("#e03040")
        for (x, y) in [(hx + 8, hy - 9), (hx + 10, hy - 9), (hx + 8, hy - 7), (hx + 10, hy - 7), (hx + 9, hy - 10), (hx + 9, hy - 6)]:
            c.set(x, y, am)
    if expr == "triste":
        c.set(hx - 5, hy + 6, hexc("#a8e0f8"))


# ----------------------------------------------------------------- ECO
def eco_portrait(expr, mode, t=0):
    c = Canvas(40, 40)
    glow = {"neutro": hexc("#58e8d8"), "alerta": hexc("#f8b848"), "interferencia": hexc("#e858c8"), "calido": hexc("#88f088")}.get(expr, hexc("#58e8d8"))
    core = shade(glow, 1.35)
    dark = hue_shift_dark(glow, 0.35)
    # halo
    for r, col in [(17, (glow[0], glow[1], glow[2], 60)), (15, (glow[0], glow[1], glow[2], 110))]:
        c.ellipse(20, 20, r, r, col)
    c.ellipse(20, 20, 13, 13, dark)
    c.ellipse(20, 20, 12, 12, glow)
    c.ellipse(18, 17, 8, 8, core)
    c.ellipse(16, 14, 3, 2.5, WHITE)
    # anillo orbital
    for k in range(40):
        import math
        a = k / 40 * math.tau + t
        x = 20 + math.cos(a) * 16
        y = 20 + math.sin(a) * 5
        if math.sin(a) > -0.2:
            c.set(int(x), int(y), core)
    # ojos geométricos
    ec = hexc("#0c1a2a")
    if mode == 2:
        c.hline(13, 17, 20, ec)
        c.hline(23, 27, 20, ec)
    elif expr == "alerta":
        c.poly([(12, 22), (18, 22), (15, 16)], ec)
        c.poly([(22, 22), (28, 22), (25, 16)], ec)
    elif expr == "calido":
        c.hline(13, 17, 19, ec)
        c.set(12, 20, ec)
        c.set(18, 20, ec)
        c.hline(23, 27, 19, ec)
        c.set(22, 20, ec)
        c.set(28, 20, ec)
    else:
        c.rect(13, 17, 5, 5, ec)
        c.rect(23, 17, 5, 5, ec)
        c.rect(14, 18, 1, 1, core)
        c.rect(24, 18, 1, 1, core)
    if mode == 1:
        # "boca": barra de señal
        for k, hgt in enumerate([1, 3, 2, 4, 2]):
            c.vline(16 + k * 2, 28 - hgt, 28, ec)
    else:
        c.hline(17, 23, 27, ec)
    if expr == "interferencia":
        import random
        r = random.Random(mode * 7 + 3)
        for _ in range(5):
            y = r.randint(6, 34)
            off = r.choice([-2, -1, 1, 2])
            row = [c.get(x, y) for x in range(40)]
            for x in range(40):
                c.px[x, y] = row[(x - off) % 40]
        for _ in range(12):
            c.set(r.randint(4, 36), r.randint(4, 36), WHITE)
    return c


def main():
    portraits_meta = {}
    for key, d in CHARS.items():
        make_sheet(key, d)
        if key == "player":
            make_swim_sheet(key, d)
        if key in ("tomi", "mara", "sena", "elias", "iris", "nara", "orin"):
            # compañeros que también bucean en escenas
            make_swim_sheet(key, d)
        frames = []
        for e in EXPRESSIONS:
            for m in range(3):
                frames.append(portrait(key, d, e, m))
        s = Canvas(40 * 3, 40 * len(EXPRESSIONS))
        for i, f in enumerate(frames):
            s.blit(f, (i % 3) * 40, (i // 3) * 40)
        s.save(f"assets/portraits/{key}.png")
        portraits_meta[key] = EXPRESSIONS
    # retrato alternativo de Elías (recompensa de "La caja de Elías"): chaqueta nueva de Pelagia
    alt = dict(CHARS["elias"], outfit="jacket", top="#2e6a7a", top2="#d8e0e0")
    frames = [portrait("elias", alt, e, m) for e in EXPRESSIONS for m in range(3)]
    s = Canvas(120, 40 * len(EXPRESSIONS))
    for i, f in enumerate(frames):
        s.blit(f, (i % 3) * 40, (i // 3) * 40)
    s.save("assets/portraits/elias_alt.png")
    portraits_meta["elias_alt"] = EXPRESSIONS
    eco_expr = ["neutro", "alerta", "interferencia", "calido"]
    s = Canvas(120, 40 * len(eco_expr))
    for i, e in enumerate(eco_expr):
        for m in range(3):
            s.blit(eco_portrait(e, m, t=m * 0.6), m * 40, i * 40)
    s.save("assets/portraits/eco.png")
    portraits_meta["eco"] = eco_expr
    with open(os.path.join(ROOT, "data/portrait_layout.json"), "w") as f:
        json.dump(portraits_meta, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
