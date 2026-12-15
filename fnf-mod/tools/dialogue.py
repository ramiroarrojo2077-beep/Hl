"""Diálogos de la Semana Kairo (estilo Week 6): textos, datos del juego y audio.

Cada canción del Modo Historia arranca con una conversación entre Kairo y BF.
Kairo habla; BF responde con "bips", como en el juego base. Los retratos de Kairo
salen de art/dialogue.cjs; el de BF es el sprite de BOYFRIEND del juego base
(solo se referencia por ruta, no se copia).
"""

from __future__ import annotations

from pathlib import Path

import numpy as np

from music import SR, env_adsr, highpass, kick, loudness, lowpass, midi_hz, room_reverb, saw, square, write_ogg
from dialogue_layout import box_offsets_for, speaker_offsets_for

# ---------------------------------------------------------------------------
# Textos. Cada entrada: (quién, expresión o animación, texto, velocidad opcional).
# "kairo" usa la caja con su nombre; "kairo-aw" la caja roja de Kairo despertado.
# Velocidad: 1.0 normal, más alto = escribe más lento (para las pausas dramáticas).
# ---------------------------------------------------------------------------

CONVERSATIONS: dict[str, dict] = {
    "calentamiento": {
        "music": "kairoCalma",
        "lines": [
            ("kairo", "calm", "...Mil escalones de piedra hasta la cima. Y vos los subiste cantando.", 1.3),
            ("kairo", "smirk", "Bienvenido al Templo del Pico Rojo. Me llamo Kairo. Esta arena es mía."),
            ("bf", "talk", "¿Bip?"),
            ("kairo", "talk", "Ya sé a qué venís. Todos los que suben hasta acá buscan lo mismo: un duelo."),
            ("kairo", "grin", "Pero acá no peleamos a las piñas. Acá el ritmo ES el arte marcial."),
            ("bf", "hey", "¡Bap bip bop!"),
            ("kairo", "smirk", "Ja, me gusta esa actitud. ¿Ves a los monjes? Hace años que no ven un buen duelo."),
            ("kairo", "serious", "Arrancamos tranqui. Un calentamiento, nada más."),
            ("kairo", "talk", "Si me seguís el paso, te enseño lo que es el ki de verdad. ¡Que suene el gong!"),
        ],
    },
    "ki-al-maximo": {
        "music": "kairoTension",
        "lines": [
            ("kairo", "surprised", "...Pará, pará. ¿Eso fue un calentamiento para vos?"),
            ("kairo", "talk", "Hace años que nadie me aguantaba ni una canción entera."),
            ("bf", "hey", "¡Bep! ¡Bop bop!"),
            ("kairo", "serious", "No te agrandes. Recién estaba estirando."),
            ("kairo", "talk", "Escuchá bien: el ki no es fuerza. Es pulso. Es lo que late entre una nota y la otra."),
            ("kairo", "smirk", "Vos lo tenés, aunque no lo sepas. Se nota en cómo respirás el compás."),
            ("kairo", "angry", "Así que ahora voy en serio. Nada de guardarme nada."),
            ("bf", "left", "¡Bip bip!"),
            ("kairo", "shout", "¡KI AL MÁXIMO!", 0.8),
        ],
    },
    "limite-roto": {
        "music": "kairoAmenaza",
        "lines": [
            ("kairo", "serious", "...Perdí. Contra uno que solo sabe decir \"bip\".", 1.4),
            ("kairo", "angry", "Mi maestro me hizo jurar una sola cosa: nunca romper mi límite."),
            ("kairo", "serious", "Decía que el ki que hay del otro lado no se controla. Que te come por dentro."),
            ("bf", "shaking", "¿B-bip...?"),
            ("kairo", "talk", "Tranquilo. Lo tengo todo bajo control..."),
            ("kairo", "serious", "...creo.", 1.6),
            ("kairo", "shout", "¡Ya no me importa el juramento! ¡No subí hasta acá para perder!"),
            ("kairo-aw", "awakened", "Este es el último round. Mirá bien..."),
            ("kairo-aw", "awakenedTalk", "...porque esta vez no me voy a contener.", 1.5),
            ("bf", "shaking", "¡¿BIP?!"),
        ],
    },
}

