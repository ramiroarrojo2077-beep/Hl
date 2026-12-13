"""Efectos de sonido originales de THE DEEP (cortos, electrónicos, no vocales)."""
import numpy as np
from synth import *  # noqa

OUT = os.path.join(ROOT, "assets", "audio", "sfx")
F = note_freq
S = {}


def sfx(name):
    def deco(fn):
        S[name] = fn
        return fn
    return deco


def seq(notes, step, fn, gain=1.0):
    parts = []
    for i, n in enumerate(notes):
        if n is None:
            continue
        parts.append((i * step, fn(n), gain))
    return mix(parts)


# ---------------------------------------------------------------- tonos de diálogo
@sfx("blip_a")
def _():
    return decay(env(pulse(880, 0.04, 0.5), 0.001, 0.01, 0.8, 0.012), 30) * 0.5


@sfx("blip_b")
def _():
    return decay(env(pulse(1046, 0.04, 0.25), 0.001, 0.01, 0.8, 0.012), 34) * 0.5


@sfx("blip_c")
def _():
    return decay(env(pulse(784, 0.035, 0.125), 0.001, 0.01, 0.8, 0.01), 30) * 0.55


@sfx("blip_radio")
def _():
    x = pulse(900, 0.045, 0.5) * 0.6 + noise(0.045, 2) * 0.35
    return decay(env(lp_fast(x, 3), 0.001, 0.01, 0.8, 0.01), 25) * 0.5


@sfx("blip_eco")
def _():
    t = t_arr(0.05)
    x = np.sign(np.sin(2 * np.pi * 660 * t)) * np.sin(2 * np.pi * 1320 * 1.5 * t)
    return decay(env(x, 0.001, 0.01, 0.8, 0.012), 22) * 0.45


@sfx("blip_sys")
def _():
    return decay(env(tri(660, 0.03), 0.001, 0.01, 0.8, 0.01), 30) * 0.5


@sfx("text_next")
def _():
    return seq([84, 91], 0.025, lambda n: decay(pulse(F(n), 0.03, 0.25), 40) * 0.3)


# ---------------------------------------------------------------- menús
@sfx("menu_move")
def _():
    return decay(pulse(1320, 0.03, 0.25), 60) * 0.35


@sfx("menu_select")
def _():
    return seq([81, 88], 0.045, lambda n: decay(pulse(F(n), 0.06, 0.5), 25) * 0.35)


@sfx("menu_back")
def _():
    return seq([84, 77], 0.045, lambda n: decay(pulse(F(n), 0.06, 0.5), 25) * 0.33)


@sfx("menu_open")
def _():
    return seq([72, 76, 79, 84], 0.03, lambda n: decay(pulse(F(n), 0.05, 0.25), 30) * 0.3)


@sfx("cancel")
def _():
    return env(pulse(130, 0.14, 0.5) * 0.5 + pulse(138, 0.14, 0.5) * 0.5, 0.002, 0.02, 0.7, 0.04) * 0.3


# ---------------------------------------------------------------- movimiento
@sfx("bump")
def _():
    return decay(tri(140, 0.09, slide=-0.5) * 0.9 + noise(0.09, 8) * 0.2, 30) * 0.6


@sfx("step")
def _():
    return decay(lp_fast(noise(0.035, 3), 4), 90) * 0.4


@sfx("swim")
def _():
    n = lp_fast(noise(0.22, 2), 12)
    return env(n, 0.06, 0.05, 0.6, 0.1) * 0.6


@sfx("rustle")
def _():
    n = noise(0.14, 1)
    t = t_arr(0.14)
    return env(lp_fast(n, 2) * (0.6 + 0.4 * np.sin(2 * np.pi * 40 * t)), 0.01, 0.03, 0.5, 0.06) * 0.35


@sfx("bubbles")
def _():
    parts = []
    r = np.random.default_rng(3)
    for i in range(4):
        f0 = r.uniform(500, 900)
        parts.append((i * 0.06 + r.uniform(0, 0.02), decay(sine(f0, 0.07, slide=0.8), 30), 0.35))
    return mix(parts)


# ---------------------------------------------------------------- estados
@sfx("alarm")
def _():
    return seq([79, 72, 79, 72], 0.1, lambda n: env(pulse(F(n), 0.09, 0.5), 0.002, 0.01, 0.8, 0.02) * 0.35)


@sfx("hurt")
def _():
    return decay(pulse(440, 0.22, 0.5, slide=-0.6) * 0.6 + noise(0.22, 4) * 0.3, 10) * 0.6


@sfx("faint")
def _():
    return env(pulse(660, 1.1, 0.25, slide=-0.8), 0.01, 0.1, 0.8, 0.4) * 0.35


