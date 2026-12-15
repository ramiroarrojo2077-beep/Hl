"""Definición de las canciones del mod y generación de charts V-Slice.

Todo es determinista (semilla fija por canción): correr el build dos veces
produce exactamente los mismos archivos.

Modelo de tiempo: 1 paso = 1 semicorchea (16 por compás de 4/4).
Lado de las notas en la chart V-Slice: d 0-3 = jugador, 4-7 = oponente.
"""

from __future__ import annotations

import random
from dataclasses import dataclass, field

STEPS_PER_BAR = 16
PHRASE_BARS = 2  # una "frase": el oponente canta 2 compases, el jugador responde 2

# Escalas en semitonos sobre la tónica.
SCALES = {
    "minor": [0, 2, 3, 5, 7, 8, 10],
    "dorian": [0, 2, 3, 5, 7, 9, 10],
    "phrygian": [0, 1, 3, 5, 7, 8, 10],
}

NOTE_NAMES = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}

# Celdas rítmicas de 1 tiempo (4 pasos): posiciones de ataque dentro del tiempo.
CELLS = {
    "q": [0],
    "r": [],
    "e": [0, 2],
    "off": [2],
    "dot": [0, 3],
    "es": [0, 2, 3],
    "se": [0, 1, 2],
    "s": [0, 1, 2, 3],
    "syn": [1, 3],
}

# Pesos de celdas por nivel de intensidad (1 = tranquilo, 4 = frenético).
LEVEL_WEIGHTS = {
    1: {"q": 6, "e": 4, "r": 2, "off": 1, "dot": 1},
    2: {"q": 3, "e": 6, "off": 2, "dot": 3, "es": 2, "r": 1},
    3: {"e": 4, "es": 4, "se": 4, "dot": 2, "s": 2, "q": 1, "syn": 1},
    4: {"s": 5, "es": 4, "se": 4, "e": 2, "syn": 2, "dot": 1},
    5: {"s": 9, "es": 3, "se": 3, "syn": 2, "e": 1},  # solo Nightmare (gigante)
}

# Probabilidad de acorde (dos flechas a la vez) en tiempo fuerte, por nivel.
CHORD_CHANCE = {5: 0.45}


@dataclass
class Block:
    kind: str  # "intro" | "duel" | "break" | "outro"
    bars: int
    level: int = 1
    awakened: bool = False  # notas del oponente con note kind de transformación


@dataclass
class SongSpec:
    song_id: str
    name: str
    bpm: float
    key: str
    scale: str
    seed: int
    progression: list[int]  # grado (0-6) de la raíz de cada compás, cíclico
    blocks: list[Block]
    scroll: dict[str, float]
    ratings: dict[str, int]
    preview: tuple[int, int] = (0, 15000)
    # Paso (absoluto) donde Kairo se transforma; None si no aplica.
    transform_step: int | None = None
    root_shift_after_transform: int = 0  # semitonos
    # Variación (None = la versión normal). Las variaciones van en archivos "-<id>".
    variation: str | None = None
    difficulties: list[str] = field(default_factory=lambda: ["easy", "normal", "hard"])
    variations: list[str] = field(default_factory=list)  # variaciones que ofrece la versión normal
    giant_scale: float | None = None  # Kairo crece al transformarse
    opponent: str = "kairo"  # personaje del oponente en la metadata
    transform_kind: str = "kairo-awakened"  # note kind de las notas de Kairo transformado

    @property
    def suffix(self) -> str:
        return f"-{self.variation}" if self.variation else ""

    @property
    def step_ms(self) -> float:
        return 60000.0 / self.bpm / 4.0

    @property
    def total_bars(self) -> int:
        return sum(b.bars for b in self.blocks)


@dataclass
class Note:
    step: int  # paso absoluto
    degree: int  # grado de escala (0 = tónica, puede pasar de 6)
    side: str  # "opp" | "bf"
    length_steps: int = 0  # 0 = nota corta; >0 = nota larga (sustain)
    kind: str | None = None

    @property
    def lane(self) -> int:
        # Movimiento por grados conjuntos = carriles vecinos (escaleras naturales);
        # misma altura = mismo carril.
        return self.degree % 4


