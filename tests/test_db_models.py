#!/usr/bin/env python3
"""Unit and integration tests for Sutradhar Schema v5 modular foundation."""

from __future__ import annotations

import copy
import sys
import tempfile
import unittest

import pytest
from pathlib import Path
from typing import Any

RE_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = RE_ROOT
SCRIPTS_DIR = REPO_ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from sutradhar.config import StateError, get_language_policy, load_config, validate_config
from sutradhar.db import (
    SCHEMA_VERSION,
    cmd_context,
    compute_pillar_rotation,
    connect_db,
    check_database_integrity,
    cmd_init,
    database_url,
)
from sutradhar.models import (
    EpisodePlan,
    EpisodePlanV2,
    PlaylistSelection,
    StoryboardIR,
    ThumbnailSpec,
    devanagari_token_ratio,
    has_devanagari,
    normalize_playlist_title,
)


def _make_hindi_scenes(count: int = 5, long_pad: str = "") -> list[dict[str, Any]]:
    sample_lines = [
        "[slowly, solemn, deep] समुद्र मंथन के समय देव और दानव दोनों अमृत की खोज में थे।",
        "[calm, serene] लेकिन अमृत से पहले सागर की गहराई से भयानक हलाहल विष प्रकट हुआ।",
        "[intense] उस विष की ज्वाला से तीनों लोक और समस्त आकाश जलने लगे थे।",
        "[solemn, deep] तब जगत की रक्षा के लिए भगवान शिव ने उस विष को कंठ में धारण किया।",
        "[gentle, peaceful] इसी त्याग के कारण महादेव को नीलकंठ के नाम से पूजा जाता है।",
    ]
    scenes: list[dict[str, Any]] = []
    for idx in range(1, count + 1):
        line = sample_lines[(idx - 1) % len(sample_lines)]
        if idx == count and long_pad:
            line = f"{line} {long_pad}"
        scenes.append(
            {
                "scene_index": idx,
                "narration_text": line,
                "speaker_role": "narrator",
                "emotion": "calm",
            }
        )
    return scenes


def _make_shots(count: int = 5) -> list[dict[str, Any]]:
    shots: list[dict[str, Any]] = []
    for idx in range(1, count + 1):
        shots.append(
            {
                "atmosphere_mode": "dawn_epic",
                "environment_preset": "kailash_horizon",
                "horizon_y": 1142,
                "camera_move": "slow_push_in",
                "transition_in": "fade" if idx == 1 else "cut",
                "bgm_mood": "dramatic",
                "props": [
                    {
                        "id": "samudra_manthan_halahala" if idx == 1 else f"prop_{idx}",
                        "kind": "halahala_chalice" if idx == 1 else "flame",
                        "mount": "pedestal",
                        "x": 540.0,
                        "scale": 1.0,
                    }
                ],
                "characters": [
                    {
                        "id": "shiva",
                        "role": "shiva",
                        "x": 540.0,
                        "surface_type": "rock",
                        "pose": "calm_standing",
                        "expr": "serene",
                        "turn": 0.0,
                    }
                ],
                "contextual_pill": {
                    "enabled": idx == 1,
                    "text": "Halahala" if idx == 1 else None,
                    "y_px": 320,
                },
            }
        )
    return shots


