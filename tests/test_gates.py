"""Production documents and quality gates (no rendering)."""

from __future__ import annotations

import numpy as np
import pytest

from sutradhar import gates as G
from sutradhar.documents import Bible, Brief, ShotList, Story, Timeline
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
        references=[{"work": "w", "learn": "profile acting", "avoid": "any specific puppet"}],
        palette=["#aa0000", "#ffcc66", "#225533", "#111111"],
        native_move="lamp count drives the world",
        signature_shot="s3",
        camera_grammar=["push", "pan", "crash zoom", "tilt"],
        identity={
            "music": {"ensemble": ["mridangam", "veena", "talam"], "mode": "kafi", "tonic": "E", "tempo": 90, "meter": "8", "form": "percussion builds"},
            "sound_world": ["lamp", "plank", "leather"],
            "structure": "debate",
            "opening": "lamp lit",
            "signature": "go behind the screen",
            "ending": "lamps out",
        },
    )
    d.update(kw)
    return Bible(**d)


def shots(**kw):
    """Three long takes with the camera travelling inside each (cuts at 12 and 28)."""
    return ShotList(
        shots=[
            dict(
                id="s1",
                start=0,
                end=12,
                framing="ews",
                move="track",
                key=True,
                why="open on the whole world, then find her",
                path=[{"t": 0, "framing": "ews", "on": "hut"}, {"t": 8, "framing": "fs", "on": "savitri"}],
            ),
            dict(
                id="s3",
                start=12,
                end=28,
                framing="fs",
                move="track",
                key=True,
                why="follow the pursuit to the answer",
                cut_reason="time jumps to nightfall",
                path=[{"t": 12, "framing": "fs", "on": "yama"}, {"t": 24, "framing": "cu", "on": "savitri"}],
            ),
            dict(
                id="s4",
                start=28,
                end=40,
                framing="ms",
                move="crane",
                why="release and the dawn",
                cut_reason="the realisation lands on a hard cut",
                path=[{"t": 28, "framing": "ms", "on": "yama"}, {"t": 40, "framing": "ws", "on": "sun"}],
            ),
        ]
    )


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
        key_actions=[{"name": "kneel", "t0": 14, "t1": 15}, {"name": "rise", "t0": 30, "t1": 31}],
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


def test_bible_must_be_its_own_film():
    b = bible()
    assert G.gate_bible(b, [], "savitri").passed
    same = [{"slug": "x", "identity": b.declared()}]
    g = G.gate_bible(b, same, "savitri")
    assert not g.checks["identity_its_own"][0]
    other = bible(
        palette=["#f2ead8", "#1b1b1b", "#c0392b"],
        camera_grammar=["locked page", "drift with the water", "rise over the field", "hold on a face"],
        identity={
            "music": {"ensemble": ["dotara", "khol", "swarmandal"], "mode": "khamaj", "tonic": "A", "tempo": 112, "meter": "6", "form": "a song"},
            "sound_world": ["rain", "mud", "rice fields"],
            "structure": "an order taken literally",
            "opening": "rain on a dry field",
            "signature": "a boy becomes the wall of a breach",
            "ending": "the teacher names him",
        },
    )
    assert G.gate_bible(other, same, "savitri").passed


def test_films_in_the_one_house_look_are_told_apart_by_what_they_make_of_it():
    """Every film shares the house look, so sharing it is no clash; and an older film's ledger
    entry that still records a look, medium, motion or lettering is not held against a new one."""
    from sutradhar.identity import declared_clashes

    b = bible()
    old = {**bible(palette=["#f2ead8", "#1b1b1b", "#c0392b"], camera_grammar=["locked page", "hold on a face"]).declared(), "look": "tholu"}
    old.update(medium="painted puppets on a lamp-lit stage", motion="on ones", lettering="gold plaques")
    old["music"] = {"ensemble": ["dotara", "khol"], "mode": "khamaj", "meter": "6"}
    old.update(sound_world=["rain"], structure="an order taken literally", opening="rain", signature="a wall of a breach", ending="named")
    new = {**b.declared(), "look": "tholu", "medium": old["medium"], "motion": old["motion"], "lettering": old["lettering"]}
    assert declared_clashes(new, old) == []


def test_an_approved_film_is_not_judged_against_itself_or_after():
    b = bible()
    reg = [{"slug": "x", "identity": b.declared()}, {"slug": "savitri", "identity": b.declared()}]
    assert G.gate_bible(b, reg, "savitri").passed


def test_bible_band_must_be_playable():
    b = bible()
    b.identity.music.ensemble = ["mridangam", "theremin"]
    g = G.gate_bible(b, [], "savitri")
    assert not g.checks["ensemble_playable"][0]


def test_contrast_ratio_known_values():
    assert G.contrast_ratio("#000000", "#ffffff") == pytest.approx(21.0, rel=1e-3)
    assert G.contrast_ratio("#777777", "#777777") == pytest.approx(1.0)


def test_shots_gate():
    r = G.gate_shots(shots(), DUR, bible())
    assert r.passed, r.failures()