# Animaciones del retrato de BF: prefijos del atlas BOYFRIEND del juego base.
# Offsets = los del personaje original con el signo invertido (el Speaker los suma).
BF_ANIMS = {
    "talk": ("BF idle dance0", [5, 0]),
    "hey": ("BF HEY!!0", [-7, -4]),
    "left": ("BF NOTE LEFT0", [-12, 6]),
    "shaking": ("BF idle shaking0", [4, 0]),
}

# Posiciones deseadas en una pantalla de 1280x720 (esquina superior izquierda de cada
# imagen). El juego centra y después suma offsets: ver dialogue_layout.py.
SCREEN = (1280, 720)
BOX_POS = [36, 430]  # esquina de la imagen de la caja (incluye la placa del nombre)
PORTRAIT_POS = [40, 28]
BF_POS = [770, 92]
BF_SCALE = 1.1
# Tamaño (sin escalar) del PRIMER frame de cada atlas: el juego centra con ese tamaño.
PORTRAIT_FRAME0 = (600, 480)  # kairo-portrait: todos los frames miden lo que el recorte (CROP)
BF_FRAME0 = (439, 499)  # BOYFRIEND.xml del juego base: primer SubTexture "BF Dead confirm0000"


def speakers() -> dict[str, dict]:
    import json
    import subprocess

    exprs = json.loads(subprocess.run(
        ["node", "-e", "console.log(JSON.stringify(Object.keys(require('./art/dialogue.cjs').EXPRESSIONS)))"],
        cwd=Path(__file__).resolve().parent, check=True, capture_output=True, text=True).stdout)
    return {
        "kairo": {
            "version": "1.0.0",
            "name": "Kairo",
            "assetPath": "dialogue/kairo-portrait",
            "flipX": False,
            "isPixel": False,
            "scale": 1.0,
            "offsets": speaker_offsets_for(PORTRAIT_POS, PORTRAIT_FRAME0, SCREEN),
            "animations": [{"name": e, "prefix": f"kairo {e}0", "frameRate": 24} for e in exprs],
        },
        "kairo-bf": {
            "version": "1.0.0",
            "name": "Boyfriend",
            # Sprite del juego base (biblioteca shared): no se incluye en el mod.
            "assetPath": "characters/BOYFRIEND",
            "flipX": False,
            "isPixel": False,
            "scale": BF_SCALE,
            "offsets": speaker_offsets_for(BF_POS, BF_FRAME0, SCREEN),
            "animations": [{"name": n, "prefix": p, "frameRate": 24, "offsets": o} for n, (p, o) in BF_ANIMS.items()],
        },
    }


def boxes(text_offsets: list[int], text_width: int) -> dict[str, dict]:
    out = {}
    for style, name in (("kairo", "Kairo"), ("bf", "BF"), ("kairo-aw", "Kairo Despertado")):
        out[BOX_ID[style]] = {
            "version": "1.1.0",
            "name": f"Caja {name}",
            "assetPath": f"dialogue/box-{style}",
            "isPixel": False,
            "flipX": False,
            "flipY": False,
            "offsets": box_offsets_for(BOX_POS, SCREEN),
            "scale": 1.0,
            "text": {
                "offsets": text_offsets,
                "width": text_width,
                "size": 34,
                "color": "#FFFFFF" if style != "kairo-aw" else "#FFE3E8",
                "fontFamily": "VCR OSD Mono",
                "shadowColor": "#0B0A14",
                "shadowWidth": 3,
            },
            "animations": [
                {"name": "enter", "prefix": "box enter0", "frameRate": 24, "offsets": [0, 0]},
                {"name": "switch", "prefix": "box switch0", "frameRate": 24, "offsets": [0, 0]},
                {"name": "idle", "prefix": "box idle0", "frameRate": 24, "offsets": [0, 0]},
            ],
        }
    return out


