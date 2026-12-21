"""Production documents and quality gates (no rendering)."""

from __future__ import annotations

import numpy as np
import pytest

from sutradhar import gates as G
from sutradhar.documents import Bible, Brief, Story, Timeline
from sutradhar.paths import ROOT

DUR = 40.0


def story(**kw):
    beats = [
        {"t": 0, "end": 8, "beat": "hook", "intensity": 0.6, "colors": ["#ffaa00"]},
        {"t": 8, "end": 16, "beat": "want", "intensity": 0.3, "colors": ["#aa5500"]},
        {"t": 16, "end": 26, "beat": "turn", "intensity": 0.7, "colors": ["#550000"]},
        {"t": 26, "end": 34, "beat": "peak", "intensity": 0.95, "colors": ["#ffffff"]},
        {"t": 34, "end": 40, "beat": "echo", "intensity": 0.4, "colors": ["#ffaa00"]},
    ]
    d = dict(
        logline="x",
        arc={
            "incident": "a sage tests a prince at the lamp",
            "want": "the prince wants the sage's teaching",
            "obstacle": "the sage asks a riddle he cannot answer",
            "turn": "he answers with silence and the lamp flares",
            "resolution": "the sage lights a second flame for him",
        },
        structures=[{"name": n, "summary": "s"} for n in ("journey", "debate", "countdown")],
        chosen="debate",
        hook={"t": 1.5, "what": "a lamp flares"},
        turn_at=22,
        ending_echo="the same lamp, now two flames",
        beats=beats,
        facts=[{"claim": "c", "source": "Mahabharata, Vana Parva"}],
    )
    d.update(kw)
    return Story(**d)


def bible(**kw):
    d = dict(
        tone="t",
        palette=["#aa0000", "#ffcc66", "#225533", "#111111"],
        cast=[
            {"id": "chandra", "identity": "chandra", "role": "the moon", "names": ["चंद्रमा", "चाँद"]},
            {"id": "nakshatra", "identity": "nakshatra(1)", "role": "his wives", "names": ["बहनें"]},
            {"id": "daksha", "identity": "daksha", "names": ["दक्ष"]},
        ],
        places=[{"id": "sea", "set": "seaShore"}, {"id": "court", "set": "court"}, {"id": "stage", "set": "film"}],
        music={"ensemble": ["tanpura", "bansuri", "tabla"], "lead": "bansuri", "mode": "kafi", "tonic": "E", "tempo": 66, "meter": "8", "form": "f"},
        sound_world=["the sea"],
    )
    d.update(kw)
    return Bible(**d)


def timeline(**kw):
    d = dict(
        bpm=90,
        sections=[
            {"id": "a", "t": 0, "environment": "hearth", "pace": "slow", "instruments": ["veena"]},
            {"id": "b", "t": 12, "environment": "hearth", "pace": "fast", "instruments": ["mridangam", "veena"]},
            {"id": "c", "t": 30, "environment": "hearth", "pace": "still", "instruments": ["reed"]},
        ],
        events=[{"t": 2.0, "type": "step", "sync": "beat"}, {"t": 2.333, "type": "tap", "sync": "offbeat"}],
        texts=[{"id": "title", "t0": 1, "t1": 4, "text": "सावित्री", "kind": "title"}],
        silences=[(11.0, 11.35), (27.4, 27.75)],
        silence_reasons=["hush before entering", "hush before blessing"],
        bridges=[{"t": 12, "kind": "J", "sound": "drum"}, {"t": 28, "kind": "L", "sound": "lamp"}],
    )
    d.update(kw)
    return Timeline(**d)


def test_brief_passes_with_empty_registry():
    assert G.gate_brief(Brief(slug="savitri", topic="Savitri", duration=DUR), []).passed


def test_brief_rejects_repeat_topic():
    reg = [{"slug": "old", "topic": "Savitri"}]
    assert not G.gate_brief(Brief(slug="savitri", topic="savitri", duration=DUR), reg).passed