def test_shots_allow_quick_cuts_but_reject_empty_or_duplicate_takes():
    rows = [dict(id=f"c{i}", start=i * 2.5, end=(i + 1) * 2.5, framing="fs", why="because it matters", cut_reason="a new angle") for i in range(16)]
    rows[0]["key"] = True
    assert G.gate_shots(ShotList(shots=rows), DUR).passed
    assert G.gate_shots(ShotList(shots=[dict(rows[0], end=DUR)]), DUR).passed
    rows[1]["id"] = "c0"
    assert not G.gate_shots(ShotList(shots=rows), DUR).checks["valid_takes"][0]
    rows[1].update(id="c1", end=2.5)
    assert not G.gate_shots(ShotList(shots=rows), DUR).checks["valid_takes"][0]


def test_shots_gate_wants_a_reason_for_each_cut_and_ordered_paths():
    s = shots()
    s.shots[1].cut_reason = ""
    s.shots[2].path[0].t = 5.0  # before the take starts
    r = G.gate_shots(s, DUR)
    assert not r.checks["every_cut_has_reason"][0]
    assert not r.checks["camera_paths_inside_takes"][0]


def test_aksharas_counts_conjuncts_once():
    assert G.aksharas("सावित्री") == 3  # सा वि त्री
    assert G.aksharas("क्षमा") == 2
    assert G.aksharas("Yama") == 2


def test_timeline_gate_and_sync():
    tl = timeline()
    r = G.gate_timeline(tl, DUR, shots())
    assert r.passed, r.failures()
    bad = timeline(events=[{"t": 2.1, "type": "step", "sync": "beat"}])
    assert not G.gate_timeline(bad, DUR).checks["cue_sync_within_one_frame"][0]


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


def test_subject_visibility_and_pops():
    from PIL import Image

    a = np.full((200, 200, 3), 40, np.uint8)
    a[50:150, 50:150] = 220
    L = G.luma(Image.fromarray(a))
    assert G.subject_visibility(L, (50, 50, 150, 150))["visible"]
    flat = G.luma(Image.fromarray(np.full((200, 200, 3), 90, np.uint8)))
    assert not G.subject_visibility(flat, (50, 50, 150, 150))["visible"]
    f = 1 / 30
    probe = {str(round(i * f, 5)): {"joints": {"hand": [100 + (200 if i == 2 else 0), 100]}} for i in range(5)}
    assert G.joint_pops(probe)


def test_joint_pop_on_a_declared_contact_is_allowed():
    def fr(x):
        return {"joints": {"hero.handF": [x, 0.0]}}

    probe = {f"{1.0:.4f}": fr(0), f"{1.0 + G.FRAME:.4f}": fr(100), f"{1.0 + 2 * G.FRAME:.4f}": fr(101)}
    assert G.joint_pops(probe), "a sudden stop with no contact is a pop"
    assert not G.joint_pops(probe, contacts=[("hero", 1.0 + G.FRAME)]), "a stop on the hero's own contact is not"
    assert G.joint_pops(probe, contacts=[("villain", 1.0 + G.FRAME)]), "someone else's contact does not excuse it"


def test_a_flip_is_not_a_pop_but_a_jump_without_one_is():
    def fr(x, face):
        return {"joints": {"yama.handB": [x, 0.0]}, "subjects": [{"id": "yama", "face": face}]}

    t = [f"{1.0 + i * G.FRAME:.4f}" for i in range(3)]
    flipped = {t[0]: fr(0, 1), t[1]: fr(100, -1), t[2]: fr(101, -1)}
    assert not G.joint_pops(flipped), "the hide is mirrored on purpose as the figure turns"
    still = {t[0]: fr(0, 1), t[1]: fr(100, 1), t[2]: fr(101, 1)}
    assert G.joint_pops(still), "the same jump with no flip is a pop"


# ---------------------------------------------------------------- real-world picture checks
def frame(**kw):
    d = {"subjects": [], "texts": [], "joints": {}, "scale": [], "contacts": [], "ground": None, "camera": None}
    d.update(kw)
    return d


def ent(i, kind, metres, ppm, soft=False):
    return {"id": i, "kind": kind, "metres": metres, "px": metres * ppm, "soft": soft}


def test_world_kinds_are_read_from_world_js():
    k = G.world_kinds()
    assert k["person"] == (1.4, 1.95) and k["tree"][0] >= 4


def test_scale_check_catches_a_tiny_tree_and_mixed_scales():
    kinds = G.world_kinds()
    ok = {"1.0000": frame(scale=[ent("savitri", "person", 1.58, 300), ent("banyan", "tree", 12, 300), ent("cow", "cow", 1.3, 302)])}
    assert G.scale_problems(ok, kinds) == ([], [])
    # the old film: a 1.7 m tree, and a hut drawn at another scale than the people
    bad = {"1.0000": frame(scale=[ent("savitri", "person", 1.58, 300), ent("tree", "tree", 1.7, 300), ent("hut", "hut", 3.9, 120)])}
    mixed, odd = G.scale_problems(bad, kinds)
    assert mixed and any("tree" in o for o in odd)
    # a far tree drawn small in a parallax layer is soft: not compared
    far = {"1.0000": frame(scale=[ent("savitri", "person", 1.58, 300), ent("far", "tree", 12, 90, soft=True)])}
    assert G.scale_problems(far, kinds)[0] == []


