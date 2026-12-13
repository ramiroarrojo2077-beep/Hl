"""Música chiptune original de THE DEEP: un tema por región + fanfarrias.

Pequeño "tracker" procedural: progresiones de acordes escritas a mano por región, melodías
generadas con semilla fija a partir de motivos (estructura A A' B A), bajo en triángulo,
arpegios en pulso fino y batería de ruido. Todo es original.
"""
import numpy as np
from synth import *  # noqa

OUT = os.path.join(ROOT, "assets", "audio", "music")

SCALES = {
    "major": [0, 2, 4, 5, 7, 9, 11], "minor": [0, 2, 3, 5, 7, 8, 10], "dorian": [0, 2, 3, 5, 7, 9, 10],
    "mixo": [0, 2, 4, 5, 7, 9, 10], "phrygian": [0, 1, 3, 5, 7, 8, 10], "lydian": [0, 2, 4, 6, 7, 9, 11],
    "harmonic": [0, 2, 3, 5, 7, 8, 11],
}


def deg_note(root, scale, deg, octave=0):
    s = SCALES[scale]
    o, i = divmod(deg, 7)
    return root + s[i] + 12 * (o + octave)


def chord(root, scale, deg, seventh=False):
    notes = [deg_note(root, scale, deg + k) for k in (0, 2, 4)]
    if seventh:
        notes.append(deg_note(root, scale, deg + 6))
    return notes


# ---------------------------------------------------------------- instrumentos
def inst_lead(n, dur, duty=0.25, vib=0.006, vol=1.0, att=0.006, rel=0.05):
    x = pulse(note_freq(n), dur, duty, vib=vib if dur > 0.25 else 0)
    return env(x, att, 0.08, 0.6, min(rel, dur * 0.5)) * vol


def inst_arp(n, dur, vol=1.0):
    return decay(pulse(note_freq(n), dur, 0.125), 9) * vol


def inst_bass(n, dur, vol=1.0):
    return env(tri(note_freq(n), dur), 0.002, 0.05, 0.85, min(0.03, dur * 0.4)) * vol


def inst_pad(n, dur, vol=1.0):
    x = tri(note_freq(n), dur) * 0.6 + sine(note_freq(n) * 2, dur) * 0.15
    return env(x, min(0.3, dur * 0.3), 0.2, 0.8, min(0.4, dur * 0.3)) * vol


def drum(kind):
    if kind == "k":
        return decay(sine(120, 0.14, slide=-0.6), 22) * 0.9
    if kind == "s":
        return mix([(0, decay(noise(0.14, 1), 24), 0.55), (0, decay(tri(190, 0.08), 30), 0.3)])
    if kind == "h":
        return decay(noise(0.03, 1), 120) * 0.22
    if kind == "o":
        return decay(noise(0.12, 1), 25) * 0.18
    if kind == "t":
        return decay(tri(150, 0.18, slide=-0.4), 14) * 0.6
    return np.zeros(1)


# ---------------------------------------------------------------- generador de melodía
RHYTHMS = {
    "calm": [[(0, 6), (6, 2), (8, 8)], [(0, 4), (4, 4), (8, 4), (12, 4)], [(0, 12), (12, 4)], [(0, 8), (8, 6), (14, 2)]],
    "bouncy": [[(0, 3), (3, 3), (6, 2), (8, 4), (12, 4)], [(0, 2), (2, 2), (4, 4), (8, 2), (10, 2), (12, 4)],
               [(0, 4), (4, 2), (6, 2), (8, 8)], [(0, 3), (3, 5), (8, 3), (11, 5)]],
    "drive": [[(0, 2), (2, 2), (4, 2), (6, 2), (8, 4), (12, 4)], [(0, 4), (4, 2), (6, 2), (8, 2), (10, 2), (12, 4)],
              [(0, 6), (6, 2), (8, 6), (14, 2)], [(0, 2), (2, 2), (4, 4), (8, 8)]],
    "slow": [[(0, 16)], [(0, 8), (8, 8)], [(0, 12), (12, 4)], [(0, 6), (6, 10)]],
}


