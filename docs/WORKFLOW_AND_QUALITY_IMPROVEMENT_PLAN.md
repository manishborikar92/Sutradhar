# Sutradhar Video Creator AI — Master Audit, Simplification & Improvement Plan

> **Document Status:** Authoritative Implementation Blueprint *(Proposed — awaiting explicit approval before any code, config, database, test, or media asset changes begin).*  
> **Code & Asset Baseline Audited:** Code commit `78384ae` (doc `HEAD 857318d`), live `episodes.db` (`Schema v4`: `4` series, `6` videos, `12` publishing history rows, `12` audio ledger rows), live Episode 6 build artifacts (`build/episode_plan.json`, `build/audio/audio_manifest.json`, `build/composition/storyboard_compiled.json`, `build/qa_report.json`, `build/render_report.json`, `build/final_qa_grid.jpg`, `build/thumbnail.jpg`), and offline unit test suite baseline (`162 passed in 137.96s` with `test_runtime.py` & `test_render_qa.py` ignored; `test_publishing_v2.py -k test_06`: `1 passed`).  
> **Evidence & Epistemic Standard:** Every technical diagnosis below distinguishes **Confirmed Findings** (directly observed in files, FFmpeg/`faster-whisper` measurements, SQLite queries, Chromium DOM telemetry, and rendered contact sheets), **Proposed Architecture & Fixes**, and **Post-Implementation Verification Items** (human listening/visual inspection and local HuggingFace `faster-whisper small` cache provisioning).

---

## 1. Project Objectives & Desired End State

Sutradhar already has a strong deterministic engineering foundation: modular `Canvas2D + DOM` ES runtime (`templates/runtime/`), GSAP `hf-seek` determinism, `HORIZON_Y = 1142` spatial grounding, ElevenLabs `eleven_v4` speech synthesis, FFmpeg `6.5:1` sidechain ducking + 2-pass `loudnorm`, `<= 55 MiB` H.264 encode guardrails, `2:3` cover thumbnails, and YouTube `sardefault.jpg` CDN parity verification.

Yet current outputs still feel templated, static, and overly complex to produce. The desired end state establishes a **simple, high-craft 5-stage workflow** governed by six non-negotiable principles:

1. **Every Video Is a Complete, Self-Contained Story:** Clear opening hook, escalation, conflict, and full resolution in one `9:16` Short—no multi-part viewer dependencies, no cliffhangers, and no episode numbers (such as `"EP 02"`) on thumbnails or plans.
2. **Every Video Belongs to an Appropriate YouTube Playlist:** The AI agent inspects active playlists, automatically selects the best topical match—or creates a new English-titled, well-described playlist—and assigns the video unconditionally during publishing.
3. **Storytelling-Driven Visual Direction (Audio-First):** ElevenLabs voiceover timing drives visual choreography (`12–20` purposeful shots anchored to aligned spoken word timestamps), with smooth character acting, expressive camera framing, sharp cuts, and scene-specific visuals instead of `7–11s` static holds.
4. **Voice-Only Narration by Default:** The host (`sutradhar_narrator`) is strictly opt-in; story characters do not move their lips during third-person narrator voiceover, allowing genuine story characters, deities, and atmospheric/prop shots to lead visually.
5. **Clean Centered Captions & Pure Project-Owned BGM:** Kinetic Hindi captions center symmetrically at `540.0px` (`[192..888]`) inside the Shorts UI clear band, while `assets/audio/bgm/` contains exclusively project-created pure instrumental stems free of external downloads or human speech, layered cleanly with synchronized SFX.
6. **Lean, Crash-Safe Tooling & Validated Quality:** Minimal linear CLI steps (`db_manager`, `build_audio`, `preview_frames`, `render_and_qa`, `publish_youtube`), fail-closed QA gates wired to `config.yaml`, and atomic, recoverable database updates.

---

## 2. Verified Root Causes & Existing Problems (Confirmed Codebase Evidence)

### 2.1 Visual Stagnation & 1-to-1 Narration Lockstep (Confirmed)

* **Hard 1:1 Scene Count Lock:** Both `verify_plan_audio_parity` (`scripts/sutradhar/visual/storyboard_composer.py` L366–L373) and `EpisodePlan.validate_scenes_and_originality` (`scripts/sutradhar/models.py` L872–L876) fail closed unless `len(plan.scenes) == len(storyboard_ir.scenes) == len(audio_manifest["scenes"])`.
* **Long Static Holds (`7.4s–10.7s` per Visual):** Because each `ScenePlan` is also an ElevenLabs TTS paragraph (`8–35` words per `docs/INSTRUCTIONS.md` L41), natural Hindi delivery yields `6` long segments in Episode 6 (`build/audio/audio_manifest.json` durations: `[9.389s, 8.792s, 10.678s, 7.408s, 7.879s, 8.605s]`; mirrored verbatim in `build/composition/storyboard_compiled.json` `episode_runtime.scenes`).
* **Zero Intra-Scene Visual Evolution:** Although `build_audio.py` already writes per-word `global_start` / `global_end` timestamps to `build/audio/audio_manifest.json` *before* visuals compile:
  * `scene_director.js` (`drawSingleScene`, L92–L392) draws one static backdrop, prop configuration, `pose`, `expr`, and `x` per scene for the entire duration.
  * `seek_runtime.js` (`applyCameraTransform`, L142–L159) applies only slow sinusoidal zoom/drift around canvas center—zero shot framing switches (`wide`, `medium`, `close_up`), focus targets, or timed character translation.
  * `props_library.js` (`drawPropList`, L1753–L1814) ignores `PropPlacement.cue_word` visually (`magnifying_sector_lens` L1697–L1698 hardcodes `progress ?? 1.0`, `pop ?? 1.0`).
  * **Observed in Episode 6 (`build/final_qa_grid.jpg` & `episode_runtime.scenes`):** Frames `#1–#3` (`0.25s–7.91s`) stay locked on one mountain framing; `surya_siddhanta_kalpa_wheel` repeats in `5` of `6` scenes (`0–4`) with `cue_word: None` on all props; `ScenePlan.diagram_rig: "spacetime_comparator"` on scene 4 was ignored in `#9` because `StoryboardIR` placed `earth_globe`; and `#11–#12` narrate cosmic dissolution (*Pralaya*) inside pink purple palace pillars (`brahmaloka_sabha`).
* **Broken `"cut"` Transition:** `storyboard_composer.py` L826 hardcodes `"transition_duration_sec": 0.36 if scene_idx > 0 else 0.0`, while `scene_director.js` L445–L458 branches only on `"iris"`, `"whip"`, and `"dip"`—falling through to `drawAlphaCrossfade` (`0.36s` dissolve) even when `transition_type == "cut"`.
* **Motion Gate False Confidence:** `quality_gate.py` checks `static_fraction <= 0.15` (`extractplanes=y` diff floor `0.35`, L300–L366). Episode 6 passes easily (`static_fraction = 0.0461`, `build/qa_report.json`) solely from twinkling stars, subtle camera drift, and spinning dial hands while story visuals stay static.
* *(Correction vs. Prior Plan)*: Inspection of `scene_director.js` L413–L461 shows `#contextual-overlay` (`z-index: 18`) fades in cleanly from `opacity = 0` at `localT = 0` (`fadeIn = smooth(localT / 0.35)`). There is **no** `#contextual-overlay` clipping/z-order bug around `"iris"`; the circular dark halo seen in `build/final_qa_grid.jpg` `#6` is simply `drawRadialIrisWipe` transitioning from daylight archway (`#4–#5`) into dark cosmos (`#6`).

### 2.2 Narrator Character Overuse, Cover Defaults & Lip-Sync/Gesture Coupling (Confirmed)

* **Third-Person Lip-Sync Bug (`storyboard_composer.py` L663–L669):**
  ```python
  speaking = (
      (sc_plan.speaker_role == "character_dialogue" and preset_key == sc_plan.primary_character)
      or (
          sc_plan.speaker_role == "narrator"
          and (preset_key == "sutradhar_narrator" or preset_key == sc_plan.primary_character or len(runtime_chars) == 0)
      )
  )
  ```
  When `speaker_role == "narrator"`, this forces `speaking = True` on `sutradhar_narrator`, `primary_character`, and whichever character is first in the scene (`len(runtime_chars) == 0`). Verified in `build/composition/storyboard_compiled.json`: all `6` Ep 6 scenes have `speaker_role == "narrator"`, yet **all `6` compiled scenes set `speaking = True`** on `ancient_scholar`, `sutradhar_narrator`, and `brahma`.
* **Hidden Animation Dependency in `scene_director.js` L364–L365 (Newly Identified):**
  ```js
  const autoArmLift = (ch.speaking && isExpressivePose) ? (0.25 + Math.sin(t * 2.2) * 0.25) : 0.0;
  const autoTurn = (ch.turn ?? 0) + (ch.speaking ? Math.sin(t * 1.4 + cx * 0.01) * 0.04 : 0);
  ```
  Because subtle arm and head motion (`autoArmLift`, `autoTurn`) currently fire *only* when `ch.speaking` is true, simply fixing `speaking = False` for narrator voiceover without decoupling expressive acting in `scene_director.js` would freeze silent characters' gestures.
* **Host Overuse & Cover Templates:** SQLite `episodes` rows (`Ep 1..6` `script_json`) confirm `sutradhar_narrator` appeared in `1/7`, `3/6`, `5/7`, `1/7`, `4/6`, and `2/6` scenes across Episodes `1..6`. `thumbnail_builder.py` (`THEME_COVER_CONFIGS`, L77–L106) defaults both `"cosmic_explainer"` and `"observatory_cosmos"` covers to `"sutradhar_narrator"`. Visually (`build/thumbnail.jpg` vs `build/final_qa_grid.jpg`), `build/thumbnail.jpg` also carries an episodic counter badge (`"VEDIC COSMOS • EP 02"`), and `docs/INSTRUCTIONS.md` never advises voice-only narration or `0`-character vista/prop shots.

### 2.3 Horizontal Caption Misalignment & Configuration Drift (Confirmed)

* **Asymmetric CSS Box (`templates/runtime/captions/captions.html.jinja2` L22–L36):** `.caption-group` uses `left: 52px; right: 204px; top: 1244px; max-height: 148px; padding: 12px 10px;`.
* **Measured Evidence:** `build/qa_report.json` (`geometry_gate.chromium_probe.caption_checks`, L68–L135) measures `"left": 62, "right": 866, "width": 804` across all `6` sampled timestamps—giving horizontal center `(62 + 866) / 2 = 464.0px` on a `1080px` stage (**`76px` left of `540.0px` center**), visibly off-center beneath centered characters in `build/final_qa_grid.jpg` (`#11–#15`). *(Note: `caption_checks` text renders concatenated like `"आधुनिकविज्ञानसेहजारों"` because flex `gap: 4px 10px` separates word `<span>`s without whitespace characters.)*
* **Shorts Safe-Zone Geometry Verified (`node_modules/hyperframes/dist/chunk-5EJ2MQQN.js` L170–L174):** HyperFrames `--safe-zone shorts` defines `clearBandsTopToBottom: [[288, 1248, 48, 888]]` (`192px` right margin avoids Shorts engagement icons at `X = 888..1080`). Using symmetric insets **`left: 192px; right: 192px;`** yields `[192..888]` (`696px` width), which **stays 100% clear of `X > 888`** while centering mathematically at **`(192 + 888) / 2 = 540.0px`**. In Episode 6 (`build/composition/captions/captions_data.js`), all `32` cues contain `2–4` words (max `26` chars), fitting cleanly inside `696px x 148px` at `46px` Devanagari (`2` lines `~138px`).
* **Window Count & Hardcoded Artifacts:** `captions.html.jinja2` L98 defaults `max_window_words | default(5)` (`storyboard_composer.py` L1033 never passes it), while `caption_builder.py` L117 groups `chunk_max_words=4`. The `[52..876]` asymmetry is locked into `assets/manifest.yaml` L18–L22 (`composition_defaults.safe_zones.caption_band_xyxy: [52, 1246, 876, 1390]`), `docs/INSTRUCTIONS.md` L129, and `tests/test_runtime.py` L842–L843.

