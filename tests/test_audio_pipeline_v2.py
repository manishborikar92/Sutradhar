"""Comprehensive unit and offline integration tests for `sutradhar.audio`."""

from __future__ import annotations

import hashlib
import io
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Any
from unittest.mock import MagicMock, patch

import numpy as np
import requests
import soundfile as sf

REPO_ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = REPO_ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import build_audio  # noqa: E402
from sutradhar.audio.caption_builder import (  # noqa: E402
    build_caption_cues,
    extract_subtokens,
    is_keyword_token,
    write_captions_data_js,
)
from sutradhar.audio.elevenlabs_tts import (  # noqa: E402
    DEFAULT_TAG_TEMPLATES,
    ElevenLabsEngine,
    FakeElevenLabs,
    TTSBudgetError,
    apply_pronunciations_preserving_tags,
    compute_cache_key,
    compute_scene_sha256,
    load_pronunciations,
    record_audio_ledger,
    resolve_scene_tag,
    strip_audio_tags,
    validate_pre_tts_budget,
)
from sutradhar.audio.sound_mixer import (  # noqa: E402
    AudioMixError,
    collect_sfx_schedule,
    detect_sfx_peak_offset,
    measure_integrated_lufs,
    mix_episode_audio,
    parse_bgm_schedule,
    resolve_bgm_path,
)
from sutradhar.audio.whisper_aligner import (  # noqa: E402
    _split_bursts_into_clauses,
    _tokens_match,
    _words_cache_path,
    align_narration_words,
    default_whisper_factory,
    detect_speech_bursts,
    indic_phonetic_skeleton,
    load_16k_mono_array,
    norm_indic_token,
    probe_duration_sec,
    resample_to_16k_mono,
    transcribe_scene_adaptive,
)
from sutradhar.config import load_config  # noqa: E402
from sutradhar.db import cmd_context, cmd_init  # noqa: E402


class _FakeWord:
    def __init__(self, word: str, start: float, end: float) -> None:
        self.word = word
        self.start = start
        self.end = end


class _FakeSegment:
    def __init__(self, words: list[_FakeWord]) -> None:
        self.words = words


class _FakeWhisper:
    def transcribe(
        self,
        audio_input: Any,
        language: str = "hi",
        word_timestamps: bool = True,
        initial_prompt: str = "",
        **kwargs: Any,
    ) -> tuple[list[_FakeSegment], dict[str, Any]]:
        tokens = (initial_prompt or "").split()
        step = 7.0 / max(1, len(tokens))
        words = [_FakeWord(tok, i * step, (i + 0.85) * step) for i, tok in enumerate(tokens)]
        return [_FakeSegment(words)], {"language": language}


def _make_hindi_plan(scene_texts: list[str]) -> dict[str, Any]:
    scenes = []
    for idx, txt in enumerate(scene_texts, 1):
        scenes.append(
            {
                "scene_index": idx,
                "narration_text": txt,
                "speaker_role": "narrator",
                "emotion": "calm",
            }
        )
    return {
        "playlist": {
            "create_new": True,
            "playlist_id": None,
            "title": "Sacred Legends",
            "description": "Self-contained Hindi Shorts exploring Puranic stories and wisdom.",
        },
        "pillar": "Ancient Epics & Lore",
        "tts_voice": "uuyFQegRan8rpIQCGu9K",
        "bgm_track": "dramatic_mythology.mp3",
        "bespoke_asset_path": "canvas_prop:samudra_manthan_halahala",
        "youtube_title": "Why Shiva Held Cosmic Poison #Shorts",
        "youtube_description": "Pure English description for Samudra Manthan episode. #Shorts",
        "summary": "Standalone English summary without cliffhangers.",
        "language": "hi",
        "audio_language": "hi",
        "caption_language": "hi",
        "metadata_language": "en",
        "thumbnail_language": "en",
        "scenes": scenes,
    }


def _write_two_burst_wav(path: Path, sr: int = 44100) -> None:
    """Create a 6.0s WAV with two active speech bursts separated by a 2.0s silence gap."""
    t1 = np.linspace(0.0, 1.5, int(1.5 * sr), endpoint=False, dtype=np.float32)
    b1 = (0.3 * np.sin(2.0 * np.pi * 220.0 * t1)).astype(np.float32)
    gap = np.zeros(int(2.0 * sr), dtype=np.float32)
    t2 = np.linspace(0.0, 1.65, int(1.65 * sr), endpoint=False, dtype=np.float32)
    b2 = (0.3 * np.sin(2.0 * np.pi * 260.0 * t2)).astype(np.float32)
    tail = np.zeros(int(0.85 * sr), dtype=np.float32)
    audio = np.concatenate([np.zeros(int(0.05 * sr), dtype=np.float32), b1, gap, b2, tail])
    sf.write(str(path), audio, sr, subtype="PCM_16")


