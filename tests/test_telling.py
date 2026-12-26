"""The story stage: a telling written as moments, laid on the clock from its takes, held to its sources by
code and to a viewer's patience by a reader who has never met it."""

from __future__ import annotations

import json
import shutil
import sys

import pytest
import yaml

from sutradhar import gates as G
from sutradhar import pipeline as P
from sutradhar import reader, timing
from sutradhar.config import config
from sutradhar.documents import Dossier, Story, Tellings, load_doc, script_digest
from sutradhar.gates.fresh import repeated_shape
from sutradhar.gates.telling import points
from sutradhar.hindi import aksharas, numbers
from sutradhar.paths import ROOT, STARTER, episode_dir
from sutradhar.run import orchestrator as O
from sutradhar.voice.takes import TakeInfo

FACTS = [
    {"id": "vow", "claim": "Savitri says she will follow her husband.", "source": "text", "ref": "3.281", "quote": "I will follow him thither, that is my vow"},
    {"id": "sons", "claim": "Yama grants her 100 sons.", "source": "text", "ref": "3.281", "quote": "shall obtain a hundred illustrious sons"},
    {"id": "year", "claim": "Narada says he will die in one year.", "source": "text", "ref": "3.277", "quote": "destined to die one year from that day"},
]
DOSSIER = Dossier(story_id="s", sources=[{"id": "text", "title": "Mahabharata", "kind": "translation"}], facts=FACTS)
MOMENTS = [
    {"id": "m1", "say": "कुल्हाड़ी हाथ से छूट गई।", "kind": "telling", "show": "an axe falls in the grass", "hold": 1.4},
    {"id": "m2", "say": "एक वर्ष पूरा हुआ, और सत्यवान गिर पड़ा।", "facts": ["year"]},
    {"id": "m3", "say": "वह यम के पीछे चल पड़ी।", "facts": ["vow"]},
    {"id": "m4", "say": "यम ने सौ पुत्रों का वर दिया।", "facts": ["sons"], "hold": 2.0},
]


def story(moments=MOMENTS, **kw) -> Story:
    return Story(**({"scenes": [{"beat": "all of it", "colors": ["#ffaa00"], "moments": moments}]} | kw))


def take(name, speech=2.0, lead=0.1, words=()) -> TakeInfo:
    return TakeInfo(id=name, file="x", key="k", text="x", chars=1, duration=lead + speech + 0.2, lead=lead, tail=0.2, peak_dbfs=-6, rate=5, words=list(words))


def slots(s, takes=None):
    return timing.slots(s, takes or {}, config(ROOT, "")["script"])


def gate(s, d=DOSSIER):
    return G.gate_story(s, d, slots(s))


# ---------------------------------------------------------------- reading Hindi
@pytest.mark.parametrize(
    "text, found",
    [
        ("सत्ताईस युग बीत गए", {"27"}),
        ("twenty-seven ages passed", {"27"}),
        ("२७ युग", {"27"}),
        ("एक सौ आठ नाम", {"108"}),
        ("a hundred and eight names", {"108"}),
        ("साठ हज़ार पुत्र", {"60000"}),
        ("60,000 sons", {"60000"}),
        ("एक राजा और दो रानियाँ", set()),
    ],
)
def test_a_number_is_the_same_number_in_words_and_digits(text, found):
    assert numbers(text) == found


def test_aksharas_counts_conjuncts_once():
    assert [aksharas(x) for x in ("सावित्री", "क्षमा", "Yama")] == [3, 2, 2]


# ---------------------------------------------------------------- the clock
def test_the_film_is_as_long_as_its_words_and_silences():
    s = story()
    x = slots(s, {m["id"]: take(m["id"]) for m in MOMENTS})
    breath = config()["script"]["breath_s"]
    assert [round(a.end - a.spoken, 2) for a in x] == [1.4, breath, breath, 2.0]
    assert all(b.start == pytest.approx(a.end, abs=0.01) for a, b in zip(x, x[1:], strict=False)), "no two lines overlap and none is lost"
    slower = slots(s, {m["id"]: take(m["id"], 2.0 + (m["id"] == "m2")) for m in MOMENTS})
    assert slower[-1].end == pytest.approx(x[-1].end + 1.0) and slower[0].start == x[0].start
    late = slots(s, {"m1": take("m1", lead=0.6)})
    assert late[0].start >= 0.6, "a take's own silence never starts before the film"