### 2.4 BGM Contamination, SFX Drops & Unwired `config.yaml` QA Thresholds (Confirmed)

* **BGM Speech Contamination & External Provenance:** Re-verified across all `9` MP3s in `assets/audio/bgm/` using `ffprobe`, FFmpeg `volumedetect`, spectral FFT, and `faster-whisper` (`base` int8, `vad_filter=True` on peak-normalized 60s segments):
  * `veena_devotional_serene.mp3` & `raga_kiravani_meditative.mp3` (downloaded from Wikimedia Commons) contain **confirmed spoken English voice introductions** (`1.7s–15.8s` lecture intro with `77.6%` energy in `300–3400 Hz`; `0.0s–2.0s` spoken announcement with `57.6%` mid-band). `veena_devotional_serene.mp3` leaked into **Episodes 5 & 6** via `bgm_mood: "serene"`.
  * Three other Wikimedia files (`veena_viriboni_royal.mp3`, `cosmic_synth_pad.mp3`, `orchestral_sarabande_strings.mp3`) violate the project-created-only BGM policy.
  * Only `4` project-created BGM beds remain (`cosmic_mystery.mp3`, `dramatic_mythology.mp3`, `sorrow_tragedy.mp3`, `tense_confrontation.mp3`), all quiet FFmpeg sine/noise drones (`mean_volume` `-38.1` to `-46.1 dB`; `sorrow_tragedy` `97.7%` and `tense_confrontation` `99.4%` energy `< 200 Hz`), generated by now-deleted `scripts/build_assets.py`.
* **SFX Library & Pipeline Defects:**
  * All `36` SFX files (`17` repo `.wav`, `19` Pixabay `.mp3` verified byte-identical to HyperFrames `media-use/audio/assets/sfx/`) contain **`0` speech detections** under Whisper VAD scan. Two MD5-identical duplicate pairs exist (`click-soft.mp3 == click.mp3`, `whoosh-short.mp3 == whoosh.mp3`, already noted in `assets/audio/sfx/CREDITS.md`), and `5` repo WAVs are severely under-leveled (`mean_volume` `-34.3` to `-46.0 dB`).
  * `sound_mixer.py` L303 (`trans_sfx = ... or sc.get("transition_sfx") or sc.get("sfx_cue")`) **silently drops `sfx_cue`** whenever `transition_sfx` is set—verified in Ep 6 `episode_plan.json`, where `4` of `6` scenes dropped `chime.mp3`, `impact-bass-1.mp3`, and `sparkle.mp3`.
  * `PropPlacement` (`models.py` L390) and `SceneVisualSpec` (`models.py` L434) set `extra="forbid"` without `sfx` / `sfx_events` / `bgm_cues` fields, and `storyboard_composer.py` L976–L993 omits `bgm_cues` / `sfx_events` when building `mixer_manifest`.
  * `sound_mixer.py` L222–L231 & L297–L327 assume 1:1 indexing with `ir_scenes[idx]`, L66 truncates BGM LUFS analysis at `-t 45`, `parse_bgm_schedule` allows unbridled mood switches (Ep 6 ran `5` BGM acts in `52.75s`), `config.yaml` L116–L129 `sfx_tracks` omits `4` WAVs & all `19` MP3s, and both `preview_frames.py` L72 and `render_and_qa.py` L75 invoke full `compose_storyboard(..., mix_audio=True)`.
* **Dead `config.yaml` KinoCut Thresholds (Newly Verified Bug):** `config.yaml` L93–L95 places `kinocut_min_score: 80`, `kinocut_dark_min_score: 88`, and `kinocut_default_min_score: 55` indented under **`audio_mastering:`**, while `quality_gate.py` L456–L459 reads **`cfg.get("qa", {})`**, silently ignoring `config.yaml`.

### 2.5 Dual Schemas, TTS Cache Drift, Local Whisper Gap & Dead Config (Confirmed)

* **Overloaded Legacy/v2 `ScenePlan` (`models.py` L482–L524):** Carries ~21 legacy v1 fields (`visual_mode`, `backdrop_rig`, `diagram_rig`, `active_diagram_stage`, `secondary_character`, `tertiary_character`, `callout_headline`, `callout_subtext`, `action_gesture`, `mood_palette`, `particle_theme`, `camera_motion`, `transition_type`, `fx_theme`, `vfx_elements`, `characters`, `pose_preset`, `expression_preset`, `infographic_type`, `infographic_text`, `expression_change`) plus duplicate `visual_spec`. Only narration, TTS/speed/pause, `speaker_role`, `primary_character`, `emphasis_word`, and `sfx_cue` are actually read downstream.
* **TTS Cache Hash Divergence:** `build_audio.py` L417 writes `compute_scene_sha256` to `audio_ledger` while `ElevenLabsEngine.__init__` (`elevenlabs_tts.py` L482) defaults `cache_algo = "md5"` (unit-tested for `len == 32` in `test_elevenlabs_engine.py` L106). `is_scene_cached()` already resolves both `sha256` and `md5`.
* **Whisper Local Cache Discrepancy:** Verified directly in local cache `C:\Users\manis\.cache\huggingface\hub`: `models--Systran--faster-whisper-small` has **zero `model.bin` files** (`[]`), while `models--Systran--faster-whisper-base` has `model.bin`. Consequently, `whisper_aligner.py` (`L241–L292`) silently falls back from documented `small` to `base` at runtime.
* **Dead Config & Internal Package Coupling:** `config.yaml` `contextual_text` (L42–L46) is unread; `video.render_quality: high` (L71) is ignored by `render_optimizer.py` L236 (`quality="standard"`); `config.py` L192–L206 & `build_audio.py` L232–L249 still validate/handle removed keys `target_duration_range` / `format_pacing`. Additionally, internal package modules (`quality_gate.py` L45, `thumbnail_verifier.py` L263, `thumbnail_builder.py` L19, `db.py` L526) reference top-level `scripts/` facades (`thumbnail_utils`, `db_manager`) rather than internal `sutradhar.*` imports.

### 2.6 Over-Engineered Series Database, Missing Standalone Playlists & Crash Gap (Confirmed)

* **Live `episodes.db` (`Schema v4`) Reality:**
  * `series` contains `4` rows (`series_id` `1..4`: *Shani Katha — Cosmic Justice* / `PLH-P2bxD4o-I`, *Hidden History of Ancient India* / `PLZpM1QZQbBWw`, *Vedic Cosmos & Mysteries of Time* / `PLfT89QTc7oLs`, *Shiva Katha — Sacred Legends* / `PLJIN83b2XMNc`), all `total_planned_episodes = NULL`, `status = 'ACTIVE'`, with `3,040–3,675 B` `series_bible_json` blobs planning `[1, 2, 3]` future episodes (`series` `1` & `4` store Hindi Devanagari in `arc_summary`).
  * `episodes` contains `6` `PUBLISHED` rows (`episode_id` `1..6`), all `content_format = 'episodic_series'` (`Ep 1–2` have `metadata_language = 'hi'`, `'v1_legacy_svg'`; `Ep 3–6` have `'en'`, `'v2_storycraft'`).
  * `publishing_history` holds `12` rows (`history_id` `1..12`), including Ep 3 replacement lineage; `history_id = 10` (`Ep 4` `THUMBNAIL_UPDATED`) logged `playlist_id = None` and `status = 'SUCCESS'`.
  * `audio_ledger` holds `12` billing rows (`Ep 5` & `Ep 6`), **all `12` with `episode_id = NULL`**.
* **Structural & Workflow Failures:**
  1. **Forced Multi-Part Pre-Planning:** `models.py` (`validate_story_completeness`, L917–L933) already prohibits forward cliffhangers across every format (`standalone`, `episodic_series`, `serial`), yet `NewSeriesPlan` / `SeriesBible` (`models.py` L257–L382) and `db_manager.py --create-series` require creating `build/new_series_plan.json` with 3-episode bibles and pre-reserved `planned_bespoke_asset` slugs before using a new theme.
  2. **`standalone` Excludes YouTube Playlists Completely:** Because `youtube_playlist_id` only exists on `series` (`db.py` L44), `content_format == "standalone"` skips playlist creation/lookup (`youtube_client.py` L275, L358, L470; `db.py` L1192–L1294), writing `series_id = NULL`, `episode_number_in_series = NULL`, and `playlist_id = NULL`.
  3. **`56,650 B` `--context` Bloat & Duplicate Tail Key:** Running `scripts/db_manager.py --context` emits **`56,650 B`** on just `6` videos: `active_series_list` takes `35,915 B` (dumping full `series_bible_json` blobs + summaries) and `active_series` adds **`7,783 B`** by verbatim duplicating **`active_series_list[-1]`** (`db.py` L910)—**`77.1%` (`43,698 B`)** of the output.
  4. **Rigid Playlist Locks & Placeholder YouTube Descriptions:** `record_published_episode` (`db.py` L1306–L1354) and `verify_active_series_continuity_readonly` (`build_audio.py` L90–L148) force exact equality on `series_title`, `pillar`, `tts_voice`, `bgm_track`, and sequential `episode_number_in_series == completed_episodes + 1` (`idx_unique_non_failed_episode_slot`). Series 2's missing `bgm_track = 'epic_history.mp3'` locks the series unless manually altered. Meanwhile, `series` has no English description field, so `metadata_policy.py` (`L311, L334`) and `youtube_client.py` (`L573`) write placeholder descriptions (`f"Sutradhar Series: {clean_title}"`).
  5. **Playlist Privacy Downgrade Bug (`youtube_client.py` L551 & L577 — Newly Identified):** In `update_playlists()`, when `cfg["publishing"]["upload_mode"] != "public"` (e.g. `private_review` during test runs), `playlist_privacy` becomes `"private"`, and L577 updates *all* active live public playlists on YouTube to **`"private"`**!
  6. **Sequential Couplings & Mid-Publish Crash Risk:** `thumbnail_verifier.py` L291 couples legacy `Ep 1–2` CDN exemption to `global_episode_number < 3`; `build_audio.py` leaves `audio_ledger.episode_id = NULL` on publish; and `youtube_client.py` L494–L516 records `upload_status = "FAILED"`, `video_id = None` and skips DB commit if playlist/thumbnail API steps fail after `videos().insert` has already uploaded a live video to YouTube.

---

## 3. Recommended Target Architecture & Core Decisions

Rather than patching incremental workarounds onto the legacy `series`/`ScenePlan` abstractions, the cleanest architecture adopts **two orthogonal simplifications** paired with targeted runtime, caption, audio, and QA repairs:

1. **Playlist-First, Non-Sequential Data Model (`Schema v5`: `playlists` + `videos`):**
   * Replace `series` / `episodes` / `series_bible_json` / `content_format` / `--create-series` with **`playlists`** (title, English description, `youtube_playlist_id`, privacy, status) and **`videos`** (`playlist_id INTEGER NOT NULL`, `pillar`, `bgm_track`, script, research, URLs, QA metrics).
   * **Why rename tables instead of keeping `series` + `episodes`?** Keeping `series` and `episodes` perpetuates multi-part framing (`episode_number`, `completed_episodes`, `standalone` overrides) across SQL, Pydantic models, and agent context. Clean table renaming (`series -> playlists`, `episodes -> videos`) with 1:1 PK preservation makes the domain model self-explanatory and removes all ambiguous `NULL` `series_id` branches.
   * **Why require `playlist_id NOT NULL` on `videos`?** By ensuring the local `playlists` row (existing or newly declared `PlaylistSelection`) is resolved or inserted cleanly inside SQLite *before/during* publish recording, **every** video—including crash-recovered `UPLOADED` rows—always links to a playlist without orphaned NULL states.
   * **Retained High-Value DB Capabilities:** Pillar rotation across `channel.pillars` (`['Ancient Epics & Lore', 'Hidden History', 'Cosmic & Scientific Paradoxes']`), topic/bespoke-asset deduplication, `publishing_history`, `audio_ledger` (with `video_id` linked on publish), and live channel/CDN parity checks.

