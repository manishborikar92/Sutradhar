"""A film's format decides its picture size, its longest length and where captions stand. Only the
Short is switched on; a wide film made here goes through the same pipeline, so a longer format can
be added in config.yaml without changing it."""

from __future__ import annotations

import json

import numpy as np
import pytest
import soundfile as sf
import yaml
from conftest import SAMPLE
from PIL import Image

from sutradhar import film, pipeline
from sutradhar import gates as G
from sutradhar.config import config, film_config, film_format, format_of
from sutradhar.documents import load_all, load_doc
from sutradhar.episode import load_episode
from sutradhar.paths import ROOT, episode_dir
from sutradhar.publish import release as R
from sutradhar.publish import thumbnail as TH

WIDE = {
    "size": [1280, 720],
    "max_duration_s": 1200,
    "safe": {"top": 40, "left": 64, "right": 1216, "bottom": 680},
    "captions": {"bottom_y": 660, "max_line_width": 900},
    "guide": "docs/formats/wide.md",
    "settings": {
        "story": {**config()["story"], "first_thought_s": 12.0},
        "elevenlabs": {"film_credit_budget": 5000},
        "film": {**config()["film"], "shot_s": [3.0, 9.0], "max_shot_s": 20.0},
        "release": {"format_hashtag": ""},
        "thumbnail": {"min_text_share": 0.1},
    },
}


def edit(path, **changes):
    d = yaml.safe_load(path.read_text(encoding="utf-8")) | changes
    path.write_text(yaml.safe_dump(d, allow_unicode=True, sort_keys=False), encoding="utf-8")


@pytest.fixture
def wide(sample):
    edit(sample / "config.yaml", formats=config()["formats"] | {"wide": WIDE})
    edit(episode_dir(sample, SAMPLE) / "00_brief.yaml", format="wide")
    return sample


def test_only_shorts_are_switched_on():
    assert list(config(ROOT)["formats"]) == ["short"]
    f = film_format()
    assert f.size == (1080, 1920) and f.max_duration_s == 180 and f.shape == "9x16"


def test_a_film_with_no_format_is_a_short(sample):
    assert format_of(sample, SAMPLE).name == "short" and film_config(sample, SAMPLE) == config(sample)


def test_a_format_not_switched_on_is_refused(sample):
    edit(episode_dir(sample, SAMPLE) / "00_brief.yaml", format="long")
    with pytest.raises(ValueError, match="no film format 'long'.*short"):
        load_episode(sample, SAMPLE)
    g = G.gate_brief(load_doc(episode_dir(sample, SAMPLE), "brief"), [], root=sample)
    assert not g.checks["format_known"][0]


def test_a_format_changes_only_the_settings_it_names(wide):
    c, short = film_config(wide, SAMPLE), config(wide)
    assert c["story"]["first_thought_s"] == 12.0 and short["story"]["first_thought_s"] == 4.0
    assert c["elevenlabs"]["film_credit_budget"] == 5000 and c["elevenlabs"]["voice_id"] == short["elevenlabs"]["voice_id"]
    assert c["story"]["silence_s"] == short["story"]["silence_s"] and c["film"]["cast"] == short["film"]["cast"]
    assert c["film"]["shot_s"] == [3.0, 9.0] and short["film"]["shot_s"] == [1.8, 4.5]


def test_each_format_has_its_own_longest_length(sample, wide):
    e = episode_dir(wide, SAMPLE)
    f = e / "01_story/story.yaml"
    f.write_text(f.read_text(encoding="utf-8").replace("hold: 7.0", "hold: 583.0"), encoding="utf-8")
    assert load_episode(wide, SAMPLE).duration == 600
    fits = lambda: pipeline.story_gate(wide, SAMPLE, load_all(e)).checks["length_in_format"][0]  # noqa: E731
    assert fits()
    edit(e / "00_brief.yaml", format="short")
    assert not fits()
    with pytest.raises(ValueError, match="at most 180"):
        load_episode(wide, SAMPLE)


def test_a_caption_is_held_to_its_own_formats_safe_area():
    box = [{"t": 1.0, "subjects": [], "texts": [[100, 600, 1100, 660]]}]
    assert G.film.caption_problems(box, WIDE["safe"])[0] == []
    assert G.film.caption_problems(box, film_format().safe)[0] == ["1.0s"]


def test_a_wide_film_is_planned_drawn_and_covered_by_the_same_pipeline(wide):
    spec = load_episode(wide, SAMPLE)
    assert (spec.width, spec.height) == (1280, 720)
    assert film.plan(wide, SAMPLE)["shots"]
    out = wide / "stills"
    film._node(wide, SAMPLE, "--stills", "10,15", "--out", str(out))
    stills = json.loads((out / "stills.json").read_text(encoding="utf-8"))
    assert {Image.open(out / s["file"]).size for s in stills} == {(1280, 720)}
    boxes = [b for s in stills for b in s["texts"]]
    assert boxes and G.film.caption_problems(stills, WIDE["safe"])[0] == []
    r = R.load_release(wide, SAMPLE)
    rep = TH.render(wide, SAMPLE, r)
    covers = [TH.thumbs_dir(wide, SAMPLE) / p["file"] for p in rep["posters"]]
    assert {Image.open(c).size for c in covers} == {(1280, 720)} and covers[0].name == "option-1-16x9.jpg"
    assert R.sheet(r, load_all(episode_dir(wide, SAMPLE)))["thumbnail"]["files"] == [TH.picked(wide, SAMPLE, r).name]
    assert TH.gate_thumbnail(wide, SAMPLE, r, spec.duration, rep).checks["cover_shape"][0]


def test_a_wide_film_is_rendered_and_measured_in_its_own_shape(wide):
    film.plan(wide, SAMPLE)
    data = film.film_dir(wide, SAMPLE) / "episode.json"
    data.write_text(json.dumps(json.loads(data.read_text(encoding="utf-8")) | {"duration": 2}), encoding="utf-8")
    wav = wide / "quiet.wav"
    sf.write(wav, np.zeros((2 * 48000, 2)), 48000)
    mp4 = wide / "wide.mp4"
    film._node(wide, SAMPLE, "--video", str(mp4), "--audio", str(wav), "--pieces", str(wide / "pieces"), "--workers", "2")
    from sutradhar.qa import _ffprobe

    v = next(s for s in _ffprobe(mp4)["streams"] if s["codec_type"] == "video")
    assert (v["width"], v["height"]) == (1280, 720)
    assert G.film.frames(str(mp4), (1280, 720)).shape[1:] == (72, 128)
    assert pipeline.G.film.walls(str(mp4), (1280, 720))["walled_share"] <= 1
