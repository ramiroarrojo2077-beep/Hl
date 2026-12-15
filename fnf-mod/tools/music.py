"""Sintetizador: genera Inst, Voices-bf y Voices-kairo a partir de la canción.

Las voces se construyen nota por nota desde la chart (difícil), así que siempre
quedan sincronizadas con lo que se ve en pantalla: cada nota es una sílaba real
afinada a su altura (ver voice.py).
"""

from __future__ import annotations

import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

import voice
from songs import STEPS_PER_BAR, Block, Note, SongSpec, degree_to_midi

SR = 44100
rng_global = np.random.default_rng(7)


def midi_hz(m: float) -> float:
    return 440.0 * 2 ** ((m - 69) / 12)


# ---------------------------------------------------------------------------
# Osciladores
# ---------------------------------------------------------------------------

def _polyblep(t: np.ndarray, dt: np.ndarray) -> np.ndarray:
    out = np.zeros_like(t)
    m1 = t < dt
    x = t[m1] / dt[m1]
    out[m1] = x + x - x * x - 1
    m2 = t > 1 - dt
    x = (t[m2] - 1) / dt[m2]
    out[m2] = x * x + x + x + 1
    return out


def saw(freq: np.ndarray | float, n: int, phase0: float = 0.0) -> np.ndarray:
    f = np.broadcast_to(np.asarray(freq, dtype=np.float64), (n,))
    dt = f / SR
    p = (phase0 + np.cumsum(dt)) % 1.0
    return 2 * p - 1 - _polyblep(p, dt)


def square(freq: np.ndarray | float, n: int, phase0: float = 0.0) -> np.ndarray:
    f = np.broadcast_to(np.asarray(freq, dtype=np.float64), (n,))
    dt = f / SR
    p = (phase0 + np.cumsum(dt)) % 1.0
    p2 = (p + 0.5) % 1.0
    s1 = 2 * p - 1 - _polyblep(p, dt)
    s2 = 2 * p2 - 1 - _polyblep(p2, dt)
    return 0.5 * (s1 - s2)


def lowpass(x: np.ndarray, cutoff: float, order: int = 2) -> np.ndarray:
    sos = butter(order, min(cutoff, SR * 0.45), btype="low", fs=SR, output="sos")
    return sosfilt(sos, x)


def highpass(x: np.ndarray, cutoff: float, order: int = 2) -> np.ndarray:
    sos = butter(order, cutoff, btype="high", fs=SR, output="sos")
    return sosfilt(sos, x)


def bandpass(x: np.ndarray, lo: float, hi: float, order: int = 2) -> np.ndarray:
    sos = butter(order, [lo, hi], btype="band", fs=SR, output="sos")
    return sosfilt(sos, x)


def env_adsr(n: int, a: float, d: float, s: float, r: float) -> np.ndarray:
    """a, d, r en segundos; s nivel. La nota dura n muestras incluyendo release."""
    e = np.full(n, s, dtype=np.float64)
    na, nd, nr = int(a * SR), int(d * SR), int(r * SR)
    na = min(na, n)
    e[:na] = np.linspace(0, 1, na, endpoint=False)
    nd = min(nd, n - na)
    e[na:na + nd] = np.linspace(1, s, nd, endpoint=False)
    nr = min(nr, n)
    e[n - nr:] *= np.linspace(1, 0, nr)
    return e


def add(buf: np.ndarray, start: int, sig: np.ndarray, gain: float = 1.0) -> None:
    if start >= len(buf):
        return
    end = min(len(buf), start + len(sig))
    buf[start:end] += sig[: end - start] * gain


# ---------------------------------------------------------------------------
# Batería
# ---------------------------------------------------------------------------

def kick(power: float = 1.0) -> np.ndarray:
    """Bombo: cuerpo con caída de altura + sub largo + click de ataque."""
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    f = 47 + 140 * np.exp(-t * 32) + 30 * np.exp(-t * 300)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * (np.exp(-t * 6.5) * 0.85 + np.exp(-t * 2.8) * 0.15)
    click = highpass(rng_global.standard_normal(n), 2500) * np.exp(-t * 900) * 0.5
    x = np.tanh((body * 1.25 + click) * 1.7 * power)
    return x * 0.95