def _song_specs() -> list[SongSpec]:
    calentamiento = SongSpec(
        song_id="calentamiento",
        name="Calentamiento",
        bpm=118,
        key="A",
        scale="minor",
        seed=1101,
        progression=[0, 5, 2, 6],  # i - VI - III - VII
        blocks=[
            Block("intro", 4),
            Block("duel", 8, level=1),
            Block("duel", 8, level=2),
            Block("break", 2),
            Block("duel", 8, level=2),
            Block("duel", 8, level=3),
            Block("outro", 4),
        ],
        scroll={"easy": 1.5, "normal": 1.8, "hard": 2.1},
        ratings={"easy": 1, "normal": 3, "hard": 5},
        preview=(8000, 23000),
    )

    ki = SongSpec(
        song_id="ki-al-maximo",
        name="Ki al Maximo",
        bpm=148,
        key="E",
        scale="dorian",
        seed=2207,
        progression=[0, 0, 5, 6, 0, 3, 5, 6],
        blocks=[
            Block("intro", 4),
            Block("duel", 8, level=2),
            Block("duel", 8, level=3),
            Block("break", 2),
            Block("duel", 8, level=3),
            Block("duel", 8, level=4),
            Block("duel", 8, level=3),
            Block("duel", 8, level=4),
            Block("outro", 4),
        ],
        scroll={"easy": 1.8, "normal": 2.2, "hard": 2.6},
        ratings={"easy": 3, "normal": 5, "hard": 8},
        preview=(6500, 19500),
    )

    limite_blocks = [
        Block("intro", 4),
        Block("duel", 8, level=3),
        Block("duel", 8, level=3),
        Block("break", 4),  # aquí Kairo se transforma
        Block("duel", 8, level=4, awakened=True),
        Block("duel", 8, level=4, awakened=True),
        Block("duel", 8, level=3, awakened=True),
        Block("duel", 8, level=4, awakened=True),
        Block("outro", 4),
    ]
    break_start_bar = 4 + 8 + 8
    limite = SongSpec(
        song_id="limite-roto",
        name="Limite Roto",
        bpm=172,
        key="D",
        scale="phrygian",
        seed=3313,
        progression=[0, 0, 1, 0, 5, 6, 1, 0],
        blocks=limite_blocks,
        scroll={"easy": 2.0, "normal": 2.5, "hard": 3.0},
        ratings={"easy": 5, "normal": 8, "hard": 11},
        preview=(5600, 16800),
        # La transformación ocurre a mitad del break (2 compases de tensión + 2 de explosión).
        transform_step=(break_start_bar + 2) * STEPS_PER_BAR,
        root_shift_after_transform=1,
        variations=["gigante"],
    )
    return [calentamiento, ki, limite]


def _variation_specs() -> list[SongSpec]:
    # Límite Roto (Gigante): solo dificultad Nightmare. Más rápida, con acordes,
    # y Kairo crece al doble de tamaño en la transformación.
    blocks = [
        Block("intro", 4),
        Block("duel", 8, level=4),
        Block("duel", 8, level=5),
        Block("break", 4),  # transformación en gigante
        Block("duel", 8, level=5, awakened=True),
        Block("duel", 8, level=5, awakened=True),
        Block("duel", 8, level=4, awakened=True),
        Block("duel", 8, level=5, awakened=True),
        Block("duel", 8, level=5, awakened=True),
        Block("outro", 4),
    ]
    break_start_bar = 4 + 8 + 8
    gigante = SongSpec(
        song_id="limite-roto",
        name="Limite Roto",
        bpm=186,
        key="D",
        scale="phrygian",
        seed=4421,
        progression=[0, 0, 1, 0, 5, 6, 1, 0],
        blocks=blocks,
        scroll={"nightmare": 3.3},
        ratings={"nightmare": 16},
        preview=(5200, 15500),
        transform_step=(break_start_bar + 2) * STEPS_PER_BAR,
        root_shift_after_transform=1,
        variation="gigante",
        difficulties=["nightmare"],
        giant_scale=2.0,
        # Al transformarse cambia de diseño: forma demonio con su propio atlas.
        opponent="kairo-gigante",
        transform_kind="kairo-demon",
    )
    return [gigante]


