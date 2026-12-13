"""Interfaz pixel art de THE DEEP: marcos, flechas, iconos del HUD, botones táctiles y efectos."""
from px import Canvas, hexc, shade, mix

OUT = hexc("#142030")
TEAL = hexc("#2a7ca8")
TEAL_HI = hexc("#62c8e0")
TEAL_LO = hexc("#1c5478")
CREAM = hexc("#f8f4e6")
CREAM_LO = hexc("#e4dcc8")
BRASS = hexc("#e8b84a")
BRASS_LO = hexc("#9c6c24")
NAVY = hexc("#0e1a2c")


def frame(name, border, border_hi, border_lo, interior, interior_lo, size=24, rivets=True, alpha=255):
    """Marco 9-slice de 24x24 con márgenes de 8 px."""
    c = Canvas(size, size)
    s = size
    inter = interior[:3] + (alpha,)
    inter_lo = interior_lo[:3] + (alpha,)
    # silueta redondeada
    for y in range(s):
        for x in range(s):
            corner = (x < 2 and y < 2 and (x + y) < 2) or (x > s - 3 and y < 2 and (s - 1 - x + y) < 2) or \
                     (x < 2 and y > s - 3 and (x + s - 1 - y) < 2) or (x > s - 3 and y > s - 3 and (2 * s - 2 - x - y) < 2)
            if corner:
                continue
            c.set(x, y, OUT)
    c.rect(1, 1, s - 2, s - 2, border)
    c.ellipse(1.5, 1.5, 1, 1, OUT)
    # biseles
    c.hline(2, s - 3, 1, border_hi)
    c.vline(1, 2, s - 3, border_hi)
    c.hline(2, s - 3, s - 2, border_lo)
    c.vline(s - 2, 2, s - 3, border_lo)
    # línea interior oscura
    c.rect(3, 3, s - 6, s - 6, OUT)
    c.rect(4, 4, s - 8, s - 8, inter)
    # leve sombra interior superior
    c.hline(4, s - 5, 4, inter_lo)
    c.vline(4, 4, s - 5, inter_lo)
    # esquinas redondeadas exteriores limpias
    for (x, y) in [(0, 0), (1, 0), (0, 1), (s - 1, 0), (s - 2, 0), (s - 1, 1), (0, s - 1), (1, s - 1), (0, s - 2),
                   (s - 1, s - 1), (s - 2, s - 1), (s - 1, s - 2)]:
        c.px[x, y] = (0, 0, 0, 0)
    for (x, y) in [(1, 1), (s - 2, 1), (1, s - 2), (s - 2, s - 2)]:
        c.px[x, y] = OUT
    if rivets:
        for (x, y) in [(2, 2), (s - 3, 2), (2, s - 3), (s - 3, s - 3)]:
            c.px[x, y] = BRASS
    c.save(f"assets/ui/{name}.png")


def arrow_down():
    frames = []
    for f in range(2):
        c = Canvas(8, 8)
        oy = f
        pts = ["#######", ".#####.", "..###..", "...#..."]
        for j, r in enumerate(pts):
            for i, ch in enumerate(r):
                if ch == "#":
                    c.set(i, j + oy + 1, hexc("#e05048") if j < 2 else hexc("#b02838"))
        c.outline(OUT)
        frames.append(c)
    s = Canvas(16, 8)
    s.blit(frames[0], 0, 0)
    s.blit(frames[1], 8, 0)
    s.save("assets/ui/arrow_down.png")


def cursor():
    c = Canvas(8, 8)
    rows = ["#....", "##...", "###..", "####.", "###..", "##...", "#...."]
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch == "#":
                c.set(i + 1, j, hexc("#383848") if i < 2 else hexc("#58586c"))
    c.save("assets/ui/cursor.png")
    w = Canvas(8, 8)
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch == "#":
                w.set(i + 1, j, hexc("#ffffff"))
    w.save("assets/ui/cursor_white.png")