def test_times_are_anchored_to_moments_and_words(tmp_path):
    e = episode_dir(tmp_path, "film")
    (e / "01_story").mkdir(parents=True)
    shutil.copy(ROOT / "config.yaml", tmp_path / "config.yaml")
    (e / "01_story/story.yaml").write_text(yaml.safe_dump(story().model_dump(exclude_none=True), allow_unicode=True), encoding="utf-8")
    tl = {"bpm": 60, "sections": [{"id": "a", "t": 0}, {"id": "b", "t": ["m3"]}], "cues": {"quiet": ["m1", "hold", 0.5]}}
    tl["events"] = [{"type": "chime", "sync": "word", "line": "m4", "word": "सौ"}]
    f = e / "03_timeline.yaml"

    def lay(**kw):
        f.write_text(yaml.safe_dump(tl | kw, allow_unicode=True), encoding="utf-8")
        return load_doc(e, "timeline")

    at = {x.id: x for x in timing.story_slots(e)}
    t = lay()
    assert t.sections[1].t == at["m3"].start and t.cues["quiet"] == pytest.approx(at["m1"].spoken + 0.5)
    assert [x.id for x in t.texts] == ["m1", "m2", "m3", "m4"], "every line is captioned without being written twice"
    assert t.events[0].t == at["m4"].start, "until the line is recorded, its word is its start"
    with pytest.raises(ValueError, match="no moment 'm9'"):
        lay(cues={"x": ["m9"]})


# ---------------------------------------------------------------- what code can hold a story to
def test_a_true_and_free_telling_passes():
    g = gate(story())
    assert g.passed, g.failures()


@pytest.mark.parametrize(
    "change, check",
    [
        ({"id": "m3", "say": "वह यम के पीछे चल पड़ी।"}, "every_claim_quoted"),
        ({"id": "m3", "say": "वह चल पड़ी।", "facts": ["made-up"]}, "facts_exist_in_dossier"),
        ({"id": "m3", "say": "वह सात कोस चली।", "facts": ["vow"]}, "numbers_from_sources"),
        ({"id": "m3", "say": "वह सात कोस चली।", "kind": "telling"}, "numbers_from_sources"),
        ({"id": "m3", "say": "आगे क्या हुआ, जानिए अगले भाग में।", "kind": "telling"}, "no_cliffhanger"),
        ({"id": "m3", "say": "कुल्हाड़ी हाथ से छूट गई थी।", "kind": "telling"}, "no_line_said_twice"),
        ({"id": "m3", "say": "she followed him into the dark", "kind": "telling"}, "written_in_devanagari"),
        ({"id": "m2", "say": "वह चल पड़ी।", "facts": ["vow"]}, "moment_ids_unique"),
    ],
)
def test_what_a_story_may_not_do(change, check):
    g = gate(story([*MOMENTS[:2], change, MOMENTS[3]]))
    assert not g.checks[check][0], g.checks


def test_a_worn_opening_and_a_story_with_no_research_fail():
    worn = {"id": "m1", "say": "एक बार की बात है, एक राजकुमारी थी।", "kind": "telling"}
    assert not gate(story([worn, *MOMENTS[1:]])).checks["no_cliche_opening"][0]
    assert not gate(story(), None).checks["dossier_exists"][0]


def test_what_is_kept_back_does_not_leak():
    kept = [{"facts": ["sons"], "until": "m4"}]
    assert gate(story(kept_back=kept)).passed
    early = [MOMENTS[0], MOMENTS[1] | {"facts": ["year", "sons"]}, *MOMENTS[2:]]
    assert "m2 gives away sons" in gate(story(early, kept_back=kept)).checks["kept_back_until_its_moment"][1]


def test_a_story_that_never_falls_silent_is_told_so_and_may_say_why():
    g = gate(story([{k: v for k, v in m.items() if k != "hold"} for m in MOMENTS]))
    assert not g.checks["a_silence"][0] and not g.passed
    g.reasons = {"a_silence": "the whole chase is one breath, and stopping would let her go"}
    assert g.passed


