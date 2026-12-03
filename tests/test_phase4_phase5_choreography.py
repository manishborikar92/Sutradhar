"""Phase 4 & Phase 5 unit and integration tests: Lean Composition, Audio Cues, Mix-Hash Caching & QA."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

from pydantic import ValidationError

REPO_ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = REPO_ROOT / "scripts"
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from sutradhar.audio.sound_mixer import (  # noqa: E402
    collect_sfx_schedule,
    compute_audio_mix_hash,
)
from sutradhar.config import load_config  # noqa: E402
from sutradhar.models import (  # noqa: E402
    AudioScriptPlan,
    BgmCue,
    EpisodePlan,
    EpisodePlanV2,
    SfxEvent,
    WordCueRef,
)
from sutradhar.qa.hyperframes_runner import select_storyboard_timestamps  # noqa: E402
from sutradhar.qa.quality_gate import (  # noqa: E402
    validate_audio_mix_contract,
    validate_narrator_lip_sync,
    validate_shot_pacing,
)
from sutradhar.visual.storyboard_composer import (  # noqa: E402
    CompositionError,
    compose_storyboard,
    resolve_v2_episode_inputs,
    resolve_word_cue_time,
)


def _sample_segments() -> list[dict]:
    texts = [
        "[slowly, solemn, deep] ब्रह्मा के एक दिन को प्राचीन भारत में कल्प कहा गया है।",
        "[calm, serene] आधुनिक विज्ञान के अनुसार पृथ्वी की आयु चार अरब वर्ष से अधिक है।",
        "[intense] सूर्य सिद्धांत ने हजारों वर्ष पहले ब्रह्मा के दिन का सटीक गणित लिखा था।",
        "[solemn, deep] जब प्रलय आता है तो संपूर्ण सृष्टि पुनः शांत ब्रह्मांड में लीन होती है।",
        "[gentle, peaceful] यही वैदिक खगोलशास्त्र की अद्भुत दृष्टि और कालगणना का सत्य है।",
    ]
    return [
        {
            "scene_index": idx,
            "narration_text": txt,
            "speaker_role": "narrator",
            "emotion": "calm",
            "emphasis_word": "ब्रह्मा" if idx in (1, 3) else "पृथ्वी",
        }
        for idx, txt in enumerate(texts, 1)
    ]


def _sample_audio_manifest(segments: list[dict]) -> dict:
    scenes_out = []
    cursor = 0.0
    for seg in segments:
        clean = seg["narration_text"].split("] ", 1)[-1]
        toks = clean.split()
        dur = 4.0
        step = dur / max(1, len(toks))
        words = []
        for i, tok in enumerate(toks):
            s = round(i * step, 4)
            e = round((i + 0.85) * step, 4)
            words.append(
                {
                    "word": tok,
                    "start": s,
                    "end": e,
                    "global_start": round(cursor + s, 4),
                    "global_end": round(cursor + e, 4),
                }
            )
        scenes_out.append(
            {
                "scene_index": seg["scene_index"],
                "narration_text": clean,
                "speaker_role": seg["speaker_role"],
                "start_sec": round(cursor, 4),
                "end_sec": round(cursor + dur, 4),
                "duration_sec": dur,
                "alignment_match_ratio": 0.95,
                "words": words,
            }
        )
        cursor += dur
    return {
        "schema_version": "5.0",
        "whisper_model_loaded": "small",
        "audio": {
            "total_duration_sec": round(cursor, 4),
            "whisper_model_loaded": "small",
        },
        "scenes": scenes_out,
    }


def _sample_audio_script_plan() -> dict:
    return {
        "playlist": {
            "create_new": False,
            "playlist_id": 3,
            "title": "Vedic Cosmos & Mysteries of Time",
        },
        "tts_voice": "uuyFQegRan8rpIQCGu9K",
        "bgm_track": "cosmic_mystery.mp3",
        "bespoke_asset_path": "assets/props/surya_siddhanta_kalpa_wheel.svg",
        "youtube_title": "How Ancient India Measured 4.32 Billion Years #Shorts",
        "youtube_description": "Pure English description explaining the Surya Siddhanta Kalpa cycle. #Shorts",
        "youtube_tags": ["Shorts", "Sutradhar", "VedicCosmos", "SuryaSiddhanta"],
        "summary": "Self-contained overview of the Surya Siddhanta Kalpa measurement.",
        "language": "hi",
        "audio_language": "hi",
        "caption_language": "hi",
        "metadata_language": "en",
        "thumbnail_language": "en",
        "thumbnail_spec": {
            "pill": "VEDIC COSMOS",
            "headline_line1": "4.32 BILLION",
            "headline_line2": "YEARS MEASURED",
            "font_weight": 800,
        },
        "scenes": _sample_segments(),
    }


class TestPhase4And5ChoreographyAndQA(unittest.TestCase):
    def setUp(self) -> None:
        self.cfg = load_config(REPO_ROOT)

    def test_01_plan_contracts_bgm_limit_and_retired_v1_fields(self) -> None:
        raw = _sample_audio_script_plan()
        stage1 = AudioScriptPlan.model_validate(raw, context={"config": self.cfg})
        self.assertEqual(len(stage1.scenes), 5)
        ep = EpisodePlan.model_validate(raw, context={"config": self.cfg})
        self.assertEqual(ep.visual_direction_version, "freeform_v3")

        # Retired v1 ScenePlan fields are strictly forbidden
        bad_v1 = _sample_audio_script_plan()
        bad_v1["scenes"][0]["visual_mode"] = "character_drama"
        with self.assertRaises(ValidationError):
            AudioScriptPlan.model_validate(bad_v1, context={"config": self.cfg})

        # More than 3 BGM cues is rejected
        too_many_bgm = _sample_audio_script_plan()
        too_many_bgm["bgm_cues"] = [
            {"mood": "cosmic", "start_sec": 0.0},
            {"mood": "dramatic", "start_sec": 5.0},
            {"mood": "wonder", "start_sec": 10.0},
            {"mood": "serene", "start_sec": 15.0},
        ]
        with self.assertRaises(ValidationError):
            EpisodePlanV2.model_validate(too_many_bgm, context={"config": self.cfg})

    def test_02_mount_composition_word_cues_and_custom_preservation(self) -> None:
        raw = _sample_audio_script_plan()
        raw["bgm_cues"] = [
            BgmCue(track="cosmic_mystery.mp3", start_sec=0.0).model_dump(),
            BgmCue(
                track="wonder_discovery.mp3",
                start_cue=WordCueRef(segment_index=3, word="ब्रह्मा", occurrence=1),
            ).model_dump(),
            BgmCue(track="serene_devotional.mp3", start_sec=16.0).model_dump(),
        ]
        raw["sfx_events"] = [
            SfxEvent(sfx="cosmic_chime.wav", cue_word="कल्प", segment_index=1, occurrence=1).model_dump(),
            SfxEvent(sfx="chime.mp3", cue_word="ब्रह्मा", segment_index=3, occurrence=1).model_dump(),
        ]
        audio_manifest = _sample_audio_manifest(raw["scenes"])
        plan = EpisodePlanV2.model_validate(raw, context={"config": self.cfg})

        t_brahma = resolve_word_cue_time(audio_manifest["scenes"], "ब्रह्मा", segment_index=3, occurrence=1)
        self.assertGreaterEqual(t_brahma, 8.0)

        with tempfile.TemporaryDirectory() as td:
            out_dir = Path(td) / "comp"
            out_dir.mkdir(parents=True, exist_ok=True)
            custom_ep_js = "// agent-custom-episode\nwindow.__customEp = true;\n"
            (out_dir / "episode.js").write_text(custom_ep_js, encoding="utf-8")
            (out_dir / "props").mkdir(parents=True, exist_ok=True)
            (out_dir / "props" / "custom_prop.svg").write_text("<svg xmlns='http://www.w3.org/2000/svg'/>", encoding="utf-8")

            comp = compose_storyboard(
                REPO_ROOT,
                plan,
                audio_manifest=audio_manifest,
                output_dir=out_dir,
                mix_audio=False,
                cfg=self.cfg,
            )
            self.assertEqual(comp.scene_count, 5)
            # Custom episode.js & episode-local prop preserved while shared props mounted
            self.assertEqual((out_dir / "episode.js").read_text(encoding="utf-8"), custom_ep_js)
            self.assertTrue((out_dir / "props" / "custom_prop.svg").is_file())
            self.assertTrue((out_dir / "props" / "surya_siddhanta_kalpa_wheel.svg").is_file())
            self.assertTrue((out_dir / "runtime" / "seek_runtime.js").is_file())

            rt_scenes = comp.episode_runtime["scenes"]
            self.assertEqual(rt_scenes[0]["s0"], 0.0)
            self.assertEqual(rt_scenes[-1]["s1"], 20.0)

            meta = json.loads(comp.compiled_metadata_json.read_text(encoding="utf-8"))
            self.assertEqual(meta["narration_segment_count"], 5)
            self.assertEqual(meta["audio_alignment"]["whisper_model_loaded"], "small")
            self.assertEqual(len(meta["mixer_schedule"]["bgm_cues"]), 3)
            self.assertAlmostEqual(meta["mixer_schedule"]["bgm_cues"][1]["start_sec"], t_brahma, places=3)
            self.assertEqual(len(meta["mixer_schedule"]["sfx_events"]), 2)

            self.assertEqual(validate_narrator_lip_sync(meta, audio_manifest), [])
            self.assertEqual(validate_shot_pacing(meta, max_static_shot_sec=3.0), [])

    def test_03_resolve_v2_inputs_removes_manifest_js_fallback(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            build_dir = root / "build"
            build_dir.mkdir(parents=True)
            (build_dir / "episode_plan.json").write_text("{}", encoding="utf-8")
            (build_dir / "manifest.js").write_text("window.EPISODE_MANIFEST = {};", encoding="utf-8")
            with self.assertRaises(CompositionError):
                resolve_v2_episode_inputs(root, {"paths": {"build_dir": "build"}})

    def test_04_shot_pacing_and_audio_mix_qa_gates(self) -> None:
        # Declared static shot > 5.0s fails
        static_meta = {
            "episode_runtime": {
                "scenes": [
                    {"scene_index": 0, "s0": 0.0, "s1": 7.5, "characters": [{"id": "shiva", "x": 540}], "props": []}
                ]
            }
        }
        errs = validate_shot_pacing(static_meta, max_static_shot_sec=5.0)
        self.assertEqual(len(errs), 1)

        # Freeform runtime segment entries without declared characters/props pass pacing gate cleanly
        freeform_meta = {
            "episode_runtime": {
                "scenes": [{"scene_index": 1, "s0": 0.0, "s1": 9.5, "speaker_role": "narrator"}]
            }
        }
        self.assertEqual(validate_shot_pacing(freeform_meta, max_static_shot_sec=5.0), [])

        # Audio mix contract catches dropped_sfx > 0 and bgm_acts > 3
        bad_mix = {"audio_mix_report": {"bgm_acts": 4, "dropped_sfx": 2}}
        mix_errs = validate_audio_mix_contract(bad_mix, max_bgm_acts=3)
        self.assertEqual(len(mix_errs), 2)
        self.assertEqual(validate_audio_mix_contract({"audio_mix_report": {"bgm_acts": 2, "dropped_sfx": 0}}), [])

    def test_05_shot_aligned_timestamps_and_flat_sfx_collection(self) -> None:
        ranges = [(i * 2.0, (i + 1) * 2.0) for i in range(12)]
        ts = select_storyboard_timestamps(24.0, scene_ranges=ranges, count=15)
        self.assertEqual(len(ts), 15)
        for s0, s1 in ranges:
            mid = round((s0 + s1) * 0.5, 3)
            self.assertIn(mid, ts)

        flat_manifest = {
            "audio": {"total_duration_sec": 20.0},
            "sfx_events": [
                {"sfx": "chime.mp3", "timestamp": 2.5, "gain_db": -2.0, "source": "prop:wheel"},
                {"sfx": "sparkle.mp3", "timestamp": 6.0, "gain_db": -2.0, "source": "shot:2"},
            ],
            "scenes": [],
        }
        sched = collect_sfx_schedule(REPO_ROOT, flat_manifest)
        self.assertEqual(len(sched), 2)
        self.assertEqual(sched[0]["sfx"], "chime.mp3")
        self.assertEqual(sched[1]["sfx"], "sparkle.mp3")

    def test_06_deterministic_mix_hash_sensitivity(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            narr = Path(td) / "narr.wav"
            narr.write_bytes(b"RIFF0000WAVEfmt ")
            bgm = REPO_ROOT / "assets" / "audio" / "bgm" / "cosmic_mystery.mp3"
            sfx = REPO_ROOT / "assets" / "audio" / "sfx" / "chime.mp3"
            bgm_sched = [{"track": "cosmic_mystery.mp3", "path": bgm, "start_sec": 0.0, "end_sec": 10.0, "gain_offset_db": 0.0, "is_fallback": False}]
            sfx_sched = [{"sfx": "chime.mp3", "path": sfx, "start_sec": 2.0, "trim_front_sec": 0.0, "gain_offset_db": -2.0, "source": "test"}]

            h1 = compute_audio_mix_hash(narr, bgm_sched, sfx_sched, self.cfg)
            h2 = compute_audio_mix_hash(narr, bgm_sched, sfx_sched, self.cfg)
            self.assertEqual(h1, h2)

            sfx_sched_mod = [{**sfx_sched[0], "start_sec": 3.0}]
            h3 = compute_audio_mix_hash(narr, bgm_sched, sfx_sched_mod, self.cfg)
            self.assertNotEqual(h1, h3)


if __name__ == "__main__":
    unittest.main()