def test_story_checks_placement_without_prescribing_emotion_or_structure():
    flat = [dict(b.model_dump(), intensity=0.5) for b in story().beats]
    assert G.gate_story(story(hook={"t": 1.5, "what": "a flare"}, turn_at=22, beats=flat), DUR).passed
    for hook in ({"t": 5, "what": "late hook"}, {"t": 41, "what": "late"}, {"what": "missing time"}, {"t": 1, "what": ""}):
        assert not G.gate_story(story(hook=hook), DUR).checks["hook_in_film"][0]
    assert not G.gate_story(story(turn_at=-1), DUR).checks["turn_in_film"][0]
    assert not G.gate_story(story(turn_at=39), DUR).checks["turn_in_film"][0]
    assert not G.gate_story(story(turn_at=5), DUR).checks["turn_in_film"][0]


def test_story_catches_gap_in_beats():
    bs = [b.model_dump() for b in story().beats]
    bs[2]["t"] = 17
    assert not G.gate_story(story(beats=bs), DUR).checks["beats_cover_film"][0]


def test_aksharas_counts_conjuncts_once():
    assert G.aksharas("सावित्री") == 3  # सा वि त्री
    assert G.aksharas("क्षमा") == 2
    assert G.aksharas("Yama") == 2


def test_timeline_reports_times_outside_film():
    tl = timeline(events=[{"t": 99, "type": "step"}])
    r = G.gate_timeline(tl, DUR)
    assert not r.checks["times_inside_film"][0]


def test_text_reading_time():
    tl = timeline(texts=[{"id": "long", "t0": 1, "t1": 2, "text": "यमराज भी उसकी बुद्धि के आगे हार गए", "kind": "subtitle"}])
    assert not G.gate_timeline(tl, DUR).checks["text_reading_time"][0]


def test_silence_and_band_measures():
    sr = 8000
    t = np.arange(sr * 4) / sr
    x = 0.5 * np.sin(2 * np.pi * 440 * t)
    x[sr * 2 : int(sr * 2.6)] = 0.0
    res = G.measure_silences(np.stack([x, x], 1), sr, [(2.0, 2.6), (0.5, 1.0)])
    assert res[0]["ok"] and not res[1]["ok"]
    bass = 0.5 * np.sin(2 * np.pi * 60 * t)
    assert G.band_balance(bass, sr) > 0 > G.band_balance(x, sr)


def _review_pack(tmp_path, gates_pass=True, qa_pass=True):
    import json

    from sutradhar import review as S

    out = tmp_path / "output"
    out.mkdir()
    mp4 = out / "film.mp4"
    mp4.write_bytes(b"not really a video")
    (out / "qa_report.json").write_text(json.dumps({"passed": qa_pass}))
    rev = tmp_path / "review"
    rev.mkdir()
    g = G.GateResult("picture")
    g.add("contact", gates_pass, "")
    gates = [g]
    (rev / "gates.json").write_text(json.dumps([g.as_dict() for g in gates]))
    (rev / "REVIEW.md").write_text(S.review_checklist("film", mp4, gates))
    return S, rev, mp4


def test_approve_refuses_an_unticked_review(tmp_path):
    S, rev, mp4 = _review_pack(tmp_path)
    with pytest.raises(S.ReviewError, match="not ticked"):
        S.approve(rev, mp4)
    assert not (rev / "approved.json").exists()


def test_approve_signs_off_a_fully_ticked_review(tmp_path):
    S, rev, mp4 = _review_pack(tmp_path)
    md = rev / "REVIEW.md"
    md.write_text(md.read_text().replace("- [ ]", "- [x]"))
    rec = S.approve(rev, mp4)
    assert rec["checked"] == [k for k, _ in S.REVIEW_ITEMS]
    assert (rev / "approved.json").exists()


def test_approve_refuses_a_changed_video_or_failed_gate(tmp_path):
    S, rev, mp4 = _review_pack(tmp_path, gates_pass=False)
    md = rev / "REVIEW.md"
    md.write_text(md.read_text().replace("- [ ]", "- [x]"))
    with pytest.raises(S.ReviewError, match="gates not all passed"):
        S.approve(rev, mp4)
    (tmp_path / "b").mkdir()
    S, rev, mp4 = _review_pack(tmp_path / "b")
    md = rev / "REVIEW.md"
    md.write_text(md.read_text().replace("- [ ]", "- [x]"))
    mp4.write_bytes(b"a different render")
    with pytest.raises(S.ReviewError, match="video changed"):
        S.approve(rev, mp4)


