"""Episode spec (episodes/<slug>/episode.yaml): length, frame format, seed and mastering.

    slug: savitri
    title: { hi: "सावित्री", en: "Savitri and Yama" }
    duration: 56.0
    seed: 20261211
    audio:
      voice: null         # optional narration WAV, ducked under the score
      voice_from:         # or: one committed take, placed and paced by the pipeline
        take: arise       #   a line id in voice/manifest.json
        at: 50.4          #   seconds into the film
        tempo: 0.9        #   FFmpeg atempo: 0.9 is 10% slower
    master: { lufs: -14.0, true_peak: -1.5 }

Named times live in 05_timeline.yaml; scene.js and score.py both receive them, so every
hit in the picture and the sound lands on the same frame.
"""

from __future__ import annotations

from pathlib import Path

import yaml
from pydantic import BaseModel, Field, field_validator, model_validator

from .paths import episode_dir

SLUG_RE = r"^[a-z0-9][a-z0-9_-]{1,60}$"


class Title(BaseModel):
    hi: str = ""
    en: str = ""


class VoiceFrom(BaseModel):
    """One committed take placed in the film: rebuilt from the take on every make, so the film
    needs no hand-made WAV."""

    take: str
    at: float = Field(default=0.0, ge=0.0)
    tempo: float = Field(default=1.0, ge=0.5, le=2.0)


class AudioSpec(BaseModel):
    voice: str | None = None
    voice_from: VoiceFrom | None = None
    voice_duck_ratio: float = 6.5

    @model_validator(mode="after")
    def _one_voice(self):
        if self.voice and self.voice_from:
            raise ValueError("audio.voice and audio.voice_from are two voices: keep one")
        return self


class MasterSpec(BaseModel):
    lufs: float = -14.0
    true_peak: float = -1.5


class EpisodeSpec(BaseModel):
    slug: str = Field(pattern=SLUG_RE)
    title: Title = Title()
    duration: float = Field(gt=3.0, le=180.0)
    fps: int = 30
    width: int = 1080
    height: int = 1920
    seed: int = 20261211
    fonts: list[str] = ["Rozha One", "Tiro Devanagari Hindi"]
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
    spec = EpisodeSpec(**data)
    if spec.slug != slug:
        raise ValueError(f"episode.yaml slug {spec.slug!r} does not match folder {slug!r}")
    for f in ("scene.js", "score.py"):
        if not (d / f).exists():
            raise FileNotFoundError(f"{d / f} is missing")
    return spec
