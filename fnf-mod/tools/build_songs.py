"""Genera charts, metadata y audio de las canciones (y sus variaciones) dentro de fnf-mod/kairo/."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from music import Renderer, write_ogg
from songs import ALL_SPECS, build_chart, build_metadata, compose

MOD = Path(__file__).resolve().parent.parent / "kairo"


def write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main(only: list[str]) -> None:
    for spec in ALL_SPECS:
        if only and spec.song_id not in only:
            continue
        notes = compose(spec)
        sid, sfx = spec.song_id, spec.suffix
        write_json(MOD / "data" / "songs" / sid / f"{sid}-metadata{sfx}.json", build_metadata(spec))
        write_json(MOD / "data" / "songs" / sid / f"{sid}-chart{sfx}.json", build_chart(spec, notes))
        r = Renderer(spec, notes)
        write_ogg(MOD / "songs" / sid / f"Inst{sfx}.ogg", r.render_inst())
        write_ogg(MOD / "songs" / sid / f"Voices-bf{sfx}.ogg", r.render_voice("bf"))
        write_ogg(MOD / "songs" / sid / f"Voices-kairo{sfx}.ogg", r.render_voice("opp"))
        print(f"{sid}{sfx}: {len(notes)} notas ({spec.difficulties[-1]}), {r.n / 44100:.1f}s")


if __name__ == "__main__":
    main(sys.argv[1:])
