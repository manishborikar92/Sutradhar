# Sutradhar Video Creator AI — Codebase Audit, Audio Provenance & Improvement Plan

> **Document Status:** Audit & Architecture Improvement Plan *(Proposed — awaiting approval; no code, config, database, test, or media asset changes have been executed yet).*  
> **Baseline Audited:** Repository commit `78384ae` and live artifacts from Episode 6 (`build/episode_plan.json`, `build/composition/storyboard_compiled.json`, `build/qa_report.json`, `build/final_qa_grid.jpg`, `episodes.db`).  
> **Epistemic Convention:** This document separates **Confirmed Issues** (directly observed in files, SQLite rows, FFmpeg/Whisper analysis, Chromium telemetry, and rendered frames) from **Proposed Changes** and **Items Requiring Post-Implementation Listening/Visual Verification**.

---

## 1. Executive Summary

Sutradhar already has a strong deterministic engineering core: `Canvas2D + DOM` ES modules driven by GSAP `hf-seek` timelines, `HORIZON_Y = 1142` grounding checks, ElevenLabs `eleven_v4` speech synthesis, `faster-whisper` word alignment, `6.5:1` sidechain ducking + 2-pass `loudnorm`, `<= 55 MiB` bitrate guardrails, and hardened YouTube publishing with `sardefault.jpg` CDN parity.

However, generated Shorts currently feel **generic, repetitive, and poorly synchronized** because **six root causes** work against storytelling:

1. **1-to-1 Lockstep Between Narration Paragraphs and Visual Scenes (`7.4s–10.7s` Holds):** Visual shots cannot change inside a TTS segment; characters sway idly for entire paragraphs while narration moves through multiple actions or settings.
2. **Default On-Screen Narrator & Broken Third-Person Lip-Sync:** `storyboard_composer.py` forces `speaking = True` on characters during `"narrator"` voiceover, while templates, thumbnails, and missing doc guidance repeatedly put `sutradhar_narrator` on screen instead of story subjects.
3. **Captions Shifted `76px` Left of Frame Center:** `.caption-group` uses asymmetric margins (`left: 52px; right: 204px`), centering text at `464px` instead of `540px` on a `1080px` stage.
4. **Downloaded Wikimedia BGM Contamination & Broken Audio Wiring:** Five externally downloaded BGM tracks remain in `assets/audio/bgm/`, two of which (`veena_devotional_serene.mp3` and `raga_kiravani_meditative.mp3`) contain **confirmed English spoken voice introductions** (`veena_devotional_serene.mp3` actively leaked into Episodes 5 and 6). Meanwhile, `config.yaml` and `episodes.db` reference deleted BGM filenames (`epic_history.mp3`, `wrath_confrontation.mp3`, `serene_blessing.mp3`), `sound_mixer.py` silently drops `sfx_cue` whenever `transition_sfx` is set, and Pydantic schemas reject `sfx_events` / `prop.sfx`.
5. **Overlapping Legacy/v2 Schemas & Silent Fallbacks:** `ScenePlan` carries ~18 dead v1 visual fields that agents still fill out despite `StoryboardIR` ignoring them; `ElevenLabsEngine` defaults to `md5` caching while docs claim `sha256`; and `whisper_aligner.py` falls back from missing `small` to `base`.
6. **Agent Instructions & QA Incentives:** `docs/INSTRUCTIONS.md` embeds low-level FFmpeg/GSAP internals while omitting research steps, multi-shot pacing rules, and strict voice-only narration rules; meanwhile `quality_gate.py` treats subtle background shimmer/zoom as sufficient motion.

---

## 2. Confirmed Audit Findings (Code, Telemetry, Visuals & Provenance)

### 2.1 Visual Stagnation & 1-to-1 Narration Lockstep (Confirmed)

* **Strict Count Parity Lock:** `scripts/sutradhar/visual/storyboard_composer.py` (`verify_plan_audio_parity`, L369–L373) and `scripts/sutradhar/models.py` (`EpisodePlan.validate_scenes_and_originality`, L872–L876) raise `CompositionError` / `ValidationError` unless `len(plan.scenes) == len(storyboard_ir.scenes) == len(audio_manifest["scenes"])`.
* **Forced Long Visual Holds:** Because `plan.scenes` is also the ElevenLabs TTS synthesis unit (`8–35` words per `docs/INSTRUCTIONS.md` L41), natural prosody yields `~6` scenes lasting **7.41s–10.68s** each in Episode 6 (`build/composition/storyboard_compiled.json`: `[9.39s, 8.79s, 10.68s, 7.41s, 7.88s, 8.60s]`).
* **Static Intra-Scene Rendering:** Even though `scripts/build_audio.py` already generates per-word `global_start` / `global_end` timestamps in `build/audio/audio_manifest.json` *before* visuals compile:
  * `templates/runtime/core/scene_director.js` (`drawSingleScene`, L92–L392) draws one backdrop, one prop list, and static character `pose`/`expr` values throughout the entire scene duration.
  * `templates/runtime/core/seek_runtime.js` (`applyCameraTransform`, L142–L159) applies only a slow sinusoidal drift around canvas center `(540, 960)`—no framing switches (`wide` / `medium` / `close_up`), subject focus targets, or entrances/exits.
  * `templates/runtime/props/props_library.js` (`drawPropList`, L1753–L1814) ignores `PropPlacement.cue_word` visually; `magnifying_sector_lens` hardcodes default `progress`/`pop = 1.0` (L1690–L1700), and `ScenePlan.expression_change` / `active_diagram_stage` are ignored by `storyboard_composer.py`.
  * **Evidence in Episode 6 (`build/final_qa_grid.jpg`):**
    * Frames `#1–#3` (`0.25s–7.91s`, `9.39s` hold) show the same figure, purple hills, and wheel with only minor zoom/mouth movement.
    * Frame `#9` (`earth_globe` floating over purple ridges) ignored `ScenePlan.diagram_rig: "spacetime_comparator"` (`build/episode_plan.json` L498) because `StoryboardIR` used `earth_globe`.
    * Frames `#11–#12` narrate cosmic dissolution (*Pralaya*) and rebirth (`7.88s`), yet display bright purple palace pillars (`brahmaloka_sabha`) and a static smiling Brahma.
* **Broken `"cut"` Transition:** `storyboard_composer.py` L826 hardcodes `"transition_duration_sec": 0.36 if scene_idx > 0 else 0.0`, and `scene_director.js` L454–L457 has branches only for `"iris"`, `"whip"`, and `"dip"`—falling back to `drawAlphaCrossfade` even when `"cut"` is requested.
* **Motion Gate False Confidence:** `scripts/sutradhar/qa/quality_gate.py` enforces `static_fraction <= 0.15` (`extractplanes=y` diff floor `0.35`). Episode 6 passes with `static_fraction = 0.0461` (`build/qa_report.json` L369) solely from star twinkle, subtle zoom, and rotating dial hands while the storytelling image remains frozen.

### 2.2 Narrator Character Overuse & Third-Person Lip-Sync Bug (Confirmed)