def make_phrase(rng, root, scale, prog, style, start_deg=7):
    """Devuelve lista de (step_abs, len, midi) para len(prog) compases."""
    notes = []
    cur = start_deg
    rh = RHYTHMS[style]
    for b, ch in enumerate(prog):
        pat = rh[rng.integers(len(rh))]
        tones = [ch % 7, (ch + 2) % 7, (ch + 4) % 7]
        for i, (st, ln) in enumerate(pat):
            strong = st in (0, 8)
            # candidatos cercanos
            cands = list(range(cur - 3, cur + 4))
            w = []
            for c in cands:
                wt = 1.0 / (1 + abs(c - cur))
                if strong and (c % 7) in tones:
                    wt *= 4
                elif (c % 7) in tones:
                    wt *= 1.6
                if c < 4 or c > 13:
                    wt *= 0.2
                w.append(wt)
            w = np.array(w) / sum(w)
            cur = int(rng.choice(cands, p=w))
            notes.append((b * 16 + st, ln, deg_note(root, scale, cur)))
    return notes


def vary(rng, phrase, root, scale, amount=0.3):
    out = []
    for st, ln, n in phrase:
        if rng.random() < amount:
            n = n + int(rng.choice([-2, -1, 1, 2]))
            # ajustar a escala
            pcs = [(root + s) % 12 for s in SCALES[scale]]
            while n % 12 not in pcs:
                n += 1
        out.append((st, ln, n))
    return out


# ---------------------------------------------------------------- canciones
def song(name, bpm, root, scale, progA, progB, style="bouncy", seed=1, lead_duty=0.25, drums="pop", arp=True,
         bass="pulse", pad=False, lead_oct=0, lead_vol=0.3, echo_amt=0.0, swing=0.0, bars_extra=None, lead=True):
    rng = np.random.default_rng(seed)
    step = 60.0 / bpm / 4
    sections = [("A", progA), ("A2", progA), ("B", progB), ("A", progA)]
    if bars_extra:
        sections = bars_extra
    phraseA = make_phrase(rng, root + 12 * lead_oct, scale, progA, style)
    phraseA2 = vary(rng, phraseA, root, scale, 0.35)
    phraseB = make_phrase(rng, root + 12 * lead_oct, scale, progB, style, start_deg=9)
    phrases = {"A": phraseA, "A2": phraseA2, "B": phraseB}
    parts = []
    bar0 = 0
    for sec, prog in sections:
        ph = phrases.get(sec, phraseA)
        t0 = bar0 * 16 * step
        # melodía
        if lead:
            for st, ln, n in ph:
                parts.append((t0 + st * step, inst_lead(n, ln * step * 0.95, lead_duty), lead_vol))
        for b, deg in enumerate(prog):
            tb = t0 + b * 16 * step
            ch = chord(root - 12, scale, deg)
            # bajo
            rn = ch[0] - 12
            if bass == "pulse":
                for k, st in enumerate([0, 6, 8, 12]):
                    nn = rn if k % 2 == 0 else rn + 12
                    parts.append((tb + st * step, inst_bass(nn, step * (2 if k % 2 else 3)), 0.5))
            elif bass == "walk":
                for k in range(4):
                    nn = [rn, rn + 7, rn + 12, rn + 7][k]
                    parts.append((tb + k * 4 * step, inst_bass(nn, step * 3.6), 0.5))
            elif bass == "drone":
                parts.append((tb, inst_bass(rn, step * 16), 0.45))
            elif bass == "drive":
                for k in range(8):
                    parts.append((tb + k * 2 * step, inst_bass(rn + (12 if k % 4 == 3 else 0), step * 1.7), 0.5))
            # arpegio
            if arp:
                arpn = ch + [ch[0] + 12]
                pat = [0, 1, 2, 3, 2, 1, 0, 1] if arp == True else arp  # noqa: E712
                n_steps = 16 if style in ("bouncy", "drive") else 8
                for k in range(n_steps):
                    sl = 1 if n_steps == 16 else 2
                    parts.append((tb + k * sl * step, inst_arp(arpn[pat[k % len(pat)]] + 12, step * sl), 0.12))
            if pad:
                for nn in ch:
                    parts.append((tb, inst_pad(nn + 12, step * 16), 0.09))
            # batería
            if drums == "pop":
                for st in range(16):
                    if st in (0, 8, 10):
                        parts.append((tb + st * step, drum("k"), 0.5))
                    if st in (4, 12):
                        parts.append((tb + st * step, drum("s"), 0.45))
                    if st % 2 == 0:
                        parts.append((tb + (st + swing) * step, drum("h"), 0.6))
            elif drums == "soft":
                parts.append((tb, drum("k"), 0.35))
                parts.append((tb + 8 * step, drum("t"), 0.25))
                for st in (4, 12):
                    parts.append((tb + st * step, drum("h"), 0.5))
            elif drums == "drive":
                for st in range(16):
                    if st % 4 == 0:
                        parts.append((tb + st * step, drum("k"), 0.55))
                    if st in (4, 12):
                        parts.append((tb + st * step, drum("s"), 0.5))
                    parts.append((tb + st * step, drum("h"), 0.45))
            elif drums == "tribal":
                for st in (0, 3, 6, 10, 12):
                    parts.append((tb + st * step, drum("t"), 0.45))
                for st in (4, 12):
                    parts.append((tb + st * step, drum("o"), 0.4))
        bar0 += len(prog)
    total = bar0 * 16 * step
    x = mix(parts, total)
    # recorta las colas al largo del bucle y las suma al principio para que el bucle sea continuo
    n = int(total * SR)
    if len(x) > n:
        tail = x[n:]
        x = x[:n]
        x[:len(tail)] += tail
    if echo_amt:
        x = echo(x, 0.24, echo_amt, 2)
    return normalize(lp_fast(x, 2), 0.8)


