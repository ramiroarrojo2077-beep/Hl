"""Sprites animados (4 cuadros) de las 40 criaturas, generados desde data/creatures.json.

Todas miran a la izquierda; el motor las espeja al nadar a la derecha.
Salida: assets/sprites/creatures.png y el campo "sheet" de cada especie en creatures.json.
"""
import json
import math
import os

from px import Canvas, hexc, shade, hue_shift_dark, mix, ROOT, volume, selout

EYE = hexc("#101018")
WHITE = hexc("#ffffff")


def outline_col(c):
    return (int(c[0] * 0.22), int(c[1] * 0.2), int(c[2] * 0.28 + 12), 255)


def body_shade(cv, base, light):
    """Brillo arriba y sombra abajo sobre los píxeles del color base.

    Desde la pasada gráfica 2 el volumen lo da `volume()` en draw() para todos los colores
    (con los mismos tonos para el color base); esto queda sin efecto para no sombrear dos veces.
    """
    return
    hi = shade(base, 1.22)
    lo = hue_shift_dark(base, 0.7)
    pts = [(x, y) for y in range(cv.h) for x in range(cv.w) if cv.px[x, y][3] and cv.px[x, y][:3] == base[:3]]
    for x, y in pts:
        up = cv.get(x, y - 1)
        dn = cv.get(x, y + 1)
        if up[3] == 0:
            cv.set(x, y, hi)
        elif dn[3] == 0:
            cv.set(x, y, lo)


# ------------------------------------------------------------------ arquetipos
def fish(cv, f, c, ex):
    w, h = cv.w, cv.h
    body, belly, dark = c
    L = ex.get("len", 10)
    H = ex.get("hgt", 7)
    cx = w / 2 - 1
    cy = h / 2 + 0.5
    bob = [0, 0, 1, 0][f] * 0
    # cola: ángulo según cuadro
    sw = [0, 1, 0, -1][f]
    tx = cx + L / 2
    tail = ex.get("tail", "fork")
    tlen = 3 if not ex.get("big") else 5
    th = H / 2 + 1
    if tail == "fork":
        pts = [(tx - 1, cy), (tx + tlen, cy - th + sw), (tx + tlen - 1, cy + sw * 0.5), (tx + tlen, cy + th + sw)]
    elif tail == "round":
        pts = [(tx - 1, cy), (tx + tlen, cy - th + 1 + sw), (tx + tlen + 1, cy + sw), (tx + tlen, cy + th - 1 + sw)]
    elif tail == "fan":
        pts = [(tx - 1, cy), (tx + tlen + 1, cy - th - 1 + sw), (tx + tlen + 1, cy + th + 1 + sw)]
    else:
        pts = [(tx - 1, cy - 1), (tx + tlen, cy - th + sw), (tx + tlen, cy + th + sw), (tx - 1, cy + 1)]
    cv.poly(pts, dark if tail != "fan" else body)
    # cuerpo
    if ex.get("hatchet"):
        cv.poly([(cx - L / 2, cy - 1), (cx, cy - H / 2), (cx + L / 2, cy - 1), (cx + L / 2, cy + 1), (cx, cy + H / 2 + 1), (cx - L / 2, cy + 1)], body)
    else:
        cv.ellipse(cx, cy, L / 2, H / 2, body)
    # aleta dorsal
    if ex.get("sail"):
        cv.poly([(cx - 3, cy - H / 2 + 1), (cx + 1, cy - H / 2 - 4 - sw), (cx + 6, cy - H / 2 + 1)], dark)
    else:
        cv.poly([(cx - 1, cy - H / 2 + 1), (cx + 2, cy - H / 2 - 1), (cx + 4, cy - H / 2 + 1)], dark)
    # patrón
    pat = ex.get("pattern", "plain")
    if pat == "belly":
        for x in range(int(cx - L / 2) + 1, int(cx + L / 2)):
            for y in range(int(cy) + 1, int(cy + H / 2) + 1):
                if cv.get(x, y)[:3] == body[:3]:
                    cv.set(x, y, belly)
    elif pat == "stripes":
        for k in range(3):
            x = int(cx - L / 2 + 3 + k * 3)
            for y in range(int(cy - H / 2), int(cy + H / 2) + 1):
                if cv.get(x, y)[:3] == body[:3]:
                    cv.set(x, y, dark)
    elif pat == "bands":
        for x0 in (int(cx - 1), int(cx + 3)):
            for x in (x0, x0 + 1):
                for y in range(int(cy - H / 2), int(cy + H / 2) + 1):
                    if cv.get(x, y)[:3] == body[:3]:
                        cv.set(x, y, belly)
    elif pat == "spots":
        for (dx, dy) in [(-2, -1), (1, 1), (3, -1), (-1, 2), (5, 0)]:
            x, y = int(cx + dx), int(cy + dy)
            if cv.get(x, y)[:3] == body[:3]:
                cv.set(x, y, dark if ex.get("big") is None else belly)
    elif pat == "embers":
        for (dx, dy) in [(-1, 0), (2, 1), (4, -1)]:
            cv.set(int(cx + dx), int(cy + dy), belly)
    body_shade(cv, body, True)
    # aleta pectoral que rema
    px_ = int(cx - 1)
    py_ = int(cy + 1)
    if f % 2 == 0:
        cv.set(px_, py_, dark)
        cv.set(px_ + 1, py_ + 1, dark)
    else:
        cv.set(px_, py_ + 1, dark)
        cv.set(px_ + 1, py_ + 1, dark)
    # ojo
    eye = ex.get("eye", "small")
    ex_ = int(cx - L / 2 + 2)
    ey_ = int(cy - 1)
    if eye == "big":
        cv.rect(ex_, ey_ - 1, 2, 2, WHITE)
        cv.set(ex_, ey_, EYE)
    elif eye == "small":
        cv.set(ex_, ey_, EYE)
    if ex.get("glow"):
        for k in range(3):
            cv.set(int(cx - 2 + k * 3), int(cy + H / 2 - 1), belly if pat != "embers" else hexc("#f8f078"))
    # boca
    cv.set(int(cx - L / 2), int(cy + 1), dark)


