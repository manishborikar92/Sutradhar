"""Configuration loading, workspace path resolution, and strict language policy."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any, Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, ValidationError


class StateError(RuntimeError):
    """Raised when a database invariant, config check, or state transition fails."""


class LanguagePolicy(BaseModel):
    """Strict Sutradhar language separation policy."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    audio_language: Literal["hi"] = "hi"
    caption_language: Literal["hi"] = "hi"
    metadata_language: Literal["en"] = "en"
    thumbnail_language: Literal["en"] = "en"


class PacingSpec(BaseModel):
    """Canonical duration, scene, and narration pacing constraints."""

    model_config = ConfigDict(extra="allow")

    target_duration_min_sec: float = Field(default=40.0, gt=0)
    target_duration_max_sec: float = Field(default=120.0, gt=0)
    hard_duration_min_sec: float = Field(default=30.0, gt=0)
    hard_duration_max_sec: float = Field(default=180.0, gt=0)
    min_scenes: int = Field(default=5, ge=1)
    max_scenes: int = Field(default=15, ge=1)
    min_words_per_scene: int = Field(default=8, ge=1)
    max_words_per_scene: int = Field(default=35, ge=1)


def get_project_root() -> Path:
    """Resolve repository root (supports SUTRADHAR_ROOT override for isolated tests)."""
    env_root = os.environ.get("SUTRADHAR_ROOT")
    if env_root:
        return Path(env_root).resolve()
    return Path(__file__).resolve().parents[2]


def get_language_policy(cfg: dict[str, Any]) -> LanguagePolicy:
    """Validate and return the channel's LanguagePolicy from loaded config."""
    channel = cfg.get("channel") or {}
    payload = {key: channel[key] for key in LanguagePolicy.model_fields if key in channel}
    try:
        return LanguagePolicy.model_validate(payload)
    except ValidationError as exc:
        raise StateError(
            "config.yaml language lock violated: expected Hindi audio/captions "
            f"and English metadata/thumbnails ({exc})"
        ) from exc


