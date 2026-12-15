"""Sintetizador: genera Inst, Voices-bf y Voices-kairo a partir de la canción.

Las voces se construyen nota por nota desde la chart (difícil), así que siempre
quedan sincronizadas con lo que se ve en pantalla. Síntesis aditiva con formantes
para que suenen a "sílabas" cantadas, como en FNF.
"""

from __future__ import annotations

import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

from songs import STEPS_PER_BAR, Note, SongSpec, degree_to_midi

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
    n = int(0.42 * SR)
    t = np.arange(n) / SR
    f = 45 + 115 * np.exp(-t * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t * 7.5)
    click = rng_global.standard_normal(n) * np.exp(-t * 400) * 0.25
    return np.tanh((body + click) * 1.6 * power) * 0.9


def snare() -> np.ndarray:
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    noise = bandpass(rng_global.standard_normal(n), 1200, 7500) * np.exp(-t * 18)
    tone = np.sin(2 * np.pi * 185 * t) * np.exp(-t * 30) * 0.6
    return (noise * 0.9 + tone) * 0.75


def clap() -> np.ndarray:
    n = int(0.22 * SR)
    t = np.arange(n) / SR
    noise = bandpass(rng_global.standard_normal(n), 900, 4000)
    env = np.exp(-t * 22)
    for off in (0.0, 0.011, 0.022):
        k = int(off * SR)
        env[k:k + int(0.004 * SR)] += 0.8
    return noise * env * 0.45