def test_ground_check_catches_floating_and_sunk_feet():
    gr = {"a": [0, 1500], "b": [1080, 1500], "ppm": 300}
    sub = lambda low, **kw: {"id": "s", "box": [400, 900, 600, 1500], "low": low, **kw}
    assert G.ground_problems({"1": frame(ground=gr, subjects=[sub(1503)])}) == ([], [])
    assert G.ground_problems({"1": frame(ground=gr, subjects=[sub(1450)])})[0]  # 17 cm up
    assert G.ground_problems({"1": frame(ground=gr, subjects=[sub(1560)])})[1]  # 20 cm down
    assert G.ground_problems({"1": frame(ground=gr, subjects=[sub(1300, air=True)])}) == ([], [])


def test_head_collision():
    a = {"id": "a", "headC": [500, 700], "headR": 40}
    b = {"id": "b", "headC": [530, 700], "headR": 40}
    c = {"id": "c", "headC": [700, 700], "headR": 40}
    assert G.head_collisions({"1": frame(subjects=[a, b])})
    assert not G.head_collisions({"1": frame(subjects=[a, c])})


def test_contact_check_needs_the_tool_on_the_target():
    tl = timeline(events=[{"t": 2.0, "type": "chop", "who": "satyavan", "target": "trunk"}])
    hit = {"2.0000": frame(contacts=[{"id": "satyavan.trunk", "tool": [500, 1000], "target": [505, 1002], "ppm": 300}])}
    assert G.contact_problems(hit, tl) == []
    air = {"2.0000": frame(contacts=[{"id": "satyavan.trunk", "tool": [500, 1000], "target": [560, 1000], "ppm": 300}])}
    assert "cm from the trunk" in G.contact_problems(air, tl)[0]
    assert "no contact" in G.contact_problems({"2.0000": frame()}, tl)[0]
    assert "not probed" in G.contact_problems({}, tl)[0]


def test_camera_check():
    smooth = [{"t": i / 30, "x": 540 + 200 * (i / 30), "y": 960, "zoom": 1.0, "rot": 0} for i in range(120)]
    assert G.camera_problems(smooth, cuts=[]) == []
    jumped = [dict(c, x=c["x"] + (300 if i >= 60 else 0)) for i, c in enumerate(smooth)]
    assert any("speed" in p for p in G.camera_problems(jumped, cuts=[]))
    # the same jump on a cut is what a cut is for
    assert G.camera_problems(jumped, cuts=[jumped[60]["t"]]) == []


def test_no_control_rods_anywhere():
    """Rods were drawn to a fixed screen line and never matched the puppets; they are gone
    for good. Nothing in the engine or an episode may draw them again."""
    import re

    pat = re.compile(r"\brod\s*\(|\brods\s*:")
    hits = []
    for base in (ROOT / "engine", ROOT / "episodes"):
        for f in base.rglob("*.js"):
            for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
                if pat.search(line):
                    hits.append(f"{f.relative_to(ROOT)}:{n}")
    assert not hits, hits


def test_a_turning_figure_is_never_drawn_edge_on():
    """A hide squashed to a sliver mid-turn reads as a stick, the same fault as a rod. Every
    figure must take its turn width from turnSquash, whose narrowest is a third of the hide."""
    import re
    import subprocess

    src = (ROOT / "engine" / "look" / "figures.js").read_text(encoding="utf-8")
    assert not re.search(r"Math\.max\(\s*0\.0\d+\s*,\s*Math\.abs\(\s*turn", src)
    mod = (ROOT / "engine" / "figure.js").as_uri()
    code = f"import {{turnSquash}} from '{mod}'; console.log(JSON.stringify([0, 0.01, 0.5, 1, -1].map(turnSquash)))"
    try:
        out = subprocess.run(["node", "--input-type=module", "-e", code], capture_output=True, text=True, timeout=60)
    except FileNotFoundError:
        pytest.skip("node not installed")
    assert out.returncode == 0, out.stderr
    import json

    w = json.loads(out.stdout.strip().splitlines()[-1])
    assert min(w) >= 0.3 and w[3] == 1 and w[4] == 1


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


def test_words_must_not_cover_faces_or_feet():
    cap = {"id": "line", "box": [200, 1550, 880, 1650]}
    walker = {"id": "s", "box": [480, 1100, 600, 1640], "headC": [540, 1160], "headR": 40}
    on_feet = frame(texts=[cap], subjects=[walker], joints={"s.footF": [560, 1630], "s.footB": [520, 1630]})
    assert "feet" in G.text_cover_problems({"1": on_feet})[0]
    clear = frame(texts=[cap], subjects=[walker], joints={"s.footF": [560, 1500], "s.footB": [520, 1500]})
    assert G.text_cover_problems({"1": clear}) == []
    face = frame(texts=[cap], subjects=[dict(walker, headC=[540, 1600])], joints={})
    assert "face" in G.text_cover_problems({"1": face})[0]


