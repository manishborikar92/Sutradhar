"""What every film uses belongs to no film and to no one kind of film. A story's own needs live in its
episode folder; what a format needs lives in config.yaml `formats` and docs/formats/<format>.md."""

from __future__ import annotations

import re

import pytest
import yaml

from sutradhar.config import config, film_format, formats
from sutradhar.paths import ROOT

TEXT = {".py", ".mjs", ".yaml", ".md", ".toml", ".json"}
SHARED = ["README.md", "AGENTS.md", "config.yaml", "pyproject.toml", "package.json", ".claude", "docs", "sutradhar", "theatre"]
# where a format's own words stand; the frame of tools that draw no film is held to the default format's below
OF_A_FORMAT = {"docs/formats", "theatre/core/format.mjs"}
# a kind of film, its shape or its frame, written as if every film were that
FORMAT_WORDS = re.compile(r"\bShorts?\b|#Shorts|\b9:16\b|\b1080\s?[x,]\s?1920\b|\b(?:w|x1|width: int) ?= ?1080\b|\bh(?:eight: int)? ?= ?1920\b")


def shared_files():
    for name in SHARED:
        p = ROOT / name
        for f in [p] if p.is_file() else sorted(p.rglob("*")):
            if f.is_file() and f.suffix in TEXT and "node_modules" not in f.parts:
                yield f.relative_to(ROOT).as_posix(), f.read_text(encoding="utf-8")


def films() -> set[str]:
    """Every film by the names only it has: its folder, its story's id, its titles."""
    out = {p.name for p in (ROOT / "episodes").iterdir() if p.is_dir()}
    for v in yaml.safe_load((ROOT / "ledger" / "videos.yaml").read_text(encoding="utf-8"))["videos"]:
        out |= {v["slug"], v["story"]["id"], v["story"].get("title_en", ""), v["story"].get("title_hi", "")}
    for e in (ROOT / "episodes").glob("*/episode.yaml"):
        out |= set((yaml.safe_load(e.read_text(encoding="utf-8")).get("title") or {}).values())
    return {x for x in out if len(x) > 5}


def test_no_shared_file_speaks_of_one_film():
    names = films()
    assert len(names) > 10
    found = [f"{f}: {n}" for f, text in shared_files() for n in names if n.lower() in text.lower()]
    assert not found, found


def test_no_shared_file_is_written_for_one_format():
    found = []
    for f, text in shared_files():
        if any(f.startswith(d) for d in OF_A_FORMAT):
            continue
        if f == "config.yaml":  # its `formats` block is the one place for a format's numbers
            text = re.sub(r"(?ms)^formats:.*?(?=^\S)", "", text)
        found += [f"{f}:{text[: m.start()].count(chr(10)) + 1} {m.group(0)}" for m in FORMAT_WORDS.finditer(text)]
    assert not found, found


def test_every_format_has_its_guide_and_says_what_differs():
    for name in formats(ROOT):
        fmt = film_format(ROOT, name)
        assert (ROOT / fmt.guide).is_file(), f"{name}: {fmt.guide}"
        text = (ROOT / fmt.guide).read_text(encoding="utf-8")
        assert text.startswith("# "), fmt.guide


def keys(d: dict, at: str = "") -> set[str]:
    return set().union(*(keys(v, f"{at}{k}.") if isinstance(v, dict) else {f"{at}{k}"} for k, v in d.items())) if d else set()


def test_a_number_that_depends_on_the_format_stands_only_in_the_format():
    general = keys(yaml.safe_load((ROOT / "config.yaml").read_text(encoding="utf-8")) | {"formats": {}})
    own = keys(film_format().settings)
    assert {"story.max_hook_s", "film.shot_s", "film.reference.motion_median", "elevenlabs.film_credit_budget"} <= own
    assert not own & general, f"written twice: {sorted(own & general)}"


def test_a_format_that_leaves_a_number_out_is_told_which(tmp_path):
    base = yaml.safe_load((ROOT / "config.yaml").read_text(encoding="utf-8"))["formats"]
    long = {k: v for k, v in base["short"].items() if k != "settings"} | {"settings": {"story": {"max_hook_s": 9.0}}}
    (tmp_path / "config.yaml").write_text(yaml.safe_dump({"formats": base | {"long": long}}), encoding="utf-8")
    with pytest.raises(ValueError, match="format 'long' must say .*story.max_tail_s"):
        config(tmp_path, "long")
    assert config(tmp_path)["story"]["max_hook_s"] == 3.0


def test_tools_that_draw_no_film_use_the_default_formats_frame():
    js = (ROOT / "theatre" / "core" / "format.mjs").read_text(encoding="utf-8")
    fmt = film_format()
    assert f"size: [{fmt.size[0]}, {fmt.size[1]}]" in js and f"name: '{fmt.name}'" in js
    assert f"bottom_y: {fmt.captions['bottom_y']}" in js and f"max_line_width: {fmt.captions['max_line_width']}" in js


# no code reads it; it leaves with the sounds the channel no longer plays
WAITING = {"voice.default_chars_per_video"}


def test_every_general_setting_is_read_by_the_code():
    """A number no code asks for changes nothing when it is changed, whatever the guides say of it."""
    code = "\n".join(p.read_text(encoding="utf-8") for d, x in (("sutradhar", "*.py"), ("theatre", "*.mjs")) for p in (ROOT / d).rglob(x))
    data = yaml.safe_load((ROOT / "config.yaml").read_text(encoding="utf-8"))
    # their entries are walked as a list, sent as they stand, or shown to the reader
    walked = ("story_edit.questions.", "release.read_questions.", "elevenlabs.settings.", "elevenlabs.voice_name", "formats.")
    unread = {k for k in keys(data) if not k.startswith(walked) and not re.search(rf"[\"'.]{re.escape(k.rsplit('.', 1)[-1])}\b", code)}
    assert unread == WAITING
