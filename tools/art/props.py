"""Objetos interactivos y mobiliario (hoja props.png + data/props.json)."""
import json
import math
import os

from px import Canvas, hexc, shade, hue_shift_dark, mix, ROOT, selout

OUT = hexc("#141420")
METAL = hexc("#8a98a8")
METAL_D = hexc("#5a6878")
METAL_L = hexc("#c0ccd8")
BRASS = hexc("#e8b84a")
BRASS_D = hexc("#9c6c24")
TEAL = hexc("#48d8e8")
GLOW = hexc("#c8fff8")

PROPS = {}


def prop(name, w, h, frames=1, fps=0, solid=True, light=None):
    def deco(fn):
        PROPS[name] = dict(fn=fn, w=w, h=h, frames=frames, fps=fps, solid=solid, light=light)
        return fn
    return deco


def fin(c):
    c.outline(OUT)
    # pasada gráfica 2: contorno selectivo (luz desde arriba); el sombreado propio de cada pieza se respeta
    selout(c, OUT, t=0.38, side_t=0.18)
    return c


@prop("chest", 16, 16, 2)
def chest(f):
    c = Canvas(16, 16)
    body = hexc("#3a6a8a")
    c.rect(1, 6, 14, 9, body)
    c.rect(1, 6, 14, 2, shade(body, 1.25))
    c.hline(1, 14, 14, shade(body, 0.6))
    for x in (1, 14):
        c.vline(x, 6, 14, BRASS_D)
    if f == 0:
        c.rect(1, 2, 14, 5, hexc("#4a7a9a"))
        c.hline(2, 13, 2, shade(body, 1.4))
        c.rect(6, 5, 4, 4, BRASS)
        c.set(7, 6, BRASS_D)
        c.set(8, 6, BRASS_D)
    else:
        c.rect(1, 0, 14, 3, hexc("#4a7a9a"))
        c.rect(2, 4, 12, 3, hexc("#102030"))
        c.set(5, 5, GLOW)
        c.set(9, 4, GLOW)
    return fin(c)


@prop("beacon", 16, 24, 3, 3, light={"r": 30, "color": [0.4, 1.0, 0.8]})
def beacon(f):
    c = Canvas(16, 24)
    c.rect(4, 19, 8, 4, METAL_D)
    c.rect(5, 18, 6, 2, METAL)
    c.rect(7, 6, 2, 12, METAL)
    c.vline(7, 6, 17, METAL_L)
    lamp = [hexc("#2a4a4a"), hexc("#48f8c8"), hexc("#a8fff0")][f]
    c.ellipse(8, 5, 4, 4, METAL_D)
    c.ellipse(8, 5, 3, 3, lamp)
    if f > 0:
        c.set(7, 4, GLOW)
    c.hline(3, 12, 21, BRASS)
    return fin(c)


@prop("beacon_off", 16, 24, 1)
def beacon_off(f):
    c = beacon(0)
    return c


@prop("terminal", 16, 24, 4, 5, light={"r": 26, "color": [0.4, 1.0, 0.9]})
def terminal(f):
    c = Canvas(16, 24)
    c.rect(2, 8, 12, 15, METAL_D)
    c.rect(2, 2, 12, 9, METAL)
    c.rect(3, 3, 10, 7, hexc("#0c1a24"))
    if f > 0:
        # esfera de ECO en pantalla
        g = [None, hexc("#38c8b8"), hexc("#58e8d8"), hexc("#38c8b8")][f]
        c.ellipse(8, 6.5, 3, 3, g)
        c.set(7, 6, hexc("#0c1a24"))
        c.set(9, 6, hexc("#0c1a24"))
        c.set(7, 5, GLOW)
    for x in range(4, 12, 2):
        c.set(x, 13, TEAL if f > 0 else METAL)
    c.rect(4, 16, 8, 3, METAL)
    return fin(c)


@prop("terminal_off", 16, 24, 1)
def terminal_off(f):
    return terminal(0)