def test_words_lying_on_the_sea_cover_nothing_beneath_it():
    cap = {"id": "line", "box": [200, 1550, 880, 1650]}
    riser = {"id": "s", "box": [480, 1400, 600, 2400], "headC": [540, 1480], "headR": 84}
    sea = {"a": [-100, 1440], "b": [1180, 1440], "ppm": 128}
    under = frame(texts=[cap], subjects=[riser], joints={"s.footF": [560, 1600]})
    under["ground"] = sea  # the caption lies on the sea; her feet and chin are under the water
    assert G.text_cover_problems({"1": under}) == []
    shore = frame(texts=[cap], subjects=[dict(riser, headC=[540, 1580])], joints={})
    shore["ground"] = dict(sea, a=[-100, 1700], b=[1180, 1700])  # the caption is up on the land
    assert "face" in G.text_cover_problems({"1": shore})[0]


def test_a_sun_must_rise_in_clear_sky():
    who = {"id": "satyavan", "key": True, "box": [300, 1300, 1000, 1500]}
    behind = {"1.0": frame(subjects=[who], sky=[{"id": "dawn_sun", "c": [800, 1450], "r": 90}])}
    clear = {"1.0": frame(subjects=[who], sky=[{"id": "dawn_sun", "c": [800, 600], "r": 90}])}
    assert G.sky_problems(behind) == ["dawn_sun behind satyavan@1.0s"]
    assert not G.sky_problems(clear)
    title = {"id": "title", "box": [308, 333, 771, 507], "kind": "title"}
    touching = {"1.0": frame(texts=[title], sky=[{"id": "sun", "c": [830, 470], "r": 70}])}
    below = {"1.0": frame(texts=[title], sky=[{"id": "sun", "c": [830, 600], "r": 70}])}
    assert G.sky_problems(touching) == ["sun under title@1.0s"]
    assert not G.sky_problems(below)


def _sky(t, **b):
    return {f"{t:.1f}": {"sky": [{"id": "sun", "r": 70, "alpha": 1.0, "vis": 1.0, **b}] if b else []}}


def test_a_sun_that_rises_and_sets_moves_naturally():
    probe = {}
    for i in range(10):  # rises out of the hills, crosses slowly, sets again
        t = i * 0.2
        vis = 0.0 if i in (0, 9) else min(1.0, 0.05 * 3 ** (min(i, 9 - i) - 1))
        probe.update(_sky(t, c=[500 + 20 * i, 900 - 15 * i], vis=vis) if vis > 0 else _sky(t))
    assert not G.sky_motion_problems(probe)


def test_a_sun_may_not_fade_pop_or_jump():
    fading = {**_sky(0.0, c=[800, 600]), **_sky(0.2, c=[800, 600], alpha=0.4)}
    assert G.sky_motion_problems(fading) == ["sun fades (alpha 0.4)@0.2s"]
    popping = {**_sky(0.0), **_sky(0.2, c=[800, 600], vis=0.9)}
    assert G.sky_motion_problems(popping) == ["sun pops in@0.2s"]
    vanishing = {**_sky(0.0, c=[800, 600], vis=0.9), **_sky(0.2)}
    assert G.sky_motion_problems(vanishing) == ["sun vanishes@0.2s"]
    jumping = {**_sky(0.0, c=[800, 600]), **_sky(0.2, c=[800, 900])}
    assert G.sky_motion_problems(jumping) == ["sun jumps 1500px/s@0.2s"]


def test_a_cut_may_change_the_sky():
    cut = {**_sky(0.0), **_sky(0.2, c=[800, 600], vis=0.9), **_sky(0.4, c=[100, 300], vis=0.9)}
    assert not G.sky_motion_problems(cut, cuts=[0.1, 0.3])
    assert G.sky_motion_problems(cut) == ["sun pops in@0.2s", "sun jumps 3807px/s@0.4s"]


def test_off_frame_subjects_are_not_judged():
    assert G.on_screen_fraction([-400, 900, -200, 1500]) == 0
    assert G.on_screen_fraction([100, 900, 300, 1500]) == 1
    assert 0.4 < G.on_screen_fraction([-100, 900, 100, 1500]) < 0.6


# ---------------------------------------------------------------- acting and costume
def test_emotions_are_read_from_puppet_js():
    faces = G.emotion_faces()
    assert len(faces) == 15
    assert {"neutral", "joy", "grief", "anger", "fear", "surprise", "asleep"} <= set(faces)
    assert faces["grief"]["tear"] == 1 and faces["joy"]["mouth"] == 1


def test_every_beat_must_say_what_each_character_feels():
    cast = [{"id": "savitri", "want": "w", "change": "c"}, {"id": "yama", "want": "w", "change": "c"}]
    bs = [dict(b.model_dump(), feel={"savitri": ["grief", "resolve"], "yama": "stern"}) for b in story().beats]
    assert G.gate_story(story(characters=cast, beats=bs), DUR).checks["beats_declare_feelings"][0]
    missing = [dict(b, feel={}) if i == 2 else b for i, b in enumerate(bs)]
    assert not G.gate_story(story(characters=cast, beats=missing), DUR).checks["beats_declare_feelings"][0]
    unknown = [dict(b, feel={"savitri": "melancholy-ish"}) for b in bs]
    assert not G.gate_story(story(characters=cast, beats=unknown), DUR).checks["beats_declare_feelings"][0]
    stranger = [dict(b, feel={"narada": "joy"}) for b in bs]
    assert not G.gate_story(story(characters=cast, beats=stranger), DUR).checks["beats_declare_feelings"][0]
    assert G.gate_story(story(), DUR).passed, "a story with no characters is not asked for feelings"