2. **Audio-First Multi-Shot Timeline (`NarrationSegment` + `VisualShot`):**
   * Separate **spoken narration structure** (`NarrationSegment`, `5–8` cohesive speech blocks for natural ElevenLabs v4 prosody, optional pre-audio visuals) from **visual choreography** (`StoryboardIR.shots`: `12–20` `VisualShot`s anchored to word cues or exact seconds from `build/audio/audio_manifest.json`).
   * **Why decouple SFX/BGM compilation inside `storyboard_composer.py`?** Instead of having `sound_mixer.py` guess scene indices (`ir_scenes[idx]`), `storyboard_composer.py` resolves all shot `transition_sfx`, `prop.sfx` `cue_word`s, `sfx_events`, and `<= 3` `bgm_cues` to **exact float seconds** and passes a unified flat audio cue manifest to `sound_mixer.py`.
   * **Why hash-cache `master_mix.wav` instead of skipping `mix_audio` in `preview_frames.py`?** Inspecting HyperFrames shows `hyperframes check --strict` without `--no-craft` inspects audio tracks (`<audio id="master-audio">`). Computing a deterministic mix hash over narration + BGM/SFX schedule + `audio_mastering` config lets `preview_frames.py` and `render_and_qa.py` reuse an unchanged `master_mix.wav` instantly while automatically remixing whenever audio cues change.

3. **Pure Project-Owned Instrumental BGM & Native Python/FFmpeg Synthesis:**
   * Remove all 5 Wikimedia BGM files and expand project-created pure-instrumental stems to **6–8 distinct moody/harmonic tracks** generated via a committed script (`scripts/generate_bgm_library.py`) using **`numpy` + `soundfile` + `ffmpeg`** (already present in `requirements.txt`—no new Python dependencies needed). Keep `allow_synth_fallback=False` in runtime mixing so broken references never degrade silently into raw sine tones.

4. **Symmetric Centered Captions & Voice-Only Acting Runtime:**
   * Center `.caption-group` at **`left: 192px; right: 192px;`** (`[192..888]`, width `696px`, center **`540.0px`**, zero encroachment on `X > 888` Shorts UI), pass explicit `max_window_words: 4` into `captions.html.jinja2`, fix narrator lip-sync (`speaking = False` whenever `speaker_role == "narrator"`), and separate silent expressive character motion (`acting` head/arm/pose/x keyframes) from mouth animation in `scene_director.js`.

---

## 4. Component Disposition Matrix (Retain, Improve, Consolidate, Replace, Remove)

| Component / Module | Decision | Technical Action |
| :--- | :--- | :--- |
| **`templates/runtime/` (`seek_runtime.js`, `atmosphere_v1.js`, `architectural_stage.js`, `character_engine.js`, `props_library.js`, `transitions.js`, `styles.css`, `index.html.jinja2`)** | **Retain & Extend** | Preserve `hf-seek`, `mulberry32`, `traceCapsule` hands/faces, `HORIZON_Y = 1142` grounding, peak clamping, and throttled grain. Add shot framing zooms/focus (`applyCameraTransform`), character `x -> end_x` translation + timed `action_at_cue` pose/expr switches, decoupled silent `acting` arm/head motion (`scene_director.js`), `prop.reveal_local_t` / progressive `stage` reveals (`props_library.js`), true `0s` `"cut"`, and unify `#captions` `z-index`. |
| **`captions.html.jinja2`, `caption_builder.py`, `whisper_aligner.py`** | **Retain & Repair** | Preserve Whisper + RMS burst snapping + em-dash compound highlighting. Center `.caption-group` at `192px` symmetric insets (`540.0px` center), wire `max_window_words = 4` from `config.yaml`/`storyboard_composer.py`, update `manifest.yaml` `caption_band_xyxy`, and make Whisper `small` vs `base` fallback state explicit in manifests/QA reports. |
| **`sound_mixer.py` & `elevenlabs_tts.py`** | **Retain & Repair** | Preserve `eleven_v4` Viraj, tag-preserving pronunciations, `6.5:1` ducking, and 2-pass `loudnorm`. Fix dropped `sfx_cue` (L303), consume flat resolved `sfx_events`/`bgm_cues`, enforce `1 <= bgm_acts <= 3`, remove `-t 45` BGM LUFS limit, add short fade-out when `max_sfx_dur` clips an SFX at the outro tail, hash-cache `master_mix.wav`, report `dropped_sfx` cleanly, and default `ElevenLabsEngine.cache_algo` to `"sha256"` (keeping MD5 cache read fallback). |
| **Audio Assets (`assets/audio/bgm/` & `sfx/`)** | **Purge & Rebalance** | Delete all `5` Wikimedia BGM tracks; synthesize/enrich **6–8 pure-instrumental project stems** via committed `scripts/generate_bgm_library.py`; remove duplicate MD5 SFX pairs (`click-soft.mp3`, `whoosh-short.mp3`), normalize `5` quiet repo WAVs (`chain_rattle`, `fire_crackle`, `foot_thud`, `conch_blast`, `metal_clang`), classify UI-only MP3s in `manifest.yaml`, and drop `curtain_whoosh.wav` from default story cues. |
| **Database (`docs/schema.sql`, `sutradhar/db.py`, `scripts/db_manager.py`)** | **Replace with Schema `v5`** | Migrate `series` + `episodes` -> `playlists` + `videos` cleanly (saving pre-migration backup `episodes.v4.backup.db`). Drop `--create-series`, `build/new_series_plan.json`, `series_bible_json`, slot indexes, and continuity attribute locks. Slim `--context` to `<= 10 KiB`. Link `audio_ledger.video_id` on publish. Support `--create-playlist` (optional helper), idempotent `--record-published`, and `--repair`. |
| **Pydantic Contracts (`sutradhar/models.py`)** | **Replace & Consolidate** | Remove `SeriesBibleEpisode`, `SeriesBible`, `NewSeriesPlan`, `content_format`, `series_*`, `episode_number_in_series`, `global_episode_number`, and `~21` dead v1 `ScenePlan` fields. Introduce `PlaylistSelection`, `NarrationSegment`, `VisualShot`, `BgmCue`, `SfxEvent`, plus two-stage validation (`AudioScriptPlan` -> `EpisodePlan`). |
| **Publishing (`sutradhar/publishing/`, `scripts/publish_youtube.py`)** | **Improve & Harden** | Replace `resolve_or_create_series_playlist` with `resolve_or_create_playlist` supporting AI descriptions, normalized collision checks, and 100% playlist attachment. Add crash-safe `UPLOADED` state persistence before playlist/thumbnail steps, replace `--update-playlists` with privacy-safe `--sync-playlists`, replace `global_episode_number < 3` exemption with `visual_direction_version == 'v1_legacy_svg'`, and fix `thumbnail_verifier.py` -> `sutradhar` internal imports. |
| **Visual Compiler & Thumbnails (`storyboard_composer.py`, `thumbnail_builder.py`)** | **Fix Bugs & Decouple** | Replace 1:1 parity with `NarrationSegment` + `VisualShot` compilation over `[0..total_duration_sec]`, word-cue occurrence matching, `speaker_role == "narrator"` -> `speaking = False`, `0.0s` `"cut"` duration, resolved `mixer_manifest` events, and remove default `sutradhar_narrator` covers from `THEME_COVER_CONFIGS` (`cosmic_explainer`, `observatory_cosmos`). Remove `"EP NN"` numbering from thumbnail specs. |
| **QA & Encoding (`quality_gate.py`, `hyperframes_runner.py`, `render_optimizer.py`)** | **Retain & Harden** | Retain dual KinoCut, `<= 55 MiB`, `2:3` crop, `hf-seek` parity, and `ebur128`. Add horizontal caption-center gate (`abs(center_x - width/2) <= 2px`), shot hold ceiling (`<= 5.0s` without internal keyframe motion), `speaking == False` narrator check, `bgm_acts <= 3`, `dropped_sfx == 0`, shot-aligned preview sampling, wire `video.render_quality`, and read `qa:` config properly. |
| **CLI & Legacy Wrappers (`scripts/*.py`)** | **Streamline** | Move from 6 commands + conditional `--create-series` to **5 linear daily commands** (`db_manager --context` -> `build_audio` -> `preview_frames` -> `render_and_qa` -> `publish_youtube`). Fix internal `sutradhar/` modules importing top-level `scripts/thumbnail_utils.py` or referencing `db_manager`; keep `scripts/thumbnail_utils.py` and `scripts/elevenlabs_engine.py` intact as thin test/CLI facades unless intentionally retired later. Delete `manifest.js` fallback in `storyboard_composer.py` L206 after migrating tests. |
| **Prop, Env & Font Metadata (`assets/`)** | **Clean** | Register `surya_siddhanta_kalpa_wheel` in `assets/manifest.yaml` (`21` props), strip `legacy_svg_path` from `5` prop JSONs & `4` manifest entries, set `"include_curtains": false` on `dwaraka_durbar.json`, mark `sutradhar_narrator` opt-in in `manifest.yaml`, and either utilize or cleanly document/prune unused font families (`Cormorant Garamond`, `Rozha One`, `Tiro Devanagari Hindi`). |

---

## 5. Target Documentation Structure & Responsibilities

*Constraint Notice:* `tests/test_publishing_v2.py` (`test_06_documentation_manifests_and_context_consistency`, L614–L675) currently asserts literal `16`-section headings (`## 1.`..`## 16.`, `180–450` lines), tokens (`"faster-whisper small"`, `"<= 55 MiB"`, `"rect.bottom <= 1395px"`, `"6.5"`, `"sardefault.jpg"`, `"publish_youtube.py"`), and `cmd_context()["schema_version"] == 4` against `docs/INSTRUCTIONS.md`, `docs/SETUP_AND_OPERATIONS.md`, and `README.md`. Live operational docs therefore update in lockstep with **Phase 2** (`schema.sql`, `db.py`, `test_06` `schema_version == 5` check) and **Phase 5** (`INSTRUCTIONS.md` rewrite & final `test_06` contract alignment).