@prop("sign", 16, 16, 1)
def sign(f):
    c = Canvas(16, 16)
    c.rect(7, 9, 2, 6, hexc("#7a5a3a"))
    c.rect(2, 2, 12, 8, hexc("#c8a068"))
    c.rect(2, 2, 12, 2, hexc("#e0c088"))
    for y in (5, 7):
        c.hline(4, 11, y, hexc("#7a5a3a"))
    return fin(c)


@prop("plaque", 16, 16, 1, solid=True)
def plaque(f):
    c = Canvas(16, 16)
    c.rect(2, 3, 12, 10, METAL_D)
    c.rect(3, 4, 10, 8, METAL)
    c.hline(4, 11, 6, OUT)
    c.hline(4, 9, 8, OUT)
    c.hline(4, 10, 10, OUT)
    return fin(c)


@prop("emblem", 16, 16, 2, 2, light={"r": 18, "color": [0.4, 1.0, 0.9]})
def emblem(f):
    # círculo con tres marcas: el símbolo del proyecto Corazón de la Marea
    c = Canvas(16, 16)
    stone = hexc("#6a7a8a")
    c.rect(1, 1, 14, 14, stone)
    c.rect(1, 1, 14, 2, shade(stone, 1.2))
    g = hexc("#58e8d8") if f else hexc("#3aa8a0")
    c.ellipse(8, 8, 5, 5, g, fill=False)
    c.rect(7, 7, 2, 2, g)
    for (x, y) in [(8, 2), (3, 11), (13, 11)]:
        c.set(x, y, g)
        c.set(x, y + 1 if y < 5 else y - 1, g)
    return fin(c)


@prop("mural", 32, 16, 1)
def mural(f):
    c = Canvas(32, 16)
    stone = hexc("#8a8270")
    c.rect(0, 0, 32, 16, stone)
    c.rect(0, 0, 32, 2, shade(stone, 1.2))
    ink = hexc("#4a6a68")
    # olas y figuras talladas
    for x in range(2, 30):
        c.set(x, 10 + round(math.sin(x / 2.5) * 1.5), ink)
    c.ellipse(8, 6, 2, 2, ink, fill=False)
    c.ellipse(16, 5, 3, 3, hexc("#58b8a8"), fill=False)
    c.ellipse(24, 6, 2, 2, ink, fill=False)
    c.hline(3, 28, 13, ink)
    return fin(c)


@prop("workbench", 32, 16, 1)
def workbench(f):
    c = Canvas(32, 16)
    wood = hexc("#a87848")
    c.rect(0, 4, 32, 6, wood)
    c.hline(0, 31, 4, shade(wood, 1.3))
    c.rect(2, 10, 3, 6, METAL_D)
    c.rect(27, 10, 3, 6, METAL_D)
    c.rect(4, 1, 6, 4, METAL)
    c.rect(13, 2, 3, 3, hexc("#e85848"))
    c.rect(20, 0, 2, 5, METAL_L)
    c.rect(23, 2, 6, 2, hexc("#58c8e8"))
    return fin(c)


@prop("bed", 16, 32, 1)
def bed(f):
    c = Canvas(16, 32)
    c.rect(1, 2, 14, 28, METAL_D)
    c.rect(2, 3, 12, 26, hexc("#4a78b8"))
    c.rect(3, 4, 10, 6, hexc("#f0f0f0"))
    c.rect(2, 12, 12, 17, hexc("#3a64a0"))
    c.hline(2, 13, 12, hexc("#6a98d8"))
    return fin(c)


@prop("hatch", 16, 16, 2)
def hatch(f):
    c = Canvas(16, 16)
    c.ellipse(8, 8, 7, 7, METAL_D)
    c.ellipse(8, 8, 5.5, 5.5, METAL if f == 0 else hexc("#0c1820"))
    if f == 0:
        c.hline(4, 11, 8, METAL_D)
        c.vline(8, 4, 11, METAL_D)
        c.ellipse(8, 8, 1.5, 1.5, BRASS)
    return fin(c)