def _face_sub(expr, blink=1.0, **kw):
    return {"id": "savitri", "box": [400, 900, 600, 1500], "headC": [500, 950], "headR": 40, "expr": expr, "blink": blink, **kw}


def test_faces_must_play_the_beat():
    faces = G.emotion_faces()
    s = story(beats=[dict(b.model_dump(), feel={"savitri": "grief"}) for b in story().beats])
    good = {f"{t / 2:.4f}": frame(subjects=[_face_sub(faces["grief"])]) for t in range(80)}
    assert G.feeling_problems(good, s) == []
    smiling = {f"{t / 2:.4f}": frame(subjects=[_face_sub(faces["joy"])]) for t in range(80)}
    assert G.feeling_problems(smiling, s)
    # off screen she is not judged
    gone = {f"{t / 2:.4f}": frame(subjects=[_face_sub(faces["joy"], box=[-900, 900, -700, 1500])]) for t in range(80)}
    assert G.feeling_problems(gone, s) == []


def test_a_face_that_never_blinks_is_a_mask():
    assert not G.frozen_faces({"1.0000": frame(subjects=[_face_sub({}, blink=3.0)])})
    assert G.frozen_faces({"4.0000": frame(subjects=[_face_sub({}, blink=9.0)])})
    assert not G.frozen_faces({"1.0000": frame(subjects=[_face_sub({}, blink=9.0)])}), "before the first blink is due"
    assert not G.frozen_faces({"1.0000": frame(subjects=[_face_sub({}, blink=None)])}), "a figure with eyes closed reports none"


def test_legs_must_stay_inside_the_clothes():
    assert not G.bare_legs({"1.0000": frame(subjects=[_face_sub({}, bare=0)])})
    assert G.bare_legs({"1.0000": frame(subjects=[_face_sub({}, bare=3)])}) == ["savitri@1.0000s 3 points"]


def test_no_head_inside_another_characters_clothes():
    sari = [[300, 1200], [700, 1200], [700, 1500], [300, 1500]]
    wearer = {"id": "savitri", "box": [300, 800, 700, 1500], "headC": [480, 850], "headR": 40, "cloth": sari}
    inside = {"id": "satyavan", "box": [400, 1200, 900, 1500], "headC": [500, 1350], "headR": 40}
    resting = {"id": "satyavan", "box": [400, 1150, 900, 1500], "headC": [500, 1185], "headR": 40}
    assert G.cloth_overlaps({"1.0000": frame(subjects=[wearer, inside])}) == ["satyavan head in savitri's clothes @1.0000s"]
    assert not G.cloth_overlaps({"1.0000": frame(subjects=[wearer, resting])}), "a head resting on the lap is fine"
    lifted = dict(inside, soft=True)
    assert not G.cloth_overlaps({"1.0000": frame(subjects=[wearer, lifted])}), "lifted toward the lamp, the two do not stack"


def _figure(t, depth=0.0, alpha=1.0, key=True):
    return {"id": "hero", "key": key, "box": [300, 600, 700, 1500], "depth": depth, "alpha": alpha}


def test_key_figure_may_soften_only_entering_or_leaving():
    seq = lambda ds: {f"{i * 0.2:.1f}": {"subjects": [_figure(0, d)]} for i, d in enumerate(ds)}
    # pressing on and lifting off at the ends of a take is staging
    assert not G.sharpness_problems(seq([0.5, 0.3, 0.0, 0.0, 0.0, 0.4, 0.9]))
    # a lift in the middle of the action, sharp on both sides, is a blur fault
    assert G.sharpness_problems(seq([0.0, 0.0, 0.45, 0.45, 0.0])) == ["hero soft 0.4-0.6s"]
    # half see-through mid-take counts as soft too
    mid_fade = {"0.0": {"subjects": [_figure(0)]}, "0.2": {"subjects": [_figure(0, alpha=0.6)]}, "0.4": {"subjects": [_figure(0)]}}
    assert G.sharpness_problems(mid_fade) == ["hero soft 0.2-0.2s"]


def test_sharpness_ignores_shadows_and_takes_apart():
    shadow = {f"{i * 0.2:.1f}": {"subjects": [_figure(0, d, key=False)]} for i, d in enumerate([0, 0.6, 0])}
    assert not G.sharpness_problems(shadow)
    # soft at the end of one take and sharp in the next is not "both sides"
    two = {"0.0": {"subjects": [_figure(0)]}, "0.2": {"subjects": [_figure(0, 0.5)]}, "0.4": {"subjects": [_figure(0)]}}
    assert not G.sharpness_problems(two, cuts=[0.3])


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
        key_actions=[],
    )
    assert G.gate_timeline(tl, DUR).passed
    tl.silences = [(1, 6)]
    assert not G.gate_timeline(tl, DUR).checks["music_flows_on"][0], "the music never stops for seconds"
    tl.silences = [(1, 1.4)]
    tl.sections[0].t = DUR
    assert not G.gate_timeline(tl, DUR).checks["section_times"][0]
    tl.key_actions = timeline().key_actions
    tl.key_actions[0].t1 = DUR + 1
    assert not G.gate_timeline(tl, DUR).checks["key_action_times"][0]