| Document | Clear Scope & Ownership | Update Phase | Planned Actions |
| :--- | :--- | :--- | :--- |
| **`docs/WORKFLOW_AND_QUALITY_IMPROVEMENT_PLAN.md`** | Master audit, architecture blueprint, DB `v5` spec, audio provenance policy, and execution checklist. | **Current** | Single pre-implementation source of truth (no sibling doc duplication). |
| **`docs/schema.sql`** | Authoritative SQLite `Schema v5` DDL (`playlists`, `videos`, `publishing_history`, `audio_ledger`). | **Phase 2** | Rewrite DDL cleanly for Schema `v5`, synchronized byte-for-byte with `sutradhar/db.py`. |
| **`docs/ARCHITECTURE.md`** | Maintainer reference: system topology, DB `v5` entity design, Canvas2D determinism, DSP/KinoCut math, CDN parity. | **Phase 2 & 5** | Update DB & CLI sections in Phase 2 (`v5`), then absorb low-level rendering/DSP constants relocated out of `INSTRUCTIONS.md` in Phase 5. |
| **`docs/SETUP_AND_OPERATIONS.md`** | Environment installation, ElevenLabs/OAuth secrets, daily 5-step runbook, playlist sync & DB crash recovery. | **Phase 2 & 5** | Remove `--create-series` / `new_series_plan.json` from the operational Mermaid diagram and CLI runbook; document `--sync-playlists`, `--record-published`, and `--repair`. |
| **`docs/INSTRUCTIONS.md`** | **Lean AI Video Creator Playbook** (read before producing any Short). | **Phase 5** | Focus cleanly on (1) Topic Research + Playlist Matching/Creation (`--context`), (2) Self-Contained Scriptwriting (`NarrationSegment`), (3) ElevenLabs Audio-First (`build_audio.py`), (4) Multi-Shot Visual & Sound Choreography (`VisualShot`, Camera, Voice-Only Rule, Captions, BGM/SFX + worked JSON example), (5) Pre-Render Inspection & Auto-Playlist Publish. Move FFmpeg/GSAP/codec internals to `ARCHITECTURE.md`. |
| **`docs/ASSET_AUTHORING.md`** | Optional contributor guide for creating new characters, environments, Canvas2D props, and BGM/SFX. | **Phase 5** | Extracted out of `INSTRUCTIONS.md` so daily AI generation prompts stay focused on storytelling instead of low-level rig code. |
| **`README.md`** | Project overview, 5-step quickstart, repo map, doc links, test commands. | **Phase 2 & 5** | Update props count (`17` -> `21`), DB version (`v4` -> `v5`), daily CLI table (`5` steps), architecture Mermaid diagram, daily creator prompt (removing `Format` field), and Whisper/SHA-256 notes. |
| **`assets/audio/bgm/CREDITS.md` & `sfx/CREDITS.md`** | Accurate provenance & DSP source ledgers for all bundled audio. | **Phase 1** | Remove all Wikimedia BGM rows; attribute all retained + newly generated BGM stems to `scripts/generate_bgm_library.py`; update SFX inventory for normalized WAVs, removed MD5 duplicates, and domain categorization. |

---

## 6. Simplified Database Architecture (`Schema v5`), Playlist Management & Migration Strategy

### 6.1 Entity Relationship Model (`playlists` + `videos`)

```mermaid
erDiagram
    PLAYLISTS ||--|{ VIDEOS : "organizes non-sequentially"
    VIDEOS ||--o{ PUBLISHING_HISTORY : "logs uploads and CDN checks"
    VIDEOS |o--o{ AUDIO_LEDGER : "tracks ElevenLabs usage"

    PLAYLISTS {
        INTEGER playlist_id PK
        TEXT title UK
        TEXT description
        TEXT default_pillar
        TEXT youtube_playlist_id UK
        TEXT privacy_status
        TEXT status
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    VIDEOS {
        INTEGER video_id PK
        INTEGER playlist_id FK
        TEXT pillar
        TEXT youtube_title
        TEXT summary
        TEXT bespoke_asset_path
        TEXT legacy_asset_path
        TEXT tts_voice
        TEXT bgm_track
        TEXT script_json
        TEXT research_sources_json
        TEXT youtube_video_id UK
        TEXT video_url
        TEXT scheduled_publish_at
        TEXT published_at
        REAL duration_sec
        TEXT audio_language
        TEXT metadata_language
        TEXT thumbnail_asset_path
        TEXT video_asset_path
        INTEGER file_bytes
        REAL kinocut_score
        REAL static_fraction
        INTEGER tts_billed_chars
        TEXT visual_direction_version
        TEXT status
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    PUBLISHING_HISTORY {
        INTEGER history_id PK
        INTEGER video_id FK
        TEXT action
        TEXT youtube_video_id
        TEXT previous_video_id
        TEXT playlist_id
        TEXT status
        TEXT notes
        TEXT cdn_thumbnail_url
        REAL cdn_mae
        INTEGER cdn_dhash_distance
        TEXT checks_json
        TEXT details_json
        TIMESTAMP created_at
    }

    AUDIO_LEDGER {
        INTEGER ledger_id PK
        INTEGER video_id FK
        INTEGER scene_index
        TEXT sha256_key
        INTEGER billed_chars
        TEXT model_id
        TEXT voice_id
        INTEGER cache_hit
        TIMESTAMP created_at
    }
```

### 6.2 Schema `v5` Constraints, Indexes & Legacy Removals

* **Keys & Constraints (`docs/schema.sql`):**
  * `PRAGMA user_version = 5; PRAGMA foreign_keys = ON;`
  * `playlists`:
    * `title TEXT NOT NULL UNIQUE COLLATE NOCASE` (enforced pure English, `3..150` chars in application policy)
    * `description TEXT NOT NULL` (enforced pure English, `>= 15` chars; sent to YouTube playlists API)
    * `privacy_status TEXT NOT NULL DEFAULT 'public' CHECK (privacy_status IN ('public', 'unlisted', 'private'))`
    * `status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED'))`
  * `videos`:
    * `playlist_id INTEGER NOT NULL REFERENCES playlists(playlist_id) ON DELETE RESTRICT`
    * `pillar TEXT NOT NULL` (replaces `series.pillar`, allowing cross-pillar Shorts in any playlist while driving `compute_pillar_rotation`)
    * `youtube_video_id TEXT UNIQUE`
    * `status TEXT NOT NULL CHECK (status IN ('PLANNED', 'UPLOADED', 'PUBLISHED', 'PRIVATE_REVIEW', 'FAILED', 'SUPERSEDED'))`
  * Indexes: `idx_videos_playlist_id (playlist_id)`, `idx_videos_status_id (status, video_id DESC)`, `idx_publishing_history_video_id (video_id, created_at)`, `idx_publishing_history_yt_id (youtube_video_id)`, `idx_audio_ledger_video_id (video_id, scene_index)`, `idx_audio_ledger_sha256 (sha256_key)`.
* **What Is Removed & Why It Needs No Replacement:**
  * `series` table, `series_bible_json`, `total_planned_episodes`, `completed_episodes` *(computed dynamically via `COUNT(*)`)*, `series_title_hi`, `series.tts_voice`/`series.bgm_track` locks, `episode_number_in_series`, `global_episode_number`, `content_format`, and `idx_unique_non_failed_episode_slot`.
  * Pre-v2 Ep `1–2` CDN exemption moves cleanly from `global_episode_number < 3` in `thumbnail_verifier.py` L291 to `visual_direction_version == 'v1_legacy_svg'` (which accurately matches live Ep `1` and `2`, while Ep `3..6` carry `'v2_storycraft'`).

### 6.3 Compact `db_manager.py --context` Contract (`<= 10 KiB`)

Replacing the `56,650 B` v4 output (`77.1%` wasted on `active_series` duplication and `series_bible_json` blobs), Schema `v5` `--context` emits a tight, agent-ready JSON object (`~4–7 KB` at `6–40` videos):

```json
{
  "schema_version": 5,
  "language_policy": {
    "audio_language": "hi",
    "caption_language": "hi",
    "metadata_language": "en",
    "thumbnail_language": "en"
  },
  "pillars": ["Ancient Epics & Lore", "Hidden History", "Cosmic & Scientific Paradoxes"],
  "last_completed_pillar": "Cosmic & Scientific Paradoxes",
  "next_pillar": "Ancient Epics & Lore",
  "playlists": [
    {
      "playlist_id": 3,
      "title": "Vedic Cosmos & Mysteries of Time",
      "description": "Self-contained Hindi Shorts exploring Vedic astronomy, cosmic cycles, and ancient concepts of time.",
      "youtube_playlist_id": "PLfT89QTc7oLs",
      "video_count": 2,
      "recent_titles": [
        "How 1 Song in Brahmaloka Cost 27 Eras on Earth! | King Kakudmi & Vedic Time Dilation #Shorts",
        "How Ancient India Calculated 4.32 Billion Years | Surya Siddhanta Kalpa #Shorts"
      ]
    }
  ],
  "covered_topics": [
    {
      "video_id": 6,
      "playlist_id": 3,
      "pillar": "Cosmic & Scientific Paradoxes",
      "youtube_title": "How Ancient India Calculated 4.32 Billion Years | Surya Siddhanta Kalpa #Shorts",
      "brief_summary": "Surya Siddhanta's 4.32 billion year Kalpa equals one day of Brahma and mirrors modern Earth age.",
      "youtube_video_id": "pG2J5og_BDo"
    }
  ],
  "previous_bespoke_assets": ["canvas_prop:shani_drishti_mandala", "..."],
  "available_rigs": {
    "story_characters": ["ancient_scholar", "balarama", "brahma", "devi", "kakudmi", "ravana", "revati", "shani_dev", "shiva", "surya_dev", "vishnu"],
    "optional_host": ["sutradhar_narrator"],
    "environments": ["..."],
    "props": ["..."],
    "bgm_tracks": ["..."],
    "sfx": { "mythology_action": ["..."], "transition_reveal": ["..."], "modern_ui_only": ["..."] }
  }
}
```
*Note: Truncating `brief_summary` to `140` chars (`LIMIT 40` recent videos) keeps `--context` well under `10 KiB` even after dozens of published Shorts.*

### 6.4 Automated AI Playlist Selection, Creation & Duplicate Protection

1. **`PlaylistSelection` Model Inside `build/episode_plan.json`:**
   Instead of `content_format`, `series_id`, `series_title`, `episode_number_in_series`, and `global_episode_number`, every plan provides one `playlist` object validated pre-TTS (`AudioScriptPlan` & `EpisodePlan`):
   * **Match Existing Playlist:** `{ "create_new": false, "playlist_id": 3, "title": "Vedic Cosmos & Mysteries of Time" }` *(active `playlist_id` verified against `playlists`; if `title` is supplied, normalized title must match the DB row)*.
   * **Create New Playlist:** `{ "create_new": true, "title": "Untold Warriors & Dharma Battles", "description": "Self-contained Hindi Shorts exploring pivotal dharma battles, warriors, and strategic turning points of ancient India." }` *(pure English `title` `3..150` chars, pure English `description` `15..5000` chars, zero Devanagari)*.
2. **Normalized Collision & Studio Adoption Guard:**
   A shared `normalize_playlist_title(title)` helper (`casefold()`, normalize Unicode dashes `—`/`–` -> `-`, collapse whitespace, strip outer/duplicate punctuation) runs at two boundaries:
   * **Pre-TTS (`EpisodePlan` / `build_audio.py`):** If `create_new: true` normalizes to any existing row in local `playlists`, fail validation early with the existing `playlist_id` so the AI reuses it cleanly.
   * **Publish Time (`metadata_policy.resolve_or_create_playlist`):** Lists all channel playlists via `list_channel_playlists_paginated()`. If a playlist already exists on YouTube matching the normalized title (e.g. created manually in YouTube Studio), import/update its `youtube_playlist_id` & description into local `playlists` instead of creating a duplicate playlist on YouTube.

### 6.5 Crash-Safe Publishing Sequence & Minimal DB/YouTube CLI

* **Crash-Safe 4-Step Live Publish Sequence (`youtube_client.publish_episode`):**
  1. **Validate & Resolve Local Playlist Intent:** Validate `EpisodePlan`, `qa_report.json`, MP4, thumbnail, metadata, and ensure the target row exists in SQLite `playlists` *(creating the local `playlists` row with `youtube_playlist_id = NULL` if `create_new: true` does not yet exist locally, or reading the existing row)*. Because local `playlist_id` is now guaranteed non-null, foreign keys remain strict without premature YouTube writes.
  2. **Upload Video (`videos().insert`) & Checkpoint Immediately:** Upload `final_short.mp4` -> obtain `youtube_video_id`. Immediately upsert SQLite **`videos` row with `status = 'UPLOADED'`** (`playlist_id` set, `youtube_video_id` set, plus `publishing_history` event `'VIDEO_UPLOADED'`) and write `build/publish_result.json` with `"video_id"` populated. If Python crashes or a subsequent API step fails, SQLite never loses track of the live video and `--record-published` never duplicates uploads.
  3. **Resolve/Create YouTube Playlist & Attach Video Unconditionally:** Run `resolve_or_create_playlist()` (create YouTube playlist with `playlist.description` & `defaultLanguage="en"` if `youtube_playlist_id` is `NULL`, update `playlists.youtube_playlist_id`), attach video via `playlistItems().insert` (**never skipped**—100% of Shorts belong to a playlist), and verify membership via `list_playlist_video_ids_paginated()`.
  4. **Wait Processing, Verify CDN & Atomic Final Commit:** Poll until `uploadStatus == "processed"` & `processingStatus == "succeeded"` -> `upload_thumbnail_and_verify()` -> verify snippet/status read-back -> atomically promote `videos.status` to `'PUBLISHED'` / `'PRIVATE_REVIEW'`, write `publishing_history`, backfill **`audio_ledger.video_id`** for IDs listed in `build/audio/audio_manifest.json`, and finalize `build/publish_result.json` & `build/publish_verification.json`.
