"""Utilidades mínimas de pixel art para generar los recursos de THE DEEP.

Todo se dibuja directamente en píxeles enteros (sin antialias) sobre lienzos RGBA.
"""
import math
import os
import random

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "the_deep"))


def hexc(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def mix(c1, c2, t):
    return tuple(int(round(c1[i] + (c2[i] - c1[i]) * t)) for i in range(3)) + (255,)


def shade(c, f):
    """f<1 oscurece, f>1 aclara (hacia blanco)."""
    if f <= 1:
        return tuple(int(c[i] * f) for i in range(3)) + (c[3] if len(c) > 3 else 255,)
    t = f - 1
    return tuple(int(c[i] + (255 - c[i]) * t) for i in range(3)) + (c[3] if len(c) > 3 else 255,)


def hue_shift_dark(c, f=0.6):
    """Sombra con ligero corrimiento a azul/violeta (estilo GBA)."""
    r, g, b = c[:3]
    return (int(r * f * 0.9), int(g * f * 0.95), int(min(255, b * f + 30)), 255)


class Canvas:
    def __init__(self, w, h, fill=(0, 0, 0, 0)):
        self.w, self.h = w, h
        self.img = Image.new("RGBA", (w, h), fill)
        self.px = self.img.load()

    def get(self, x, y):
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.px[x, y]
        return (0, 0, 0, 0)

    def set(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h and c is not None:
            if len(c) == 4 and c[3] == 0:
                return
            self.px[x, y] = c if len(c) == 4 else tuple(c) + (255,)

    def wset(self, x, y, c):
        """set con coordenadas envueltas (para texturas sin costuras)."""
        self.set(int(x) % self.w, int(y) % self.h, c)

    def opaque(self, x, y):
        return self.get(x, y)[3] > 0

    def rect(self, x, y, w, h, c):
        for j in range(y, y + h):
            for i in range(x, x + w):
                self.set(i, j, c)

    def hline(self, x0, x1, y, c):
        for x in range(min(x0, x1), max(x0, x1) + 1):
            self.set(x, y, c)

    def vline(self, x, y0, y1, c):
        for y in range(min(y0, y1), max(y0, y1) + 1):
            self.set(x, y, c)

    def line(self, x0, y0, x1, y1, c):
        x0, y0, x1, y1 = int(round(x0)), int(round(y0)), int(round(x1)), int(round(y1))
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
        err = dx + dy
        while True:
            self.set(x0, y0, c)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy

    def ellipse(self, cx, cy, rx, ry, c, fill=True):
        """Elipse centrada en (cx,cy) con radios reales; acepta medios píxeles."""
        for y in range(int(cy - ry - 1), int(cy + ry + 2)):
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                dx = (x + 0.5 - cx) / max(rx, 0.01)
                dy = (y + 0.5 - cy) / max(ry, 0.01)
                d = dx * dx + dy * dy
                if fill and d <= 1.0:
                    self.set(x, y, c)
                elif not fill and 0.72 <= d <= 1.0:
                    self.set(x, y, c)

    def poly(self, pts, c):
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        for y in range(int(min(ys)), int(max(ys)) + 1):
            for x in range(int(min(xs)), int(max(xs)) + 1):
                if point_in_poly(x + 0.5, y + 0.5, pts):
                    self.set(x, y, c)

    def blit(self, other, ox, oy, flip_x=False):
        for y in range(other.h):
            for x in range(other.w):
                c = other.px[(other.w - 1 - x) if flip_x else x, y]
                if c[3] > 0:
                    self.set(ox + x, oy + y, c)

    def ascii(self, rows, pal, ox=0, oy=0):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch in pal and pal[ch] is not None:
                    self.set(ox + i, oy + j, pal[ch])

    def outline(self, c, diagonal=False):
        """Contorno exterior de 1px alrededor de los píxeles opacos."""
        pts = []
        for y in range(self.h):
            for x in range(self.w):
                if self.px[x, y][3] == 0:
                    n = [(1, 0), (-1, 0), (0, 1), (0, -1)]
                    if diagonal:
                        n += [(1, 1), (-1, -1), (1, -1), (-1, 1)]
                    if any(self.opaque(x + dx, y + dy) for dx, dy in n):
                        pts.append((x, y))
        for p in pts:
            self.set(p[0], p[1], c)

    def inner_outline(self, c):
        """Convierte en contorno los píxeles opacos del borde de la silueta."""
        pts = []
        for y in range(self.h):
            for x in range(self.w):
                if self.px[x, y][3] > 0:
                    if any(not self.opaque(x + dx, y + dy) for dx, dy in [(1, 0), (-1, 0), (0, 1), (0, -1)]):
                        pts.append((x, y))
        for p in pts:
            self.set(p[0], p[1], c)

    def replace(self, src, dst):
        for y in range(self.h):
            for x in range(self.w):
                if self.px[x, y][:3] == src[:3] and self.px[x, y][3] > 0:
                    self.px[x, y] = dst

    def copy(self):
        c = Canvas(self.w, self.h)
        c.img = self.img.copy()
        c.px = c.img.load()
        return c

    def flipped(self):
        c = Canvas(self.w, self.h)
        c.img = self.img.transpose(Image.FLIP_LEFT_RIGHT)
        c.px = c.img.load()
        return c

    def save(self, rel):
        path = os.path.join(ROOT, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        self.img.save(path)
        return path


def point_in_poly(x, y, pts):
    inside = False
    n = len(pts)
    j = n - 1
    for i in range(n):
        xi, yi = pts[i]
        xj, yj = pts[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi:
            inside = not inside
        j = i
    return inside


BAYER4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def dither(x, y, t):
    """True si en (x,y) corresponde el segundo color para una mezcla t∈[0,1]."""
    return (BAYER4[y % 4][x % 4] + 0.5) / 16.0 < t


def rng(seed):
    return random.Random(seed)


def sheet(frames, cols):
    """Une una lista de Canvas del mismo tamaño en una hoja."""
    fw, fh = frames[0].w, frames[0].h
    rows = (len(frames) + cols - 1) // cols
    s = Canvas(fw * cols, fh * rows)
    for i, f in enumerate(frames):
        s.blit(f, (i % cols) * fw, (i // cols) * fh)
    return s


def shade_shape(cv, base, light_dir=(-1, -1), hi=1.25, lo=0.62):
    """Sombreado de 3 tonos sobre una silueta de color plano 'base'.

    Los píxeles del lado de la luz se aclaran y los opuestos se oscurecen.
    """
    pts = []
    for y in range(cv.h):
        for x in range(cv.w):
            if cv.px[x, y][3] > 0 and cv.px[x, y][:3] == base[:3]:
                pts.append((x, y))
    if not pts:
        return
    hi_c = shade(base, hi)
    lo_c = hue_shift_dark(base, lo)
    out = {}
    for x, y in pts:
        lx, ly = light_dir
        lit = not cv.opaque(x + lx, y + ly) or not cv.opaque(x + lx, y) and lx != 0 and False
        dark = not cv.opaque(x - lx, y - ly) or not cv.opaque(x, y - ly)
        if not cv.opaque(x, y + ly) or not cv.opaque(x + lx, y):
            out[(x, y)] = hi_c
        elif dark:
            out[(x, y)] = lo_c
    for (x, y), c in out.items():
        cv.set(x, y, c)


def _luma(c):
    return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]


def volume(cv, hi=1.22, lo=0.7, skip=(), dither=True):
    """Volumen con luz desde arriba (agua iluminada desde la superficie), sobre cualquier color.

    - borde superior de la silueta: brillo; borde inferior: sombra con tinte azul;
    - la fila sobre la sombra recibe un tramado a medio tono (degradado sin bandas);
    - las líneas de 1 px de alto (aletas, tentáculos) no se tocan, para que no se pierdan;
    - los ojos, el blanco y los tonos muy oscuros (contornos internos) se respetan.
    """
    src = cv.copy()
    skip = {tuple(s[:3]) for s in skip}

    def op(x, y):
        return src.get(x, y)[3] > 0

    for y in range(cv.h):
        for x in range(cv.w):
            c = src.px[x, y]
            if c[3] == 0 or tuple(c[:3]) in skip:
                continue
            lu = _luma(c)
            if lu < 38 or lu > 245:
                continue
            up, dn = op(x, y - 1), op(x, y + 1)
            if not up and dn:
                cv.set(x, y, shade(c, hi))
            elif up and not dn:
                cv.set(x, y, hue_shift_dark(c, lo))
            elif dither and up and dn and not op(x, y + 2) and op(x, y - 2) and op(x, y - 3) and (x + y) % 2 == 0:
                cv.set(x, y, hue_shift_dark(c, (1 + lo) / 2 + 0.05))


def selout(cv, outline_c, t=0.5, side_t=0.25):
    """Contorno selectivo: el contorno toma un tono oscuro del color que bordea donde le da
    la luz (arriba y a la izquierda) y queda oscuro abajo y a la derecha. Suaviza la silueta
    sin perder la lectura contra el fondo."""
    src = cv.copy()
    oc = tuple(outline_c[:3])
    for y in range(cv.h):
        for x in range(cv.w):
            c = src.px[x, y]
            if c[3] == 0 or tuple(c[:3]) != oc:
                continue
            below = src.get(x, y + 1)
            right = src.get(x + 1, y)
            if below[3] and tuple(below[:3]) != oc:
                cv.set(x, y, mix(outline_c, hue_shift_dark(below, 0.5), t))
            elif right[3] and tuple(right[:3]) != oc:
                cv.set(x, y, mix(outline_c, hue_shift_dark(right, 0.5), side_t))