def test_every_scene_says_who_is_in_it():
    people = [{"id": "savitri", "want": "w"}]
    scene = {"beat": "b", "colors": ["#ffffff"], "moments": MOMENTS}
    who = lambda feel: gate(story(characters=people, scenes=[scene | {"feel": feel}])).checks["scenes_say_who"][0]  # noqa: E731
    assert who({"savitri": ["grief", "resolve"]}) and not who({}) and not who({"narada": "joy"})


def test_a_moment_is_heard_or_seen():
    with pytest.raises(ValueError, match="give it words"):
        story([{"id": "m1", "show": "a lamp"}])
    with pytest.raises(ValueError, match="how long it stays"):
        story([{"id": "m1", "say": "दीप", "kind": "caption"}])


# ---------------------------------------------------------------- the tellings
def tellings(**kw):
    own = [("axe", "her", "the axe falls", "A woodcutter's axe drops and his wife already knows why."),
        ("yama", "Yama", "a noose on the road", "Death walks home with a soul and hears footsteps behind him."),
        ("year", "her father", "the wedding", "A father hears that the groom has a year, and his daughter hears it too.")]  # fmt: skip
    return Tellings(**({"tellings": [{"id": i, "eyes": e, "starts": s, "keeps_back": "that she knew", "pitch": p} for i, e, s, p in own]} | kw))


def test_tellings_are_small_different_and_chosen_by_the_reader_or_for_a_reason():
    cfg = config()["story"]
    assert G.gate_tellings(tellings(), cfg).passed
    assert not G.gate_tellings(tellings(tellings=[x.model_dump() for x in tellings().tellings[:2]]), cfg).passed
    same = [tellings().tellings[0].model_dump() | {"id": i} for i in "abc"]
    assert not G.gate_tellings(tellings(tellings=same), cfg).checks["tellings_differ"][0]
    long_ = tellings()
    long_.tellings[0].pitch = "word " * (cfg["pitch_words"] + 1)
    assert not G.gate_tellings(long_, cfg).checks["pitches_are_small"][0]
    assert not G.gate_tellings(tellings(), cfg, "yama").passed, "one has to be chosen"
    assert G.gate_tellings(tellings(chosen="yama"), cfg, "yama").passed
    assert not G.gate_tellings(tellings(chosen="axe"), cfg, "yama").checks["choice_says_why"][0]
    assert G.gate_tellings(tellings(chosen="axe", why="his death is felt before Death is ever seen"), cfg, "yama").passed


# ---------------------------------------------------------------- the reader
WHOLE = {
    "retell": "A wife follows Death and wins her husband back.",
    "chooser": "she chooses to follow, and may lose herself",
    "over_at": 4,
    "shape": {"opening": "image", "turn": "choice", "ending": "speech"},
    "verdict": "tell",
    "why": "she never looks away",
}
STUB = """import json, sys, pathlib
prompt = sys.stdin.read()
log = pathlib.Path(sys.argv[1]); replies = json.loads(pathlib.Path(sys.argv[2]).read_text(encoding="utf-8"))
with log.open("a", encoding="utf-8") as f: f.write(json.dumps(prompt) + "\\n")
kind = next(k for k, mark in replies["marks"].items() if mark in prompt)
print(json.dumps({"type": "result", "result": "Here it is:\\n" + json.dumps(replies[kind])}))
"""
MARKS = {
    "stop": "everything you have seen and heard so far",
    "script": "demanding story editor",
    "facts": "You check retellings",
    "tellings": "ways to begin and tell",
}