@prop("coral_door", 32, 16, 2)
def coral_door(f):
    c = Canvas(32, 16)
    c.rect(0, 2, 32, 14, hexc("#4a5a6a"))
    c.rect(2, 4, 28, 10, hexc("#5a6a7a") if f == 0 else hexc("#0a141e"))
    if f == 0:
        c.vline(16, 4, 13, OUT)
        for (x, y, col) in [(4, 3, "#f08aa0"), (9, 13, "#f8b060"), (26, 4, "#70d0c0"), (22, 12, "#f08aa0"), (13, 2, "#a878e0")]:
            c.ellipse(x, y, 2.5, 2, hexc(col))
        c.ellipse(16, 9, 3, 3, hexc("#58e8d8"), fill=False)
    else:
        c.set(10, 8, GLOW)
        c.set(20, 10, GLOW)
    return fin(c)


@prop("valve", 16, 16, 2)
def valve(f):
    c = Canvas(16, 16)
    c.rect(0, 9, 16, 5, METAL_D)
    c.hline(0, 15, 9, METAL)
    c.rect(7, 4, 2, 6, METAL)
    col = hexc("#e04848") if f == 0 else hexc("#48c868")
    c.ellipse(8, 4, 4.5, 2, col)
    c.hline(4, 11, 4, shade(col, 0.6))
    return fin(c)


@prop("lamppost", 16, 24, 2, light={"r": 44, "color": [1.0, 0.9, 0.6]})
def lamppost(f):
    c = Canvas(16, 24)
    c.rect(5, 20, 6, 3, METAL_D)
    c.rect(7, 7, 2, 14, METAL)
    c.rect(4, 3, 8, 5, METAL_D)
    c.rect(5, 4, 6, 3, hexc("#f8e8a0") if f else hexc("#3a3a30"))
    if f:
        c.set(6, 4, hexc("#ffffff"))
    return fin(c)


@prop("lamppost_off", 16, 24, 1)
def lamppost_off(f):
    return lamppost(0)


@prop("memory_node", 16, 24, 4, 4, light={"r": 40, "color": [0.7, 0.6, 1.0]})
def memory_node(f):
    c = Canvas(16, 24)
    stone = hexc("#4a4a6a")
    c.poly([(2, 23), (4, 10), (12, 10), (14, 23)], stone)
    c.vline(5, 12, 22, shade(stone, 1.3))
    g = [hexc("#5a4a8a"), hexc("#a888f8"), hexc("#d8c8ff"), hexc("#a888f8")][f]
    c.ellipse(8, 6, 4.5, 5, g)
    c.ellipse(7, 5, 2, 2, shade(g, 1.3))
    for k in range(3):
        c.set(6 + k * 2, 16, g)
    return fin(c)


@prop("memory_node_off", 16, 24, 1)
def memory_node_off(f):
    return memory_node(0)


@prop("conduit", 32, 16, 2)
def conduit(f):
    c = Canvas(32, 16)
    c.rect(0, 5, 32, 7, METAL_D)
    c.hline(0, 31, 5, METAL)
    c.hline(0, 31, 11, shade(METAL_D, 0.7))
    if f == 0:
        c.rect(13, 4, 6, 9, hexc("#1a2028"))
        c.line(13, 4, 16, 8, METAL)
        c.line(19, 12, 16, 9, METAL)
    else:
        c.rect(12, 4, 8, 9, BRASS)
        c.rect(12, 4, 8, 2, shade(BRASS, 1.3))
        for x in range(2, 30, 6):
            c.set(x, 8, TEAL)
    return fin(c)


def node_base(c, base):
    c.ellipse(8, 13, 6, 2, shade(base, 0.6))