BOX_ID = {"kairo": "kairo", "bf": "kairo-bf", "kairo-aw": "kairo-aw"}
SPEAKER_ID = {"kairo": "kairo", "kairo-aw": "kairo", "bf": "kairo-bf"}


def conversation(song_id: str) -> dict:
    c = CONVERSATIONS[song_id]
    entries = []
    prev_box = None
    for i, line in enumerate(c["lines"]):
        who, anim, text = line[:3]
        speed = line[3] if len(line) > 3 else 1.0
        box = BOX_ID[who]
        entries.append({
            "speaker": SPEAKER_ID[who],
            "speakerAnimation": anim,
            "box": box,
            # La primera caja se despliega; al cambiar de quien habla, rebota.
            "boxAnimation": "enter" if i == 0 else ("switch" if box != prev_box else "idle"),
            "text": [text],
            "speed": speed,
        })
        prev_box = box
    return {
        "version": "1.0.0",
        "backdrop": {"type": "solid", "fadeTime": 1.0, "color": "#8C07060E"},
        "music": {"asset": c["music"], "fadeTime": 1.5, "looped": True},
        "outro": {"type": "fade", "fadeTime": 0.8},
        "dialogue": entries,
    }


# ---------------------------------------------------------------------------
# Audio: tres loops de música (uno por canción) y los sonidos de tipeo.
# ---------------------------------------------------------------------------

def _pluck(freq: float, seconds: float, bright: float = 2600.0) -> np.ndarray:
    """Cuerda punteada tipo koto: onda cuadrada filtrada con caída rápida."""
    n = int(seconds * SR)
    x = 0.6 * square(freq, n) + 0.4 * saw(freq * 2.001, n)
    x = lowpass(x, bright)
    return x * env_adsr(n, 0.002, seconds * 0.5, 0.0, seconds * 0.4) * np.exp(-np.arange(n) / SR * 3.5)


def _pad(midis: list[int], seconds: float, cutoff: float = 1400.0) -> tuple[np.ndarray, np.ndarray]:
    n = int(seconds * SR)
    l, r = np.zeros(n), np.zeros(n)
    for m in midis:
        f = midi_hz(m)
        for det, pan in ((-0.09, 0.2), (0.0, 0.5), (0.09, 0.8)):
            v = saw(f * 2 ** (det / 12), n, phase0=np.random.default_rng(m).random())
            l += v * (1 - pan)
            r += v * pan
    env = env_adsr(n, seconds * 0.25, 0.2, 0.85, seconds * 0.3)
    return lowpass(l, cutoff) * env, lowpass(r, cutoff) * env


def _taiko(freq: float = 70.0) -> np.ndarray:
    n = int(0.6 * SR)
    t = np.arange(n) / SR
    body = np.sin(2 * np.pi * (freq * t + 30 * (1 - np.exp(-t * 30)) / 30)) * np.exp(-t * 7)
    skin = lowpass(np.random.default_rng(3).standard_normal(n), 900) * np.exp(-t * 40) * 0.5
    return body + skin


def _shaker() -> np.ndarray:
    n = int(0.08 * SR)
    t = np.arange(n) / SR
    return highpass(np.random.default_rng(5).standard_normal(n), 6000) * np.exp(-t * 60) * 0.5


def _drone(midi: int, seconds: float) -> np.ndarray:
    n = int(seconds * SR)
    t = np.arange(n) / SR
    f = midi_hz(midi)
    x = saw(f, n) + 0.7 * saw(f * 1.004, n) + 0.5 * np.sin(2 * np.pi * f / 2 * t)
    wob = 0.5 + 0.5 * np.sin(2 * np.pi * 0.07 * t)
    return lowpass(x, 300) * (0.6 + 0.4 * wob)