def test_every_beat_says_who_is_in_it():
    cast = [{"id": "savitri", "want": "w", "change": "c"}, {"id": "yama", "want": "w", "change": "c"}]
    bs = [dict(b.model_dump(), feel={"savitri": ["grief", "resolve"], "yama": "stern"}) for b in story().beats]
    assert G.gate_story(story(characters=cast, beats=bs), DUR).checks["beats_declare_who"][0]
    missing = [dict(b, feel={}) if i == 2 else b for i, b in enumerate(bs)]
    assert not G.gate_story(story(characters=cast, beats=missing), DUR).checks["beats_declare_who"][0]
    stranger = [dict(b, feel={"narada": "joy"}) for b in bs]
    assert not G.gate_story(story(characters=cast, beats=stranger), DUR).checks["beats_declare_who"][0]
    assert G.gate_story(story(), DUR).passed, "a story with no characters is not asked who is in each beat"


def test_sound_continuity_checks():
    sr = 8000
    t = np.arange(sr * 8) / sr
    tone = 0.4 * np.sin(2 * np.pi * 220 * t)
    hole = tone.copy()
    hole[int(sr * 4.0) : int(sr * 4.6)] = 0.0  # switched off and on: dead air and a hard cut
    assert G.dead_air(hole, sr) and G.dead_air(hole, sr)[0].startswith("4.00-4.60s")
    assert G.abrupt_cuts(hole, sr) and G.abrupt_cuts(hole, sr)[0].startswith("3.9")
    fade = np.where(t < 3.4, 1.0, np.where(t < 4.6, 10 ** (-3 * np.clip((t - 3.4) / 0.6, 0, 1)), np.clip((t - 4.6) / 0.4, 0, 1)))
    hush = tone * fade + 1e-4 * np.sin(2 * np.pi * 900 * t)  # dies at an even dB rate, room tone stays
    assert not G.dead_air(hush, sr) and not G.abrupt_cuts(hush, sr)
    # the music bed may go away inside a declared hush, not for seconds before it
    music = tone.copy()
    music[int(sr * 1.5) : int(sr * 4.6)] = 0.0
    gaps = G.music_gaps(music, sr, [(4.0, 4.6)])
    assert len(gaps) == 1 and gaps[0].startswith("1.50-")
    # a hush is a held breath (at most MAX_HUSH_S): the bed may dip through it, never stop for longer
    music = tone.copy()
    music[int(sr * 4.0) : int(sr * 4.35)] = 0.0
    assert not G.music_gaps(music, sr, [(4.0, 4.35)])
    music = tone.copy()
    music[int(sr * 3.6) : int(sr * 4.6)] = 0.0
    assert G.music_gaps(music, sr, [(4.0, 4.6)]), "a long declared silence no longer excuses the music stopping"


def test_short_beats_and_endings_are_valid_but_empty_intervals_fail():
    beats = [{"t": i * 2, "end": i * 2 + 2, "beat": f"b{i}", "intensity": 0.3 + 0.03 * i, "colors": ["#ffffff"]} for i in range(19)]
    beats.append({"t": 38, "end": 40, "beat": "peak", "intensity": 0.95, "colors": ["#ffffff"]})
    g = G.gate_story(story(beats=beats), DUR)
    assert g.passed
    beats[-1]["end"] = 38
    assert not G.gate_story(story(beats=beats), DUR).checks["beat_intervals"][0]


def test_one_musical_texture_and_a_held_breath_are_valid():
    tl = timeline(
        sections=[dict(t=0, id="room", environment="hearth", pace="still", instruments=["veena"])],
        silences=[(1, 1.4)],
        silence_reasons=["A held breath in the dark"],
    )
    assert G.gate_timeline(tl, DUR).passed
    tl.silences = [(1, 6)]
    assert not G.gate_timeline(tl, DUR).checks["music_flows_on"][0], "the music never stops for seconds"
    tl.silences = [(1, 1.4)]
    tl.sections[0].t = DUR
    assert not G.gate_timeline(tl, DUR).checks["section_times"][0]