def snare() -> np.ndarray:
    """Caja: dos tonos de parche + bordonera (ruido) con cola corta."""
    n = int(0.32 * SR)
    t = np.arange(n) / SR
    tone = (np.sin(2 * np.pi * 182 * t) * 0.7 + np.sin(2 * np.pi * 330 * t) * 0.35) * np.exp(-t * 26)
    wires = bandpass(rng_global.standard_normal(n), 1800, 9500) * (np.exp(-t * 15) * 0.9 + np.exp(-t * 60) * 0.5)
    crack = highpass(rng_global.standard_normal(n), 3000) * np.exp(-t * 500) * 0.6
    return np.tanh((tone + wires + crack) * 1.3) * 0.8


def clap() -> np.ndarray:
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    noise = bandpass(rng_global.standard_normal(n), 900, 5000)
    env = np.exp(-t * 16) * 0.7
    for off in (0.0, 0.009, 0.019, 0.027):
        k = int(off * SR)
        m = int(0.006 * SR)
        env[k:k + m] += np.linspace(1, 0.2, m)
    return noise * env * 0.5


def _metal(n: int) -> np.ndarray:
    """Base metálica de platillo: cuadradas en frecuencias inarmónicas (estilo caja de ritmos)."""
    freqs = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0]
    x = np.zeros(n)
    for fr in freqs:
        x += square(fr * 1.7, n, phase0=rng_global.random())
    return x


def hat(open_: bool = False) -> np.ndarray:
    n = int((0.3 if open_ else 0.06) * SR)
    t = np.arange(n) / SR
    x = highpass(_metal(n) * 0.5 + rng_global.standard_normal(n) * 0.5, 7500, order=4)
    return x * np.exp(-t * (11 if open_ else 75)) * (0.2 if open_ else 0.16)


def ride() -> np.ndarray:
    n = int(0.9 * SR)
    t = np.arange(n) / SR
    x = bandpass(_metal(n), 3000, 12000) * (np.exp(-t * 5) * 0.6 + np.exp(-t * 60) * 0.5)
    return x * 0.09


def tom(freq: float) -> np.ndarray:
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    f = freq * (1 + 0.6 * np.exp(-t * 25))
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)
    return np.tanh(body * 1.5) * 0.7


def crash() -> np.ndarray:
    n = int(1.8 * SR)
    t = np.arange(n) / SR
    noise = highpass(rng_global.standard_normal(n), 4500, order=2)
    return noise * np.exp(-t * 2.2) * 0.35


def impact() -> np.ndarray:
    """Golpe de la transformación: boom grave + ruido."""
    n = int(2.5 * SR)
    t = np.arange(n) / SR
    f = 30 + 90 * np.exp(-t * 6)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6)
    noise = lowpass(rng_global.standard_normal(n), 900) * np.exp(-t * 3) * 0.6
    return np.tanh((boom + noise) * 2.0) * 0.9


def riser(seconds: float) -> np.ndarray:
    n = int(seconds * SR)
    t = np.linspace(0, 1, n)
    noise = rng_global.standard_normal(n)
    # Barrido: varias bandas que van subiendo.
    out = np.zeros(n)
    chunks = 24
    for i in range(chunks):
        a, b = i * n // chunks, (i + 1) * n // chunks
        center = 400 * (2 ** (i / chunks * 4.5))
        seg = bandpass(noise[a:b], center * 0.7, min(center * 1.4, 19000))
        out[a:b] = seg
    tone_f = 110 * 2 ** (t * 3)
    tone = saw(tone_f, n) * 0.25
    return (out * 0.8 + lowpass(tone, 3000)) * (t ** 2) * 0.6