* **Third-Person Lip-Sync Bug:** In `scripts/sutradhar/visual/storyboard_composer.py` L663–L669:
  ```python
  speaking = (
      (sc_plan.speaker_role == "character_dialogue" and preset_key == sc_plan.primary_character)
      or (
          sc_plan.speaker_role == "narrator"
          and (preset_key == "sutradhar_narrator" or preset_key == sc_plan.primary_character or len(runtime_chars) == 0)
      )
  )
  ```
  When `speaker_role == "narrator"`, the runtime sets `speaking = True` on `sutradhar_narrator`, `primary_character`, or the first character (`len(runtime_chars) == 0`). In Episode 6, **every scene has `speaker_role == "narrator"`, yet all 6 compiled scenes have `speaking = True`** (`ancient_scholar`, `sutradhar_narrator`, and `brahma` continuously open mouths via `computeSpeechMouthOpen(t)` and wave arms via `autoArmLift` during third-person narration).
* **Narrator Overuse Across Episodes & Covers:**
  * SQLite `episodes.db` history shows `sutradhar_narrator` appeared on screen in Ep 1 (`1/7` scenes), Ep 2 (`3/6`), Ep 3 (`5/7`), Ep 4 (`1/7`), Ep 5 (`4/6` scenes), and Ep 6 (`2/6` scenes).
  * `scripts/sutradhar/visual/thumbnail_builder.py` (`THEME_COVER_CONFIGS`, L77–L106) defaults both `"cosmic_explainer"` and `"observatory_cosmos"` covers to `{"role": "sutradhar_narrator", ...}`.
  * `docs/INSTRUCTIONS.md` never states that narration should normally be voice-only and never advises `0`-character atmospheric/prop shots. Visually, `sutradhar_narrator` and `ancient_scholar` also wear near-identical orange robes and beards (`build/final_qa_grid.jpg` `#1–#3` vs `#6–#8`).

### 2.3 Horizontal Caption Misalignment (Confirmed)

* **Root Cause:** `templates/runtime/captions/captions.html.jinja2` L22–L36 places `.caption-group` at:
  ```css
  position: absolute;
  left: 52px;
  right: 204px;
  top: 1244px;
  max-height: 148px;
  ```
  On a `1080x1920` canvas (`center_x = 540px`), the container occupies `[52..876]` (`width = 824px`), centering text at `(52 + 876) / 2 = 464px`—**76px left of frame center**.
* **Measured Evidence:** `build/qa_report.json` (`caption_checks`, L68–L135) reports `"left": 62, "right": 866, "width": 804` across all sampled timestamps (`center_x = (62 + 866) / 2 = 464.0px`), visibly shifted left of centered subjects like Brahma in `build/final_qa_grid.jpg` (`#11–#12`).
* **Why Asymmetric Padding Was Added Unnecessarily:** The HyperFrames `--safe-zone shorts` clear band is `[[288, 1248, 48, 888]]` (`node_modules/hyperframes/dist/chunk-5EJ2MQQN.js` L174), which ends at `Y = 1248`. At `top: 1244px..1395px`, `#caption-group` already sets `data-layout-allow-safe-zone="true"` (`captions.html.jinja2` L86) to bypass `safeZoneFinding` (`chunk-5EJ2MQQN.js` L1002). However, the asymmetric `[52..876]` box was subsequently frozen into `assets/manifest.yaml` L18–L22 (`caption_band_xyxy: [52, 1246, 876, 1390]`), `docs/INSTRUCTIONS.md` L129, and `tests/test_runtime.py` L842–L843 (`assertIn("left: 52px;", ...)` and `assertIn("right: 204px;", ...)`).

### 2.4 Downloaded Audio Assets, Provenance & BGM/SFX Pipeline Audit (Confirmed)

A full file-level, git-history, spectral, and `faster-whisper` (`base` int8 with normalized audio & `vad_filter=True` + unvoiced `60s` scan) audit was completed across all audio assets in `assets/audio/`.

#### A. BGM Inventory & Provenance Verdict (9 Files in `assets/audio/bgm/`)