def test_story_must_name_one_incident_told_whole():
    g = G.gate_story(story(arc={"incident": "the whole Ramayana", "want": "", "obstacle": "", "turn": "", "resolution": ""}), DUR)
    assert not g.checks["one_incident_told_whole"][0]
    assert G.gate_story(story(), DUR).checks["one_incident_told_whole"][0]


def _held_probe(move: float, lid: float = 0.0, secs: float = 3.0):
    import math as _m

    pr = {}
    for i in range(int(secs / 0.2) + 1):
        t = i * 0.2
        d = move * _m.sin(t * 2)
        pr[f"{t:.4f}"] = {
            "subjects": [{"id": "hero", "box": [300, 600, 700, 1600], "expr": {"lid": lid}}],
            "joints": {"hero.head": [500, 700 + d], "hero.footF": [520, 1580], "hero.handF": [560, 1000 + d], "hero.handB": [440, 1000]},
        }
    return pr


def test_a_figure_held_dead_still_fails_and_a_breathing_one_passes():
    from sutradhar.gates.picture import frozen_figures

    assert frozen_figures(_held_probe(0.0))
    assert not frozen_figures(_held_probe(4.0))
    assert not frozen_figures(_held_probe(0.0, lid=1.0))  # eyes shut: asleep or dead may lie still
    assert not frozen_figures(_held_probe(0.0, secs=2.0))  # too short a hold to read as a cut-out


# ---------------------------------------------------------------- the gates judge each figure at its depth
def test_scale_check_compares_things_at_their_depth():
    kinds = G.world_kinds()
    far = dict(ent("bhima", "person", 1.9, 300 * 0.7), ds=0.7)
    assert G.scale_problems({"1": frame(scale=[ent("arjuna", "person", 1.82, 300), far])}, kinds)[0] == []
    assert G.scale_problems({"1": frame(scale=[ent("arjuna", "person", 1.82, 300), dict(far, ds=1)])}, kinds)[0]


def test_ground_check_measures_feet_from_their_own_floor():
    gr = {"a": [0, 1500], "b": [1080, 1500], "ppm": 300, "hz": 700}
    sub = lambda low, ds: {"id": "s", "box": [400, 900, 600, 1500], "low": low, "ds": ds}
    assert G.ground_problems({"1": frame(ground=gr, subjects=[sub(700 + 800 * 0.8, 0.8)])}) == ([], [])
    assert G.ground_problems({"1": frame(ground=gr, subjects=[sub(1500, 0.8)])})[1]  # sunk below its floor
    # older probe data, with no horizon or depth, is judged on the ground line as before
    old = {"a": [0, 1500], "b": [1080, 1500], "ppm": 300}
    assert G.ground_problems({"1": frame(ground=old, subjects=[{"id": "s", "box": [400, 900, 600, 1500], "low": 1500}])}) == ([], [])


def test_heads_and_clothes_at_different_depths_do_not_collide():
    a = {"id": "a", "headC": [500, 700], "headR": 40, "lane": 0}
    b = {"id": "b", "headC": [530, 700], "headR": 40, "lane": 1.7}
    assert not G.head_collisions({"1": frame(subjects=[a, b])})
    assert G.head_collisions({"1": frame(subjects=[a, dict(b, lane=0.2)])})
    # the head inside the sari, but the head's owner stands 1.7 m behind the wearer: no body in cloth
    sari = [[300, 1200], [700, 1200], [700, 1500], [300, 1500]]
    wearer = {"id": "savitri", "box": [300, 800, 700, 1500], "headC": [480, 850], "headR": 40, "cloth": sari, "lane": 0}
    inside = {"id": "satyavan", "box": [400, 1200, 900, 1500], "headC": [500, 1350], "headR": 40, "lane": 1.7}
    assert not G.cloth_overlaps({"1.0000": frame(subjects=[wearer, inside])})
    assert G.cloth_overlaps({"1.0000": frame(subjects=[wearer, dict(inside, lane=0.3)])})


def place(i, lane, span, **kw):
    return {
        "id": i,
        "lane": lane,
        "ds": 7.5 / (7.5 + lane),
        "span": span,
        "feet": [span[0] + 0.1, span[1] - 0.1],
        "lying": False,
        "wet": False,
        "wade": False,
        "touching": [],
        **kw,
    }


def subj(i):
    return {"id": i, "box": [300, 600, 700, 1500]}


def test_two_bodies_in_one_lane_may_not_overlap_unless_they_touch():
    a, b = place("a", 0, [1.0, 1.5]), place("b", 0.2, [1.2, 1.7])
    fr = lambda *ps: {"1": frame(subjects=[subj(p["id"]) for p in ps], places=list(ps))}
    assert G.room_problems(fr(a, b))
    assert not G.room_problems(fr(a, dict(b, lane=1.7)))
    assert not G.room_problems(fr(dict(a, touching=["b"]), b))


def test_nobody_stands_on_a_body():
    lying = place("nakula", 1.7, [3.0, 4.8], lying=True)
    assert G.standing_on_bodies({"1": frame(subjects=[subj("nakula"), subj("bhima")], places=[lying, place("bhima", 1.6, [3.6, 4.0])])})
    assert not G.standing_on_bodies({"1": frame(subjects=[subj("nakula"), subj("bhima")], places=[lying, place("bhima", -0.3, [3.6, 4.0])])})