def hat(open_: bool = False) -> np.ndarray:
    n = int((0.22 if open_ else 0.05) * SR)
    t = np.arange(n) / SR
    noise = highpass(rng_global.standard_normal(n), 7000, order=4)
    return noise * np.exp(-t * (14 if open_ else 90)) * (0.28 if open_ else 0.22)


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
}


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

    def bar_blocks(self):
        bar = 0
        for block in self.spec.blocks:
            for i in range(block.bars):
                yield bar + i, block, i
            bar += block.bars

    # --- instrumental -----------------------------------------------------
    def render_inst(self) -> np.ndarray:
        drums = np.zeros(self.n)
        bass = np.zeros(self.n)
        pad_l = np.zeros(self.n)
        pad_r = np.zeros(self.n)
        arp = np.zeros(self.n)
        fx = np.zeros(self.n)

        k_sig, sn_sig, cl_sig = kick(), snare(), clap()
        h_sig, oh_sig = hat(False), hat(True)
        bar_steps = STEPS_PER_BAR

        for bar, block, i_in_block in self.bar_blocks():
            b0 = bar * bar_steps
            level = block.level if block.kind == "duel" else 0
            last_bar_of_block = i_in_block == block.bars - 1

            # Batería
            if block.kind == "intro":
                pat = DRUM_PATTERNS[0] if i_in_block < block.bars - 2 else DRUM_PATTERNS[1]
            elif block.kind == "break":
                pat = ([0], [], [0, 4, 8, 12], []) if not self.spec.transform_step else ([], [], [], [])
            elif block.kind == "outro":
                pat = DRUM_PATTERNS[1] if i_in_block < 2 else ([0], [], [], [])
            else:
                pat = DRUM_PATTERNS[level]
            kicks, snares, hats_, ohats = pat
            for s in kicks:
                add(drums, self.s2i(b0 + s), k_sig)
            for s in snares:
                add(drums, self.s2i(b0 + s), sn_sig)
                if level >= 3:
                    add(drums, self.s2i(b0 + s), cl_sig)
            for s in hats_:
                add(drums, self.s2i(b0 + s), h_sig, 0.7 if s % 2 else 1.0)
            for s in ohats:
                add(drums, self.s2i(b0 + s), oh_sig)
            # Redoble al final de cada bloque de duelo.
            if block.kind == "duel" and last_bar_of_block:
                for s in (12, 13, 14, 15):
                    add(drums, self.s2i(b0 + s), sn_sig, 0.5 + 0.12 * (s - 12))
            if block.kind == "duel" and i_in_block == 0:
                add(drums, self.s2i(b0), crash())

            # Bajo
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
                bass_steps = list(range(0, 16, 1)) if level == 4 else [0, 2, 3, 4, 6, 8, 10, 11, 12, 14]
            for j, s in enumerate(bass_steps):
                octv = 12 if (level >= 2 and s % 4 == 2 and j % 2 == 1) else 0
                dur_steps = 1 if level >= 3 else 2 if level == 2 else 4
                n = self.s2i(dur_steps) + int(0.03 * SR)
                f = midi_hz(root_midi + octv)
                sig = saw(f, n) * 0.6 + square(f / 2, n) * 0.4
                sig *= env_adsr(n, 0.004, 0.12, 0.55, 0.03)
                add(bass, self.s2i(b0 + s), sig, 0.55)

            # Pad de acordes (todo el compás)
            if not (block.kind == "break" and self.spec.transform_step):
                chord = self.chord_midis(bar, 3)
                n = self.s2i(bar_steps) + int(0.25 * SR)
                for m in chord:
                    f = midi_hz(m)
                    for det, side in ((-0.09, "l"), (0.0, "c"), (0.09, "r")):
                        fd = f * 2 ** (det / 12)
                        sig = saw(fd, n, phase0=rng_global.random()) * env_adsr(n, 0.08, 0.3, 0.7, 0.25)
                        if side in ("l", "c"):
                            pad_l[self.s2i(b0): self.s2i(b0) + n] += sig[: max(0, min(n, self.n - self.s2i(b0)))] * 0.11
                        if side in ("r", "c"):
                            pad_r[self.s2i(b0): self.s2i(b0) + n] += sig[: max(0, min(n, self.n - self.s2i(b0)))] * 0.11

            # Arpegio en las partes intensas
            if block.kind == "duel" and level >= 3:
                chord = self.chord_midis(bar, 4)
                seq = chord + [chord[1] + 12]
                for s in range(16):
                    if level == 3 and s % 2:
                        continue
                    m = seq[s % len(seq)]
                    n = int(self.step_s * SR * 0.9)
                    sig = square(midi_hz(m), n) * env_adsr(n, 0.002, 0.06, 0.25, 0.02)
                    add(arp, self.s2i(b0 + s), sig, 0.09)

        # Transformación: tensión + golpe
        ts = self.spec.transform_step
        if ts is not None:
            rise_steps = 2 * bar_steps
            r = riser(rise_steps * self.step_s)
            add(fx, self.s2i(ts - rise_steps), r, 0.8)
            add(fx, self.s2i(ts), impact(), 1.0)
            add(drums, self.s2i(ts), crash())
            # Pulso de ki: bajo sostenido en los 2 compases posteriores.
            n = self.s2i(2 * bar_steps)
            f = midi_hz(self.chord_midis(ts // bar_steps, 1)[0])
            sig = lowpass(saw(f, n) + saw(f * 1.005, n), 500) * env_adsr(n, 0.01, 0.5, 0.6, 0.6)
            add(bass, self.s2i(ts), sig, 0.45)

        bass = lowpass(bass, 1100)
        pad_l = lowpass(pad_l, 2600)
        pad_r = lowpass(pad_r, 2600)
        arp = lowpass(arp, 5000)

        mono = drums * 0.85 + bass * 0.9 + arp + fx
        left = mono + pad_l
        right = mono + pad_r
        # Pequeño delay estéreo en el arpegio para dar amplitud.
        d = int(0.012 * SR)
        right[d:] += arp[:-d] * 0.6
        out = np.stack([left, right], axis=1)
        return master(out, peak=0.8)

    # --- voces --------------------------------------------------------------
    def render_voice(self, side: str) -> np.ndarray:
        buf = np.zeros(self.n)
        side_notes = sorted((n for n in self.notes if n.side == side), key=lambda n: n.step)
        for cur, nxt in zip(side_notes, side_notes[1:] + [None]):
            if cur.length_steps:
                dur_steps = cur.length_steps + 1
            else:
                gap = (nxt.step - cur.step) if nxt else 4
                dur_steps = min(gap, 2) * 0.9
            at = self.after_transform(cur.step)
            octave = 4 if side == "bf" else 3
            midi = degree_to_midi(self.spec, cur.degree, octave, at)
            sig = sing(midi, dur_steps * self.step_s, cur.lane, side, awakened=(cur.kind == "kairo-awakened"))
            add(buf, self.s2i(cur.step), sig)
        buf = highpass(buf, 90)
        out = np.stack([buf, buf], axis=1)
        return master(out, peak=0.7)


# Vocales por carril (cada dirección "dice" una sílaba distinta).
VOWELS = {
    "a": [(730, 90, 1.0), (1090, 110, 0.5), (2440, 170, 0.25)],
    "o": [(570, 80, 1.0), (840, 100, 0.55), (2410, 170, 0.15)],
    "u": [(300, 70, 1.0), (870, 100, 0.3), (2240, 170, 0.1)],
    "e": [(530, 80, 1.0), (1840, 120, 0.5), (2480, 170, 0.3)],
    "i": [(270, 70, 1.0), (2290, 130, 0.45), (3010, 180, 0.35)],
}
LANE_VOWELS = {"bf": ["a", "o", "e", "i"], "opp": ["a", "o", "u", "e"]}


def sing(midi: int, seconds: float, lane: int, side: str, awakened: bool = False) -> np.ndarray:
    seconds = max(seconds, 0.09)
    rel = 0.05
    n = int((seconds + rel) * SR)
    t = np.arange(n) / SR
    f0 = midi_hz(midi)
    # Entrada desde un poco abajo + vibrato en notas largas.
    scoop = -0.9 * np.exp(-t * 45)
    vib_depth = np.clip((t - 0.15) * 2.5, 0, 1) * 0.3
    vib = vib_depth * np.sin(2 * np.pi * 5.6 * t)
    f = f0 * 2 ** ((scoop + vib) / 12)
    phase = 2 * np.pi * np.cumsum(f) / SR

    formants = VOWELS[LANE_VOWELS[side][lane]]
    shift = 1.18 if side == "bf" else 0.95
    sig = np.zeros(n)
    kmax = int(7000 / f0)
    for k in range(1, max(kmax, 2) + 1):
        fk = k * f0
        amp = 0.02
        for F, bw, g in formants:
            F *= shift
            amp += g / (1 + ((fk - F) / (bw / 2)) ** 2)
        amp *= 1 / k ** 0.6
        sig += amp * np.sin(k * phase)
    # Consonante corta al inicio ("t"/"p").
    cons_n = int(0.018 * SR)
    noise = bandpass(rng_global.standard_normal(cons_n), 2000, 6000)
    sig[:cons_n] += noise * np.linspace(1, 0, cons_n) * 0.35 * np.max(np.abs(sig[: cons_n * 3]) + 1e-9)

    env = env_adsr(n, 0.008, 0.08, 0.85, rel)
    sig *= env
    if side == "opp":
        # Voz más grave y con algo de "grano".
        sub = np.sin(phase / 2) * 0.25 * env
        sig = sig + sub
        if awakened:
            sig = np.tanh(sig / (np.max(np.abs(sig)) + 1e-9) * 2.4) * np.max(np.abs(sig))
            trem = 1 + 0.18 * np.sin(2 * np.pi * 32 * t)
            sig *= trem
    peak = np.max(np.abs(sig)) + 1e-9
    return sig / peak * 0.7


def master(x: np.ndarray, peak: float) -> np.ndarray:
    # Compresión suave y normalización de pico.
    x = x / (np.max(np.abs(x)) + 1e-9)
    x = np.tanh(x * 1.3) / np.tanh(1.3)
    return (x / (np.max(np.abs(x)) + 1e-9) * peak).astype(np.float32)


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