def _place(buf: np.ndarray, start: float, sig: np.ndarray, gain: float = 1.0) -> None:
    """Suma sig en buf; lo que se pasa del final vuelve al principio (loop sin corte)."""
    i = int(start * SR) % len(buf)
    end = i + len(sig)
    if end <= len(buf):
        buf[i:end] += sig * gain
    else:
        k = len(buf) - i
        buf[i:] += sig[:k] * gain
        buf[: len(sig) - k] += sig[k:] * gain


def _loop_reverb(l: np.ndarray, r: np.ndarray, wet: float) -> tuple[np.ndarray, np.ndarray]:
    # La cola de la reverb del final se suma al principio para que el loop no corte.
    n = len(l)
    pad_l = np.concatenate([l, l])
    pad_r = np.concatenate([r, r])
    wl, _ = room_reverb(pad_l, 2.2)
    _, wr = room_reverb(pad_r, 2.2)
    return l + wet * wl[n:], r + wet * wr[n:]


def render_music(kind: str) -> np.ndarray:
    rng = np.random.default_rng({"kairoCalma": 1, "kairoTension": 2, "kairoAmenaza": 3}[kind])
    if kind == "kairoCalma":
        bpm, root, bars = 84, 50, 8  # Re
        chords = [[0, 7, 10, 14], [5, 9, 12, 16], [3, 7, 10, 14], [-2, 5, 9, 12]]  # Dm9  G  F  C/Bb
        scale = [0, 3, 5, 7, 10, 12, 15, 17]  # pentatónica menor
    elif kind == "kairoTension":
        bpm, root, bars = 104, 52, 8  # Mi
        chords = [[0, 7, 12, 15], [0, 7, 12, 15], [-4, 3, 8, 12], [-2, 5, 10, 14]]  # Em  Em  C  D
        scale = [0, 3, 5, 7, 10, 12, 15, 17]
    else:
        bpm, root, bars = 72, 50, 8  # Re frigio
        chords = [[0, 1, 7, 12], [0, 3, 6, 12], [0, 1, 7, 12], [-1, 3, 6, 11]]
        scale = [0, 1, 3, 5, 7, 8, 12, 13]
    beat = 60 / bpm
    bar = beat * 4
    seconds = bar * bars
    n = int(seconds * SR)
    l, r, drums = np.zeros(n), np.zeros(n), np.zeros(n)

    # Pad de acordes (2 compases por acorde).
    for b in range(0, bars, 2):
        ch = chords[(b // 2) % len(chords)]
        pl, pr = _pad([root + 12 + c for c in ch], bar * 2 + 0.6, 1100 if kind != "kairoTension" else 1700)
        g = 0.05 if kind != "kairoAmenaza" else 0.045
        _place(l, b * bar, pl, g)
        _place(r, b * bar, pr, g)

    # Bajo / drone.
    if kind == "kairoAmenaza":
        dr = _drone(root - 12, seconds + 0.2)
        _place(l, 0, dr[:n], 0.16)
        _place(r, 0, dr[:n], 0.16)
    else:
        for b in range(bars):
            ch = chords[(b // 2) % len(chords)]
            steps = [0, 2, 3] if kind == "kairoCalma" else [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]
            for s in steps:
                f = midi_hz(root - 12 + ch[0])
                m = int(beat * 0.45 * SR)
                v = lowpass(saw(f, m) + np.sin(2 * np.pi * f * np.arange(m) / SR), 380) * env_adsr(m, 0.005, 0.1, 0.6, 0.08)
                _place(l, b * bar + s * beat, v, 0.09)
                _place(r, b * bar + s * beat, v, 0.09)

    # Melodía de koto: frases de 2 compases, pentatónica, a veces silencio.
    for b in range(bars):
        ch = chords[(b // 2) % len(chords)]
        grid = [0, 1, 1.5, 2, 3, 3.5] if kind == "kairoTension" else [0, 1.5, 2, 3]
        if kind == "kairoAmenaza":
            grid = [0, 2.5] if b % 2 == 0 else [1]
        for s in grid:
            if rng.random() < 0.25:
                continue
            deg = scale[int(rng.integers(0, len(scale)))]
            if rng.random() < 0.4:
                deg = ch[int(rng.integers(0, 4))] % 12
            f = midi_hz(root + 24 + deg)
            pk = _pluck(f, 0.9 if kind != "kairoAmenaza" else 1.6, 2400 if kind != "kairoAmenaza" else 1500)
            pan = rng.uniform(0.3, 0.7)
            g = 0.11
            _place(l, b * bar + s * beat, pk, g * (1 - pan) * 2)
            _place(r, b * bar + s * beat, pk, g * pan * 2)
            # Eco a la corchea con punto.
            _place(l, b * bar + s * beat + beat * 0.75, pk, g * 0.35 * pan * 2)
            _place(r, b * bar + s * beat + beat * 0.75, pk, g * 0.35 * (1 - pan) * 2)

    # Percusión.
    tk, sh, kk = _taiko(), _shaker(), kick(0.6)
    for b in range(bars):
        t0 = b * bar
        if kind == "kairoCalma":
            _place(drums, t0, tk, 0.25)
            _place(drums, t0 + beat * 2.5, tk, 0.12)
            for k in range(8):
                _place(drums, t0 + k * beat / 2, sh, 0.10 if k % 2 else 0.05)
        elif kind == "kairoTension":
            for s, g in ((0, 0.4), (1.5, 0.25), (2, 0.35), (3, 0.2), (3.5, 0.3)):
                _place(drums, t0 + s * beat, _taiko(62 if s in (0, 2) else 88), g)
            for k in range(16):
                _place(drums, t0 + k * beat / 4, sh, 0.09 if k % 2 else 0.04)
        else:
            # Latido: dos golpes cortos por compás.
            _place(drums, t0, kk, 0.35)
            _place(drums, t0 + beat * 0.45, kk, 0.22)
            if b % 4 == 3:
                _place(drums, t0 + beat * 3, tk, 0.3)

    l += drums
    r += drums
    l, r = _loop_reverb(l, r, 0.35 if kind != "kairoAmenaza" else 0.5)
    mix = np.stack([highpass(l, 35), highpass(r, 35)], axis=1)
    return loudness(mix, -17.0, 0.9)


def render_blip(side: str, variant: int) -> np.ndarray:
    """Sonido de cada letra al escribir: grave y suave para Kairo, agudo tipo 'bip' para BF."""
    base = {"kairo": 196.0, "bf": 523.0}[side] * 2 ** ((variant - 1) * 2 / 12)
    dur = 0.05 if side == "kairo" else 0.045
    m = int(dur * SR)
    t = np.arange(m) / SR
    if side == "kairo":
        x = 0.7 * np.sin(2 * np.pi * base * t) + 0.3 * lowpass(saw(base, m), 1500)
    else:
        x = square(base, m) * 0.5
        x = lowpass(x, 3500)
    x = x * env_adsr(m, 0.002, dur * 0.4, 0.4, dur * 0.4)
    x = x / (np.abs(x).max() + 1e-9) * 0.45
    return np.stack([x, x], axis=1).astype(np.float32)


def write_audio(mod: Path) -> None:
    for kind in ("kairoCalma", "kairoTension", "kairoAmenaza"):
        write_ogg(mod / "music" / f"{kind}.ogg", render_music(kind))
    for side in ("kairo", "bf"):
        for v in range(3):
            write_ogg(mod / "sounds" / f"{side}Text{v}.ogg", render_blip(side, v))