SONGS: list[SongSpec] = _song_specs()
VARIATIONS: list[SongSpec] = _variation_specs()
ALL_SPECS: list[SongSpec] = SONGS + VARIATIONS


# ---------------------------------------------------------------------------
# Composición de la melodía (lo que cantan Kairo y BF)
# ---------------------------------------------------------------------------

def _weighted_choice(rng: random.Random, weights: dict[str, int]) -> str:
    keys = list(weights)
    return rng.choices(keys, weights=[weights[k] for k in keys])[0]


def _phrase_rhythm(rng: random.Random, level: int) -> list[int]:
    """Ataques (pasos relativos 0..31) de una frase de 2 compases."""
    beats = PHRASE_BARS * 4
    onsets: list[int] = []
    for beat in range(beats):
        if beat == beats - 1:
            cell = "r"  # respiro al final de la frase
        elif beat == beats - 2:
            cell = "q"  # nota larga antes del respiro
        elif beat == 0:
            cell = _weighted_choice(rng, {k: v for k, v in LEVEL_WEIGHTS[level].items() if k not in ("r", "off", "syn")})
        else:
            cell = _weighted_choice(rng, LEVEL_WEIGHTS[level])
        onsets.extend(beat * 4 + o for o in CELLS[cell])
    return onsets


def _chord_tones(root_degree: int) -> set[int]:
    return {root_degree % 7, (root_degree + 2) % 7, (root_degree + 4) % 7}


def _phrase_pitches(rng: random.Random, onsets: list[int], phrase_bar: int, spec: SongSpec, start_degree: int) -> list[int]:
    degrees: list[int] = []
    cur = start_degree
    lo, hi = 0, 9
    for i, s in enumerate(onsets):
        bar = phrase_bar + s // STEPS_PER_BAR
        root = spec.progression[bar % len(spec.progression)]
        tones = _chord_tones(root)
        if i > 0:
            # Paso conjunto la mayoría de las veces; a veces salto o repetición.
            move = rng.choices([-2, -1, 0, 1, 2, 3, -3], weights=[2, 5, 2, 5, 2, 1, 1])[0]
            cur += move
        if s % 4 == 0:
            # Tiempo fuerte: llevar a nota del acorde más cercana.
            cands = [d for d in range(lo, hi + 1) if d % 7 in tones]
            cur = min(cands, key=lambda d: (abs(d - cur), d))
        if cur < lo:
            cur = lo + (lo - cur)
        if cur > hi:
            cur = hi - (cur - hi)
        degrees.append(cur)
    return degrees


def _vary_second_bar(rng: random.Random, degrees: list[int], onsets: list[int]) -> list[int]:
    """El jugador responde: primer compás idéntico, segundo con variación ligera."""
    out = list(degrees)
    for i, s in enumerate(onsets):
        if s >= STEPS_PER_BAR and rng.random() < 0.35:
            out[i] = max(0, min(9, out[i] + rng.choice([-1, 1])))
    return out