def hud_icons():
    """Iconos de 8x8: oxígeno, energía, salud, temperatura fría, calor, profundidad, presión."""
    icons = {
        "o2": (["..##..", ".#..#.", "#.#..#", "#..#.#", "#....#", ".#..#.", "..##.."], {"#": hexc("#78d8f8")}),
        "energy": (["...##", "..##.", ".##..", "#####", "..##.", ".##..", "##..."], {"#": hexc("#f8d848")}),
        "health": ([".#.#.", "#####", "#####", ".###.", "..#.."], {"#": hexc("#f05868")}),
        "cold": (["..#..", "#.#.#", ".###.", "#####", ".###.", "#.#.#", "..#.."], {"#": hexc("#a8e8ff")}),
        "hot": (["..#..", ".###.", ".###.", "#####", "#####", ".###.", "..#.."], {"#": hexc("#f88830")}),
        "depth": (["..#..", "..#..", "..#..", "#.#.#", ".###.", "..#.."], {"#": hexc("#c0d0f0")}),
        "photo": ([".##...", "######", "#.##.#", "#....#", "######"], {"#": hexc("#e8e8f0")}),
    }
    s = Canvas(8 * len(icons), 8)
    for k, (name, (rows, pal)) in enumerate(icons.items()):
        c = Canvas(8, 8)
        oy = (8 - len(rows)) // 2
        ox = (8 - len(rows[0])) // 2
        c.ascii(rows, pal, ox, oy)
        col = list(pal.values())[0]
        # leve brillo arriba
        for y in range(8):
            for x in range(8):
                if c.px[x, y][3] and not c.opaque(x, y - 1):
                    c.px[x, y] = shade(col, 1.35)
        c.outline(NAVY)
        s.blit(c, k * 8, 0)
    s.save("assets/ui/hud_icons.png")


def bar_frame():
    """Marco de barra 9-slice de 8x6."""
    c = Canvas(8, 6)
    c.rect(1, 0, 6, 6, NAVY)
    c.rect(0, 1, 8, 4, NAVY)
    c.rect(1, 1, 6, 4, hexc("#26324a"))
    c.save("assets/ui/bar_frame.png")