def seahorse(cv, f, c, ex, dragon=False):
    body, light, dark = c
    bob = [0, -1, 0, 1][f]
    x0 = 7
    # hocico + cabeza
    cv.ellipse(x0, 4 + bob, 2.5, 2.3, body)
    cv.rect(x0 - 5, 4 + bob, 4, 2, body)
    # cuerpo curvo
    for y in range(6, 12):
        k = (y - 6) / 6
        xx = x0 + 1 + round(math.sin(k * 3.0) * 1.5)
        cv.rect(xx - 2, y + bob, 4 - (1 if y > 9 else 0), 1, body)
    # cola enroscada
    tail = [(9, 12), (10, 13), (10, 14), (9, 15), (8, 15), (7, 14)]
    for (x, y) in tail:
        cv.set(x, min(15, y + bob), dark)
    # aleta dorsal que vibra
    cv.set(x0 + 3, 7 + bob + (f % 2), light)
    cv.set(x0 + 3, 8 + bob, light)
    # corona
    cv.set(x0, 1 + bob, dark)
    cv.set(x0 + 1, 2 + bob, dark)
    # anillos
    for y in range(7, 12, 2):
        for x in range(cv.w):
            if cv.get(x, y + bob)[:3] == body[:3]:
                cv.set(x, y + bob, light)
                break
    if dragon:
        leaf = dark
        for (x, y) in [(x0 + 4, 3), (x0 + 5, 6), (x0 - 2, 8), (x0 + 4, 10), (x0 - 1, 12)]:
            wob = (f + x) % 2
            cv.set(x, y + bob - wob, leaf)
            cv.set(x + 1, y + bob - wob, light)
            cv.set(x, y + bob - wob - 1, leaf)
    body_shade(cv, body, True)
    cv.set(x0 - 1, 3 + bob, EYE)