TRACKS = {
    "centinela": dict(bpm=142, root=57, scale="phrygian", progA=[0, 1, 0, 6], progB=[5, 6, 1, 1], style="drive", seed=101,
                      drums="drive", bass="drive", lead_duty=0.25, echo_amt=0.1),
    "title": dict(bpm=84, root=62, scale="minor", progA=[0, 5, 2, 6], progB=[3, 0, 4, 4], style="calm", seed=11, pad=True,
                  drums="soft", bass="walk", lead_duty=0.5, echo_amt=0.25),
    "pelagia": dict(bpm=104, root=60, scale="major", progA=[0, 5, 3, 4], progB=[3, 4, 2, 5], style="bouncy", seed=3,
                    drums="pop", bass="pulse", swing=0.3),
    "luma": dict(bpm=120, root=65, scale="major", progA=[0, 3, 4, 0], progB=[5, 3, 1, 4], style="bouncy", seed=8,
                 drums="pop", bass="pulse", lead_duty=0.5),
    "tension": dict(bpm=72, root=57, scale="harmonic", progA=[0, 0, 5, 4], progB=[3, 3, 4, 4], style="slow", seed=5,
                    drums="soft", bass="drone", pad=True, arp=[0, 2, 1, 2], lead_vol=0.22, echo_amt=0.3),
    "bosque": dict(bpm=92, root=64, scale="dorian", progA=[0, 3, 0, 6], progB=[2, 3, 4, 3], style="calm", seed=21,
                   drums="tribal", bass="walk", pad=True, echo_amt=0.15),
    "refugio": dict(bpm=88, root=67, scale="major", progA=[0, 4, 5, 3], progB=[1, 4, 0, 0], style="calm", seed=14,
                    drums="soft", bass="walk", lead_duty=0.5),
    "olvidada": dict(bpm=76, root=57, scale="minor", progA=[0, 5, 1, 4], progB=[0, 6, 5, 4], style="slow", seed=9,
                     drums=None, bass="drone", pad=True, arp=[0, 1, 2, 1], lead_vol=0.24, echo_amt=0.35),
    "cuevas": dict(bpm=96, root=59, scale="minor", progA=[0, 6, 5, 6], progB=[3, 4, 0, 0], style="calm", seed=17,
                   drums="soft", bass="drone", arp=[0, 2, 3, 1, 2, 0], echo_amt=0.45, lead_duty=0.125),
    "ciudad": dict(bpm=112, root=62, scale="mixo", progA=[0, 6, 3, 0], progB=[4, 3, 6, 0], style="drive", seed=31,
                   drums="tribal", bass="walk", swing=0.2),
    "borde": dict(bpm=70, root=61, scale="minor", progA=[0, 5, 3, 4], progB=[5, 6, 0, 0], style="slow", seed=41,
                  drums=None, bass="drone", pad=True, arp=[0, 1, 2, 3], echo_amt=0.4, lead_duty=0.5),
    "volcan": dict(bpm=128, root=64, scale="phrygian", progA=[0, 1, 0, 6], progB=[5, 6, 1, 0], style="drive", seed=51,
                   drums="drive", bass="drive"),
    "fosa": dict(bpm=60, root=53, scale="minor", progA=[0, 0, 5, 6], progB=[3, 1, 4, 4], style="slow", seed=61,
                 drums=None, bass="drone", pad=True, arp=[0, 2], lead_vol=0.2, echo_amt=0.5),
    "nucleo": dict(bpm=98, root=57, scale="minor", progA=[0, 5, 2, 6], progB=[3, 4, 5, 6], style="drive", seed=71,
                   drums="drive", bass="drive", pad=True, echo_amt=0.2),
    "ending": dict(bpm=90, root=60, scale="major", progA=[0, 4, 5, 3], progB=[3, 4, 0, 0], style="calm", seed=81,
                   drums="soft", bass="walk", pad=True, lead_duty=0.5, echo_amt=0.2),
    "eco": dict(bpm=80, root=60, scale="lydian", progA=[0, 1, 0, 1], progB=[4, 3, 1, 0], style="calm", seed=91,
                drums=None, bass="drone", pad=True, arp=[0, 1, 2, 3, 2, 1], echo_amt=0.4, lead_duty=0.125),
}


