#!/usr/bin/env python3
"""Unit, integration, and cross-document consistency tests (`sutradhar.publishing`)."""

from __future__ import annotations

import io
import json
import os
import re
import shutil
import sys
import tempfile
import unittest

import pytest
from pathlib import Path
from unittest.mock import MagicMock, patch

from PIL import Image, ImageDraw

REPO_ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = REPO_ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import db_manager  # noqa: E402
import publish_youtube  # noqa: E402
from sutradhar.publishing import (  # noqa: E402
    MetadataPolicyError,
    PlaylistResolutionError,
    ThumbnailValidationError,
    build_video_metadata,
    list_channel_playlists_paginated,
    publish_episode,
    resolve_or_create_playlist,
    sync_playlists,
    update_thumbnail_only,
    validate_2x3_crop_bounds,
    validate_english_metadata,
    validate_english_playlist_title,
    verify_live_channel_state,
    verify_live_sardefault_parity,
)


def _make_jpeg_bytes(size: tuple[int, int] = (1080, 1920), *, variant: str = "hero") -> bytes:
    im = Image.new("RGB", size, (14, 22, 56) if variant == "hero" else (210, 220, 200))
    draw = ImageDraw.Draw(im)
    w, h = size
    if variant == "hero":
        draw.rectangle([80, 240, w - 80, 620], fill=(246, 196, 83))
        draw.ellipse([w // 2 - 220, 820, w // 2 + 220, 1260], fill=(255, 244, 210))
        draw.rectangle([0, h - 420, w, h], fill=(92, 46, 26))
    elif variant == "alt":
        draw.rectangle([0, 0, w, h // 2], fill=(25, 115, 105))
        draw.polygon([(120, 1450), (960, 1450), (540, 380)], fill=(195, 65, 70))
    buf = io.BytesIO()
    im.save(buf, format="JPEG", quality=92)
    return buf.getvalue()


def _make_v2_episode_plan(*, create_new: bool = False, playlist_id: int | None = 1) -> dict:
    return {
        "playlist": (
            {
                "create_new": True,
                "playlist_id": None,
                "title": "Hidden History of Ancient India",
                "description": "Self-contained Hindi Shorts exploring overlooked turning points in ancient Indian history.",
            }
            if create_new
            else {
                "create_new": False,
                "playlist_id": playlist_id,
                "title": "Hidden History of Ancient India",
            }
        ),
        "tts_voice": "uuyFQegRan8rpIQCGu9K",
        "bgm_track": "heroic_history.mp3",
        "bespoke_asset_path": "canvas_prop:meru_route_scroll",
        "youtube_title": "How Ancient Indian Astronomers Mapped the Sky #Shorts",
        "youtube_description": (
            "Discover how ancient Indian observatories and astronomical manuals computed cosmic cycles "
            "with remarkable precision."
        ),
        "youtube_tags": [
            "Shorts",
            "Sutradhar",
            "Sutradhar Chronicles",
            "Ancient India",
            "Indian History",
            "Hidden History",
            "Vedic Astronomy",
            "Surya Siddhanta",
            "Nalanda",
            "Indian Science",
            "Cosmic Time",
        ],
        "summary": "A concise exploration of ancient Indian astronomical calculation and heritage.",
        "language": "hi",
        "audio_language": "hi",
        "caption_language": "hi",
        "metadata_language": "en",
        "thumbnail_language": "en",
        "target_duration_sec": 48.0,
        "story_research": {
            "source_tradition": "Aryabhatiya & Surya Siddhanta",
            "canonical_story_summary": "Classical Indian astronomical texts record planetary cycles and sidereal calculations.",
            "key_verified_facts": ["Aryabhatiya Golapada describes celestial sphere geometry."],
            "source_references": ["Aryabhatiya — Golapada", "Surya Siddhanta — Chapter 1"],
        },
        "thumbnail_spec": {
            "pill": "HIDDEN HISTORY",
            "headline_line1": "ANCIENT SKY",
            "headline_line2": "OBSERVATORY",
            "sub_pill": "VEDIC ASTRONOMY",
            "font_weight": 800,
            "theme": "nalanda_archival",
        },
        "storyboard_ir": {
            "visual_direction_version": "v2_storycraft",
            "width": 1080,
            "height": 1920,
            "fps": 30,
            "horizon_y": 1142,
            "scenes": [
                {
                    "atmosphere_mode": "archival",
                    "environment_preset": "nalanda_archival",
                    "horizon_y": 1142,
                    "camera_move": "slow_push_in",
                    "transition_in": "fade",
                    "bgm_mood": "epic",
                    "props": [{"id": "meru_route_scroll", "kind": "meru_route_scroll", "mount": "table", "x": 540}],
                    "characters": [{"id": "ancient_scholar", "role": "scholar", "x": 420, "surface_type": "floor", "pose": "gesture", "expr": "determined"}],
                }
                for _ in range(5)
            ],
        },
        "scenes": [
            {
                "scene_index": i,
                "narration_text": f"[slowly, solemn, deep] प्राचीन भारत के खगोलशास्त्र में ब्रह्माण्ड का अद्भुत गणित छिपा था भाग {i}।",
                "emotion": "calm",
                "speaker_role": "narrator",
            }
            for i in range(1, 6)
        ],
    }


from sutradhar.release_artifacts import release_fingerprints


class TestPhase5Publishing(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp_dir = Path(tempfile.mkdtemp(prefix="sutradhar_p5_test_"))
        self.build_dir = self.tmp_dir / "build"
        self.output_dir = self.build_dir / "output"
        self.publish_dir = self.build_dir / "publish"
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.publish_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy2(REPO_ROOT / "config.yaml", self.tmp_dir / "config.yaml")
        self.cfg = db_manager.load_config(self.tmp_dir)

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp_dir, ignore_errors=True)

    # ------------------------------------------------------------------
    # 1. Thumbnail Verifier & 2:3 Crop Bounds
    # ------------------------------------------------------------------

    def test_01_thumbnail_2x3_crop_and_sardefault_ep3_boundary(self) -> None:
        thumb_path = self.build_dir / "thumbnail.jpg"
        crop_path = self.build_dir / "thumbnail_2x3_crop.jpg"
        hero_bytes = _make_jpeg_bytes((1080, 1920), variant="hero")
        thumb_path.write_bytes(hero_bytes)

        with Image.open(thumb_path) as im:
            im.crop((0, 150, 1080, 1770)).save(crop_path, format="JPEG", quality=92)

        crop_info = validate_2x3_crop_bounds(thumb_path, crop_path=crop_path)
        self.assertEqual(crop_info["crop_size"], [1080, 1620])
        self.assertTrue(crop_info["crop_file_verified"])

        # Wrong crop size must fail closed
        wrong_crop = self.build_dir / "bad_crop.jpg"
        wrong_crop.write_bytes(_make_jpeg_bytes((1080, 1920), variant="hero"))
        with self.assertRaises(ThumbnailValidationError):
            validate_2x3_crop_bounds(thumb_path, crop_path=wrong_crop)

        # v1_legacy_svg historical baselines are exempt from sardefault.jpg enforcement
        ep2_item = {"id": "hcKmhzjQkz4", "snippet": {"thumbnails": {}}, "contentDetails": {"hasCustomThumbnail": False}}
        res_ep2 = verify_live_sardefault_parity(ep2_item, thumb_path, visual_direction_version="v1_legacy_svg")
        self.assertFalse(res_ep2["enforced"])
        self.assertTrue(res_ep2["legacy_baseline"])
        self.assertTrue(res_ep2["passed"])

        # v2_storycraft requires live 1080x1920 sardefault.jpg matching MAE <= 12 & dhash <= 16
        ep3_missing = {"id": "ep3_vid", "snippet": {"thumbnails": {"maxres": {"url": "https://x/m.jpg"}}}, "contentDetails": {"hasCustomThumbnail": True}}
        res_missing = verify_live_sardefault_parity(ep3_missing, thumb_path, visual_direction_version="v2_storycraft")
        self.assertTrue(res_missing["enforced"])
        self.assertFalse(res_missing["passed"])

        ep3_ok = {
            "id": "ep3_vid",
            "snippet": {"thumbnails": {"shortsAspectRatio": {"url": "https://i.ytimg.com/vi/ep3_vid/sardefault.jpg"}}},
            "contentDetails": {"hasCustomThumbnail": True},
        }
        res_ok = verify_live_sardefault_parity(
            ep3_ok,
            thumb_path,
            visual_direction_version="v2_storycraft",
            fetch_url_fn=lambda _u: (200, hero_bytes),
        )
        self.assertTrue(res_ok["passed"])
        self.assertLessEqual(res_ok["similarity"]["mae"], 12.0)

        # Mismatched CDN image fails closed
        alt_bytes = _make_jpeg_bytes((1080, 1920), variant="alt")
        res_bad = verify_live_sardefault_parity(
            ep3_ok,
            thumb_path,
            visual_direction_version="v2_storycraft",
            fetch_url_fn=lambda _u: (200, alt_bytes),
        )
        self.assertFalse(res_bad["passed"])

    # ------------------------------------------------------------------
    # 2. Metadata Policy & Paginated Playlist Resolution
    # ------------------------------------------------------------------

    def test_02_metadata_policy_bilingual_guards_and_paginated_playlists(self) -> None:
        plan = _make_v2_episode_plan()
        meta = build_video_metadata(plan, self.cfg, strict_v2=True)
        self.assertEqual(meta["defaultLanguage"], "en")
        self.assertEqual(meta["defaultAudioLanguage"], "hi")
        self.assertEqual(meta["categoryId"], "27")
        self.assertIn("--- Traditional Sources & References ---", meta["description"])
        self.assertTrue(10 <= len(meta["tags"]) <= 15)

        # Devanagari in title/description/tags/playlist must raise MetadataPolicyError
        with self.assertRaises(MetadataPolicyError):
            validate_english_metadata("जब रावण #Shorts", "English description text", ["a"] * 10)
        with self.assertRaises(MetadataPolicyError):
            validate_english_metadata("Valid Title #Shorts", "Devanagari वर्णन leaked", ["a"] * 10)
        with self.assertRaises(MetadataPolicyError):
            validate_english_metadata("Valid Title #Shorts", "English description text", ["Shorts"] * 9 + ["शिव"])
        with self.assertRaises(MetadataPolicyError):
            validate_english_metadata("Missing Hashtag", "English description text", [f"tag{i}" for i in range(10)])
        with self.assertRaises(MetadataPolicyError):
            validate_english_metadata("Valid Title #Shorts", "English description text", ["only_one"])
        with self.assertRaises(MetadataPolicyError):
            validate_english_playlist_title("शनि कथा")

        # Paginated playlists.list across 2 pages finds normalized title match on page 2 and never downgrades public privacy
        yt = MagicMock()
        yt.playlists().list().execute.side_effect = [
            {"items": [{"id": "PL_1", "snippet": {"title": "Other Series", "defaultLanguage": "en"}, "status": {"privacyStatus": "public"}}], "nextPageToken": "PAGE_2"},
            {"items": [{"id": "PL_2", "snippet": {"title": "Hidden History of Ancient India", "defaultLanguage": "en", "description": "Self-contained Hindi Shorts exploring overlooked turning points in ancient Indian history."}, "status": {"privacyStatus": "public"}}]},
        ]
        found_all = list_channel_playlists_paginated(yt)
        self.assertEqual(len(found_all), 2)

        yt.playlists().list().execute.side_effect = [
            {"items": [{"id": "PL_1", "snippet": {"title": "Other Series", "defaultLanguage": "en"}, "status": {"privacyStatus": "public"}}], "nextPageToken": "PAGE_2"},
            {"items": [{"id": "PL_2", "snippet": {"title": "Hidden History — Ancient India!", "defaultLanguage": "en", "description": "Self-contained Hindi Shorts exploring ancient Indian history."}, "status": {"privacyStatus": "public"}}]},
        ]
        pl_res = resolve_or_create_playlist(
            yt,
            title="hidden history - ancient india",
            description="Self-contained Hindi Shorts exploring ancient Indian history.",
            playlist_privacy="private",
            auto_create=False,
        )
        self.assertEqual(pl_res["playlist_id"], "PL_2")
        self.assertEqual(pl_res["privacy_status"], "public")
        self.assertTrue(pl_res["adopted"])

        # Fail closed when playlist lookup fails
        yt_err = MagicMock()
        yt_err.playlists().list().execute.side_effect = RuntimeError("network timeout")
        with self.assertRaises(PlaylistResolutionError):
            resolve_or_create_playlist(yt_err, title="Hidden History of Ancient India")

    # ------------------------------------------------------------------
    # 3. Atomic --publish + Rollback Safety + Maintenance Flags
    # ------------------------------------------------------------------

    def _seed_v2_build_and_db(self, *, plan: dict | None = None) -> tuple[dict, bytes]:
        db_manager.cmd_init(self.tmp_dir, self.cfg)
        conn = db_manager.connect_db(db_manager.database_url(self.tmp_dir))
        try:
            with db_manager.write_transaction(conn) as cur:
                cur.execute(
                    """
                    INSERT INTO playlists (
                        title, description, privacy_status, status
                    ) VALUES (%s, %s, 'public', 'ACTIVE')
                    """,
                    (
                        "Hidden History of Ancient India",
                        "Self-contained Hindi Shorts exploring overlooked turning points in ancient Indian history.",
                    ),
                )
                cur.execute(
                    """
                    INSERT INTO audio_ledger (
                        video_id, scene_index, sha256_key, billed_chars, model_id, voice_id, cache_hit
                    ) VALUES (NULL, 1, 'hash_seed_1', 88, 'eleven_v4', 'uuyFQegRan8rpIQCGu9K', 0)
                    RETURNING ledger_id
                    """
                )
                self._seeded_ledger_id = int(cur.fetchone()["ledger_id"])
        finally:
            conn.close()

        audio_dir = self.build_dir / "audio"
        audio_dir.mkdir(parents=True, exist_ok=True)
        (audio_dir / "audio_manifest.json").write_text(
            json.dumps({"audio_ledger_ids": [self._seeded_ledger_id]}, indent=2),
            encoding="utf-8",
        )

        ep_plan = plan or _make_v2_episode_plan()
        (self.build_dir / "episode_plan.json").write_text(json.dumps(ep_plan, ensure_ascii=False), encoding="utf-8")
        (self.output_dir / "final_short.mp4").write_bytes(b"\x00\x00\x00\x20ftypisom" + b"\x00" * 4096)

        hero_bytes = _make_jpeg_bytes((1080, 1920), variant="hero")
        thumb_path = self.output_dir / "thumbnail.jpg"
        thumb_path.write_bytes(hero_bytes)
        with Image.open(thumb_path) as im:
            im.crop((0, 150, 1080, 1770)).save(self.output_dir / "thumbnail_2x3_crop.jpg", format="JPEG", quality=92)

        (self.output_dir / "qa_report.json").write_text(
            json.dumps(
                {
                    "passed": True,
                    "artifact_sha256": release_fingerprints(self.build_dir),
                    "mp4_gate": {"duration_sec": 48.0},
                    "motion_and_look_gate": {"kinocut": {"dark_score": 92.5, "static_fraction": 0.04}},
                }
            ),
            encoding="utf-8",
        )
        return ep_plan, hero_bytes

    @pytest.mark.usefixtures("postgres_state")
    def test_03_atomic_publish_commits_videos_playlists_and_audio_ledger(self) -> None:
        ep_plan, hero_bytes = self._seed_v2_build_and_db()
        desc_expected = publish_youtube.format_description_with_citations(
            ep_plan["youtube_description"], ep_plan["story_research"]
        )

        mock_yt = MagicMock()
        mock_yt.videos().insert().next_chunk.return_value = (None, {"id": "vid_p5_ok"})
        mock_yt.playlists().list().execute.return_value = {"items": []}
        mock_yt.playlists().insert().execute.return_value = {"id": "PL_P5_NEW"}
        mock_yt.playlistItems().insert().execute.return_value = {"id": "PLI_1"}
        mock_yt.playlistItems().list().execute.return_value = {
            "items": [{"snippet": {"resourceId": {"videoId": "vid_p5_ok"}}}]
        }
        mock_yt.thumbnails().set().execute.return_value = {
            "items": [
                {
                    "shortsAspectRatio": {
                        "url": "https://i.ytimg.com/vi/vid_p5_ok/sardefault.jpg",
                        "width": 1080,
                        "height": 1920,
                    }
                }
            ]
        }
        mock_yt.videos().list().execute.return_value = {
            "items": [
                {
                    "id": "vid_p5_ok",
                    "snippet": {
                        "title": ep_plan["youtube_title"],
                        "description": desc_expected,
                        "categoryId": "27",
                        "defaultLanguage": "en",
                        "defaultAudioLanguage": "hi",
                        "thumbnails": {
                            "maxres": {"url": "https://i.ytimg.com/vi/vid_p5_ok/maxresdefault.jpg"},
                            "shortsAspectRatio": {
                                "url": "https://i.ytimg.com/vi/vid_p5_ok/sardefault.jpg",
                                "width": 1080,
                                "height": 1920,
                            },
                        },
                    },
                    "status": {
                        "uploadStatus": "processed",
                        "privacyStatus": "public",
                        "selfDeclaredMadeForKids": False,
                        "containsSyntheticMedia": True,
                        "publishAt": None,
                    },
                    "processingDetails": {"processingStatus": "succeeded", "thumbnailsAvailability": "available"},
                    "contentDetails": {"hasCustomThumbnail": True},
                }
            ]
        }

        with patch.dict(
            os.environ,
            {
                "SUTRADHAR_OFFLINE_STUB": "0",
                "YOUTUBE_CLIENT_ID": "cid",
                "YOUTUBE_CLIENT_SECRET": "csec",
                "YOUTUBE_REFRESH_TOKEN": "rtok",
            },
        ), patch("googleapiclient.http.MediaFileUpload"), patch(
            "sutradhar.publishing.thumbnail_verifier.fetch_cdn_image", return_value=(200, hero_bytes)
        ), patch("time.sleep"):
            res = publish_episode(self.tmp_dir, youtube_client=mock_yt)

        self.assertEqual(res["upload_status"], "PUBLISHED")
        self.assertEqual(res["video_id"], "vid_p5_ok")
        self.assertEqual(res["playlist_id"], "PL_P5_NEW")

        conn = db_manager.connect_db(db_manager.database_url(self.tmp_dir))
        try:
            vid_row = conn.execute("SELECT * FROM videos WHERE youtube_video_id = 'vid_p5_ok'").fetchone()
            self.assertIsNotNone(vid_row)
            self.assertEqual(vid_row["status"], "PUBLISHED")
            self.assertEqual(vid_row["playlist_id"], 1)
            self.assertEqual(vid_row["video_url"], "https://youtu.be/vid_p5_ok")
            self.assertIsNotNone(vid_row["published_at"])
            self.assertAlmostEqual(float(vid_row["kinocut_score"]), 92.5, places=1)
            self.assertAlmostEqual(float(vid_row["static_fraction"]), 0.04, places=2)

            hist_row = conn.execute("SELECT * FROM publishing_history WHERE youtube_video_id = 'vid_p5_ok' AND action = 'PUBLISHED'").fetchone()
            self.assertIsNotNone(hist_row)
            self.assertEqual(hist_row["playlist_id"], "PL_P5_NEW")
            self.assertEqual(hist_row["cdn_thumbnail_url"], "https://i.ytimg.com/vi/vid_p5_ok/sardefault.jpg")
            self.assertLessEqual(float(hist_row["cdn_mae"]), 12.0)

            pl_row = conn.execute("SELECT youtube_playlist_id, privacy_status FROM playlists WHERE playlist_id = 1").fetchone()
            self.assertEqual(pl_row["youtube_playlist_id"], "PL_P5_NEW")
            self.assertEqual(pl_row["privacy_status"], "public")

            ledger_row = conn.execute("SELECT video_id FROM audio_ledger WHERE ledger_id = %s", (self._seeded_ledger_id,)).fetchone()
            self.assertEqual(ledger_row["video_id"], vid_row["video_id"])
        finally:
            conn.close()

    @pytest.mark.usefixtures("postgres_state")
    def test_04_cdn_failure_checkpoints_uploaded_and_recovers_idempotently(self) -> None:
        _, _ = self._seed_v2_build_and_db()
        wrong_bytes = _make_jpeg_bytes((1080, 1920), variant="alt")

        # 1. Failed QA report blocks publish before any YouTube call (zero DB rows)
        (self.output_dir / "qa_report.json").write_text(json.dumps({"passed": False, "failures": ["dark_score < 88"]}), encoding="utf-8")
        with self.assertRaises(publish_youtube.PublishPipelineError):
            publish_episode(self.tmp_dir, youtube_client=MagicMock(), commit_db=False)
        report_path = self.output_dir / "qa_report.json"
        report_path.unlink()
        with self.assertRaisesRegex(publish_youtube.PublishPipelineError, "passing qa_report"):
            publish_episode(self.tmp_dir, youtube_client=MagicMock(), commit_db=False)
        approved = release_fingerprints(self.build_dir)
        report_path.write_text(json.dumps({"passed": True, "artifact_sha256": approved}), encoding="utf-8")
        video_path = self.output_dir / "final_short.mp4"
        saved_media = video_path.read_bytes()
        video_path.write_bytes(saved_media + b"changed")
        with self.assertRaisesRegex(publish_youtube.PublishPipelineError, "does not match"):
            publish_episode(self.tmp_dir, youtube_client=MagicMock(), commit_db=False)
        video_path.write_bytes(saved_media)

        # 2. CDN parity mismatch must return FAILED AND retain UPLOADED checkpoint for crash recovery
        mock_yt = MagicMock()
        mock_yt.videos().insert().next_chunk.return_value = (None, {"id": "vid_cdn_fail"})
        mock_yt.playlists().list().execute.return_value = {
            "items": [{"id": "PL_OK", "snippet": {"title": "Hidden History of Ancient India", "defaultLanguage": "en"}, "status": {"privacyStatus": "public"}}]
        }
        mock_yt.playlistItems().insert().execute.return_value = {"id": "PLI_1"}
        mock_yt.thumbnails().set().execute.return_value = {
            "items": [{"shortsAspectRatio": {"url": "https://i.ytimg.com/vi/vid_cdn_fail/sardefault.jpg"}}]
        }
        mock_yt.videos().list().execute.return_value = {
            "items": [
                {
                    "id": "vid_cdn_fail",
                    "snippet": {"thumbnails": {"shortsAspectRatio": {"url": "https://i.ytimg.com/vi/vid_cdn_fail/sardefault.jpg"}}},
                    "status": {"uploadStatus": "processed"},
                    "processingDetails": {"processingStatus": "succeeded", "thumbnailsAvailability": "available"},
                    "contentDetails": {"hasCustomThumbnail": True},
                }
            ]
        }

        with patch.dict(
            os.environ,
            {
                "SUTRADHAR_OFFLINE_STUB": "0",
                "YOUTUBE_CLIENT_ID": "cid",
                "YOUTUBE_CLIENT_SECRET": "csec",
                "YOUTUBE_REFRESH_TOKEN": "rtok",
            },
        ), patch("googleapiclient.http.MediaFileUpload"), patch(
            "sutradhar.publishing.thumbnail_verifier.fetch_cdn_image", return_value=(200, wrong_bytes)
        ), patch("time.sleep"):
            res = publish_episode(self.tmp_dir, youtube_client=mock_yt)

        self.assertEqual(res["upload_status"], "FAILED")
        self.assertEqual(res["video_id"], "vid_cdn_fail")
        self.assertIn("does not match local", res["error_message"])
        conn = db_manager.connect_db(db_manager.database_url(self.tmp_dir))
        try:
            vid_chk = conn.execute("SELECT video_id, status, youtube_video_id FROM videos WHERE youtube_video_id = 'vid_cdn_fail'").fetchone()
            self.assertIsNotNone(vid_chk)
            self.assertEqual(vid_chk["status"], "UPLOADED")
            hist_chk = conn.execute("SELECT action FROM publishing_history WHERE youtube_video_id = 'vid_cdn_fail'").fetchone()
            self.assertEqual(hist_chk["action"], "VIDEO_UPLOADED")
        finally:
            conn.close()

        mock_yt.playlistItems().list().execute.return_value = {
            "items": [{"snippet": {"resourceId": {"videoId": "vid_cdn_fail"}}}]
        }
        hero = (self.output_dir / "thumbnail.jpg").read_bytes()
        mock_yt.videos().insert.reset_mock()
        mock_yt.playlistItems().insert.reset_mock()
        with patch("googleapiclient.http.MediaFileUpload"), patch(
            "sutradhar.publishing.thumbnail_verifier.fetch_cdn_image", return_value=(200, hero)
        ), patch("time.sleep"):
            rec = publish_episode(self.tmp_dir, youtube_client=mock_yt, resume_upload=True)
        self.assertEqual(rec["upload_status"], "PUBLISHED")
        mock_yt.videos().insert.assert_not_called()
        mock_yt.playlistItems().insert.assert_not_called()
        conn = db_manager.connect_db(db_manager.database_url(self.tmp_dir))
        try:
            row = conn.execute("SELECT * FROM videos WHERE youtube_video_id = 'vid_cdn_fail'").fetchone()
            self.assertEqual(row["status"], "PUBLISHED")
            self.assertEqual(row["thumbnail_asset_path"], "archives/releases/vid_cdn_fail/thumbnail.jpg")
            self.assertEqual((self.tmp_dir / row["thumbnail_asset_path"]).read_bytes(), hero)
            self.assertEqual(conn.execute(
                "SELECT video_id FROM audio_ledger WHERE ledger_id = %s", (self._seeded_ledger_id,)
            ).fetchone()["video_id"], row["video_id"])
        finally:
            conn.close()

        # 3. Playlist assignment failure must fail closed while keeping UPLOADED checkpoint
        plan_pl_fail = json.loads((self.build_dir / "episode_plan.json").read_text(encoding="utf-8"))
        plan_pl_fail["bespoke_asset_path"] = "canvas_prop:vedic_astrolabe_ring"
        storyboard = plan_pl_fail["storyboard_ir"]
        shots = storyboard.get("shots") or storyboard["scenes"]
        shots[0]["props"] = [{"id": "vedic_astrolabe_ring", "kind": "vedic_astrolabe_ring", "mount": "table", "x": 540}]
        (self.build_dir / "episode_plan.json").write_text(json.dumps(plan_pl_fail, ensure_ascii=False), encoding="utf-8")
        report_path.write_text(
            json.dumps({"passed": True, "artifact_sha256": release_fingerprints(self.build_dir)}), encoding="utf-8"
        )

        mock_yt_pl = MagicMock()
        mock_yt_pl.videos().insert().next_chunk.return_value = (None, {"id": "vid_pl_fail"})
        mock_yt_pl.playlists().list().execute.return_value = {
            "items": [{"id": "PL_OK", "snippet": {"title": "Hidden History of Ancient India", "defaultLanguage": "en"}, "status": {"privacyStatus": "public"}}]
        }
        mock_yt_pl.playlistItems().insert.side_effect = RuntimeError("playlist quota error")
        with patch.dict(
            os.environ,
            {
                "SUTRADHAR_OFFLINE_STUB": "0",
                "YOUTUBE_CLIENT_ID": "cid",
                "YOUTUBE_CLIENT_SECRET": "csec",
                "YOUTUBE_REFRESH_TOKEN": "rtok",
            },
        ), patch("googleapiclient.http.MediaFileUpload"):
            res_pl = publish_episode(self.tmp_dir, youtube_client=mock_yt_pl)
        self.assertEqual(res_pl["upload_status"], "FAILED")
        self.assertIn("Failed assigning video", res_pl["error_message"])

    @pytest.mark.usefixtures("postgres_state")
    def test_05_sync_playlists_update_thumbnail_and_verify_only(self) -> None:
        ep_plan, hero_bytes = self._seed_v2_build_and_db()
        conn = db_manager.connect_db(db_manager.database_url(self.tmp_dir))
        try:
            with db_manager.write_transaction(conn) as cur:
                cur.execute("UPDATE playlists SET youtube_playlist_id = 'PL_EXIST_1', privacy_status = 'public' WHERE playlist_id = 1")
                cur.execute(
                    """
                    INSERT INTO videos (
                        playlist_id, tts_voice, bgm_track,
                        youtube_title, summary, bespoke_asset_path, script_json, youtube_video_id,
                        thumbnail_asset_path, visual_direction_version, status
                    ) VALUES (1, 'uuyFQegRan8rpIQCGu9K', 'heroic_history.mp3', %s, %s, 'canvas_prop:meru_route_scroll', '{}', 'ep3_live_id', 'build/output/thumbnail.jpg', 'v2_storycraft', 'PUBLISHED')
                    RETURNING video_id
                    """,
                    (ep_plan["youtube_title"], ep_plan["summary"]),
                )
                vid_id = int(cur.fetchone()["video_id"])
                cur.execute(
                    "INSERT INTO publishing_history (video_id, action, youtube_video_id, playlist_id, status) VALUES (%s, 'PUBLISHED', 'ep3_live_id', 'PL_EXIST_1', 'PUBLISHED')",
                    (vid_id,),
                )
        finally:
            conn.close()

        # Force upload_mode='private_review' in config.yaml to verify --sync-playlists NEVER downgrades public playlists
        cfg_text = (self.tmp_dir / "config.yaml").read_text(encoding="utf-8")
        cfg_text = cfg_text.replace("upload_mode: public", "upload_mode: private_review")
        cfg_text = cfg_text.replace("allow_public_or_scheduled: true", "allow_public_or_scheduled: false")
        (self.tmp_dir / "config.yaml").write_text(cfg_text, encoding="utf-8")

        # 1. --sync-playlists syncs mismatched title/language, keeps privacy='public', and imports untracked Studio playlist
        yt_pl = MagicMock()
        yt_pl.playlists().list().execute.return_value = {
            "items": [
                {"id": "PL_EXIST_1", "snippet": {"title": "Old Title", "defaultLanguage": None, "description": "Old desc"}, "status": {"privacyStatus": "public"}},
                {"id": "PL_STUDIO_NEW", "snippet": {"title": "Untracked Studio Legends", "defaultLanguage": "en", "description": "Self-contained Hindi Shorts curated on Studio."}, "status": {"privacyStatus": "public"}},
            ]
        }
        up_res = sync_playlists(self.tmp_dir, youtube_client=yt_pl)
        self.assertEqual(up_res["status"], "ok")
        self.assertEqual(len(up_res["adopted"]), 1)
        self.assertEqual(up_res["adopted"][0]["youtube_playlist_id"], "PL_STUDIO_NEW")
        yt_pl.playlists().update.assert_called_once()
        update_call_body = yt_pl.playlists().update.call_args.kwargs["body"]
        self.assertEqual(update_call_body["status"]["privacyStatus"], "public")

        # 2. --update-thumbnail uploads thumbnail only and appends THUMBNAIL_UPDATED history
        yt_th = MagicMock()
        yt_th.videos().list().execute.return_value = {
            "items": [
                {
                    "id": "ep3_live_id",
                    "snippet": {
                        "thumbnails": {
                            "shortsAspectRatio": {"url": "https://i.ytimg.com/vi/ep3_live_id/sardefault.jpg", "width": 1080, "height": 1920}
                        }
                    },
                    "status": {"uploadStatus": "processed"},
                    "processingDetails": {"processingStatus": "succeeded", "thumbnailsAvailability": "available"},
                    "contentDetails": {"hasCustomThumbnail": True},
                }
            ]
        }
        yt_th.thumbnails().set().execute.return_value = {
            "items": [{"shortsAspectRatio": {"url": "https://i.ytimg.com/vi/ep3_live_id/sardefault.jpg"}}]
        }
        with patch("googleapiclient.http.MediaFileUpload"), patch(
            "sutradhar.publishing.thumbnail_verifier.fetch_cdn_image", return_value=(200, hero_bytes)
        ), patch("time.sleep"):
            th_res = update_thumbnail_only(self.tmp_dir, video_id="ep3_live_id", youtube_client=yt_th)
        self.assertEqual(th_res["status"], "ok")
        yt_th.videos().insert.assert_not_called()

        conn = db_manager.connect_db(db_manager.database_url(self.tmp_dir))
        try:
            cnt = conn.execute("SELECT COUNT(*) AS count FROM publishing_history WHERE action = 'THUMBNAIL_UPDATED'").fetchone()["count"]
            self.assertEqual(cnt, 1)
            adopted_row = conn.execute("SELECT title, privacy_status FROM playlists WHERE youtube_playlist_id = 'PL_STUDIO_NEW'").fetchone()
            self.assertIsNotNone(adopted_row)
            self.assertEqual(adopted_row["title"], "Untracked Studio Legends")
        finally:
            conn.close()

        # 3. --verify-only performs zero writes and passes when live matches DB
        yt_ro = MagicMock()
        yt_ro.playlists().list().execute.return_value = {
            "items": [
                {"id": "PL_EXIST_1", "snippet": {"title": "Hidden History of Ancient India", "defaultLanguage": "en"}, "status": {"privacyStatus": "public"}},
                {"id": "PL_STUDIO_NEW", "snippet": {"title": "Untracked Studio Legends", "defaultLanguage": "en"}, "status": {"privacyStatus": "public"}},
            ]
        }
        yt_ro.playlistItems().list().execute.return_value = {
            "items": [{"snippet": {"resourceId": {"videoId": "ep3_live_id"}}}]
        }
        yt_ro.videos().list().execute.return_value = {
            "items": [
                {
                    "id": "ep3_live_id",
                    "snippet": {
                        "title": ep_plan["youtube_title"],
                        "description": "English description",
                        "tags": ["Shorts", "Sutradhar"],
                        "defaultLanguage": "en",
                        "defaultAudioLanguage": "hi",
                        "thumbnails": {
                            "shortsAspectRatio": {"url": "https://i.ytimg.com/vi/ep3_live_id/sardefault.jpg", "width": 1080, "height": 1920}
                        },
                    },
                    "status": {"uploadStatus": "processed"},
                    "processingDetails": {"processingStatus": "succeeded"},
                    "contentDetails": {"hasCustomThumbnail": True},
                }
            ]
        }
        ro_res = verify_live_channel_state(self.tmp_dir, youtube_client=yt_ro, fetch_url_fn=lambda _u: (200, hero_bytes))
        self.assertEqual(ro_res["status"], "ok")
        self.assertTrue(ro_res["read_only"])
        yt_ro.videos().insert.assert_not_called()
        yt_ro.videos().update.assert_not_called()
        yt_ro.playlists().update.assert_not_called()
        yt_ro.thumbnails().set.assert_not_called()

        # 4. Expired/revoked OAuth refresh token surfaces clean PublishPipelineError
        yt_auth_fail = MagicMock()
        yt_auth_fail.playlists().list().execute.side_effect = RuntimeError("invalid_grant: Token has been expired or revoked.")
        with self.assertRaises(publish_youtube.PublishPipelineError) as ctx_auth:
            verify_live_channel_state(self.tmp_dir, youtube_client=yt_auth_fail)
        self.assertIn("invalid_grant", str(ctx_auth.exception))

    # ------------------------------------------------------------------
    # 4. Cross-Document, Manifest & Context Consistency Gate
    # ------------------------------------------------------------------

    @pytest.mark.usefixtures("postgres_state")
    def test_06_documentation_manifests_and_context_consistency(self) -> None:
        instructions = (REPO_ROOT / "AGENTS.md").read_text(encoding="utf-8")
        setup_ops = (REPO_ROOT / "docs" / "SETUP_AND_OPERATIONS.md").read_text(encoding="utf-8")
        readme = (REPO_ROOT / "README.md").read_text(encoding="utf-8")
        pkg = json.loads((REPO_ROOT / "package.json").read_text(encoding="utf-8"))
        reqs = (REPO_ROOT / "requirements.txt").read_text(encoding="utf-8")

        # Lean 6-section Playbook structure & companion ASSET_AUTHORING.md
        asset_guide = (REPO_ROOT / "docs" / "ASSET_AUTHORING.md").read_text(encoding="utf-8")
        self.assertGreaterEqual(len(asset_guide.splitlines()), 40)
        instr_lines = instructions.splitlines()
        self.assertGreaterEqual(len(instr_lines), 120)
        self.assertLessEqual(len(instr_lines), 320)
        for sec in range(1, 7):
            self.assertRegex(instructions, rf"(?m)^## {sec}\.\s")

        # Zero legacy contradictions across rewritten docs
        for name, text in [("AGENTS.md", instructions), ("SETUP_AND_OPERATIONS.md", setup_ops), ("README.md", readme)]:
            for forbidden in (
                "--auth-only",
                "800x1200",
                "480x960",
                "#38bdf8",
                "100% in Hindi",
                "65+ full Shorts",
                "7-Command",
                "7 static commands",
                "7 static CLI",
                "Zero burned-in captions",
                "zero captions",
                "8:1 ratio",
                "ratio: 8",
            ):
                self.assertNotIn(forbidden, text, f"Stale contradictory phrase '{forbidden}' found in {name}")

            self.assertIn("publish_youtube.py", text, f"Missing publish_youtube.py in {name}")

        self.assertIn("sardefault.jpg", setup_ops)
        self.assertIn("config.yaml", readme)
        self.assertEqual(self.cfg["audio_mastering"]["sidechain_ducking"]["ratio"], 6.5)

        # Key specs in INSTRUCTIONS.md aligned with config.yaml & code
        self.assertIn("<= 55 MiB", instructions)
        self.assertIn("faster-whisper small", instructions)
        self.assertIn("rect.bottom <= 1395px", instructions)
        self.assertIn("88.0", instructions)
        self.assertIn("55.0", instructions)

        # package.json & requirements.txt hygiene
        self.assertEqual(pkg["dependencies"]["hyperframes"], "^0.9.70")
        self.assertIn("--strict", pkg["scripts"]["hf:check"])
        self.assertIn("--safe-zone shorts", pkg["scripts"]["hf:check"])
        self.assertIn("--json", pkg["scripts"]["hf:check"])

        self.assertNotIn("huggingface-hub", reqs)
        self.assertNotIn("google-auth-oauthlib", reqs)
        self.assertIn("google-auth-httplib2", reqs)
        self.assertIn("Jinja2", reqs)

        # db_manager --context aligns cleanly with config.yaml language & budget locks
        db_manager.cmd_init(self.tmp_dir, self.cfg)
        ctx = db_manager.cmd_context(self.tmp_dir, self.cfg)
        self.assertEqual(ctx["schema_version"], 5)
        self.assertLessEqual(len(json.dumps(ctx, separators=(",", ":"), ensure_ascii=False).encode("utf-8")), 10240)
        self.assertEqual(ctx["language_policy"]["audio_language"], "hi")
        self.assertEqual(ctx["language_policy"]["metadata_language"], "en")
        self.assertNotIn("monthly_tts_budget", ctx)


if __name__ == "__main__":
    unittest.main()
