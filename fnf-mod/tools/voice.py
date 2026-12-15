"""Voces cantadas: sílabas reales (voice_bank/) afinadas a cada nota con PSOLA (Praat).

Cada nota de la chart se convierte en la sílaba de su carril, estirada o recortada
a la duración de la nota y afinada a su altura, con subida inicial, vibrato en las
notas largas y caída suave al final, como hace un cantante.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

import numpy as np
import parselmouth
import soundfile as sf
from parselmouth.praat import call
from scipy.signal import resample_poly

SR = 44100
BANK = Path(__file__).resolve().parent / "voice_bank"
TAKES = 2


def midi_hz(m: float) -> float:
    return 440.0 * 2 ** ((m - 69) / 12)


@lru_cache(maxsize=None)
def _syllable(side: str, lane: int, take: int) -> tuple[np.ndarray, int, float, float]:
    """Sílaba recortada a la parte con voz. Devuelve (audio, sr, inicio de vocal, fin)."""
    audio, sr = sf.read(BANK / f"{side}_{lane}_{take}.wav", dtype="float64")
    snd = parselmouth.Sound(audio, sampling_frequency=sr)
    it = snd.to_intensity(minimum_pitch=75)
    vals, ts = it.values[0], it.xs()
    thr = vals.max() - 28
    on = ts[int(np.argmax(vals > thr))]
    off = ts[len(vals) - 1 - int(np.argmax(vals[::-1] > thr))]
    a = max(0, int((on - 0.012) * sr))
    b = min(len(audio), int((off + 0.03) * sr))
    clip = audio[a:b].copy()
    # Inicio de la vocal: primer tramo con altura detectada (después de la consonante).
    p = parselmouth.Sound(clip, sampling_frequency=sr).to_pitch(time_step=0.005, pitch_floor=70, pitch_ceiling=500)
    f0 = p.selected_array["frequency"]
    voiced = np.nonzero(f0 > 0)[0]
    v_on = p.xs()[voiced[0]] if len(voiced) else 0.03
    v_off = p.xs()[voiced[-1]] if len(voiced) else len(clip) / sr
    return clip, sr, float(v_on), float(v_off)


def _stretch(clip: np.ndarray, sr: int, v_on: float, v_off: float, target: float) -> np.ndarray:
    """Estira (o comprime) solo la vocal para llegar a la duración pedida."""
    snd = parselmouth.Sound(clip, sampling_frequency=sr)
    dur = snd.duration
    head = v_on + 0.03  # consonante + ataque de la vocal: sin tocar
    body = max(0.05, v_off - head)
    tail = max(0.0, dur - v_off)
    k = (target - head - tail) / body
    k = float(np.clip(k, 0.6, 12.0))
    man = call(snd, "To Manipulation", 0.01, 70, 500)
    dt = call("Create DurationTier", "d", 0, dur)
    call(dt, "Add point", 0.0, 1.0)
    call(dt, "Add point", head, 1.0)
    call(dt, "Add point", head + 0.01, k)
    call(dt, "Add point", v_off, k)
    call(dt, "Add point", v_off + 0.01, 1.0)
    call(dt, "Add point", dur, 1.0)
    call([man, dt], "Replace duration tier")
    out = call(man, "Get resynthesis (overlap-add)")
    return out.values[0]


def _retune(audio: np.ndarray, sr: int, contour) -> np.ndarray:
    snd = parselmouth.Sound(audio, sampling_frequency=sr)
    dur = snd.duration
    man = call(snd, "To Manipulation", 0.01, 70, 500)
    pt = call("Create PitchTier", "p", 0, dur)
    for t in np.arange(0, dur, 0.008):
        call(pt, "Add point", float(t), float(contour(t, dur)))
    call([man, pt], "Replace pitch tier")
    out = call(man, "Get resynthesis (overlap-add)")
    return out.values[0]


def _formant_shift(audio: np.ndarray, sr: int, ratio: float) -> np.ndarray:
    snd = parselmouth.Sound(audio, sampling_frequency=sr)
    out = call(snd, "Change gender", 70, 900, ratio, 0, 1, 1)
    return out.values[0]


@lru_cache(maxsize=4096)
def sing(side: str, lane: int, take: int, midi: int, seconds: float, awakened: bool = False) -> np.ndarray:
    """Una nota cantada (mono, 44.1 kHz)."""
    clip, sr, v_on, v_off = _syllable(side, lane, take % TAKES)
    seconds = max(seconds, 0.11)
    stretched = _stretch(clip, sr, v_on, v_off, seconds + 0.06)
    f0 = midi_hz(midi)

    def contour(t: float, dur: float) -> float:
        scoop = -1.6 * np.exp(-max(0.0, t - v_on) * 38) if t >= v_on else -1.6
        depth = np.clip((t - 0.2) * 2.2, 0, 1) * 0.32
        vib = depth * np.sin(2 * np.pi * 5.4 * t)
        fall = -1.2 * np.clip((t - (dur - 0.07)) / 0.07, 0, 1) ** 2 if dur > 0.3 else 0.0
        return f0 * 2 ** ((scoop + vib + fall) / 12)

    sung = _retune(stretched, sr, contour)
    if side == "bf":
        sung = _formant_shift(sung, sr, 1.12)  # voz más joven
    sung = resample_poly(sung, SR, sr)
    n = min(len(sung), int((seconds + 0.06) * SR))
    sung = sung[:n]
    fade = min(n, int(0.035 * SR))
    sung[n - fade:] *= np.linspace(1, 0, fade)
    sung[: int(0.003 * SR)] *= np.linspace(0, 1, int(0.003 * SR))
    if side == "opp" and awakened:
        # Despertado: una octava abajo mezclada + saturación (voz más bestial).
        low = _retune(stretched, sr, lambda t, d: contour(t, d) / 2)
        low = resample_poly(low, SR, sr)[:n]
        if len(low) < n:
            low = np.pad(low, (0, n - len(low)))
        x = sung + 0.55 * low
        x = np.tanh(x / (np.abs(x).max() + 1e-9) * 2.2)
        sung = x
    return (sung / (np.abs(sung).max() + 1e-9) * 0.8).astype(np.float64)