def crab(cv, f, c, ex):
    body, light, dark = c
    walk = f % 2
    y0 = 8
    # patas
    for k, x in enumerate([3, 5, 10, 12]):
        lift = 1 if (k + walk) % 2 else 0
        cv.line(x, y0 + 2, x + (-1 if x < 8 else 1), y0 + 5 - lift, dark)
    # cuerpo
    cv.ellipse(8, y0 + 1, 5.5, 3.5, body)
    if ex.get("crystal"):
        for (x, y) in [(6, y0 - 2), (9, y0 - 3), (11, y0 - 1)]:
            cv.poly([(x - 1, y + 2), (x, y - 1), (x + 1, y + 2)], light)
    if ex.get("hairy"):
        for x in range(4, 13, 2):
            cv.set(x, y0 + 4, light)
    # pinzas
    up = [0, -1, 0, 1][f]
    for side in (-1, 1):
        cx_ = 8 + side * 6
        cv.ellipse(cx_, y0 - 2 + up * (1 if side < 0 else -1), 2, 1.6, body)
        cv.set(cx_ + side, y0 - 3 + up * (1 if side < 0 else -1), dark)
        cv.line(8 + side * 3, y0, cx_, y0 - 1, body)
    body_shade(cv, body, True)
    # ojos en pedúnculos
    for x in (6, 10):
        cv.set(x, y0 - 2, dark)
        cv.set(x, y0 - 3, EYE)


def starfish(cv, f, c, ex):
    body, light, dark = c
    cx, cy = 8, 8.5
    rot = f * 0.05
    for k in range(5):
        a = rot + k * math.tau / 5 - math.pi / 2
        x1 = cx + math.cos(a) * 6.5
        y1 = cy + math.sin(a) * 6.5
        cv.poly([(cx + math.cos(a - 0.6) * 2.2, cy + math.sin(a - 0.6) * 2.2), (x1, y1), (cx + math.cos(a + 0.6) * 2.2, cy + math.sin(a + 0.6) * 2.2)], body)
        cv.line(cx, cy, cx + math.cos(a) * 4, cy + math.sin(a) * 4, light)
    cv.ellipse(cx, cy, 2.5, 2.5, body)
    for k in range(5):
        a = k * math.tau / 5
        cv.set(int(cx + math.cos(a) * 1.5), int(cy + math.sin(a) * 1.5), dark)
    body_shade(cv, body, True)


def jelly(cv, f, c, ex):
    body, light, dark = c
    squash = [0, 1, 2, 1][f]
    cx = 8
    top = 2 + squash
    bw = 5.5 + squash * 0.4
    bh = 4.5 - squash * 0.4
    cv.ellipse(cx, top + bh, bw, bh, body)
    for x in range(16):
        for y in range(int(top + bh) + 1, 16):
            if cv.get(x, y)[:3] == body[:3]:
                cv.set(x, y, (0, 0, 0, 0))
    n = ex.get("tentacles", 4)
    for k in range(n):
        x = int(cx - bw + 1.5 + k * (2 * bw - 3) / max(1, n - 1))
        for y in range(int(top + bh) + 1, 15):
            dx = round(math.sin((y + f * 2 + k) * 0.9) * 0.8)
            cv.set(x + dx, y, light if (y + k) % 3 else dark)
    if ex.get("crown"):
        for x in range(int(cx - bw + 1), int(cx + bw)):
            if x % 2 == 0:
                cv.set(x, int(top + bh), dark)
    cv.ellipse(cx - 1, top + bh - 1, bw - 2.5, bh - 2, light)
    cv.set(int(cx - 2), int(top + 1), WHITE)
    cv.hline(int(cx - bw + 1), int(cx + bw - 1), int(top + bh), dark)


def gardeneel(cv, f, c, ex):
    body, light, dark = c
    sway = [0, 1, 0, -1][f]
    for y in range(4, 15):
        k = (15 - y) / 11
        x = 8 + round(sway * k * 1.5)
        cv.rect(x - 1, y, 2, 1, body)
        if y % 3 == 0:
            cv.set(x, y, dark)
    hx = 8 + sway * 1.5
    cv.ellipse(hx - 0.5, 3.5, 1.8, 1.6, body)
    cv.set(int(hx - 1), 3, EYE)
    cv.ellipse(8, 15, 4, 1.2, hexc("#b8a878"))