def test_story_must_name_one_incident_told_whole():
    g = G.gate_story(story(arc={"incident": "the whole Ramayana", "want": "", "obstacle": "", "turn": "", "resolution": ""}), DUR)
    assert not g.checks["one_incident_told_whole"][0]
    assert G.gate_story(story(), DUR).checks["one_incident_told_whole"][0]


def _rt_script():
    from sutradhar.documents import Line, Script

    return Script(lines=[Line(id="a", text="एक बार की बात है।", facts=["f"]), Line(id="b", text="सब खुश हुए।", facts=["f"])])


def test_a_narrated_script_is_read_through_on_its_own_words_before_voices():
    from sutradhar.config import config
    from sutradhar.documents import Answer, ReadThrough, script_digest
    from sutradhar.gates import gate_read_through

    s = _rt_script()
    assert not gate_read_through(None, s).passed
    why = "the first line says who and where, enough to follow"
    questions = list(config()["story_edit"]["questions"])
    assert len(questions) == 11
    full = {q: Answer(ok=True, note=why) for q in questions}
    unapproved = ReadThrough(script=script_digest(s), answers=full, approved=False)
    assert not gate_read_through(unapproved, s).checks["owner_approved"][0]
    good = ReadThrough(script=script_digest(s), answers=full, approved=True)
    assert gate_read_through(good, s).passed
    # the script changed since: read it again
    s2 = _rt_script()
    s2.lines[1].text = "सब बहुत खुश हुए।"
    assert not gate_read_through(good, s2).checks["read_on_this_script"][0]
    # a voice direction is not the words: no new read needed
    s3 = _rt_script()
    s3.lines[0].direction = "warmly"
    assert gate_read_through(good, s3).passed
    # a no, a missing answer and a bare tick each hold it back
    no = good.model_copy(update={"answers": {**full, "hook": Answer(ok=False, note="opens on a date, nobody wants to know more")}})
    assert not gate_read_through(no, s).checks["nothing_left_open"][0]
    some = good.model_copy(update={"answers": {k: v for k, v in full.items() if k != "ending"}})
    assert not gate_read_through(some, s).checks["every_question_answered"][0]
    bare = good.model_copy(update={"answers": {**full, "turns": Answer(ok=True, note="yes")}})
    assert not gate_read_through(bare, s).checks["answers_say_why"][0]
    # the editor may ask questions of their own
    extra = good.model_copy(update={"answers": {**full, "pun": Answer(ok=True, note="the pun on 'yojan' lands in Hindi")}})
    assert gate_read_through(extra, s).passed


def test_timeline_gate_and_sync():
    r = G.gate_timeline(timeline(), DUR)
    assert r.passed, r.failures()
    bad = timeline(events=[{"t": 2.1, "type": "step", "sync": "beat"}])
    assert not G.gate_timeline(bad, DUR).checks["cue_sync_within_one_frame"][0]


# ---------------------------------------------------------------- the bible
def test_bible_casts_and_places_from_the_library():
    g = G.gate_bible(bible(), root=ROOT)
    assert g.passed, g.failures()
    g = G.gate_bible(bible(cast=[{"id": "x", "identity": "garuda", "names": ["गरुड़"]}]), root=ROOT)
    assert not g.checks["cast_in_library"][0], "a character the library lacks is added to theatre/cast first"
    g = G.gate_bible(bible(places=[{"id": "moon", "set": "moonPalace"}]), root=ROOT)
    assert not g.checks["places_in_library"][0]
    dup = bible().cast + [bible().cast[0]]
    assert not G.gate_bible(bible(cast=[c.model_dump() for c in dup]), root=ROOT).checks["cast_ids_distinct"][0]


def test_bible_casts_everyone_the_story_has_and_names_them():
    s = story(characters=[{"id": "chandra", "want": "w"}, {"id": "shiva", "want": "w"}])
    g = G.gate_bible(bible(), s, ROOT)
    assert not g.checks["story_cast"][0] and "shiva" in g.checks["story_cast"][1]
    unnamed = bible(cast=[{"id": "chandra", "identity": "chandra"}])
    assert not G.gate_bible(unnamed, story(characters=[{"id": "chandra", "want": "w"}]), ROOT).checks["cast_named"][0]


