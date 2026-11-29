"""Phase 4 & Phase 5 unit and integration tests: Audio-First Multi-Shot Choreography, Mix-Hash Caching & QA Hardening."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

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
    CharacterPlacement,
    EpisodePlan,
    EpisodePlanV2,
    NarrationSegment,
    PropPlacement,
    SfxEvent,
    StoryboardIR,
    VisualShot,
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
        "pillar": "Cosmic & Scientific Paradoxes",
        "tts_voice": "uuyFQegRan8rpIQCGu9K",
        "bgm_track": "cosmic_mystery.mp3",
        "bespoke_asset_path": "canvas_prop:surya_siddhanta_kalpa_wheel",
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
            "theme": "observatory_cosmos",
        },
        "scenes": _sample_segments(),
    }


class TestPhase4And5ChoreographyAndQA(unittest.TestCase):
    def setUp(self) -> None:
        self.cfg = load_config(REPO_ROOT)

    def test_01_two_stage_models_and_retired_v1_fields(self) -> None:
        raw = _sample_audio_script_plan()
        # Stage 1: AudioScriptPlan passes cleanly with storyboard_ir=None
        stage1 = AudioScriptPlan.model_validate(raw, context={"config": self.cfg})
        self.assertIsNone(stage1.storyboard_ir)
        self.assertEqual(len(stage1.scenes), 5)

        # Stage 2: EpisodePlan fails closed without storyboard_ir
        with self.assertRaises(ValidationError):
            EpisodePlan.model_validate(raw, context={"config": self.cfg})

        # Retired v1 ScenePlan fields are strictly forbidden
        bad_v1 = _sample_audio_script_plan()
        bad_v1["scenes"][0]["visual_mode"] = "character_drama"
        with self.assertRaises(ValidationError):
            AudioScriptPlan.model_validate(bad_v1, context={"config": self.cfg})

        # StoryboardIR rejects > 3 BGM cues
        with self.assertRaises(ValidationError):
            StoryboardIR(
                bgm_cues=[
                    BgmCue(mood="cosmic", start_sec=0.0),
                    BgmCue(mood="dramatic", start_sec=5.0),
                    BgmCue(mood="wonder", start_sec=10.0),
                    BgmCue(mood="serene", start_sec=15.0),
                ]
            )

    def test_02_multi_shot_compilation_word_cues_cut_and_flattened_audio(self) -> None:
        raw = _sample_audio_script_plan()
        audio_manifest = _sample_audio_manifest(raw["scenes"])

        # 8 VisualShots decoupled from 5 NarrationSegments!
        shots = [
            VisualShot(
                shot_id="s1_hook",
                start_sec=0.0,
                atmosphere_mode="cosmic_explainer",
                environment_preset="observatory_cosmos",
                framing="wide",
                camera_move="slow_push_in",
                transition_in="fade",
                bgm_mood="cosmic",
                props=[
                    PropPlacement(
                        id="surya_siddhanta_kalpa_wheel",
                        kind="surya_siddhanta_kalpa_wheel",
                        mount="sky",
                        x=540.0,
                        y=540.0,
                        cue_word="कल्प",
                        reveal_mode="scale_pop",
                        sfx="cosmic_chime.wav",
                    )
                ],
                characters=[],
            ),
            VisualShot(
                shot_id="s2_cut_scholar",
                start_cue=WordCueRef(segment_index=1, word="प्राचीन", occurrence=1),
                atmosphere_mode="archival",
                environment_preset="nalanda_archival",
                framing="medium",
                focus_target="left",
                camera_move="drift",
                transition_in="cut",
                transition_sfx="whoosh-cinematic.mp3",
                bgm_mood="cosmic",
                characters=[
                    CharacterPlacement(
                        id="ancient_scholar",
                        role="ancient_scholar",
                        x=420.0,
                        end_x=520.0,
                        surface_type="floor",
                        pose="standing_hero",
                        end_pose="gesture",
                        expr="calm",
                        end_expr="smile",
                        action_at_cue="कल्प",
                    )
                ],
            ),
            VisualShot(
                shot_id="s3_earth",
                start_sec=4.0,
                atmosphere_mode="cosmic_explainer",
                environment_preset="observatory_cosmos",
                framing="close_up",
                focus_target={"x": 540.0, "y": 720.0},
                camera_move="slow_push_in",
                transition_in="cut",
                bgm_mood="wonder",
                props=[PropPlacement(id="earth_globe", kind="earth_globe", mount="sky", x=540.0, y=540.0)],
            ),
            VisualShot(
                shot_id="s4_surya",
                start_sec=8.0,
                atmosphere_mode="archival",
                environment_preset="nalanda_archival",
                framing="wide",
                camera_move="pan_left",
                transition_in="whip",
                bgm_mood="wonder",
                sfx_events=[SfxEvent(sfx="chime.mp3", cue_word="ब्रह्मा", segment_index=3, occurrence=1)],
            ),
            VisualShot(
                shot_id="s5_brahma_cut",
                start_cue=WordCueRef(segment_index=3, word="ब्रह्मा", occurrence=1),
                atmosphere_mode="cosmic_explainer",
                environment_preset="observatory_cosmos",
                framing="medium",
                camera_move="drift",
                transition_in="cut",
                bgm_mood="wonder",
            ),
            VisualShot(
                shot_id="s6_pralaya",
                start_sec=12.0,
                atmosphere_mode="cosmic_explainer",
                environment_preset="observatory_cosmos",
                framing="wide",
                camera_move="slow_pull_out",
                transition_in="iris",
                bgm_mood="dramatic",
            ),
            VisualShot(
                shot_id="s7_outro_a",
                start_sec=16.0,
                atmosphere_mode="dawn_epic",
                environment_preset="kailash_horizon",
                framing="wide",
                camera_move="drift",
                transition_in="fade",
                bgm_mood="serene",
            ),
            VisualShot(
                shot_id="s8_outro_b",
                start_sec=18.0,
                atmosphere_mode="dawn_epic",
                environment_preset="kailash_horizon",
                framing="close_up",
                camera_move="slow_push_in",
                transition_in="cut",
                bgm_mood="serene",
            ),
        ]
        raw["storyboard_ir"] = StoryboardIR(
            shots=shots,
            bgm_cues=[
                BgmCue(track="cosmic_mystery.mp3", start_sec=0.0),
                BgmCue(track="wonder_discovery.mp3", start_sec=4.0),
                BgmCue(track="serene_devotional.mp3", start_sec=16.0),
            ],
        ).model_dump()

        plan = EpisodePlanV2.model_validate(raw, context={"config": self.cfg})
        with tempfile.TemporaryDirectory() as td:
            out_dir = Path(td) / "comp"
            comp = compose_storyboard(
                REPO_ROOT,
                plan,
                audio_manifest=audio_manifest,
                output_dir=out_dir,
                mix_audio=False,
                cfg=self.cfg,
            )
            self.assertEqual(comp.scene_count, 8)
            self.assertGreater(comp.scene_count, len(plan.scenes))

            rt_shots = comp.episode_runtime["scenes"]
            # Continuous [0.0 .. total_duration] coverage
            self.assertEqual(rt_shots[0]["s0"], 0.0)
            self.assertEqual(rt_shots[-1]["s1"], 20.0)
            for i in range(1, len(rt_shots)):
                self.assertAlmostEqual(rt_shots[i]["s0"], rt_shots[i - 1]["s1"], places=3)

            # True 0.0s cut transition
            self.assertEqual(rt_shots[1]["transition_type"], "cut")
            self.assertEqual(rt_shots[1]["transition_duration_sec"], 0.0)

            # Character motion + action cue + narrator speaking=False
            ch1 = rt_shots[1]["characters"][0]
            self.assertFalse(ch1["speaking"])
            self.assertTrue(ch1["acting"])
            self.assertEqual(ch1["end_x"], 520.0)
            self.assertEqual(ch1["end_pose"], "gesture")
            self.assertEqual(ch1["end_expr"], "smile")
            self.assertIsNotNone(ch1["action_local_t"])

            # Framing zoom & focus target
            self.assertEqual(rt_shots[2]["camera"]["framing"], "close_up")
            self.assertEqual(rt_shots[2]["camera"]["focus_y"], 720.0)
            self.assertGreater(rt_shots[2]["camera"]["base_zoom"], rt_shots[0]["camera"]["base_zoom"])

            # Compiled metadata contains flattened mixer_schedule and whisper_model_loaded
            meta = json.loads(comp.compiled_metadata_json.read_text(encoding="utf-8"))
            self.assertEqual(meta["narration_segment_count"], 5)
            self.assertEqual(meta["shot_count"], 8)
            self.assertEqual(meta["audio_alignment"]["whisper_model_loaded"], "small")
            self.assertEqual(len(meta["mixer_schedule"]["bgm_cues"]), 3)
            self.assertGreaterEqual(len(meta["mixer_schedule"]["sfx_events"]), 3)

            # Fail-closed QA validators pass cleanly on this multi-shot composition
            self.assertEqual(validate_narrator_lip_sync(meta, audio_manifest), [])
            self.assertEqual(validate_shot_pacing(meta, max_static_shot_sec=5.0), [])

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
        # Static shot > 5.0s fails
        static_meta = {
            "episode_runtime": {
                "scenes": [
                    {"scene_index": 0, "s0": 0.0, "s1": 7.5, "characters": [{"id": "shiva", "x": 540}], "props": []}
                ]
            }
        }
        errs = validate_shot_pacing(static_meta, max_static_shot_sec=5.0)
        self.assertEqual(len(errs), 1)

        # Shot > 5.0s with end_x motion passes
        animated_meta = {
            "episode_runtime": {
                "scenes": [
                    {"scene_index": 0, "s0": 0.0, "s1": 7.5, "characters": [{"id": "shiva", "x": 440, "end_x": 560}], "props": []}
                ]
            }
        }
        self.assertEqual(validate_shot_pacing(animated_meta, max_static_shot_sec=5.0), [])

        # Audio mix contract catches dropped_sfx > 0 and bgm_acts > 3
        bad_mix = {"audio_mix_report": {"bgm_acts": 4, "dropped_sfx": 2}}
        mix_errs = validate_audio_mix_contract(bad_mix, max_bgm_acts=3)
        self.assertEqual(len(mix_errs), 2)
        self.assertEqual(validate_audio_mix_contract({"audio_mix_report": {"bgm_acts": 2, "dropped_sfx": 0}}), [])

    def test_05_shot_aligned_timestamps_and_flat_sfx_collection(self) -> None:
        ranges = [(i * 2.0, (i + 1) * 2.0) for i in range(12)]
        ts = select_storyboard_timestamps(24.0, scene_ranges=ranges, count=15)
        self.assertEqual(len(ts), 15)
        # Every one of the 12 shots has its midpoint represented in the 15-frame preview sheet
        for s0, s1 in ranges:
            mid = round((s0 + s1) * 0.5, 3)
            self.assertIn(mid, ts)

        # Flat top-level sfx_events work without scenes/storyboard_ir 1:1 indexing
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