DRUM_PATTERNS = {
    # nivel: (kicks, snares, hats, open hats) en pasos dentro del compás
    0: ([0], [], [0, 4, 8, 12], []),
    1: ([0, 8], [4, 12], [0, 2, 4, 6, 8, 10, 12, 14], []),
    2: ([0, 8, 10], [4, 12], [0, 2, 4, 6, 8, 10, 12, 14, 15], [6]),
    3: ([0, 6, 8, 11], [4, 12], list(range(16)), [2, 10]),
    4: ([0, 3, 6, 8, 10, 14], [4, 12, 15], list(range(16)), [2, 6, 10, 14]),
    5: ([0, 2, 3, 6, 8, 10, 11, 14], [4, 12, 13, 15], list(range(16)), [2, 6, 10, 14]),
}


def stomp() -> np.ndarray:
    """Pisada del gigante: golpe muy grave con temblor."""
    n = int(0.9 * SR)
    t = np.arange(n) / SR
    f = 38 + 60 * np.exp(-t * 14)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.5)
    rumble = lowpass(rng_global.standard_normal(n), 220) * np.exp(-t * 6) * 0.8
    thud = lowpass(rng_global.standard_normal(n), 1200) * np.exp(-t * 40) * 0.5
    return np.tanh((boom + rumble + thud) * 1.8) * 0.8


# ---------------------------------------------------------------------------
# Render
# ---------------------------------------------------------------------------

