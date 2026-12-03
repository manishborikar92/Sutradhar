#!/usr/bin/env python3
"""Unit and integration tests for Sutradhar Schema v5 modular foundation."""

from __future__ import annotations

import copy
import json
import shutil
import sqlite3
import sys
import tempfile
import unittest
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
    heal_and_backfill_v5_db,
    migrate_database_schema,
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

    def test_idempotent_v4_to_v5_migration_backup_and_pillar_rotation(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tmp_root = Path(td)
            shutil.copy2(REPO_ROOT / "config.yaml", tmp_root / "config.yaml")
            (tmp_root / "assets").mkdir()
            db_path = tmp_root / "episodes.db"

            # Build synthetic Schema v4 DB covering retired BGM, NULL series_id, history_id=10 & audio_ledger
            conn = sqlite3.connect(str(db_path))
            conn.executescript(
                """
                PRAGMA user_version = 4;
                CREATE TABLE series (
                    series_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    series_title TEXT NOT NULL,
                    series_title_en TEXT,
                    series_title_hi TEXT,
                    pillar TEXT NOT NULL,
                    tts_voice TEXT NOT NULL DEFAULT 'uuyFQegRan8rpIQCGu9K',
                    bgm_track TEXT NOT NULL,
                    metadata_language TEXT NOT NULL DEFAULT 'en',
                    audio_language TEXT NOT NULL DEFAULT 'hi',
                    total_planned_episodes INTEGER DEFAULT NULL,
                    completed_episodes INTEGER NOT NULL DEFAULT 0,
                    series_bible_json TEXT NOT NULL,
                    youtube_playlist_id TEXT,
                    status TEXT NOT NULL DEFAULT 'ACTIVE',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE episodes (
                    episode_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    series_id INTEGER,
                    episode_number_in_series INTEGER,
                    global_episode_number INTEGER NOT NULL UNIQUE,
                    content_format TEXT NOT NULL DEFAULT 'episodic_series',
                    youtube_title TEXT NOT NULL,
                    summary TEXT NOT NULL,
                    bespoke_asset_path TEXT NOT NULL,
                    legacy_asset_path TEXT,
                    script_json TEXT NOT NULL,
                    research_sources_json TEXT,
                    youtube_video_id TEXT UNIQUE,
                    video_url TEXT,
                    scheduled_publish_at TEXT,
                    published_at TEXT,
                    duration_sec REAL,
                    audio_language TEXT NOT NULL DEFAULT 'hi',
                    metadata_language TEXT NOT NULL DEFAULT 'en',
                    thumbnail_asset_path TEXT,
                    video_asset_path TEXT,
                    file_bytes INTEGER,
                    kinocut_score REAL,
                    static_fraction REAL,
                    tts_billed_chars INTEGER,
                    visual_direction_version TEXT DEFAULT 'v2_storycraft',
                    status TEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE publishing_history (
                    history_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    episode_id INTEGER NOT NULL,
                    action TEXT NOT NULL,
                    youtube_video_id TEXT NOT NULL,
                    previous_video_id TEXT,
                    playlist_id TEXT,
                    status TEXT NOT NULL,
                    notes TEXT,
                    cdn_thumbnail_url TEXT,
                    cdn_mae REAL,
                    cdn_dhash_distance INTEGER,
                    checks_json TEXT,
                    details_json TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE audio_ledger (
                    ledger_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    episode_id INTEGER,
                    scene_index INTEGER NOT NULL,
                    sha256_key TEXT NOT NULL,
                    billed_chars INTEGER NOT NULL,
                    model_id TEXT NOT NULL DEFAULT 'eleven_v4',
                    voice_id TEXT NOT NULL DEFAULT 'uuyFQegRan8rpIQCGu9K',
                    cache_hit INTEGER NOT NULL DEFAULT 0,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
                CREATE UNIQUE INDEX idx_unique_non_failed_episode_slot
                    ON episodes (series_id, episode_number_in_series)
                    WHERE status NOT IN ('FAILED', 'SUPERSEDED') AND series_id IS NOT NULL;

                INSERT INTO series VALUES (1, 'Shani Katha — Cosmic Justice', 'Shani Katha — Cosmic Justice', NULL, 'Ancient Epics & Lore', 'uuyFQegRan8rpIQCGu9K', 'dramatic_mythology.mp3', 'en', 'hi', NULL, 1, '{"arc_summary":"शनि देव की गाथा"}', 'PLH-P2bxD4o-I', 'ACTIVE', '2026-11-24', '2026-11-24');
                INSERT INTO series VALUES (2, 'Hidden History of Ancient India', 'Hidden History of Ancient India', NULL, 'Hidden History', 'uuyFQegRan8rpIQCGu9K', 'epic_history.mp3', 'en', 'hi', NULL, 1, '{"arc_summary":"history"}', 'PLZpM1QZQbBWw', 'ACTIVE', '2026-11-25', '2026-11-25');
                INSERT INTO series VALUES (4, 'Shiva Katha — Sacred Legends', 'Shiva Katha — Sacred Legends', NULL, 'Ancient Epics & Lore', 'uuyFQegRan8rpIQCGu9K', 'dramatic_mythology.mp3', 'en', 'hi', NULL, 1, '{"arc_summary":"शिव कथा"}', 'PLJIN83b2XMNc', 'ACTIVE', '2026-11-27', '2026-11-27');

                INSERT INTO episodes VALUES (1, 1, 1, 1, 'episodic_series', 'Ep 1', 'Sum 1', 'assets/svg/diagrams/shani_drishti_mandala.svg', NULL, '{"scenes": []}', NULL, 'cd1cc1mhfwg', NULL, NULL, NULL, NULL, 'hi', 'hi', NULL, NULL, NULL, NULL, NULL, NULL, 'v1_legacy_svg', 'PUBLISHED', '2026-11-24');
                INSERT INTO episodes VALUES (2, 2, 1, 2, 'episodic_series', 'Ep 2', 'Sum 2', 'canvas_prop:mehrauli_iron_pillar', 'assets/svg/backdrops/mehrauli_iron_pillar.svg', '{"bgm_track": "epic_history.mp3", "scenes": []}', NULL, 'hcKmhzjQkz4', NULL, NULL, NULL, NULL, 'hi', 'hi', NULL, NULL, NULL, NULL, NULL, NULL, 'v1_legacy_svg', 'PUBLISHED', '2026-11-25');
                INSERT INTO episodes VALUES (4, 4, 1, 4, 'episodic_series', 'Ep 4', 'Sum 4', 'canvas_prop:samudra_manthan_halahala', NULL, '{"scenes": []}', NULL, '7PWFV7lQG6U', NULL, NULL, NULL, NULL, 'hi', 'en', NULL, NULL, NULL, NULL, NULL, NULL, 'v2_storycraft', 'PUBLISHED', '2026-11-27');
                INSERT INTO episodes VALUES (7, NULL, NULL, 7, 'standalone', 'Ep 7 Standalone', 'Sum 7', 'canvas_prop:brass_clock', NULL, '{"pillar": "Cosmic & Scientific Paradoxes", "scenes": []}', NULL, 'vid_standalone_7', NULL, NULL, NULL, NULL, 'hi', 'en', NULL, NULL, NULL, NULL, NULL, NULL, 'v2_storycraft', 'PUBLISHED', '2026-11-28');

                INSERT INTO publishing_history VALUES (10, 4, 'THUMBNAIL_UPDATED', '7PWFV7lQG6U', NULL, NULL, 'SUCCESS', 'Thumb fix', NULL, NULL, NULL, NULL, NULL, '2026-11-27');
                INSERT INTO audio_ledger VALUES (1, NULL, 1, 'sha_abc', 147, 'eleven_v4', 'uuyFQegRan8rpIQCGu9K', 0, '2026-11-28');
                """
            )
            conn.close()

            c2 = connect_db(db_path)
            try:
                self.assertTrue(migrate_database_schema(c2))
                self.assertTrue((tmp_root / "episodes.v4.backup.db").is_file())
                self.assertEqual(int(c2.execute("PRAGMA user_version").fetchone()[0]), SCHEMA_VERSION)
                self.assertEqual(c2.execute("PRAGMA foreign_key_check").fetchall(), [])
                self.assertEqual(c2.execute("PRAGMA integrity_check").fetchone()[0], "ok")

                # Second run must be completely idempotent
                self.assertFalse(migrate_database_schema(c2))
                stats = heal_and_backfill_v5_db(c2)
                self.assertEqual(stats["bgm_repaired"], 0)
                self.assertEqual(stats["history_backfilled"], 0)

                # Legacy tables & slot index are gone
                tbls = {r[0] for r in c2.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()}
                self.assertEqual(tbls - {"sqlite_sequence"}, {"playlists", "videos", "publishing_history", "audio_ledger"})
                idxs = {r[0] for r in c2.execute("SELECT name FROM sqlite_master WHERE type='index'").fetchall()}
                self.assertNotIn("idx_unique_non_failed_episode_slot", idxs)

                # Pure English descriptions (no Devanagari leaked from series_bible_json)
                for prow in c2.execute("SELECT * FROM playlists ORDER BY playlist_id").fetchall():
                    self.assertFalse(has_devanagari(prow["title"]))
                    self.assertFalse(has_devanagari(prow["description"]))
                    self.assertGreaterEqual(len(prow["description"]), 15)
                    self.assertEqual(prow["privacy_status"], "public")

                # Retired epic_history.mp3 mapped cleanly -> heroic_history.mp3; NULL series_id -> General Stories
                v2 = c2.execute("SELECT * FROM videos WHERE video_id = 2").fetchone()
                self.assertEqual(v2["bgm_track"], "heroic_history.mp3")
                self.assertEqual(v2["visual_direction_version"], "v1_legacy_svg")
                v7 = c2.execute("SELECT v.*, p.title AS pl_title FROM videos v JOIN playlists p ON v.playlist_id = p.playlist_id WHERE v.video_id = 7").fetchone()
                self.assertEqual(v7["pl_title"], "General Stories")

                # history_id = 10 playlist_id backfilled cleanly
                h10 = c2.execute("SELECT video_id, playlist_id FROM publishing_history WHERE history_id = 10").fetchone()
                self.assertEqual(h10["video_id"], 4)
                self.assertEqual(h10["playlist_id"], "PLJIN83b2XMNc")

                # Historical audio_ledger preserved with video_id=NULL
                l1 = c2.execute("SELECT video_id, sha256_key FROM audio_ledger WHERE ledger_id = 1").fetchone()
                self.assertIsNone(l1["video_id"])
                self.assertEqual(l1["sha256_key"], "sha_abc")

                last_p, next_p = compute_pillar_rotation(c2, self.cfg["channel"]["pillars"])
                self.assertEqual(last_p, "Cosmic & Scientific Paradoxes")
                self.assertEqual(next_p, "Ancient Epics & Lore")
            finally:
                c2.close()

            ctx = cmd_context(tmp_root, self.cfg)
            self.assertEqual(ctx["schema_version"], 5)
            self.assertLessEqual(len(json.dumps(ctx, indent=2, ensure_ascii=False).encode("utf-8")), 10240)

    def test_lossless_v4_to_v5_migration_on_live_backup_snapshot(self) -> None:
        """If episodes.v4.backup.db exists locally, verify lossless migration of all 4 series, 6 videos, 12 history & 12 ledger rows."""
        v4_backup = REPO_ROOT / "archives" / "database" / "episodes.v4.backup.db"
        if not v4_backup.is_file():
            self.skipTest("episodes.v4.backup.db not present in workspace")

        with tempfile.TemporaryDirectory() as td:
            tmp_root = Path(td)
            shutil.copy2(REPO_ROOT / "config.yaml", tmp_root / "config.yaml")
            shutil.copytree(REPO_ROOT / "assets", tmp_root / "assets")
            shutil.copy2(v4_backup, tmp_root / "episodes.db")

            conn = connect_db(tmp_root / "episodes.db")
            try:
                self.assertTrue(migrate_database_schema(conn))
                self.assertTrue((tmp_root / "episodes.v4.backup.db").is_file())
                self.assertEqual(int(conn.execute("PRAGMA user_version").fetchone()[0]), 5)
                self.assertEqual(conn.execute("PRAGMA foreign_key_check").fetchall(), [])
                self.assertEqual(conn.execute("PRAGMA integrity_check").fetchone()[0], "ok")

                playlists = conn.execute("SELECT * FROM playlists ORDER BY playlist_id").fetchall()
                self.assertEqual([r["playlist_id"] for r in playlists], [1, 2, 3, 4])
                self.assertEqual(
                    [r["youtube_playlist_id"] for r in playlists],
                    ["PLH-P2bxD4o-I", "PLZpM1QZQbBWw", "PLfT89QTc7oLs", "PLJIN83b2XMNc"],
                )
                for pr in playlists:
                    self.assertFalse(has_devanagari(pr["title"]))
                    self.assertFalse(has_devanagari(pr["description"]))
                    self.assertEqual(pr["privacy_status"], "public")

                videos = conn.execute("SELECT * FROM videos ORDER BY video_id").fetchall()
                self.assertEqual([r["video_id"] for r in videos], [1, 2, 3, 4, 5, 6])
                self.assertEqual([r["visual_direction_version"] for r in videos[:2]], ["v1_legacy_svg", "v1_legacy_svg"])
                self.assertEqual([r["visual_direction_version"] for r in videos[2:]], ["v2_storycraft"] * 4)
                self.assertEqual(videos[1]["bgm_track"], "heroic_history.mp3")

                hist_cnt = conn.execute("SELECT COUNT(*) FROM publishing_history").fetchone()[0]
                self.assertEqual(hist_cnt, 12)
                h10 = conn.execute("SELECT video_id, playlist_id FROM publishing_history WHERE history_id = 10").fetchone()
                self.assertEqual((h10["video_id"], h10["playlist_id"]), (4, "PLJIN83b2XMNc"))

                ledger_cnt = conn.execute("SELECT COUNT(*) FROM audio_ledger").fetchone()[0]
                self.assertEqual(ledger_cnt, 12)
            finally:
                conn.close()

            ctx = cmd_context(tmp_root, self.cfg)
            self.assertEqual(ctx["schema_version"], 5)
            ctx_bytes = len(json.dumps(ctx, indent=2, ensure_ascii=False).encode("utf-8"))
            self.assertLessEqual(ctx_bytes, 10240)


if __name__ == "__main__":
    unittest.main()
