"""Arte del combate contra máquinas: Centinelas (32x32), arpón, descargas y escudo.

Salidas:
  assets/sprites/sentinels.png  3 filas (mantenimiento, abisal, núcleo) x 6 cuadros:
                                0-3 flotando (luces que laten), 4 aviso de ataque, 5 dañado
  assets/fx/harpoon.png         punta del arpón 12x5 (fila 0 normal, fila 1 eléctrico)
  assets/fx/orb.png             descarga 8x8, 4 cuadros
  assets/fx/shield.png          escudo 44x44, 2 cuadros
"""
import math

from px import Canvas, hexc, shade, hue_shift_dark, mix, selout

OUT = hexc("#10121c")


def lit(cv, base, hi=1.25, lo=0.66):
    """Luz desde arriba a la izquierda sobre los píxeles del color base."""
    pts = [(x, y) for y in range(cv.h) for x in range(cv.w) if cv.px[x, y][3] and cv.px[x, y][:3] == base[:3]]
    hic, loc = shade(base, hi), hue_shift_dark(base, lo)
    out = {}
    for x, y in pts:
        if not cv.opaque(x, y - 1) or not cv.opaque(x - 1, y):
            out[(x, y)] = hic
        elif not cv.opaque(x, y + 1) or not cv.opaque(x + 1, y):
            out[(x, y)] = loc
    for (x, y), c in out.items():
        cv.set(x, y, c)


def glow_eye(cv, cx, cy, r, col, pulse):
    core = shade(col, 1.0 + 0.35 * pulse)
    cv.ellipse(cx, cy, r + 1, r + 1, hexc("#181c28"))
    cv.ellipse(cx, cy, r, r, shade(col, 0.6))
    cv.ellipse(cx, cy, r - 1, r - 1, core)
    cv.set(int(cx - r / 2), int(cy - r / 2), hexc("#ffffff"))