def _make_v2_plan(long_pad: str = "") -> dict[str, Any]:
    scenes = _make_hindi_scenes(5, long_pad=long_pad)
    return {
        "playlist": {
            "create_new": False,
            "playlist_id": 1,
            "title": "Shani Katha — Cosmic Justice",
        },
        "pillar": "Ancient Epics & Lore",
        "tts_voice": "uuyFQegRan8rpIQCGu9K",
        "bgm_track": "dramatic_mythology.mp3",
        "bespoke_asset_path": "canvas_prop:samudra_manthan_halahala",
        "youtube_title": "Why Lord Shiva Held Poison in His Throat #Shorts",
        "youtube_description": "Pure English description explaining the Neelakantha Shiva episode. #Shorts",
        "youtube_tags": ["Shiva", "IndianMythology", "Shorts"],
        "summary": "Standalone English summary without cliffhangers.",
        "language": "hi",
        "audio_language": "hi",
        "caption_language": "hi",
        "metadata_language": "en",
        "thumbnail_language": "en",
        "thumbnail_spec": {
            "pill": "SAMUDRA MANTHAN",
            "headline_line1": "WHY SHIVA DRANK",
            "headline_line2": "COSMIC POISON",
            "sub_pill": "HINDI AUDIO • ENGLISH CAPTIONS",
            "font_weight": 800,
            "theme": "dawn_epic",
        },
        "storyboard_ir": StoryboardIR(shots=_make_shots(len(scenes))).model_dump(),
        "scenes": scenes,
    }