def test_a_figure_may_not_stand_inside_a_tree():
    tree = {"id": "tree7", "kind": "tree", "span": [-1.97, -1.03], "d": 1.2}
    fr = lambda lane: {"1": frame(subjects=[subj("arjuna")], places=[place("arjuna", lane, [-1.6, -1.2])], solids=[tree])}
    assert G.set_piece_clashes(fr(1.3)) and not G.set_piece_clashes(fr(-0.3))


def test_only_an_actor_told_to_wade_stands_in_water():
    fr = lambda **kw: {"1": frame(subjects=[subj("yaksha")], places=[place("yaksha", 3.0, [14, 15], wet=True, **kw)])}
    assert G.wading_problems(fr()) and not G.wading_problems(fr(wade=True))


def test_staging_checks_judge_only_visible_sharp_bodies_on_the_floor():
    a, b = place("a", 0, [1.0, 1.5]), place("b", 0.2, [1.2, 1.7])
    soft = dict(subj("b"), soft=True)
    assert not G.room_problems({"1": frame(subjects=[subj("a"), soft], places=[a, b])})
    assert not G.room_problems({"1": frame(subjects=[subj("a")], places=[a, b])})  # b not on screen
    assert not G.room_problems({"1": frame(subjects=[subj("a"), subj("b")], places=[a, dict(b, span=None)])})
    tree = {"id": "tree7", "kind": "tree", "span": [1.2, 1.6], "d": 0.1}
    assert not G.set_piece_clashes({"1": frame(subjects=[subj("a")], places=[dict(a, span=None)], solids=[tree])})
    lying = place("n", 0, [0.5, 2.5], lying=True)
    assert not G.standing_on_bodies({"1": frame(subjects=[subj("n"), subj("a")], places=[lying, dict(a, feet=None)])})
    # older probe data, with no places at all, is not judged
    assert G.room_problems({"1": frame()}) == []


def test_a_body_in_the_air_takes_no_room_on_the_floor():
    """A leap or a flight over someone is not standing in them: an airborne place (the stage marks
    `air` when the figure flies or its root is lifted off the floor) is judged by none of the
    staging checks, whether the place itself or its subject says so."""
    a, b = place("a", 0, [1.0, 1.5]), place("b", 0.2, [1.2, 1.7])
    lying = place("n", 0, [0.5, 2.5], lying=True)
    tree = {"id": "tree7", "kind": "tree", "span": [1.2, 1.6], "d": 0.1}
    flying = dict(subj("b"), air=True)
    # grounded, the same spans clash: the checks are not loosened
    assert G.room_problems({"1": frame(subjects=[subj("a"), subj("b")], places=[a, b])})
    assert G.standing_on_bodies({"1": frame(subjects=[subj("n"), subj("b")], places=[lying, b])})
    assert G.set_piece_clashes({"1": frame(subjects=[subj("b")], places=[b], solids=[tree])})
    for subs, pb in (([subj("a"), subj("b")], dict(b, air=True)), ([subj("a"), flying], b)):
        assert not G.room_problems({"1": frame(subjects=subs, places=[a, pb])})
        assert not G.standing_on_bodies({"1": frame(subjects=[subj("n"), *subs[1:]], places=[lying, pb])})
        assert not G.set_piece_clashes({"1": frame(subjects=subs[1:], places=[pb], solids=[tree])})
    # the grounded body under the leap is still judged against the others on the floor
    assert G.room_problems({"1": frame(subjects=[subj("a"), subj("b"), subj("c")], places=[a, dict(b, air=True), place("c", 0, [1.1, 1.6])])})


def test_staging_problems_collapse_into_spans_of_time_and_say_how_far():
    a, b = place("a", 0, [1.0, 1.5]), place("b", 0.2, [1.2, 1.7])
    probe = {f"{t / 30:.4f}": frame(subjects=[subj("a"), subj("b")], places=[a, b]) for t in range(60)}
    probe["2.5000"] = frame(subjects=[subj("a"), subj("b")], places=[a, b])
    out = G.room_problems(probe)
    assert len(out) == 1 and "a" in out[0] and "b" in out[0] and "0.30 m" in out[0] and "0.0-2.5s" in out[0]


def test_a_far_figure_breathing_is_not_frozen():
    from sutradhar.gates.picture import frozen_figures

    def at(ds):
        pr = _held_probe(0.65)  # a breath of about 1.3 px on screen
        for d in pr.values():
            d["subjects"][0]["ds"] = ds
        return pr

    assert frozen_figures(at(1))  # as now: under 1.5 px reads as a cut-out
    assert not frozen_figures(at(0.8))  # 1.3 px drawn at 0.8 is 1.6 px of the figure's own movement


def test_words_cover_the_feet_of_a_figure_standing_in_front_of_the_floor_line():
    cap = {"id": "line", "box": [200, 1480, 880, 1600]}
    gr = {"a": [0, 1500], "b": [1080, 1500], "ppm": 300, "hz": 700}
    near = {"id": "s", "box": [480, 1000, 600, 1560], "headC": [540, 1060], "headR": 40, "ds": 1.15}
    front = frame(texts=[cap], subjects=[near], ground=gr, joints={"s.footF": [560, 1560]})
    hit = G.text_cover_problems({"1": front})
    assert hit and "feet" in hit[0]
    far = {"id": "s", "box": [480, 900, 600, 1340], "headC": [540, 950], "headR": 30, "ds": 0.8}
    back = frame(texts=[cap], subjects=[far], ground=gr, joints={"s.footF": [560, 1340]})
    assert G.text_cover_problems({"1": back}) == []


