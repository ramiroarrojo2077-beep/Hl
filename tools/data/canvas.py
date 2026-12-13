"""Ayudante para dibujar mapas ASCII: rectángulos, caminos, dispersión con semilla fija.
Las salas se tallan sobre roca ('#'); el resultado se pasa a M() como filas de texto."""
import random


class Canvas:
    def __init__(self, w, h, fill="#", seed=1):
        self.w, self.h = w, h
        self.g = [[fill] * w for _ in range(h)]
        self.rng = random.Random(seed)

    def inside(self, x, y):
        return 0 <= x < self.w and 0 <= y < self.h

    def get(self, x, y):
        return self.g[y][x] if self.inside(x, y) else "#"

    def put(self, x, y, ch):
        if self.inside(x, y):
            self.g[y][x] = ch

    def rect(self, x, y, w, h, ch="."):
        for j in range(y, y + h):
            for i in range(x, x + w):
                self.put(i, j, ch)

    def blob(self, cx, cy, rx, ry, ch=".", rough=0.25):
        """Elipse con borde irregular."""
        for j in range(cy - ry - 1, cy + ry + 2):
            for i in range(cx - rx - 1, cx + rx + 2):
                dx = (i - cx) / max(rx, 0.5)
                dy = (j - cy) / max(ry, 0.5)
                d = dx * dx + dy * dy
                if d <= 1.0 - rough * self.rng.random():
                    self.put(i, j, ch)

    def path(self, pts, width=2, ch="."):
        """Camino ortogonal por puntos (x, y)."""
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            x, y = x0, y0
            while (x, y) != (x1, y1):
                self.rect(x, y, width, width, ch)
                if x != x1:
                    x += 1 if x1 > x else -1
                elif y != y1:
                    y += 1 if y1 > y else -1
            self.rect(x1, y1, width, width, ch)

    def floor_cells(self, area=None, floor=".,:"):
        x0, y0, w, h = area if area else (0, 0, self.w, self.h)
        out = []
        for j in range(y0, y0 + h):
            for i in range(x0, x0 + w):
                if self.inside(i, j) and self.g[j][i] in floor:
                    out.append((i, j))
        return out

    def open_around(self, x, y):
        return all(self.get(x + dx, y + dy) in ".,:\"" for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))

    def scatter(self, ch, n, area=None, floor=".,:", spacious=False):
        cells = self.floor_cells(area, floor)
        self.rng.shuffle(cells)
        k = 0
        for (x, y) in cells:
            if k >= n:
                break
            if spacious and not self.open_around(x, y):
                continue
            self.put(x, y, ch)
            k += 1
        return k

    def texture(self, alt=0.12, deco=0.04, area=None):
        """Varía el suelo con ',' y ':'."""
        for (x, y) in self.floor_cells(area, "."):
            r = self.rng.random()
            if r < deco:
                self.put(x, y, ":")
            elif r < deco + alt:
                self.put(x, y, ",")

    def border(self, ch="#"):
        for i in range(self.w):
            self.put(i, 0, ch)
            self.put(i, self.h - 1, ch)
        for j in range(self.h):
            self.put(0, j, ch)
            self.put(self.w - 1, j, ch)

    def wall_mix(self, ch="%", p=0.0, area=None):
        """Convierte parte de la pared '#' en pared B '%' por zonas."""
        x0, y0, w, h = area if area else (0, 0, self.w, self.h)
        for j in range(y0, y0 + h):
            for i in range(x0, x0 + w):
                if self.inside(i, j) and self.g[j][i] == "#" and self.rng.random() < p:
                    self.g[j][i] = ch

    def find(self, ch):
        return [(x, y) for y in range(self.h) for x in range(self.w) if self.g[y][x] == ch]

    def rows(self):
        return ["".join(r) for r in self.g]

    def show(self):
        print("\n".join(self.rows()))