* **Playlist Privacy Fix (`--sync-playlists`):** Each row in `playlists` owns its own `privacy_status` (`public` by default for live channel playlists; `'private'` only for playlists freshly created under `upload_mode='private_review'` with `allow_public_or_scheduled=false`). `--sync-playlists` (replacing `--update-playlists`) syncs English titles/descriptions/`defaultLanguage="en"`, imports untracked YouTube playlists cleanly into SQLite, and **never** downgrades an already-`public` playlist to `private` when `upload_mode` temporarily flips to `private_review`.
* **Clean CLI Surface:**
  * `scripts/db_manager.py`: `--init`, `--context`, `--record-published` (idempotent UPSERT on `youtube_video_id`), `--repair`, and optional `--create-playlist` (`--title`, `--description` or JSON; never needed in normal runs). Remove `--create-series`.
  * `scripts/publish_youtube.py`: `--publish` (default), `--sync-playlists` (keep `--update-playlists` alias only during transition if needed, or remove cleanly with tests), `--update-thumbnail`, `--verify-only` (audits `playlists` + `videos`).

### 6.6 Lossless Schema `v4 -> v5` Migration Plan (`episodes.db`)

Executed idempotently inside `migrate_database_schema(conn)` when `PRAGMA user_version == 4` (guarded by `PRAGMA integrity_check` & `PRAGMA foreign_key_check`):
1. **Safety Backup:** Copy live `episodes.db` to `episodes.v4.backup.db` in the same directory before modifying tables (preserving raw `series_bible_json` archives offline).
2. **`series 1..4 -> playlists 1..4`:** Preserve exact IDs (`series_id -> playlist_id`), set `title = COALESCE(NULLIF(TRIM(series_title_en), ''), series_title)`, keep `youtube_playlist_id`, set `default_pillar = pillar`, set `privacy_status = 'public'` (since existing live playlists `1..4` are published channel playlists), map `status` (`'ARCHIVED'` -> `'ARCHIVED'`, else `'ACTIVE'`), and assign clean **pure-English** descriptions via an explicit migration map for the 4 known playlists + English fallback `f"Self-contained Hindi Shorts exploring {title}."` *(never copying Hindi Devanagari `arc_summary` from Series `1` & `4` into English metadata)*.
3. **`episodes 1..6 -> videos 1..6`:** Preserve exact IDs (`episode_id -> video_id`), set `playlist_id = series_id` *(if any synthetic test DB has `series_id IS NULL`, create a fallback `'General Stories'` playlist first so `NOT NULL` holds)*, populate `pillar` & `bgm_track` from joined `series` (mapping missing `'epic_history.mp3'` -> `'dramatic_mythology.mp3'` or Phase 1 successor), keep all scripts/research/URLs/telemetry/`visual_direction_version` (`v1_legacy_svg` on `1..2`, `v2_storycraft` on `3..6`).
4. **`publishing_history 1..12` & `audio_ledger 1..12`:** Copy all rows preserving PKs and renaming FK `episode_id -> video_id`. Backfill missing `history_id = 10` `playlist_id` to `'PLJIN83b2XMNc'` (`Video 4` / `Playlist 4`). Leave historic pre-v5 `audio_ledger` rows (`1..12`) safely preserved (`video_id = NULL`), while Phase 2+ builds pass `ledger_ids` through `audio_manifest.json` for exact linkage on publish.
5. **Finalize:** Drop old `episodes`, `series`, and `idx_unique_non_failed_episode_slot`; create new indexes; set `PRAGMA user_version = 5`; assert `PRAGMA foreign_key_check` is empty and `PRAGMA integrity_check == 'ok'`.

---

## 7. Audio Asset Provenance Policy & Complete Asset Cleanup Plan

### 7.1 Mandatory BGM Provenance Policy & Reverified Audit (`assets/audio/bgm/`)

* **Policy:** Only pure-instrumental BGM originally created or synthesized inside this project may exist in `assets/audio/bgm/`. External recordings (even CC0/Public Domain) are prohibited.

| File | Provenance | Measured Properties (`ffprobe` / `volumedetect` / FFT / Whisper `base` VAD) | Action |
| :--- | :--- | :--- | :--- |
| `veena_devotional_serene.mp3` | Wikimedia Commons (CC0) — `Shri_Nilotpala_Nayike...` | `165.02s`, `mean=-20.0 dB, max=-1.4 dB`, `mid=77.6%`, **VAD speech `1.7s–15.8s`** (`"The next critique..."`) | **REMOVE.** Spoken intro leaked into Ep 5 & Ep 6. |
| `raga_kiravani_meditative.mp3` | Wikimedia Commons (CC0) — `Kiravani-L_Ramakrishnan` | `165.02s`, `mean=-20.1 dB, max=-1.7 dB`, `mid=57.6%`, **VAD speech `0.0s–2.0s`** (`"I'll start with Keita Vani."`) | **REMOVE.** Contains spoken English intro. |
| `veena_viriboni_royal.mp3` | Wikimedia Commons (CC0) — `Viriboni...` | `165.02s`, `mean=-20.6 dB, max=-2.6 dB`, `mid=14.3%, sub=65.8%`, `VAD=[(2.2, 4.2, 'You', 0.79)]` | **REMOVE.** External download (policy violation). |
| `cosmic_synth_pad.mp3` | Wikimedia Commons (CC0) — `Ambient_music_test...` | `165.02s`, `mean=-19.1 dB, max=-4.9 dB`, `mid=24.7%`, `VAD=[]` | **REMOVE.** External download (policy violation). |
| `orchestral_sarabande_strings.mp3` | Wikimedia Commons (PD / USMB) — Grieg *Holberg Suite* | `165.02s`, `mean=-19.5 dB, max=-1.6 dB`, `mid=52.9%`, `VAD=[]` | **REMOVE.** External Western orchestra recording with embedded USMB tags. |
| `cosmic_mystery.mp3` | Project-Created (`build_assets.py`, deleted) | `165.34s`, `mean=-40.8 dB, max=-28.7 dB`, `mid=12.8%, sub=11.3%`, `VAD=[]` | **RETAIN & REMASTER.** Enrich harmonics & normalize near `-24 dB` mean. |
| `dramatic_mythology.mp3` | Project-Created (`build_assets.py`, deleted) | `165.14s`, `mean=-46.1 dB, max=-32.0 dB`, `mid=5.0%, sub=32.2%`, `VAD=[]` | **RETAIN & REMASTER.** Lift extreme `-46.1 dB` quiet level; add warm harmonic texture. |
| `sorrow_tragedy.mp3` | Project-Created (`build_assets.py`, deleted) | `165.24s`, `mean=-42.6 dB, max=-29.5 dB`, `mid=0.4%, sub=97.7%`, `VAD=[]` | **RETAIN & REMASTER.** Add mid-range harmonic warmth so phone speakers reproduce `97.7%` sub-bass beds cleanly. |
| `tense_confrontation.mp3` | Project-Created (`build_assets.py`, deleted) | `165.19s`, `mean=-38.1 dB, max=-24.6 dB`, `mid=0.4%, sub=99.4%`, `VAD=[]` | **RETAIN & REMASTER.** Add rhythmic pulse & upper-mid partials above `99.4%` sub-bass. |