@prop("res_shells", 16, 16, 1, solid=False)
def res_shells(f):
    c = Canvas(16, 16)
    for (x, y, col) in [(5, 10, "#f8c8a8"), (10, 11, "#f0a8b8"), (8, 7, "#f8e0c0")]:
        col = hexc(col)
        c.ellipse(x, y, 2.5, 2, col)
        c.hline(x - 2, x + 2, y + 1, shade(col, 0.7))
        c.set(x - 1, y - 1, shade(col, 1.3))
    return fin(c)


@prop("res_kelp", 16, 16, 1, solid=False)
def res_kelp(f):
    c = Canvas(16, 16)
    for i, x in enumerate([4, 7, 10, 12]):
        col = hexc("#58a848") if i % 2 else hexc("#78c058")
        c.line(x, 14, x + (1 if i % 2 else -1), 3 + i, col)
    c.rect(3, 11, 10, 2, hexc("#c8a868"))
    return fin(c)


@prop("res_scrap", 16, 16, 1, solid=False)
def res_scrap(f):
    c = Canvas(16, 16)
    c.poly([(2, 13), (5, 6), (10, 8), (8, 14)], METAL)
    c.rect(9, 9, 5, 4, METAL_D)
    c.line(5, 6, 8, 14, METAL_L)
    c.ellipse(12, 7, 2, 2, BRASS, fill=False)
    return fin(c)


@prop("res_crystal", 16, 16, 2, 2, solid=False, light={"r": 20, "color": [0.5, 0.95, 1.0]})
def res_crystal(f):
    c = Canvas(16, 16)
    a, b = hexc("#78e8f8"), hexc("#d8ffff")
    c.poly([(4, 14), (5, 7), (7, 4), (8, 14)], a)
    c.poly([(8, 14), (10, 6), (12, 9), (12, 14)], shade(a, 0.8))
    c.vline(6, 6, 12, b if f else a)
    return fin(c)


@prop("res_ore", 16, 16, 1, solid=False)
def res_ore(f):
    c = Canvas(16, 16)
    rock = hexc("#6a6a7a")
    c.ellipse(8, 10, 6, 4.5, rock)
    c.ellipse(7, 9, 3.5, 2, shade(rock, 1.2))
    for (x, y) in [(5, 9), (9, 11), (11, 8)]:
        c.rect(x, y, 2, 1, hexc("#d88848"))
        c.set(x, y - 1, hexc("#f8c888"))
    return fin(c)


@prop("res_obsidian", 16, 16, 1, solid=False)
def res_obsidian(f):
    c = Canvas(16, 16)
    c.poly([(3, 14), (6, 5), (9, 3), (12, 14)], hexc("#2a2038"))
    c.line(7, 5, 9, 12, hexc("#8a78b8"))
    c.set(10, 7, hexc("#f86828"))
    return fin(c)


@prop("res_sulfur", 16, 16, 1, solid=False)
def res_sulfur(f):
    c = Canvas(16, 16)
    c.ellipse(8, 11, 6, 3, hexc("#c8b828"))
    c.ellipse(7, 10, 3, 1.5, hexc("#f8f078"))
    c.set(10, 9, hexc("#ffffff"))
    return fin(c)


@prop("res_pearl", 16, 16, 2, 2, solid=False)
def res_pearl(f):
    c = Canvas(16, 16)
    shell = hexc("#a8a0c8")
    c.ellipse(8, 11, 6, 3, shell)
    c.ellipse(8, 8, 6, 3, shade(shell, 1.2) if f else shell)
    c.ellipse(8, 10, 2, 2, hexc("#f8f8ff"))
    c.set(7, 9, hexc("#ffffff"))
    return fin(c)


@prop("res_biogel", 16, 16, 2, 2, solid=False, light={"r": 16, "color": [0.4, 1.0, 0.8]})
def res_biogel(f):
    c = Canvas(16, 16)
    g = hexc("#48f8c8") if f else hexc("#38c8a8")
    c.ellipse(8, 11, 5, 3, g)
    c.ellipse(6, 9, 2, 1.5, shade(g, 1.3))
    return fin(c)


