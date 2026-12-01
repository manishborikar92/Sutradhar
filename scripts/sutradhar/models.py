"""Pydantic production contracts for Playlist Selections, AudioScriptPlan, EpisodePlan, Storyboard IR & Publishing."""

from __future__ import annotations

import re
import sqlite3
import sys
from datetime import datetime
from pathlib import Path, PurePosixPath
from typing import Any, Literal, Optional, Union

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    ValidationInfo,
    field_validator,
    model_validator,
)

# ---------------------------------------------------------------------------
# Constants & Validation Patterns
# ---------------------------------------------------------------------------

RIG_SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9_-]*$")
SNAKE_CASE_RE = re.compile(r"^[a-z][a-z0-9_]*$")
AUDIO_FILENAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*\.(mp3|wav|ogg|flac)$")
YOUTUBE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{3,128}$")
DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
EPISODE_BADGE_RE = re.compile(r"\bep(?:isode)?[\s.\-:#]*\d+\b", re.IGNORECASE)

BESPOKE_ASSET_DIRS = (
    "assets/props",
    "assets/characters",
    "assets/environments",
)
CANONICAL_ASSET_PREFIXES = ("canvas_prop:", "character:", "environment:")

ENGLISH_CLIFFHANGER_TRIGGERS = (
    "to be continued",
    "part 2",
    "in part 2",
    "stay tuned for part",
    "stay tuned",
    "in the next episode",
    "in our next episode",
    "find out in the next",
    "find out in part",
    "next time on",
    "next episode",
    "continued in",
)

HINDI_CLIFFHANGER_TRIGGERS = (
    "अगले भाग में",
    "अगले एपिसोड में",
    "जारी रहेगा",
    "कहानी जारी",
    "पार्ट 2",
    "पार्ट २",
    "भाग 2",
    "भाग २",
    "देखिए अगले",
)

ALL_CLIFFHANGER_TRIGGERS = ENGLISH_CLIFFHANGER_TRIGGERS + HINDI_CLIFFHANGER_TRIGGERS

BgmMoodLiteral = Literal[
    "dramatic",
    "epic",
    "heroic",
    "mystic",
    "cosmic",
    "wrath",
    "sorrow",
    "serene",
    "wonder",
    "meditative",
]


# ---------------------------------------------------------------------------
# Shared Field Validators & Text Utilities
# ---------------------------------------------------------------------------

def has_devanagari(text: str) -> bool:
    """Return True if text contains any Devanagari character."""
    return bool(DEVANAGARI_RE.search(text or ""))


def devanagari_token_ratio(text: str) -> float:
    """Compute fraction of whitespace-delimited words containing Devanagari characters."""
    cleaned = re.sub(r"\[[^\]]+\]", " ", text or "").strip()
    tokens = [tok for tok in cleaned.split() if tok]
    if not tokens:
        return 0.0
    hi_tokens = sum(1 for tok in tokens if DEVANAGARI_RE.search(tok))
    return hi_tokens / len(tokens)


def count_billed_chars(scenes: list[Any], default_tag: str = "[slowly, solemn, deep]") -> int:
    """Compute exact pre-TTS ElevenLabs billed characters across all narration segments (including [tags])."""
    total = 0
    for sc in scenes:
        text = (getattr(sc, "narration_text", None) or "").strip()
        vocal_tag = getattr(sc, "vocal_tag", None)
        if text.startswith("["):
            total += len(text)
        elif vocal_tag:
            total += len(f"{vocal_tag.strip()} {text}")
        else:
            total += len(f"{default_tag} {text}")
    return total


def _blank_to_none(v: Any) -> Any:
    if isinstance(v, str) and v.strip() == "":
        return None
    return v


_UNICODE_DASHES_RE = re.compile(r"[\u2010-\u2015\u2212]+")
_DUP_PUNCT_RE = re.compile(r"([^\w\s])\1+")
_DASH_SPACE_RE = re.compile(r"\s*-\s*")
_MULTI_WS_RE = re.compile(r"\s+")


def normalize_playlist_title(title: Optional[str]) -> str:
    """Fold Unicode dashes, whitespace, outer/duplicate punctuation, and case for playlist matching."""
    s = (title or "").strip()
    if not s:
        return ""
    s = _UNICODE_DASHES_RE.sub("-", s)
    s = _DUP_PUNCT_RE.sub(r"\1", s)
    s = _DASH_SPACE_RE.sub(" - ", s)
    s = s.strip(" \t\r\n.,;:!?-_\"'()[]{}")
    s = _MULTI_WS_RE.sub(" ", s)
    return s.casefold()


def _validate_tts_voice(value: str) -> str:
    voice = value.strip()
    if not voice:
        raise ValueError("tts_voice must not be empty")
    if voice in ("Viraj", "uuyFQegRan8rpIQCGu9K") or re.match(r"^[A-Za-z0-9_-]{20,24}$", voice):
        return voice
    if re.match(r"^[a-z0-9_]+$", voice):
        return voice
    raise ValueError(
        f"Invalid voice ID '{voice}' (expected Viraj, ElevenLabs voice ID, or valid voice identifier)"
    )


def _validate_audio_filename(value: str, field_name: str) -> str:
    cleaned = value.strip()
    if "/" in cleaned or "\\" in cleaned or ".." in cleaned:
        raise ValueError(f"{field_name} must be a plain filename without path separators")
    if not AUDIO_FILENAME_RE.match(cleaned):
        raise ValueError(
            f"{field_name} '{cleaned}' must be a valid audio filename (.mp3/.wav/.ogg/.flac)"
        )
    return cleaned


def _validate_configured_bgm(value: str, cfg: Optional[dict[str, Any]]) -> str:
    cleaned = _validate_audio_filename(value, "bgm_track")
    if cfg and "assets" in cfg:
        allowed_bgms = set(cfg["assets"].get("bgm_tracks", []))
        if "bgm_by_pillar" in cfg["assets"]:
            allowed_bgms.update(cfg["assets"]["bgm_by_pillar"].values())
        if "bgm_by_mood" in cfg["assets"]:
            allowed_bgms.update(cfg["assets"]["bgm_by_mood"].values())
        allowed_bgms_list = sorted(allowed_bgms)
        if allowed_bgms_list and cleaned not in allowed_bgms:
            raise ValueError(
                f"bgm_track '{cleaned}' is not in configured BGM tracks: {allowed_bgms_list}"
            )
    return cleaned