@sfx("heal")
def _():
    return seq([72, 76, 79, 84, 88], 0.06, lambda n: decay(pulse(F(n), 0.16, 0.25), 12) * 0.3)


@sfx("emote")
def _():
    return decay(sine(1200, 0.08, slide=0.5), 35) * 0.5


# ---------------------------------------------------------------- mundo
@sfx("transition")
def _():
    n = noise(0.4, 1)
    t = t_arr(0.4)
    k = (1 + 10 * (1 - t / 0.4)).astype(int)
    out = np.array([n[i] for i in range(len(n))])
    out = lp_fast(out, 6)
    return env(out, 0.15, 0.05, 0.7, 0.2) * 0.35


@sfx("door")
def _():
    return mix([(0, decay(noise(0.12, 4), 20) * 0.4, 1), (0.05, decay(tri(98, 0.3), 9), 0.6), (0.2, decay(pulse(196, 0.08, 0.5), 30), 0.2)])


@sfx("cave")
def _():
    x = mix([(0, decay(lp_fast(noise(0.6, 6), 10), 5), 0.7), (0, decay(tri(65, 0.7), 4), 0.6)])
    return echo(x, 0.16, 0.4, 3) * 0.6


@sfx("esclusa")
def _():
    hiss = env(lp_fast(noise(0.9, 1), 3), 0.05, 0.1, 0.6, 0.4) * 0.3
    bub = S["bubbles"]()
    return mix([(0, hiss, 1), (0.3, bub, 1), (0.5, bub, 0.8), (0, decay(tri(82, 0.4), 6), 0.5)])


@sfx("chest")
def _():
    creak = env(pulse(180, 0.25, 0.125, slide=0.4), 0.02, 0.05, 0.6, 0.08) * 0.25
    chime = seq([84, 88, 91], 0.07, lambda n: decay(pulse(F(n), 0.2, 0.25), 10) * 0.3)
    return mix([(0, creak, 1), (0.22, chime, 1)])


@sfx("pickup")
def _():
    return seq([79, 84, 91], 0.04, lambda n: decay(pulse(F(n), 0.08, 0.25), 25) * 0.35)


@sfx("scan")
def _():
    return seq([88, None, 88, None, 91, None, 91, 95], 0.09, lambda n: decay(pulse(F(n), 0.05, 0.125), 40) * 0.25)


@sfx("shutter")
def _():
    return mix([(0, decay(noise(0.05, 1), 60), 0.5), (0.04, decay(noise(0.08, 2), 40), 0.4), (0.03, decay(pulse(1800, 0.03, 0.5), 80), 0.2)])


@sfx("sonar")
def _():
    ping = mix([(0, decay(sine(1480, 1.0), 4.5), 0.6), (0, decay(sine(2960, 0.5), 9), 0.15)])
    return echo(ping, 0.32, 0.35, 3) * 0.6


@sfx("door_sonic")
def _():
    x = sum(env(sine(F(n), 0.9), 0.3, 0.1, 0.8, 0.4) for n in (60, 64, 67, 72)) * 0.2
    return x


@sfx("pulse")
def _():
    boom = decay(sine(62, 0.9, slide=-0.2), 3.5) * 0.9
    ping = decay(sine(620, 0.7), 5) * 0.35
    return echo(mix([(0, boom, 1), (0.02, ping, 1)]), 0.28, 0.3, 2) * 0.7


@sfx("equip")
def _():
    return mix([(0, decay(noise(0.06, 2), 50), 0.4), (0, decay(pulse(523, 0.12, 0.25), 20), 0.3), (0.05, decay(pulse(784, 0.12, 0.25), 20), 0.3)])


@sfx("craft")
def _():
    hit = lambda: mix([(0, decay(noise(0.05, 1), 60), 0.5), (0, decay(pulse(1200, 0.06, 0.125), 50), 0.3)])
    chime = seq([84, 88, 91, 96], 0.06, lambda n: decay(pulse(F(n), 0.2, 0.25), 10) * 0.3)
    return mix([(0, hit(), 1), (0.15, hit(), 1), (0.3, hit(), 1), (0.5, chime, 1)])


@sfx("buy")
def _():
    return seq([88, 96], 0.06, lambda n: decay(pulse(F(n), 0.15, 0.5), 15) * 0.3)


@sfx("save")
def _():
    return seq([72, 79, 84, 88], 0.08, lambda n: env(tri(F(n), 0.4), 0.005, 0.1, 0.5, 0.2) * 0.5)


