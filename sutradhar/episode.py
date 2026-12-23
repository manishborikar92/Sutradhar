"""Episode spec (episodes/<slug>/episode.yaml): length, frame format, seed and mastering.

    slug: my-story
    title: { hi: "राजा और ऋषि", en: "The King and the Sage" }
    duration: 24.0
    seed: 20261211
    audio: { voice_duck_db: 9.0, duck_effects: 0.4 }   # how far the score steps aside for the voices, if the film speaks
    master: { lufs: -14.0, true_peak: -1.5 }

Named times live here (cues) and in 03_timeline.yaml (sections, events anchored to the
narration's words); film.mjs and score.py both receive them, so every hit in the picture and
the sound lands on the same frame.
"""

from __future__ import annotations

from pathlib import Path

import yaml
from pydantic import BaseModel, Field, field_validator, model_validator

from .config import format_of
from .paths import episode_dir

SLUG_RE = r"^[a-z0-9][a-z0-9_-]{1,60}$"


class Title(BaseModel):
    hi: str = ""
    en: str = ""


class AudioSpec(BaseModel):
    """Narration comes from the takes of a narrated film (00_brief.yaml voice: true); this only
    says how far the score steps aside for it: music and beds dip `voice_duck_db` under a
    line (easing in just before it and out after it), effects `duck_effects` of that.

    The voice itself is prepared the way a dialogue editor would: `voice_clarity` scales a
    clean-up EQ (0 leaves the takes as recorded), `de_ess_db` is the most the "s" band may be
    turned down (0 = off) and `voice_rooms` puts the voice in the scene's space over time:
    keys {t: seconds or cue, room: a preset from config sound.rooms (dry, open, chamber, hall,
    cave) or {size, wet, bright}}. With no keys the voice is in open air. Where a line would
    still not stand `voice_clear_db` over the score (a quiet line, a loud bar), the bed dips
    further under it, by at most `voice_clear_max_db` (0 = off)."""

    voice_duck_db: float = Field(9.0, ge=0.0, le=24.0)
    ambience_duck_db: float = Field(1.25, ge=0, le=3)
    speaker_trim_db: dict[str, float] = {}
    line_trim_db: dict[str, float] = {}
    duck_effects: float = Field(0.4, ge=0.0, le=1.0)
    voice_clarity: float = Field(1.0, ge=0.0, le=2.0)
    de_ess_db: float = Field(6.0, ge=0.0, le=12.0)
    voice_rooms: list[dict] = Field(default_factory=list)
    voice_clear_db: float = Field(6.0, ge=0.0, le=18.0)
    voice_clear_max_db: float = Field(9.0, ge=0.0, le=18.0)


class MasterSpec(BaseModel):
    lufs: float = -14.0
    true_peak: float = -1.5


class EpisodeSpec(BaseModel):
    slug: str = Field(pattern=SLUG_RE)
    title: Title = Title()
    duration: float = Field(gt=3.0)
    fps: int = 30
    width: int = 1080  # both from the film's format (load_episode)
    height: int = 1920
    seed: int = 20261211
    cues: dict[str, float] = {}
    audio: AudioSpec = AudioSpec()
    master: MasterSpec = MasterSpec()
    notes: str = ""

    @field_validator("fps")
    @classmethod
    def _fps(cls, v: int) -> int:
        if v not in (24, 25, 30, 60):
            raise ValueError("fps must be 24, 25, 30 or 60")
        return v

    @model_validator(mode="after")
    def _cues_inside(self):
        for k, v in self.cues.items():
            if not (0 <= v <= self.duration):
                raise ValueError(f"cue {k}={v} is outside 0..{self.duration}")
            if not k.isidentifier():
                raise ValueError(f"cue name {k!r} must be a plain identifier")
        return self


def load_episode(root: Path, slug: str) -> EpisodeSpec:
    d = episode_dir(root, slug)
    data = yaml.safe_load((d / "episode.yaml").read_text(encoding="utf-8"))
    fmt = format_of(root, slug)
    spec = EpisodeSpec(**data | {"width": fmt.size[0], "height": fmt.size[1]})
    if spec.slug != slug:
        raise ValueError(f"episode.yaml slug {spec.slug!r} does not match folder {slug!r}")
    if spec.duration > fmt.max_duration_s:
        raise ValueError(f"{slug} is {spec.duration:g} s: a {fmt.name} film is at most {fmt.max_duration_s:g} s")
    for f in ("film.mjs", "score.py"):
        if not (d / f).exists():
            raise FileNotFoundError(f"{d / f} is missing")
    return spec