def _validate_configured_sfx(value: str, field_name: str, cfg: Optional[dict[str, Any]]) -> str:
    cleaned = _validate_audio_filename(value, field_name)
    if cfg:
        configured = (cfg.get("assets") or {}).get("sfx_tracks")
        if configured:
            allowed = set(configured)
        else:
            from sutradhar.audio.sound_mixer import discover_sfx_tracks
            from sutradhar.config import get_project_root

            allowed = set(discover_sfx_tracks(get_project_root(), fallback_to_repo=True))
        if allowed and cleaned not in allowed:
            raise ValueError(f"{field_name} '{cleaned}' not in available sfx_tracks: {sorted(allowed)}")
    return cleaned


def _validate_rig_slug(value: str, field_name: str) -> str:
    cleaned = value.strip()
    if not RIG_SLUG_RE.match(cleaned):
        raise ValueError(
            f"{field_name} '{cleaned}' must be a lowercase slug without '.svg' or path separators"
        )
    return cleaned


def _validate_bespoke_asset_path(value: str) -> str:
    cleaned = value.strip().replace("\\", "/")
    while cleaned.startswith("./"):
        cleaned = cleaned[2:]

    for prefix in CANONICAL_ASSET_PREFIXES:
        if cleaned.startswith(prefix):
            slug = cleaned[len(prefix) :]
            if not RIG_SLUG_RE.match(slug):
                raise ValueError(
                    f"bespoke asset slug '{slug}' in '{cleaned}' must be lowercase alphanumeric/underscore/hyphen"
                )
            return cleaned

    posix = PurePosixPath(cleaned)
    if ".." in posix.parts or posix.is_absolute():
        raise ValueError(f"bespoke asset path '{value}' must be a relative path without '..'")

    parent_dir = posix.parent.as_posix()
    if parent_dir.startswith("assets/episodes/") and len(posix.parts) == 4:
        if not RIG_SLUG_RE.match(posix.stem):
            raise ValueError(
                f"bespoke asset filename stem '{posix.stem}' must be lowercase alphanumeric/underscore/hyphen"
            )
        return posix.as_posix()

    if parent_dir not in BESPOKE_ASSET_DIRS:
        raise ValueError(
            f"bespoke asset path '{cleaned}' must be a canonical ID ({CANONICAL_ASSET_PREFIXES}) "
            f"or sit inside one of {BESPOKE_ASSET_DIRS} (got '{parent_dir}')"
        )
    if posix.suffix.lower() != ".json":
        raise ValueError(f"bespoke asset path '{cleaned}' must end with '.json'")
    if not RIG_SLUG_RE.match(posix.stem):
        raise ValueError(
            f"bespoke asset filename stem '{posix.stem}' must be lowercase alphanumeric/underscore/hyphen"
        )
    return posix.as_posix()


# ---------------------------------------------------------------------------
# Narrative Templates & Story Research Models
# ---------------------------------------------------------------------------

NARRATIVE_TEMPLATES: dict[str, dict[str, Any]] = {
    "eight_phase_complete_arc": {
        "name": "Eight-Phase Complete Dramatic Arc",
        "description": "Reference-quality narrative arc for 70-180s videos with complete story development and resolution.",
        "phases": [
            {"phase_index": 1, "phase_name": "Hook / Opening Mystery", "structure_type": "hook", "narrative_goal": "Establish intense stakes, visual intrigue, or central dramatic question immediately."},
            {"phase_index": 2, "phase_name": "Premise & Backstory", "structure_type": "premise", "narrative_goal": "Introduce core characters, context, motivation, and the underlying condition."},
            {"phase_index": 3, "phase_name": "Rising Action / First Move", "structure_type": "rising_action", "narrative_goal": "Initial action or hubris initiates the conflict; stakes begin to mount."},
            {"phase_index": 4, "phase_name": "Complication / Escalation", "structure_type": "escalation", "narrative_goal": "Counter-action or unexpected twist raises the difficulty and tension."},
            {"phase_index": 5, "phase_name": "Direct Confrontation", "structure_type": "confrontation", "narrative_goal": "The two opposing forces or moral principles collide directly."},
            {"phase_index": 6, "phase_name": "Dramatic Climax", "structure_type": "climax", "narrative_goal": "The peak moment of reckoning, turning point, or fateful choice."},
            {"phase_index": 7, "phase_name": "Conflict Resolution", "structure_type": "resolution", "narrative_goal": "The primary conflict is settled with clear, decisive consequence."},
            {"phase_index": 8, "phase_name": "Concluding Thought / Lesson", "structure_type": "concluding_thought", "narrative_goal": "Philosophical closure, moral resonance, or thematic reflection."},
        ],
    },
    "five_phase_compact_arc": {
        "name": "Five-Phase Compact Dramatic Arc",
        "description": "Streamlined arc optimized for 40-65s concise stories and sharp paradoxes.",
        "phases": [
            {"phase_index": 1, "phase_name": "Dramatic Hook", "structure_type": "hook", "narrative_goal": "Direct question or impossible paradox hooks the viewer instantly."},
            {"phase_index": 2, "phase_name": "Setup & Context", "structure_type": "premise", "narrative_goal": "Establish the rule, characters, or cosmic principle at play."},
            {"phase_index": 3, "phase_name": "Crisis Escalation", "structure_type": "escalation", "narrative_goal": "The tension peaks as the inevitable collision approaches."},
            {"phase_index": 4, "phase_name": "Climax / Turning Point", "structure_type": "climax", "narrative_goal": "The decisive turning point or revelation occurs."},
            {"phase_index": 5, "phase_name": "Resolution & Lesson", "structure_type": "resolution", "narrative_goal": "Conflict resolved, concluding with a memorable philosophical takeaway."},
        ],
    },
    "in_medias_res": {
        "name": "In Medias Res Dramatic Structure",
        "description": "Non-linear structure opening at the boiling point of confrontation before revealing origins and resolving.",
        "phases": [
            {"phase_index": 1, "phase_name": "Boiling Point Hook", "structure_type": "in_medias_res", "narrative_goal": "Open at the height of confrontation or disaster with zero preamble."},
            {"phase_index": 2, "phase_name": "Origin Rewind / Flashback", "structure_type": "flashback", "narrative_goal": "Rewind to the pivotal mistake or fateful vow that caused this clash."},
            {"phase_index": 3, "phase_name": "Escalation", "structure_type": "escalation", "narrative_goal": "Fast-forward through the chain of events leading back to the crisis."},
            {"phase_index": 4, "phase_name": "Climax Continuation", "structure_type": "climax", "narrative_goal": "Resume the opening confrontation and push it past the breaking point."},
            {"phase_index": 5, "phase_name": "Resolution & Closure", "structure_type": "resolution", "narrative_goal": "Decisive aftermath and philosophical meaning of the outcome."},
        ],
    },
}