def compose(spec: SongSpec) -> list[Note]:
    """Devuelve todas las notas (dificultad difícil) de la canción."""
    rng = random.Random(spec.seed)
    notes: list[Note] = []
    bar = 0
    start_degree = 4
    for block in spec.blocks:
        if block.kind != "duel":
            bar += block.bars
            continue
        assert block.bars % (PHRASE_BARS * 2) == 0, "un duelo debe tener frases completas"
        for ex in range(block.bars // (PHRASE_BARS * 2)):
            opp_bar = bar + ex * PHRASE_BARS * 2
            bf_bar = opp_bar + PHRASE_BARS
            onsets = _phrase_rhythm(rng, block.level)
            degs = _phrase_pitches(rng, onsets, opp_bar, spec, start_degree)
            start_degree = degs[-1]
            bf_degs = _vary_second_bar(rng, degs, onsets)
            kind = spec.transform_kind if block.awakened else None
            chord_p = CHORD_CHANCE.get(block.level, 0.0)
            chords = [chord_p > 0 and s % 4 == 0 and rng.random() < chord_p for s in onsets]
            for s, d, ch in zip(onsets, degs, chords):
                notes.append(Note(step=opp_bar * STEPS_PER_BAR + s, degree=d, side="opp", kind=kind))
                if ch:
                    notes.append(Note(step=opp_bar * STEPS_PER_BAR + s, degree=_chord_partner(d), side="opp", kind=kind))
            for s, d, ch in zip(onsets, bf_degs, chords):
                notes.append(Note(step=bf_bar * STEPS_PER_BAR + s, degree=d, side="bf"))
                if ch:
                    notes.append(Note(step=bf_bar * STEPS_PER_BAR + s, degree=_chord_partner(d), side="bf"))
        bar += block.bars

    _assign_sustains(notes)
    return notes


def _chord_partner(degree: int) -> int:
    """Segunda flecha del acorde: una tercera (2 grados) en otro carril."""
    return degree + 2 if degree + 2 <= 9 else degree - 2


def _assign_sustains(notes: list[Note]) -> None:
    """Nota larga si después hay un silencio de al menos 3 pasos en ese lado."""
    for side in ("opp", "bf"):
        side_notes = sorted((n for n in notes if n.side == side), key=lambda n: n.step)
        for cur, nxt in zip(side_notes, side_notes[1:] + [None]):
            gap = (nxt.step - cur.step) if nxt else 8
            if gap == 0:
                continue  # primera nota de un acorde: la sostiene la otra
            if gap >= 3:
                # Dejar 1 paso (o 2 si el hueco es grande) antes de la siguiente nota.
                cur.length_steps = gap - (2 if gap >= 6 else 1)
                cur.length_steps = min(cur.length_steps, 6)


def notes_for_difficulty(notes: list[Note], difficulty: str) -> list[Note]:
    if difficulty in ("hard", "nightmare"):
        return list(notes)
    out = []
    for n in notes:
        if difficulty == "normal" and n.step % 2 == 1:
            continue  # sin semicorcheas sueltas
        if difficulty == "easy" and n.step % 4 != 0 and n.length_steps == 0:
            continue  # solo tiempos y notas largas
        out.append(n)
    if difficulty == "easy":
        # Evitar dos notas pegadas (menos de una corchea) del mismo lado.
        filtered: list[Note] = []
        last = {"opp": -99, "bf": -99}
        for n in sorted(out, key=lambda n: n.step):
            if n.step - last[n.side] >= 2:
                filtered.append(n)
                last[n.side] = n.step
        out = filtered
    return out


# ---------------------------------------------------------------------------
# Exportación a JSON V-Slice
# ---------------------------------------------------------------------------

def _ms(spec: SongSpec, step: float) -> float:
    return round(step * spec.step_ms, 3)


def chart_notes(spec: SongSpec, notes: list[Note]) -> list[dict]:
    out = []
    for n in sorted(notes, key=lambda n: (n.step, n.side)):
        d = n.lane + (4 if n.side == "opp" else 0)
        entry: dict = {"t": _ms(spec, n.step), "d": d}
        if n.length_steps:
            entry["l"] = _ms(spec, n.length_steps)
        if n.kind:
            entry["k"] = n.kind
        out.append(entry)
    return out


# Cámara con Kairo gigante (zoom relativo al del escenario y desplazamiento del foco).
GIANT_ZOOM = 0.55
GIANT_FOCUS_DAD = {"char": 1, "x": 60, "y": -300}
GIANT_FOCUS_BF = {"char": 0, "x": -220, "y": -330}


def chart_events(spec: SongSpec) -> list[dict]:
    """Cámara: enfoca a quien canta. Valor 1 = oponente, 0 = jugador."""
    events = [{"t": 0.0, "e": "FocusCamera", "v": {"char": 1}}]
    bar = 0
    for block in spec.blocks:
        if block.kind == "duel":
            for ex in range(block.bars // (PHRASE_BARS * 2)):
                opp_bar = bar + ex * PHRASE_BARS * 2
                events.append({"t": _ms(spec, opp_bar * STEPS_PER_BAR), "e": "FocusCamera", "v": {"char": 1}})
                events.append({"t": _ms(spec, (opp_bar + PHRASE_BARS) * STEPS_PER_BAR), "e": "FocusCamera", "v": {"char": 0}})
        elif block.kind == "break":
            events.append({"t": _ms(spec, bar * STEPS_PER_BAR), "e": "FocusCamera", "v": {"char": 1}})
        elif block.kind == "outro":
            events.append({"t": _ms(spec, bar * STEPS_PER_BAR), "e": "FocusCamera", "v": {"char": 0}})
        bar += block.bars
    if spec.transform_step is not None:
        ts = spec.transform_step
        # Tensión: la cámara se acerca durante 2 compases y rebota al transformarse.
        events.append({"t": _ms(spec, ts - 2 * STEPS_PER_BAR), "e": "ZoomCamera",
                       "v": {"zoom": 1.3, "duration": 32, "ease": "expo", "easeDir": "In", "mode": "stage"}})
        if spec.giant_scale:
            # Gigante: la cámara se aleja para que entre entero y sube a mirarlo.
            events.append({"t": _ms(spec, ts), "e": "ZoomCamera",
                           "v": {"zoom": GIANT_ZOOM, "duration": 12, "ease": "elastic", "easeDir": "Out", "mode": "stage"}})
            for e in events:
                if e["e"] == "FocusCamera" and e["t"] >= _ms(spec, ts):
                    e["v"] = dict(GIANT_FOCUS_DAD if e["v"]["char"] == 1 else GIANT_FOCUS_BF)
            events.append({"t": _ms(spec, ts), "e": "FocusCamera", "v": dict(GIANT_FOCUS_DAD)})
        else:
            events.append({"t": _ms(spec, ts), "e": "ZoomCamera",
                           "v": {"zoom": 1.0, "duration": 8, "ease": "elastic", "easeDir": "Out", "mode": "stage"}})
        events.sort(key=lambda e: (e["t"], e["e"]))
    # Quitar duplicados consecutivos en el mismo instante (solo cámara).
    dedup = []
    for e in events:
        if dedup and dedup[-1]["t"] == e["t"] and dedup[-1]["e"] == e["e"]:
            dedup[-1] = e
        else:
            dedup.append(e)
    return dedup


def build_chart(spec: SongSpec, notes: list[Note]) -> dict:
    return {
        "version": "2.0.0",
        "scrollSpeed": dict(spec.scroll),
        "events": chart_events(spec),
        "notes": {diff: chart_notes(spec, notes_for_difficulty(notes, diff)) for diff in spec.difficulties},
        "generatedBy": "Kairo mod generator",
    }


def build_metadata(spec: SongSpec) -> dict:
    return {
        "version": "2.2.4",
        "songName": spec.name,
        "artist": "Kairo Mod",
        "charter": "Kairo Mod",
        "offsets": {},
        "playData": {
            "songVariations": list(spec.variations),
            "difficulties": list(spec.difficulties),
            "characters": {
                "player": "bf",
                "girlfriend": "gf",
                "opponent": spec.opponent,
                "opponentVocals": ["kairo"],
                "playerVocals": ["bf"],
            },
            "stage": "kairoArena",
            "noteStyle": "funkin",
            "ratings": dict(spec.ratings),
            "previewStart": spec.preview[0],
            "previewEnd": spec.preview[1],
        },
        "generatedBy": "Kairo mod generator",
        "timeChanges": [{"t": 0, "b": 0, "bpm": spec.bpm, "bt": [4, 4, 4, 4]}],
    }


def degree_to_midi(spec: SongSpec, degree: int, octave_base: int, after_transform: bool = False) -> int:
    scale = SCALES[spec.scale]
    root = NOTE_NAMES[spec.key] + 12 * (octave_base + 1)
    if after_transform:
        root += spec.root_shift_after_transform
    return root + 12 * (degree // 7) + scale[degree % 7]
