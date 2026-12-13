"""Logo de título e icono de la aplicación de THE DEEP."""
import math
from PIL import Image
from px import Canvas, hexc, mix, ROOT

GLYPHS = {
    "T": ["#########", "#########", "...###...", "...###...", "...###...", "...###...", "...###...", "...###...", "...###...", "...###..."],
    "H": ["###...###", "###...###", "###...###", "###...###", "#########", "#########", "###...###", "###...###", "###...###", "###...###"],
    "E": ["########", "########", "###.....", "###.....", "#######.", "#######.", "###.....", "###.....", "########", "########"],
    "D": ["#######..", "########.", "###..####", "###...###", "###...###", "###...###", "###...###", "###..####", "########.", "#######.."],
    "P": ["#######..", "########.", "###..####", "###...###", "###..####", "########.", "#######..", "###......", "###......", "###......"],
    " ": ["....", "....", "....", "....", "....", "....", "....", "....", "....", "...."],
}


def logo():
    text = "THE DEEP"
    S = 2
    widths = [len(GLYPHS[ch][0]) for ch in text]
    W = (sum(widths) + len(text) - 1) * S + 8
    H = 10 * S + 10
    c = Canvas(W, H)
    mask = [[False] * W for _ in range(H)]
    x = 4
    for ch in text:
        g = GLYPHS[ch]
        for j, row in enumerate(g):
            for i, v in enumerate(row):
                if v == "#":
                    for a in range(S):
                        for b in range(S):
                            mask[3 + j * S + b][x + i * S + a] = True
        x += (len(g[0]) + 1) * S
    top, bot = hexc("#c8f4ff"), hexc("#1868b0")
    deep = hexc("#0c2c60")
    out = hexc("#06101e")
    for y in range(H):
        for x in range(W):
            if mask[y][x]:
                t = (y - 3) / (10 * S)
                col = mix(top, bot, min(1, t * 1.3)) if t < 0.75 else mix(bot, deep, (t - 0.75) * 4)
                # banda de brillo
                if 3 <= y <= 4:
                    col = hexc("#f0ffff")
                if (x + y) % 7 == 0 and t > 0.4:
                    col = mix(col, hexc("#60b8f0"), 0.4)
                c.set(x, y, col)
    # sombra paralela + contorno
    shadow = [(x + 2, y + 2) for y in range(H) for x in range(W) if mask[y][x]]
    for (x, y) in shadow:
        if 0 <= x < W and 0 <= y < H and not mask[y][x]:
            c.set(x, y, hexc("#04213c"))
    for y in range(H):
        for x in range(W):
            if not mask[y][x] and c.get(x, y)[3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < W and 0 <= yy < H and mask[yy][xx]:
                        c.set(x, y, out)
                        break
    # burbujas
    for (bx, by, r) in [(W - 6, 2, 1), (W - 3, 6, 1), (2, H - 4, 1)]:
        c.set(bx, by, hexc("#c8f4ff"))
    c.save("assets/ui/logo.png")
    return c


def icon():
    N = 64
    c = Canvas(N, N)
    cx = cy = 31.5
    for y in range(N):
        for x in range(N):
            d = math.hypot(x - cx, y - cy)
            if d <= 30:
                t = y / N
                col = mix(hexc("#3ab0e0"), hexc("#081c40"), t)
                # rayos de luz
                ray = math.sin((x - y * 0.4) * 0.35)
                if ray > 0.75 and t < 0.6:
                    col = mix(col, hexc("#a0e8ff"), 0.25)
                c.set(x, y, col)
            elif d <= 32:
                c.set(x, y, hexc("#e8b84a") if d <= 31 else hexc("#142030"))
    # remaches del ojo de buey
    for k in range(8):
        a = k * math.pi / 4
        c.set(int(cx + math.cos(a) * 31), int(cy + math.sin(a) * 31), hexc("#fff0b0"))
    # medusa luminosa
    jx, jy = 32, 26
    for y in range(-8, 2):
        for x in range(-10, 11):
            if (x / 10) ** 2 + ((y + 1) / 9) ** 2 <= 1 and y <= 0:
                col = hexc("#f0c0ff") if y < -5 else hexc("#c070e8")
                if abs(x) > 7 or y == 0:
                    col = hexc("#8040c0")
                c.set(jx + x, jy + y, col)
    c.set(jx - 4, jy - 5, hexc("#ffffff")); c.set(jx - 3, jy - 5, hexc("#ffffff"))
    for i, tx in enumerate([-7, -3, 1, 5]):
        for y in range(1, 14):
            xx = jx + tx + int(math.sin(y * 0.6 + i) * 1.3)
            c.set(xx, jy + y, hexc("#d090f0") if y % 3 else hexc("#ffffff"))
    # burbujas
    for (bx, by) in [(18, 44), (20, 38), (44, 46), (46, 40), (45, 34)]:
        c.set(bx, by, hexc("#d0f4ff")); c.set(bx + 1, by, hexc("#d0f4ff"))
    # arrecife
    for x in range(4, 60):
        h = int(4 + 3 * math.sin(x * 0.5) + 2 * math.sin(x * 1.3))
        for y in range(N - 8 - h, N - 3):
            if math.hypot(x - cx, y - cy) <= 29.5:
                c.set(x, y, hexc("#e86070") if (x // 5) % 3 == 0 else hexc("#f0a040") if (x // 5) % 3 == 1 else hexc("#40b080"))
    big = c.img.resize((192, 192), Image.NEAREST)
    big.save(ROOT + "/icon.png")
    c.img.resize((432, 432), Image.NEAREST).save(ROOT + "/icon_foreground.png")


if __name__ == "__main__":
    logo()
    icon()