@prop("sonar_console", 32, 24, 4, 4, light={"r": 30, "color": [0.4, 1.0, 0.6]})
def sonar_console(f):
    c = Canvas(32, 24)
    c.rect(1, 9, 30, 14, METAL_D)
    c.rect(1, 9, 30, 2, METAL)
    c.rect(4, 0, 24, 11, METAL)
    c.rect(5, 1, 22, 9, hexc("#0a2014"))
    c.ellipse(16, 5.5, 4, 4, hexc("#1a5a2a"), fill=False)
    c.ellipse(16, 5.5, 2, 2, hexc("#1a5a2a"), fill=False)
    a = f * math.pi / 2
    c.line(16, 5, 16 + math.cos(a) * 4, 5 + math.sin(a) * 4, hexc("#58f878"))
    c.set(20, 3, hexc("#a8ff98") if f % 2 else hexc("#58f878"))
    for x in range(5, 28, 4):
        c.set(x, 14, [TEAL, BRASS, hexc("#e85848")][x % 3])
    return fin(c)


@prop("radio", 16, 24, 2, 2)
def radio(f):
    c = Canvas(16, 24)
    c.rect(1, 8, 14, 15, METAL_D)
    c.rect(2, 9, 12, 6, hexc("#2a3a48"))
    for k in range(5):
        h = [2, 4, 3, 5, 2][(k + f) % 5]
        c.vline(3 + k * 2, 14 - h, 14, hexc("#58f878"))
    c.vline(12, 0, 8, METAL)
    c.set(12, 0, hexc("#e85848") if f else METAL)
    c.ellipse(5, 18, 2, 2, METAL)
    c.ellipse(11, 18, 2, 2, METAL)
    return fin(c)


@prop("table", 32, 16, 1)
def table(f):
    c = Canvas(32, 16)
    c.rect(0, 3, 32, 8, hexc("#c8ccd4"))
    c.hline(0, 31, 3, hexc("#e8ecf0"))
    c.rect(2, 11, 2, 5, METAL_D)
    c.rect(28, 11, 2, 5, METAL_D)
    c.rect(5, 1, 6, 4, hexc("#f8f0d8"))
    c.ellipse(22, 4, 3, 2, hexc("#58a8d8"))
    return fin(c)


@prop("computer", 16, 16, 2, 2)
def computer(f):
    c = Canvas(16, 16)
    c.rect(1, 8, 14, 7, METAL_D)
    c.rect(3, 1, 10, 8, METAL)
    c.rect(4, 2, 8, 5, hexc("#1a3a5a"))
    c.hline(5, 9, 3, hexc("#58c8e8") if f else hexc("#3a98c8"))
    c.hline(5, 7, 5, hexc("#58c8e8"))
    return fin(c)


@prop("aquarium", 32, 24, 4, 3)
def aquarium(f):
    c = Canvas(32, 24)
    c.rect(0, 18, 32, 6, METAL_D)
    c.rect(1, 2, 30, 17, hexc("#2a88b8"))
    c.hline(1, 30, 2, hexc("#78c8e8"))
    c.rect(1, 15, 30, 4, hexc("#e8d8a8"))
    fx = 6 + (f * 4) % 20
    c.ellipse(fx, 8, 2.5, 1.5, hexc("#f8a838"))
    c.set(fx - 3, 8, hexc("#f8a838"))
    c.ellipse(26 - (f * 3) % 18, 11, 2, 1.2, hexc("#f85878"))
    c.vline(6, 9, 15, hexc("#48a848"))
    c.vline(24, 7, 15, hexc("#48a848"))
    c.set(12 + f, 12 - f * 2, hexc("#d8f8ff"))
    return fin(c)


