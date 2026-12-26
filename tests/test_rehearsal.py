"""The whole thing, from the bare command to the schedule, on a pretend YouTube: the film stops for
the owner exactly twice, uploads only after the second yes, and does nothing once it is done. The
documents, the checks, the covers and the release are the real ones, and YouTube is pretend. The
quick rehearsal puts a test pattern where the rendered film goes; the full one (`pytest -m slow`)
makes the film too."""

from __future__ import annotations

import json
import shutil
import subprocess

import pytest
import yaml
from conftest import SAMPLE_DIR, SAMPLE_STORY, SHELF, fresh_ledger, link_dir
from test_publish import FakeGoogle, turn_on, yt
from test_staging import ONE, option

from sutradhar import captions, cli, film, net, timing
from sutradhar import pipeline as P
from sutradhar.config import config
from sutradhar.documents import load_all
from sutradhar.episode import load_episode
from sutradhar.ledger import Ledger
from sutradhar.ledger.roadmap import Roadmap
from sutradhar.paths import ROOT, build_dir
from sutradhar.publish import release as R
from sutradhar.publish.youtube import YouTube
from sutradhar.review import review
from sutradhar.run.state import load_state

SLUG = "king-and-sage"
WHY = "the king turns back in the first seconds, and the film is what that cost him"


@pytest.fixture
def studio(tmp_path, monkeypatch):
    shutil.copytree(ROOT / "ledger", tmp_path / "ledger")
    shutil.copy(ROOT / "config.yaml", tmp_path / "config.yaml")
    for d in ("theatre", "node_modules"):
        link_dir(tmp_path / d, ROOT / d)
    (tmp_path / "episodes").mkdir()
    led = fresh_ledger(tmp_path)
    led.roadmap = Roadmap(playlists=[SHELF], queue=[{"story": SLUG, "tells": "a king is blessed"}])
    led.save()
    turn_on(tmp_path)
    g = FakeGoogle()
    g.caption_word = "आशीर्वाद".encode()
    monkeypatch.setattr(net, "transport", g)
    monkeypatch.setattr("sutradhar.publish.youtube.UPLOAD", "https://www.googleapis.com/upload/youtube/v3")
    monkeypatch.setattr(YouTube, "from_env", classmethod(lambda cls, root, **k: yt(tmp_path)))
    monkeypatch.setattr(cli, "ROOT", tmp_path)
    return tmp_path, g


class Author:
    """Writes what the run asks for, as an agent would, and nothing else."""

    def __init__(self, root):
        self.root, self.e = root, root / "episodes" / SLUG

    def copy(self, *names):
        for n in names:
            text = (SAMPLE_DIR / n).read_text(encoding="utf-8")
            (self.e / n).write_text(text.replace("slug: sample", f"slug: {SLUG}"), encoding="utf-8")

    def start(self, res):
        t = yaml.safe_load((ROOT / "tests/fixtures/topics.yaml").read_text(encoding="utf-8"))
        t["proposals"] = [t["proposals"][0] | {"story": SAMPLE_STORY.model_dump(exclude_defaults=True)}]
        f = self.root / res["write"][0]
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(yaml.safe_dump(t, allow_unicode=True), encoding="utf-8")

    def research(self, res):
        self.copy("00_brief.yaml", "episode.yaml", "01_research/dossier.yaml")

    def tell(self, res):
        self.copy("01_story/story.yaml")
        f = self.e / "01_story/story.yaml"
        spoken = f.read_text(encoding="utf-8").replace("say: आशीर्वाद,", "say: राजा और ऋषि,")
        f.write_text(spoken, encoding="utf-8")
        (self.e / "choices.yaml").write_text(yaml.safe_dump({"because": {"no_line_said_twice": WHY}}), encoding="utf-8")

    def go_ahead(self, res):
        assert "choose the playlist" in res["message"]
        assert cli.main(["roadmap", "place", SLUG, "--playlist", "kings", "--at", "10"]) == 0

    def plan(self, res):
        self.copy("02_bible.yaml", "03_timeline.yaml")

    def film(self, res):
        if any(f.endswith("02_staging.yaml") for f in res["write"]):
            self.staging()
        else:
            self.copy("film.mjs", "score.py")

    def staging(self):
        d = self.e / "staging"
        if d.exists():
            s = yaml.safe_load((self.e / "02_staging.yaml").read_text(encoding="utf-8"))
            for x in s["scenes"]:
                x["pick"], x["why"] = x["options"][1]["id"], "his face can be read on a phone, and the other's cannot"
        else:
            d.mkdir()
            beats = timing.beats(self.e)
            for name, x, k in (("far", 300, 0.5), ("near", 540, 1.1), ("left", 200, 0.9), ("right", 800, 0.9)):
                (d / f"{name}.mjs").write_text(ONE.format(x=x, k=k), encoding="utf-8")
            say = "what the viewer feels when the king stands"
            s = {"scenes": [
                {"beat": b.beat, "options": [option(i, f"{say} {i} in the frame", (b.t + 0.5,)) for i in ids]}
                for b, ids in ((beats[0], ("far", "near")), (beats[-1], ("left", "right")))
            ]}  # fmt: skip
        (self.e / "02_staging.yaml").write_text(yaml.safe_dump(s, allow_unicode=True), encoding="utf-8")

    def look(self, res):
        assert cli.main(["storyboard", SLUG, "--approve"]) == 0

    def review(self, res):
        f = self.root / res["write"][0]
        f.write_text(f.read_text(encoding="utf-8").replace("- [ ]", "- [x]"), encoding="utf-8")

    def release(self, res):
        self.copy("04_release.yaml")
        f = self.e / "04_release.yaml"
        r = yaml.safe_load(f.read_text(encoding="utf-8"))
        answers = {q: {"ok": True, "note": "read on the sample's own text, as a viewer meets it"} for q in config(self.root)["release"]["read_questions"]}
        r["read"] = {"digest": R.copy_digest(R.load_release(self.root, SLUG), load_all(self.e)), "answers": answers}
        f.write_text(yaml.safe_dump(r, allow_unicode=True), encoding="utf-8")


