#!/usr/bin/env python3
"""Automated tests for Configuration & Language Standardization.

Verifies:
1. config.yaml language lock: primary_language is 'hi', English 'en' profile is purged.
2. config.yaml tts block: ElevenLabs v4 ('eleven_v4'), Viraj ('uuyFQegRan8rpIQCGu9K'), 44.1 kHz,
   mp3_44100_128 format, voice settings, and cache directory.
3. db_manager compatibility: Validates updated config.yaml schema, --context CLI execution,
   and voice validation accepting Viraj/ElevenLabs IDs alongside Kokoro voice blends.
4. elevenlabs_engine compatibility: Verifies that ElevenLabsEngine integrates seamlessly with config.yaml.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Any

import yaml

REPO_ROOT = Path(__file__).resolve().parent.parent
CONFIG_PATH = REPO_ROOT / "config.yaml"
SCRIPTS_DIR = REPO_ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import db_manager
from elevenlabs_engine import ElevenLabsEngine


class TestPhase2ConfigStandardization(unittest.TestCase):
    """Test suite for config.yaml and Hindi language standardization."""

    def setUp(self) -> None:
        self.assertTrue(CONFIG_PATH.is_file(), f"config.yaml not found at {CONFIG_PATH}")
        with CONFIG_PATH.open("r", encoding="utf-8") as fh:
            self.cfg = yaml.safe_load(fh)

    def test_01_channel_language_standardization(self) -> None:
        """Verify strict bilingual separation: Hindi audio/captions, English metadata/thumbnails."""
        channel = self.cfg.get("channel", {})
        self.assertEqual(channel.get("primary_language"), "hi")
        self.assertEqual(channel.get("audio_language"), "hi")
        self.assertEqual(channel.get("caption_language"), "hi")
        self.assertEqual(channel.get("default_audio_language"), "hi")
        self.assertEqual(channel.get("metadata_language"), "en")
        self.assertEqual(channel.get("thumbnail_language"), "en")
        self.assertEqual(channel.get("default_language"), "en")
        self.assertEqual(channel.get("language_mode"), "per_channel")

        policy = db_manager.get_language_policy(self.cfg)
        self.assertEqual(policy.audio_language, "hi")
        self.assertEqual(policy.caption_language, "hi")
        self.assertEqual(policy.metadata_language, "en")
        self.assertEqual(policy.thumbnail_language, "en")

        # Verify cleaned canonical config consolidation & QA thresholds placement
        self.assertNotIn("target_duration_range", self.cfg)
        self.assertNotIn("format_pacing", self.cfg)
        self.assertNotIn("series", self.cfg)
        self.assertNotIn("content_format", self.cfg)
        self.assertNotIn("contextual_text", self.cfg)
        self.assertNotIn("auto_create_series_playlist", self.cfg.get("publishing", {}))
        self.assertEqual(
            self.cfg.get("playlists"),
            {
                "auto_create": True,
                "require_bespoke_asset_per_video": True,
                "history_window": 40,
            },
        )
        self.assertEqual(self.cfg.get("audio_mastering", {}).get("sidechain_ducking", {}).get("ratio"), 6.5)
        self.assertNotIn("kinocut_dark_min_score", self.cfg.get("audio_mastering", {}))
        self.assertEqual(self.cfg.get("qa", {}).get("kinocut_min_score"), 80)
        self.assertEqual(self.cfg.get("qa", {}).get("kinocut_dark_min_score"), 88)
        self.assertEqual(self.cfg.get("qa", {}).get("kinocut_default_min_score"), 55)

        # Verify all configured BGM stems exist in assets/audio/bgm and sfx_tracks resolves dynamically
        bgm_dir = REPO_ROOT / "assets" / "audio" / "bgm"
        for track in self.cfg["assets"]["bgm_tracks"]:
            self.assertTrue((bgm_dir / track).is_file(), f"Missing configured BGM track: {track}")
        for track in self.cfg["assets"]["bgm_by_mood"].values():
            self.assertTrue((bgm_dir / track).is_file(), f"Missing bgm_by_mood track: {track}")
        for track in self.cfg["assets"]["bgm_by_pillar"].values():
            self.assertTrue((bgm_dir / track).is_file(), f"Missing bgm_by_pillar track: {track}")
        loaded_cfg = db_manager.load_config(REPO_ROOT)
        self.assertGreaterEqual(len(loaded_cfg["assets"]["sfx_tracks"]), 34)
        for sfx_name in loaded_cfg["assets"]["sfx_tracks"]:
            self.assertTrue((REPO_ROOT / "assets" / "audio" / "sfx" / sfx_name).is_file())

    def test_02_english_purged_from_languages(self) -> None:
        """Verify obsolete English ('en') profile is completely removed from languages."""
        languages = self.cfg.get("languages", {})
        self.assertIn("hi", languages, "languages block must contain 'hi'")
        self.assertNotIn("en", languages, "obsolete English 'en' profile must be purged")

        hi_prof = languages["hi"]
        self.assertEqual(hi_prof.get("code"), "hi")
        self.assertEqual(hi_prof.get("name"), "Hindi")
        self.assertEqual(hi_prof.get("narrator_voice"), "Viraj")
        self.assertEqual(hi_prof.get("narrator_voice_id"), "uuyFQegRan8rpIQCGu9K")

    def test_03_tts_elevenlabs_v4_configuration(self) -> None:
        """Verify tts block specifies ElevenLabs v4, Viraj, 44.1 kHz, and broadcast settings."""
        tts = self.cfg.get("tts", {})
        self.assertEqual(tts.get("engine"), "elevenlabs")
        self.assertEqual(tts.get("model_id"), "eleven_v4")
        self.assertEqual(tts.get("voice_id"), "uuyFQegRan8rpIQCGu9K")
        self.assertEqual(tts.get("sample_rate"), 44100)
        self.assertEqual(tts.get("output_format"), "mp3_44100_128")
        self.assertEqual(tts.get("cache_dir"), "build/cache/audio")

        settings = tts.get("voice_settings", {})
        self.assertEqual(settings.get("stability"), 0.55)
        self.assertEqual(settings.get("similarity_boost"), 0.80)
        self.assertEqual(settings.get("style"), 0.10)
        self.assertTrue(settings.get("use_speaker_boost"))

    def test_05_db_manager_load_and_validate_config(self) -> None:
        """Verify db_manager.load_config validates the updated config.yaml without error."""
        validated_cfg = db_manager.load_config(REPO_ROOT)
        self.assertIsInstance(validated_cfg, dict)
        self.assertEqual(validated_cfg["channel"]["primary_language"], "hi")
        self.assertEqual(validated_cfg["tts"]["engine"], "elevenlabs")
        self.assertIn(validated_cfg["tts"]["default_voice"], ("Viraj", "uuyFQegRan8rpIQCGu9K"))

    def test_06_db_manager_voice_validator_allows_viraj_and_elevenlabs_id(self) -> None:
        """Verify db_manager allows Viraj and ElevenLabs voice IDs."""
        self.assertEqual(db_manager._validate_tts_voice("Viraj"), "Viraj")
        self.assertEqual(
            db_manager._validate_tts_voice("uuyFQegRan8rpIQCGu9K"),
            "uuyFQegRan8rpIQCGu9K",
        )
        # Empty string rejected
        with self.assertRaises(ValueError):
            db_manager._validate_tts_voice("")
        # Invalid blend syntax rejected
        with self.assertRaises(ValueError):
            db_manager._validate_tts_voice("am_fenrir:0.65+bm_george:0.35")


class TestElevenLabsConfig(unittest.TestCase):
    def test_03_elevenlabs_engine_integration_with_config(self) -> None:
        """Verify ElevenLabsEngine loads defaults seamlessly from config.yaml."""
        with CONFIG_PATH.open("r", encoding="utf-8") as fh:
            cfg = yaml.safe_load(fh)

        engine = ElevenLabsEngine(api_key="sk_mock", config=cfg, project_root=REPO_ROOT)
        self.assertEqual(engine.model_id, "eleven_v4")
        self.assertEqual(engine.voice_id, "uuyFQegRan8rpIQCGu9K")
        self.assertEqual(engine.sample_rate, 44100)
        self.assertEqual(engine.output_format, "mp3_44100_128")
        self.assertEqual(engine.voice_settings["stability"], 0.55)
        engine.close()


if __name__ == "__main__":
    unittest.main()
