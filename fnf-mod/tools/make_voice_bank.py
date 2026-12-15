"""Genera las sílabas base de las voces con Kokoro (TTS neuronal, Apache-2.0).

Solo hace falta correrlo una vez: las sílabas quedan guardadas en voice_bank/
y el build las afina nota por nota (music.py), sin necesitar el modelo.

Uso: python3 make_voice_bank.py <kokoro.onnx> <voices.bin>
Modelo: https://github.com/thewh1teagle/kokoro-onnx/releases (model-files-v1.0)
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import soundfile as sf

BANK = Path(__file__).resolve().parent / "voice_bank"

# Cada carril "dice" una sílaba distinta (izquierda, abajo, arriba, derecha).
# Voces elegidas por limpieza (relación armónico/ruido alta) y por tener una altura
# natural cerca de donde canta cada uno, para no tener que estirarlas de tono:
# Kairo ~160 Hz (barítono claro), BF ~220 Hz (aguda; voice.py le baja las formantes
# un poco para que suene a pibe).
SYLLABLES = {
    "opp": {"voice": "am_eric", "words": ["Hah!", "Hoh!", "Hey!", "Yah!"]},
    "bf": {"voice": "af_aoede", "words": ["Bah!", "Boh!", "Bee!", "Bep!"]},
}
TAKES = [1.0, 0.88]  # velocidad de habla: dos tomas por sílaba para que no suene repetido


def main(model: str, voices: str) -> None:
    from kokoro_onnx import Kokoro

    k = Kokoro(model, voices)
    BANK.mkdir(exist_ok=True)
    for side, cfg in SYLLABLES.items():
        for lane, word in enumerate(cfg["words"]):
            for take, speed in enumerate(TAKES):
                audio, sr = k.create(word, voice=cfg["voice"], speed=speed, lang="en-us")
                audio = np.asarray(audio, dtype=np.float32)
                out = BANK / f"{side}_{lane}_{take}.wav"
                sf.write(out, audio / (np.abs(audio).max() + 1e-9) * 0.9, sr, subtype="PCM_16")
                print(out.name, f"{len(audio) / sr:.2f}s")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