def quick_make(root, slug, **_):
    """`make` with a test pattern for the render: its gates, captions and review pack are real."""
    spec = load_episode(root, slug)
    gates = P.check(root, slug, spec.duration)
    P._stop("pre-production gates", gates)
    mp4 = build_dir(root, slug) / "output" / f"{slug}.mp4"
    tl = load_all(root / "episodes" / slug)["timeline"]
    captions.write(tl, mp4.parent, words=film.words(root, slug, tl))
    pattern = f"testsrc2=s=180x320:r={spec.fps}:d={spec.duration}"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", pattern, "-pix_fmt", "yuv420p", str(mp4)], check=True)
    (mp4.parent / "qa_report.json").write_text('{"passed": true}', encoding="utf-8")
    review(root, spec, mp4, gates)
    return {"qa": {"passed": True}, "plates": {"plates": 1, "drawn": 1}}


@pytest.mark.parametrize("how", ["quick", pytest.param("full", marks=pytest.mark.slow)])
def test_one_command_two_stops_and_the_end(studio, capsys, monkeypatch, how):
    root, google = studio
    if how == "quick":
        monkeypatch.setattr(P, "make", quick_make)
    author, stops, asked = Author(root), [], []

    def run(*a):
        capsys.readouterr()
        code = cli.main(["run", *a])
        return json.loads(capsys.readouterr().out) | {"exit": code}

    res = run()
    for _ in range(40):
        if res["status"] == "done":
            break
        if res["status"] == "ask_owner":
            stops.append(res)
            assert not google.videos and res["exit"] == 4
            assert run(SLUG)["status"] == "ask_owner", "it waits; asking again changes nothing"
            res = run(SLUG, "--approved", "haan, theek hai")
            continue
        assert res["status"] == "needs_author", res
        asked.append(res["stage"])
        getattr(author, res["stage"])(res)
        res = run(SLUG) if res.get("slug") else run()
    assert res["status"] == "done" and res["stage"] == "release", (res, asked)

    assert [s["stage"] for s in stops] == ["go_ahead", "release"], "the owner is asked twice, at these two points"
    first, second = (s["show"] for s in stops)
    assert first["story"].endswith("story.yaml") and "राजा · Kings and Sages" in first["playlist"]
    assert second["title"].startswith("Raja ne rishi") and second["goes_public"].endswith("Z") and second["film"].endswith(".mp4")
    assert [(x["check"], x["because"]) for x in second["advice_not_taken"]] == [("no_line_said_twice", WHY)]

    ((vid, v),) = google.videos.items()
    assert v["status"]["privacyStatus"] == "private" and v["status"]["publishAt"] == second["goes_public"]
    shelf = [p for p in google.playlists.values() if p["title"] == SHELF["title"]]
    assert len(shelf) == 1 and shelf[0]["items"] == [vid]
    film = Ledger.load(root).video(SLUG)
    assert film.status == "scheduled" and film.approved_at and film.youtube["id"] == vid

    calls, costs = len(google.calls), load_state(root / "episodes" / SLUG, SLUG).costs
    before = {p: p.read_bytes() for p in (root / "ledger").glob("*.yaml")}
    assert run(SLUG)["status"] == "done"
    assert len(google.calls) == calls and load_state(root / "episodes" / SLUG, SLUG).costs == costs
    assert before == {p: p.read_bytes() for p in (root / "ledger").glob("*.yaml")}, "nothing happens afterwards"