def turtle(cv, f, c, ex):
    body, light, dark = c
    stroke = [0, 1, 2, 1][f]
    # aletas
    cv.poly([(9, 6), (5 - stroke, 1 + stroke), (12, 5)], dark)
    cv.poly([(9, 11), (5 - stroke, 15 - stroke), (12, 11)], dark)
    cv.poly([(17, 7), (21, 5 + stroke // 2), (18, 9)], dark)
    # caparazón
    cv.ellipse(12, 8.5, 7, 4.5, body)
    for (x, y) in [(10, 7), (13, 9), (15, 7), (11, 10)]:
        cv.rect(x, y, 2, 1, light)
    cv.hline(6, 18, 12, dark)
    # cabeza
    cv.ellipse(4, 8, 2.6, 2, light)
    cv.set(3, 7, EYE)
    body_shade(cv, body, True)


def octopus(cv, f, c, ex, dumbo=False):
    body, light, dark = c
    bob = [0, -1, 0, 1][f]
    cv.ellipse(8, 5 + bob, 5, 4.5, body)
    if dumbo:
        flap = f % 2
        cv.ellipse(2.5, 3 + bob - flap, 2, 1.5, light)
        cv.ellipse(13.5, 3 + bob - flap, 2, 1.5, light)
    for k in range(5 if not dumbo else 4):
        x0 = 4 + k * 2
        for y in range(9, 15):
            dx = round(math.sin((y + f * 2 + k * 1.7) * 0.8))
            cv.set(x0 + dx, y + bob, body if y < 13 else dark)
    if not dumbo:
        for (x, y) in [(6, 3), (10, 4), (8, 6)]:
            cv.set(x, y + bob, light)
    body_shade(cv, body, True)
    cv.rect(5, 5 + bob, 2, 2, WHITE)
    cv.set(5, 6 + bob, EYE)
    cv.rect(9, 5 + bob, 2, 2, WHITE)
    cv.set(9, 6 + bob, EYE)


def urchin(cv, f, c, ex):
    body, light, dark = c
    cv.ellipse(8, 10, 4.5, 3.5, body)
    for k in range(12):
        a = k * math.tau / 12 + f * 0.06
        ln = 6 + (k + f) % 2
        cv.line(8, 9, 8 + math.cos(a) * ln, 9 + math.sin(a) * ln * 0.8, dark if k % 2 else light)
    cv.ellipse(8, 10, 3.5, 2.5, body)
    cv.set(7, 8, shade(body, 1.4))


def nudibranch(cv, f, c, ex):
    body, light, dark = c
    stretch = [0, 1, 0, 0][f]
    cv.ellipse(8, 11, 6 + stretch * 0.5, 2.5, body)
    for x in range(3, 13, 2):
        cv.set(x, 9, light)
        cv.set(x + (f % 2), 8, light)
    cv.set(3, 8, dark)
    cv.set(4, 7, dark)
    cv.set(13, 8, dark)
    cv.set(12, 7, light)
    cv.hline(3, 13, 12, WHITE)
    body_shade(cv, body, True)


def ray(cv, f, c, ex, manta=False):
    body, light, dark = c
    w, h = cv.w, cv.h
    flap = [0, 1, 2, 1][f]
    cx, cy = w / 2 - 1, h / 2
    span = h / 2 - 1
    cv.poly([(cx - w / 2 + 2, cy), (cx, cy - span + flap), (cx + w / 4, cy), (cx, cy + span - flap)], body)
    cv.line(cx + w / 4, cy, w - 1, cy + (f % 2), dark)
    cv.ellipse(cx - 1, cy, w / 5, 2, light)
    if manta:
        cv.set(int(cx - w / 2 + 2), int(cy - 1), dark)
        cv.set(int(cx - w / 2 + 2), int(cy + 1), dark)
        for k in range(3):
            cv.set(int(cx - 1 + k * 2), int(cy + 2), light)
    body_shade(cv, body, True)
    cv.set(int(cx - w / 4 + 1), int(cy - 1), EYE)
    if ex.get("glow"):
        for k in range(4):
            cv.set(int(cx - 2 + k * 2), int(cy - span / 2 + flap / 2), WHITE)


def eel(cv, f, c, ex):
    body, light, dark = c
    w = cv.w
    for x in range(3, w - 1):
        y = 8 + round(math.sin((x + f * 2) * 0.55) * 2 * (x / w))
        cv.rect(x, y - 1, 1, 3 if x < w - 5 else 2, body)
        if ex.get("spots") and x % 3 == 0:
            cv.set(x, y, light)
    cv.ellipse(3.5, 8, 2.8, 2.2, body)
    cv.set(2, 7, EYE)
    if f % 2:
        cv.set(1, 9, dark)
    body_shade(cv, body, True)


def shrimp(cv, f, c, ex):
    body, light, dark = c
    for k, x in enumerate(range(3, 13)):
        y = 9 - round(math.sin(k / 9 * math.pi) * 3)
        cv.rect(x, y, 1, 3, [body, light, dark][(k // 2) % 3])
    kick = f % 2
    for x in range(5, 12, 2):
        cv.set(x, 12 + ((x // 2 + kick) % 2), dark)
    cv.line(3, 8, 0, 3 + kick, light)
    cv.line(3, 8, 1, 2, light)
    cv.poly([(12, 9), (15, 7 + kick), (15, 12 - kick)], body)
    cv.set(4, 8, EYE)


def hermit(cv, f, c, ex):
    body, light, dark = c
    urn = hexc("#c87848")
    cv.ellipse(10, 9, 5, 5, urn)
    cv.rect(13, 5, 3, 3, urn)
    cv.hline(6, 14, 9, shade(urn, 0.65))
    cv.set(9, 6, shade(urn, 1.3))
    peek = 0 if f < 2 else 1
    cv.ellipse(5, 10, 2.5, 2.2, body)
    cv.set(3 - peek, 8, body)
    cv.set(3 - peek, 7, EYE)
    for x in (4, 6):
        cv.line(x, 12, x - 1 - (f % 2), 14, dark)


def combjelly(cv, f, c, ex):
    body, light, dark = c
    cv.ellipse(8, 8, 4, 6, (body[0], body[1], body[2], 255))
    rainbow = [hexc("#f85858"), hexc("#f8d848"), hexc("#58f878"), hexc("#58a8f8"), hexc("#c878f8")]
    for k, x in enumerate([5, 8, 11]):
        for y in range(3, 14, 2):
            cv.set(x, y, rainbow[(y // 2 + f + k) % 5])
    cv.set(7, 3, WHITE)


def squid(cv, f, c, ex):
    body, light, dark = c
    pump = [0, 1, 0, -1][f]
    # manto alargado hacia la derecha, aletas al final
    cv.ellipse(10, 8, 4.5 - pump * 0.3, 2.6 + pump * 0.2, body)
    cv.poly([(13, 8), (16, 5 + (f % 2)), (16, 11 - (f % 2))], light)
    # cabeza
    cv.ellipse(5, 8, 2, 2, body)
    # brazos que ondulan
    for k in range(3):
        y0 = 7 + k
        for x in range(0, 4):
            cv.set(x, y0 + round(math.sin((x + f * 1.5 + k) * 1.2) * 0.8), light)
    # órganos visibles y ojo grande
    cv.ellipse(10, 8, 1.6, 1, hexc("#f8b848"))
    cv.rect(4, 7, 2, 2, hexc("#1a2a3a"))
    cv.set(4, 7, WHITE)
    body_shade(cv, body, True)


def cucumber(cv, f, c, ex):
    body, light, dark = c
    s = [0, 1, 0, -1][f]
    cv.ellipse(8, 10, 6 + s * 0.5, 3, body)
    for x in range(3, 14, 2):
        cv.set(x, 7 - (x % 4 == 1), light)
    cv.set(2, 9, dark)
    cv.set(1, 8, light)
    cv.set(2, 8, light)
    body_shade(cv, body, True)


def whale(cv, f, c, ex):
    body, light, dark = c
    tail = [0, 1, 2, 1][f]
    cv.ellipse(20, 12, 17, 7.5, body)
    cv.poly([(34, 12), (44, 6 + tail * 2), (46, 9 + tail), (39, 13), (46, 17 - tail), (44, 19 - tail)], body)
    for x in range(6, 30):
        for y in range(14, 20):
            if cv.get(x, y)[:3] == body[:3]:
                cv.set(x, y, light)
    for x in range(8, 28, 2):
        cv.vline(x, 15, 18, shade(light, 0.85))
    cv.poly([(18, 16), (23, 22 - tail), (26, 17)], dark)
    body_shade(cv, body, True)
    cv.set(9, 11, EYE)
    cv.hline(4, 10, 14, dark)


def tubeworm(cv, f, c, ex):
    body, light, dark = c
    for k, x in enumerate([5, 8, 11]):
        h = 9 + (k % 2) * 2
        cv.rect(x - 1, 15 - h, 2, h, light)
        cv.set(x - 1, 15 - h + 3, shade(light, 0.8))
        rr = 1.8 + (0.6 if (f + k) % 2 else 0)
        cv.ellipse(x, 15 - h - 1, rr, rr, body)
        cv.set(x - 1, 15 - h - 2, shade(body, 1.4))


def snail(cv, f, c, ex):
    body, light, dark = c
    slide = f % 2
    cv.ellipse(7, 12, 6, 2, light if not ex.get("iron") else dark)
    cv.ellipse(9, 8, 5, 4.5, body)
    cv.ellipse(9, 8, 3, 2.8, light)
    cv.ellipse(9, 8, 1.4, 1.2, body)
    cv.line(2, 10, 1 - slide, 7, light)
    cv.line(3, 10, 3, 7 - slide, light)
    cv.set(1 - slide, 6, EYE)
    body_shade(cv, body, True)


def angler(cv, f, c, ex):
    body, light, dark = c
    cv.ellipse(9, 9, 6, 5, body)
    cv.poly([(14, 9), (16, 5 + (f % 2)), (16, 13 - (f % 2))], dark)
    # boca con dientes
    cv.hline(3, 8, 11, hexc("#0a0a10"))
    for x in (4, 6, 8):
        cv.set(x, 10, WHITE)
    # señuelo
    glow = [hexc("#f8f8a0"), hexc("#a8fff0"), hexc("#f8f8a0"), hexc("#ffffff")][f]
    cv.line(8, 4, 5, 1, dark)
    cv.line(5, 1, 3, 2, dark)
    cv.ellipse(2.5, 3, 1.5, 1.5, glow)
    body_shade(cv, body, True)
    cv.set(6, 7, hexc("#d8d8f8"))


def dragonfish(cv, f, c, ex):
    body, light, dark = c
    w = cv.w
    for x in range(4, w - 2):
        y = 8 + round(math.sin((x + f * 2) * 0.4) * 1.2)
        cv.rect(x, y - 1, 1, 3, body)
        if x % 3 == 0:
            cv.set(x, y + 1, light)
    cv.ellipse(4, 8, 3, 2.5, body)
    cv.hline(1, 5, 10, dark)
    cv.set(2, 7, light)
    cv.line(3, 10, 1, 14, light)
    cv.set(1, 14, hexc("#f84848"))
    cv.poly([(w - 3, 8), (w - 1, 5), (w - 1, 11)], body)


def isopod(cv, f, c, ex):
    body, light, dark = c
    walk = f % 2
    for x in range(4, 13, 2):
        cv.set(x, 13 + ((x // 2 + walk) % 2), dark)
    cv.ellipse(8, 9, 6, 4, body)
    for x in range(4, 13, 2):
        cv.vline(x, 6, 12, shade(body, 0.8))
    cv.line(2, 7, 0, 4 + walk, light)
    cv.line(3, 7, 2, 3, light)
    cv.set(3, 8, EYE)
    body_shade(cv, body, True)


def leaffish(cv, f, c, ex):
    body, light, dark = c
    sw = [0, 1, 0, -1][f]
    cv.poly([(2, 8), (8, 3 + sw), (14, 8), (8, 13 + sw)], body)
    cv.line(3, 8, 13, 8, dark)
    for x in range(5, 13, 3):
        cv.line(x, 8, x + 2, 5 + sw, light)
        cv.line(x, 8, x + 2, 11 + sw, light)
    cv.poly([(14, 8), (16, 6), (16, 10)], dark)
    cv.set(4, 7, EYE)


ARCH = {
    "fish": fish, "seahorse": seahorse, "seadragon": lambda cv, f, c, e: seahorse(cv, f, c, e, True), "crab": crab,
    "starfish": starfish, "jelly": jelly, "gardeneel": gardeneel, "turtle": turtle, "octopus": octopus,
    "dumbo": lambda cv, f, c, e: octopus(cv, f, c, e, True), "urchin": urchin, "nudibranch": nudibranch,
    "ray": ray, "manta": lambda cv, f, c, e: ray(cv, f, c, e, True), "eel": eel, "shrimp": shrimp, "hermit": hermit,
    "combjelly": combjelly, "squid": squid, "cucumber": cucumber, "whale": whale, "tubeworm": tubeworm,
    "snail": snail, "angler": angler, "dragonfish": dragonfish, "isopod": isopod, "leaffish": leaffish,
}


def scales(cv, body):
    """Escamas sutiles: arcos de un tono más oscuro en el interior del cuerpo (no en el borde)."""
    sc = shade(body, 0.86)
    src = cv.copy()
    for y in range(cv.h):
        for x in range(cv.w):
            if src.px[x, y][3] == 0 or src.px[x, y][:3] != body[:3]:
                continue
            if any(src.get(x + dx, y + dy)[:3] != body[:3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (0, -2))):
                continue
            # baldosa de 4x3 con un arco en U, desplazada 2 px cada banda (escamas imbricadas)
            u = (x + 2 * ((y // 3) % 2)) % 4
            v = y % 3
            if (v == 1 and u in (0, 3)) or (v == 2 and u in (1, 2)):
                cv.set(x, y, sc)


def translucent(cv):
    """Campana de medusa translúcida: el interior deja ver el fondo; el borde queda opaco."""
    src = cv.copy()
    for y in range(cv.h):
        for x in range(cv.w):
            c = src.px[x, y]
            if c[3] == 0:
                continue
            if all(src.get(x + dx, y + dy)[3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                lu = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
                if 60 < lu < 245:
                    cv.set(x, y, (c[0], c[1], c[2], 205))


def draw(spec, f):
    w, h = spec["size"]
    cv = Canvas(w, h)
    cols = [hexc(x) for x in spec["colors"]]
    ARCH[spec["arch"]](cv, f, cols, spec.get("extra", {}))
    if spec["arch"] == "fish" and cv.w >= 24:
        scales(cv, cols[0])
    volume(cv, skip=[EYE, WHITE])
    if spec["arch"] in ("jelly", "combjelly"):
        translucent(cv)
    oc = outline_col(cols[2])
    cv.outline(oc)
    selout(cv, oc)
    return cv


def main():
    path = os.path.join(ROOT, "data/creatures.json")
    data = json.load(open(path))
    order = sorted(data, key=lambda k: data[k]["num"])
    W = 256
    x = y = 0
    row_h = 0
    placed = []
    for cid in order:
        w, h = data[cid]["size"]
        if x + w * 4 > W:
            x = 0
            y += row_h
            row_h = 0
        placed.append((cid, x, y))
        data[cid]["sheet"] = {"x": x, "y": y, "w": w, "h": h, "frames": 4}
        x += w * 4
        row_h = max(row_h, h)
    sheet = Canvas(W, y + row_h)
    for cid, px_, py_ in placed:
        w = data[cid]["size"][0]
        for f in range(4):
            sheet.blit(draw(data[cid], f), px_ + f * w, py_)
    sheet.save("assets/sprites/creatures.png")
    json.dump(data, open(path, "w"), ensure_ascii=False, indent=1)
    print("sprites de criaturas:", len(order))


if __name__ == "__main__":
    main()
