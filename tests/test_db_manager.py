#!/usr/bin/env python3
"""Comprehensive specification-compliance test suite for scripts/db_manager.py (Schema v5)."""

from __future__ import annotations

import importlib.util
import json
import os
import shutil
import psycopg
import subprocess
import sys
import tempfile
import unittest

import pytest
from pathlib import Path
from typing import Any

import yaml

REPO_ROOT = Path(__file__).resolve().parent.parent
DB_MANAGER = REPO_ROOT / "scripts" / "db_manager.py"
REAL_CONFIG = REPO_ROOT / "config.yaml"


def load_db_manager_module() -> Any:
    spec = importlib.util.spec_from_file_location("db_manager_mod", DB_MANAGER)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def make_valid_scenes(bespoke_stem: str, count: int = 7) -> list[dict[str, Any]]:
    scenes: list[dict[str, Any]] = []
    for idx in range(1, count + 1):
        if idx == 1:
            text = (
                "Cross this invisible cosmic boundary and the universe outside "
                "ages millions of years in a single heartbeat."
            )
            scenes.append(
                {
                    "scene_index": idx,
                    "narration_text": text,
                    "speaker_role": "narrator",
                    "emotion": "calm",
                    "transition_sfx": "sub_hit.wav",
                }
            )
        elif idx % 2 == 0:
            text = (
                "Gravity pulls harder on your feet than your head until "
                "every atom stretches into a blazing cosmic thread."
            )
            scenes.append(
                {
                    "scene_index": idx,
                    "narration_text": text,
                    "speaker_role": "narrator",
                    "emotion": "shock",
                    "transition_sfx": "whoosh_soft.wav",
                }
            )
        else:
            text = (
                "Inside that trapped region of space every path forward points "
                "straight toward the singularity at the center."
            )
            scenes.append(
                {
                    "scene_index": idx,
                    "narration_text": text,
                    "speaker_role": "narrator",
                    "emotion": "calm",
                    "transition_sfx": "tension_swell.wav",
                }
            )
    return scenes


def make_valid_video_plan(
    *,
    playlist_id: int | None = 1,
    create_new: bool = False,
    playlist_title: str = "Secrets of the Event Horizon",
    playlist_description: str | None = None,
    pillar: str = "Cosmic & Scientific Paradoxes",
    bgm_track: str = "cosmic_mystery.mp3",
    bespoke_stem: str = "s1_ep1_diagram",
    title: str = "Time Stops at the Event Horizon #Shorts",
) -> dict[str, Any]:
    playlist_obj: dict[str, Any] = {
        "create_new": create_new,
        "title": playlist_title,
    }
    if create_new:
        playlist_obj["description"] = (
            playlist_description
            or f"Self-contained Hindi Shorts exploring {playlist_title} and ancient insights."
        )
    else:
        playlist_obj["playlist_id"] = playlist_id

    return {
        "playlist": playlist_obj,
        "pillar": pillar,
        "tts_voice": "Viraj",
        "bgm_track": bgm_track,
        "bespoke_asset_path": f"canvas_prop:{bespoke_stem}",
        "youtube_title": title,
        "youtube_description": "Self-contained story exploring cosmic time dilation. #Space #Shorts",
        "summary": "Explores extreme gravitational time dilation near an event horizon.",
        "storyboard_ir": {
            "visual_direction_version": "v2_storycraft",
            "shots": [
                {
                    "atmosphere_mode": "cosmic_explainer",
                    "environment_preset": "observatory_cosmos",
                    "horizon_y": 1142,
                    "camera_move": "slow_push_in",
                    "transition_in": "fade" if idx == 0 else "cut",
                    "bgm_mood": "cosmic",
                    "props": (
                        [{"id": bespoke_stem, "kind": bespoke_stem, "mount": "sky", "x": 540.0, "y": 540.0}]
                        if idx == 0
                        else []
                    ),
                    "characters": [],
                }
                for idx in range(5)
            ],
        },
        "scenes": make_valid_scenes(bespoke_stem),
    }


