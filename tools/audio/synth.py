"""Síntesis chiptune mínima (pulso, triángulo, ruido) con numpy. Todo el audio de THE DEEP es original."""
import numpy as np
import wave
import os
import subprocess

SR = 22050
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "the_deep"))


def t_arr(dur):
    return np.arange(int(SR * dur)) / SR


def note_freq(n):
    """n: número MIDI"""
    return 440.0 * 2 ** ((n - 69) / 12.0)


def pulse(freq, dur, duty=0.5, vib=0.0, vib_rate=5.5, slide=0.0):
    t = t_arr(dur)
    f = freq * (1 + slide * t / max(dur, 1e-6))
    if vib:
        f = f * (1 + vib * np.sin(2 * np.pi * vib_rate * t) * np.clip((t - 0.12) * 4, 0, 1))
    ph = np.cumsum(f) / SR
    return np.where((ph % 1.0) < duty, 1.0, -1.0)


def tri(freq, dur, slide=0.0):
    t = t_arr(dur)
    f = freq * (1 + slide * t / max(dur, 1e-6))
    ph = np.cumsum(f) / SR
    x = 2 * np.abs(2 * (ph % 1.0) - 1) - 1
    return np.round(x * 7) / 7  # triángulo de 4 bits


def sine(freq, dur, slide=0.0):
    t = t_arr(dur)
    f = freq * (1 + slide * t / max(dur, 1e-6))
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


_rng = np.random.default_rng(7)


def noise(dur, period=1):
    """Ruido tipo LFSR; period>1 lo hace más grave."""
    n = int(SR * dur)
    base = _rng.choice([-1.0, 1.0], size=n // period + 1)
    return np.repeat(base, period)[:n]


def env(x, a=0.005, d=0.05, s=0.7, r=0.05):
    n = len(x)
    e = np.ones(n) * s
    na, nd, nr = int(a * SR), int(d * SR), int(r * SR)
    na = min(na, n)
    e[:na] = np.linspace(0, 1, na, endpoint=False) if na else e[:na]
    nd2 = min(nd, n - na)
    if nd2 > 0:
        e[na:na + nd2] = np.linspace(1, s, nd2, endpoint=False)
    nr = min(nr, n)
    if nr > 0:
        e[n - nr:] *= np.linspace(1, 0, nr)
    return x * e


def decay(x, k=8.0):
    t = np.arange(len(x)) / SR
    return x * np.exp(-k * t)


def mix(parts, dur=None):
    """parts: [(start_seconds, array, gain)]"""
    end = max(int(s * SR) + len(a) for s, a, g in parts)
    if dur:
        end = max(end, int(dur * SR))
    out = np.zeros(end)
    for s, a, g in parts:
        i = int(s * SR)
        out[i:i + len(a)] += a * g
    return out


def lowpass(x, alpha=0.3):
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += alpha * (x[i] - acc)
        y[i] = acc
    return y


def lp_fast(x, k=4):
    """Paso bajo barato por media móvil."""
    if k <= 1:
        return x
    c = np.cumsum(np.insert(x, 0, 0.0))
    y = (c[k:] - c[:-k]) / k
    return np.concatenate([y, np.zeros(k - 1)])


def echo(x, delay=0.18, fb=0.35, n=3):
    out = np.copy(x)
    d = int(delay * SR)
    for k in range(1, n + 1):
        out[d * k:] += x[:-d * k] * (fb ** k) if d * k < len(x) else 0
    return out


def normalize(x, peak=0.85):
    m = np.max(np.abs(x)) or 1.0
    return x / m * peak


def save_wav(path, x):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


def save_ogg(path, x, quality=3):
    tmp = path + ".tmp.wav"
    save_wav(tmp, x)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-c:a", "libvorbis", "-q:a", str(quality), path], check=True)
    os.remove(tmp)