class TestPhase3AudioPipeline(unittest.TestCase):
    def setUp(self) -> None:
        self.cfg = load_config(REPO_ROOT)

    def test_01_devanagari_guard_zero_tts_calls(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            shutil.copy2(REPO_ROOT / "config.yaml", root / "config.yaml")
            shutil.copy2(REPO_ROOT / "pronunciations_hi.yaml", root / "pronunciations_hi.yaml")
            (root / "build").mkdir(parents=True, exist_ok=True)

            # Build plan violating >= 70% Devanagari guard
            english_line = "[slowly] This is mostly English text with one देव word."
            plan = _make_hindi_plan([english_line for _ in range(5)])
            (root / "build" / "episode_plan.json").write_text(
                json.dumps(plan, ensure_ascii=False), encoding="utf-8"
            )

            fake_tts = FakeElevenLabs(sec_per_scene=9.0)
            with self.assertRaises(TTSBudgetError) as ctx:
                build_audio.build_episode_audio(
                    root,
                    tts_factory=lambda c, r: fake_tts,
                    whisper_factory=lambda c: _FakeWhisper(),
                    strict_budget=True,
                )
            self.assertIn("Devanagari", str(ctx.exception))
            self.assertEqual(len(fake_tts.calls), 0, "FakeElevenLabs must NOT be called on Devanagari abort")

            # Also verify validate_pre_tts_budget directly
            with self.assertRaises(TTSBudgetError):
                validate_pre_tts_budget(
                    ["[slowly] This is mostly English text with one देव word."],
                    ["This is mostly English text with one देव word."],
                    language="hi",
                )

    def test_02_pause_tag_preservation_pronunciations_and_neutral_fallback(self) -> None:
        reps = load_pronunciations(REPO_ROOT, self.cfg, lang="hi")
        src = "[slowly, solemn, deep] ब्रह्मांड और अहंकार का अंत स्वयं शिव करते हैं। [pause] सृष्टि शांत हुई।"
        phonetic = apply_pronunciations_preserving_tags(src, reps)

        self.assertIn("[slowly, solemn, deep]", phonetic)
        self.assertIn("[pause]", phonetic)
        self.assertIn("ब्रह्माण्ड", phonetic)
        self.assertIn("अहङ्कार", phonetic)
        self.assertIn("स्वयम्", phonetic)

        clean = strip_audio_tags(phonetic)
        self.assertNotIn("[", clean)
        self.assertNotIn("]", clean)
        self.assertIn("सृष्टि शांत हुई।", clean)

        # Verify neutral fallback replaced old antagonist fallback in resolve_scene_tag
        class _GenericDialogue:
            narration_text = "कहानी आगे बढ़ती है।"
            speaker_role = "character_dialogue"
            emotion = "neutral"
            primary_character = "citizen"
            shot_type = "medium"

        tag = resolve_scene_tag(_GenericDialogue(), 2, 5, DEFAULT_TAG_TEMPLATES, False)
        self.assertEqual(tag, DEFAULT_TAG_TEMPLATES["narrator"])
        self.assertNotEqual(tag, DEFAULT_TAG_TEMPLATES["antagonist"])

        # End-to-end build preserves [pause] in TTS input and removes it from captions/manifest
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            shutil.copy2(REPO_ROOT / "config.yaml", root / "config.yaml")
            shutil.copy2(REPO_ROOT / "pronunciations_hi.yaml", root / "pronunciations_hi.yaml")
            (root / "build").mkdir(parents=True, exist_ok=True)
            lines = [
                "[slowly, solemn, deep] अमृत के लिए सागर मथा। [pause] पर पहले विष निकला!",
                "[calm, serene] देवता भयभीत हो भागे। [pause] कोई रक्षक न बचा।",
                "[solemn] तब आशा बची—कैलाश के महादेव। [pause] देव शरण में गए।",
                "[calm] शिव ने कहा मैं विष पिऊँगा। [pause] करुणा से हृदय भरा।",
                "[gentle, peaceful] शिव कहलाए—नीलकंठ! [pause] जगत की पीड़ा थाम ली।",
            ]
            (root / "build" / "episode_plan.json").write_text(
                json.dumps(_make_hindi_plan(lines), ensure_ascii=False), encoding="utf-8"
            )
            fake_tts = FakeElevenLabs(sec_per_scene=9.0)
            res = build_audio.build_episode_audio(
                root,
                tts_factory=lambda c, r: fake_tts,
                whisper_factory=lambda c: _FakeWhisper(),
                strict_budget=True,
            )
            self.assertEqual(res["status"], "ok")
            self.assertIn("[pause]", fake_tts.calls[0]["text"])
            man = json.loads((root / "build" / "audio" / "audio_manifest.json").read_text(encoding="utf-8"))
            for sc in man["scenes"]:
                self.assertNotIn("[pause]", sc["narration_text"])
                self.assertIn("[pause]", sc["tts_text_applied"])

    def test_03_temp_db_audio_ledger_and_cache_hit_accounting(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            shutil.copy2(REPO_ROOT / "config.yaml", root / "config.yaml")
            (root / "assets").mkdir()
            cmd_init(root, self.cfg)
            db_path = root / "episodes.db"

            k1 = compute_scene_sha256("[slowly] दृश्य एक", "uuyFQegRan8rpIQCGu9K", "eleven_v4", {"speed": 0.9})
            k2 = compute_scene_sha256("[calm] दृश्य दो", "uuyFQegRan8rpIQCGu9K", "eleven_v4", {"speed": 0.9})
            self.assertEqual(len(k1), 64)

            record_audio_ledger(db_path, scene_index=1, sha256_key=k1, billed_chars=120, cache_hit=False)
            record_audio_ledger(db_path, scene_index=2, sha256_key=k2, billed_chars=110, cache_hit=False)
            # Re-run / single-scene revision: scene 1 hits cache (0 credits spent), scene 2 regenerated
            record_audio_ledger(db_path, scene_index=1, sha256_key=k1, billed_chars=120, cache_hit=True)
            record_audio_ledger(db_path, scene_index=2, sha256_key=k2 + "_rev", billed_chars=105, cache_hit=False)

            import sqlite3
            conn = sqlite3.connect(str(db_path))
            try:
                row = conn.execute(
                    "SELECT COALESCE(SUM(CASE WHEN cache_hit = 0 THEN billed_chars ELSE 0 END), 0), "
                    "COALESCE(SUM(CASE WHEN cache_hit = 1 THEN 1 ELSE 0 END), 0) FROM audio_ledger"
                ).fetchone()
            finally:
                conn.close()
            self.assertEqual(row[0], 335)  # 120 + 110 + 105 (cache_hit=True excluded!)
            self.assertEqual(row[1], 1)

            ctx = cmd_context(root, self.cfg)
            self.assertNotIn("monthly_tts_budget", ctx)

    def test_04_em_dash_tokenization_dynamic_keywords_and_non_overlap(self) -> None:
        self.assertEqual(extract_subtokens("बची—कैलाश"), ["बची", "कैलाश"])
        self.assertEqual(extract_subtokens("कहलाए—नीलकंठ!"), ["कहलाए", "नीलकंठ"])
        self.assertEqual(extract_subtokens("सूर्य/चंद्र-गति"), ["सूर्य", "चंद्र", "गति"])

        # Parameterized keywords without Episode 1 Ravana bias
        self.assertTrue(is_keyword_token("बची—कैलाश", keywords={"कैलाश"}))
        self.assertTrue(is_keyword_token("कहलाए—नीलकंठ!", keywords={"नीलकंठ"}))
        self.assertTrue(is_keyword_token("महाविष", keyword_patterns=[r"विष"]))
        self.assertFalse(is_keyword_token("रावण", keywords={"कैलाश", "नीलकंठ"}))

        scenes = [
            {
                "scene_index": 1,
                "emphasis_word": "कैलाश",
                "words": [
                    {"word": "तब", "global_start": 0.1, "global_end": 0.4},
                    {"word": "आशा", "global_start": 0.4, "global_end": 0.8},
                    {"word": "बची—कैलाश", "global_start": 0.8, "global_end": 1.6},
                    {"word": "के", "global_start": 1.6, "global_end": 1.8},
                    {"word": "महादेव।", "global_start": 1.8, "global_end": 2.4},
                ],
            },
            {
                "scene_index": 2,
                "emphasis_word": "नीलकंठ",
                "words": [
                    {"word": "और", "global_start": 2.8, "global_end": 3.1},
                    {"word": "शिव", "global_start": 3.1, "global_end": 3.6},
                    {"word": "कहलाए—नीलकंठ!", "global_start": 3.6, "global_end": 4.9},
                ],
            },
        ]
        cues = build_caption_cues(scenes, total_duration=5.8)
        self.assertGreaterEqual(len(cues), 2)
        for i, cue in enumerate(cues):
            self.assertTrue(1 <= len(cue["words"]) <= 4)
            self.assertIn("id", cue)
            self.assertIn("scene", cue)
            self.assertLess(cue["start"], cue["end"])
            if i + 1 < len(cues):
                self.assertLessEqual(cue["end"], round(cues[i + 1]["start"] - 0.03, 3) + 1e-6)
            for wo in cue["words"]:
                self.assertIn("text", wo)
                self.assertIn("global_start", wo)
                self.assertIn("global_end", wo)
                self.assertIn("kw", wo)

        kw_map = {wo["text"]: wo["kw"] for cue in cues for wo in cue["words"]}
        self.assertTrue(kw_map["बची—कैलाश"])
        self.assertTrue(kw_map["कहलाए—नीलकंठ!"])

        with tempfile.TemporaryDirectory() as td:
            js_path = Path(td) / "captions_data.js"
            write_captions_data_js(cues, js_path)
            self.assertIn("window.CAPTIONS_DATA =", js_path.read_text(encoding="utf-8"))

    def test_05_whisper_16k_resample_cross_script_and_rms_pause_snap(self) -> None:
        self.assertEqual(norm_indic_token("अहंकार"), norm_indic_token("अहङ्कार"))
        self.assertEqual(indic_phonetic_skeleton("शंकर"), indic_phonetic_skeleton("شنکر"))
        matched_mh, score_mh = _tokens_match("महादेव", "محادیو")
        self.assertTrue(matched_mh)
        self.assertGreaterEqual(score_mh, 0.85)
        matched, score = _tokens_match("ब्रह्मांड", "برماند")
        self.assertTrue(matched)
        self.assertGreaterEqual(score, 0.85)

        with tempfile.TemporaryDirectory() as td:
            src_wav = Path(td) / "two_bursts.wav"
            dst_16k = Path(td) / "two_bursts_16k.wav"
            _write_two_burst_wav(src_wav, sr=44100)
            resample_to_16k_mono(src_wav, dst_16k)

            info = sf.info(str(dst_16k))
            self.assertEqual(info.samplerate, 16000)
            self.assertEqual(info.channels, 1)
            self.assertEqual(info.subtype, "PCM_16")

            arr = load_16k_mono_array(src_wav)
            self.assertEqual(arr.dtype, np.float32)
            self.assertEqual(arr.ndim, 1)

            bursts = detect_speech_bursts(src_wav)
            self.assertEqual(len(bursts), 2)

            # Simulate Whisper missing middle words across the 2.0s pause: RMS snapping must prevent >1.5s stretch
            text = "पृथ्वी पर राजा लौटे। देवी रेवती का विवाह हुआ।"
            sparse_whisper = [
                {"word": "पृथ्वी", "start": 0.08, "end": 0.45},
                {"word": "रेवती", "start": 3.85, "end": 4.30},
                {"word": "हुआ।", "start": 4.80, "end": 5.15},
            ]
            aligned, _ = align_narration_words(
                narration_text=text,
                whisper_words=sparse_whisper,
                scene_duration=6.0,
                global_offset=0.0,
                wav_path=src_wav,
            )
            max_word_dur = max(w["end"] - w["start"] for w in aligned)
            self.assertLessEqual(max_word_dur, 1.5, f"Word stretched across pause: {max_word_dur:.2f}s")

    def test_06_sound_mixer_no_synth_fallback_peak_preroll_and_ebur128(self) -> None:
        # 1. Missing BGM track must fail cleanly when allow_synth_fallback=False
        with self.assertRaises(AudioMixError):
            resolve_bgm_path(REPO_ROOT, "does_not_exist.mp3", self.cfg, allow_synth_fallback=False)

        # 2. Check peak offset & negative pre-roll on whoosh-cinematic.mp3 and zero orphan cues
        sfx_manifest = {
            "audio": {"total_duration_sec": 12.0},
            "scenes": [
                {
                    "scene_index": 1,
                    "start_sec": 0.0,
                    "end_sec": 5.0,
                    "visual_spec": {
                        "transition_sfx": None,
                        "props": [{"id": "kalash", "kind": "kalash"}],  # no sfx -> zero orphan pops
                    },
                },
                {
                    "scene_index": 2,
                    "start_sec": 5.0,
                    "end_sec": 12.0,
                    "visual_spec": {"transition_sfx": "whoosh-cinematic.mp3", "props": []},
                    "sfx_events": [],
                },
            ],
        }
        cues = collect_sfx_schedule(REPO_ROOT, sfx_manifest)
        self.assertEqual(len(cues), 1)
        self.assertEqual(cues[0]["sfx"], "whoosh-cinematic.mp3")
        peak_off = detect_sfx_peak_offset(REPO_ROOT / "assets" / "audio" / "sfx" / "whoosh-cinematic.mp3")
        self.assertGreater(peak_off, 1.5)
        self.assertAlmostEqual(cues[0]["start_sec"], 5.0 + 0.033 - peak_off, places=2)

        # 3. Loudness-matched multi-act mix across project stems + quiet temp bed -> single 2-pass loudnorm
        lufs_serene = measure_integrated_lufs(REPO_ROOT / "assets" / "audio" / "bgm" / "serene_devotional.mp3")
        lufs_myth = measure_integrated_lufs(REPO_ROOT / "assets" / "audio" / "bgm" / "dramatic_mythology.mp3")
        self.assertGreaterEqual(lufs_serene, -30.0)
        self.assertLessEqual(lufs_serene, -16.0)
        self.assertGreaterEqual(lufs_myth, -30.0)
        self.assertLessEqual(lufs_myth, -16.0)

        with tempfile.TemporaryDirectory() as td:
            td_p = Path(td)
            narr_wav = td_p / "narr.wav"
            _write_two_burst_wav(narr_wav, sr=44100)  # 6.0s w/ 0.85s quiet tail
            quiet_bgm = td_p / "quiet_pad.wav"
            t_q = np.linspace(0.0, 6.0, int(6.0 * 48000), endpoint=False, dtype=np.float32)
            sf.write(str(quiet_bgm), (0.008 * np.sin(2.0 * np.pi * 110.0 * t_q)).astype(np.float32), 48000, subtype="PCM_16")
            self.assertGreater(abs(lufs_serene - measure_integrated_lufs(quiet_bgm)), 14.0)

            out_mix = td_p / "master_mix.wav"
            mix_manifest = {
                "audio": {"narration_full_path": str(narr_wav), "total_duration_sec": 6.0},
                "bgm_cues": [
                    {"track": "dramatic_mythology.mp3", "start_sec": 0.0, "end_sec": 3.0},
                    {"track": "serene_devotional.mp3", "start_sec": 3.0, "end_sec": 6.0},
                ],
                "scenes": [
                    {"scene_index": 1, "start_sec": 0.0, "end_sec": 3.0, "visual_spec": {"props": []}},
                    {
                        "scene_index": 2,
                        "start_sec": 3.0,
                        "end_sec": 6.0,
                        "visual_spec": {"transition_sfx": "whoosh.mp3", "props": []},
                    },
                ],
            }
            schedule = parse_bgm_schedule(REPO_ROOT, mix_manifest, self.cfg)
            self.assertEqual(len(schedule), 2)

            result = mix_episode_audio(
                REPO_ROOT,
                mix_manifest,
                self.cfg,
                narration_path=narr_wav,
                output_wav_path=out_mix,
                allow_synth_fallback=False,
            )
            self.assertEqual(result["sample_rate"], 48000)
            self.assertEqual(result["channels"], 2)
            self.assertAlmostEqual(result["integrated_lufs"], -14.0, delta=0.5)
            self.assertLessEqual(result["true_peak_dbtp"], -1.5)
            tail_silences = [s for s in result["silences"] if s["end"] >= 5.8]
            self.assertTrue(tail_silences and tail_silences[-1]["duration"] >= 0.7)

    def test_07_continuous_multi_clause_rms_snapping_no_index_error(self) -> None:
        """Continuous multi-sentence WAV entering RMS burst snapping must never raise IndexError."""
        single_split = _split_bursts_into_clauses([(0.05, 4.20)], n_clauses=3, scene_dur=4.8)
        self.assertEqual(len(single_split), 3)
        self.assertTrue(all(len(g) >= 1 for g in single_split))
        self.assertLess(single_split[0][0][1], single_split[1][0][1])
        self.assertLess(single_split[1][0][1], single_split[2][0][1])

        multi_split = _split_bursts_into_clauses([(0.1, 1.8), (2.2, 4.0)], n_clauses=4, scene_dur=4.5)
        self.assertEqual(len(multi_split), 4)
        self.assertTrue(all(len(g) >= 1 for g in multi_split))

        with tempfile.TemporaryDirectory() as td:
            wav_path = Path(td) / "continuous_multi_clause.wav"
            sr = 44100
            t = np.linspace(0.0, 4.0, int(4.0 * sr), endpoint=False, dtype=np.float32)
            speech = (0.3 * np.sin(2.0 * np.pi * 220.0 * t)).astype(np.float32)
            audio = np.concatenate(
                [np.zeros(int(0.05 * sr), dtype=np.float32), speech, np.zeros(int(0.65 * sr), dtype=np.float32)]
            )
            sf.write(str(wav_path), audio, sr, subtype="PCM_16")

            bursts = detect_speech_bursts(wav_path)
            self.assertEqual(len(bursts), 1)

            narration = "प्रथम वाक्य यहाँ समाप्त होता है। द्वितीय वाक्य निरंतर चलता है! तृतीय भाग भी जुड़ा है?"
            sparse_whisper = [
                {"word": "प्रथम", "start": 0.06, "end": 0.42},
                {"word": "द्वितीय", "start": 1.35, "end": 3.40},  # >1.5s span + <0.75 match_ratio
            ]
            aligned, ratio = align_narration_words(
                narration_text=narration,
                whisper_words=sparse_whisper,
                scene_duration=4.7,
                global_offset=0.0,
                wav_path=wav_path,
            )
            self.assertLess(ratio, 0.75)
            self.assertEqual([w["word"] for w in aligned], narration.split())
            for i, w in enumerate(aligned):
                self.assertLess(w["start"], w["end"])
                if i > 0:
                    self.assertGreaterEqual(w["start"], aligned[i - 1]["end"])

    def test_08_stale_words_cache_invalidation_and_ep3_scene6_recovery(self) -> None:
        """Stale pre-v3 .words.json must be bypassed so adaptive Whisper recovery runs and refreshes cache."""
        live_s6 = REPO_ROOT / "build" / "audio" / "scene_6.wav"
        live_plan_path = REPO_ROOT / "build" / "episode_plan.json"
        if live_s6.is_file() and live_plan_path.is_file():
            src_wav = live_s6
            ep_plan = json.loads(live_plan_path.read_text(encoding="utf-8"))
            s6_clean = strip_audio_tags(ep_plan["scenes"][5]["narration_text"])
        else:
            src_wav = REPO_ROOT / "tests" / "fixtures" / "scene_6.wav"
            ep4_plan_path = REPO_ROOT / "tests" / "fixtures" / "ep4_episode_plan.json"
            self.assertTrue(src_wav.is_file(), f"Missing {src_wav}")
            self.assertTrue(ep4_plan_path.is_file(), f"Missing {ep4_plan_path}")
            ep_plan = json.loads(ep4_plan_path.read_text(encoding="utf-8"))
            s6_clean = strip_audio_tags(ep_plan["scenes"][5]["narration_text"])

        with tempfile.TemporaryDirectory() as td:
            td_root = Path(td)
            audio_dir = td_root / "audio"
            cache_dir = td_root / "cache" / "audio"
            audio_dir.mkdir(parents=True, exist_ok=True)
            cache_dir.mkdir(parents=True, exist_ok=True)

            tmp_wav = audio_dir / "scene_6.wav"
            shutil.copy2(src_wav, tmp_wav)
            dur = probe_duration_sec(tmp_wav)

            # 1. Seed pre-v3 legacy MD5 cache with poor 0.40 alignment
            legacy_md5 = hashlib.md5(
                tmp_wav.read_bytes() + s6_clean.encode("utf-8") + b"hi"
            ).hexdigest()
            stale_words = [
                {"word": "और", "start": 0.0, "end": 0.4},
                {"word": "देवी", "start": 0.4, "end": 5.48},
                {"word": "रेवती", "start": 5.48, "end": 5.92},
                {"word": "का", "start": 5.92, "end": 6.14},
                {"word": "विवाह", "start": 6.14, "end": 6.60},
            ]
            (cache_dir / f"{legacy_md5}.words.json").write_text(
                json.dumps(stale_words, ensure_ascii=False), encoding="utf-8"
            )

            whisper_proxy = default_whisper_factory(self.cfg)
            # 2. Also seed an old bare-list file directly at the v3 cache path to prove payload validation
            v3_cache_path = _words_cache_path(
                tmp_wav,
                s6_clean,
                "hi",
                model_size="base",
                vad_filter=True,
            )
            self.assertIsNotNone(v3_cache_path)
            assert v3_cache_path is not None
            v3_cache_path.write_text(json.dumps(stale_words, ensure_ascii=False), encoding="utf-8")

            words, _ = transcribe_scene_adaptive(
                whisper_model=whisper_proxy,
                wav_path=tmp_wav,
                narration_text=s6_clean,
                language="hi",
                scene_duration=dur,
                use_cache=True,
            )
            aligned, ratio = align_narration_words(
                narration_text=s6_clean,
                whisper_words=words,
                scene_duration=dur,
                wav_path=tmp_wav,
            )
            max_word_dur = max(w["end"] - w["start"] for w in aligned)
            self.assertGreaterEqual(ratio, 0.75, f"Expected Ep 3 Scene 6 recovery ratio >= 0.75, got {ratio}")
            self.assertLess(max_word_dur, 1.5, f"Expected max_word_dur < 1.5s, got {max_word_dur}")

            # 3. Refreshed v3 cache payload must now hit cleanly without re-running Whisper
            cached_payload = json.loads(v3_cache_path.read_text(encoding="utf-8"))
            self.assertEqual(cached_payload.get("aligner_version"), "align_v3")
            self.assertTrue(cached_payload.get("adaptive"))
            with patch.object(whisper_proxy, "transcribe", side_effect=AssertionError("Should hit refreshed cache")):
                words_2, ratio_2 = transcribe_scene_adaptive(
                    whisper_model=whisper_proxy,
                    wav_path=tmp_wav,
                    narration_text=s6_clean,
                    language="hi",
                    scene_duration=dur,
                    use_cache=True,
                )
            self.assertEqual(len(words_2), len(words))
            self.assertGreaterEqual(ratio_2, 0.75)

    def test_09_custom_tts_factory_live_budget_gate_legacy_cache_and_cli_ledger(self) -> None:
        """Verify live-engine Devanagari gate works under custom factory, legacy cache reporting, and CLI temp DB ledger."""
        # 1. Custom tts_factory wrapping ElevenLabsEngine with strict_budget=None must STILL abort <70% Devanagari
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            shutil.copy2(REPO_ROOT / "config.yaml", root / "config.yaml")
            shutil.copy2(REPO_ROOT / "pronunciations_hi.yaml", root / "pronunciations_hi.yaml")
            (root / "build").mkdir(parents=True, exist_ok=True)

            english_line = "[slowly] This is mostly English narration with one देव word."
            plan = _make_hindi_plan([english_line for _ in range(5)])
            for k in ("audio_language", "caption_language", "metadata_language", "thumbnail_language"):
                plan.pop(k, None)  # Explicitly omit v2 keys and thumbnail_spec
            (root / "build" / "episode_plan.json").write_text(
                json.dumps(plan, ensure_ascii=False), encoding="utf-8"
            )

            mock_session = MagicMock(spec=requests.Session)
            mock_session.headers = {}
            mock_session.request.side_effect = AssertionError("HTTP call must never happen when Devanagari < 70%!")

            with self.assertRaises(TTSBudgetError) as ctx:
                build_audio.build_episode_audio(
                    root,
                    tts_factory=lambda cfg, r: ElevenLabsEngine(
                        api_key="sk_test_mock_key_12345",
                        config=cfg,
                        project_root=r,
                        session=mock_session,
                    ),
                    whisper_factory=lambda cfg: _FakeWhisper(),
                    strict_budget=None,
                )
            self.assertIn("Devanagari", str(ctx.exception))
            self.assertEqual(mock_session.request.call_count, 0)

        # 2. Legacy stripped-tag cache hits report synth_text & len(synth_text), AND main() records temp audio_ledger
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            shutil.copy2(REPO_ROOT / "config.yaml", root / "config.yaml")
            shutil.copy2(REPO_ROOT / "pronunciations_hi.yaml", root / "pronunciations_hi.yaml")
            (root / "assets").mkdir()
            (root / "build" / "cache" / "audio").mkdir(parents=True, exist_ok=True)
            cmd_init(root, self.cfg)

            lines = [
                "[slowly, solemn, deep] अमृत के लिए सागर मथा। [pause] पर पहले विष निकला!",
                "[calm, serene] देवता भयभीत हो भागे। [pause] कोई रक्षक न बचा।",
                "[solemn] तब आशा बची—कैलाश के महादेव। [pause] देव शरण में गए।",
                "[calm] शिव ने कहा मैं विष पिऊँगा। [pause] करुणा से हृदय भरा।",
                "[gentle, peaceful] शिव कहलाए—नीलकंठ! [pause] जगत की पीड़ा थाम ली।",
            ]
            plan = _make_hindi_plan(lines)
            (root / "build" / "episode_plan.json").write_text(
                json.dumps(plan, ensure_ascii=False), encoding="utf-8"
            )

            # Seed legacy stripped-tag MP3 cache for all 5 scenes using ElevenLabsEngine
            buf = io.BytesIO()
            t = np.linspace(0.0, 9.0, int(9.0 * 44100), endpoint=False, dtype=np.float32)
            sf.write(buf, (0.3 * np.sin(2.0 * np.pi * 220.0 * t)).astype(np.float32), 44100, format="MP3")
            mp3_bytes = buf.getvalue()

            mock_session = MagicMock(spec=requests.Session)
            mock_session.headers = {}
            mock_session.request.side_effect = AssertionError("Legacy cache should hit with zero HTTP calls!")

            live_engine = ElevenLabsEngine(
                api_key="sk_test_mock_key_12345",
                config=self.cfg,
                project_root=root,
                session=mock_session,
            )
            reps = load_pronunciations(root, self.cfg, lang="hi")
            from sutradhar.audio.elevenlabs_tts import DEFAULT_VOICE_SETTINGS, apply_pronunciations
            from sutradhar.models import EpisodePlan

            ep_obj = EpisodePlan.model_validate(plan, context={"config": self.cfg})
            expected_legacy_texts: list[str] = []
            for idx, sc in enumerate(ep_obj.scenes):
                speed = build_audio._compute_scene_speed(sc, self.cfg, "hi", False, False)
                vs = {**DEFAULT_VOICE_SETTINGS, **self.cfg["tts"].get("voice_settings", {}), "speed": speed}
                clean_t = strip_audio_tags(sc.narration_text)
                tag_t = resolve_scene_tag(sc, idx, len(ep_obj.scenes), self.cfg["tts"]["tag_templates"], False)
                legacy_txt = f"{tag_t} {apply_pronunciations(clean_t, reps)}".strip()
                expected_legacy_texts.append(legacy_txt)
                cache_key = compute_cache_key(legacy_txt, live_engine.voice_id, live_engine.model_id, vs)
                (root / "build" / "cache" / "audio" / f"{cache_key}.mp3").write_bytes(mp3_bytes)

            with patch.dict(os.environ, {"SUTRADHAR_ROOT": str(root)}), patch.object(
                sys, "argv", ["build_audio.py"]
            ), patch.object(build_audio, "default_elevenlabs_factory", return_value=live_engine), patch.object(
                build_audio, "default_whisper_factory", return_value=_FakeWhisper()
            ):
                rc = build_audio.main()
            self.assertEqual(rc, 0)
            self.assertEqual(mock_session.request.call_count, 0)

            man = json.loads((root / "build" / "audio" / "audio_manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(len(man["audio_ledger_ids"]), 5)
            for sc, exp_txt in zip(man["scenes"], expected_legacy_texts):
                self.assertEqual(sc["tts_text_applied"], exp_txt)
                self.assertEqual(sc["billed_chars"], len(exp_txt))
                self.assertNotIn("[pause]", sc["tts_text_applied"])

            # Verify temp episodes.db audio_ledger recorded all 5 cache hits cleanly
            conn = sqlite3.connect(str(root / "episodes.db"))
            rows = conn.execute("SELECT scene_index, billed_chars, cache_hit FROM audio_ledger ORDER BY scene_index").fetchall()
            conn.close()
            self.assertEqual(len(rows), 5)
            self.assertTrue(all(r[2] == 1 for r in rows))
            self.assertEqual([r[1] for r in rows], [len(t) for t in expected_legacy_texts])

            # And verify live REPO_ROOT DB is protected under pytest
            with patch.dict(os.environ, {"PYTEST_CURRENT_TEST": "tests/test_audio_pipeline_v2.py::test_09"}):
                self.assertIsNone(build_audio._resolve_cli_ledger_db(REPO_ROOT))

    def test_10_phase1_sfx_cue_non_drop_bgm_act_cap_tail_fade_and_provenance(self) -> None:
        """Verify Phase 1 mixer fixes (sfx_cue non-drop, <=3 BGM acts, outro fade) & zero-speech BGM."""
        # 1. Both transition_sfx and sfx_cue on the same scene must be scheduled (zero silent drop)
        manifest_both = {
            "audio": {"total_duration_sec": 12.0},
            "scenes": [
                {
                    "scene_index": 1,
                    "start_sec": 0.0,
                    "end_sec": 5.0,
                    "transition_sfx": "whoosh.mp3",
                    "sfx_cue": "chime.mp3",
                    "visual_spec": {"transition_sfx": "whoosh.mp3", "props": []},
                },
                {
                    "scene_index": 2,
                    "start_sec": 5.0,
                    "end_sec": 12.0,
                    "transition_sfx": "whoosh_soft.wav",
                    "sfx_cue": "impact-bass-1.mp3",
                    "visual_spec": {"transition_sfx": "whoosh_soft.wav", "props": []},
                },
            ],
        }
        scheduled = collect_sfx_schedule(REPO_ROOT, manifest_both)
        names = [evt["sfx"] for evt in scheduled]
        self.assertEqual(len(scheduled), 4)
        self.assertIn("whoosh.mp3", names)
        self.assertIn("chime.mp3", names)
        self.assertIn("whoosh_soft.wav", names)
        self.assertIn("impact-bass-1.mp3", names)

        # 2. parse_bgm_schedule enforces <= 3 BGM acts even when 5 mood/track switches are requested
        manifest_5_acts = {
            "audio": {"total_duration_sec": 30.0},
            "scenes": [
                {"scene_index": 1, "start_sec": 0.0, "end_sec": 7.0, "visual_spec": {"bgm_mood": "cosmic"}},
                {"scene_index": 2, "start_sec": 7.0, "end_sec": 11.0, "visual_spec": {"bgm_mood": "dramatic"}},
                {"scene_index": 3, "start_sec": 11.0, "end_sec": 19.0, "visual_spec": {"bgm_mood": "serene"}},
                {"scene_index": 4, "start_sec": 19.0, "end_sec": 22.0, "visual_spec": {"bgm_mood": "wrath"}},
                {"scene_index": 5, "start_sec": 22.0, "end_sec": 30.0, "visual_spec": {"bgm_mood": "sorrow"}},
            ],
        }
        capped = parse_bgm_schedule(REPO_ROOT, manifest_5_acts, self.cfg)
        self.assertLessEqual(len(capped), 3)
        self.assertGreaterEqual(len(capped), 1)
        self.assertAlmostEqual(capped[0]["start_sec"], 0.0, places=3)
        self.assertAlmostEqual(capped[-1]["end_sec"], 30.0, places=3)

        # 3. SFX truncated near outro tail receives micro fade-out and keeps quiet tail >= 0.7s
        with tempfile.TemporaryDirectory() as td:
            td_p = Path(td)
            narr_wav = td_p / "narr.wav"
            _write_two_burst_wav(narr_wav, sr=44100)  # 6.0s w/ 0.85s quiet tail
            out_mix = td_p / "tail_fade_mix.wav"
            tail_manifest = {
                "audio": {"narration_full_path": str(narr_wav), "total_duration_sec": 6.0},
                "bgm_cues": [{"track": "heroic_history.mp3", "start_sec": 0.0, "end_sec": 6.0}],
                "scenes": [
                    {
                        "scene_index": 1,
                        "start_sec": 0.0,
                        "end_sec": 6.0,
                        "sfx_events": [{"sfx": "chime.mp3", "timestamp": 4.5}],  # 2.54s chime clipped at 5.28s
                        "visual_spec": {"props": []},
                    }
                ],
            }
            res = mix_episode_audio(
                REPO_ROOT,
                tail_manifest,
                self.cfg,
                narration_path=narr_wav,
                output_wav_path=out_mix,
                allow_synth_fallback=False,
            )
            self.assertEqual(res["sfx_cues"], 1)
            self.assertAlmostEqual(res["integrated_lufs"], -14.0, delta=0.5)
            tail_silences = [s for s in res["silences"] if s["end"] >= 5.8]
            self.assertTrue(tail_silences and tail_silences[-1]["duration"] >= 0.7)

        # 4. BGM provenance & zero-speech VAD verification + normalized WAV levels
        bgm_dir = REPO_ROOT / "assets" / "audio" / "bgm"
        bgm_files = sorted(bgm_dir.glob("*.mp3"))
        self.assertEqual(len(bgm_files), 8)
        forbidden_names = {
            "veena_devotional_serene.mp3",
            "raga_kiravani_meditative.mp3",
            "veena_viriboni_royal.mp3",
            "cosmic_synth_pad.mp3",
            "orchestral_sarabande_strings.mp3",
        }
        self.assertFalse(any(p.name in forbidden_names for p in bgm_files))

        import re as _re
        import subprocess as _sp
        from faster_whisper import WhisperModel
        from sutradhar.audio.whisper_aligner import resolve_local_whisper_model

        model_name = resolve_local_whisper_model("base", "base", quiet=True)
        vad_model = WhisperModel(model_name, device="cpu", compute_type="int8", local_files_only=True)
        with tempfile.TemporaryDirectory() as td:
            for p in bgm_files:
                w16 = Path(td) / f"{p.stem}_30s.wav"
                _sp.run(
                    ["ffmpeg", "-y", "-loglevel", "error", "-i", str(p), "-t", "30", "-ar", "16000", "-ac", "1", str(w16)],
                    check=True,
                )
                arr, _ = sf.read(str(w16), dtype="float32")
                arr = np.ascontiguousarray((arr / (float(np.max(np.abs(arr))) + 1e-12)) * 0.9, dtype=np.float32)
                segs, _ = vad_model.transcribe(arr, vad_filter=True)
                self.assertEqual([s.text.strip() for s in segs if s.text.strip()], [], f"Unexpected speech in {p.name}")

        sfx_dir = REPO_ROOT / "assets" / "audio" / "sfx"
        for wav_name in ("chain_rattle.wav", "conch_blast.wav", "foot_thud.wav", "metal_clang.wav"):
            proc = _sp.run(
                ["ffmpeg", "-hide_banner", "-i", str(sfx_dir / wav_name), "-af", "volumedetect", "-f", "null", "-"],
                capture_output=True, text=True, check=False,
            )
            m_max = _re.search(r"max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB", proc.stderr)
            self.assertIsNotNone(m_max)
            self.assertGreaterEqual(float(m_max.group(1)), -3.0, f"{wav_name} too quiet: {m_max.group(1)}")
        fc_proc = _sp.run(
            ["ffmpeg", "-hide_banner", "-i", str(sfx_dir / "fire_crackle.wav"), "-af", "volumedetect", "-f", "null", "-"],
            capture_output=True, text=True, check=False,
        )
        m_mean = _re.search(r"mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB", fc_proc.stderr)
        self.assertIsNotNone(m_mean)
        self.assertGreaterEqual(float(m_mean.group(1)), -26.0)


if __name__ == "__main__":
    unittest.main()