@sfx("terminal")
def _():
    r = np.random.default_rng(5)
    return seq([int(x) for x in r.integers(80, 96, 7)], 0.05, lambda n: decay(pulse(F(n), 0.04, 0.5), 40) * 0.25)


@sfx("page")
def _():
    return env(lp_fast(noise(0.1, 1), 2), 0.02, 0.02, 0.6, 0.05) * 0.3


@sfx("chapter")
def _():
    g = sum(decay(sine(F(n), 1.8), 1.6) for n in (45, 52, 57)) * 0.3
    return echo(g, 0.3, 0.3, 2)


@sfx("mark")
def _():
    return seq([91, 91], 0.09, lambda n: decay(pulse(F(n), 0.06, 0.25), 30) * 0.3)


@sfx("panel")
def _():
    return mix([(0, decay(noise(0.05, 3), 50), 0.4), (0.08, decay(tri(220, 0.12), 25), 0.5), (0.14, decay(noise(0.05, 2), 50), 0.3)])


@sfx("rumble")
def _():
    return env(lp_fast(noise(1.4, 10), 16), 0.2, 0.2, 0.8, 0.6) * 0.9


@sfx("discover_small")
def _():
    return seq([84, 88, 93], 0.07, lambda n: decay(pulse(F(n), 0.2, 0.25), 12) * 0.3)


@sfx("cut")
def _():
    return mix([(0, env(noise(0.16, 1), 0.005, 0.03, 0.5, 0.08), 0.35), (0, decay(pulse(300, 0.1, 0.125, slide=-0.5), 30), 0.2)])


@sfx("node")
def _():
    x = sum(env(sine(F(n), 1.4), 0.4, 0.2, 0.7, 0.6) for n in (57, 64, 69, 76)) * 0.18
    return echo(x, 0.25, 0.3, 2)


@sfx("heartbeat")
def _():
    beat = lambda: decay(lp_fast(tri(52, 0.16, slide=-0.3), 4), 18)
    return mix([(0, beat(), 0.9), (0.2, beat(), 0.6)])


@sfx("danger")
def _():
    return env(pulse(F(45), 0.6, 0.5, slide=0.08) * 0.5 + lp_fast(noise(0.6, 6), 10) * 0.3, 0.05, 0.1, 0.7, 0.3) * 0.5


# ---------------------------------------------------------------- combate contra máquinas
@sfx("harpoon")
def _():
    whoosh = env(lp_fast(noise(0.16, 1), 2), 0.002, 0.03, 0.5, 0.1) * 0.35
    twang = decay(pulse(420, 0.14, 0.25, slide=0.6), 18) * 0.3
    return mix([(0, whoosh, 1.0), (0, twang, 1.0)])


@sfx("harpoon_back")
def _():
    return decay(env(pulse(300, 0.12, 0.5, slide=-0.4), 0.002, 0.02, 0.6, 0.05), 20) * 0.22


@sfx("hit_metal")
def _():
    clank = sum(decay(pulse(f, 0.22, 0.5), 22) for f in (523, 789, 1210)) * 0.16
    return mix([(0, clank, 1.0), (0, decay(noise(0.06, 1), 40), 0.3)])


@sfx("shield_block")
def _():
    return mix([(0, decay(sine(1400, 0.25, slide=-0.3), 14), 0.35), (0, decay(tri(700, 0.2), 16), 0.25),
                (0.04, decay(sine(1800, 0.2), 20), 0.2)])


@sfx("shield_break")
def _():
    glass = sum(decay(sine(f, 0.5), 9) for f in (1568, 2093, 2637)) * 0.15
    return mix([(0, glass, 1.0), (0, env(lp_fast(noise(0.35, 1), 3), 0.002, 0.05, 0.5, 0.2), 0.3)])


@sfx("orb")
def _():
    return decay(env(pulse(F(76), 0.16, 0.125, slide=-0.5), 0.002, 0.02, 0.6, 0.06), 14) * 0.28


@sfx("charge")
def _():
    return env(pulse(F(60), 0.5, 0.25, slide=1.0, vib=0.02, vib_rate=18), 0.02, 0.05, 0.8, 0.08) * 0.22


@sfx("machine_down")
def _():
    boom = env(lp_fast(noise(1.1, 3), 6), 0.005, 0.15, 0.5, 0.7) * 0.6
    fall = decay(pulse(220, 0.9, 0.5, slide=-0.85), 4) * 0.25
    return mix([(0, boom, 1.0), (0, fall, 1.0), (0.25, decay(noise(0.3, 2), 10), 0.3)])


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name, fn in S.items():
        save_wav(os.path.join(OUT, name + ".wav"), np.clip(fn(), -1, 1))
    print("sfx:", len(S))