# ---------------------------------------------------------------- centinelas
def mantenimiento(f):
    """Dron de mantenimiento: caja con propulsores, brazos y una lente ámbar."""
    cv = Canvas(32, 32)
    body = hexc("#7a8a96")
    dark = hexc("#4a5664")
    bob = [0, -1, -1, 0, 0, 0][f]
    y0 = 6 + bob
    # propulsores laterales
    for sx in (3, 25):
        cv.rect(sx, y0 + 6, 4, 9, dark)
        cv.rect(sx + 1, y0 + 15, 2, 2, hexc("#ffb048") if f % 2 == 0 else hexc("#f87828"))
    # cuerpo
    cv.rect(7, y0 + 2, 18, 15, body)
    cv.rect(8, y0 + 1, 16, 1, body)
    cv.rect(8, y0 + 17, 16, 1, body)
    lit(cv, body)
    # franja de advertencia
    for x in range(8, 24):
        cv.set(x, y0 + 14, hexc("#e8b84a") if (x // 2) % 2 == 0 else hexc("#30343c"))
    # brazos
    cv.line(10, y0 + 18, 8, y0 + 23, dark)
    cv.line(21, y0 + 18, 23, y0 + 23, dark)
    cv.rect(7, y0 + 23, 3, 2, hexc("#9aa8b4"))
    cv.rect(22, y0 + 23, 3, 2, hexc("#9aa8b4"))
    # antena
    cv.vline(16, y0 - 3, y0, dark)
    cv.set(16, y0 - 4, hexc("#f85858") if f in (0, 1, 4) else hexc("#802828"))
    # lente (punto débil)
    eye = hexc("#f8a838") if f != 4 else hexc("#ff4838")
    glow_eye(cv, 16, y0 + 8, 4.5, eye, 1.0 if f in (1, 2, 4) else 0.0)
    cv.outline(OUT)
    selout(cv, OUT, t=0.38, side_t=0.18)
    if f == 5:
        _hurt(cv)
    return cv


def abisal(f):
    """Unidad abisal: esfera con aletas y un anillo de luces cian."""
    cv = Canvas(32, 32)
    body = hexc("#2c3a64")
    fin = hexc("#1c2648")
    bob = [0, -1, -1, 0, 0, 0][f]
    cy = 15 + bob
    # aletas
    cv.poly([(3, cy - 2), (8, cy - 6), (9, cy + 4), (4, cy + 6)], fin)
    cv.poly([(28, cy - 2), (23, cy - 6), (22, cy + 4), (27, cy + 6)], fin)
    cv.poly([(13, cy + 10), (16, cy + 15), (19, cy + 10)], fin)
    cv.ellipse(16, cy, 10.5, 10, body)
    lit(cv, body, 1.35, 0.6)
    # anillo de luces (giran)
    for i in range(8):
        a = (i / 8) * math.tau + f * 0.39
        x, y = 16 + math.cos(a) * 8, cy + math.sin(a) * 7.5
        on = (i + f) % 2 == 0
        cv.set(int(round(x)), int(round(y)), hexc("#78f0f8") if on else hexc("#2a7888"))
    eye = hexc("#48e8d8") if f != 4 else hexc("#ff5878")
    glow_eye(cv, 16, cy, 4.0, eye, 1.0 if f in (1, 2, 4) else 0.2)
    cv.outline(OUT)
    selout(cv, OUT, t=0.38, side_t=0.18)
    if f == 5:
        _hurt(cv)
    return cv


def nucleo(f):
    """Unidad del núcleo: hexágono con el emblema del proyecto y tres lámparas."""
    cv = Canvas(32, 32)
    body = hexc("#4a3c6a")
    rim = hexc("#8a7cb8")
    bob = [0, -1, -1, 0, 0, 0][f]
    cx, cy = 16, 15 + bob
    pts = [(cx + math.cos(math.tau * k / 6 + math.pi / 6) * 13.5, cy + math.sin(math.tau * k / 6 + math.pi / 6) * 13.5)
           for k in range(6)]
    cv.poly(pts, body)
    lit(cv, body, 1.3, 0.62)
    for k in range(6):
        a, b = pts[k], pts[(k + 1) % 6]
        cv.line(a[0], a[1], b[0], b[1], rim)
    # tres lámparas (las tres marcas del emblema)
    for k in range(3):
        a = math.tau * k / 3 - math.pi / 2 + f * 0.0
        x, y = cx + math.cos(a) * 8.5, cy + math.sin(a) * 8.5
        on = (k == f % 3) or f == 4
        c = (hexc("#ff6890") if f == 4 else hexc("#78f8e8")) if on else hexc("#3a6a78")
        cv.ellipse(x, y, 1.8, 1.8, c)
    # emblema: círculo
    cv.ellipse(cx, cy, 5.5, 5.5, hexc("#c8c0e8"), fill=False)
    eye = hexc("#b878f8") if f != 4 else hexc("#ff4878")
    glow_eye(cv, cx, cy, 3.2, eye, 1.0 if f in (1, 2, 4) else 0.3)
    cv.outline(OUT)
    selout(cv, OUT, t=0.38, side_t=0.18)
    if f == 5:
        _hurt(cv)
    return cv


def _hurt(cv):
    """Cuadro de daño: el metal se aclara casi a blanco."""
    for y in range(cv.h):
        for x in range(cv.w):
            c = cv.px[x, y]
            if c[3]:
                cv.px[x, y] = mix(c, hexc("#ffffff"), 0.7)


# ---------------------------------------------------------------- arpón, descargas y escudo
def harpoon():
    cv = Canvas(12, 10)
    for row, (shaft, tip, glow) in enumerate([(hexc("#a8b4c0"), hexc("#e8eef4"), None),
                                              (hexc("#a8b4c0"), hexc("#f8f080"), hexc("#78e8f8"))]):
        y = row * 5 + 2
        cv.hline(0, 7, y, shaft)
        cv.set(0, y - 1, hexc("#5a6878")); cv.set(0, y + 1, hexc("#5a6878"))
        cv.set(1, y - 1, hexc("#5a6878")); cv.set(1, y + 1, hexc("#5a6878"))
        cv.poly([(7, y - 2), (12, y + 0.5), (7, y + 3)], tip)
        cv.set(8, y, shade(tip, 0.7))
        if glow:
            for x in (2, 4, 6):
                cv.set(x, y - 1 if x % 4 == 2 else y + 1, glow)
    return cv


def orb():
    frames = []
    for f in range(4):
        cv = Canvas(8, 8)
        r = 3.4 if f % 2 == 0 else 3.0
        cv.ellipse(4, 4, r, r, hexc("#ff5868"))
        cv.ellipse(4, 4, r - 1.1, r - 1.1, hexc("#ffb0a0"))
        cv.ellipse(4, 4, 1.0, 1.0, hexc("#ffffff"))
        a = f * math.pi / 2
        cv.set(int(4 + math.cos(a) * 3.6), int(4 + math.sin(a) * 3.6), hexc("#ffe0c0"))
        frames.append(cv)
    s = Canvas(32, 8)
    for i, fr in enumerate(frames):
        s.blit(fr, i * 8, 0)
    return s


def shield():
    s = Canvas(88, 44)
    for f in range(2):
        cv = Canvas(44, 44)
        for y in range(44):
            for x in range(44):
                dx, dy = x + 0.5 - 22, y + 0.5 - 22
                d = math.hypot(dx, dy)
                if 18.5 <= d <= 21:
                    cv.set(x, y, hexc("#a8f8ff", 220))
                elif 15 <= d < 18.5:
                    # trama hexagonal que se desplaza
                    if (x + y * 2 + f * 2) % 5 == 0 or (x * 2 - y + f) % 7 == 0:
                        cv.set(x, y, hexc("#58d8f0", 150))
        s.blit(cv, f * 44, 0)
    return s


def main():
    kinds = [mantenimiento, abisal, nucleo]
    sh = Canvas(32 * 6, 32 * len(kinds))
    for j, fn in enumerate(kinds):
        for f in range(6):
            sh.blit(fn(f), f * 32, j * 32)
    sh.save("assets/sprites/sentinels.png")
    harpoon().save("assets/fx/harpoon.png")
    orb().save("assets/fx/orb.png")
    shield().save("assets/fx/shield.png")
    print("combate: centinelas, arpón, descargas, escudo")


if __name__ == "__main__":
    main()
