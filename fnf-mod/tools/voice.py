"""Voces cantadas: sílabas reales (voice_bank/) re-sintetizadas nota por nota con WORLD.

WORLD separa cada sílaba en altura (f0), envolvente espectral (el timbre/las formantes)
y aperiodicidad (el soplido). Así se puede:
- cantar cada nota exactamente afinada, con subida corta al atacar, portamento desde
  la nota anterior cuando van ligadas y vibrato solo en las notas largas;
- estirar SOLO la vocal (la consonante queda igual) para que dure lo que dura la nota;
- mover las formantes poco y a propósito (más joven para BF, más grande para el
  gigante) en vez de que se corran solas con la altura (voz de ardilla);
- bajar el soplido de la vocal para que suene cantada y no hablada.

`sing` devuelve también dónde empieza la vocal: quien mezcla la pone justo en el tiempo
de la nota (la consonante cae un poco antes, como canta una persona).
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import numpy as np
import pyworld as pw
import soundfile as sf
from scipy.signal import resample_poly

SR = 44100
BANK = Path(__file__).resolve().parent / "voice_bank"
TAKES = 2
FP = 5.0  # ms por cuadro de análisis
ATTACK_FRAMES = 6  # primeros 30 ms de la vocal: el ataque se deja como está


def midi_hz(m: float) -> float:
    return 440.0 * 2 ** ((m - 69) / 12)


def hz_midi(f: float) -> float:
    return 69 + 12 * np.log2(f / 440.0)


@dataclass(frozen=True)
class Syllable:
    fs: int
    f0: np.ndarray
    sp: np.ndarray
    ap: np.ndarray
    von: int  # primer cuadro con voz
    voff: int  # último cuadro con voz
    natural_midi: float  # altura media de la sílaba tal como se dijo
    attack: int  # cuadro donde la sílaba "suena" (la energía llega a la mitad del pico): va en el tiempo


@lru_cache(maxsize=None)
def syllable(side: str, lane: int, take: int) -> Syllable:
    audio, fs = sf.read(BANK / f"{side}_{lane}_{take % TAKES}.wav", dtype="float64")
    # Recorte: desde un poco antes del sonido hasta un poco después.
    env = np.convolve(np.abs(audio), np.ones(240) / 240, mode="same")
    thr = env.max() * 10 ** (-30 / 20)
    on = max(0, int(np.argmax(env > thr)) - int(0.01 * fs))
    off = min(len(audio), len(audio) - int(np.argmax(env[::-1] > thr)) + int(0.03 * fs))
    x = np.ascontiguousarray(audio[on:off])
    f0, t = pw.harvest(x, fs, f0_floor=65, f0_ceil=500, frame_period=FP)
    sp = pw.cheaptrick(x, f0, t, fs)
    ap = pw.d4c(x, f0, t, fs)
    voiced = np.nonzero(f0 > 0)[0]
    von, voff = int(voiced[0]), int(voiced[-1])
    # Altura "natural": mediana del tramo con voz.
    nat = float(hz_midi(np.median(f0[voiced])))
    hop = int(fs * FP / 1000)
    rms = np.array([np.sqrt(np.mean(x[i * hop:(i + 1) * hop] ** 2)) for i in range(len(f0))])
    attack = int(np.argmax(rms > 0.5 * rms.max()))
    return Syllable(fs, f0, sp, ap, von, voff, nat, max(attack, von))


def _warp_formants(sp: np.ndarray, ratio: float) -> np.ndarray:
    """Corre la envolvente espectral en frecuencia (ratio > 1 = formantes más agudas)."""
    if abs(ratio - 1) < 1e-3:
        return sp
    k = np.arange(sp.shape[1])
    src = np.clip(k / ratio, 0, sp.shape[1] - 1)
    i0 = np.floor(src).astype(int)
    i1 = np.minimum(i0 + 1, sp.shape[1] - 1)
    w = src - i0
    return sp[:, i0] * (1 - w) + sp[:, i1] * w


def _timeline(s: Syllable, frames: int) -> np.ndarray:
    """Qué cuadro original usar en cada cuadro de salida: consonante y ataque tal cual,
    vocal estirada (o comprimida) para llenar la nota, y un final corto natural."""
    head = np.arange(0, min(s.attack + ATTACK_FRAMES, s.voff))
    body_a, body_b = head[-1] + 1, max(head[-1] + 2, s.voff - 3)
    tail = np.arange(body_b, min(len(s.f0), s.voff + 5))
    n_body = max(2, frames - len(head) - len(tail))
    body = np.linspace(body_a, body_b - 1, n_body)
    idx = np.concatenate([head, body, tail]).astype(float)
    return idx[:max(frames, len(head) + 2)]


def _interp_frames(m: np.ndarray, idx: np.ndarray) -> np.ndarray:
    i0 = np.floor(idx).astype(int)
    i1 = np.minimum(i0 + 1, len(m) - 1)
    w = (idx - i0)[:, None]
    return m[i0] * (1 - w) + m[i1] * w


@lru_cache(maxsize=8192)
def sing(side: str, lane: int, take: int, midi: int, seconds: float,
         prev_midi: int | None = None, form: str = "normal", seed: int = 0) -> tuple[np.ndarray, int]:
    """Una nota cantada (mono, 44.1 kHz). Devuelve (audio, muestra donde empieza la vocal).

    form: "normal", "awakened" (Kairo despertado/demonio) o "giant" (el gigante).
    """
    s = syllable(side, lane, take)
    frames = int(round(max(seconds, 0.1) * 1000 / FP)) + s.attack
    idx = _timeline(s, frames)
    n = len(idx)
    sp = _interp_frames(s.sp, idx)
    ap = _interp_frames(s.ap, idx)
    voiced = _interp_frames(s.f0[:, None], idx)[:, 0] > 0
    # El ataque/vocal siempre con voz desde von (la interpolación puede dejar huecos).
    v_start = int(np.argmax(idx >= s.von))
    voiced[v_start:] = True
    v_end = n

    # --- altura
    t = (np.arange(n) - v_start) * FP / 1000  # segundos desde que empieza la vocal
    target = float(midi)
    rng = np.random.default_rng(seed)
    if prev_midi is not None and prev_midi != midi:
        # Ligado: viene deslizándose desde la nota anterior (60 ms, curva suave).
        g = np.clip(t / 0.06, 0, 1)
        start = prev_midi + (target - prev_midi) * 0.15
        semis = start + (target - start) * (1 - (1 - g) ** 3)
    else:
        # Ataque: entra apenas por debajo y se acomoda en 45 ms.
        semis = target - 0.6 * np.exp(-np.clip(t, 0, None) / 0.018)
    dur = seconds
    if dur > 0.32:
        # Vibrato solo en notas largas, que aparece de a poco.
        depth = np.clip((t - 0.22) / 0.25, 0, 1) * 0.22
        semis = semis + depth * np.sin(2 * np.pi * 5.3 * t + rng.uniform(0, 6.28))
    # Pequeña deriva lenta (una persona nunca está 100% clavada).
    drift = np.cumsum(rng.standard_normal(n)) * 0.004
    drift -= np.linspace(drift[0], drift[-1], n)
    semis = semis + np.clip(drift, -0.06, 0.06)
    f0 = np.where(voiced, 440.0 * 2 ** ((semis - 69) / 12), 0.0)

    # --- timbre
    shift = target - s.natural_midi
    fratio = 2 ** (shift * 0.18 / 12)  # las formantes acompañan muy poco a la altura
    if side == "bf":
        fratio *= 0.94  # BF: la sílaba es de voz aguda; un poco más de cuerpo para que suene a pibe
    if form == "giant":
        fratio *= 0.86  # cuerpo enorme
    elif form == "awakened":
        fratio *= 0.95
    sp = _warp_formants(sp, fratio)
    # Menos soplido en la vocal (suena cantada); la consonante queda igual.
    vow = np.zeros(n, dtype=bool)
    vow[v_start:v_end] = True
    breath = 0.5 if form == "normal" else 0.65
    ap = np.where(vow[:, None], ap * breath, ap)
    ap = np.clip(ap, 0.0, 1.0)

    y = pw.synthesize(np.ascontiguousarray(f0), np.ascontiguousarray(sp), np.ascontiguousarray(ap), s.fs, FP)
    y = resample_poly(y, SR, s.fs)
    onset = int(int(np.argmax(idx >= s.attack)) * FP / 1000 * SR)

    if form in ("awakened", "giant"):
        # Una octava abajo por debajo de la voz: más peso, sin romperla.
        f0_low = np.where(voiced, f0 / 2, 0.0)
        sp_low = _warp_formants(sp, 0.9)
        low = pw.synthesize(np.ascontiguousarray(f0_low), np.ascontiguousarray(sp_low), np.ascontiguousarray(ap), s.fs, FP)
        low = resample_poly(low, SR, s.fs)[: len(y)]
        y = y[: len(low)] + (0.42 if form == "giant" else 0.3) * low
        # Saturación suave: le da garra sin ensuciar la nota.
        y = np.tanh(y / (np.abs(y).max() + 1e-9) * 1.15) / np.tanh(1.15)

    # Nivel parejo: se normaliza por la energía de la vocal, no por el pico de la consonante.
    vow_part = y[onset: onset + int(0.12 * SR)]
    rms = np.sqrt(np.mean(vow_part ** 2)) if len(vow_part) else np.sqrt(np.mean(y ** 2))
    y = y / (rms + 1e-9) * 0.18
    # Bordes sin clicks.
    a = min(len(y), int(0.004 * SR))
    y[:a] *= np.linspace(0, 1, a)
    r = min(len(y), int(0.03 * SR))
    y[-r:] *= np.linspace(1, 0, r) ** 1.5
    return y.astype(np.float64), onset
