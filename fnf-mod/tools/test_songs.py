"""Pruebas de las charts generadas (python3 -m pytest fnf-mod/tools)."""

from songs import SONGS, STEPS_PER_BAR, VARIATIONS, build_chart, build_metadata, compose, notes_for_difficulty


def test_lanes_and_sides_are_valid():
    for spec in SONGS:
        chart = build_chart(spec, compose(spec))
        for diff, notes in chart["notes"].items():
            assert notes, f"{spec.song_id} {diff} sin notas"
            assert all(0 <= n["d"] <= 7 for n in notes)
            assert any(n["d"] < 4 for n in notes) and any(n["d"] >= 4 for n in notes)


def test_no_duplicate_note_same_lane_same_time():
    for spec in SONGS:
        chart = build_chart(spec, compose(spec))
        for diff, notes in chart["notes"].items():
            keys = [(n["t"], n["d"]) for n in notes]
            assert len(keys) == len(set(keys)), f"{spec.song_id} {diff}"


def test_sustain_ends_before_next_note_in_same_strumline():
    for spec in SONGS:
        chart = build_chart(spec, compose(spec))
        for diff, notes in chart["notes"].items():
            for side in (0, 1):
                ns = sorted((n for n in notes if n["d"] // 4 == side), key=lambda n: n["t"])
                for a, b in zip(ns, ns[1:]):
                    assert a["t"] + a.get("l", 0) < b["t"], f"{spec.song_id} {diff} t={a['t']}"


def test_difficulty_density_increases():
    for spec in SONGS:
        notes = compose(spec)
        e, n, h = (len(notes_for_difficulty(notes, d)) for d in ("easy", "normal", "hard"))
        assert e < n <= h, (spec.song_id, e, n, h)


def test_notes_fit_inside_song():
    for spec in SONGS:
        last = max(n.step + n.length_steps for n in compose(spec))
        assert last <= (spec.total_bars - 2) * STEPS_PER_BAR


def test_awakened_notes_only_after_transform_and_only_opponent():
    spec = next(s for s in SONGS if s.song_id == "limite-roto")
    notes = compose(spec)
    aw = [n for n in notes if n.kind == "kairo-awakened"]
    assert aw and all(n.side == "opp" and n.step >= spec.transform_step for n in aw)
    assert any(n.side == "opp" and n.step >= spec.transform_step for n in notes)
    assert not any(n.side == "opp" and n.step >= spec.transform_step and n.kind is None for n in notes)


def test_metadata_shape():
    for spec in SONGS:
        m = build_metadata(spec)
        pd = m["playData"]
        assert pd["characters"]["opponent"] == "kairo"
        assert pd["stage"] == "kairoArena"
        assert set(pd["difficulties"]) == {"easy", "normal", "hard"}
        assert m["timeChanges"][0]["bpm"] == spec.bpm


def test_deterministic():
    for spec in SONGS:
        assert build_chart(spec, compose(spec)) == build_chart(spec, compose(spec))


def test_gigante_solo_nightmare_y_mas_dificil():
    from songs import VARIATIONS

    giant = next(s for s in VARIATIONS if s.variation == "gigante")
    base = next(s for s in SONGS if s.song_id == "limite-roto")
    assert "gigante" in build_metadata(base)["playData"]["songVariations"]
    md = build_metadata(giant)
    assert md["playData"]["difficulties"] == ["nightmare"]
    assert md["playData"]["songVariations"] == []
    chart = build_chart(giant, compose(giant))
    assert set(chart["notes"]) == {"nightmare"} and set(chart["scrollSpeed"]) == {"nightmare"}
    hard = [n for n in build_chart(base, compose(base))["notes"]["hard"] if n["d"] < 4]
    night = [n for n in chart["notes"]["nightmare"] if n["d"] < 4]
    assert len(night) > len(hard) * 1.3
    # Tiene acordes (dos flechas a la vez) y nunca la misma flecha repetida en el mismo instante.
    times = [n["t"] for n in night]
    assert len(times) != len(set(times))
    assert len({(n["t"], n["d"]) for n in night}) == len(night)


def test_gigante_camara_se_aleja_al_transformarse():
    from songs import GIANT_ZOOM, VARIATIONS

    giant = next(s for s in VARIATIONS if s.variation == "gigante")
    events = build_chart(giant, compose(giant))["events"]
    ts_ms = giant.transform_step * giant.step_ms
    zooms = [e for e in events if e["e"] == "ZoomCamera" and abs(e["t"] - ts_ms) < 1]
    assert zooms and zooms[0]["v"]["zoom"] == GIANT_ZOOM
    late_focus = [e for e in events if e["e"] == "FocusCamera" and e["t"] >= ts_ms]
    assert late_focus and all("y" in e["v"] for e in late_focus)


def test_gigante_usa_forma_demonio():
    giant = next(s for s in VARIATIONS if s.variation == "gigante")
    assert build_metadata(giant)["playData"]["characters"]["opponent"] == "kairo-gigante"
    notes = compose(giant)
    dm = [n for n in notes if n.kind == "kairo-demon"]
    assert dm and all(n.side == "opp" and n.step >= giant.transform_step for n in dm)
    assert not any(n.kind == "kairo-awakened" for n in notes)