@prop("shelf", 16, 24, 1)
def shelf(f):
    c = Canvas(16, 24)
    c.rect(1, 1, 14, 22, hexc("#8a6a48"))
    for y in (7, 14, 21):
        c.hline(2, 13, y, hexc("#5a4028"))
    for i, (x, y) in enumerate([(3, 3), (6, 2), (9, 4), (4, 10), (8, 9), (11, 11), (3, 17)]):
        col = [hexc("#e85848"), hexc("#48a8d8"), hexc("#e8c848"), hexc("#58b858")][i % 4]
        c.rect(x, y, 2, 7 - (y % 7) if (7 - (y % 7)) > 2 else 4, col)
    return fin(c)


@prop("door", 16, 16, 2, solid=False)
def door(f):
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 16, METAL_D)
    c.rect(2, 1, 12, 15, METAL if f == 0 else hexc("#0c1820"))
    if f == 0:
        c.vline(8, 1, 15, METAL_D)
        c.rect(3, 6, 2, 3, hexc("#48d868"))
    return fin(c)


@prop("sub", 48, 32, 2, 2)
def sub(f):
    c = Canvas(48, 32)
    body = hexc("#e8c040")
    c.ellipse(24, 18, 21, 10, body)
    c.ellipse(22, 14, 16, 5, shade(body, 1.2))
    c.rect(18, 4, 12, 8, body)
    c.rect(18, 4, 12, 2, shade(body, 1.25))
    for x in (12, 24, 36):
        c.ellipse(x, 18, 3, 3, hexc("#3a6a8a"))
        c.ellipse(x - 1, 17, 1.4, 1.4, hexc("#b8e8ff"))
    c.rect(2, 16, 4, 5, METAL_D)
    prop_ = [(1, 14), (1, 22)] if f else [(1, 18), (3, 18)]
    for (x, y) in prop_:
        c.set(x, y, METAL_L)
    c.hline(6, 42, 26, shade(body, 0.7))
    return fin(c)


@prop("box", 16, 16, 1)
def box(f):
    c = Canvas(16, 16)
    c.rect(2, 5, 12, 10, hexc("#7a5a3a"))
    c.rect(2, 5, 12, 3, hexc("#9a7a52"))
    c.rect(6, 7, 4, 3, METAL)
    c.hline(2, 13, 11, hexc("#5a3a22"))
    return fin(c)