def jingle(notes, step, duty=0.5, bass=None, tail=0.6):
    parts = []
    t = 0
    for n, ln in notes:
        if n is not None:
            parts.append((t * step, env(pulse(note_freq(n), ln * step * 0.95, duty), 0.004, 0.05, 0.7, 0.05), 0.35))
            parts.append((t * step, env(pulse(note_freq(n) / 2, ln * step * 0.95, 0.125), 0.004, 0.05, 0.6, 0.05), 0.15))
        t += ln
    if bass:
        bt = 0
        for n, ln in bass:
            parts.append((bt * step, inst_bass(n, ln * step), 0.5))
            bt += ln
    x = mix(parts, t * step + tail)
    return normalize(x, 0.75)


JINGLES = {
    "item": lambda: jingle([(72, 1), (76, 1), (79, 1), (84, 3), (83, 1), (84, 4)], 0.09, bass=[(48, 3), (55, 3), (48, 5)]),
    "discovery": lambda: echo(jingle([(76, 1), (79, 1), (83, 1), (88, 2), (86, 1), (88, 1), (91, 2), (95, 6)], 0.1, duty=0.25,
                                     bass=[(52, 4), (57, 4), (52, 8)]), 0.2, 0.3, 2),
    "rest": lambda: jingle([(72, 2), (76, 2), (79, 2), (77, 2), (76, 2), (74, 2), (72, 6)], 0.14, duty=0.5, bass=[(48, 6), (53, 6), (48, 6)]),
    "quest": lambda: jingle([(67, 1), (72, 1), (76, 1), (79, 2), (76, 1), (79, 4)], 0.1, bass=[(48, 5), (43, 6)]),
}


if __name__ == "__main__":
    import sys
    os.makedirs(OUT, exist_ok=True)
    only = sys.argv[1:]
    for name, kw in TRACKS.items():
        if only and name not in only:
            continue
        x = song(name, **kw)
        save_ogg(os.path.join(OUT, name + ".ogg"), x)
        print(name, f"{len(x) / SR:.1f}s")
    for name, fn in JINGLES.items():
        if only and name not in only:
            continue
        save_ogg(os.path.join(OUT, name + ".ogg"), fn())
    print("listo")
