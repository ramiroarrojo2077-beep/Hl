"""Renderiza un mapa ASCII con el atlas de su región (misma lógica que el motor) para revisar el arte."""
import json, sys, os
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from px import ROOT

L = json.load(open(os.path.join(ROOT, "data/tile_layout.json")))
SOLID_A = "#"; SOLID_B = "%"

def mask_at(g, x, y, ch):
    def w(dx, dy):
        yy, xx = y + dy, x + dx
        if yy < 0 or yy >= len(g) or xx < 0 or xx >= len(g[0]): return True
        return g[yy][xx] == ch
    m = 0
    for bit, (dx, dy) in [(1,(0,-1)),(2,(1,0)),(4,(0,1)),(8,(-1,0)),(16,(1,-1)),(32,(1,1)),(64,(-1,1)),(128,(-1,-1))]:
        if w(dx, dy): m |= bit
    # diagonales sólo cuentan si los dos ortogonales lo hacen
    if not (m & 1 and m & 2): m &= ~16
    if not (m & 4 and m & 2): m &= ~32
    if not (m & 4 and m & 8): m &= ~64
    if not (m & 1 and m & 8): m &= ~128
    return m

def render(region, rows, frame=0, scale=3):
    atlas = Image.open(os.path.join(ROOT, f"assets/tiles/{region}.png"))
    T = 16; H = len(rows); W = len(rows[0])
    img = Image.new("RGBA", (W*T, H*T))
    def tile(cx, cy): return atlas.crop((cx*T, cy*T, cx*T+T, cy*T+T))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            h = (x*7349 + y*1931) % 97
            fl = tile(h % 6 if h % 9 else 6 + h % 2, 0)
            if ch == ",": fl = tile(8 + h % 4, 0)
            if ch == ":": fl = tile(12 + h % 4, 0)
            img.alpha_composite(fl, (x*T, y*T))
            if y > 0 and rows[y-1][x] in "#%" and ch not in "#%":
                img.alpha_composite(tile(4, 4), (x*T, y*T))
            if ch in "#%":
                m = mask_at(rows, x, y, ch)
                base = L["wallA_row"] if ch == "#" else L["wallB_row"]
                if m == 255:
                    t = tile((8 if ch == "#" else 12) + h % 4, 4)
                else:
                    t = tile(m % 16, base + m // 16)
                img.alpha_composite(t, (x*T, y*T))
            elif ch == '"': img.alpha_composite(tile(frame % 4, 1), (x*T, y*T))
            elif ch == "0": img.alpha_composite(tile(8 + frame % 4, 1), (x*T, y*T))
            elif ch == "+": img.alpha_composite(tile(12 + frame % 4, 1), (x*T, y*T))
            elif ch in "><^v":
                d = {">":0,"<":4,"^":8,"v":12}[ch]; img.alpha_composite(tile(d + frame % 4, 2), (x*T, y*T))
            elif ch == "~": img.alpha_composite(tile(frame % 4, 3), (x*T, y*T))
            elif ch == "X": img.alpha_composite(tile(4 + h % 4, 3), (x*T, y*T))
            elif ch in "12345678": img.alpha_composite(tile(7 + int(ch), 3), (x*T, y*T))
            elif ch == "&": img.alpha_composite(tile(0, 4), (x*T, y*T))
            elif ch == "@": img.alpha_composite(tile(2, 4), (x*T, y*T))
            elif ch == "=": img.alpha_composite(tile(6, 4), (x*T, y*T))
    return img.resize((W*T*scale, H*T*scale), Image.NEAREST)

if __name__ == "__main__":
    region = sys.argv[1]; path = sys.argv[2]; out = sys.argv[3]
    rows = [l.rstrip("\n") for l in open(path) if l.strip("\n")]
    w = max(len(r) for r in rows); rows = [r.ljust(w, ".") for r in rows]
    render(region, rows, scale=int(sys.argv[4]) if len(sys.argv) > 4 else 3).save(out)