@pytest.mark.usefixtures("postgres_state")
class TestDbManagerComplianceV5(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        shutil.copy2(REAL_CONFIG, self.root / "config.yaml")

        for rel in (
            "build/audio",
            "assets/audio/bgm",
            "assets/audio/sfx",
            "assets/characters",
            "assets/environments",
            "assets/props",
        ):
            (self.root / rel).mkdir(parents=True, exist_ok=True)

        (self.root / "assets/characters/sutradhar_narrator.json").write_text("{}", encoding="utf-8")
        (self.root / "assets/characters/shiva.json").write_text("{}", encoding="utf-8")
        (self.root / "assets/environments/observatory_cosmos.json").write_text("{}", encoding="utf-8")
        (self.root / "assets/props/brahmaloka_time_chakra.json").write_text("{}", encoding="utf-8")
        (self.root / "assets/audio/bgm/cosmic_mystery.mp3").write_bytes(b"")
        (self.root / "assets/audio/sfx/sub_hit.wav").write_bytes(b"")

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def run_cli(self, *args: str) -> subprocess.CompletedProcess[str]:
        env = {**os.environ, "SUTRADHAR_ROOT": str(self.root)}
        return subprocess.run(
            [sys.executable, str(DB_MANAGER), *args],
            capture_output=True,
            text=True,
            env=env,
            check=False,
        )

    def write_build_json(self, filename: str, payload: Any) -> None:
        p = self.root / "build" / filename
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")

    def update_config(self, mutator: Any) -> None:
        cfg_path = self.root / "config.yaml"
        cfg = yaml.safe_load(cfg_path.read_text(encoding="utf-8"))
        mutator(cfg)
        cfg_path.write_text(yaml.safe_dump(cfg, sort_keys=False), encoding="utf-8")

    def init_and_create_default_playlist(self) -> None:
        self.assertEqual(self.run_cli("--init").returncode, 0)
        res = self.run_cli(
            "--create-playlist",
            "--title",
            "Secrets of the Event Horizon",
            "--description",
            "Self-contained Hindi Shorts exploring cosmic time dilation and horizons.",
            "--pillar",
            "Cosmic & Scientific Paradoxes",
        )
        self.assertEqual(res.returncode, 0, res.stderr)

    # 1. CLI commands, malformed input, and stdout/stderr separation
    def test_01_cli_error_cases_and_stdout_stderr_separation(self) -> None:
        for bad_args in ((), ("--init", "--context"), ("--unknown",), ("--create-series",)):
            res = self.run_cli(*bad_args)
            self.assertNotEqual(res.returncode, 0)
            self.assertEqual(res.stdout.strip(), "")
            self.assertTrue(len(res.stderr.strip()) > 0)

        # Commands before --init fail cleanly to stderr
        for flag in ("--context", "--create-playlist", "--record-published", "--repair"):
            res = self.run_cli(flag)
            self.assertEqual(res.returncode, 1)
            self.assertEqual(res.stdout.strip(), "")
            self.assertIn("--init", res.stderr)

        # --init succeeds with Schema v5 JSON on stdout and empty stderr
        res = self.run_cli("--init")
        self.assertEqual(res.returncode, 0, res.stderr)
        self.assertEqual(res.stderr.strip(), "")
        init_out = json.loads(res.stdout)
        self.assertEqual(init_out["status"], "ok")
        self.assertEqual(init_out["schema_version"], 5)
        self.assertCountEqual(init_out["tables"], [
            "playlists", "videos", "publishing_history", "audio_ledger",
            "youtube_observed_state", "youtube_sync_history", "budget", "attempts",
        ])

        # Missing new_playlist.json when --create-playlist invoked without args
        res = self.run_cli("--create-playlist")
        self.assertEqual(res.returncode, 1)
        self.assertIn("new_playlist.json", res.stderr)

        # --title without --create-playlist rejected
        res_bad = self.run_cli("--context", "--title", "Foo")
        self.assertEqual(res_bad.returncode, 1)

    # 2. Invalid config.yaml handling
    def test_02_invalid_config_handling(self) -> None:
        self.assertEqual(self.run_cli("--init").returncode, 0)

        self.update_config(lambda c: c["channel"].__setitem__("audio_language", "es"))
        res = self.run_cli("--context")
        self.assertEqual(res.returncode, 1)
        self.assertIn("language lock violated", res.stderr)

        shutil.copy2(REAL_CONFIG, self.root / "config.yaml")
        self.update_config(lambda c: c["publishing"].__setitem__("upload_mode", "public_yolo"))
        res = self.run_cli("--context")
        self.assertEqual(res.returncode, 1)
        self.assertIn("upload_mode", res.stderr)

        shutil.copy2(REAL_CONFIG, self.root / "config.yaml")
        self.update_config(lambda c: c["playlists"].__setitem__("history_window", 0))
        res = self.run_cli("--context")
        self.assertEqual(res.returncode, 1)
        self.assertIn("history_window", res.stderr)

        (self.root / "config.yaml").unlink()
        res = self.run_cli("--context")
        self.assertEqual(res.returncode, 1)
        self.assertIn("Missing configuration file", res.stderr)

    # 3. PlaylistSelection validation & normalized duplicate protection
    def test_03_playlist_selection_and_normalized_collision(self) -> None:
        self.init_and_create_default_playlist()

        # Creating duplicate with Unicode dash/punctuation difference must fail
        dup_res = self.run_cli(
            "--create-playlist",
            "--title",
            "  secrets of the event horizon!! ",
            "--description",
            "Self-contained Hindi Shorts exploring cosmic horizons.",
        )
        self.assertEqual(dup_res.returncode, 1)
        self.assertIn("collides", dup_res.stderr)

        # Devanagari playlist title or description rejected
        dev_res = self.run_cli(
            "--create-playlist",
            "--title",
            "ब्रह्मांड रहस्य",
            "--description",
            "Self-contained Hindi Shorts exploring cosmos.",
        )
        self.assertEqual(dev_res.returncode, 1)
        self.assertIn("Devanagari", dev_res.stderr)

        # Creating a distinct playlist via build/new_playlist.json works
        self.write_build_json(
            "new_playlist.json",
            {
                "title": "Hidden History of Ancient India",
                "description": "Self-contained Hindi Shorts uncovering ancient Indian archaeology and metallurgy.",
                "default_pillar": "Hidden History",
            },
        )
        ok_res = self.run_cli("--create-playlist")
        self.assertEqual(ok_res.returncode, 0, ok_res.stderr)
        self.assertEqual(json.loads(ok_res.stdout)["playlist_id"], 2)

    # 4. Narration single source & clean canvas schema enforcement
    def test_04_narration_and_caption_consistency(self) -> None:
        self.init_and_create_default_playlist()

        ep = make_valid_video_plan()
        ep["scenes"][0]["caption_text"] = "Forbidden redundant caption."
        self.write_build_json("episode_plan.json", ep)
        self.write_build_json(
            "publish_result.json",
            {"video_id": "vid_cap_01", "playlist_id": "PL_CAP", "upload_status": "PUBLISHED"},
        )
        res = self.run_cli("--record-published")
        self.assertEqual(res.returncode, 1)
        self.assertIn("Extra inputs are not permitted", res.stderr)

        del ep["scenes"][0]["caption_text"]
        ep["scenes"][0]["pause_after_ms"] = 250
        ep["scenes"][0]["emphasis_word"] = "boundary"
        self.write_build_json("episode_plan.json", ep)
        res = self.run_cli("--record-published")
        self.assertEqual(res.returncode, 0, res.stderr)
        out = json.loads(res.stdout)
        self.assertEqual(out["video_id"], 1)
        self.assertEqual(out["playlist_id"], 1)

    # 5. Publishing safety & private_review lock enforcement
    def test_05_publishing_safety_private_review_lock(self) -> None:
        self.init_and_create_default_playlist()
        ep = make_valid_video_plan()
        self.write_build_json("episode_plan.json", ep)

        self.update_config(
            lambda c: c["publishing"].update({"upload_mode": "private_review", "allow_public_or_scheduled": False})
        )
        forbidden_payloads = [
            {"video_id": "vid_pub_01", "playlist_id": "PL_LOCK", "upload_status": "PUBLISHED", "scheduled_publish_at": None},
            {"video_id": "vid_pub_02", "playlist_id": "PL_LOCK", "upload_status": "PRIVATE_REVIEW", "scheduled_publish_at": "2026-11-25T13:00:00Z"},
            {"video_id": "vid_pub_03", "playlist_id": "PL_LOCK", "upload_status": "PRIVATE_REVIEW", "upload_mode": "scheduled"},
            {"video_id": "vid_pub_04", "playlist_id": "PL_LOCK", "upload_status": "PRIVATE_REVIEW", "privacy_status": "public"},
            {"video_id": "vid_pub_05", "playlist_id": "PL_LOCK", "upload_status": "PRIVATE_REVIEW", "publishAt": "2026-11-25T13:00:00Z"},
            {"video_id": None, "playlist_id": "PL_LOCK", "upload_status": "FAILED", "scheduled_publish_at": "2026-11-25T13:00:00Z"},
        ]

        for idx, payload in enumerate(forbidden_payloads):
            self.write_build_json("publish_result.json", payload)
            res = self.run_cli("--record-published")
            self.assertEqual(res.returncode, 1, f"Payload #{idx} bypassed safety lock: {payload}")
            self.assertIn("publish_result.json validation failed", res.stderr)

        # Valid PRIVATE_REVIEW succeeds
        self.write_build_json(
            "publish_result.json",
            {
                "video_id": "vid_priv_01",
                "playlist_id": "PL_LOCK",
                "upload_status": "PRIVATE_REVIEW",
                "upload_mode": "private_review",
                "privacy_status": "private",
                "scheduled_publish_at": None,
            },
        )
        res = self.run_cli("--record-published")
        self.assertEqual(res.returncode, 0, res.stderr)
        self.assertEqual(json.loads(res.stdout)["video_status"], "PRIVATE_REVIEW")

        # When upload_mode='scheduled' AND allow_public_or_scheduled=True -> PUBLISHED succeeds
        self.update_config(
            lambda c: c["publishing"].update({"upload_mode": "scheduled", "allow_public_or_scheduled": True})
        )
        ep2 = make_valid_video_plan(bespoke_stem="s1_ep2_diagram")
        self.write_build_json("episode_plan.json", ep2)
        self.write_build_json(
            "publish_result.json",
            {
                "video_id": "vid_sched_02",
                "playlist_id": "PL_LOCK",
                "upload_status": "PUBLISHED",
                "upload_mode": "scheduled",
                "privacy_status": "private",
                "scheduled_publish_at": "2026-11-25T13:00:00Z",
            },
        )
        res = self.run_cli("--record-published")
        self.assertEqual(res.returncode, 0, res.stderr)
        self.assertEqual(json.loads(res.stdout)["video_status"], "PUBLISHED")

    # 6. UPLOADED checkpoint, idempotent --record-published & audio_ledger.video_id linkage
    def test_06_uploaded_checkpoint_idempotent_recovery_and_ledger_linkage(self) -> None:
        self.init_and_create_default_playlist()
        mod = load_db_manager_module()
        cfg = mod.load_config(self.root)

        # Seed audio_ledger rows with video_id=NULL and write audio_manifest.json audio_ledger_ids
        conn = mod.connect_db(mod.database_url(self.root))
        try:
            with mod.write_transaction(conn) as cur:
                cur.execute(
                    "INSERT INTO audio_ledger (video_id, scene_index, sha256_key, billed_chars, cache_hit) VALUES (NULL, 1, 'k1', 120, 0), (NULL, 2, 'k2', 110, 0)"
                )
            ledger_ids = [r["ledger_id"] for r in conn.execute("SELECT ledger_id FROM audio_ledger ORDER BY ledger_id").fetchall()]
        finally:
            conn.close()
        self.write_build_json("audio/audio_manifest.json", {"audio_ledger_ids": ledger_ids})

        ep_dict = make_valid_video_plan()
        ep_model = mod.EpisodePlan.model_validate(ep_dict, context={"config": cfg})

        # Step 2 checkpoint writes status='UPLOADED' and VIDEO_UPLOADED history
        chk = mod.checkpoint_uploaded_video(
            self.root,
            cfg,
            ep_plan=ep_model,
            youtube_video_id="yt_vid_chk_01",
            local_playlist_id=1,
        )
        self.assertEqual(chk["video_status"], "UPLOADED")
        self.assertEqual(chk["audio_ledger_linked"], 2)

        # Simulate an upload checkpoint with an earlier prompt count.
        conn = mod.connect_db(mod.database_url(self.root))
        try:
            with mod.write_transaction(conn) as cur:
                cur.execute("UPDATE videos SET tts_billed_chars = 1234 WHERE video_id = 1")
        finally:
            conn.close()

        # Promote via --record-published -> idempotent update of SAME video_id row + no duplicate videos
        self.write_build_json("episode_plan.json", ep_dict)
        self.write_build_json(
            "publish_result.json",
            {
                "video_id": "yt_vid_chk_01",
                "playlist_id": "PL_CHK_01",
                "upload_status": "PUBLISHED",
                "privacy_status": "public",
            },
        )
        res1 = self.run_cli("--record-published")
        self.assertEqual(res1.returncode, 0, res1.stderr)
        out1 = json.loads(res1.stdout)
        self.assertEqual(out1["video_id"], 1)
        self.assertEqual(out1["video_status"], "PUBLISHED")

        # Calling --record-published a second time must be 100% idempotent
        res2 = self.run_cli("--record-published")
        self.assertEqual(res2.returncode, 0, res2.stderr)
        out2 = json.loads(res2.stdout)
        self.assertEqual(out2["video_id"], 1)

        conn = mod.connect_db(mod.database_url(self.root))
        try:
            self.assertEqual(conn.execute("SELECT COUNT(*) AS count FROM videos").fetchone()["count"], 1)
            self.assertEqual(conn.execute("SELECT status FROM videos WHERE video_id = 1").fetchone()["status"], "PUBLISHED")
            self.assertEqual(conn.execute("SELECT tts_billed_chars FROM videos WHERE video_id = 1").fetchone()["tts_billed_chars"], 1234)
            # History has VIDEO_UPLOADED + single PUBLISHED (not duplicated on second call)
            acts = [r["action"] for r in conn.execute("SELECT action FROM publishing_history ORDER BY history_id").fetchall()]
            self.assertEqual(acts, ["VIDEO_UPLOADED", "PUBLISHED"])
            # All audio_ledger rows linked to video_id=1
            linked_vids = [r["video_id"] for r in conn.execute("SELECT video_id FROM audio_ledger ORDER BY ledger_id").fetchall()]
            self.assertEqual(linked_vids, [1, 1])
        finally:
            conn.close()

    # 7. Granular field, voice, BGM/SFX, rig, visual-mode, title & ISO timestamp validators
    def test_07_field_and_visual_mode_validators(self) -> None:
        self.init_and_create_default_playlist()
        self.write_build_json(
            "publish_result.json",
            {"video_id": "vid_val", "playlist_id": "PL_VAL", "upload_status": "PUBLISHED"},
        )

        def assert_ep_rejected(mutator: Any, expected_msg: str) -> None:
            ep = make_valid_video_plan()
            mutator(ep)
            self.write_build_json("episode_plan.json", ep)
            r = self.run_cli("--record-published")
            self.assertEqual(r.returncode, 1, f"Expected failure containing '{expected_msg}'")
            self.assertIn(expected_msg, r.stderr)

        assert_ep_rejected(lambda e: e.__setitem__("tts_voice", "am_fenrir:0.25+bm_george:0.25"), "Invalid voice ID")
        assert_ep_rejected(lambda e: e.__setitem__("bgm_track", "unlisted_track.mp3"), "not in configured BGM tracks")
        assert_ep_rejected(lambda e: e["scenes"][0].__setitem__("transition_sfx", "laser.wav"), "sfx_tracks")
        assert_ep_rejected(lambda e: e.__setitem__("scenes", e["scenes"][:4]), "scenes count")
        assert_ep_rejected(lambda e: e["scenes"][2].__setitem__("scene_index", 9), "strictly sequential")
        assert_ep_rejected(lambda e: e["scenes"][1].__setitem__("speaker_role", "character_dialogue"), "primary_character")
        assert_ep_rejected(lambda e: e["scenes"][1].__setitem__("visual_mode", "character_drama"), "Extra inputs are not permitted")
        assert_ep_rejected(lambda e: e["scenes"][0].__setitem__("primary_character", "bad_rig.svg"), "lowercase slug")
        assert_ep_rejected(lambda e: e.__setitem__("youtube_title", "A" * 101), "100")
        assert_ep_rejected(lambda e: e.__setitem__("youtube_title", "Black <Hole> Mystery #Shorts"), "'<' or '>'")
        assert_ep_rejected(lambda e: e.__setitem__("bespoke_asset_path", "environment:s1_ep1_diagram"), "environment_preset")
        assert_ep_rejected(lambda e: e["storyboard_ir"].__setitem__("shots", []), "non-empty storyboard_ir.shots")

        # Naive ISO-8601 timestamp rejected
        self.update_config(lambda c: c["publishing"].update({"upload_mode": "scheduled", "allow_public_or_scheduled": True}))
        self.write_build_json("episode_plan.json", make_valid_video_plan())
        self.write_build_json(
            "publish_result.json",
            {"video_id": "vid_ts", "playlist_id": "PL_VAL", "upload_status": "PUBLISHED", "scheduled_publish_at": "2026-11-25T13:00:00"},
        )
        res = self.run_cli("--record-published")
        self.assertEqual(res.returncode, 1)
        self.assertIn("explicit timezone", res.stderr)

    # 8. Transaction rollback on playlist mismatch & bespoke asset protection
    def test_08_transaction_rollback_and_bespoke_asset_protection(self) -> None:
        self.init_and_create_default_playlist()

        ep1 = make_valid_video_plan(bespoke_stem="s1_ep1_diagram")
        self.write_build_json("episode_plan.json", ep1)
        self.write_build_json(
            "publish_result.json",
            {"video_id": "vid_unique_001", "playlist_id": "PL_REAL", "upload_status": "PUBLISHED"},
        )
        self.assertEqual(self.run_cli("--record-published").returncode, 0)

        # Playlist mismatch on second video targeting playlist_id=1 must fail and leave 1 video
        ep2 = make_valid_video_plan(bespoke_stem="s1_ep2_diagram")
        self.write_build_json("episode_plan.json", ep2)
        self.write_build_json(
            "publish_result.json",
            {"video_id": "vid_unique_002", "playlist_id": "PL_WRONG", "upload_status": "PUBLISHED"},
        )
        res = self.run_cli("--record-published")
        self.assertEqual(res.returncode, 1)
        self.assertIn("Playlist mismatch", res.stderr)

        # Reusing Part 1's bespoke_asset_path on a different youtube_video_id must be rejected
        ep_dup = make_valid_video_plan(bespoke_stem="s1_ep1_diagram")
        self.write_build_json("episode_plan.json", ep_dup)
        self.write_build_json(
            "publish_result.json",
            {"video_id": "vid_unique_003", "playlist_id": "PL_REAL", "upload_status": "PUBLISHED"},
        )
        res_dup = self.run_cli("--record-published")
        self.assertEqual(res_dup.returncode, 1)
        self.assertIn("was already used", res_dup.stderr)

    # 9. PostgreSQL state constraints & foreign keys
    def test_09_database_constraints_and_foreign_keys(self) -> None:
        self.init_and_create_default_playlist()
        mod = load_db_manager_module()
        conn = mod.connect_db(mod.database_url(self.root))
        try:

            # Foreign key violation: video referencing non-existent playlist_id=999
            with self.assertRaises(psycopg.IntegrityError):
                conn.execute(
                    """
                    INSERT INTO videos (
                        playlist_id, pillar, youtube_title, summary, bespoke_asset_path,
                        bgm_track, script_json, youtube_video_id, status
                    ) VALUES (999, 'Hidden History', 'T', 'S', 'canvas_prop:x', 'heroic_history.mp3', '{}', 'v999', 'PUBLISHED')
                    """
                )

            # Case-insensitive unique playlist title
            with self.assertRaises(psycopg.IntegrityError):
                conn.execute(
                    """
                    INSERT INTO playlists (title, description, default_pillar)
                    VALUES ('SECRETS OF THE EVENT HORIZON', 'English description long enough.', 'Hidden History')
                    """
                )

            # ON DELETE RESTRICT prevents deleting a playlist with videos
            conn.execute(
                """
                INSERT INTO videos (
                    playlist_id, pillar, youtube_title, summary, bespoke_asset_path,
                    bgm_track, script_json, youtube_video_id, status
                ) VALUES (1, 'Cosmic & Scientific Paradoxes', 'T1', 'S1', 'canvas_prop:a', 'cosmic_mystery.mp3', '{}', 'v1', 'PUBLISHED')
                """
            )
            with self.assertRaises(psycopg.IntegrityError):
                conn.execute("DELETE FROM playlists WHERE playlist_id = 1")
        finally:
            conn.close()

    # 10. Automatic inline playlist creation + pillar rotation + compact <= 10 KiB --context
    def test_10_inline_new_playlist_pillar_rotation_and_compact_context(self) -> None:
        self.assertEqual(self.run_cli("--init").returncode, 0)

        # Video 1 creates Playlist 1 inline via create_new=True
        v1 = make_valid_video_plan(
            create_new=True,
            playlist_title="Cosmic Legends",
            playlist_description="Self-contained Hindi Shorts exploring cosmic legends and astronomy.",
            pillar="Ancient Epics & Lore",
            bgm_track="cosmic_mystery.mp3",
            bespoke_stem="v1_diagram",
            title="Video One #Shorts",
        )
        self.write_build_json("episode_plan.json", v1)
        self.write_build_json(
            "publish_result.json",
            {"video_id": "yt_v1", "playlist_id": "PL_AUTO_1", "upload_status": "PUBLISHED"},
        )
        res1 = self.run_cli("--record-published")
        self.assertEqual(res1.returncode, 0, res1.stderr)
        self.assertEqual(json.loads(res1.stdout)["playlist_id"], 1)

        # Video 2 joins Playlist 1 with a DIFFERENT pillar cleanly (no pillar lock!)
        v2 = make_valid_video_plan(
            create_new=False,
            playlist_id=1,
            playlist_title="Cosmic Legends",
            pillar="Hidden History",
            bgm_track="cosmic_mystery.mp3",
            bespoke_stem="v2_diagram",
            title="Video Two #Shorts",
        )
        self.write_build_json("episode_plan.json", v2)
        self.write_build_json(
            "publish_result.json",
            {"video_id": "yt_v2", "playlist_id": "PL_AUTO_1", "upload_status": "PUBLISHED"},
        )
        res2 = self.run_cli("--record-published")
        self.assertEqual(res2.returncode, 0, res2.stderr)

        ctx_res = self.run_cli("--context")
        self.assertEqual(ctx_res.returncode, 0, ctx_res.stderr)
        self.assertLessEqual(len(ctx_res.stdout.encode("utf-8")), 10240)
        ctx = json.loads(ctx_res.stdout)

        self.assertEqual(ctx["schema_version"], 5)
        self.assertEqual(ctx["last_completed_pillar"], "Hidden History")
        self.assertEqual(ctx["next_pillar"], "Cosmic & Scientific Paradoxes")
        self.assertEqual(len(ctx["playlists"]), 1)
        self.assertEqual(ctx["playlists"][0]["video_count"], 2)
        self.assertEqual(len(ctx["covered_topics"]), 2)
        self.assertEqual(ctx["covered_topics"][0]["youtube_title"], "Video Two #Shorts")
        self.assertEqual(ctx["previous_bespoke_assets"], ["canvas_prop:v1_diagram", "canvas_prop:v2_diagram"])
        self.assertIn("story_characters", ctx["available_rigs"])
        self.assertIn("optional_host", ctx["available_rigs"])
        self.assertNotIn("sutradhar_narrator", ctx["available_rigs"]["story_characters"])
        self.assertIn("sutradhar_narrator", ctx["available_rigs"]["optional_host"])

    # 11. Flexible scene count (5..15), StoryArc, StoryResearch & universal anti-cliffhanger
    def test_11_scene_counts_story_arc_research_and_universal_anti_cliffhanger(self) -> None:
        mod = load_db_manager_module()
        cfg = mod.load_config(self.root)
        self.assertEqual(self.run_cli("--init").returncode, 0)

        plan = make_valid_video_plan(
            create_new=True,
            playlist_title="Mythic Chronicles",
            bespoke_stem="story_arc_diag",
        )
        plan["scenes"] = make_valid_scenes("story_arc_diag", count=8)
        plan["story_arc"] = {
            "arc_title": "The Humbling of Ravana",
            "premise": "Ravana imprisons planetary deities beneath his throne.",
            "central_conflict": "Shani refuses submission to mortal tyranny.",
            "resolution": "Shani's gaze seals Lanka's doom in complete cosmic justice.",
            "narrative_structure": "eight_phase_complete_arc",
            "climax_scene_index": 6,
            "resolution_scene_index": 7,
            "phases": [
                {"phase_index": 1, "phase_name": "Hook", "narrative_goal": "Opening mystery.", "scenes": [1]},
                {"phase_index": 2, "phase_name": "Resolution", "narrative_goal": "Karma settled.", "scenes": [7, 8]},
            ],
            "thematic_lesson": "No monarch's crown escapes karma.",
        }
        plan["story_research"] = {
            "source_tradition": "Skanda Purana, Kashi Khanda 32",
            "canonical_story_summary": "Ravana subjugated the Navagrahas until Shani reversed his gaze.",
            "key_verified_facts": ["Ravana imprisoned Navagrahas during Meghanada's birth"],
            "source_references": ["Skanda Purana Vol. 4"],
        }

        validated = mod.EpisodePlan.model_validate(plan, context={"config": cfg})
        self.assertEqual(len(validated.scenes), 8)
        self.assertEqual(validated.story_arc.climax_scene_index, 6)

        # Universal anti-cliffhanger check rejects Part 2 hooks
        bad_cliff = json.loads(json.dumps(plan))
        bad_cliff["scenes"][-1]["narration_text"] = "Will cosmic order hold? Find out in part 2 next time."
        with self.assertRaises(ValueError) as ctx_cliff:
            mod.EpisodePlan.model_validate(bad_cliff, context={"config": cfg})
        self.assertIn("story completeness violation", str(ctx_cliff.exception).lower())

        # Record with StoryResearch and read back from videos table
        self.write_build_json("episode_plan.json", plan)
        self.write_build_json(
            "publish_result.json",
            {"video_id": "vid_res_1", "playlist_id": "PL_MYTH", "upload_status": "PUBLISHED"},
        )
        self.assertEqual(self.run_cli("--record-published").returncode, 0)
        conn = mod.connect_db(mod.database_url(self.root))
        try:
            row = conn.execute("SELECT research_sources_json FROM videos WHERE video_id = 1").fetchone()
            saved = json.loads(row["research_sources_json"])
            self.assertEqual(saved["source_tradition"], "Skanda Purana, Kashi Khanda 32")
        finally:
            conn.close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