class StoryResearch(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    source_tradition: str = Field(..., min_length=3, max_length=250)
    canonical_story_summary: str = Field(..., min_length=15, max_length=2500)
    key_verified_facts: list[str] = Field(..., min_length=1)
    cross_checked_variants: Optional[str] = Field(default=None, max_length=1500)
    source_references: list[str] = Field(..., min_length=1)

    @field_validator("cross_checked_variants", mode="before")
    @classmethod
    def clean_variants(cls, v: Any) -> Any:
        return _blank_to_none(v)


def _read_playlists_for_validation(db_path: Path) -> Optional[list[dict[str, Any]]]:
    if not db_path.is_file():
        return None
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    try:
        has_table = conn.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='playlists'"
        ).fetchone()
        if not has_table:
            return None
        rows = conn.execute(
            "SELECT playlist_id, title, description, youtube_playlist_id, status FROM playlists"
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def validate_playlist_selection_against_rows(
    selection: "PlaylistSelection",
    rows: list[dict[str, Any]],
) -> None:
    """Enforce active playlist_id lookup and normalized title collision rules against DB rows."""
    if selection.create_new:
        target_norm = normalize_playlist_title(selection.title)
        for row in rows:
            if normalize_playlist_title(row.get("title")) == target_norm:
                raise ValueError(
                    f"Playlist '{selection.title}' collides with existing playlist_id={row['playlist_id']} "
                    f"('{row['title']}'). Reuse create_new=False with playlist_id={row['playlist_id']}."
                )
        return

    match = next(
        (row for row in rows if int(row["playlist_id"]) == int(selection.playlist_id or 0)),
        None,
    )
    if match is None:
        raise ValueError(f"playlist_id={selection.playlist_id} does not exist in playlists.")
    if str(match.get("status") or "ACTIVE") != "ACTIVE":
        raise ValueError(
            f"playlist_id={selection.playlist_id} is not ACTIVE (status={match.get('status')!r})."
        )
    if selection.title:
        if normalize_playlist_title(selection.title) != normalize_playlist_title(match.get("title")):
            raise ValueError(
                f"playlist.title '{selection.title}' does not match existing playlist "
                f"#{selection.playlist_id} ('{match.get('title')}')."
            )


def validate_playlist_selection_against_db(
    selection: "PlaylistSelection",
    db_path: Path,
) -> None:
    """Validate PlaylistSelection against SQLite playlists table when present."""
    rows = _read_playlists_for_validation(db_path)
    if rows is not None:
        validate_playlist_selection_against_rows(selection, rows)


class PlaylistSelection(BaseModel):
    """Automated topical playlist selection (reuse existing or create new pure-English playlist)."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    create_new: bool = False
    playlist_id: Optional[int] = Field(default=None, ge=1)
    title: Optional[str] = Field(default=None, min_length=3, max_length=150)
    description: Optional[str] = Field(default=None, min_length=15, max_length=5000)

    @field_validator("title", "description", mode="before")
    @classmethod
    def clean_optional_playlist_strings(cls, v: Any) -> Any:
        return _blank_to_none(v)

    @field_validator("title", "description")
    @classmethod
    def enforce_english_only(cls, v: Optional[str], info: ValidationInfo) -> Optional[str]:
        if v is not None and has_devanagari(v):
            raise ValueError(f"playlist.{info.field_name} must be pure English (found Devanagari)")
        return v

    @model_validator(mode="after")
    def validate_selection_contract(self, info: ValidationInfo) -> "PlaylistSelection":
        if self.create_new:
            if self.playlist_id is not None:
                raise ValueError("playlist.playlist_id must be null when create_new=True")
            if not self.title:
                raise ValueError("playlist.title is required (3..150 chars) when create_new=True")
            if not self.description:
                raise ValueError("playlist.description is required (15..5000 chars) when create_new=True")
        else:
            if self.playlist_id is None:
                raise ValueError("playlist.playlist_id is required when create_new=False")

        ctx = info.context or {}
        cfg = ctx.get("config")
        if self.create_new and cfg:
            if not bool((cfg.get("playlists") or {}).get("auto_create", True)):
                raise ValueError("playlists.auto_create is false in config.yaml; cannot create a new playlist.")

        existing_rows = ctx.get("existing_playlists")
        if existing_rows is None and ctx.get("db_path"):
            existing_rows = _read_playlists_for_validation(Path(ctx["db_path"]))
        if existing_rows is not None:
            validate_playlist_selection_against_rows(self, existing_rows)
        return self


# ---------------------------------------------------------------------------
# Audio-First Storyboard IR, Shot Choreography & Audio Cue Models
# ---------------------------------------------------------------------------

class WordCueRef(BaseModel):
    """Disambiguated reference to an aligned spoken word inside a NarrationSegment."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    segment_index: int = Field(..., ge=1)
    word: str = Field(..., min_length=1, max_length=80)
    occurrence: int = Field(default=1, ge=1)
    offset_sec: float = Field(default=0.0, ge=-2.0, le=2.0)


class PropPlacement(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    id: str = Field(..., min_length=2, max_length=80)
    kind: str = Field(..., min_length=2, max_length=80)
    mount: Literal["floor", "dais", "table", "pedestal", "terrain", "sky"] = "floor"
    x: float = Field(default=540.0, ge=-200.0, le=1280.0)
    y: Optional[float] = Field(default=None, ge=-200.0, le=2000.0)
    scale: float = Field(default=1.0, gt=0.1, le=4.0)
    cue_word: Optional[str] = Field(default=None, max_length=80)
    cue_occurrence: int = Field(default=1, ge=1)
    cue_segment_index: Optional[int] = Field(default=None, ge=1)
    sfx: Optional[str] = Field(default=None, max_length=80)
    reveal_mode: Literal["instant", "fade", "scale_pop", "progressive"] = "instant"
    stage: Optional[int] = Field(default=None, ge=1, le=4)
    params: dict[str, Any] = Field(default_factory=dict)

    @field_validator("cue_word", "sfx", mode="before")
    @classmethod
    def clean_optional_prop_strings(cls, v: Any) -> Any:
        return _blank_to_none(v)

    @field_validator("sfx")
    @classmethod
    def check_prop_sfx(cls, v: Optional[str], info: ValidationInfo) -> Optional[str]:
        if v is None:
            return None
        cfg = (info.context or {}).get("config")
        return _validate_configured_sfx(v, "prop.sfx", cfg)


class CharacterPlacement(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    id: str = Field(..., min_length=2, max_length=80)
    role: str = Field(..., min_length=2, max_length=80)
    x: float = Field(default=540.0, ge=0.0, le=1080.0)
    end_x: Optional[float] = Field(default=None, ge=0.0, le=1080.0)
    surface_type: Literal["floor", "dais", "lotus", "terrain", "rock"] = "floor"
    pose: str = Field(default="standing_hero", min_length=2, max_length=60)
    end_pose: Optional[str] = Field(default=None, min_length=2, max_length=60)
    expr: str = Field(default="calm", min_length=2, max_length=60)
    end_expr: Optional[str] = Field(default=None, min_length=2, max_length=60)
    action_at_cue: Optional[Union[str, WordCueRef, float]] = Field(default=None)
    action_occurrence: int = Field(default=1, ge=1)
    turn: float = Field(default=0.0, ge=-0.45, le=0.45)
    gaze_target: Optional[str] = Field(default=None, max_length=80)
    seated: Optional[bool] = Field(default=None)
    acting: bool = True

    @field_validator("gaze_target", "end_pose", "end_expr", "action_at_cue", mode="before")
    @classmethod
    def clean_optional_char_strings(cls, v: Any) -> Any:
        return _blank_to_none(v)


class ContextualPill(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    enabled: bool = False
    text: Optional[str] = Field(default=None, max_length=48)
    subtext: Optional[str] = Field(default=None, max_length=80)
    y_px: int = Field(default=320, ge=295, le=1220)

    @model_validator(mode="after")
    def validate_enabled_text(self) -> "ContextualPill":
        if self.enabled and (not self.text or len(self.text.strip()) < 2):
            raise ValueError("contextual_pill requires non-empty text when enabled=True")
        return self


class SfxEvent(BaseModel):
    """Explicit sound effect event anchored to a spoken word cue or timestamp."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    sfx: str = Field(..., min_length=3, max_length=80)
    timestamp: Optional[float] = Field(default=None, ge=0.0)
    cue_word: Optional[str] = Field(default=None, max_length=80)
    segment_index: Optional[int] = Field(default=None, ge=1)
    occurrence: int = Field(default=1, ge=1)
    offset_sec: float = Field(default=0.0, ge=-5.0, le=60.0)
    gain_db: float = Field(default=-2.0, ge=-24.0, le=6.0)

    @field_validator("cue_word", mode="before")
    @classmethod
    def clean_cue_word(cls, v: Any) -> Any:
        return _blank_to_none(v)

    @field_validator("sfx")
    @classmethod
    def check_sfx(cls, v: str, info: ValidationInfo) -> str:
        cfg = (info.context or {}).get("config")
        return _validate_configured_sfx(v, "sfx_event.sfx", cfg)


class BgmCue(BaseModel):
    """Explicit BGM act boundary (at most 3 acts per episode)."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    track: Optional[str] = Field(default=None, max_length=120)
    mood: Optional[BgmMoodLiteral] = None
    start_sec: Optional[float] = Field(default=None, ge=0.0)
    end_sec: Optional[float] = Field(default=None, ge=0.0)
    start_cue: Optional[WordCueRef] = None
    gain_offset_db: float = Field(default=0.0, ge=-18.0, le=12.0)

    @field_validator("track", mode="before")
    @classmethod
    def clean_track(cls, v: Any) -> Any:
        return _blank_to_none(v)

    @field_validator("track")
    @classmethod
    def check_track(cls, v: Optional[str], info: ValidationInfo) -> Optional[str]:
        if v is None:
            return None
        cfg = (info.context or {}).get("config")
        return _validate_configured_bgm(v, cfg)

    @model_validator(mode="after")
    def validate_bgm_cue(self) -> "BgmCue":
        if not self.track and not self.mood:
            raise ValueError("BgmCue requires either 'track' or 'mood'")
        if self.start_sec is not None and self.end_sec is not None and self.end_sec <= self.start_sec:
            raise ValueError(f"BgmCue end_sec ({self.end_sec}) must be > start_sec ({self.start_sec})")
        return self


class VisualShot(BaseModel):
    """Declarative Canvas2D + DOM Storyboard IR descriptor for a single visual shot."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    shot_id: Optional[str] = Field(default=None, max_length=60)
    start_sec: Optional[float] = Field(default=None, ge=0.0)
    end_sec: Optional[float] = Field(default=None, gt=0.0)
    start_cue: Optional[WordCueRef] = None
    atmosphere_mode: Literal["palace_court", "dawn_epic", "archival", "cosmic_explainer"]
    environment_preset: str = Field(..., min_length=2, max_length=100)
    horizon_y: int = Field(default=1142, ge=700, le=1500)
    framing: Literal["wide", "medium", "close_up", "extreme_close_up"] = "wide"
    focus_target: Optional[Union[dict[str, float], Literal["center", "left", "right", "upper", "lower"]]] = None
    focus_rack: float = Field(default=0.0, ge=0.0, le=0.75)
    camera_move: str = Field(..., min_length=2, max_length=60)
    transition_in: str = Field(default="fade", min_length=2, max_length=60)
    transition_sfx: Optional[str] = Field(default=None, max_length=80)
    bgm_mood: BgmMoodLiteral = "dramatic"
    props: list[PropPlacement] = Field(default_factory=list)
    characters: list[CharacterPlacement] = Field(default_factory=list)
    sfx_events: list[SfxEvent] = Field(default_factory=list)
    contextual_pill: ContextualPill = Field(default_factory=ContextualPill)
    environment_overrides: dict[str, Any] = Field(default_factory=dict)

    @field_validator("shot_id", "transition_sfx", mode="before")
    @classmethod
    def clean_optional_shot_strings(cls, v: Any) -> Any:
        return _blank_to_none(v)

    @field_validator("transition_sfx")
    @classmethod
    def check_shot_transition_sfx(cls, v: Optional[str], info: ValidationInfo) -> Optional[str]:
        if v is None:
            return None
        cfg = (info.context or {}).get("config")
        return _validate_configured_sfx(v, "shot.transition_sfx", cfg)

    @model_validator(mode="after")
    def validate_shot_timing(self) -> "VisualShot":
        if self.start_sec is not None and self.end_sec is not None and self.end_sec <= self.start_sec:
            raise ValueError(
                f"VisualShot end_sec ({self.end_sec}) must be > start_sec ({self.start_sec})"
            )
        if isinstance(self.focus_target, dict):
            for k in ("x", "y"):
                if k in self.focus_target and not isinstance(self.focus_target[k], (int, float)):
                    raise ValueError(f"focus_target.{k} must be numeric")
        return self


# Backward-compatible alias for code importing SceneVisualSpec
SceneVisualSpec = VisualShot


class StoryboardIR(BaseModel):
    """Episode-level deterministic visual runtime & multi-shot sound choreography contract."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    visual_direction_version: str = Field(default="v2_storycraft", min_length=2, max_length=40)
    width: int = Field(default=1080, ge=480, le=2160)
    height: int = Field(default=1920, ge=854, le=3840)
    fps: int = Field(default=30, ge=24, le=60)
    horizon_y: int = Field(default=1142, ge=700, le=1500)
    shots: list[VisualShot] = Field(default_factory=list)
    scenes: list[VisualShot] = Field(default_factory=list)
    bgm_cues: list[BgmCue] = Field(default_factory=list)
    sfx_events: list[SfxEvent] = Field(default_factory=list)

    @property
    def resolved_shots(self) -> list[VisualShot]:
        """Return canonical shot list (`shots` preferred; falls back to legacy `scenes`)."""
        return self.shots if self.shots else self.scenes

    @model_validator(mode="after")
    def validate_storyboard_contract(self) -> "StoryboardIR":
        if self.shots and self.scenes:
            raise ValueError("StoryboardIR cannot specify both 'shots' and legacy 'scenes' simultaneously.")
        if len(self.bgm_cues) > 3:
            raise ValueError(f"StoryboardIR bgm_cues count ({len(self.bgm_cues)}) exceeds maximum of 3 acts.")
        return self


class ThumbnailSpec(BaseModel):
    """1080x1920 English Shorts thumbnail copy contract (strictly zero Devanagari)."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    pill: str = Field(..., min_length=2, max_length=40)
    headline_line1: str = Field(..., min_length=2, max_length=32)
    headline_line2: str = Field(..., min_length=2, max_length=32)
    sub_pill: Optional[str] = Field(default=None, max_length=48)
    font_weight: Literal[500, 700, 800] = 800
    theme: str = Field(default="dawn_epic", min_length=2, max_length=60)

    @field_validator("pill", "headline_line1", "headline_line2", "sub_pill")
    @classmethod
    def enforce_english_only(cls, v: Optional[str], info: ValidationInfo) -> Optional[str]:
        if v is not None and has_devanagari(v):
            raise ValueError(f"thumbnail_spec.{info.field_name} must be English-only (found Devanagari)")
        if v is not None and EPISODE_BADGE_RE.search(v):
            raise ValueError(
                f"thumbnail_spec.{info.field_name} must not contain episode numbering badges "
                f"like 'EP NN' or 'EPISODE N' (got {v!r})"
            )
        return v


class NarrationSegment(BaseModel):
    """Pure audio-first narration block (decoupled from visual shots)."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    scene_index: int = Field(..., ge=1)
    narration_text: str = Field(..., min_length=5)
    speaker_role: Literal["narrator", "character_dialogue"] = "narrator"
    primary_character: Optional[str] = None
    emotion: Literal[
        "calm", "wrath", "rage", "fear", "joy", "shock", "smirk", "meditating"
    ] = "calm"
    vocal_tag: Optional[str] = None
    voice_override: Optional[str] = None
    speed: Optional[float] = Field(default=None, ge=0.5, le=2.0)
    pause_after_ms: Optional[int] = Field(default=None, ge=50, le=1200)
    emphasis_word: Optional[str] = None
    sfx_cue: Optional[str] = None
    sfx_cue_word: Optional[str] = None
    transition_sfx: Optional[str] = None
    shot_type: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def accept_segment_index_alias(cls, data: Any) -> Any:
        if isinstance(data, dict) and "scene_index" not in data and "segment_index" in data:
            copied = dict(data)
            copied["scene_index"] = copied.pop("segment_index")
            return copied
        return data

    @field_validator(
        "primary_character",
        "vocal_tag",
        "voice_override",
        "emphasis_word",
        "sfx_cue",
        "sfx_cue_word",
        "transition_sfx",
        "shot_type",
        mode="before",
    )
    @classmethod
    def clean_optional_strings(cls, v: Any) -> Any:
        return _blank_to_none(v)

    @field_validator("primary_character")
    @classmethod
    def check_optional_rig(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        return _validate_rig_slug(v, "primary_character")

    @field_validator("sfx_cue", "transition_sfx")
    @classmethod
    def check_segment_sfx(cls, v: Optional[str], info: ValidationInfo) -> Optional[str]:
        if v is None:
            return None
        cfg = (info.context or {}).get("config")
        return _validate_configured_sfx(v, info.field_name or "sfx", cfg)

    @model_validator(mode="after")
    def validate_segment_text_and_role(self) -> "NarrationSegment":
        if len(self.narration_text.split()) < 3:
            raise ValueError(
                f"Segment {self.scene_index}: narration_text must contain at least 3 words"
            )
        if self.speaker_role == "character_dialogue" and not self.primary_character:
            raise ValueError(
                f"Segment {self.scene_index}: primary_character is required when speaker_role='character_dialogue'"
            )
        return self


# Clean alias so existing imports of ScenePlan use the decoupled NarrationSegment contract
ScenePlan = NarrationSegment


class StoryPhase(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    phase_index: int = Field(..., ge=1)
    phase_name: str = Field(..., min_length=2, max_length=100)
    narrative_goal: str = Field(..., min_length=5, max_length=500)
    target_duration_sec: Optional[float] = Field(default=None, ge=1.0, le=180.0)
    scenes: Optional[list[int]] = None
    structure_type: Optional[str] = None

    @field_validator("structure_type", mode="before")
    @classmethod
    def clean_structure_type(cls, v: Any) -> Any:
        return _blank_to_none(v)


class StoryArc(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    arc_title: str = Field(..., min_length=3, max_length=150)
    premise: str = Field(..., min_length=10, max_length=1000)
    central_conflict: str = Field(..., min_length=10, max_length=1000)
    resolution: str = Field(..., min_length=10, max_length=1000)
    phases: list[StoryPhase] = Field(..., min_length=1)
    narrative_structure: Optional[
        Literal[
            "eight_phase_complete_arc",
            "in_medias_res",
            "linear_escalation",
            "five_phase_compact_arc",
        ]
    ] = None
    climax_scene_index: Optional[int] = Field(default=None, ge=1)
    resolution_scene_index: Optional[int] = Field(default=None, ge=1)
    character_arcs: Optional[dict[str, str]] = None
    thematic_lesson: Optional[str] = None

    @field_validator("narrative_structure", "thematic_lesson", mode="before")
    @classmethod
    def clean_arc_optional_strings(cls, v: Any) -> Any:
        return _blank_to_none(v)


def _check_bespoke_asset_in_shots(bespoke_asset_path: str, shots: list[VisualShot]) -> None:
    asset = bespoke_asset_path
    if asset.startswith("canvas_prop:") or asset.startswith("assets/props/"):
        slug = asset.split(":", 1)[-1] if ":" in asset else PurePosixPath(asset).stem
        featured = any(
            any(p.id == slug or p.kind == slug for p in shot.props)
            for shot in shots
        )
        expected_field = "storyboard_ir.shots[].props"
    elif asset.startswith("environment:") or asset.startswith("assets/environments/"):
        slug = asset.split(":", 1)[-1] if ":" in asset else PurePosixPath(asset).stem
        featured = any(shot.environment_preset == slug for shot in shots)
        expected_field = "storyboard_ir.shots[].environment_preset"
    elif asset.startswith("character:") or asset.startswith("assets/characters/"):
        slug = asset.split(":", 1)[-1] if ":" in asset else PurePosixPath(asset).stem
        featured = any(
            any(c.id == slug or c.role == slug for c in shot.characters)
            for shot in shots
        )
        expected_field = "storyboard_ir.shots[].characters"
    elif asset.startswith("assets/episodes/"):
        featured = True
        expected_field = "episode_bespoke_asset"
    else:
        featured = False
        expected_field = "canonical_asset"

    if not featured:
        raise ValueError(
            f"bespoke_asset_path '{bespoke_asset_path}' must be actively featured in at least one shot's {expected_field}"
        )


class AudioScriptPlan(BaseModel):
    """Stage-1 pre-TTS contract validated by build_audio.py (storyboard_ir optional)."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    playlist: PlaylistSelection
    story_arc: Optional[StoryArc] = None
    story_research: Optional[StoryResearch] = None
    target_duration_sec: Optional[float] = Field(default=None, ge=30.0, le=180.0)
    narration_tempo: float = Field(default=1.0, ge=0.8, le=1.25)
    narrative_structure: Optional[str] = None

    pillar: str = Field(..., min_length=2, max_length=100)
    tts_voice: str = Field(..., min_length=4, max_length=120)
    bgm_track: str = Field(..., min_length=5, max_length=120)
    bespoke_asset_path: str = Field(..., min_length=6, max_length=255)
    youtube_title: str = Field(..., min_length=5, max_length=100)
    youtube_description: str = Field(..., min_length=10, max_length=5000)
    youtube_tags: Optional[list[str]] = None
    summary: str = Field(..., min_length=10, max_length=1000)
    language: Literal["en", "hi"] = "hi"
    audio_language: Optional[Literal["hi"]] = None
    caption_language: Optional[Literal["hi"]] = None
    metadata_language: Optional[Literal["en"]] = None
    thumbnail_language: Optional[Literal["en"]] = None
    thumbnail_spec: Optional[ThumbnailSpec] = None
    storyboard_ir: Optional[StoryboardIR] = None
    scenes: list[NarrationSegment]

    @model_validator(mode="before")
    @classmethod
    def accept_narration_segments_alias(cls, data: Any) -> Any:
        if isinstance(data, dict) and "scenes" not in data and "narration_segments" in data:
            copied = dict(data)
            copied["scenes"] = copied.pop("narration_segments")
            return copied
        return data

    @field_validator("language")
    @classmethod
    def check_language(cls, v: str, info: ValidationInfo) -> str:
        cfg = (info.context or {}).get("config")
        if cfg:
            expected = cfg["channel"].get("primary_language", "hi")
            if v != expected:
                raise ValueError(
                    f"episode_plan language '{v}' must match channel.primary_language '{expected}'"
                )
        return v

    @field_validator("pillar")
    @classmethod
    def check_pillar(cls, v: str, info: ValidationInfo) -> str:
        cfg = (info.context or {}).get("config")
        if cfg:
            allowed = cfg["channel"]["pillars"]
            if v not in allowed:
                raise ValueError(f"pillar '{v}' is not in configured pillars: {allowed}")
        return v

    @field_validator("tts_voice")
    @classmethod
    def check_tts_voice(cls, v: str) -> str:
        return _validate_tts_voice(v)

    @field_validator("bgm_track")
    @classmethod
    def check_bgm_track(cls, v: str, info: ValidationInfo) -> str:
        cfg = (info.context or {}).get("config")
        return _validate_configured_bgm(v, cfg)

    @field_validator("bespoke_asset_path")
    @classmethod
    def check_bespoke_asset_path(cls, v: str) -> str:
        return _validate_bespoke_asset_path(v)

    @field_validator("youtube_title")
    @classmethod
    def check_youtube_title_chars(cls, v: str) -> str:
        if "<" in v or ">" in v:
            raise ValueError("youtube_title must not contain '<' or '>' characters")
        return v

    def total_billed_chars(self) -> int:
        return count_billed_chars(self.scenes)

    @model_validator(mode="after")
    def validate_segments_and_originality(self, info: ValidationInfo) -> "AudioScriptPlan":
        cfg = (info.context or {}).get("config")
        if cfg:
            default_pacing = cfg.get("episode_pacing", {})
            min_scenes = default_pacing.get("min_scenes", 5)
            max_scenes = default_pacing.get("max_scenes", 15)
            require_bespoke = (cfg.get("playlists") or {}).get("require_bespoke_asset_per_video", True)
        else:
            min_scenes = 5
            max_scenes = 15
            require_bespoke = True

        if not (min_scenes <= len(self.scenes) <= max_scenes):
            raise ValueError(f"scenes count must be between {min_scenes} and {max_scenes} (got {len(self.scenes)})")

        expected_indices = list(range(1, len(self.scenes) + 1))
        actual_indices = [scene.scene_index for scene in self.scenes]
        if actual_indices != expected_indices:
            raise ValueError(f"scene_index values must be strictly sequential {expected_indices} (got {actual_indices})")

        if require_bespoke and self.storyboard_ir is not None and self.storyboard_ir.resolved_shots:
            _check_bespoke_asset_in_shots(self.bespoke_asset_path, self.storyboard_ir.resolved_shots)
        return self

    @model_validator(mode="after")
    def validate_story_completeness(self) -> "AudioScriptPlan":
        total_scenes = len(self.scenes)

        if self.story_arc is not None:
            arc = self.story_arc
            if len(arc.central_conflict.strip()) < 10:
                raise ValueError("story_arc.central_conflict must contain at least 10 characters")
            if len(arc.resolution.strip()) < 10:
                raise ValueError("story_arc.resolution must contain at least 10 characters")

            if arc.climax_scene_index is not None and not (1 <= arc.climax_scene_index <= total_scenes):
                raise ValueError(
                    f"story_arc.climax_scene_index ({arc.climax_scene_index}) must be within 1..{total_scenes}"
                )
            if arc.resolution_scene_index is not None and not (1 <= arc.resolution_scene_index <= total_scenes):
                raise ValueError(
                    f"story_arc.resolution_scene_index ({arc.resolution_scene_index}) must be within 1..{total_scenes}"
                )
            if (
                arc.climax_scene_index is not None
                and arc.resolution_scene_index is not None
                and arc.climax_scene_index > arc.resolution_scene_index
            ):
                raise ValueError(
                    f"story_arc.climax_scene_index ({arc.climax_scene_index}) cannot come after "
                    f"story_arc.resolution_scene_index ({arc.resolution_scene_index})"
                )
            for phase in arc.phases:
                if phase.scenes:
                    for s_idx in phase.scenes:
                        if not (1 <= s_idx <= total_scenes):
                            raise ValueError(
                                f"StoryPhase {phase.phase_index} ('{phase.phase_name}') references "
                                f"invalid scene_index {s_idx} (total scenes: {total_scenes})"
                            )

        last_scene_text = self.scenes[-1].narration_text.lower()
        res_text = self.story_arc.resolution.lower() if self.story_arc and self.story_arc.resolution else ""
        summary_text = self.summary.lower()

        for trigger in ALL_CLIFFHANGER_TRIGGERS:
            if trigger in last_scene_text or trigger in res_text or trigger in summary_text:
                raise ValueError(
                    f"Story completeness violation: found cliffhanger phrase '{trigger}'. "
                    "Every video must fully resolve its central conflict "
                    "without unresolved forward cliffhangers."
                )
        return self


class EpisodePlan(AudioScriptPlan):
    """Stage-2 full episode plan requiring StoryboardIR visual shots before preview/render/publish."""

    storyboard_ir: StoryboardIR

    @model_validator(mode="after")
    def validate_storyboard_shots_present(self, info: ValidationInfo) -> "EpisodePlan":
        shots = self.storyboard_ir.resolved_shots
        if not shots:
            raise ValueError("EpisodePlan requires non-empty storyboard_ir.shots (or scenes).")
        cfg = (info.context or {}).get("config")
        require_bespoke = (
            (cfg.get("playlists") or {}).get("require_bespoke_asset_per_video", True)
            if cfg
            else True
        )
        if require_bespoke:
            _check_bespoke_asset_in_shots(self.bespoke_asset_path, shots)
        return self


class EpisodePlanV2(EpisodePlan):
    """Strict pre-render & pre-publish EpisodePlan v2 enforcing bilingual policy + StoryboardIR."""

    language: Literal["hi"] = "hi"
    audio_language: Literal["hi"] = "hi"
    caption_language: Literal["hi"] = "hi"
    metadata_language: Literal["en"] = "en"
    thumbnail_language: Literal["en"] = "en"
    thumbnail_spec: ThumbnailSpec

    @model_validator(mode="after")
    def validate_v2_pre_tts_policy(self, info: ValidationInfo) -> "EpisodePlanV2":
        if has_devanagari(self.youtube_title):
            raise ValueError("youtube_title must be pure English (found Devanagari)")
        if has_devanagari(self.youtube_description):
            raise ValueError("youtube_description must be pure English (found Devanagari)")
        if self.youtube_tags:
            for tag in self.youtube_tags:
                if has_devanagari(tag):
                    raise ValueError(f"youtube_tags entry '{tag}' must be pure English (found Devanagari)")

        combined_narration = " ".join(s.narration_text for s in self.scenes)
        hi_ratio = devanagari_token_ratio(combined_narration)
        if hi_ratio < 0.70:
            raise ValueError(
                f"narration_text must contain >= 70% Devanagari tokens for audio_language='hi' "
                f"(got {hi_ratio:.2%})"
            )
        return self


class PublishResult(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    video_id: Optional[str] = None
    playlist_id: Optional[str] = None
    upload_status: Literal["UPLOADED", "PUBLISHED", "PRIVATE_REVIEW", "FAILED"]
    scheduled_publish_at: Optional[str] = None
    upload_mode: Optional[Literal["public", "private_review", "scheduled"]] = None
    privacy_status: Optional[Literal["private", "unlisted", "public"]] = None
    video_url: Optional[str] = None
    error_message: Optional[str] = None

    @field_validator(
        "video_id",
        "playlist_id",
        "scheduled_publish_at",
        "upload_mode",
        "privacy_status",
        "video_url",
        "error_message",
        mode="before",
    )
    @classmethod
    def normalize_blanks(cls, v: Any) -> Any:
        return _blank_to_none(v)

    @field_validator("upload_status", mode="before")
    @classmethod
    def normalize_status(cls, v: Any) -> Any:
        return v.strip().upper() if isinstance(v, str) else v

    @field_validator("upload_mode", "privacy_status", mode="before")
    @classmethod
    def normalize_lower(cls, v: Any) -> Any:
        if isinstance(v, str):
            cleaned = v.strip().lower()
            return cleaned if cleaned else None
        return v

    @field_validator("video_id", "playlist_id")
    @classmethod
    def check_youtube_id(cls, v: Optional[str], info: ValidationInfo) -> Optional[str]:
        if v is not None and not YOUTUBE_ID_RE.match(v):
            raise ValueError(f"{info.field_name} '{v}' contains invalid characters")
        return v

    @field_validator("scheduled_publish_at")
    @classmethod
    def validate_iso_timestamp(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        if "T" not in v and "t" not in v:
            raise ValueError(
                f"scheduled_publish_at '{v}' must include a time component (ISO-8601 RFC 3339)"
            )
        try:
            dt = datetime.fromisoformat(v.replace("Z", "+00:00").replace("z", "+00:00"))
        except ValueError as exc:
            raise ValueError(f"scheduled_publish_at '{v}' is not a valid ISO-8601 timestamp") from exc
        if dt.tzinfo is None:
            raise ValueError(f"scheduled_publish_at '{v}' must include an explicit timezone ('Z' or '±HH:MM')")
        return v

    @model_validator(mode="after")
    def validate_status_and_publishing_policy(self, info: ValidationInfo) -> "PublishResult":
        if self.upload_status in ("UPLOADED", "PUBLISHED", "PRIVATE_REVIEW") and not self.video_id:
            raise ValueError(f"video_id is required when upload_status is '{self.upload_status}'")

        cfg = (info.context or {}).get("config")
        if cfg:
            pub_cfg = cfg["publishing"]
            cfg_mode = pub_cfg["upload_mode"]
            allow_pub = bool(pub_cfg["allow_public_or_scheduled"])
            private_lock_active = (cfg_mode == "private_review") or (not allow_pub)

            if private_lock_active:
                if self.upload_status == "PUBLISHED":
                    raise ValueError(
                        "Publishing safety lock active (upload_mode='private_review' or "
                        "allow_public_or_scheduled=false): PUBLISHED status is forbidden."
                    )
                if self.scheduled_publish_at is not None:
                    raise ValueError(
                        "Publishing safety lock active: scheduled_publish_at is forbidden "
                        "while private_review lock is active or allow_public_or_scheduled is false."
                    )
                if self.upload_mode is not None and self.upload_mode != "private_review":
                    raise ValueError(
                        f"Publishing safety lock active: upload_mode '{self.upload_mode}' "
                        "is forbidden (only 'private_review' is permitted)."
                    )
                if self.privacy_status is not None and self.privacy_status != "private":
                    raise ValueError(
                        f"Publishing safety lock active: privacy_status '{self.privacy_status}' "
                        "is forbidden (only 'private' is permitted)."
                    )
            else:
                if cfg_mode == "scheduled" and self.upload_status == "PUBLISHED" and not self.scheduled_publish_at:
                    raise ValueError(
                        "When upload_mode='scheduled', scheduled_publish_at timestamp is required for PUBLISHED status."
                    )
                if cfg_mode == "public" and self.scheduled_publish_at is not None:
                    raise ValueError(
                        "When upload_mode='public', scheduled_publish_at must be null (use 'scheduled' mode for delayed release)."
                    )
        return self


StoryResearch.model_rebuild()
PlaylistSelection.model_rebuild()
StoryPhase.model_rebuild()
StoryArc.model_rebuild()
WordCueRef.model_rebuild()
PropPlacement.model_rebuild()
CharacterPlacement.model_rebuild()
ContextualPill.model_rebuild()
SfxEvent.model_rebuild()
BgmCue.model_rebuild()
VisualShot.model_rebuild()
StoryboardIR.model_rebuild()
ThumbnailSpec.model_rebuild()
NarrationSegment.model_rebuild()
AudioScriptPlan.model_rebuild()
EpisodePlan.model_rebuild()
EpisodePlanV2.model_rebuild()
PublishResult.model_rebuild()


def emit_pacing_warnings(plan: AudioScriptPlan, cfg: dict[str, Any]) -> None:
    """Log non-fatal narration prosody word-count warnings to stderr."""
    default_pacing = cfg.get("episode_pacing", {})
    min_words = default_pacing.get("min_words_per_scene", 8)
    max_words = default_pacing.get("max_words_per_scene", 35)
    for scene in plan.scenes:
        wc = len(scene.narration_text.split())
        if wc < min_words or wc > max_words:
            print(
                f"[WARN] Segment {scene.scene_index} has {wc} words "
                f"(target narration sweet spot: {min_words}-{max_words}).",
                file=sys.stderr,
            )