def touch_buttons():
    # D-pad 52x52
    c = Canvas(52, 52)
    body = hexc("#283850")
    hi = hexc("#46607e")
    for (x, y, w, h) in [(18, 2, 16, 48), (2, 18, 48, 16)]:
        c.rect(x, y, w, h, body)
    c.outline(OUT)
    c.rect(19, 3, 14, 2, hi)
    c.rect(3, 19, 2, 14, hi)
    # flechas
    arrow = hexc("#9cc8e8")
    for i in range(4):
        c.hline(26 - i, 25 + i, 8 + i, arrow)      # arriba
        c.hline(26 - i, 25 + i, 43 - i, arrow)     # abajo
        c.vline(8 + i, 26 - i, 25 + i, arrow)      # izquierda
        c.vline(43 - i, 26 - i, 25 + i, arrow)     # derecha
    c.ellipse(26, 26, 5, 5, hexc("#1e2c40"))
    c.save("assets/ui/touch_dpad.png")

    def round_btn(name, letter_rows, col):
        b = Canvas(26, 26)
        b.ellipse(13, 13, 12, 12, OUT)
        b.ellipse(13, 13, 11, 11, col)
        b.ellipse(12, 11, 8, 7, shade(col, 1.18))
        b.ellipse(13, 13, 11, 11, None, fill=False)
        for j, r in enumerate(letter_rows):
            for i, ch in enumerate(r):
                if ch == "#":
                    b.set(10 + i, 9 + j, hexc("#ffffff"))
        b.save(f"assets/ui/touch_{name}.png")

    round_btn("a", [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"], hexc("#2a9c8c"))
    round_btn("b", ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."], hexc("#c05060"))
    # START / MENÚ 30x12
    m = Canvas(30, 12)
    m.rect(2, 0, 26, 12, OUT)
    m.rect(0, 2, 30, 8, OUT)
    m.rect(1, 1, 28, 10, OUT)
    m.rect(2, 1, 26, 10, hexc("#3a4a64"))
    m.rect(1, 2, 28, 8, hexc("#3a4a64"))
    m.hline(3, 26, 2, hexc("#58708e"))
    for k in range(3):
        m.hline(11, 18, 4 + k * 2, hexc("#dce8f8"))
    m.save("assets/ui/touch_menu.png")


def effects():
    # chispa 8x8 x4
    s = Canvas(32, 8)
    for f, r in enumerate([1, 2, 3, 2]):
        col = hexc("#fff8c8")
        cx = f * 8 + 4
        s.set(cx, 4, hexc("#ffffff"))
        for k in range(1, r + 1):
            cc = col if k < r else hexc("#f8d060")
            s.set(cx + k, 4, cc)
            s.set(cx - k, 4, cc)
            s.set(cx, 4 + k, cc)
            s.set(cx, 4 - k, cc)
    s.save("assets/fx/sparkle.png")
    # burbujas 8x8: chica, mediana, grande, estallido
    b = Canvas(32, 8)
    rim = hexc("#c8f0ff")
    for f, r in enumerate([1.5, 2.5, 3.4]):
        cx = f * 8 + 4
        b.ellipse(cx, 4, r, r, rim, fill=False)
        b.set(int(cx - r / 2), int(4 - r / 2), hexc("#ffffff"))
    b.set(27, 2, rim)
    b.set(29, 2, rim)
    b.set(26, 4, rim)
    b.set(30, 4, rim)
    b.set(27, 6, rim)
    b.set(29, 6, rim)
    b.save("assets/fx/bubbles.png")
    # sombra
    sh = Canvas(12, 4)
    sh.ellipse(6, 2, 5.5, 1.8, (8, 16, 32, 110))
    sh.save("assets/fx/shadow.png")
    # emotes 16x16: ! ? ... ♪
    e = Canvas(64, 16)
    for k in range(4):
        bub = Canvas(16, 16)
        bub.ellipse(8, 6.5, 7, 6, hexc("#ffffff"))
        bub.poly([(5, 10), (9, 11), (4, 15)], hexc("#ffffff"))
        bub.outline(OUT)
        ink = [hexc("#d03040"), hexc("#3060c0"), hexc("#384050"), hexc("#30a060")][k]
        if k == 0:
            bub.vline(8, 2, 7, ink)
            bub.vline(7, 2, 7, ink)
            bub.rect(7, 9, 2, 2, ink)
        elif k == 1:
            bub.ascii([".##.", "#..#", "...#", "..#.", "....", "..#."], {"#": ink}, 6, 3)
        elif k == 2:
            for i in range(3):
                bub.rect(3 + i * 4, 7, 2, 2, ink)
        else:
            bub.ascii(["..##", "..#.", "..#.", "###.", "##.."], {"#": ink}, 6, 3)
        e.blit(bub, k * 16, 0)
    e.save("assets/fx/emotes.png")
    # retícula de escaneo 24x24 x2
    r = Canvas(48, 24)
    for f in range(2):
        col = hexc("#58f0c0") if f == 0 else hexc("#b0fff0")
        o = f * 24
        d = 1 if f == 0 else 0
        for (x, y, dx, dy) in [(1, 1, 1, 1), (22, 1, -1, 1), (1, 22, 1, -1), (22, 22, -1, -1)]:
            for k in range(5):
                r.set(o + x + d * dx + k * dx, y + d * dy, col)
                r.set(o + x + d * dx, y + d * dy + k * dy, col)
        r.set(o + 12, 11, col)
        r.set(o + 11, 12, col)
        r.set(o + 12, 12, col)
        r.set(o + 13, 12, col)
        r.set(o + 12, 13, col)
    r.save("assets/fx/reticle.png")
    # nieve marina 2x2
    n = Canvas(2, 2)
    n.set(0, 0, (220, 240, 255, 200))
    n.set(1, 0, (200, 225, 245, 120))
    n.set(0, 1, (200, 225, 245, 120))
    n.save("assets/fx/snow.png")
    # pixel blanco
    p = Canvas(1, 1)
    p.set(0, 0, (255, 255, 255, 255))
    p.save("assets/fx/pixel.png")


def portrait_frame():
    frame("frame_portrait", TEAL_LO, TEAL, OUT, hexc("#a8d4e4"), hexc("#88bccc"), rivets=False)


def main():
    frame("frame_dialog", TEAL, TEAL_HI, TEAL_LO, CREAM, CREAM_LO)
    frame("frame_menu", hexc("#3a5c8c"), hexc("#7aa4d4"), hexc("#26406a"), CREAM, CREAM_LO)
    frame("frame_dark", hexc("#1c3c5c"), hexc("#3c74a0"), hexc("#122840"), hexc("#0c1828"), hexc("#0a1420"), alpha=228)
    frame("frame_tab", hexc("#e8b84a"), hexc("#f8e098"), hexc("#9c6c24"), hexc("#2a5c84"), hexc("#24507a"), rivets=False)
    frame("frame_select", hexc("#e86040"), hexc("#f8a080"), hexc("#a03020"), CREAM, CREAM_LO, rivets=False)
    portrait_frame()
    arrow_down()
    cursor()
    hud_icons()
    bar_frame()
    touch_buttons()
    effects()


if __name__ == "__main__":
    main()