class Renderer:
    def __init__(self, spec: SongSpec, notes: list[Note]):
        self.spec = spec
        self.notes = notes
        self.step_s = spec.step_ms / 1000.0
        self.total_steps = spec.total_bars * STEPS_PER_BAR
        self.n = int((self.total_steps * self.step_s + 2.0) * SR)

    def s2i(self, step: float) -> int:
        return int(round(step * self.step_s * SR))

    def after_transform(self, step: float) -> bool:
        ts = self.spec.transform_step
        return ts is not None and step >= ts

    def chord_midis(self, bar: int, octave: int) -> list[int]:
        root = self.spec.progression[bar % len(self.spec.progression)]
        at = self.after_transform(bar * STEPS_PER_BAR)
        return [degree_to_midi(self.spec, root + i, octave, at) for i in (0, 2, 4)]

    # Centro del registro de cada voz (MIDI): Kairo barítono, BF un poco más agudo
    # (cerca de la altura natural de sus sílabas). El gigante canta en el mismo registro
    # y la octava grave se la suma voice.sing (capa de abajo + formantes de cuerpo enorme).
    VOICE_CENTER = {"opp": 51, "bf": 57}

    def voice_base(self, side: str) -> int:
        """Octavas (en semitonos) a sumar para que la voz cante en su registro cómodo.

        Solo se puede mover de a octavas (la melodía tiene que seguir en la tonalidad):
        se elige la que deja la mediana de las notas más cerca del centro de esa voz,
        así las sílabas casi no se tienen que estirar de altura.
        """
        mids = sorted(degree_to_midi(self.spec, n.degree, 0, self.after_transform(n.step))
                      for n in self.notes if n.side == side)
        med = mids[len(mids) // 2] if mids else degree_to_midi(self.spec, 0, 0)
        return min((12 * k for k in range(-2, 9)), key=lambda o: abs(med + o - self.VOICE_CENTER[side]))

    def bar_blocks(self):
        bar = 0
        for block in self.spec.blocks:
            for i in range(block.bars):
                yield bar + i, block, i
            bar += block.bars

    # --- instrumental -----------------------------------------------------
    def drum_pattern(self, block: Block, i_in_block: int):
        level = block.level if block.kind == "duel" else 0
        if block.kind == "intro":
            return DRUM_PATTERNS[0] if i_in_block < block.bars - 2 else DRUM_PATTERNS[1]
        if block.kind == "break":
            return ([0], [], [0, 4, 8, 12], []) if not self.spec.transform_step else ([], [], [], [])
        if block.kind == "outro":
            return DRUM_PATTERNS[1] if i_in_block < 2 else ([0], [], [], [])
        return DRUM_PATTERNS[level]

    def hook(self) -> list[tuple[int, int, int]]:
        """Motivo principal (paso, grado relativo a la raíz, duración) de 2 compases."""
        rng = np.random.default_rng(self.spec.seed)
        rhythm = [(0, 3), (3, 3), (6, 2), (8, 2), (10, 2), (12, 4), (16, 3), (19, 3), (22, 2), (24, 8)]
        degs, cur = [], 4
        for _ in rhythm:
            cur = int(np.clip(cur + rng.choice([-2, -1, 1, 2, 0]), 0, 7))
            degs.append(cur)
        degs[-1] = 0 if degs[-2] < 4 else 7  # resolver en la tónica
        return [(st, d, du) for (st, du), d in zip(rhythm, degs)]

    def render_inst(self) -> np.ndarray:
        n_all = self.n
        kick_bus = np.zeros(n_all)
        drums = np.zeros(n_all)
        snare_send = np.zeros(n_all)
        bass = np.zeros(n_all)
        pad_l, pad_r = np.zeros(n_all), np.zeros(n_all)
        arp = np.zeros(n_all)
        lead = np.zeros(n_all)
        fx = np.zeros(n_all)
        kick_times: list[int] = []

        k_sig, sn_sig, cl_sig = kick(), snare(), clap()
        h_sig, oh_sig, rd_sig = hat(False), hat(True), ride()
        toms = [tom(f) for f in (196, 147, 110, 82)]
        bar_steps = STEPS_PER_BAR
        hook = self.hook()

        blocks = list(self.bar_blocks())
        for idx, (bar, block, i_in_block) in enumerate(blocks):
            b0 = bar * bar_steps
            level = block.level if block.kind == "duel" else 0
            last_bar_of_block = i_in_block == block.bars - 1
            next_block = blocks[idx + 1][1] if idx + 1 < len(blocks) else None

            # --- Batería
            kicks, snares, hats_, ohats = self.drum_pattern(block, i_in_block)
            fill = (last_bar_of_block and next_block is not None and next_block.kind == "duel"
                    and next_block is not block)
            for s_ in kicks:
                if fill and s_ >= 12:
                    continue
                add(kick_bus, self.s2i(b0 + s_), k_sig)
                kick_times.append(self.s2i(b0 + s_))
            for s_ in snares:
                if fill and s_ >= 12:
                    continue
                add(drums, self.s2i(b0 + s_), sn_sig)
                add(snare_send, self.s2i(b0 + s_), sn_sig)
                if level >= 3:
                    add(drums, self.s2i(b0 + s_), cl_sig, 0.8)
            for s_ in hats_:
                if level >= 4 and s_ % 4 == 0:
                    add(drums, self.s2i(b0 + s_), rd_sig)
                add(drums, self.s2i(b0 + s_), h_sig, 0.55 + (0.45 if s_ % 4 == 2 else 0.2 if s_ % 2 == 0 else 0.0))
            for s_ in ohats:
                add(drums, self.s2i(b0 + s_), oh_sig)
            if fill:
                # Redoble de toms hacia el próximo duelo.
                for j, s_ in enumerate((12, 13, 14, 15)):
                    add(drums, self.s2i(b0 + s_), toms[j], 0.9)
            elif block.kind == "duel" and last_bar_of_block:
                for s_ in (12, 13, 14, 15):
                    add(drums, self.s2i(b0 + s_), sn_sig, 0.45 + 0.12 * (s_ - 12))
                    add(snare_send, self.s2i(b0 + s_), sn_sig, 0.4)
            if block.kind == "duel" and i_in_block == 0:
                add(drums, self.s2i(b0), crash())

            # --- Bajo (saw + sub, con envolvente de filtro tipo "pluck")
            root_midi = self.chord_midis(bar, 1)[0]
            if block.kind == "outro" and i_in_block >= 2:
                bass_steps = [0]
            elif block.kind in ("intro", "break"):
                bass_steps = [0] if block.kind == "intro" else []
            elif level <= 1:
                bass_steps = [0, 4, 8, 12]
            elif level == 2:
                bass_steps = [0, 2, 4, 6, 8, 10, 12, 14]
            else:
                bass_steps = list(range(16)) if level >= 4 else [0, 2, 3, 4, 6, 8, 10, 11, 12, 14]
            for j, s_ in enumerate(bass_steps):
                octv = 12 if (level >= 2 and s_ % 4 == 2 and j % 2 == 1) else 0
                if level >= 5 and s_ % 4 == 3:
                    octv = 7  # quinta: línea de bajo más agresiva
                dur_steps = 1 if level >= 3 else 2 if level == 2 else 4
                n = self.s2i(dur_steps) + int(0.03 * SR)
                f = midi_hz(root_midi + octv)
                raw = saw(f, n) * 0.55 + saw(f * 1.004, n) * 0.35
                bright = lowpass(raw, 2400)
                dark = lowpass(raw, 420)
                fenv = np.exp(-np.arange(n) / SR * 22)
                sig = dark + (bright - dark) * fenv
                sig += np.sin(2 * np.pi * f * np.arange(n) / SR) * 0.45  # sub (misma nota, nunca por debajo de ~35 Hz)
                sig *= env_adsr(n, 0.003, 0.1, 0.7, 0.025)
                add(bass, self.s2i(b0 + s_), sig, 0.5)

            # --- Pad supersaw (acorde de todo el compás)
            if not (block.kind == "break" and self.spec.transform_step):
                chord = self.chord_midis(bar, 3)
                n = self.s2i(bar_steps) + int(0.3 * SR)
                st = self.s2i(b0)
                m_ = max(0, min(n, n_all - st))
                pe = env_adsr(n, 0.06, 0.35, 0.75, 0.3)
                for m in chord + [chord[0] + 12]:
                    f = midi_hz(m)
                    for det, pan in ((-0.14, 0.0), (-0.06, 0.25), (0.0, 0.5), (0.06, 0.75), (0.14, 1.0)):
                        sig = saw(f * 2 ** (det / 12), n, phase0=rng_global.random()) * pe * 0.085
                        pad_l[st:st + m_] += sig[:m_] * np.cos(pan * np.pi / 2)
                        pad_r[st:st + m_] += sig[:m_] * np.sin(pan * np.pi / 2)

            # --- Arpegio pluck en las partes intensas
            if block.kind == "duel" and level >= 3:
                chord = self.chord_midis(bar, 4)
                seq = chord + [chord[1] + 12, chord[2] + 12, chord[1] + 12]
                for s_ in range(16):
                    if level == 3 and s_ % 2:
                        continue
                    m = seq[s_ % len(seq)]
                    n = int(self.step_s * SR * 1.6)
                    raw = saw(midi_hz(m), n) * 0.6 + square(midi_hz(m) * 1.002, n) * 0.4
                    fenv = np.exp(-np.arange(n) / SR * 30)
                    sig = lowpass(raw, 900) + (lowpass(raw, 6000) - lowpass(raw, 900)) * fenv
                    sig *= env_adsr(n, 0.002, 0.08, 0.3, 0.05)
                    add(arp, self.s2i(b0 + s_), sig, 0.075)

            # --- Melodía principal en intro, break (sin transformación) y outro
            hook_here = (block.kind == "intro" and i_in_block >= block.bars - 2) or \
                        (block.kind == "outro" and i_in_block < 2) or \
                        (block.kind == "break" and not self.spec.transform_step)
            if hook_here:
                half = (i_in_block % 2) * bar_steps
                root_deg = self.spec.progression[bar % len(self.spec.progression)]
                for st_, d, du in hook:
                    if not (half <= st_ < half + bar_steps):
                        continue
                    m = degree_to_midi(self.spec, root_deg + d, 4, self.after_transform(b0))
                    n = self.s2i(du) + int(0.08 * SR)
                    tt = np.arange(n) / SR
                    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * tt) * np.clip(tt * 4 - 0.5, 0, 1)
                    f = midi_hz(m) * vib
                    raw = saw(f, n) * 0.5 + saw(f * 1.006, n) * 0.5 + square(f / 2, n) * 0.25
                    sig = lowpass(raw, 3800) * env_adsr(n, 0.01, 0.15, 0.7, 0.08)
                    add(lead, self.s2i(b0 + st_ - half), sig, 0.16)

        # --- Gigante: pisadas (cada 2 tiempos, igual que el temblor de pantalla) y coro grave
        ts = self.spec.transform_step
        giant = np.zeros(n_all)
        if ts is not None and self.spec.giant_scale:
            st_sig = stomp()
            for bar, block, i_in_block in blocks:
                b0 = bar * bar_steps
                if b0 < ts or block.kind not in ("duel", "break"):
                    continue
                for s_ in (0, 8):
                    if b0 + s_ >= ts:
                        add(giant, self.s2i(b0 + s_), st_sig, 0.7)
                if block.kind == "duel":
                    # Coro/metal grave: el acorde una octava abajo, con mucho cuerpo.
                    chord = self.chord_midis(bar, 2)
                    n = self.s2i(bar_steps) + int(0.2 * SR)
                    e_ = env_adsr(n, 0.12, 0.3, 0.8, 0.2)
                    for m in chord:
                        f = midi_hz(m)
                        sig = (saw(f, n) + saw(f * 1.008, n) + saw(f * 0.993, n)) * e_
                        add(giant, self.s2i(b0), lowpass(sig, 1400), 0.05)

        # --- Transformación: tensión + golpe
        if ts is not None:
            rise_steps = 2 * bar_steps
            r = riser(rise_steps * self.step_s)
            add(fx, self.s2i(ts - rise_steps), r, 0.8)
            add(fx, self.s2i(ts), impact(), 1.0)
            add(drums, self.s2i(ts), crash())
            n = self.s2i(2 * bar_steps)
            f = midi_hz(self.chord_midis(ts // bar_steps, 1)[0])
            sig = lowpass(saw(f, n) + saw(f * 1.005, n), 500) * env_adsr(n, 0.01, 0.5, 0.6, 0.6)
            add(bass, self.s2i(ts), sig, 0.45)

        # --- Mezcla
        duck = sidechain(n_all, kick_times, depth=0.55, release=0.14)
        bass = lowpass(bass, 1800) * duck
        pad_l = highpass(lowpass(pad_l, 5000), 180) * duck
        pad_r = highpass(lowpass(pad_r, 5000), 180) * duck
        sn_l, sn_r = room_reverb(snare_send, 1.1)
        ld_l, ld_r = room_reverb(lead, 1.6)
        pd_l, pd_r = room_reverb((pad_l + pad_r) * 0.5, 2.0)
        # Delay ping-pong del arpegio (corchea con puntillo).
        dly = int(self.step_s * 3 * SR)
        arp_l, arp_r = arp.copy(), arp.copy()
        arp_r[dly:] += arp[:-dly] * 0.45
        arp_l[2 * dly:] += arp[:-2 * dly] * 0.25

        mono = kick_bus * 0.62 + drums * 0.85 + bass * 0.62 + fx + giant * duck
        left = mono + pad_l + arp_l + lead + sn_l * 0.18 + ld_l * 0.22 + pd_l * 0.25
        right = mono + pad_r + arp_r + lead + sn_r * 0.18 + ld_r * 0.22 + pd_r * 0.25
        out = np.stack([highpass(left, 32), highpass(right, 32)], axis=1)
        return loudness(master(out, peak=0.8), target_lufs=-13.5, ceiling=0.88)

    # --- voces --------------------------------------------------------------
    def voice_form(self, side: str, note: Note) -> str:
        if side != "opp" or note.kind not in ("kairo-awakened", "kairo-demon"):
            return "normal"
        return "giant" if self.spec.giant_scale and self.after_transform(note.step) else "awakened"

    def _voice_layer(self, side: str, take_shift: int) -> np.ndarray:
        buf = np.zeros(self.n)
        notes = sorted((n for n in self.notes if n.side == side), key=lambda n: n.step)
        base = self.voice_base(side)
        prev_end, prev_midi = None, None
        placed: list[tuple[int, np.ndarray]] = []
        for i, (cur, nxt) in enumerate(zip(notes, notes[1:] + [None])):
            gap = (nxt.step - cur.step) if nxt else 4
            if cur.length_steps:
                dur_steps = cur.length_steps + 1
            else:
                # Las notas cortas suenan hasta la siguiente (como mucho 2 pasos): sin cortes secos.
                dur_steps = min(gap, 2) * 0.95
            seconds = round(dur_steps * self.step_s, 2)
            midi = degree_to_midi(self.spec, cur.degree, 0, self.after_transform(cur.step)) + base
            form = self.voice_form(side, cur)
            # Ligado si la anterior termina pegada a esta (portamento desde su altura).
            legato = prev_end is not None and cur.step - prev_end <= 1
            take = (i + cur.step // 16 + take_shift) % 2
            sig, onset = voice.sing(side, cur.lane, take, midi, seconds,
                                    prev_midi if legato else None, form, seed=i * 2 + take_shift)
            # La vocal cae justo en el tiempo (la consonante, apenas antes).
            start = self.s2i(cur.step) - onset - int(0.004 * SR)
            gain = 1.0 if cur.step % 4 == 0 else 0.9
            placed.append((start, sig * gain))
            prev_end = cur.step + (cur.length_steps or dur_steps)
            prev_midi = midi
        # Voz monofónica: cada nota se apaga (fundido de 12 ms) cuando arranca la siguiente.
        for j, (start, sig) in enumerate(placed):
            sig = sig.copy()
            if j + 1 < len(placed):
                room = placed[j + 1][0] - start + int(0.012 * SR)
                if 0 < room < len(sig):
                    f = min(room, int(0.012 * SR))
                    sig = sig[:room]
                    sig[room - f:] *= np.linspace(1, 0, f)
            if start < 0:
                sig, start = sig[-start:], 0
            add(buf, start, sig)
        return buf

    def render_voice(self, side: str) -> np.ndarray:
        main = self._voice_layer(side, 0)
        # Doble: la otra toma de cada sílaba, muy baja y abierta a los costados (da cuerpo).
        double = self._voice_layer(side, 1)
        hp = 90 if side == "opp" else 130
        main, double = highpass(main, hp), highpass(double, hp)

        def tone(x: np.ndarray) -> np.ndarray:
            # Menos barro (250-450 Hz), más presencia (2.5-5 kHz).
            return x - 0.22 * bandpass(x, 250, 450) + 0.28 * bandpass(x, 2500, 5000)

        main = compress(tone(main), threshold=0.3, ratio=3.5)
        double = tone(double) / (np.abs(double).max() + 1e-9)
        d1, d2 = int(0.014 * SR), int(0.022 * SR)
        dl = np.concatenate([np.zeros(d1), double[:-d1]]) * 0.16
        dr = np.concatenate([np.zeros(d2), double[:-d2]]) * 0.16
        # Eco a tiempo (corchea con puntillo) filtrado + reverb larga, de fondo.
        dly = int(self.step_s * 3 * SR)
        echo = np.zeros(self.n)
        src = bandpass(main, 400, 3500)
        for k_, g in ((1, 0.30), (2, 0.15), (3, 0.07)):
            echo[k_ * dly:] += src[: self.n - k_ * dly] * g
        wet_l, wet_r = room_reverb(main, 1.5)
        left = main + dl + wet_l * 0.13 + echo * 0.10
        right = main + dr + wet_r * 0.13 + np.roll(echo, int(0.011 * SR)) * 0.10
        out = np.stack([left, right], axis=1)
        return loudness(master(out, peak=0.72), target_lufs=-12.0, ceiling=0.9)


def sidechain(n: int, times: list[int], depth: float, release: float) -> np.ndarray:
    """Ganancia que se hunde con cada bombo y vuelve (el "bombeo" típico)."""
    g = np.ones(n)
    rel = int(release * 4 * SR)
    curve = 1 - depth * np.exp(-np.arange(rel) / (release * SR))
    for t0 in times:
        e = min(n, t0 + rel)
        g[t0:e] = np.minimum(g[t0:e], curve[: e - t0])
    return g


def compress(x: np.ndarray, threshold: float = 0.35, ratio: float = 3.0) -> np.ndarray:
    """Compresor simple con seguimiento de envolvente (ataque 5 ms, release 80 ms)."""
    x = x / (np.abs(x).max() + 1e-9)
    env = np.abs(x)
    a_att, a_rel = np.exp(-1 / (0.005 * SR)), np.exp(-1 / (0.08 * SR))
    from scipy.signal import lfilter
    # Aproximación rápida: envolvente con release (filtro de un polo) y máximo con la señal.
    smooth = lfilter([1 - a_rel], [1, -a_rel], env)
    smooth = np.maximum(smooth, lfilter([1 - a_att], [1, -a_att], env))
    gain = np.ones_like(smooth)
    over = smooth > threshold
    gain[over] = (threshold + (smooth[over] - threshold) / ratio) / smooth[over]
    return x * gain


def room_reverb(x: np.ndarray, seconds: float = 0.9) -> tuple[np.ndarray, np.ndarray]:
    """Reverb corta de sala (respuesta al impulso sintética, distinta por canal)."""
    from scipy.signal import fftconvolve
    rng = np.random.default_rng(11)
    n = int(seconds * SR)
    t = np.arange(n) / SR
    outs = []
    for _ in range(2):
        ir = rng.standard_normal(n) * np.exp(-t * 6.5)
        ir = lowpass(ir, 5500)
        ir[: int(0.012 * SR)] = 0  # pre-delay
        ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
        outs.append(fftconvolve(x, ir)[: len(x)])
    return outs[0], outs[1]


def master(x: np.ndarray, peak: float) -> np.ndarray:
    """Compresión de bus suave + limitador por saturación y normalización de pico."""
    x = x / (np.abs(x).max() + 1e-9)
    mono = np.abs(x).max(axis=1) if x.ndim == 2 else np.abs(x)
    from scipy.signal import lfilter
    a = np.exp(-1 / (0.12 * SR))
    env = lfilter([1 - a], [1, -a], mono)
    gain = 1 / (1 + 1.2 * np.clip(env - 0.25, 0, None))
    x = x * (gain[:, None] if x.ndim == 2 else gain)
    x = x / (np.abs(x).max() + 1e-9)
    x = np.tanh(x * 1.4) / np.tanh(1.4)
    return (x / (np.abs(x).max() + 1e-9) * peak).astype(np.float32)


def loudness(x: np.ndarray, target_lufs: float, ceiling: float) -> np.ndarray:
    """Lleva el archivo a una sonoridad percibida fija (LUFS) sin pasar el techo de pico."""
    import pyloudnorm as pyln

    cur = pyln.Meter(SR).integrated_loudness(x.astype(np.float64))
    x = x * 10 ** ((target_lufs - cur) / 20)
    # Limitador suave solo por encima del 80% del techo.
    knee = ceiling * 0.8
    a = np.abs(x)
    over = a > knee
    x[over] = np.sign(x[over]) * (knee + (ceiling - knee) * np.tanh((a[over] - knee) / (ceiling - knee)))
    return x.astype(np.float32)


def write_ogg(path: Path, audio: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    proc = subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
         "-c:a", "libvorbis", "-q:a", "5", str(path)],
        input=np.ascontiguousarray(audio, dtype=np.float32).tobytes(),
        capture_output=True,
    )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.decode())