* **Committed In-Repo BGM Generator (`scripts/generate_bgm_library.py`):** Implement deterministic instrumental synthesis using existing dependencies (`numpy`, `soundfile`, `ffmpeg`) to remaster the `4` retained beds and create `2–4` new stems (`serene_devotional.mp3`, `heroic_history.mp3`, and optionally `wonder_discovery.mp3`, `meditative_ashram.mp3`—targeting **`6–8` rich stems** depending on final manifest/test synchronization, avoiding empty filler just to satisfy `test_runtime.py` L326's legacy `>= 8` check). Keep `allow_synth_fallback=False` inside `sound_mixer.py`.

### 7.2 Every Verified Reference to Deleted or Disallowed BGM Tracks

1. `config.yaml` L97–L115 & `db.py` `cmd_context()` L995: `epic_history.mp3`, `wrath_confrontation.mp3`, `serene_blessing.mp3`.
2. `assets/manifest.yaml` L74–L199: 5 Wikimedia BGM entries + broken `source: Internal (assets/bgm/*.mp3)` & `scripts/build_assets.py` notes + `"serene"` mood mapped to `veena_devotional_serene.mp3`.
3. `assets/audio/bgm/CREDITS.md` L1–L19: 5 Wikimedia entries + deleted `scripts/build_assets.py` / `assets/bgm/` notes.
4. `episodes.db`: `series` row `series_id = 2` (`bgm_track = 'epic_history.mp3'`), `episodes` rows `2` & `5` `script_json` (`epic_history.mp3`), `Ep 5` & `Ep 6` `storyboard_ir` (`bgm_mood: "serene"`).
5. `build/`: Ephemeral artifacts (`build/episode_plan.json`, `build/manifest.js`, `build/audio/audio_manifest.json`, `build/new_series_plan.json`).
6. `tests/`:
   * `tests/test_audio_pipeline_v2.py` L434 & L447 (`veena_devotional_serene.mp3`).
   * `tests/test_runtime.py` L80 (`veena_devotional_serene.mp3`) & L326 (`len(bgm_files) >= 8`).
   * `epic_history.mp3` fixtures in `tests/test_build_audio.py` L525, `tests/test_db_manager.py` L760/803/864/876/1408/1463, `tests/test_db_models.py` L233, `tests/test_publishing_v2.py` L71 & L302, and `tests/test_publish_youtube.py` L61 (if used).

### 7.3 SFX & Non-Audio Asset Audit Matrix

| Asset Group | Exact Verified State | Decision | Exact Action |
| :--- | :--- | :--- | :--- |
| **Useful Pixabay SFX (`11` MP3s)** | `chime.mp3`, `glitch-{1,2,3}.mp3`, `impact-bass-{1,2}.mp3`, `pop.mp3`, `riser.mp3`, `sparkle.mp3`, `whoosh-cinematic.mp3`, `whoosh.mp3` (`0` speech, verified MD5 match to bundled HyperFrames Pixabay license) | **Retain** | Keep and classify under storytelling tags in `assets/manifest.yaml`. |
| **Duplicate Pixabay SFX (`2` MP3s)** | `click-soft.mp3` == `click.mp3` (`7f90c47f`, `11,702 B`); `whoosh-short.mp3` == `whoosh.mp3` (`e7e7597b`, `18,390 B`) | **Remove Duplicates** | Remove `whoosh-short.mp3` (updating `test_audio_pipeline_v2.py` L455 to `whoosh.mp3`) and remove `click-soft.mp3`. |
| **UI/SaaS Pixabay SFX (`6` MP3s)** | `click.mp3`, `key-press.mp3`, `typing.mp3`, `error.mp3`, `notification.mp3`, `ping.mp3` (`ping.mp3` `24 kHz`; desktop/software feedback cues) | **Prune or Segregate** | Segregate strictly under `"ui_modern_only"` tags in `manifest.yaml` (never offered to mythological stories) or prune cleanly while updating `test_runtime.py` L335 (`>= 19` MP3s). |
| **Under-Leveled Repo WAV SFX (`5` of `17`)** | `chain_rattle.wav` (`mean -45.8 / max -32.1 dB`), `fire_crackle.wav` (`-46.0 / -31.1`), `foot_thud.wav` (`-36.0 / -19.6`), `conch_blast.wav` (`-34.6 / -27.2`), `metal_clang.wav` (`-34.3 / -13.0`) | **Normalize** | Re-synthesize or peak-calibrate cleanly (`-1.5 dBTP` for hits/impacts, `-20..-24 dB` mean RMS for sustained beds like `fire_crackle.wav`) so all `17` WAVs stay audible against `-14 LUFS` voice. |
| **`curtain_whoosh.wav` (`1` of `17`)** | Valid repo WAV (`-16.0 dB` mean, `-1.5 dB` max), legacy velvet theatre domain | **Deprecate / Mark Low-Priority** | Keep file (`>= 17` compatibility) or mark deprecated alongside velvet curtain removal so AI selects `whoosh.mp3` / `whoosh_soft.wav` / `whoosh-cinematic.mp3`. |
| **Props (`21` files vs `20` manifest)** | `assets/props/surya_siddhanta_kalpa_wheel.json` on disk (used in Ep 6) missing from `assets/manifest.yaml` (`test_runtime.py` L341 asserts `20`). `5` prop JSONs (`brahmaloka_time_chakra`, `mehrauli_iron_pillar`, `samudra_manthan_halahala`, `shani_drishti_mandala`, `surya_siddhanta_kalpa_wheel`) and `4` manifest entries carry dead `legacy_svg_path`. `9` props unused in DB (`amrita_kalash`, `brass_clock`, `halahala_orb`, `kurma_avatar`, `magnifying_sector_lens`, `mount_mandara`, `trishul`, `vasuki_serpent`, `wedding_mandap`). | **Reconcile Registry** | Add `surya_siddhanta_kalpa_wheel` to `assets/manifest.yaml` (`21` props; update `test_runtime.py` L341 & `README.md`), strip dead `legacy_svg_path` keys, and surface unused props in `--context` descriptions. |
| **Environments (`8` presets)** | `assets/environments/dwaraka_durbar.json` has `"include_curtains": true`. `3` presets unused in DB (`cosmic_ocean_manthan`, `dwaraka_durbar`, `lanka_citadel`). | **Fix Curtain Flag** | Set `"include_curtains": false` in `dwaraka_durbar.json` matching §4 zero-curtains rule. |
| **Characters (`12` presets)** | `6` presets unused in DB (`balarama`, `devi`, `kakudmi`, `revati`, `surya_dev`, `vishnu`) while `sutradhar_narrator` appeared in 5 of 6 episodes. | **Categorize in Context** | Label `sutradhar_narrator` `opt_in_host` in `manifest.yaml`; spotlight unused heroes in `--context`. |
| **Fonts (`31` `.woff2` + `fonts.css`)** | Zero network requests; `Cormorant Garamond`, `Rozha One`, and `Tiro Devanagari Hindi` are unreferenced in `templates/` and `scripts/` (`test_runtime.py` L315 checks `31` files). | **Retain / Document** | Retain local SIL OFL fonts cleanly unless bundle slimming is prioritized; avoid breaking `fonts.css` / `test_runtime.py` unnecessarily. |

---

## 8. Specific Code, Config, Model, Database & Test Changes

1. **`config.yaml` & `scripts/sutradhar/config.py`**:
   * Remove `series` section requirement (`completed_history_window`, `require_bespoke_asset_per_episode`), `content_format: episodic_series`, and `auto_create_series_playlist`. Add `playlists: { auto_create: true, require_bespoke_asset_per_video: true, history_window: 40 }`.
   * Replace missing BGM filenames in `assets.bgm_tracks`, `bgm_by_mood`, `bgm_by_pillar` exclusively with approved project stems (`dramatic_mythology.mp3`, `cosmic_mystery.mp3`, `sorrow_tragedy.mp3`, `tense_confrontation.mp3`, `serene_devotional.mp3`, `heroic_history.mp3`, plus any additional generated stems).
   * Replace incomplete `assets.sfx_tracks` validation source with live catalog loading (`sound_mixer.load_audio_catalog` / disk discovery).
   * Move misplaced `kinocut_*` thresholds out of `audio_mastering:` into top-level `qa:` (`kinocut_dark_min_score: 88`, `kinocut_default_min_score: 55`, `max_static_fraction: 0.15`, `max_static_shot_sec: 5.0`), and add `captions: { window_words: 4, top_px: 1244, max_height_px: 148, horizontal_inset_px: 192 }`.
   * Prune dead `config.py` validators (`min_episodes`, `max_episodes`, `content_format`, `target_duration_range`) and unread `contextual_text` config keys.
2. **`docs/schema.sql`, `scripts/sutradhar/db.py` & `scripts/db_manager.py`**:
   * Write Schema `v5` DDL (`playlists`, `videos`, `publishing_history`, `audio_ledger`) and idempotent `v4 -> v5` migration with `episodes.v4.backup.db` snapshot + pure-English playlist description seeding + `history_id = 10` backfill.
   * Replace `cmd_create_series`, `NewSeriesPlan`, `series_bible_json` parsing, `episode_number_in_series`, and `global_episode_number` with compact `cmd_context()` (`v5`, `<= 10 KiB`), two-phase `UPLOADED` + idempotent `record_published_video()` (keyed on `youtube_video_id`, linking `audio_ledger.video_id`), optional `cmd_create_playlist()`, and `cmd_repair()`.
   * Remove `--create-series` from `scripts/db_manager.py` and fix `sutradhar/db.py` L526 docstring/error references cleanly.
3. **`scripts/sutradhar/models.py`**:
   * Remove `SeriesBibleEpisode`, `SeriesBible`, `NewSeriesPlan`, `series_id`, `series_title`, `episode_number_in_series`, `total_planned_episodes`, `global_episode_number`, and `content_format`. Add `PlaylistSelection` (`create_new: bool`, `playlist_id`, `title`, `description`, zero Devanagari, anti-collision validation). Retain universal anti-cliffhanger checks across every video.
   * Retire `~21` dead v1 `ScenePlan` fields and duplicate `SceneVisualSpec`; introduce decoupled `NarrationSegment` (voice/pacing/role/tags) + `VisualShot` (`start_cue`/`start_sec`, `end_sec`, `framing`, `focus_target`, `camera_move`, `transition_in`, `transition_sfx`, extended `CharacterPlacement` [`end_x`, `end_pose`, `end_expr`, `action_at_cue`], extended `PropPlacement` [`sfx`, `reveal_mode`, `stage`], `sfx_events`, and `bgm_cues <= 3`).
   * Support two-stage validation: `AudioScriptPlan` (validated before `build_audio.py`, optional `storyboard_ir`) and strict `EpisodePlan` (`storyboard_ir.shots` required before `preview_frames.py` / `render_and_qa.py` / `publish_youtube.py`).
4. **`scripts/build_audio.py`, `scripts/sutradhar/audio/{elevenlabs_tts.py,whisper_aligner.py,caption_builder.py,sound_mixer.py}`**:
   * Remove `verify_active_series_continuity_readonly` (`build_audio.py` L90–L149) and `target_duration_range`/`format_pacing` dead code; validate `AudioScriptPlan` pre-storyboard; record `audio_ledger_ids` inside `build/audio/audio_manifest.json` without series/episode counters.
   * Change `ElevenLabsEngine.__init__` default `cache_algo` from `"md5"` to `"sha256"` (keeping MD5 hit reads in `is_scene_cached()`).
   * In `whisper_aligner.py`, record explicit `whisper_model_loaded` telemetry inside `audio_manifest.json` so `small` vs `base` fallback is observable instead of silent.
   * In `sound_mixer.py`: accept flat resolved `bgm_cues` & `sfx_events` (eliminating `ir_scenes[idx]` assumption); fix L303 so `transition_sfx`, `sfx_cue`, `sfx_events`, and `prop.sfx` never drop silently; enforce `1 <= bgm_acts <= 3`; remove `-t 45` cutoff on `measure_integrated_lufs`; apply micro fade-out when `max_sfx_dur` truncates near outro tail; report `dropped_sfx`; and cache `master_mix.wav` by deterministic input hash.
5. **`templates/runtime/captions/captions.html.jinja2`, `templates/runtime/core/{seek_runtime,scene_director}.js`, `templates/runtime/props/props_library.js`, `assets/manifest.yaml`**:
   * Update `.caption-group` CSS to `left: 192px; right: 192px;` (`[192..888]`, width `696px`, horizontal center `540.0px`), wire `max_window_words: 4` cleanly, update `manifest.yaml` `caption_band_xyxy: [192, 1244, 888, 1392]`, and unify `#captions` `z-index: 35`.
   * In `scene_director.js` & `seek_runtime.js`: honor `0.0s` `"cut"`, decouple silent expressive `acting` (`autoArmLift`/`autoTurn`) from `speaking`, interpolate `x -> end_x` and `action_at_cue` pose/expr shifts cleanly, support shot framing zoom + focus target offsets in `applyCameraTransform`, and preserve `hf-seek` determinism (`mulberry32`, zero unseeded `Math.random()`).
   * In `props_library.js`: pass shot-relative `reveal_local_t` & `stage` to reveal-capable props (`magnifying_sector_lens`, `spacetime_comparator`, etc.).
6. **`scripts/sutradhar/visual/{storyboard_composer.py,thumbnail_builder.py}`**:
   * Compile variable-length `VisualShot`s over `[0..total_duration_sec]`, resolve word cues (`segment_index`, `word`, `occurrence`) to float seconds, set `speaking = False` for all `"narrator"` voiceover intervals, emit `0.0s` transition for `"cut"`, remove `manifest.js` fallback (L206), build resolved `mixer_manifest` (`bgm_cues`, `sfx_events`), and replace `"series_id"` in `storyboard_compiled.json` with `"playlist_id"`.
   * Replace `sutradhar_narrator` defaults in `thumbnail_builder.py` `THEME_COVER_CONFIGS` (`cosmic_explainer`, `observatory_cosmos`) with story scholars/props, fix `from sutradhar.publishing.thumbnail_verifier import ...`, and disallow episode numbering pills (`EP NN`) in covers.
7. **`scripts/sutradhar/qa/{hyperframes_runner.py,quality_gate.py,render_optimizer.py}` & `scripts/{preview_frames,render_and_qa}.py`**:
   * Fix `quality_gate.py` L45 import (`sutradhar.publishing.thumbnail_verifier`) and read `cfg["qa"]`; add assertions for horizontal caption centering (`abs(center_x - width / 2) <= 2.0`), zero narrator lip-sync (`speaking == False` during narrator intervals), `max_shot_hold <= 5.0s` (without internal keyframe changes), `bgm_acts <= 3`, `dropped_sfx == 0`, and shot-aligned timestamps in `select_storyboard_timestamps()`.
   * Wire `cfg["video"]["render_quality"]` cleanly in `render_and_qa.py` -> `render_episode_mp4()`; stop redundant double audio mixing via deterministic mix-hash caching in `compose_storyboard()`; use separate filenames or merged report cleanly so `preview_frames.py` / `render_and_qa.py` don't confuse pre-render and post-render artifacts unnecessarily.
8. **`scripts/sutradhar/publishing/{metadata_policy.py,youtube_client.py,thumbnail_verifier.py}` & `scripts/publish_youtube.py`**:
   * Replace `resolve_or_create_series_playlist` with `resolve_or_create_playlist` (English `title` + `description`, normalized collision checks, live channel playlist adoption, unconditional assignment).
   * Implement 4-step crash-safe publishing (`UPLOADED` checkpoint -> playlist attach -> CDN verify -> `PUBLISHED`/`PRIVATE_REVIEW` atomic finalize + `audio_ledger` backfill).
   * Upgrade `--update-playlists` -> `--sync-playlists` (preserving live public playlists rather than downgrading privacy under `private_review`), switch `thumbnail_verifier.py` L291 to `visual_direction_version == 'v1_legacy_svg'`, fix L263 internal import fallback cleanly, and update `verify_live_channel_state` to audit `playlists` + `videos`.
9. **Synchronized Test Suite Updates:** Update affected tests in exact lockstep with each phase (`test_runtime.py`, `test_audio_pipeline_v2.py`, `test_elevenlabs_engine.py`, `test_config_standardization.py`, `test_db_models.py`, `test_db_manager.py`, `test_publish_youtube.py`, `test_publishing_v2.py`, `test_build_audio.py`, `test_audio_speed_pacing.py`, `test_production_acceptance.py`, `test_render_pipeline.py`, `test_render_qa.py`).

---

## 9. Target End-to-End Video Creator AI Production Workflow (5 Linear Commands)

```mermaid
flowchart LR
    A["1. Research & Playlist Choice\ndb_manager.py --context\nVerify facts -> story_research\nPick playlist_id OR new title + description"] --> B["2. Story Script & English Metadata\nSelf-contained Hindi NarrationSegments\n+ vocal tags + ThumbnailSpec"]
    B --> C["3. ElevenLabs Audio-First\nbuild_audio.py\nViraj v4 + Whisper -> word timestamps"]
    C --> D["4. Multi-Shot & Sound Direction\nRead audio_manifest.json -> 12-20 VisualShots\n+ <=3 BGM + word-cued SFX -> preview_frames.py"]
    D --> E["5. Render, QA & Auto-Playlist Publish\nrender_and_qa.py -> visual inspection\n-> publish_youtube.py (create/assign playlist + commit DB)"]
```

1. **Stage 1 — Subject Research & Topical Playlist Choice:**
   Run `.\.venv\Scripts\python.exe scripts/db_manager.py --context` to inspect `next_pillar` rotation, `playlists`, `covered_topics`, `previous_bespoke_assets`, categorized `story_characters` (`optional_host` excluded by default), environments, props, BGM tracks, and categorized SFX. Verify authoritative scriptural/historical sources into `story_research`. Choose the best-fitting existing `playlist_id`—or specify `{ "create_new": true, "title": "...", "description": "..." }` if no existing playlist matches the story's theme.
2. **Stage 2 — Scriptwriting & Bilingual Packaging:**
   Author one self-contained `42–58s` Hindi story across `5–8` cohesive `NarrationSegment`s (clear hook `<= 2.5s`, rising stakes, climax, decisive resolution—zero cliffhangers or "Part 2" hooks). Mark `speaker_role: "narrator"` vs `"character_dialogue"` cleanly. Write English YouTube metadata (`#Shorts` title, description + source citations, `10–15` English tags) and `ThumbnailSpec` (pure English, topic-only pill without `"EP NN"` numbering, `1080x1920` `2:3`-safe). Save as `build/episode_plan.json` (`AudioScriptPlan` valid before audio).
3. **Stage 3 — ElevenLabs Audio-First Synthesis:**
   Run `.\.venv\Scripts\python.exe scripts/build_audio.py`. Validates Hindi Devanagari ratio (`>= 70%`), applies `pronunciations_hi.yaml` preserving `[vocal tags]`, synthesizes with Viraj `eleven_v4` (`SHA-256` cached), aligns spoken Hindi words with timestamps into `build/audio/audio_manifest.json`, and builds kinetic `4`-word captions.
4. **Stage 4 — Word-Anchored Visual Choreography & Sound Design:**
   Inspect word timestamps in `build/audio/audio_manifest.json` and add `storyboard_ir` (`12–20` `VisualShot`s averaging `1.8s–4.5s`):
   * Fire scene changes, camera framing shifts (`wide` / `medium` / `close_up`), character movement (`x -> end_x`), pose transitions (`action_at_cue`), and prop reveals (`cue_word`) tightly alongside spoken narrative beats.
   * **Voice-Only Narration Rule:** Keep `speaking = false` on all characters during `"narrator"` segments; let characters act silently or cut to `0`-character atmospheric/prop close-ups.
   * **Soundscape:** Select `<= 3` project-owned pure-instrumental BGM tracks (`crossfade`), pair `transition_sfx`, `prop.sfx` (`cue_word`), and action `sfx_events` (`cue_word` / `timestamp`), avoiding generic software clicks in historical/mythological Shorts.
   * Run `.\.venv\Scripts\python.exe scripts/preview_frames.py` (uses cached audio mixes at **`$0` extra TTS cost**) and visually verify `build/qa_grid.jpg` via `read_file`.
5. **Stage 5 — Master Render, QA Inspection & Auto-Playlist Publish:**
   Run `.\.venv\Scripts\python.exe scripts/render_and_qa.py` (`<= 55 MiB`, `48 kHz` mastered audio, centered captions, dual KinoCut & motion checks). Visually inspect `build/final_qa_grid.jpg`, `build/thumbnail.jpg`, and `build/thumbnail_2x3_crop.jpg`. Run `.\.venv\Scripts\python.exe scripts/publish_youtube.py` to upload, checkpoint `UPLOADED`, create/resolve & assign the English YouTube playlist unconditionally, verify live `sardefault.jpg` CDN parity, and atomically commit `playlists` + `videos` + `publishing_history` + `audio_ledger.video_id`.

---

## 10. Dependency-Aware Phased Implementation Roadmap

### Phase 1 — Approved BGM Library Purge, SFX Calibration & Audio Config Fixes
* **Objective:** Eliminate external vocal-contaminated BGM tracks, rebuild a high-craft project-created BGM catalog, normalize quiet SFX, and fix audio config/mixer bugs cleanly while keeping Schema `v4` passing.
* **Dependencies:** None (safe starting point).
* **Scope:**
  * Delete all `5` downloaded Wikimedia files from `assets/audio/bgm/`.
  * Commit `scripts/generate_bgm_library.py` (`numpy` + `soundfile` + `ffmpeg`); remaster the `4` retained beds and generate new pure-instrumental project stems (`serene_devotional.mp3`, `heroic_history.mp3`, etc.—`6–8` stems total) and register `surya_siddhanta_kalpa_wheel` (`21` props) + strip `legacy_svg_path` + fix `dwaraka_durbar.json` (`"include_curtains": false`) in `assets/manifest.yaml`.
  * Normalize `5` quiet repo WAV SFX (`chain_rattle`, `fire_crackle`, `foot_thud`, `conch_blast`, `metal_clang`), delete MD5 clones (`whoosh-short.mp3`, `click-soft.mp3`), tag `ui_modern_only` cues, and update `assets/audio/bgm/CREDITS.md` & `sfx/CREDITS.md`.
  * Update `config.yaml` (`bgm_tracks`, `bgm_by_mood`, `bgm_by_pillar`, move `kinocut_*` into `qa:`, prune missing tracks); repair Series 2 `bgm_track` in `episodes.db` via `--repair`; fix `sound_mixer.py` L303 (`sfx_cue` drop), remove `-t 45` BGM LUFS cutoff, add outro tail fade on clipped SFX, enforce `<= 3` BGM acts, and switch `ElevenLabsEngine` default `cache_algo` to `"sha256"`.
  * Update audio/asset tests (`test_runtime.py` BGM/SFX/prop checks, `test_audio_pipeline_v2.py` L434/447/455, `test_elevenlabs_engine.py` L106 `64`-char SHA-256 test, missing `epic_history.mp3` test fixtures).
* **Expected Outcome:** `0` external BGM files, `0` speech detections in audio assets, working SFX mixing, and full `pytest` green on Schema `v4`.

### Phase 2 — Database Schema `v4 -> v5` Simplification & Automated Playlist Engine
* **Objective:** Remove all `series` / `episode_number` / `content_format` / `--create-series` complexity and implement automatic, crash-safe topical playlist selection, creation, and assignment.
* **Dependencies:** Phase 1 BGM alignment ensures migrated `videos.bgm_track` values map only to approved tracks.
* **Scope:**
  * Update `docs/schema.sql` and `sutradhar/db.py` (`Schema v5` DDL + lossless `v4 -> v5` migration with `episodes.v4.backup.db` snapshot + pure-English seeded playlist descriptions + `history_id = 10` backfill).
  * Replace `--context` (`v5`, `<= 10 KiB`), drop `--create-series`, decouple `build_audio.py` series continuity locks + emit `audio_ledger_ids`, link `audio_ledger.video_id` atomically on publish, and migrate `sutradhar/` internal imports off top-level `scripts/thumbnail_utils.py`.
  * Update `models.py` (drop `SeriesBible*`/`NewSeriesPlan`/`content_format`/episode numbering; add `PlaylistSelection`), `config.py`, `metadata_policy.py` (`resolve_or_create_playlist` with description + normalized title collision/adoption guard), `youtube_client.py` (4-step `UPLOADED` checkpoint, unconditional playlist assignment, privacy-preserving `--sync-playlists`), and `thumbnail_verifier.py` (`v1_legacy_svg` baseline exemption).
  * Update `docs/ARCHITECTURE.md` §2.7/§5 & `docs/SETUP_AND_OPERATIONS.md` DB references + DB/publishing test suites (`test_db_models.py`, `test_db_manager.py`, `test_publish_youtube.py`, `test_publishing_v2.py` incl. `test_06` `schema_version == 5`, `test_config_standardization.py`, `test_build_audio.py`, `test_audio_speed_pacing.py`, `test_production_acceptance.py`, `test_render_pipeline.py`, `test_render_qa.py`).
* **Expected Outcome:** Self-contained `PlaylistSelection` + `videos` model live in `episodes.db`, 100% of Shorts receive playlists automatically, and `--context` drops `> 80%` in size.

### Phase 3 — Caption Centering & Narrator / Character Visual Separation
* **Objective:** Fix the `76px` leftward caption shift, default host overuse, cover narrator defaults, and third-person lip-sync bug.
* **Dependencies:** Independent of Phase 2 DB schema (sequenced here to keep diffs clean and focused).
* **Scope:**
  * Update `captions.html.jinja2` (`.caption-group { left: 192px; right: 192px; }`, unify `#captions` `z-index: 35`), pass `max_window_words = 4` from `storyboard_composer.py`, update `assets/manifest.yaml` `caption_band_xyxy: [192, 1244, 888, 1392]`, and update `tests/test_runtime.py` L842–L843.
  * Fix `storyboard_composer.py` L663–L669 so `"narrator"` voiceover sets `speaking = False` on all characters; simultaneously decouple `scene_director.js` L364–L365 silent `acting` arm/head animation from `speaking`.
  * Mark `sutradhar_narrator` opt-in inside `assets/manifest.yaml`, replace `sutradhar_narrator` defaults in `thumbnail_builder.py` `THEME_COVER_CONFIGS`, enforce zero `"EP NN"` numbering in cover specs, and add caption-centering (`abs(center_x - width / 2) <= 2.0px`) + narrator-lip-sync assertions to `hyperframes_runner.py` & `quality_gate.py`.
* **Expected Outcome:** Captions centered accurately at `540.0px`, silent acting characters animate naturally without fake lip flap, and `sutradhar_narrator` stops appearing uninvited.

### Phase 4 — Audio-First `NarrationSegment` / `VisualShot` Choreography & Runtime Upgrades
* **Objective:** Break the 1-to-1 TTS paragraph lockstep so `12–20` dynamic `VisualShot`s, camera framing, movement, and word-cued SFX follow spoken storytelling.
* **Dependencies:** Phases 1–3 (`NarrationSegment` + `StoryboardIR.shots` modifies `models.py` cleanly after Phase 2 DB cleanup and Phase 3 narrator/speaking separation).
* **Scope:**
  * Retire ~21 legacy v1 fields from `ScenePlan` cleanly in `models.py`, splitting `AudioScriptPlan` (`NarrationSegment`s, `PlaylistSelection`, `ThumbnailSpec`) from full `EpisodePlan` (`StoryboardIR.shots` with `VisualShot`, `CharacterPlacement` motion/action-cue fields, `PropPlacement` reveal/sfx fields, `sfx_events`, `bgm_cues <= 3`).
  * Update `build_audio.py` to accept `AudioScriptPlan` (pre-storyboard TTS) and record `whisper_model_loaded` in `audio_manifest.json`.
  * Upgrade `storyboard_composer.py` to compile variable-length `VisualShot`s over `[0..total_duration_sec]` with disambiguated word-cue matching (`occurrence`), `0.0s` `"cut"` transitions, flattened SFX/BGM timestamps for `sound_mixer.py`, and removal of legacy `manifest.js` fallback.
  * Upgrade `seek_runtime.js`, `scene_director.js`, and `props_library.js` for shot zoom/focus targets, smooth `x -> end_x` translation, timed `action_at_cue` pose/expr shifts, progressive `reveal_local_t` prop drawing, and explicit `0s` `"cut"`.
  * Migrate remaining v1-field test fixtures cleanly (`test_build_audio.py`, `test_audio_speed_pacing.py`, `test_audio_pipeline_v2.py`, `test_production_acceptance.py`, `test_render_pipeline.py`, `test_render_qa.py`, `test_db_manager.py`, `test_publish_youtube.py`).
* **Expected Outcome:** Multi-shot Shorts synchronized to exact Hindi words and SFX cues, with zero static multi-second holds.

### Phase 5 — Mix-Hash Caching, QA Hardening, Final Doc Rewrite & Full Dry-Run Validation
* **Objective:** Eliminate duplicate FFmpeg audio passes, enforce storytelling pacing/audio gates in QA, rewrite user-facing documentation, and prove end-to-end quality on a full dry-run Short.
* **Dependencies:** Phases 1–4 complete.
* **Scope:**
  * Implement deterministic mix-hash caching in `storyboard_composer.py` / `sound_mixer.py` so `preview_frames.py` + `render_and_qa.py` never re-mix unchanged audio; wire `cfg["video"]["render_quality"]` cleanly to `render_optimizer.py`.
  * Add `max_static_shot_sec` (`<= 5.0s` without internal keyframe updates), `dropped_sfx == 0`, `bgm_acts <= 3`, and shot-aligned timestamps in `hyperframes_runner.py` & `quality_gate.py`.
  * Rewrite `docs/INSTRUCTIONS.md`, create `docs/ASSET_AUTHORING.md`, finalize `docs/ARCHITECTURE.md`, `docs/SETUP_AND_OPERATIONS.md`, and `README.md`, and update `tests/test_publishing_v2.py` `test_06` documentation assertions in lockstep.
  * Run full offline `pytest -q` suite (including `test_runtime.py` and `test_render_qa.py`), and execute a full offline dry-run rebuild (e.g., recreating Episode 6's *Surya Siddhanta* topic via `AudioScriptPlan` -> `build_audio.py` -> multi-shot `StoryboardIR` -> `preview_frames.py` -> `render_and_qa.py`, without uploading to YouTube).
* **Expected Outcome:** Complete, documented, tested 5-step pipeline validated end-to-end.

---

## 11. Phase-by-Phase Acceptance Criteria & Verification Procedures

Each phase must pass `.\.venv\Scripts\python.exe -m pytest -q --ignore=tests/test_runtime.py --ignore=tests/test_render_qa.py` (plus targeted Chromium/render suites where relevant) before advancing:

1. **Phase 1 Acceptance (Audio Provenance, SFX Calibration & Config Fix):**
   * `assets/audio/bgm/` contains zero downloaded/external MP3s, zero duplicate MD5s, `>= 6` project-generated stems in `assets/manifest.yaml` & `CREDITS.md`, and `faster-whisper` (`vad_filter=True`) reports `0` speech segments across every BGM and SFX file.
   * Zero references to `epic_history.mp3`, `wrath_confrontation.mp3`, `serene_blessing.mp3`, or removed Wikimedia tracks remain in `config.yaml`, `scripts/`, `tests/`, or live `episodes.db`.
   * Normalized repo impact WAVs reach `max_volume >= -3.0 dBFS` (`fire_crackle.wav` `mean >= -26.0 dBFS`), duplicate MD5s (`whoosh-short.mp3`, `click-soft.mp3`) are removed, `sound_mixer.py` retains both `transition_sfx` & `sfx_cue` (`0` silent drops), and `quality_gate.py` reads `cfg["qa"]` from `config.yaml`.
   * *(Requires post-Phase-1 human listening check)*: Listen to all remastered/new BGM stems & test `master_mix.wav` to verify musical balance and absence of synth artifacts.
2. **Phase 2 Acceptance (Schema `v5` & Auto-Playlist Engine):**
   * `PRAGMA user_version == 5`, `PRAGMA integrity_check == 'ok'`, `PRAGMA foreign_key_check` returns `[]`, and `sqlite_master` contains `playlists`, `videos`, `publishing_history`, `audio_ledger` with `0` legacy `series` / `episode_number` / `content_format` structures.
   * `db_manager.py --context` emits valid Schema `v5` JSON **`<= 10 KiB`** (down from `56,650 B`).
   * Lossless migration test on a copy of live `episodes.db` verifies `playlists 1..4` (English titles + valid English descriptions + preserved `youtube_playlist_id`s), `videos 1..6` (`'v1_legacy_svg'` on `1..2`, valid `bgm_track`s), `publishing_history 1..12` (incl. `history_id = 10` playlist backfill), and `audio_ledger 1..12` + live `video_id` linkage on new publishes.
   * Mocked `publish_episode()` assigns a YouTube playlist for **100% of videos** (`playlist_id != None`), blocks normalized duplicate playlist creation, preserves `public` playlist privacy during `private_review` `--sync-playlists`, and recovers idempotently from a simulated post-upload API failure via `'UPLOADED'` checkpoint + `--record-published`.
3. **Phase 3 Acceptance (Captions & Narrator Separation):**
   * `run_chromium_runtime_probe()` samples `>= 6` Devanagari cues asserting `abs(((left + right) / 2) - 540.0) <= 2.0px`, `right <= 888px`, `rect.bottom <= 1395px`, and multi-viewport proportional test confirms `0.500 ± 0.002` horizontal center across `720x1280`, `1080x1920`, and `1440x2560`.
   * Compiled `storyboard_compiled.json` enforces `speaking == False` for all characters in `speaker_role == "narrator"` intervals; frame inspection confirms mouths stay shut while silent gestures (`acting` arm/head motion) animate smoothly; covers contain `0` `sutradhar_narrator` defaults and `0` `"EP NN"` badges.
4. **Phase 4 Acceptance (Audio-First Multi-Shot Choreography):**
   * `build_audio.py` validates `AudioScriptPlan` cleanly with `storyboard_ir = None`.
   * `storyboard_compiled.json` confirms decoupled visual shots (`len(shots) > len(narration_segments)` on multi-beat scripts), continuous `[0.0..total_duration_sec]` coverage, `"cut"` transitions with `transition_duration_sec == 0.0`, accurate multi-occurrence `cue_word` timestamps, and flattened `sfx_events` / `bgm_cues` in `mixer_manifest`.
5. **Phase 5 Acceptance (Hardening, Full Suite & Dry-Run Review):**
   * Full `.\.venv\Scripts\python.exe -m pytest -q` (zero ignored suites) passes 100%, including updated `test_runtime.py`, `test_render_qa.py`, and `test_publishing_v2.py::test_06`.
   * Full dry-run Short (`render_and_qa.py`) verifies: zero duplicate mix pass on unchanged audio, `max_shot_hold <= 5.0s` (or animated internal keyframes), `dropped_sfx == 0`, `1 <= bgm_acts <= 3`, `48 kHz` stereo `-14.0 ± 0.5 LUFS`, `<= 55 MiB`, KinoCut dual pass (`dark >= 88.0`, `default >= 55.0`, `static_fraction <= 0.15`), `hf-seek` `MAE <= 0.5`.
   * *(Requires post-Phase-5 human visual/audio inspection)*: Inspect `build/final_qa_grid.jpg`, `build/thumbnail.jpg`, and rendered MP4 playback side-by-side against Episode 6 baseline for narrative pacing, visual accuracy, centered captions, and clean instrumental music. Also verify whether `faster-whisper small` `model.bin` has been provisioned locally or update alignment SLA transparently.

---

## 12. Potential Risks, Backward Compatibility, Migration Safeguards & Dependencies

| Risk / Concern | Likelihood / Impact | Mitigation & Safeguard Built Into Plan |
| :--- | :--- | :--- |
| **Migration corrupting live `episodes.db`** | Low / High | Automatically copy `episodes.db -> episodes.v4.backup.db` prior to Phase 2 DDL changes; run migration inside one SQLite transaction with rollback; run `PRAGMA foreign_key_check` & `PRAGMA integrity_check` before commit; dry-run migration first against a temporary copy in tests. |
| **Accidental Duplicate YouTube Playlists Across Punctuation/Dashes** | Medium / Medium | Enforce normalized `casefold` + punctuation/dash folding against **both** local SQLite `playlists` and paginated YouTube `playlists.list(mine=True)` before creating any new YouTube playlist; adopt matching channel playlists automatically into SQLite. |
| **Accidentally Privatizing Live Public Playlists** | Confirmed Live Bug / High | Store per-playlist `privacy_status` in SQLite `playlists` and stop `update_playlists`/`--sync-playlists` from overriding existing `public` playlists to `private` when `upload_mode == 'private_review'`. |
| **Mid-Publish Crash Leaving Untracked YouTube Video** | Medium / Medium | Insert local `playlists` row (guaranteeing non-null `playlist_id`) before `videos().insert`, checkpoint `videos.status = 'UPLOADED'` + `youtube_video_id` immediately upon upload completion, and make `--record-published` idempotent on `youtube_video_id`. |
| **Audio/Visual Breakage During Multi-Phase Edits** | High / Medium | Sequence Phase 1 (`sfx_cue` + BGM cleanup) -> Phase 2 (Schema `v5` + DB tests) -> Phase 3 (Captions + Narrator) -> Phase 4 (`NarrationSegment`/`VisualShot` + legacy fixture migration) -> Phase 5 (QA + Doc `test_06`). Every phase leaves the full test suite green without half-migrated schemas. |
| **Chromium/Playwright Render Time Growth Under 15–20 Shots** | Low / Medium | Canvas2D draws vector geometry in-memory; switching shot dictionaries does not increase frame count (`~1,500` frames for `50s` at `30fps`). Benchmark Ep 6 vs dry-run render duration in Phase 5 to confirm `timeout_sec = 900` remains ample. |
| **Hindi Word Cue Mismatches or Repeated Words** | Medium / Medium | Support optional `occurrence` count and fallback `start_sec` alongside `cue_word`, normalize punctuation consistently with `caption_builder.py`, and fail closed cleanly in `preview_frames.py` (`CompositionError`) if an explicit cue word cannot match—never silently dropping SFX or freezing a shot. |
| **Audio Asset Normalization Artifacts / Whisper `small` Cache Gap** | Medium / Medium | Keep `allow_synth_fallback = False` in `sound_mixer.py` and keep committed `scripts/generate_bgm_library.py` deterministic + ear-tested in Phase 1. Log exact `whisper_model_loaded` in `audio_manifest.json` rather than silently claiming `small` while running `base`, and document local HF cache provisioning in `SETUP_AND_OPERATIONS.md`. |