@pytest.fixture
def studio(tmp_path):
    """A film with a reader on the machine: a script that answers as it is told and logs what it saw."""
    from conftest import SAMPLE, sample_root

    sample_root(tmp_path)
    e = episode_dir(tmp_path, SAMPLE)
    (e / "00_brief.yaml").write_text((e / "00_brief.yaml").read_text(encoding="utf-8").replace("voice: false", "voice: true"), encoding="utf-8")
    (e / "01_research/dossier.yaml").write_text(yaml.safe_dump(DOSSIER.model_dump(), allow_unicode=True), encoding="utf-8")
    (tmp_path / "stub.py").write_text(STUB, encoding="utf-8")
    replies = {
        "marks": MARKS,
        "stop": {"stay": True, "why": "I want to know"},
        "script": WHOLE,
        "facts": {"invented": []},
        "tellings": {"keep": "A", "why": "w"},
    }

    class Studio:
        root, slug, edir, log = tmp_path, SAMPLE, e, tmp_path / "asked.jsonl"

        def says(self, **kw):
            replies.update(kw)
            (tmp_path / "replies.json").write_text(json.dumps(replies), encoding="utf-8")

        def write(self, s, name="story"):
            (e / f"01_story/{name}.yaml").write_text(yaml.safe_dump(s.model_dump(exclude_none=True), allow_unicode=True), encoding="utf-8")

        def asked(self):
            return [json.loads(x) for x in self.log.read_text(encoding="utf-8").splitlines()] if self.log.exists() else []

        def reader(self, command):
            cfg = yaml.safe_load((tmp_path / "config.yaml").read_text(encoding="utf-8"))
            cfg["reader"]["with"] = [{"name": "stub", "command": command}]
            (tmp_path / "config.yaml").write_text(yaml.safe_dump(cfg, allow_unicode=True), encoding="utf-8")

        def tell(self):
            return O._tell(O.Ctx(tmp_path, SAMPLE, O.RunState(slug=SAMPLE), log=lambda *a: None))

    st = Studio()
    st.reader([sys.executable, str(tmp_path / "stub.py"), str(st.log), str(tmp_path / "replies.json")])
    st.says()
    shutil.copy(STARTER / "01_story/tellings.yaml", e / "01_story/tellings.yaml")
    (e / "01_story/story.yaml").unlink()
    return st


def test_a_story_goes_from_tellings_to_a_script_a_stranger_has_read(studio):
    out = studio.tell()
    assert out.status == "needs_author" and out.write[0].endswith("tellings.yaml")
    studio.write(tellings(), "tellings")
    out = studio.tell()
    kept = reader.load(studio.root, studio.slug).tellings.keep
    assert "chosen" in out.failures[0] and kept in ("axe", "yama", "year")
    assert "keeps_back" not in studio.asked()[0] and "that she knew" not in studio.asked()[0], "the reader sees the pitch and nothing of ours"
    studio.write(tellings(chosen=kept), "tellings")
    assert studio.tell().write == [f"episodes/{studio.slug}/01_story/story.yaml"]
    studio.write(story())
    out = studio.tell()
    assert out.status == "done" and out.outputs["lines"] == 4, out
    seen = len(studio.asked())
    assert studio.tell().status == "done" and len(studio.asked()) == seen, "an answered question is never asked again"
    r = reader.load(studio.root, studio.slug)
    assert r.script == script_digest(story().script) and r.whole.over_at == "m4" and r.round == 1
    assert "* " in next(p for p in studio.asked() if MARKS["facts"] in p), "the teller's own lines are marked for the fact check"
    directed = [m | {"direction": "softly", "hold": 1.2} for m in MOMENTS]
    studio.write(story(directed))
    assert studio.tell().status == "done" and len(studio.asked()) == seen, "a direction or a silence is not a new script"


def test_a_script_the_reader_turns_down_is_changed_or_answered_and_reaches_the_owner_in_the_end(studio):
    studio.write(tellings(), "tellings")
    studio.tell()
    studio.write(tellings(chosen=reader.load(studio.root, studio.slug).tellings.keep), "tellings")
    studio.says(script=WHOLE | {"verdict": "rewrite", "why": "nobody pays for anything", "cut": [{"line": 2, "why": "it is said again"}]})
    studio.write(story())
    out = studio.tell()
    text = " ".join(out.failures)
    assert out.status == "needs_author" and "nobody pays" in text and "cut-m2" in text and not out.repair
    f = studio.edir / reader.FILE
    d = yaml.safe_load(f.read_text(encoding="utf-8"))
    f.write_text(
        yaml.safe_dump(d | {"answers": {"cut-m2": "the year has to be said before he falls, or nobody counts it"}}, allow_unicode=True), encoding="utf-8"
    )
    assert [x.split(":")[0] for x in studio.tell().failures] == [studio.tell().failures[0].split(":")[0]], "an answered point no longer holds it"
    for n in range(config(studio.root)["reader"]["rounds"] - 1):
        assert studio.tell().status == "needs_author"
        studio.says(script=WHOLE | {"verdict": "rewrite", "why": "still nobody pays"})
        studio.write(story([MOMENTS[0] | {"say": f"कुल्हाड़ी {'फिर ' * (n + 1)}हाथ से छूट गई।"}, *MOMENTS[1:]]))
        out = studio.tell()
    assert out.status == "done" and "rewrite" in out.message, "the owner decides, with the verdict in hand"
    shown = O._reading(O.Ctx(studio.root, studio.slug, O.RunState(slug=studio.slug)), {**O.load_all(studio.edir)})
    assert shown["verdict"] == "rewrite" and shown["why"] == "still nobody pays" and shown["scripts_read"] == 3