def test_bible_band_must_be_playable_and_led_by_its_lead():
    m = bible().music.model_dump()
    assert not G.gate_bible(bible(music={**m, "ensemble": ["theremin"]}), root=ROOT).checks["ensemble_playable"][0]
    assert not G.gate_bible(bible(music={**m, "lead": "santoor"}), root=ROOT).checks["lead_in_ensemble"][0]
    assert not G.gate_bible(bible(music={**m, "mode": "dorian"}), root=ROOT).checks["mode_known"][0]


# ---------------------------------------------------------------- the director's plan
CFG = {"shot_s": [1.8, 4.5], "max_shot_s": 9.0, "max_transition_share": 0.45}


def shot(t0, t1, place="sea", move="push", kind="cut"):
    return {"t0": t0, "t1": t1, "place": place, "size": "wide", "angle": None, "move": move, "in": {"kind": kind, "dur": 0.5}}


def test_plan_paced_and_varied_like_the_references():
    moves = ["push", "pull", "panL", "panR", "rise", "sink"]
    shots = [shot(i * 3, i * 3 + 3, place=("sea", "court")[i % 2], move=moves[i % 6]) for i in range(10)]
    g = G.gate_plan({"shots": shots}, CFG, {"sea", "court"})
    assert g.passed, g.failures()


def test_plan_catches_slow_cutting_long_holds_and_repeated_moves():
    slow = [shot(i * 8, i * 8 + 8, move=("push", "pull")[i % 2]) for i in range(5)]
    assert not G.gate_plan({"shots": slow}, CFG).checks["shot_pace"][0]
    held = [shot(0, 3, move="push"), shot(3, 14, move="pull"), shot(14, 17, move="push")]
    assert not G.gate_plan({"shots": held}, CFG).checks["no_long_holds"][0]
    same = [shot(0, 3, move="push"), shot(3, 6, move="push"), shot(6, 9, move="pull")]
    assert "3" in G.gate_plan({"shots": same}, CFG).checks["camera_moves_vary"][1]


def test_plan_wants_cuts_to_lead_and_every_place_in_the_bible():
    soft = [shot(i * 3, i * 3 + 3, move=("push", "pull")[i % 2], kind="dissolve" if i else "cut") for i in range(6)]
    assert not G.gate_plan({"shots": soft}, CFG).checks["cuts_lead"][0]
    stray = [shot(0, 3), shot(3, 6, place="moon", move="pull"), shot(6, 9)]
    g = G.gate_plan({"shots": stray}, CFG, {"sea"})
    assert not g.checks["places_in_bible"][0] and "moon" in g.checks["places_in_bible"][1]
    assert not G.gate_plan({"shots": [{**stray[0], "place": None}] + stray[1:]}, CFG).checks["every_shot_placed"][0]


# ---------------------------------------------------------------- who is on screen
def still(t, *ids, texts=(), head=None):
    subs = [{"id": i, "box": [0, 0, 10, 10], "head": head or [540, 600], "r": 60, "key": True} for i in ids]
    return {"t": t, "subjects": subs, "texts": list(texts)}


def test_continuity_sees_the_story_and_the_narration_on_screen():
    st = story(
        beats=[
            {"t": 0, "end": 20, "beat": "the moon and his wives", "feel": {"chandra": "joy"}},
            {"t": 20, "end": 40, "beat": "the curse", "feel": {"daksha": "anger"}},
        ]
    )
    stills = [still(5, "chandra", "nakshatra3"), still(25, "daksha"), still(32, "daksha", "chandra")]
    lines = [("चंद्रमा की सत्ताईस बहनें", 2, 8, []), ("दक्ष ने चंद्रमा को श्राप दिया।", 24, 31, [])]
    g = G.gate_continuity(stills, st, bible(), lines)
    assert g.passed, g.failures()


