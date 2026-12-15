"""Genera charts, metadata y audio de las 3 canciones dentro de fnf-mod/kairo/."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from music import Renderer, write_ogg
from songs import SONGS, build_chart, build_metadata, compose

MOD = Path(__file__).resolve().parent.parent / "kairo"


def write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main(only: list[str]) -> None:
    for spec in SONGS:
        if only and spec.song_id not in only:
            continue
        notes = compose(spec)
        sid = spec.song_id
        write_json(MOD / "data" / "songs" / sid / f"{sid}-metadata.json", build_metadata(spec))
        write_json(MOD / "data" / "songs" / sid / f"{sid}-chart.json", build_chart(spec, notes))
        r = Renderer(spec, notes)
        write_ogg(MOD / "songs" / sid / "Inst.ogg", r.render_inst())
        write_ogg(MOD / "songs" / sid / "Voices-bf.ogg", r.render_voice("bf"))
        write_ogg(MOD / "songs" / sid / "Voices-kairo.ogg", r.render_voice("opp"))
        print(f"{sid}: {len(notes)} notas (difícil), {r.n / 44100:.1f}s")


if __name__ == "__main__":
    main(sys.argv[1:])