| File | Origin / Provenance | Tech Specs & RMS / Mid-Band (`300–3400 Hz`) | Whisper Voice / Speech Scan | Decision & Reason |
| :--- | :--- | :--- | :--- | :--- |
| `veena_devotional_serene.mp3` | **Downloaded (Wikimedia Commons)** — `Shri_Nilotpala_Nayike,_rendered_on_the_Veena_by_L_Ramakishnan.ogg` (`CC0 1.0`) | `165.02s`, `48 kHz` stereo, `-20.1 dB` RMS, **`77%` energy in `300–3400 Hz`** | **CONFIRMED SPEECH:** `VAD=[(7.3s–15.3s, "The next critique is Sri Miloth Palanaike...", no_speech_prob=0.18)]`; `NOVAD=[(0.0–14.0s, "...Muttaswami Dixeter...")]` | **REMOVE.** Downloaded track containing ~15s spoken English lecture intro; **leaked into Ep 5 & Ep 6** via `bgm_mood: "serene"`. |
| `raga_kiravani_meditative.mp3` | **Downloaded (Wikimedia Commons)** — `Kiravani-L_Ramakrishnan.ogg` (`CC0 1.0`) | `165.02s`, `48 kHz` stereo, `-20.1 dB` RMS, `58%` mid-band | **CONFIRMED SPEECH:** `VAD=[(0.0s–2.0s, "I'll start with Kee-da-Wani.", no_speech_prob=0.03, lang=en 0.95)]` | **REMOVE.** Downloaded track with confirmed spoken English announcement at `0.0s–2.0s`. |
| `veena_viriboni_royal.mp3` | **Downloaded (Wikimedia Commons)** — `Viriboni,_rendered_on_the_Veena.ogg` (`Smt. Pushpa Srivatsan`, `CC0 1.0`) | `165.02s`, `48 kHz` stereo, `-21.0 dB` RMS, `14%` mid-band | `VAD=[]` across `165s` | **REMOVE.** Externally downloaded recording (policy: retain only project-created BGM). |
| `cosmic_synth_pad.mp3` | **Downloaded (Wikimedia Commons)** — `Ambient_music_test,_Yamaha_CK61.flac` (`Wilfredor`, `CC0 1.0`) | `165.02s`, `48 kHz` stereo, `-19.1 dB` RMS, `25%` mid-band | `VAD=[]` across `165s` | **REMOVE.** Externally downloaded synth recording (policy: retain only project-created BGM). |
| `orchestral_sarabande_strings.mp3` | **Downloaded (Wikimedia Commons)** — Grieg *Holberg Suite* (`U.S. Marine Band`, Public Domain, embedded 2013 USMB concert ID3 tags) | `165.02s`, `48 kHz` stereo, `-22.0 dB` RMS, `53%` mid-band | `VAD=[]` across `165s` | **REMOVE.** Externally downloaded classical orchestra recording with embedded USMB tags & Western concert style. |
| `cosmic_mystery.mp3` | **Project-Created** — synthesized via FFmpeg (`a7a98c9~1:scripts/build_assets.py` `divine_cosmic` E3/B3/E4/E5 + pink noise) | `165.34s`, `48 kHz` stereo, `-42.4 dB` RMS (`peak -31.2 dB`), `md5=2ad448da` | `VAD=[]` (pure instrumental drone) | **RETAIN & UPGRADE.** Project-owned instrumental; normalize/enrich harmonic texture to eliminate `-42 dB` ultra-quiet thin drone feel. |
| `dramatic_mythology.mp3` | **Project-Created** — synthesized via FFmpeg (`build_assets.py` `theatrical_narrative` C#3/G#3/C#4/C#5 + pink noise) | `165.14s`, `48 kHz` stereo, `-47.8 dB` RMS (`peak -37.4 dB`), `md5=13fd74c8` | `VAD=[]` (pure instrumental drone) | **RETAIN & UPGRADE.** Project-owned instrumental; boost/enrich harmonic richness cleanly. |
| `sorrow_tragedy.mp3` | **Project-Created** — synthesized via FFmpeg (`build_assets.py` `melancholy_tragedy` G2/Bb2/D3/Bb3 + brown noise) | `165.24s`, `48 kHz` stereo, `-44.2 dB` RMS (`sub<200Hz=98%`), `md5=02d8b2c5` | `VAD=[]` (pure instrumental drone) | **RETAIN & UPGRADE.** Project-owned instrumental; add subtle upper harmonics so phone speakers don't lose 98%-sub-bass bed. |
| `tense_confrontation.mp3` | **Project-Created** — synthesized via FFmpeg (`build_assets.py` `tense_confrontation` D2/A2/D3 + brown noise) | `165.19s`, `48 kHz` stereo, `-39.5 dB` RMS (`sub<200Hz=99%`), `md5=6de030fe` | `VAD=[]` (pure instrumental drone) | **RETAIN & UPGRADE.** Project-owned instrumental; add percussive pulse & upper harmonics (`sub<200Hz` currently `99%`). |

* **Key Musical Gap Identified:** Removing the 5 downloaded Wikimedia tracks leaves **4** valid project-created stems, all of which were generated as simple FFmpeg sine-plus-noise drones at `-39.5` to `-47.8 dB` RMS (`scripts/build_assets.py` was subsequently deleted in commit `a7a98c9`). They contain zero melodic motifs or rhythmic evolution and lack coverage for *serene/devotional*, *royal/heroic*, and *wonder/discovery* moods. Moreover, `tests/test_runtime.py` L326 asserts `len(bgm_files) >= 8`. Therefore, **generating a richer suite of 8+ pure-instrumental, project-created BGM stems** via a committed repo synth/DSP generator (while never falling back to a crude runtime `sine=` generator in `sound_mixer.py`) is strongly recommended.

#### B. Every Reference to Downloaded or Missing BGM Tracks

1. **`config.yaml` (L97–L115) & `scripts/sutradhar/db.py` `cmd_context()` (L995):** Lists missing/deleted BGM filenames `epic_history.mp3`, `wrath_confrontation.mp3`, and `serene_blessing.mp3` (deleted in `046c851`/`a7a98c9`). Causes `SceneVisualSpec.bgm_mood = "epic"` or `"wrath"` to raise `AudioMixError` at runtime (`sound_mixer.py` L141–L165).
2. **`assets/manifest.yaml` (L74–L199):** Contains all 5 Wikimedia BGM entries (`L129–L199`), maps `"serene"` tag onto `veena_devotional_serene.mp3`, and cites deleted `scripts/build_assets.py` + deleted `assets/bgm/*.mp3` on the 4 repo stems (`L81–L125`).
3. **`assets/audio/bgm/CREDITS.md` (L1–L19):** Lists all 5 Wikimedia tracks (`L11–L15`) and attributes repo beds to deleted `scripts/build_assets.py` / `assets/bgm/`.
4. **`episodes.db`:**
   * `series` row `series_id = 2` (*Hidden History of Ancient India*) stores `bgm_track = 'epic_history.mp3'` (non-existent file).
   * `episodes` rows `2` & `5` `script_json` reference `epic_history.mp3`; Ep 5 & Ep 6 `storyboard_ir` scenes specify `bgm_mood: "serene"`, which resolved at render time to downloaded `veena_devotional_serene.mp3`.
5. **Ephemeral Build Outputs (`build/`):** `build/audio/audio_manifest.json`, `build/episode_plan.json`, `build/manifest.js`, `build/new_series_plan.json` (carry `cosmic_mystery.mp3` and Ep 6's `bgm_mood: "serene"` cues; regenerated on next build).
6. **Tests (`tests/`):**
   * `tests/test_audio_pipeline_v2.py` L433–L456 opens `assets/audio/bgm/veena_devotional_serene.mp3` directly (`abs(lufs_veena - lufs_myth) > 18.0` and 2-act mix).
   * `tests/test_runtime.py` L80 copies `veena_devotional_serene.mp3` and L326 enforces `len(bgm_files) >= 8`.
   * References to deleted `epic_history.mp3` in DB/publishing fixtures: `tests/test_build_audio.py` L525, `tests/test_db_manager.py` L760/803/864/876/1408/1463, `tests/test_db_models.py` L233, `tests/test_publishing_v2.py` L71 & L302.

#### C. SFX & Other Asset Provenance Audit

* **36 SFX Files in `assets/audio/sfx/` (`0` contain speech per Whisper `vad_filter=True` scan):**
  * **17 Repo-Generated WAVs** (from `scripts/build_sfx_bgm.py` in commit `45088d7` and `scripts/build_assets.py` in `013917e`):
    * *Well-leveled (`-1.5` to `-9.9 dB` peak, `-10.5` to `-28.5 dB` RMS):* `cosmic_chime.wav`, `crystal_shatter.wav`, `curtain_whoosh.wav`, `energy_hum.wav`, `footstep_heavy.wav`, `laser_strike.wav`, `magma_crack.wav`, `sub_hit.wav`, `sword_clash.wav`, `tension_swell.wav`, `thunder_rumble.wav`, `whoosh_soft.wav`. *(Note: `curtain_whoosh.wav` is domain-legacy for removed velvet theatre curtains; retain optionally or mark low-priority).*
    * *Severely under-leveled (`-13.0` to `-32.1 dB` peak, `-34.3` to `-46.0 dB` RMS — barely audible when mixed against `-14 LUFS` voice!):* `chain_rattle.wav` (`-45.8 dB`), `fire_crackle.wav` (`-46.0 dB`), `foot_thud.wav` (`-36.0 dB`), `conch_blast.wav` (`-34.6 dB`), `metal_clang.wav` (`-34.3 dB`). **Proposed fix:** peak-normalize to `-1.5 dBTP` / calibrate loudness during cleanup.
  * **19 Downloaded MP3s** (byte-for-byte identical to `node_modules/hyperframes/dist/skills/media-use/audio/assets/sfx/*.mp3`, Pixabay Content License — commercial/non-commercial use permitted without attribution; clean legal provenance and **zero human speech**):
    * *High Storytelling Value (Retain):* `impact-bass-1.mp3`, `impact-bass-2.mp3`, `riser.mp3` (`10.03s` climax build), `whoosh-cinematic.mp3`, `whoosh.mp3`, `chime.mp3`, `sparkle.mp3`, `pop.mp3`, `glitch-1.mp3`, `glitch-2.mp3`, `glitch-3.mp3` (useful for cosmic/modern contrast cuts).
    * *Byte-Identical MD5 Duplicates (Remove/Alias):* `click-soft.mp3` == `click.mp3` (`7f90c47f`, `11,702 B`); `whoosh-short.mp3` == `whoosh.mp3` (`e7e7597b`, `18,390 B`). Note `tests/test_audio_pipeline_v2.py` L455 explicitly references `whoosh-short.mp3`, so deduplication must update that test or preserve an alias map cleanly.
    * *Out-of-Tone SaaS/Desktop UI SFX (Evaluate for Removal or Explicit "Modern UI Only" Tagging):* `click.mp3`, `key-press.mp3`, `typing.mp3`, `error.mp3`, `notification.mp3`, `ping.mp3` (`24 kHz` mono/low-rate). None violate voice/licensing rules, and `tests/test_runtime.py` L335 asserts `>= 19` MP3s, so keep `assets/manifest.yaml` tags explicit (excluding software clicks from default mythology cues unless pruned cleanly alongside `test_runtime.py`).
* **SFX Pipeline Defects (`sound_mixer.py` & `storyboard_composer.py`):**
  1. `sound_mixer.py` L303 discards `sc.sfx_cue` whenever `transition_sfx` is set (`Episode 6` dropped `chime.mp3`, `impact-bass-1.mp3`, `sparkle.mp3` across 4 of 6 scenes, mixing only 6 transition SFX!).
  2. `PropPlacement` (`models.py` L390) and `SceneVisualSpec` (`models.py` L434) use `extra="forbid"` without `sfx` / `sfx_events` / `bgm_cues` fields, even though `sound_mixer.py` L210–L326 attempts to read them, and `storyboard_composer.py` L976–L993 omits `bgm_cues` and `sfx_events` when building `mixer_manifest`.
  3. `config.yaml` L116–L129 `sfx_tracks` omits `4` `.wav` files and all `19` `.mp3` files (`models.py` L614–L625 only validates `ScenePlan.transition_sfx` against this incomplete list).
  4. `sound_mixer.py` L560 uses a rigid `0.8s` BGM overlap with no cap on act transitions (Ep 6 ran `5` BGM acts in `52.75s`), and `measure_integrated_lufs` L66–L67 truncates analysis at `-t 45` even for `165s` stems.
  5. Both `scripts/preview_frames.py` L72 and `scripts/render_and_qa.py` L75 run `compose_storyboard(..., mix_audio=True)`, repeating full FFmpeg mixing twice per episode.
* **Non-Audio Asset & Model Findings:**
  * **Props (`21` files vs `20` in manifest):** `assets/props/surya_siddhanta_kalpa_wheel.json` exists on disk (added in `78384ae`) and was used in Ep 6, yet is missing from `assets/manifest.yaml` (`tests/test_runtime.py` L341 hardcodes `len(manifest["props"]) == 20`). Five prop JSONs (`brahmaloka_time_chakra`, `mehrauli_iron_pillar`, `samudra_manthan_halahala`, `shani_drishti_mandala`, `surya_siddhanta_kalpa_wheel`) and 4 manifest entries still retain dead `legacy_svg_path` keys. Nine props (`amrita_kalash`, `brass_clock`, `halahala_orb`, `kurma_avatar`, `magnifying_sector_lens`, `mount_mandara`, `trishul`, `vasuki_serpent`, `wedding_mandap`) are valid Canvas2D assets currently unused in DB episodes.
  * **Environments (`8` presets):** `assets/environments/dwaraka_durbar.json` still sets `"include_curtains": true`, contradicting `docs/INSTRUCTIONS.md` §4 (`"never force velvet theatre curtains"`). Two presets (`cosmic_ocean_manthan`, `dwaraka_durbar`) are unused in published DB episodes (`Ep 4` used `kailash_horizon`/`samudra_manthan_halahala`).
  * **Characters (`12` presets):** Five valid heroes/deities (`balarama`, `kakudmi`, `revati`, `surya_dev`, `vishnu`) remain unused in DB episodes while `sutradhar_narrator` appeared repeatedly.
  * **Fonts (`assets/fonts/`):** `31` `.woff2` files, local `@font-face` only (SIL OFL, zero remote requests). However, `Cormorant Garamond`, `Rozha One`, and `Tiro Devanagari Hindi` are declared in `fonts.css` & `assets/manifest.yaml` yet never referenced in any template or script (`test_runtime.py` L315 asserts `len(woffs) == 31`).
  * **Whisper Local Cache Discrepancy:** `whisper_aligner.py` (`is_whisper_model_cached`, L241–L271) checks for `models--Systran--faster-whisper-small`, finds `model.bin` missing in local HuggingFace cache (`C:\Users\manis\.cache\huggingface\hub\...`), and falls back at runtime to **`base`** while all documentation asserts **`faster-whisper small`**. *(Environment-specific cache item requiring verification or `small` download).*

### 2.5 Overlapping Plan Schemas, Cache Inconsistency & Unused Config (Confirmed)

* **Dual/Conflicting Plan Schemas:** `ScenePlan` (`models.py` L482–L524) preserves ~18 legacy v1 fields (`visual_mode`, `backdrop_rig`, `diagram_rig`, `active_diagram_stage`, `secondary_character`, `tertiary_character`, `callout_headline`, `callout_subtext`, `action_gesture`, `mood_palette`, `particle_theme`, `camera_motion`, `shot_type`, `transition_type`, `fx_theme`, `vfx_elements`, `characters`, `pose_preset`, `expression_preset`, `infographic_type`, `infographic_text`, `expression_change`, `voice_override`) plus optional nested `visual_spec` alongside `StoryboardIR.scenes`. Agents waste tokens setting ignored v1 fields that contradict `StoryboardIR`.
* **TTS Cache Hash Mismatch:** Docs claim SHA-256 caching and `build_audio.py` L417 writes `compute_scene_sha256` into `audio_ledger` (`episode_id` stays `NULL` on all `12` live rows because ledger writes happen pre-publish and aren't linked back on publish), whereas `ElevenLabsEngine.__init__` (`elevenlabs_tts.py` L482) defaults `cache_algo = "md5"` (and `test_elevenlabs_engine.py` L106 asserts 32-char MD5). Note `is_scene_cached()` already checks both `sha256` and `md5`.
* **Unused Config Keys:** `config.yaml` `contextual_text` (L42–L46) is unread; `video.render_quality: high` (L71) is ignored because `render_optimizer.py` L236 hardcodes `quality="standard"`; `scripts/sutradhar/config.py` validates removed legacy keys (`min_episodes`, `content_format`, `target_duration_range`).

---

## 3. Architectural Simplification: Retain, Improve, Consolidate, or Remove

| Component | Decision | Rationale & Action |
| :--- | :--- | :--- |
| **`templates/runtime/` (`seek_runtime.js`, `atmosphere_v1.js`, `architectural_stage.js`, `character_engine.js`, `props_library.js`, `transitions.js`)** | **Retain & Extend** | Core deterministic Canvas2D runtime (`hf-seek`, `traceCapsule`, 5-finger hands, 2.5D head turns, peak clamping, throttled grain) works well. Extend with shot-level keyframe animation, camera focus framing, pose/expression/prop-reveal interpolation on word timestamps, and true `0s` `"cut"`. |
| **`captions.html.jinja2`, `caption_builder.py`, `whisper_aligner.py`** | **Retain & Fix Layout** | Keep Whisper alignment + RMS burst snapping + em-dash keyword highlighting. Center `.caption-group` (`192px` symmetric insets -> `540px` center), harmonize `MAX_WINDOW_WORDS` to `4`, and either ensure `small` cache or align fallback diagnostics transparently. |
| **`elevenlabs_tts.py` & `sound_mixer.py`** | **Retain & Repair** | Keep Viraj `eleven_v4`, tag-preserving pronunciations, `6.5:1` ducking, single final 2-pass `loudnorm`. Fix dropped `sfx_cue`, add first-class `sfx_events`/`prop.sfx`/`bgm_cues`, cap BGM `<= 3` acts, remove `-t 45` cap, unify cache default to `sha256` (with MD5 read fallback), and remove double audio mixing. |
| **Audio Asset Library (`assets/audio/`)** | **Purge Downloaded BGM & Rebalance** | Remove all 5 Wikimedia BGM files; regenerate/expand project-owned pure-instrumental BGM stems (`8+` balanced stems) via committed generator script; deduplicate MD5-identical SFX (`click-soft.mp3`, `whoosh-short.mp3`), peak-normalize 5 quiet WAVs, and tag SFX cleanly by story domain. |
| **Schema (`models.py`)** | **Simplify to Audio-First v3** | Replace overloaded `ScenePlan` + `SceneVisualSpec` duplication with `NarrationSegment` (voice script) + `StoryboardIR.shots` (`VisualShot`, 1.8–4.5s anchored to word cues). Drop ~18 dead v1 visual fields. |
| **`scripts/sutradhar/visual/storyboard_composer.py` & `thumbnail_builder.py`** | **Fix Bugs & Decouple** | Fix L663–L669 narrator lip-sync bug; compile variable-length `VisualShot`s over `[0..total_duration_sec]`; resolve `cue_word` anchors; remove `sutradhar_narrator` defaults from `THEME_COVER_CONFIGS`. |
| **CLI Scripts (`scripts/*.py`)** | **Keep 6 Runbook Commands** | Retain thin 6-command runbook (`db_manager`, `build_audio`, `preview_frames`, `render_and_qa`, `publish_youtube`, `refresh_youtube_token`, plus `audition_voices`). Consider consolidating `scripts/thumbnail_utils.py` (pure re-export facade) and pruning dead `scripts/elevenlabs_engine.py` redundancy after test migration. |
| **QA & Publishing (`hyperframes_runner.py`, `quality_gate.py`, `youtube_client.py`)** | **Retain & Harden** | Retain KinoCut dual check, `<= 55 MiB`, `2:3` crop, `sardefault.jpg` CDN parity, and atomic DB commit. Add horizontal caption-center gate (`abs(center_x - width/2) <= 2px`), shot-hold ceiling (`<= 5.0s`), zero narrator-lip-sync check, `bgm_acts <= 3`, `dropped_sfx == 0`, and shot-aligned preview grid sampling. |
| **Legacy Metadata & Artifacts** | **Remove** | Strip `legacy_svg_path` from 5 prop JSONs & `manifest.yaml`, remove `"include_curtains": true` in `dwaraka_durbar.json`, delete `manifest.js` fallback in `storyboard_composer.py` L206, and prune stale `config.yaml` / `config.py` dead keys. |

---

## 4. Target Documentation Structure & Responsibilities (`docs/` & Root)

Keep Markdown docs **lean, non-duplicative, and clearly scoped**. *Note: `tests/test_publishing_v2.py` (`test_06_documentation_manifests_and_context_consistency`, L614–L675) currently enforces exact structure (`## 1.`..`## 16.`, `180–450` lines) and literal tokens (`"faster-whisper small"`, `"<= 55 MiB"`, `"rect.bottom <= 1395px"`) on live `docs/INSTRUCTIONS.md`, `docs/SETUP_AND_OPERATIONS.md`, and `README.md`. Therefore, updates to live operational docs must be executed in **Phase 5** alongside the matching test updates.*

| File | Responsibility | Planned Status | Concrete Structure / Action |
| :--- | :--- | :--- | :--- |
| `docs/WORKFLOW_AND_QUALITY_IMPROVEMENT_PLAN.md` | Master audit, audio provenance spec, target design, and phased implementation roadmap. | **Created Now** | Single source of truth for pre-implementation review and execution tracking. |
| `docs/INSTRUCTIONS.md` | **Mandatory AI Video Creator Playbook** (read on every episode run). | **Rewrite in Phase 5** | Streamline into the 5-stage workflow: (1) Research & Context, (2) Scriptwriting & Dramatic Pacing, (3) Audio-First Production (`build_audio.py`), (4) Multi-Shot Visual & Audio Choreography (`StoryboardIR` + camera/props/BGM/SFX + worked schema example), (5) Pre-Render Inspection, QA & Publishing. Add **Voice-Only Narration Rule** (forbidding default `sutradhar_narrator` and lip-sync on narration). Move internal FFmpeg/GSAP/codec implementation constants out to `ARCHITECTURE.md`. |
| `docs/ASSET_AUTHORING.md` | Optional guide for creating new bespoke assets (`assets/episodes/<slug>/`). | **Create in Phase 5** | Covers `HORIZON_Y` surface mounts, `traceCapsule` limb specs, prop/environment JSON schemas, bespoke procedural BGM/SFX generation, and `manifest.yaml` registration—kept separate so normal runs avoid asset-code bloat. |
| `docs/ARCHITECTURE.md` | Maintainer reference & design rationale (system internals, math, cost, benchmarks). | **Updated Now (Cross-Ref) & Expanded in Phase 5** | Currently links to this improvement plan; in Phase 5 absorbs low-level rendering/DSP/CDN contracts moved from `INSTRUCTIONS.md` plus Ep 6 baseline lessons and v3 runtime/schema architecture. |
| `docs/SETUP_AND_OPERATIONS.md` | Environment setup, OAuth refresh, CLI commands, DB repair & recovery. | **Sync in Phase 5** | Remove redundant narrative descriptions; keep strict CLI, `.env.local`, and troubleshooting focus. |
| `docs/schema.sql` | Authoritative SQLite Schema v4 DDL. | **Keep** | Verify consistency with `db.py` repairs (`audio_ledger` backfill / valid Series 2 BGM). |
| `README.md` | Repository overview, quickstart, doc index, test commands. | **Sync in Phase 5** | Fix `17 presets` -> actual prop count (`21`), update architecture Mermaid diagram to show Audio-First Shot Choreography, update doc index & SHA-256/BGM notes. |
| `assets/audio/bgm/CREDITS.md` & `assets/audio/sfx/CREDITS.md` | Truthful audio provenance & license ledgers. | **Sync in Phase 1** | Purge removed Wikimedia entries, cite the committed project BGM synth script instead of deleted `scripts/build_assets.py` / `assets/bgm/`, and document SFX deduplication/categorization. |

---

## 5. Improved End-to-End Video Creator AI Workflow (Target State)

```mermaid
flowchart LR
    A["1. Research & Context\ndb_manager.py --context\nVerify scriptural/historical facts -> story_research"] --> B["2. Scriptwriting & Metadata\nWrite cohesive Hindi NarrationSegments\n+ [vocal tags] + English Title/Thumb"]
    B --> C["3. ElevenLabs Audio-First\nbuild_audio.py\nViraj TTS + Whisper alignment -> word timestamps"]
    C --> D["4. Shot & Sound Choreography\nRead audio_manifest.json -> author 12-20 VisualShots (1.8-4.5s)\n+ BGM (<=3 acts) + word-cued SFX -> preview_frames.py"]
    D --> E["5. Master Render, QA & Publish\nrender_and_qa.py -> inspect final_qa_grid + thumb\n-> publish_youtube.py"]
```

### How Each Element Coordinates Cleanly

1. **Research (Stage 1):** Run `scripts/db_manager.py --context` (returns pillar rotation, covered topics, unused bespoke asset history, categorized story characters vs. opt-in host, environments, props, BGM moods, and categorized SFX). Verify primary historical/scriptural facts and alternate traditions into `story_research`.
2. **Scriptwriting (Stage 2):** Write complete, high-retention Hindi narration (`42–58s` spoken length) structured into `5–8` cohesive **Voice Segments** (`NarrationSegment`)—keeping natural sentence/breath pacing for ElevenLabs `eleven_v4` instead of choppy short phrases. Tag `speaker_role: "narrator"` vs `"character_dialogue"` explicitly (never write generic host filler for `sutradhar_narrator`). Write English metadata & `ThumbnailSpec` concurrently.
3. **ElevenLabs Audio Foundation (Stage 3):** Run `scripts/build_audio.py` on the narration + metadata plan **before** finalizing visual timestamps (`StoryboardIR` optional during Stage 3). Receive `build/audio/audio_manifest.json` containing exact `global_start` / `global_end` timestamps for every spoken Hindi word, scene boundary, and pause.
4. **Visual & Sound Direction From Audio (Stage 4):** Using `audio_manifest.json`, break the `~45–58s` audio timeline into **12–20 tight `VisualShot`s (`1.8s–4.5s` each)**:
   * **Scene changes follow narration progression:** New settings, spatial cuts, or dramatic reframing trigger cleanly via `start_cue` (`segment_index`, `word`) or exact seconds whenever narration introduces a new event, time jump, scale contrast, or object.
   * **Characters vs. Voiceover Separation:** During `speaker_role == "narrator"`, all characters remain non-speaking (`speaking = false`), acting silently (`pose` -> `end_pose`, `expr` -> `end_expr`, movement `x` -> `end_x`, gaze tracking) or yielding to **`0`-character vista/prop shots (`characters: []`)**. Only `character_dialogue` beats drive mouth animation on the exact `speaker_character_id`.
   * **Captions Centering:** `#captions` renders at symmetric insets (`left: 192px; right: 192px`, width `696px`, horizontal center **`540.0px`**, `4`-word Devanagari sliding windows, `top: 1244px`, `rect.bottom <= 1395px`), or proportionally centered `left: 50%; transform: translateX(-50%)` for other vertical resolutions.
   * **BGM & SFX Design:** Select `<= 3` project-owned pure-instrumental BGM tracks aligned with major emotional shifts (`crossfade_sec` `1.2–1.8s`, `6.5:1` ducking). Attach `transition_sfx` on impactful cuts, `prop.sfx` + `cue_word` on prop reveals, and `sfx_events` (`cue_word` / `offset_sec`) for thunder, fire, clashes, impacts, or climax risers. Iterate visually via `preview_frames.py` with **`$0` extra TTS cost**.
5. **Finalization & Publishing (Stage 5):** Inspect `build/qa_grid.jpg` / `final_qa_grid.jpg`, `thumbnail.jpg`, and `thumbnail_2x3_crop.jpg`; run `render_and_qa.py` (`<= 55 MiB`, `48 kHz` mastered audio, fail-closed QA); publish atomically via `publish_youtube.py`.

---

## 6. Approved Audio Policy & Asset Cleanup Specification

### 6.1 Mandatory BGM Policy
* **Rule:** Only pure-instrumental BGM originally created or synthesized inside this project is permitted in `assets/audio/bgm/`. All externally downloaded BGM tracks are disallowed and must be removed to eliminate spoken announcements, singing/vocals, third-party metadata, and tonal mismatches.
* **Immediate Removals (`assets/audio/bgm/`):**
  1. `assets/audio/bgm/veena_devotional_serene.mp3` *(contains `0–15.3s` English speech intro)*
  2. `assets/audio/bgm/raga_kiravani_meditative.mp3` *(contains `0–2.0s` English speech intro)*
  3. `assets/audio/bgm/veena_viriboni_royal.mp3` *(external Wikimedia recording)*
  4. `assets/audio/bgm/cosmic_synth_pad.mp3` *(external Wikimedia recording)*
  5. `assets/audio/bgm/orchestral_sarabande_strings.mp3` *(external Wikimedia USMB recording)*
* **Retained & Upgraded Project-Created Stems + Planned Expansion:**
  * Retain `cosmic_mystery.mp3`, `dramatic_mythology.mp3`, `sorrow_tragedy.mp3`, `tense_confrontation.mp3`.
  * Commit a clean project-owned procedural DSP generator script (e.g., `scripts/sutradhar/audio/bgm_synth.py` or standalone asset build utility, *distinct from runtime `sound_mixer.py`, where `allow_synth_fallback=False` remains enforced*) to:
    1. Enrich & loudness-normalize the 4 retained beds from `-40..-48 dB` to balanced `-24 dB` RMS with gentle upper harmonics and subtle phrasing.
    2. Generate **4–6 new strictly instrumental project stems** filling missing emotional categories: `serene_devotional.mp3` (tanpura + soft flute/harmonium-like overtones, zero voice), `royal_heroic.mp3` (deep brass/pakhawaj-inspired pulse + harmonic fifths), `wonder_discovery.mp3` (warm crystalline arpeggiated chime pads for scientific/historical reveals), and `meditative_ashram.mp3` (gentle pentatonic drone + soft bell resonance).

### 6.2 SFX & Non-Audio Asset Consolidation Matrix

| Asset / Group | File Paths | Action | Exact Reason |
| :--- | :--- | :--- | :--- |
| **Downloaded SFX (Useful)** | `assets/audio/sfx/`: `chime.mp3`, `glitch-1.mp3`, `glitch-2.mp3`, `glitch-3.mp3`, `impact-bass-1.mp3`, `impact-bass-2.mp3`, `pop.mp3`, `riser.mp3`, `sparkle.mp3`, `whoosh-cinematic.mp3`, `whoosh.mp3` | **Retain** | Verified Pixabay Content License (no attribution required), zero speech confirmed by Whisper scan, useful cinematic/reveal utility. Categorize cleanly in `manifest.yaml`. |
| **Downloaded SFX Duplicates** | `assets/audio/sfx/click-soft.mp3` (`== click.mp3`), `assets/audio/sfx/whoosh-short.mp3` (`== whoosh.mp3`) | **Remove & Update Refs** | Byte-identical MD5 pairs (`7f90c47f`, `e7e7597b`). Keep `whoosh.mp3` / remove `whoosh-short.mp3` (updating `test_audio_pipeline_v2.py` L455); evaluate removing `click-soft.mp3` alongside UI SFX. |
| **Downloaded Desktop/UI SFX** | `click.mp3`, `key-press.mp3`, `typing.mp3`, `error.mp3`, `notification.mp3`, `ping.mp3` | **Mark UI-Only or Prune** | Generic SaaS/UI feedback tones from HyperFrames `media-use`; `ping.mp3`/`notification.mp3` useful only for modern science overlays if desired; update `test_runtime.py` L335 if pruned. |
| **Quiet Repo WAV SFX** | `chain_rattle.wav` (`-45.8 dB`), `fire_crackle.wav` (`-46.0 dB`), `foot_thud.wav` (`-36.0 dB`), `conch_blast.wav` (`-34.6 dB`), `metal_clang.wav` (`-34.3 dB`) | **Normalize / Enhance** | Unnormalized outputs from deleted `build_assets.py`; peak-normalize (`-1.5 dBTP`) / refine synthesis envelopes so all 17 WAVs mix cleanly against narration. |
| **Legacy Prop Metadata & Curtain Env** | `assets/props/{brahmaloka_time_chakra,mehrauli_iron_pillar,samudra_manthan_halahala,shani_drishti_mandala,surya_siddhanta_kalpa_wheel}.json`, `assets/environments/dwaraka_durbar.json`, `assets/manifest.yaml` | **Clean** | Strip dead `legacy_svg_path` keys, register `surya_siddhanta_kalpa_wheel` in `assets/manifest.yaml` (`21` props), and set `"include_curtains": false` on `dwaraka_durbar.json`. |
| **Narrator Preset & Thumbnail Defaults** | `assets/characters/sutradhar_narrator.json`, `scripts/sutradhar/visual/thumbnail_builder.py` (`cosmic_explainer`, `observatory_cosmos`) | **Restrict to Opt-In** | Mark `sutradhar_narrator` opt-in only; replace default `sutradhar_narrator` covers with story characters/props. |
| **Unused Font Families** | `assets/fonts/` (`Cormorant Garamond`, `Rozha One`, `Tiro Devanagari Hindi`) | **Evaluate / Optional Prune** | Unreferenced in templates/scripts; keep or prune alongside `fonts.css`, `manifest.yaml`, and `test_runtime.py` L315 if bundle size reduction is desired. |

---

## 7. Detailed Code, Schema & Config Change Map

1. **`config.yaml` & `scripts/sutradhar/config.py`**:
   * Remove missing `epic_history.mp3`, `wrath_confrontation.mp3`, `serene_blessing.mp3`; point all `bgm_by_mood` & `bgm_by_pillar` entries exclusively to retained/new project-owned BGM files.
   * Replace stale 13-item `sfx_tracks` validation source with dynamic manifest/disk audio resolution (`sound_mixer.load_audio_catalog`).
   * Add explicit `captions` config (`window_words: 4`, `top_px: 1244`, `max_height_px: 150`, `horizontal_inset_px: 192`).
   * Wire `video.render_quality` into `render_optimizer.py` and prune dead legacy `config.py` validators (`min_episodes`, `target_duration_range`) + `contextual_text` flags.
2. **`scripts/sutradhar/db.py` & `episodes.db`**:
   * In `heal_and_backfill_live_db`, migrate Series 2 `bgm_track = 'epic_history.mp3'` -> valid project-owned BGM (`'dramatic_mythology.mp3'` or new `'royal_heroic.mp3'`).
   * Upgrade `cmd_context()` to return rich, categorized `available_rigs` (story characters vs. opt-in host, prop descriptions + mounts, BGM moods, categorized SFX) and clear narration/shot rules.
   * Backfill `audio_ledger.episode_id` during `record_published_episode()` when matching `sha256_key` rows exist.
3. **`templates/runtime/captions/captions.html.jinja2` & `scripts/sutradhar/audio/caption_builder.py`**:
   * Change `.caption-group` from `left: 52px; right: 204px;` to symmetric centering (`left: 192px; right: 192px;` or `left: 50%; transform: translateX(-50%); width: 64.44%; max-width: 696px;` preserving exact `0.500` horizontal center across resolutions while respecting `right <= 888px` at `1080x1920`).
   * Align `MAX_WINDOW_WORDS` default to `4` (matching `caption_builder.py` `chunk_max_words=4`) and update `assets/manifest.yaml` `caption_band_xyxy: [192, 1244, 888, 1395]`.
4. **`scripts/sutradhar/models.py`**:
   * Introduce decoupled `NarrationSegment` (voice + pacing only; drop ~18 dead v1 visual fields & duplicate `ScenePlan.visual_spec`) and `VisualShot` inside `StoryboardIR.shots` (`start_cue`/`end_cue` or seconds, `framing`, `focus_target`, `camera_move`, `CharacterPlacement` motion/action-cue fields, `PropPlacement.sfx`/`reveal_mode`/`stage`, `sfx_events`, and top-level `bgm_cues` `<= 3`).
   * Support two-stage validation cleanly: `AudioScriptPlan` (Stages 2–3, optional `storyboard_ir`) and full `EpisodePlan` (Stages 4–5, required `storyboard_ir.shots`). Retire the legacy v1 fields directly in **Phase 3** while updating dependent test fixtures (`test_audio_speed_pacing.py`, `test_build_audio.py`, `test_db_manager.py`, `test_db_models.py`, `test_publish_youtube.py`, `test_production_acceptance.py`, `test_render_pipeline.py`, `test_render_qa.py`) in the same phase.
5. **`scripts/build_audio.py` & `scripts/sutradhar/audio/elevenlabs_tts.py`**:
   * Change `ElevenLabsEngine.__init__` default `cache_algo` from `"md5"` to `"sha256"` (retaining transparent MD5 read-hit fallback via `is_scene_cached()`).
   * Validate `AudioScriptPlan` cleanly before TTS even if `storyboard_ir` is not yet authored.
6. **`scripts/sutradhar/audio/sound_mixer.py`**:
   * Fix L303 so `transition_sfx`, `sfx_cue`, `sfx_events`, and `prop.sfx` **all** mix cleanly (zero silent drops).
   * Enforce `1 <= bgm_acts <= 3`, smooth crossfade envelope, remove `-t 45` cap in `measure_integrated_lufs`, add sweep-clip guard for very early cuts (`t < 1.5s`), normalize quiet acoustic WAVs (`build` or source fix), and log dropped/resolved SFX counts in `audio_mix_report`.
7. **`scripts/sutradhar/visual/storyboard_composer.py` & `thumbnail_builder.py`**:
   * Replace `len(plan.scenes) == len(ir.scenes)` parity with continuous timeline compilation of `VisualShot`s anchored against `audio_manifest` word timestamps (`start_cue`/`end_cue`, `prop.cue_word`, `action_at_cue`).
   * Fix L663–L669 so `speaker_role == "narrator"` sets `speaking = False` for all characters; compute active `dialogue_intervals` only for `character_dialogue` beats matching `speaker_character_id`.
   * Set `transition_duration_sec = 0.0` for `"cut"`; forward `bgm_cues`, `sfx_events`, and resolved `prop.sfx` timestamps to `mixer_manifest`.
   * Avoid double audio mixing (`preview_frames.py` compiles with `mix_audio=False` unless stale/requested, leaving final 48 kHz mix to `render_and_qa.py`).
   * Remove `sutradhar_narrator` defaults from `thumbnail_builder.py` `THEME_COVER_CONFIGS`.
8. **`templates/runtime/core/{seek_runtime.js,scene_director.js}` & `templates/runtime/props/props_library.js`**:
   * Implement true `0s` hard `"cut"` rendering in `scene_director.js` and `#contextual-overlay` z/clip hygiene around `"iris"`.
   * Extend `applyCameraTransform` for shot-level framing zooms & focus-target offsets.
   * Animate character `x -> end_x` translation, timed `action_at_cue` pose/expr transitions, non-speaking expressive poses, and `prop.reveal_local_t` / progressive `stage` growth in `props_library.js`.
9. **`scripts/sutradhar/qa/{hyperframes_runner.py,quality_gate.py,render_optimizer.py}`**:
   * Enforce caption center telemetry (`abs(center_x - canvas_width / 2) <= 2.0`), zero long static shot holds (`max_shot_dur <= 5.0s` without timed internal cue/action changes), `speaking == False` during narrator voiceover, `bgm_acts <= 3`, `dropped_sfx == 0`, and shot-aware `qa_grid.jpg` frame sampling.
   * Wire `video.render_quality` into `render_episode_mp4()`.

---

## 8. Phased Implementation Roadmap

1. **Phase 1 — Approved BGM Library Purge, SFX Normalization & Config/DB Alignment**
   * *Scope:* Remove the 5 downloaded Wikimedia BGM files; add procedural BGM generator script & generate balanced pure-instrumental project stems (`8+` files); peak-normalize quiet repo WAV SFX & deduplicate MD5 SFX clones; align `config.yaml`, `config.py`, `assets/manifest.yaml` (register `21` props, remove `legacy_svg_path`, fix `dwaraka_durbar.json`), `CREDITS.md`, `episodes.db` Series 2 via `--repair`, `sound_mixer.py` L303/LUFS/act fixes, and `elevenlabs_tts.py` `sha256` default.
   * *Tests Updated:* `test_runtime.py`, `test_audio_pipeline_v2.py`, `test_db_manager.py`, `test_db_models.py`, `test_build_audio.py`, `test_publishing_v2.py` (`epic_history.mp3` / `veena_devotional_serene.mp3` refs).
2. **Phase 2 — Caption Centering & Narrator/Character Separation**
   * *Scope:* Fix `.caption-group` centering in `captions.html.jinja2` (`192px` symmetric insets / `50%` proportional centering) and `MAX_WINDOW_WORDS=4`; fix `storyboard_composer.py` L663–L669 lip-sync bug; restrict `sutradhar_narrator` to opt-in and update `thumbnail_builder.py` cover themes; add caption-centering & silent-narrator checks to `hyperframes_runner.py` & `quality_gate.py`.
3. **Phase 3 — Audio-First Decoupled Timeline & Dynamic Visual Choreography**
   * *Scope:* Split `NarrationSegment` vs. `VisualShot` in `models.py` (removing legacy v1 scene fields and updating legacy-field test fixtures in lockstep), update `build_audio.py` for pre-storyboard runs, implement word-cue resolution + timeline compilation + `0s` `"cut"` + SFX/BGM forwarding in `storyboard_composer.py`, and upgrade `seek_runtime.js`, `scene_director.js`, and `props_library.js` for camera framing, movement, pose changes, and prop reveals.
4. **Phase 4 — Pipeline Speed, Quality Gate & Verification Hardening**
   * *Scope:* Remove redundant double mixing between `preview_frames.py` & `render_and_qa.py`, wire `video.render_quality`, add shot-pacing (`<= 5.0s` hold), `dropped_sfx == 0`, `bgm_acts <= 3`, and shot-aligned grid capture in `quality_gate.py` & `hyperframes_runner.py`; upgrade `cmd_context()` and `audio_ledger.episode_id` backfill in `db.py`.
5. **Phase 5 — Documentation Rewrite, Final Cleanup & Full Dry-Run Validation**
   * *Scope:* Rewrite `docs/INSTRUCTIONS.md`, create `docs/ASSET_AUTHORING.md`, finalize `docs/ARCHITECTURE.md`, `docs/SETUP_AND_OPERATIONS.md`, `README.md`, and update `tests/test_publishing_v2.py` `test_06` doc assertions in lockstep. Run full offline `pytest` suite and complete dry-run episode generation (up to `render_and_qa.py`, without publishing).

---

## 9. Phase & System Verification Criteria

Each implementation phase must pass all existing offline tests (`pytest -q`, isolated temp directories) plus the targeted acceptance criteria below:

1. **BGM Provenance & Audio Hygiene Gate (Phase 1+):**
   * `0` externally downloaded audio files remain in `assets/audio/bgm/`; `assets/manifest.yaml` & `assets/audio/bgm/CREDITS.md` map every BGM track strictly to in-repo generation with `0` duplicate MD5s.
   * Automated Whisper (`vad_filter=True`) scan over every file in `assets/audio/bgm/` and `assets/audio/sfx/` returns `0` speech/vocal detections.
   * `0` references to `epic_history.mp3`, `wrath_confrontation.mp3`, `serene_blessing.mp3`, or deleted Wikimedia stems remain in `config.yaml`, `scripts/`, `tests/`, or active `episodes.db` `series` rows.
   * Normalized SFX library has no duplicate MD5s (`len(md5s) == len(files)`), impact/hit WAVs (`metal_clang`, `foot_thud`, `conch_blast`, `chain_rattle`) are peak-calibrated above `-6.0 dBFS`, and ambient/soft cues (`fire_crackle`, `whoosh_soft`) meet usable RMS headroom (`>= -28.0 dBFS` / peak `>= -12.0 dBFS`) before mixer attenuation.
   * *(Requires post-Phase-1 listening verification)*: Human ear review of newly generated project BGM stems & `master_mix.wav` confirms natural musicality without metallic artifacts.
2. **Caption Horizontal Centering & Multi-Resolution Layout (Phase 2+):**
   * `run_chromium_runtime_probe()` samples `>= 6` active cue timestamps and asserts `abs(((left + right) / 2) - (width / 2)) <= 2.0px` (`538..542px` at `1080px`), `right <= 888px`, `rect.bottom <= 1395px`, and `scrollHeight <= clientHeight + 2`.
   * Parameterized CSS/layout test verifies proportional normalized caption center (`0.500 ± 0.002`) across `720x1280`, `1080x1920`, and `1440x2560` compositions.
3. **Narration vs. On-Screen Characters Separation (Phase 2+):**
   * `storyboard_compiled.json` audit confirms `speaking == False` for **every** character in all intervals with `speaker_role == "narrator"`; `speaking == True` occurs exclusively for the matching `speaker_character_id` in `speaker_role == "character_dialogue"`.
   * Frame comparison at `2` spoken timestamps inside a narrator-only shot confirms character mouths stay identically closed while gestures/poses/props evolve.
   * Default story generation produces `0` `sutradhar_narrator` instances unless explicitly opted in; `0`-character atmospheric/prop shots pass `preview_frames.py` & `quality_gate.py`.
4. **Narration-Driven Shot Durations & Pacing (Phase 3–4):**
   * `storyboard_compiled.json` proves decoupled visual granularity (`len(shots) > len(narration_segments)` on multi-beat scripts), typical `1.8s–4.5s` shot lengths, continuous `[0.0..total_duration_sec]` coverage with zero gaps, and **zero** static holds `> 5.0s` without timed internal animation/cue events.
5. **BGM & SFX Timing, Synchronization & Mixing (Phase 1, 3, 4):**
   * `0` dropped cues (`audio_mix_report["dropped_sfx"] == 0` across `transition_sfx`, `sfx_cue`, `sfx_events`, `prop.sfx`), `1 <= bgm_acts <= 3`, full-track BGM LUFS measured (no `-t 45` cutoff), peak-aligned transitions at `+33ms ± 15ms`, spoken `cue_word` SFX within `±40ms` of `word.global_start`, `48 kHz` stereo output, `-14.0 ± 0.5 LUFS`, WAV peak `<= -2.2 dBTP`, MP4 peak `<= -1.5 dBTP`, quiet tail `<= -16.0 dBFS`.
   * Spectrographic/RMS energy delta test verifies audible SFX transient power in `master_mix.wav` at expected `cue_word` timestamps above ducked BGM.
6. **Synchronization, Storytelling Polish & End-to-End Dry Run (Phase 5):**
   * All `cue_word` anchors resolve deterministically; `"cut"` compiles to `0.0s` blend (verified via sharp frame diff across cut boundary); `hf-seek` sequential-vs-direct `MAE <= 0.5`.
   * Full dry-run rebuild of an episode (e.g., recreating Episode 6's astronomy topic up through `render_and_qa.py`, without publishing) passes `hyperframes lint`, `hyperframes check --strict --safe-zone shorts`, dual KinoCut (`dark >= 88.0`, `default >= 55.0`, `color_balance PASS`, `static_fraction <= 0.15`), `<= 55 MiB`, and passes human/AI visual review of `final_qa_grid.jpg`, `thumbnail.jpg`, and rendered playback comparing visual storytelling variety, subject accuracy, caption centering, and audio cleanliness against the Ep 6 baseline.