def test_without_a_reader_the_questions_wait_as_files_for_a_clean_helper(studio):
    studio.reader(["no-such-reader-here"])
    studio.write(tellings(), "tellings")
    out = studio.tell()
    (q,) = out.outputs["questions"]
    assert out.status == "needs_author" and "Never answer one yourself" in out.message and out.write == [q.replace(".md", ".json")]
    assert "ways to begin and tell" in (studio.root / q).read_text(encoding="utf-8")
    (studio.root / out.write[0]).write_text('{"keep": "Z"}', encoding="utf-8")
    assert "does not answer the question" in studio.tell().failures[0]
    (studio.root / out.write[0]).write_text('{"keep": "B", "why": "I need to know what he hears"}', encoding="utf-8")
    assert "chosen" in studio.tell().failures[0]
    assert reader.load(studio.root, studio.slug).tellings.by == "a clean helper"


def test_everything_the_reader_said_against_it_has_to_be_met():
    s = story()
    r = reader.Reading(script=script_digest(s.script), round=1, whole=reader.Whole(**WHOLE | {"over_at": "m4"}))
    held = config()["reader"] | config()["story"]
    held |= {"after_story_s": 6.0}
    assert G.gate_reading(r, s, slots(s), held).passed
    assert not G.gate_reading(None, s, slots(s), held).passed
    assert not G.gate_reading(r, story([MOMENTS[0] | {"say": "नया वाक्य।"}, *MOMENTS[1:]]), slots(s), held).passed, "it was another script it read"
    r.stops = [reader.Stop(after="m2", stay=False, why="I do not know who this is")]
    r.invented = [reader.Point(line="m1", why="no axe falls in the source")]
    r.whole.missing = ["what she feels"]
    assert set(points(r)) == {"left-m2", "invented-m1", "missing-1"}
    assert not G.gate_reading(r, s, slots(s), held).checks["every_point_answered"][0]
    r.answers = {k: "the text has it so, and the silence after it is the answer" for k in points(r)}
    assert G.gate_reading(r, s, slots(s), held).passed
    r.whole.over_at = "m1"
    g = G.gate_reading(r, s, slots(s), held | {"after_story_s": 1.0})
    assert not g.checks["ends_with_the_story"][0] and "ends_with_the_story" in G.ADVICE


def test_a_shape_the_channel_keeps_making_is_named():
    old = {"opening": "question", "turn": "reveal", "ending": "fact"}
    films = [{"slug": f"f{i}", "shape": old} for i in range(4)]
    assert not repeated_shape({"opening": "image", "turn": "choice", "ending": "speech"}, films)
    said = repeated_shape({"opening": "image", "turn": "reveal", "ending": "speech"}, films)
    assert len(said) == 1 and "turn" in said[0] and "4 of 4" in said[0]
    assert not repeated_shape({"opening": "question", "turn": "choice", "ending": "speech"}, films), "a question may open every film"
    assert "whole shape" in repeated_shape(old, films[:1])[0]
    assert not repeated_shape(old | {"turn": "loss"}, films[:2]), "two films are no habit"


# ---------------------------------------------------------------- words already recorded
@pytest.mark.parametrize("slug", sorted(p.parent.name for p in (ROOT / "episodes").glob("*/voice")))
def test_recorded_films_are_settled_and_keep_to_their_sources(slug):
    from sutradhar.documents import load_all

    d = load_all(episode_dir(ROOT, slug))
    assert P.settled(ROOT, slug, d["script"]), "its takes are for these very words"
    g = P.story_gate(ROOT, slug, d)
    assert g.passed, g.failures()