@prop("heart_core", 48, 48, 4, 4, light={"r": 90, "color": [0.4, 1.0, 0.9]})
def heart_core(f):
    c = Canvas(48, 48)
    c.rect(4, 36, 40, 11, METAL_D)
    c.hline(4, 43, 36, METAL)
    pulse = [0, 1, 2, 1][f]
    g = mix(hexc("#2898a8"), hexc("#a8fff0"), pulse / 2)
    c.ellipse(24, 20, 16 + pulse * 0.5, 16 + pulse * 0.5, hue_shift_dark(g, 0.5))
    c.ellipse(24, 20, 13, 13, g)
    c.ellipse(21, 16, 6, 5, shade(g, 1.3))
    c.ellipse(24, 20, 5, 5, hexc("#ffffff"))
    for k in range(3):
        a = k * math.tau / 3 - math.pi / 2 + f * 0.2
        x = 24 + math.cos(a) * 20
        y = 20 + math.sin(a) * 20
        c.ellipse(x, y, 2, 2, BRASS)
    for x in range(8, 42, 5):
        c.set(x, 41, TEAL if (x // 5 + f) % 2 else METAL)
    return fin(c)


@prop("core_console", 16, 24, 2, 3, light={"r": 26, "color": [0.4, 1.0, 0.9]})
def core_console(f):
    c = Canvas(16, 24)
    c.rect(2, 10, 12, 13, METAL_D)
    c.rect(1, 6, 14, 6, METAL)
    c.rect(2, 7, 12, 4, hexc("#48f8d8") if f else hexc("#28a8a0"))
    c.hline(3, 12, 8, hexc("#d8fff8"))
    return fin(c)


@prop("shelter_pod", 32, 32, 2, 2, light={"r": 46, "color": [0.5, 1.0, 0.5]})
def shelter_pod(f):
    c = Canvas(32, 32)
    c.ellipse(16, 18, 15, 12, METAL)
    c.ellipse(16, 14, 12, 7, METAL_L)
    c.rect(2, 24, 28, 7, METAL_D)
    c.ellipse(16, 20, 5, 6, hexc("#0c1820"))
    for x in (6, 26):
        c.ellipse(x, 14, 2, 2, hexc("#48f868") if f else hexc("#28a848"))
    return fin(c)


@prop("singing_shell", 16, 16, 2, 2, solid=False)
def singing_shell(f):
    c = Canvas(16, 16)
    s = hexc("#f8b8d8")
    c.poly([(3, 12), (8, 3), (13, 12)], s)
    for x in range(4, 13, 2):
        c.line(8, 4, x, 12, shade(s, 0.75))
    c.hline(3, 13, 12, shade(s, 0.6))
    if f:
        c.set(13, 3, hexc("#ffffff"))
        c.set(14, 5, hexc("#d8f8ff"))
    return fin(c)


@prop("seed_box", 16, 16, 1)
def seed_box(f):
    c = Canvas(16, 16)
    c.rect(2, 8, 12, 7, hexc("#8a6a48"))
    for x in range(3, 13, 3):
        c.vline(x, 4, 8, hexc("#58c878"))
        c.set(x, 3, hexc("#f8a8c8"))
    return fin(c)


@prop("ruin_gate", 32, 32, 2)
def ruin_gate(f):
    c = Canvas(32, 32)
    stone = hexc("#8a8270")
    c.rect(0, 0, 32, 32, stone)
    c.rect(0, 0, 32, 3, shade(stone, 1.2))
    c.rect(6, 8, 20, 24, hexc("#4a4a40") if f == 0 else hexc("#0a0e14"))
    c.ellipse(16, 8, 10, 6, hexc("#4a4a40") if f == 0 else hexc("#0a0e14"))
    if f == 0:
        c.ellipse(16, 18, 5, 5, hexc("#58e8d8"), fill=False)
        c.rect(15, 17, 2, 2, hexc("#58e8d8"))
    return fin(c)


@prop("hull", 192, 48, 2, 2, solid=False, light={"r": 70, "color": [1.0, 0.92, 0.7]})
def hull(f):
    """Base exterior de la Estación Pelagia vista desde el arrecife (12x3 casillas)."""
    c = Canvas(192, 48)
    body, dark, light_ = hexc("#9aa8b8"), hexc("#5a6878"), hexc("#d0dce8")
    # cúpula principal
    c.ellipse(96, 30, 92, 26, dark)
    c.ellipse(96, 28, 90, 24, body)
    c.ellipse(96, 20, 80, 12, shade(body, 1.12))
    for x in range(10, 182):
        if c.opaque(x, 8 + int(abs(x - 96) * 0.12)):
            pass
    # bandas de remaches
    for yy in (22, 34):
        for x in range(8, 184, 6):
            if c.opaque(x, yy):
                c.set(x, yy, light_)
                c.set(x, yy + 1, dark)
    # ojos de buey iluminados
    for i, x in enumerate(range(26, 170, 24)):
        if abs(x - 96) < 14:
            continue
        on = (i + f) % 3 != 0
        c.ellipse(x, 28, 5, 5, hexc("#2a3a4a"))
        c.ellipse(x, 28, 4, 4, hexc("#f8e8a0") if on else hexc("#6a8aa0"))
        c.set(x - 1, 26, hexc("#ffffff"))
    # esclusa central
    c.rect(80, 30, 32, 18, hexc("#2a3442"))
    c.rect(82, 32, 28, 16, hexc("#18222e"))
    for x in range(80, 112, 4):
        c.rect(x, 30, 2, 2, BRASS)
        c.rect(x + 2, 30, 2, 2, hexc("#202020"))
    c.rect(94, 26, 4, 3, hexc("#f05040") if f else hexc("#802020"))
    # antenas y patas
    c.vline(40, 0, 8, dark)
    c.set(40, 0, hexc("#f05040") if f else hexc("#ffb0a0"))
    c.vline(150, 2, 10, dark)
    for x in (14, 60, 132, 176):
        c.rect(x, 40, 4, 8, dark)
    c.hline(4, 187, 47, hexc("#3a4654"))
    return fin(c)


@prop("echo_stone", 16, 16, 4, 4, light={"r": 30, "color": [0.4, 0.9, 1.0]})
def echo_stone(f):
    """Piedra resonante encendida: anillos de eco alrededor de una roca con vetas."""
    c = Canvas(16, 16)
    rock = hexc("#3a4a5e")
    c.ellipse(8, 10, 6, 5, rock)
    c.ellipse(7, 9, 3, 2, shade(rock, 1.35))
    vein = [hexc("#48c8f8"), hexc("#88e8ff"), hexc("#c8fbff"), hexc("#88e8ff")][f]
    for (x, y) in ((5, 10), (6, 11), (8, 9), (9, 10), (10, 12), (11, 11)):
        c.set(x, y, vein)
    r = 2 + f
    for k in range(8):
        a = k * math.pi / 4
        c.set(int(8 + math.cos(a) * (5 + r * 0.5)), int(4 + math.sin(a) * 2), vein)
    return fin(c)


@prop("echo_stone_off", 16, 16, 1)
def echo_stone_off(f):
    c = Canvas(16, 16)
    rock = hexc("#3a4a5e")
    c.ellipse(8, 10, 6, 5, rock)
    c.ellipse(7, 9, 3, 2, shade(rock, 1.35))
    for (x, y) in ((5, 10), (6, 11), (8, 9), (9, 10), (10, 12), (11, 11)):
        c.set(x, y, hexc("#24506a"))
    return fin(c)


@prop("old_log", 16, 16, 2, 2, light={"r": 18, "color": [1.0, 0.8, 0.4]})
def old_log(f):
    """Grabadora antigua del equipo de la red: caja metálica con luz ámbar."""
    c = Canvas(16, 16)
    c.rect(2, 6, 12, 8, METAL_D)
    c.rect(3, 7, 10, 3, hexc("#1a2028"))
    c.hline(3, 12, 6, METAL)
    c.rect(4, 11, 3, 2, BRASS_D)
    c.rect(9, 11, 3, 2, BRASS_D)
    c.set(12, 8, hexc("#f8c048") if f == 0 else hexc("#805818"))
    c.hline(4, 9, 8, hexc("#48d8e8"))
    c.rect(1, 13, 14, 2, hexc("#4a3a2a"))
    return fin(c)


def main():
    # empaquetado simple por filas
    W = 384
    x = y = 0
    row_h = 0
    entries = {}
    placed = []
    for name, p in PROPS.items():
        fw, fh, n = p["w"], p["h"], p["frames"]
        tw = fw * n
        if x + tw > W:
            x = 0
            y += row_h
            row_h = 0
        placed.append((name, x, y))
        entries[name] = {"x": x, "y": y, "w": fw, "h": fh, "frames": n, "fps": p["fps"], "solid": p["solid"]}
        if p["light"]:
            entries[name]["light"] = p["light"]
        x += tw
        row_h = max(row_h, fh)
    H = y + row_h
    sheet = Canvas(W, H)
    for name, px_, py_ in placed:
        p = PROPS[name]
        for f in range(p["frames"]):
            sheet.blit(p["fn"](f), px_ + f * p["w"], py_)
    sheet.save("assets/sprites/props.png")
    with open(os.path.join(ROOT, "data/props.json"), "w") as fh:
        json.dump(entries, fh, indent=1)
    print("props:", len(entries), "alto", H)


if __name__ == "__main__":
    main()