class TestSutradharSchemaV5Foundation(unittest.TestCase):
    def setUp(self) -> None:
        self.cfg = load_config(REPO_ROOT)

    def test_language_policy_and_playlists_config_validation(self) -> None:
        policy = get_language_policy(self.cfg)
        self.assertEqual(policy.audio_language, "hi")
        self.assertEqual(policy.caption_language, "hi")
        self.assertEqual(policy.metadata_language, "en")
        self.assertEqual(policy.thumbnail_language, "en")

        bad_meta = copy.deepcopy(self.cfg)
        bad_meta["channel"]["metadata_language"] = "hi"
        with self.assertRaises(StateError):
            validate_config(bad_meta, REPO_ROOT / "config.yaml")

        bad_pl = copy.deepcopy(self.cfg)
        bad_pl["playlists"]["history_window"] = 0
        with self.assertRaises(StateError):
            validate_config(bad_pl, REPO_ROOT / "config.yaml")

        self.assertEqual(
            self.cfg.get("captions"),
            {"window_words": 4, "top_px": 1244, "max_height_px": 148, "horizontal_inset_px": 192},
        )
        bad_cap = copy.deepcopy(self.cfg)
        bad_cap["captions"]["horizontal_inset_px"] = 600
        with self.assertRaises(StateError):
            validate_config(bad_cap, REPO_ROOT / "config.yaml")

    def test_normalize_playlist_title_and_playlist_selection_contract(self) -> None:
        self.assertEqual(
            normalize_playlist_title("  Shani Katha — Cosmic Justice!! "),
            normalize_playlist_title("shani katha - cosmic justice"),
        )
        self.assertEqual(
            normalize_playlist_title("Vedic Cosmos – Time & Cycles"),
            normalize_playlist_title("Vedic Cosmos--Time & Cycles."),
        )

        # Devanagari rejected in PlaylistSelection title or description
        with self.assertRaises(ValueError):
            PlaylistSelection(
                create_new=True,
                title="शनि कथा",
                description="Pure English playlist description long enough.",
            )
        with self.assertRaises(ValueError):
            PlaylistSelection(
                create_new=True,
                title="Valid English Playlist",
                description="यह हिंदी विवरण है जो अमान्य होना चाहिए।",
            )

        # Collision detection against existing playlists
        existing = [
            {"playlist_id": 1, "title": "Shani Katha — Cosmic Justice", "status": "ACTIVE"},
        ]
        with self.assertRaises(ValueError) as ctx_dup:
            PlaylistSelection.model_validate(
                {
                    "create_new": True,
                    "title": "shani katha - cosmic justice!",
                    "description": "Self-contained Hindi Shorts about Shani Dev and karma.",
                },
                context={"config": self.cfg, "existing_playlists": existing},
            )
        self.assertIn("playlist_id=1", str(ctx_dup.exception))

        # Existing match accepts normalized title
        ok_match = PlaylistSelection.model_validate(
            {
                "create_new": False,
                "playlist_id": 1,
                "title": "shani katha - cosmic justice",
            },
            context={"config": self.cfg, "existing_playlists": existing},
        )
        self.assertEqual(ok_match.playlist_id, 1)

    def test_episode_plan_v2_pre_tts_and_bilingual_guards(self) -> None:
        valid = _make_v2_plan()
        plan = EpisodePlanV2.model_validate(valid, context={"config": self.cfg})
        self.assertGreaterEqual(devanagari_token_ratio(" ".join(s.narration_text for s in plan.scenes)), 0.70)
        self.assertEqual(plan.thumbnail_spec.font_weight, 800)

        # Reject Devanagari inside YouTube title, description, tags, or thumbnail
        bad_title = _make_v2_plan()
        bad_title["youtube_title"] = "नीलकंठ महादेव #Shorts"
        with self.assertRaises(ValueError):
            EpisodePlanV2.model_validate(bad_title, context={"config": self.cfg})

        with self.assertRaises(ValueError):
            ThumbnailSpec(pill="महादेव", headline_line1="LINE ONE", headline_line2="LINE TWO")

        # Reject EP NN / EPISODE N numbering badges, allow valid non-episodic English copy
        for bad_val in ("VEDIC COSMOS • EP 02", "EP 01", "EPISODE 3", "EP-04"):
            with self.assertRaises(ValueError):
                ThumbnailSpec(pill=bad_val, headline_line1="LINE ONE", headline_line2="LINE TWO")
        ok_thumb = ThumbnailSpec(pill="EPIC HISTORY", headline_line1="DEEP SPACE 2", headline_line2="TIME SHIFT")
        self.assertEqual(ok_thumb.pill, "EPIC HISTORY")

        # Reject primarily English narration in EpisodePlanV2
        english_narration = _make_v2_plan()
        for sc in english_narration["scenes"]:
            sc["narration_text"] = "[slowly] This is pure English narration pretending to be Hindi audio."
        with self.assertRaises(ValueError) as ctx_hi:
            EpisodePlanV2.model_validate(english_narration, context={"config": self.cfg})
        self.assertIn("Devanagari", str(ctx_hi.exception))

    def test_hindi_and_english_anti_cliffhanger_guards(self) -> None:
        hi_cliff = _make_v2_plan()
        hi_cliff["scenes"][-1]["narration_text"] = "कहानी आगे अगले भाग में जारी रहेगा और सच सामने आएगा।"
        with self.assertRaises(ValueError) as ctx_hi:
            EpisodePlanV2.model_validate(hi_cliff, context={"config": self.cfg})
        self.assertIn("completeness violation", str(ctx_hi.exception).lower())

    @pytest.mark.usefixtures("postgres_state")
    def test_schema_initialization_is_idempotent_and_context_rotates(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self.assertEqual(cmd_init(root, self.cfg)["schema_version"], SCHEMA_VERSION)
            with connect_db(database_url(root)) as conn:
                conn.execute(
                    """
                    INSERT INTO playlists (title, description, default_pillar)
                    VALUES ('Ancient Myths', 'Self-contained stories from ancient myth.', 'Ancient Epics & Lore')
                    """
                )
                conn.execute(
                    """
                    INSERT INTO videos (
                        playlist_id, pillar, youtube_title, summary, bespoke_asset_path,
                        bgm_track, script_json, status
                    ) VALUES (1, 'Ancient Epics & Lore', 'An Ancient Story', 'A complete story.',
                              'canvas_prop:story', 'dramatic_mythology.mp3', '{}', 'PUBLISHED')
                    """
                )
                check_database_integrity(conn)
                self.assertEqual(
                    compute_pillar_rotation(conn, self.cfg["channel"]["pillars"]),
                    ("Ancient Epics & Lore", "Hidden History"),
                )
            cmd_init(root, self.cfg)
            context = cmd_context(root, self.cfg)
            self.assertEqual(len(context["covered_topics"]), 1)
            self.assertEqual(context["playlists"][0]["video_count"], 1)


if __name__ == "__main__":
    unittest.main()