def test_a_flash_never_hides_a_key_action():
    s = shots()
    s.shots[1].transition = "flash"  # into s3 at 12 s
    ok = G.gate_timeline(timeline(), DUR, s)
    assert ok.checks["key_actions_seen"][0]  # the kneel at 14 s is clear of the 0.3 s flash
    hidden = G.gate_timeline(timeline(key_actions=[{"name": "kneel", "t0": 11.9, "t1": 12.4}, {"name": "rise", "t0": 30, "t1": 31}]), DUR, s)
    assert not hidden.checks["key_actions_seen"][0]


def _flier(t, x, y, body, cam_x=0.0, air=True):
    """One probe frame of a flier whose chest is at world (x, y) and whose body (feet to head,
    world units, y down) is `body`; the camera follows it at zoom 0.1."""
    cam = {"x": cam_x, "y": 0.0, "zoom": 0.1, "rot": 0.0, "metres": 10}
    scr = lambda p: [540 + (p[0] - cam["x"]) * 0.1, 960 + (p[1] - cam["y"]) * 0.1]  # noqa: E731
    head = (x + body[0] / 2, y + body[1] / 2)
    feet = (x - body[0] / 2, y - body[1] / 2)
    box = [400, 800, 700, 1100]
    sub = {"id": "hero", "air": air, "box": box, "alpha": 1, "depth": 0}
    return {"subjects": [sub], "camera": cam, "joints": {"hero.head": scr(head), "hero.footF": scr(feet), "hero.footB": scr(feet)}}


def _flight(body_at, speed=1500.0, until=2.0, follow=True, air=True):
    probe = {}
    for i in range(int(until / 0.1) + 1):
        t = round(i * 0.1, 4)
        x = speed * t
        probe[f"{t:.4f}"] = _flier(t, x, 0.0, body_at(t), cam_x=x if follow else 0.0, air=air)
    return probe


def test_a_flier_must_fly_with_its_body_along_its_way():
    along = _flight(lambda t: (650, 0))
    upright = _flight(lambda t: (0, -650))
    hunched = _flight(lambda t: (380, -520))  # bent at the hips, legs hanging: about 54 degrees off
    assert not G.flight_problems(along), "lying along its way is flight"
    assert G.flight_problems(upright), "standing upright while it races sideways is not"
    assert G.flight_problems(hunched), "nor is bending forward with its legs hanging"
    assert not G.flight_problems(_flight(lambda t: (0, -650), air=False)), "a figure on the ground is judged elsewhere"


def test_a_flare_a_hover_a_fall_and_a_cut_are_not_flight_problems():
    flare = _flight(lambda t: (0, -650) if 1.0 <= t < 1.25 else (650, 0))
    assert not G.flight_problems(flare), "swinging upright for a moment (a flare, a turn) passes"
    hover = _flight(lambda t: (0, -650), speed=200.0)
    assert not G.flight_problems(hover), "slower than its own length a second, it hovers however it holds itself"
    fall = {}
    for i in range(21):
        t = round(i * 0.1, 4)
        fall[f"{t:.4f}"] = _flier(t, 0.0, 1500.0 * t, (0, -650))
    assert not G.flight_problems(fall), "dropping feet first is a fall or a descent, not flight"
    jumpy = _flight(lambda t: (0, -650) if t < 1.0 else (650, 0), speed=0.0)
    for k, fr in jumpy.items():
        if float(k) >= 1.0:
            fr["joints"] = {n: [p[0] + 400, p[1]] for n, p in fr["joints"].items()}
    assert not G.flight_problems(jumpy, cuts=[1.0]), "a cut is meant to jump: no way is measured across it"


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


def test_captions_must_clear_shorts_bottom_ui_and_right_rail():
    assert G.SAFE["bottom"] <= 1530 and G.SAFE["right"] >= 920
    # Bottom-center caption fits cleanly inside Shorts safe zone
    v1 = frame(texts=[{"id": "c1", "kind": "subtitle", "box": [152, 1360, 928, 1514]}])
    assert G.text_safe_problems({"1.0": v1}) == []
    # Top title card uses upper sky where right-rail buttons do not sit
    title = frame(texts=[{"id": "title", "kind": "title", "box": [110, 340, 970, 500]}])
    assert G.text_safe_problems({"1.0": title}) == []
    # Old y=1600 plaque (Shorts bottom chrome overlap) and x>935 caption (right-rail icons) fail
    low = frame(texts=[{"id": "old", "kind": "subtitle", "box": [152, 1540, 928, 1660]}])
    right = frame(texts=[{"id": "wide", "kind": "subtitle", "box": [152, 1360, 980, 1506]}])
    assert G.text_safe_problems({"1.0": low}) == ["old@1.0s"]
    assert G.text_safe_problems({"1.0": right}) == ["wide@1.0s"]