def validate_config(cfg: Any, config_path: Path) -> dict[str, Any]:
    """Validate config.yaml structure, language locks, pacing, and path settings."""
    if not isinstance(cfg, dict):
        raise StateError(f"Invalid YAML structure in {config_path}")

    required_sections = (
        "channel",
        "playlists",
        "episode_pacing",
        "tts",
        "assets",
        "publishing",
        "paths",
    )
    missing = [sec for sec in required_sections if not isinstance(cfg.get(sec), dict)]
    if missing:
        raise StateError(f"config.yaml missing or invalid sections: {', '.join(missing)}")

    channel = cfg["channel"]
    get_language_policy(cfg)
    pillars = channel.get("pillars")
    if not isinstance(pillars, list) or not pillars or not all(isinstance(p, str) and p.strip() for p in pillars):
        raise StateError("config.yaml channel.pillars must be a non-empty list of strings.")

    playlists_cfg = cfg["playlists"]
    if not isinstance(playlists_cfg.get("auto_create"), bool):
        raise StateError("config.yaml playlists.auto_create must be a boolean.")
    if not isinstance(playlists_cfg.get("require_bespoke_asset_per_video"), bool):
        raise StateError("config.yaml playlists.require_bespoke_asset_per_video must be a boolean.")
    history_window = playlists_cfg.get("history_window")
    if not isinstance(history_window, int) or isinstance(history_window, bool) or history_window < 1:
        raise StateError("config.yaml playlists.history_window must be a positive integer.")

    pacing = cfg["episode_pacing"]
    for key in ("min_scenes", "max_scenes", "min_words_per_scene", "max_words_per_scene"):
        if not isinstance(pacing.get(key), int) or pacing[key] < 1:
            raise StateError(f"config.yaml episode_pacing.{key} must be a positive integer.")
    if pacing["min_scenes"] > pacing["max_scenes"]:
        raise StateError("config.yaml episode_pacing.min_scenes cannot exceed max_scenes.")
    if pacing["min_words_per_scene"] > pacing["max_words_per_scene"]:
        raise StateError("config.yaml episode_pacing.min_words_per_scene cannot exceed max_words_per_scene.")
    try:
        PacingSpec.model_validate(pacing)
    except ValidationError as exc:
        raise StateError(f"config.yaml episode_pacing invalid: {exc}") from exc

    tts = cfg["tts"]
    if not isinstance(tts.get("engine"), str):
        raise StateError("config.yaml tts.engine must be a string.")
    voice_id = tts.get("voice_id")
    if not isinstance(voice_id, str) or not voice_id.strip():
        raise StateError("config.yaml tts.voice_id must be a non-empty string.")

    assets = cfg["assets"]
    bgm_map = assets.get("bgm_by_pillar")
    if not isinstance(bgm_map, dict) or not bgm_map:
        raise StateError("config.yaml assets.bgm_by_pillar must be a non-empty mapping.")
    from sutradhar.audio.sound_mixer import discover_sfx_tracks, load_audio_catalog

    catalog = load_audio_catalog(config_path.parent) or load_audio_catalog(Path(__file__).resolve().parents[2])
    bgm_entries = (catalog.get("audio") or {}).get("bgm") or {}
    assets["bgm_tracks"] = sorted(Path(entry["file"]).name for entry in bgm_entries.values())
    explicit_sfx = assets.get("sfx_tracks")
    if explicit_sfx is not None:
        if not isinstance(explicit_sfx, list) or not explicit_sfx:
            raise StateError("config.yaml assets.sfx_tracks must be a non-empty list when provided.")
    else:
        discovered_sfx = discover_sfx_tracks(config_path.parent, fallback_to_repo=True)
        if not discovered_sfx:
            raise StateError("No SFX assets discovered in assets/manifest.yaml or assets/audio/sfx/.")
        assets["sfx_tracks"] = discovered_sfx

    pub = cfg["publishing"]
    upload_mode = pub.get("upload_mode")
    if upload_mode not in ("public", "private_review", "scheduled"):
        raise StateError(
            f"config.yaml publishing.upload_mode must be 'public', 'private_review', or 'scheduled' "
            f"(got {upload_mode!r})."
        )
    if not isinstance(pub.get("allow_public_or_scheduled"), bool):
        raise StateError("config.yaml publishing.allow_public_or_scheduled must be a boolean.")

    paths = cfg["paths"]
    for key in ("db_file", "build_dir", "assets_dir"):
        if not isinstance(paths.get(key), str) or not paths[key].strip():
            raise StateError(f"config.yaml paths.{key} must be a non-empty string.")

    if "captions" in cfg:
        captions_cfg = cfg["captions"]
        if not isinstance(captions_cfg, dict):
            raise StateError("config.yaml captions must be a mapping when present.")
        if "window_words" in captions_cfg:
            ww = captions_cfg["window_words"]
            if not isinstance(ww, int) or isinstance(ww, bool) or not (1 <= ww <= 10):
                raise StateError("config.yaml captions.window_words must be an integer between 1 and 10.")
        if "top_px" in captions_cfg:
            top_px = captions_cfg["top_px"]
            if not isinstance(top_px, (int, float)) or isinstance(top_px, bool) or not (0 <= float(top_px) < 1920):
                raise StateError("config.yaml captions.top_px must be a number in [0, 1920).")
        if "max_height_px" in captions_cfg:
            mh = captions_cfg["max_height_px"]
            if not isinstance(mh, (int, float)) or isinstance(mh, bool) or not (0 < float(mh) <= 600):
                raise StateError("config.yaml captions.max_height_px must be a number in (0, 600].")
        if "horizontal_inset_px" in captions_cfg:
            inset = captions_cfg["horizontal_inset_px"]
            if not isinstance(inset, (int, float)) or isinstance(inset, bool) or not (0 <= float(inset) < 540):
                raise StateError("config.yaml captions.horizontal_inset_px must be a number in [0, 540).")

    return cfg


def load_config(root: Path) -> dict[str, Any]:
    """Read and validate config.yaml from the project root."""
    config_path = root / "config.yaml"
    if not config_path.is_file():
        raise StateError(f"Missing configuration file: {config_path}")
    try:
        with config_path.open("r", encoding="utf-8") as fh:
            cfg = yaml.safe_load(fh)
    except yaml.YAMLError as exc:
        raise StateError(f"Malformed YAML in {config_path}: {exc}") from exc
    return validate_config(cfg, config_path)


def resolve_paths(root: Path, cfg: dict[str, Any]) -> dict[str, Path]:
    """Resolve configured project data, build, and asset directories."""
    paths_cfg = cfg["paths"]
    return {
        "db_file": (root / paths_cfg["db_file"]).resolve(),
        "build_dir": (root / paths_cfg["build_dir"]).resolve(),
        "assets_dir": (root / paths_cfg["assets_dir"]).resolve(),
    }


def load_json_file(path: Path, label: str) -> Any:
    """Load UTF-8 JSON file or raise StateError."""
    if not path.is_file():
        raise StateError(f"Required input file not found ({label}): {path}")
    try:
        with path.open("r", encoding="utf-8") as fh:
            return json.load(fh)
    except json.JSONDecodeError as exc:
        raise StateError(f"Malformed JSON in {path}: {exc}") from exc