def test_continuity_catches_a_character_who_is_spoken_of_but_not_seen():
    st = story(beats=[{"t": 0, "end": 40, "beat": "the curse", "feel": {"daksha": "anger", "chandra": "fear"}}])
    stills = [still(5, "daksha"), still(25, "daksha")]
    g = G.gate_continuity(stills, st, bible(), [("दक्ष ने चंद्रमा को श्राप दिया।", 4, 8, [])])
    assert not g.checks["story_on_screen"][0] and "chandra" in g.checks["story_on_screen"][1]
    assert "chandra named at 4.0s" in g.checks["named_on_screen"][1]
    # a line may name someone on purpose without showing them (a source, reported speech)
    g = G.gate_continuity(
        stills, story(beats=[{"t": 0, "end": 40, "beat": "b", "feel": {"daksha": "anger"}}]), bible(), [("दक्ष ने चंद्रमा को श्राप दिया।", 4, 8, ["chandra"])]
    )
    assert g.passed, g.failures()


def test_names_match_whole_words_only():
    """चंद्रमा in a line does not bring चंद्र-anything else on screen, and a danda ends a word."""
    st = story(beats=[{"t": 0, "end": 40, "beat": "b", "feel": {}}])
    g = G.gate_continuity([still(5, "daksha")], st, bible(), [("ये दक्षिण की कथा है।", 2, 6, [])])
    assert g.checks["named_on_screen"][0], "दक्षिण is not दक्ष"
    g = G.gate_continuity([still(5)], st, bible(), [("वो दक्ष।", 2, 6, [])])
    assert not g.checks["named_on_screen"][0]


def test_captions_stay_in_the_safe_zone_and_off_faces():
    st = story(beats=[{"t": 0, "end": 40, "beat": "b", "feel": {}}])
    ok = still(5, "daksha", texts=[[200, 1433, 880, 1514]], head=[540, 900])
    assert G.gate_continuity([ok], st, bible(), []).passed
    low = still(6, texts=[[200, 1540, 880, 1660]])
    wide = still(7, texts=[[100, 1433, 980, 1514]])
    g = G.gate_continuity([low, wide], st, bible(), [])
    assert g.checks["captions_in_safe_zone"][1].count("s") >= 2 and not g.checks["captions_in_safe_zone"][0]
    face = still(8, "daksha", texts=[[200, 1433, 880, 1514]], head=[540, 1440])
    assert not G.gate_continuity([face], st, bible(), []).checks["captions_clear_faces"][0]


# ---------------------------------------------------------------- the rendered film
REF = {"motion_median": [1.6, 2.57], "motion_tolerance": 0.8, "still_share": [0.149, 0.294], "still_tolerance": 1.3, "max_walled_share": 0.08}


def test_render_gate_holds_the_film_to_the_reference_films():
    good = {"motion_median": 2.2, "still_share": 0.13, "walled_share": 0.03, "music_gaps": []}
    assert G.gate_render(good, REF).passed
    g = G.gate_render({**good, "motion_median": 0.9, "still_share": 0.5, "walled_share": 0.3, "music_gaps": [[40.1, 41.0]]}, REF)
    assert {k for k, (ok, _) in g.checks.items() if not ok} == {"always_moving", "rarely_still", "frame_never_walled", "music_never_drops"}


def test_measure_reads_motion_and_the_music_bed():
    from sutradhar.gates import film as F

    x = np.zeros((40, 128, 72), np.float32)
    x[::2] += 10  # a picture that changes every frame
    m = F.picture(x)
    assert m["motion_median"] > 5 and m["still_share"] < 0.1
    assert F.picture(np.zeros((40, 128, 72), np.float32))["still_share"] == 1.0


def test_a_narrated_film_ends_soon_after_its_last_spoken_word():
    words = {"last": [["सत्य", 33.2, 34.0]]}
    assert G.gate_timeline(timeline(), 36.5, words=words).checks["ending_not_drawn_out"][0]
    g = G.gate_timeline(timeline(), DUR, words=words)
    assert not g.checks["ending_not_drawn_out"][0], "six seconds of music after the last word"
    # a film without takes (written or wordless) has no last word to measure from
    assert G.gate_timeline(timeline(), DUR).checks["ending_not_drawn_out"][0]
