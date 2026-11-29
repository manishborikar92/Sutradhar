# Sutradhar Video Creator AI — Codebase Audit, Database Simplification & Improvement Plan

> **Document Status:** Audit & Architecture Improvement Plan *(Proposed — awaiting approval; no code, config, database, test, or media asset changes have been executed yet).*  
> **Baseline Audited:** Repository commit `78384ae` and live artifacts from Episode 6 (`build/episode_plan.json`, `build/composition/storyboard_compiled.json`, `build/qa_report.json`, `build/final_qa_grid.jpg`, `episodes.db`).  
> **Epistemic Convention:** This document separates **Confirmed Issues** (directly observed in files, SQLite rows, FFmpeg/Whisper analysis, Chromium telemetry, and rendered frames) from **Proposed Changes** and **Items Requiring Post-Implementation Listening/Visual Verification**.

---

## 1. Executive Summary

Sutradhar already has a strong deterministic engineering core: `Canvas2D + DOM` ES modules driven by GSAP `hf-seek` timelines, `HORIZON_Y = 1142` grounding checks, ElevenLabs `eleven_v4` speech synthesis, `faster-whisper` word alignment, `6.5:1` sidechain ducking + 2-pass `loudnorm`, `<= 55 MiB` bitrate guardrails, and hardened YouTube publishing with `sardefault.jpg` CDN parity.

However, generated Shorts currently feel **generic, repetitive, and constrained** because **seven root causes** work against storytelling and workflow simplicity:

1. **1-to-1 Lockstep Between Narration Paragraphs and Visual Scenes (`7.4s–10.7s` Holds):** Visual shots cannot change inside a TTS segment; characters sway idly for entire paragraphs while narration moves through multiple actions or settings.
2. **Default On-Screen Narrator & Broken Third-Person Lip-Sync:** `storyboard_composer.py` forces `speaking = True` on characters during `"narrator"` voiceover, while templates, thumbnails, and missing doc guidance repeatedly put `sutradhar_narrator` on screen instead of story subjects.
3. **Captions Shifted `76px` Left of Frame Center:** `.caption-group` uses asymmetric margins (`left: 52px; right: 204px`), centering text at `464px` instead of `540px` on a `1080px` stage.
4. **Downloaded Wikimedia BGM Contamination & Broken Audio Wiring:** Five externally downloaded BGM tracks remain in `assets/audio/bgm/`, two of which (`veena_devotional_serene.mp3` and `raga_kiravani_meditative.mp3`) contain **confirmed English spoken voice introductions** (`veena_devotional_serene.mp3` actively leaked into Episodes 5 and 6). Meanwhile, `config.yaml` and `episodes.db` reference deleted BGM filenames (`epic_history.mp3`, `wrath_confrontation.mp3`, `serene_blessing.mp3`), `sound_mixer.py` silently drops `sfx_cue` whenever `transition_sfx` is set, and Pydantic schemas reject `sfx_events` / `prop.sfx`.
5. **Overlapping Legacy/v2 Schemas & Silent Fallbacks:** `ScenePlan` carries ~18 dead v1 visual fields that agents still fill out despite `StoryboardIR` ignoring them; `ElevenLabsEngine` defaults to `md5` caching while docs claim `sha256`; and `whisper_aligner.py` falls back from missing `small` to `base`.
6. **Agent Instructions & QA Incentives:** `docs/INSTRUCTIONS.md` embeds low-level FFmpeg/GSAP internals while omitting research steps, multi-shot pacing rules, and strict voice-only narration rules; meanwhile `quality_gate.py` treats subtle background shimmer/zoom as sufficient motion.
7. **Over-Engineered Series/Serial Database & Missing Playlist Support for Standalone Stories:** `episodes.db` (`docs/schema.sql`, `scripts/sutradhar/db.py`) models self-contained YouTube Shorts as multi-part planned series (`series`, `series_bible_json`, `episode_number_in_series`, `content_format IN ('standalone', 'episodic_series', 'serial')`), forces agents through `db_manager.py --create-series` with speculative episode bibles, skips YouTube playlists completely for `standalone` videos, locks every video in a playlist to a single historical `bgm_track`/`pillar`, leaves `audio_ledger.episode_id` as `NULL` on all `12` live rows, and bloats `db_manager.py --context` to **`56,650 B`** (`77.1%` spent on `series_bible_json` + duplicated `active_series`).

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
* **Unused Config Keys:** `config.yaml` `contextual_text` (L42–L46) is unread; `video.render_quality: high` (L71) is ignored because `render_optimizer.py` L236 hardcodes `quality="standard"`; `scripts/sutradhar/config.py` L130–L135, L186–L195 validates legacy keys (`min_episodes`, `max_episodes`, `content_format`, `target_duration_range`).

### 2.6 Database Architecture, Content Organization & Playlist Audit (Confirmed)

* **Live Database State (`episodes.db`, Schema `v4`):**
  * `series`: `4` rows (`series_id` `1..4`: *Shani Katha — Cosmic Justice* / `PLH-P2bxD4o-I`, *Hidden History of Ancient India* / `PLZpM1QZQbBWw`, *Vedic Cosmos & Mysteries of Time* / `PLfT89QTc7oLs`, *Shiva Katha — Sacred Legends* / `PLJIN83b2XMNc`). All `4` rows have `total_planned_episodes = NULL`, `status = 'ACTIVE'`, and `3,040–3,675 B` `series_bible_json` payloads with `[1, 2, 3]` planned episode stubs. Series `1` and `4` store Hindi Devanagari prose inside `series_bible_json.arc_summary`.
  * `episodes`: `6` published rows (`episode_id` `1..6`). Every live row uses `content_format = 'episodic_series'` (`series_id` `1, 2, 3, 4, 2, 3`; `episode_number_in_series` `1, 1, 1, 1, 2, 2`). Historical `Ep 1–2` retain `metadata_language = 'hi'` while `Ep 3–6` use `'en'`.
  * `publishing_history`: `12` audit rows (`history_id` `1..12`), including Episode 3 replacement traceability (`INITIAL_UPLOAD_REPLACED`, `REPLACEMENT_PUBLISHED`, `THUMBNAIL_UPDATED_AND_CDN_VERIFIED`) and live CDN metrics (`cdn_mae`, `cdn_dhash_distance`). Note `history_id = 10` (`Ep 4` `THUMBNAIL_UPDATED`) recorded `playlist_id = None` and `status = 'SUCCESS'`.
  * `audio_ledger`: `12` billing rows (`ledger_id` `1..12` from Ep 5 and Ep 6 builds), **all `12` with `episode_id = NULL`**.
* **Confirmed Redundancy, Coupling & Missing Playlist Functionality:**
  1. **Multi-Episode Pre-Planning Required for Standalone Shorts:** `EpisodePlan.validate_scenes_and_originality` (`models.py` L917–L933) already prohibits forward cliffhangers across every format (`standalone`, `episodic_series`, `serial`). Yet `NewSeriesPlan` / `SeriesBible` / `SeriesBibleEpisode` (`models.py` L257–L382) and `db_manager.py --create-series` (`scripts/db_manager.py` L67–L111) still require authoring `build/new_series_plan.json` with pre-planned episode sequences (`episodes: [1, 2, 3]`), `planned_bespoke_asset` locks, and `series_bible_json`. In practice, Series `1..4` operate purely as non-sequential topical playlists (`total_planned_episodes = NULL`), making the series bible pure ceremonial overhead.
  2. **`standalone` Format Drops YouTube Playlists Completely:** Because `youtube_playlist_id` only lives on `series` (`db.py` L44), setting `content_format = "standalone"` causes `youtube_client.py` (`L275, L358, L470`) and `db.py` (`record_published_episode`, L1192–L1294) to skip playlist lookup/creation and store `series_id = NULL`, `episode_number_in_series = NULL`, and `playlist_id = NULL`. There is no dedicated `playlists` table and no workflow for assigning or creating a playlist for a standalone story.
  3. **Severe `--context` Bloat (`56,650 B` on 6 Videos):** Executing `scripts/db_manager.py --context` outputs **`56,650 B`** of JSON (`db.py` L893–L1017). Two series keys consume **`77.1%` (`43,698 B`)** of the entire payload: `active_series_list` (`35,915 B`, dumping all 4 `series_bible_json` arrays + completed summaries) and `active_series` (`7,783 B`, verbatim duplicate of `active_series_list[0]`). Adding topical playlists degrades every prompt linearly.
  4. **Rigid Playlist Attribute & Sequence Locks:** Both `record_published_episode` (`db.py` L1315–L1354) and `build_audio.py` `verify_active_series_continuity_readonly` (`L90–L148`) fail unless every new video in a series identically matches the series row's `series_title`, `pillar`, `tts_voice`, `bgm_track`, and exact sequential `episode_number_in_series == completed_episodes + 1` (enforced by unique index `idx_unique_non_failed_episode_slot`, `db.py` L112–L115). Consequently, Series 2's missing `bgm_track = 'epic_history.mp3'` locks its playlist, and cross-pillar or BGM-varied videos in the same thematic playlist break validation.
  5. **Hardcoded Placeholder Playlist Descriptions & Unused Columns:** `series` lacks a `description` column; `metadata_policy.py` (`L311, L334`) and `youtube_client.py` (`L573`) create/update YouTube playlists with hardcoded `f"Sutradhar Series: {clean_title}"` instead of an authored English description. Meanwhile, `series.series_title_hi` (`validate_english_playlist_title` forbids Devanagari on YouTube), `series.metadata_language`, `series.audio_language`, `series.total_planned_episodes`, cached `series.completed_episodes`, and `episodes.content_format` / `episode_number_in_series` / `global_episode_number` duplicate `config.yaml` policy or encode sequential numbering.
  6. **Orphaned `audio_ledger`, Sequential Thumbnail Exemption & Mid-Publish Crash Gap:**
     * `build_audio.py` writes `audio_ledger` before an `episodes` row exists and `record_published_episode` never backfills `episode_id` (`12/12` orphaned).
     * `thumbnail_verifier.py` (`L273, L291`) exempts pre-v2 Ep 1–2 from `sardefault.jpg` parity via `global_episode_number < 3` rather than `visual_direction_version` or video ID.
     * In `youtube_client.py` (`publish_episode`, L350–L516), if `videos().insert` succeeds and returns `video_id` but playlist assignment or thumbnail verification throws an exception (`L494`), the pipeline writes `upload_status: "FAILED"` with `video_id: None` and skips `record_published_episode` (`L516`)—leaving a live orphan video on YouTube unrecorded in SQLite.
* **Genuinely Useful DB & Publishing Capabilities to Retain:**
  * Automated **pillar rotation** (`compute_pillar_rotation`) across `channel.pillars`.
  * **Story topic & bespoke asset uniqueness memory** (`previously_covered_topics`, `previous_bespoke_assets`) preventing duplicate topics or prop reuse.
  * **Immutable publishing audit trail (`publishing_history`)**, **ElevenLabs cost ledger (`audio_ledger`)**, and per-video **QA telemetry** (`file_bytes`, `duration_sec`, `kinocut_score`, `static_fraction`, `tts_billed_chars`).
  * **Fail-closed YouTube verification** (`publish_youtube.py --verify-only`, `--update-thumbnail`, `--sync-playlists` / `verify_live_channel_state`) verifying live metadata, custom thumbnails, and playlist membership.

---

## 3. Architectural Simplification: Retain, Improve, Consolidate, or Remove

| Component | Decision | Rationale & Action |
| :--- | :--- | :--- |
| **`templates/runtime/` (`seek_runtime.js`, `atmosphere_v1.js`, `architectural_stage.js`, `character_engine.js`, `props_library.js`, `transitions.js`)** | **Retain & Extend** | Core deterministic Canvas2D runtime (`hf-seek`, `traceCapsule`, 5-finger hands, 2.5D head turns, peak clamping, throttled grain) works well. Extend with shot-level keyframe animation, camera focus framing, pose/expression/prop-reveal interpolation on word timestamps, and true `0s` `"cut"`. |
| **`captions.html.jinja2`, `caption_builder.py`, `whisper_aligner.py`** | **Retain & Fix Layout** | Keep Whisper alignment + RMS burst snapping + em-dash keyword highlighting. Center `.caption-group` (`192px` symmetric insets -> `540px` center), harmonize `MAX_WINDOW_WORDS` to `4`, and either ensure `small` cache or align fallback diagnostics transparently. |
| **`elevenlabs_tts.py` & `sound_mixer.py`** | **Retain & Repair** | Keep Viraj `eleven_v4`, tag-preserving pronunciations, `6.5:1` ducking, single final 2-pass `loudnorm`. Fix dropped `sfx_cue`, add first-class `sfx_events`/`prop.sfx`/`bgm_cues`, cap BGM `<= 3` acts, remove `-t 45` cap, unify cache default to `sha256` (with MD5 read fallback), and remove double audio mixing. |
| **Audio Asset Library (`assets/audio/`)** | **Purge Downloaded BGM & Rebalance** | Remove all 5 Wikimedia BGM files; regenerate/expand project-owned pure-instrumental BGM stems (`8+` balanced stems) via committed generator script; deduplicate MD5-identical SFX (`click-soft.mp3`, `whoosh-short.mp3`), peak-normalize 5 quiet WAVs, and tag SFX cleanly by story domain. |
| **Database & Publishing (`docs/schema.sql`, `db.py`, `db_manager.py`, `youtube_client.py`)** | **Simplify to Schema `v5` (`playlists` + `videos`)** | Replace `series` + `episodes` + `series_bible_json` + `content_format` + `--create-series` with clean non-sequential `playlists` and `videos` tables. Require a `PlaylistSelection` (match existing or `create_new` with English title + description) on every video; create/assign YouTube playlists unconditionally during `publish_youtube.py`; shrink `--context` from `56.6 KB` to `~3–5 KB`; persist intermediate `UPLOADED` state on crash; backfill `audio_ledger.video_id`. Retain pillar rotation, topic/asset uniqueness, `publishing_history`, and live parity checks. |
| **Plan Schema (`models.py`)** | **Simplify to Playlist-First + Audio-First v3** | Replace `SeriesBible*` / `NewSeriesPlan` / `series_id` / `episode_number_in_series` / `content_format` / ~18 dead v1 scene fields with `PlaylistSelection` + `NarrationSegment` + `StoryboardIR.shots` (`VisualShot`, `1.8–4.5s`). |
| **`scripts/sutradhar/visual/storyboard_composer.py` & `thumbnail_builder.py`** | **Fix Bugs & Decouple** | Fix L663–L669 narrator lip-sync bug; compile variable-length `VisualShot`s over `[0..total_duration_sec]`; resolve `cue_word` anchors; remove `sutradhar_narrator` defaults from `THEME_COVER_CONFIGS`. |
| **CLI Scripts (`scripts/*.py`)** | **Streamline to 5-Step Daily Runbook** | Drop `--create-series` (playlist creation is automatic during publish, with `--sync-playlists` for reconciliation). Retain `db_manager`, `build_audio`, `preview_frames`, `render_and_qa`, `publish_youtube`, `refresh_youtube_token`, and `audition_voices`; review `scripts/thumbnail_utils.py` / `scripts/elevenlabs_engine.py` facade consolidation cleanly. |
| **QA & Publishing (`hyperframes_runner.py`, `quality_gate.py`, `youtube_client.py`)** | **Retain & Harden** | Retain KinoCut dual check, `<= 55 MiB`, `2:3` crop, `sardefault.jpg` CDN parity, and atomic DB commit. Add horizontal caption-center gate (`abs(center_x - width/2) <= 2px`), shot-hold ceiling (`<= 5.0s`), zero narrator-lip-sync check, `bgm_acts <= 3`, `dropped_sfx == 0`, unconditional playlist membership check, and `v1_legacy_svg` thumbnail exemption. |
| **Legacy Metadata & Artifacts** | **Remove** | Strip `legacy_svg_path` from 5 prop JSONs & `manifest.yaml`, remove `"include_curtains": true` in `dwaraka_durbar.json`, delete `manifest.js` fallback in `storyboard_composer.py` L206, delete `build/new_series_plan.json` workflow dependency, and prune stale `config.yaml` / `config.py` dead keys. |

---

## 4. Target Documentation Structure & Responsibilities (`docs/` & Root)

Keep Markdown docs **lean, non-duplicative, and clearly scoped**. *Note: `tests/test_publishing_v2.py` (`test_06_documentation_manifests_and_context_consistency`, L614–L675) currently checks literal structure (`## 1.`..`## 16.`, `180–450` lines), tokens (`"faster-whisper small"`, `"<= 55 MiB"`, `"rect.bottom <= 1395px"`), and `cmd_context()` `schema_version == 4` against live `docs/INSTRUCTIONS.md`, `docs/SETUP_AND_OPERATIONS.md`, and `README.md`. Therefore, updates to live operational docs must execute alongside the matching Phase 2 (`schema.sql` / `test_06` schema v5 update) and Phase 5 test updates.*

| File | Responsibility | Planned Status | Concrete Structure / Action |
| :--- | :--- | :--- | :--- |
| `docs/WORKFLOW_AND_QUALITY_IMPROVEMENT_PLAN.md` | Master audit, audio provenance spec, DB `v5` design, and phased implementation roadmap. | **Updated Now** | Single source of truth for pre-implementation review and execution tracking (zero duplication across sibling docs). |
| `docs/schema.sql` | Authoritative SQLite Schema `v5` DDL. | **Update in Phase 2** | Replace `series`/`episodes` DDL with `playlists`, `videos`, `publishing_history`, and `audio_ledger` matching `db.py` Schema `v5` cleanly. |
| `docs/INSTRUCTIONS.md` | **Mandatory AI Video Creator Playbook** (read on every video run). | **Rewrite in Phase 5** | Streamline into the 5-stage workflow: (1) Research & Context (`--context`, choosing an existing playlist or defining a new topical `title` + `description`), (2) Complete Self-Contained Scriptwriting (`NarrationSegment`), (3) Audio-First Production (`build_audio.py`), (4) Multi-Shot Visual & Audio Choreography (`StoryboardIR`), (5) Pre-Render Inspection, QA & Automatic Playlist Publishing (`publish_youtube.py`). Remove `--create-series`, `new_series_plan.json`, `standalone` vs `episodic_series`, episode numbering, and FFmpeg/GSAP internals. |
| `docs/ASSET_AUTHORING.md` | Optional guide for creating new bespoke assets (`assets/episodes/<slug>/`). | **Create in Phase 5** | Covers `HORIZON_Y` surface mounts, `traceCapsule` limb specs, prop/environment JSON schemas, bespoke procedural BGM/SFX generation, and `manifest.yaml` registration. |
| `docs/ARCHITECTURE.md` | Maintainer reference & design rationale (system internals, DB architecture, DSP, CDN parity). | **Linked Now & Updated in Phase 2/5** | Currently cross-references this plan; updates to Schema `v5` entity architecture in Phase 2 and absorbs low-level rendering/DSP contracts from `INSTRUCTIONS.md` in Phase 5. |
| `docs/SETUP_AND_OPERATIONS.md` | Environment setup, OAuth refresh, 5-step daily CLI, playlist sync & DB repair. | **Sync in Phase 2/5** | Drop `--create-series` / `new_series_plan.json` from the operations Mermaid chart and daily runbook; document `--sync-playlists`, `--record-published`, and `--repair`. |
| `README.md` | Repository overview, quickstart, doc index, test commands. | **Sync in Phase 5** | Fix `17 presets` -> `21` props, update architecture Mermaid diagram (Audio-First + Playlist `v5` flow), update CLI quickstart & test index. |
| `assets/audio/bgm/CREDITS.md` & `assets/audio/sfx/CREDITS.md` | Truthful audio provenance & license ledgers. | **Sync in Phase 1** | Purge removed Wikimedia entries, cite the committed project BGM synth script, and document SFX deduplication/categorization. |

---

## 5. Improved End-to-End Video Creator AI Workflow (Target State)

```mermaid
flowchart LR
    A["1. Research & Playlist Choice\ndb_manager.py --context\nVerify facts -> story_research\nPick existing playlist OR define new title + description"] --> B["2. Complete Story & Metadata\nSelf-contained Hindi NarrationSegments\n+ [vocal tags] + English Title/Thumb"]
    B --> C["3. ElevenLabs Audio-First\nbuild_audio.py\nViraj TTS + Whisper alignment -> word timestamps"]
    C --> D["4. Shot & Sound Choreography\nRead audio_manifest.json -> 12-20 VisualShots (1.8-4.5s)\n+ BGM (<=3 acts) + word-cued SFX -> preview_frames.py"]
    D --> E["5. Render, QA & Auto-Playlist Publish\nrender_and_qa.py -> inspect final_qa_grid + thumb\n-> publish_youtube.py (create/assign playlist + upload + commit DB)"]
```

### How Each Element Coordinates Cleanly (5-Command Linear Flow)

1. **Research & Topical Playlist Choice (Stage 1):** Run `.\.venv\Scripts\python.exe scripts/db_manager.py --context` (returns compact JSON with active `playlists`, `next_pillar`, `covered_topics`, unused `previous_bespoke_assets`, categorized story characters vs. opt-in host, environments, props, BGM stems, and SFX). Pick the single most fitting `playlist_id` from existing active playlists—or, if none genuinely fits the story's theme, define `{ "create_new": true, "title": "...", "description": "..." }` directly inside `build/episode_plan.json`. Research primary historical/scriptural sources into `story_research`. *(Zero `new_series_plan.json` or `--create-series` command required).*
2. **Scriptwriting & Complete Story Guarantee (Stage 2):** Write one self-contained Hindi story with clear beginning, development, conflict, and full resolution (`42–58s` spoken length across `5–8` `NarrationSegment`s—zero cliffhangers or "Part 2" hooks). Tag `speaker_role: "narrator"` vs `"character_dialogue"` explicitly (never write generic host filler for `sutradhar_narrator`). Author pure-English title (`#Shorts`), description + citations, `10–15` English tags, `ThumbnailSpec`, and the chosen `playlist` object.
3. **ElevenLabs Audio Foundation (Stage 3):** Run `.\.venv\Scripts\python.exe scripts/build_audio.py` on the narration + metadata plan **before** finalizing visual timestamps (`storyboard_ir` optional in Stage 3; series-continuity attribute locks removed so every story chooses ideal voice/BGM freely). Receive `build/audio/audio_manifest.json` with exact word-level `global_start` / `global_end` timestamps.
4. **Visual & Sound Direction From Audio (Stage 4):** Using `audio_manifest.json`, break the `~45–58s` timeline into **12–20 tight `VisualShot`s (`1.8s–4.5s` each)**:
   * **Scene changes follow narration progression:** Cuts, framing shifts (`wide` -> `medium` -> `close_up`), and prop reveals fire on `start_cue` (`segment_index`, `word`) whenever the story advances.
   * **Characters vs. Voiceover Separation:** During `speaker_role == "narrator"`, all characters remain non-speaking (`speaking = false`), acting silently (`pose` -> `end_pose`, `expr` -> `end_expr`, `x` -> `end_x`) or yielding to **`0`-character vista/prop shots (`characters: []`)**. Only `character_dialogue` drives mouth animation on the exact `speaker_character_id`.
   * **Captions Centering:** `#captions` renders at symmetric insets (`left: 192px; right: 192px`, width `696px`, horizontal center **`540.0px`**, `4`-word Devanagari sliding windows, `top: 1244px`, `rect.bottom <= 1395px`), or proportionally centered `left: 50%; transform: translateX(-50%)` across vertical resolutions.
   * **BGM & SFX Design:** Select `<= 3` project-owned pure-instrumental BGM tracks aligned with major emotional shifts (`crossfade_sec` `1.2–1.8s`, `6.5:1` ducking). Attach `transition_sfx`, `prop.sfx` + `cue_word`, and `sfx_events`. Iterate visuals via `.\.venv\Scripts\python.exe scripts/preview_frames.py` with **`$0` extra TTS cost**.
5. **Finalization, Auto-Playlist Resolution & Publishing (Stage 5):** Inspect `build/qa_grid.jpg` / `final_qa_grid.jpg`, `thumbnail.jpg`, and `thumbnail_2x3_crop.jpg`; run `.\.venv\Scripts\python.exe scripts/render_and_qa.py` (`<= 55 MiB`, `48 kHz` mastered audio, fail-closed QA); run `.\.venv\Scripts\python.exe scripts/publish_youtube.py`, which uploads the MP4, persists intermediate `youtube_video_id`, automatically resolves or creates the English YouTube playlist (using the AI-authored `description`), adds the video to that playlist, verifies `sardefault.jpg` CDN parity, and atomically commits `playlists` + `videos` + `publishing_history` + `audio_ledger.video_id`.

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

## 7. Simplified Database & Content Organization Architecture (Schema `v5`)

### 7.1 Core Design Principles & Entity Relationship

The database exists to track **what self-contained stories have been produced**, **which topical YouTube playlist organizes each video**, **how audio/publishing costs & YouTube verification performed**, and **what pillars/topics/bespoke assets are already covered**—nothing more. Concepts built for serial arcs (`series`, `series_bible_json`, `total_planned_episodes`, `completed_episodes`, `episode_number_in_series`, `global_episode_number`, `content_format`) are eliminated cleanly.

```mermaid
erDiagram
    PLAYLISTS ||--|{ VIDEOS : "organizes (non-sequential)"
    VIDEOS ||--o{ PUBLISHING_HISTORY : "audits YouTube & CDN"
    VIDEOS |o--o{ AUDIO_LEDGER : "tracks ElevenLabs chars"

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

### 7.2 Target Schema `v5` Structure & Concept Disposition

* **Table Renaming Trade-Off (`series -> playlists`, `episodes -> videos`):** Renaming both top-level tables removes multi-episode framing from SQLite, CLI prompts, and Python models once and for all, while 1:1 ID preservation (`series_id -> playlist_id`, `episode_id -> video_id`) keeps historical foreign keys lossless.
* **Decoupling Legacy Pre-v2 Thumbnail Exemption:** `thumbnail_verifier.py` currently relies on `global_episode_number < 3` to exempt Ep 1–2 from live `sardefault.jpg` CDN parity checks. Switching that exemption to `visual_direction_version == 'v1_legacy_svg'` (which matches live Ep `1` & Ep `2` cleanly, while `Ep 3..6` carry `'v2_storycraft'`) removes the last behavioral dependency on `global_episode_number`.

| Legacy Schema `v4` Concept / Column | Target Disposition in Schema `v5` | Rationale |
| :--- | :--- | :--- |
| `series` table | **Replaced by `playlists`** | Playlists group completed Shorts by theme/category without sequential episode ordering or fixed BGM/voice/pillar locks. |
| `series.series_bible_json`, `total_planned_episodes`, `completed_episodes` | **Removed** | Eliminates speculative 3-episode planning (`NewSeriesPlan`) and cached count drift (`video_count` is computed dynamically via `COUNT(*)`). |
| `series.series_title_hi`, `series.metadata_language`, `series.audio_language` | **Removed from playlist table** | YouTube playlist metadata is strictly English; global audio/metadata defaults live in `config.yaml` and published records in `videos`. |
| `series.tts_voice`, `series.bgm_track` | **Removed from playlist table** | `bgm_track` moves onto `videos` so every Short can select the best project-owned BGM rather than inheriting Series 2's `'epic_history.mp3'`. |
| `series.pillar` | **Moved to `videos.pillar` (+ optional `playlists.default_pillar`)** | Tracks exact per-video pillar for `compute_pillar_rotation` without blocking cross-pillar stories inside one thematic playlist. |
| `playlists.description` *(New `NOT NULL`)* | **Added (`TEXT NOT NULL`)** | Replaces hardcoded `"Sutradhar Series: {title}"` with rich English topical descriptions authored by AI and pushed to YouTube. |
| `episodes.series_id`, `episode_number_in_series`, `global_episode_number`, `content_format`, `idx_unique_non_failed_episode_slot` | **Replaced by `videos.playlist_id INTEGER NOT NULL`** | Every video belongs to exactly one playlist (`ON DELETE RESTRICT`), with zero format splits (`standalone` vs `episodic_series` vs `serial`) and zero slot numbers. |
| `videos.status` (`'UPLOADED'` state added) | **Extended CHECK constraint** | `'PLANNED' \| 'UPLOADED' \| 'PUBLISHED' \| 'PRIVATE_REVIEW' \| 'FAILED' \| 'SUPERSEDED'` enables crash-safe two-phase publish recovery. |
| `publishing_history`, `audio_ledger` | **Retained (`episode_id -> video_id`)** | Preserves replacement lineage, CDN telemetry, and ElevenLabs cost auditing while wiring live `audio_ledger.video_id` linkage on publish. |

**Target Constraints & Indexes (`docs/schema.sql` Schema `v5`):**
* `playlists`: `title TEXT NOT NULL UNIQUE COLLATE NOCASE`, `privacy_status TEXT NOT NULL DEFAULT 'public' CHECK (privacy_status IN ('public', 'unlisted', 'private'))`, `status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED'))`.
* `videos`: `playlist_id INTEGER NOT NULL REFERENCES playlists(playlist_id) ON DELETE RESTRICT`, `youtube_video_id TEXT UNIQUE`.
* Indexes: `idx_videos_playlist_id ON videos (playlist_id)`, `idx_videos_status_published ON videos (status, published_at)`, `idx_publishing_history_video_id ON publishing_history (video_id)`, `idx_audio_ledger_video_id ON audio_ledger (video_id)`, `idx_audio_ledger_sha256 ON audio_ledger (sha256_key)`.

### 7.3 Compact `db_manager.py --context` Output (`v5`)

Instead of dumping **`56,650 B`** dominated by repeated `series_bible_json` blobs, Schema `v5` `--context` returns a clean **~`3–5 KB`** JSON contract:

```json
{
  "schema_version": 5,
  "language_policy": { "audio": "hi", "captions": "hi", "metadata": "en", "thumbnail": "en" },
  "next_pillar": "Philosophy & Life Lessons",
  "last_completed_pillar": "Cosmic & Scientific Paradoxes",
  "playlists": [
    {
      "playlist_id": 3,
      "title": "Vedic Cosmos & Mysteries of Time",
      "description": "Self-contained Hindi Shorts exploring Vedic astronomy, cosmic cycles, and ancient theories of time.",
      "youtube_playlist_id": "PLfT89QTc7oLs",
      "video_count": 2,
      "recent_titles": ["How 1 Song in Brahmaloka Cost 27 Eras on Earth!...", "How Ancient India Calculated 4.32 Billion Years..."]
    }
  ],
  "covered_topics": [
    { "video_id": 6, "youtube_title": "...", "summary": "...", "pillar": "Cosmic & Scientific Paradoxes" }
  ],
  "previous_bespoke_assets": ["canvas_prop:shani_drishti_mandala", "..."],
  "available_rigs": { "...": "compact asset catalog" },
  "approved_audio": { "bgm_tracks": ["..."], "sfx_by_domain": { "...": ["..."] } }
}
```

### 7.4 Automatic AI Playlist Matching, Auto-Creation & Duplicate Guard

1. **Unified Plan Contract (`PlaylistSelection` inside `build/episode_plan.json`):**
   Every plan declares **one `playlist` object** (validated by Pydantic pre-TTS in Stages 2–3):
   * **Option A — Match Existing Playlist:** `{ "playlist_id": 3, "title": "Vedic Cosmos & Mysteries of Time" }` *(validated against active rows in `playlists`; if `title` is provided alongside `playlist_id`, both must match cleanly).*
   * **Option B — Create New Playlist Automatically:** `{ "create_new": true, "title": "Untold Warriors & Dharma Battles", "description": "Self-contained Shorts recounting lesser-known battles, moral dilemmas, and warriors of ancient India." }` *(pure English `title` `3..150` chars, pure English `description` `15..5000` chars, zero Devanagari allowed).*
2. **Normalized Collision & Live Channel Adoption Guard:**
   Before creating a new YouTube playlist, `resolve_or_create_playlist()` normalizes titles (`casefold()`, collapse whitespace, map em/en-dashes `—`/`–` to `-`, strip extra punctuation) against **both** local `playlists` and paginated YouTube `playlists.list(mine=True)`:
   * If a live YouTube playlist already matches cleanly by title (for instance, created manually in YouTube Studio), import it into local `playlists` and reuse its `youtube_playlist_id` instead of creating a duplicate playlist.
   * If an explicit `create_new: true` title collides with an existing local `playlists.title` (normalized match), fail validation early (in `db_manager` / pre-publish validation) or deterministically instruct the agent to reference the existing `playlist_id`.
3. **Unconditional YouTube Assignment & Rich Descriptions:**
   During `publish_youtube.py`, `resolve_or_create_playlist()` runs for **every** video without exception (`content_format` branches removed), sets `"description"` from `playlist.description` (removing `"Sutradhar Series: ..."` placeholders), respects `upload_mode` privacy lock (`private` during `private_review` when `allow_public_or_scheduled == false`; otherwise `public`), calls `playlistItems().insert`, and verifies live membership via `list_playlist_video_ids_paginated()` before finalizing DB commit.

### 7.5 Crash-Safe Two-Phase Publishing & 5-Command Daily CLI

* **Eliminating Mid-Publish Orphan Videos:** In `youtube_client.py` (`publish_episode`), immediately after `videos().insert` returns `video_id`, persist `status = 'UPLOADED'` + `youtube_video_id` into `videos` (and `publishing_history` action `'VIDEO_UPLOADED'`) and write `build/publish_result.json` with `video_id` populated—before running playlist creation/assignment and live `sardefault.jpg` CDN checks. If any downstream API step raises, `episodes.db` and `build/publish_result.json` retain the uploaded `youtube_video_id`, allowing `publish_youtube.py --record-published` / `db_manager.py --record-published` (idempotent UPSERT keyed on `youtube_video_id`) to finish cleanly without duplicate uploads.
* **Cleaned CLI Surface (`db_manager.py` & `publish_youtube.py`):**
  * **Removed:** `db_manager.py --create-series` and `build/new_series_plan.json`.
  * **Retained & Simplified (`scripts/db_manager.py`):** `--init` (Schema `v5` init/migrate), `--context` (compact `v5` agent payload), `--create-playlist` *(optional explicit helper accepting `--title` + `--description` or JSON, never needed in standard flow)*, `--record-published` (idempotent UPSERT by `youtube_video_id` linking `audio_ledger.video_id`), `--repair` (`PRAGMA integrity_check`, FK checks, live ledger & metadata repairs).
  * **Upgraded (`scripts/publish_youtube.py`):** `--publish` (default), `--sync-playlists` *(replaces `--update-playlists` — two-way sync pulling Studio playlists into `playlists` + pushing English titles/descriptions/privacy cleanly, keeping `--update-playlists` as deprecated alias if desired during migration)*, `--update-thumbnail`, `--verify-only` (read-only audit against `playlists` + `videos`).

### 7.6 Non-Destructive Schema `v4 -> v5` Migration (`episodes.db`)

Running `db_manager.py --init` (or `migrate_database_schema`) on an existing `v4` `episodes.db` executes deterministically inside a single transaction after backing up the file:

1. **Snapshot Pre-Migration DB:** Write a local safety copy `episodes.v4.backup.db` adjacent to `episodes.db` before running `v4 -> v5` DDL changes (preserving raw historical `series_bible_json` blobs safely on disk).
2. **Migrate `series 1..4 -> playlists 1..4`:** Copy `series_id -> playlist_id`, derive `title = COALESCE(NULLIF(TRIM(series_title_en), ''), series_title)`, keep `default_pillar = pillar`, keep `youtube_playlist_id`, map `status` (`'ARCHIVED'` stays `'ARCHIVED'`, `'ACTIVE'`/`'COMPLETED'` -> `'ACTIVE'`), and assign clean **pure-English** descriptions (via an explicit English seed map for the 4 known playlists + generic English fallback—never copying Hindi Devanagari `series_bible_json.arc_summary` from Series `1` & `4` into English YouTube metadata).
3. **Migrate `episodes 1..6 -> videos 1..6`:** Preserve `episode_id -> video_id`, set `playlist_id = series_id` *(with fallback creation of an `'Archive & General Stories'` playlist if any test fixture DB contains a NULL-series row)*, copy `pillar` and `bgm_track` from joined `series` (replacing broken `'epic_history.mp3'` on `Ep 2`/`Ep 5` with `'dramatic_mythology.mp3'` / approved Phase 1 track), and retain all titles, summaries, scripts, `research_sources_json`, `youtube_video_id`, telemetry (`kinocut_score`, `static_fraction`, `tts_billed_chars`, `file_bytes`), and `visual_direction_version` (`'v1_legacy_svg'` on Ep `1..2`, `'v2_storycraft'` on Ep `3..6`).
4. **Migrate `publishing_history 1..12` & `audio_ledger 1..12`:** Copy all rows preserving IDs and mapping `episode_id -> video_id`; backfill `history_id = 10` missing `playlist_id` to `'PLJIN83b2XMNc'` (`Series 4` / `Playlist 4`); retain all `12` `audio_ledger` rows (`video_id` stays nullable on legacy `1..12` to avoid guessing, while Phase 2+ `build_audio.py` -> `publish_youtube.py` links `ledger_ids` atomically via `build/audio/audio_manifest.json`).
5. **Drop Legacy Schema Objects & Bump Version:** Drop old `episodes`, `series`, `idx_unique_non_failed_episode_slot`, and set `PRAGMA user_version = 5`, finishing with `PRAGMA foreign_key_check` and `PRAGMA integrity_check`.

---

## 8. Detailed Code, Schema, Publishing & Config Change Map

1. **`config.yaml` & `scripts/sutradhar/config.py`**:
   * Remove missing `epic_history.mp3`, `wrath_confrontation.mp3`, `serene_blessing.mp3`; point all `bgm_by_mood` & `bgm_by_pillar` entries exclusively to retained/new project-owned BGM files.
   * Replace stale 13-item `sfx_tracks` validation source with dynamic manifest/disk audio resolution (`sound_mixer.load_audio_catalog`).
   * Remove `series` section requirement (`min_episodes`, `max_episodes`, `require_bespoke_asset_per_episode`), `content_format: episodic_series`, and `auto_create_series_playlist` naming; replace with clean `playlists` settings (`auto_create: true`, `allow_title_update: true`) and retain `require_bespoke_asset_per_video`.
   * Add explicit `captions` config (`window_words: 4`, `top_px: 1244`, `max_height_px: 150`, `horizontal_inset_px: 192`), wire `video.render_quality` into `render_optimizer.py`, and prune dead `target_duration_range` / `contextual_text` flags.
2. **`docs/schema.sql`, `scripts/sutradhar/db.py` & `scripts/db_manager.py`**:
   * Update `docs/schema.sql` to Schema `v5` (`playlists`, `videos`, `publishing_history`, `audio_ledger`) and add lossless `v4 -> v5` migration (`episodes.v4.backup.db` + backfill) in `db.py`.
   * Remove `cmd_create_series`, `NewSeriesPlan` imports, `series_bible_json` parsing, `episode_number_in_series`, `global_episode_number`, and `verify_active_series_continuity_readonly` attribute locks.
   * Shrink `cmd_context()` to the `~3–5 KB` v5 contract (`schema_version: 5`, compact `playlists` + `covered_topics` + `available_rigs` + `approved_audio`), implement two-phase `UPLOADED -> PUBLISHED` / idempotent `record_published_video()` keyed on `youtube_video_id`, backfill `audio_ledger.video_id`, and upgrade `cmd_repair` + `scripts/db_manager.py` CLI (`--init`, `--context`, `--create-playlist`, `--record-published`, `--repair`).
3. **`templates/runtime/captions/captions.html.jinja2` & `scripts/sutradhar/audio/caption_builder.py`**:
   * Change `.caption-group` from `left: 52px; right: 204px;` to symmetric centering (`left: 192px; right: 192px;` or `left: 50%; transform: translateX(-50%); width: 64.44%; max-width: 696px;` preserving exact `0.500` horizontal center across resolutions while respecting `right <= 888px` at `1080x1920`).
   * Align `MAX_WINDOW_WORDS` default to `4` (matching `caption_builder.py` `chunk_max_words=4`) and update `assets/manifest.yaml` `caption_band_xyxy: [192, 1244, 888, 1395]`.
4. **`scripts/sutradhar/models.py`**:
   * Remove `SeriesBibleEpisode`, `SeriesBible`, `NewSeriesPlan`, `series_id`, `series_title`, `episode_number_in_series`, `total_planned_episodes`, `global_episode_number`, and `content_format`; add `PlaylistSelection` (`playlist_id` OR `create_new` + English `title` + `description`). Retain strict anti-cliffhanger completeness checks unconditionally on every video.
   * Replace `ScenePlan` + duplicate `SceneVisualSpec` (~18 dead v1 fields) with `NarrationSegment` (voice + pacing only) and `StoryboardIR.shots` (`VisualShot`, `1.8–4.5s` anchored to word cues, `framing`, `focus_target`, `camera_move`, `CharacterPlacement` motion/action-cue fields, `PropPlacement.sfx`/`reveal_mode`/`stage`, `sfx_events`, `bgm_cues <= 3`), supporting two-stage validation (`AudioScriptPlan` in Stages 2–3; full `EpisodePlan` in Stages 4–5).
5. **`scripts/build_audio.py` & `scripts/sutradhar/audio/elevenlabs_tts.py`**:
   * Remove `verify_active_series_continuity_readonly` (`build_audio.py` L90–L149) and remove series/episode number counters from `audio_manifest.json` (emitting `audio_ledger_ids` for post-publish DB linkage instead).
   * Change `ElevenLabsEngine.__init__` default `cache_algo` from `"md5"` to `"sha256"` (retaining transparent MD5 read-hit fallback via `is_scene_cached()`), and validate `AudioScriptPlan` pre-storyboard.
6. **`scripts/sutradhar/audio/sound_mixer.py`**:
   * Fix L303 so `transition_sfx`, `sfx_cue`, `sfx_events`, and `prop.sfx` **all** mix cleanly (zero silent drops).
   * Enforce `1 <= bgm_acts <= 3`, smooth crossfade envelope, remove `-t 45` cap in `measure_integrated_lufs`, add sweep-clip guard for very early cuts (`t < 1.5s`), and report dropped/resolved SFX counts in `audio_mix_report`.
7. **`scripts/sutradhar/visual/storyboard_composer.py` & `thumbnail_builder.py`**:
   * Replace `len(plan.scenes) == len(ir.scenes)` parity with continuous timeline compilation of `VisualShot`s anchored against `audio_manifest` word timestamps (`start_cue`/`end_cue`, `prop.cue_word`, `action_at_cue`).
   * Fix L663–L669 so `speaker_role == "narrator"` sets `speaking = False` for all characters; compute active `dialogue_intervals` only for `character_dialogue` beats matching `speaker_character_id`.
   * Set `transition_duration_sec = 0.0` for `"cut"`; forward `bgm_cues`, `sfx_events`, and resolved `prop.sfx` timestamps to `mixer_manifest`; avoid double audio mixing between `preview_frames.py` and `render_and_qa.py`; remove `sutradhar_narrator` defaults from `thumbnail_builder.py` `THEME_COVER_CONFIGS`.
8. **`templates/runtime/core/{seek_runtime.js,scene_director.js}` & `templates/runtime/props/props_library.js`**:
   * Implement true `0s` hard `"cut"` rendering in `scene_director.js`, `#contextual-overlay` z/clip hygiene around `"iris"`, shot-level `applyCameraTransform` framing zooms/offsets, `x -> end_x` character translation, timed `action_at_cue` pose/expr transitions, non-speaking expressive poses, and `prop.reveal_local_t` / progressive `stage` growth.
9. **`scripts/sutradhar/qa/{hyperframes_runner.py,quality_gate.py,render_optimizer.py}`**:
   * Enforce caption center telemetry (`abs(center_x - canvas_width / 2) <= 2.0`), zero long static shot holds (`max_shot_dur <= 5.0s` without timed internal cue/action changes), `speaking == False` during narrator voiceover, `bgm_acts <= 3`, `dropped_sfx == 0`, shot-aware `qa_grid.jpg` frame sampling, and wired `video.render_quality`.
10. **`scripts/sutradhar/publishing/{metadata_policy.py,youtube_client.py,thumbnail_verifier.py}` & `scripts/publish_youtube.py`**:
    * Replace `resolve_or_create_series_playlist` with `resolve_or_create_playlist` supporting AI-authored `description`, normalized title collision checks against local DB + paginated `playlists.list`, and unconditional assignment for **100% of videos**.
    * Implement two-phase `UPLOADED` crash safety before playlist/thumbnail checks; replace `update_playlists` (`--update-playlists`) with `--sync-playlists`; replace `global_episode_number < 3` exemption in `thumbnail_verifier.py` with `visual_direction_version == 'v1_legacy_svg'`; update `verify_live_channel_state` to audit `playlists` + `videos`.
    * *Synchronized Test Suites Updated Per Phase:* `test_runtime.py`, `test_audio_pipeline_v2.py` (Phase 1+4), `test_db_manager.py`, `test_db_models.py`, `test_publish_youtube.py`, `test_publishing_v2.py`, `test_config_standardization.py`, `test_build_audio.py`, `test_audio_speed_pacing.py` (Phase 2/4/5), `test_production_acceptance.py`, `test_render_pipeline.py`, `test_render_qa.py`.

---

## 9. Phased Implementation Roadmap

1. **Phase 1 — Approved BGM Library Purge, SFX Normalization & Audio Engine Repairs**
   * *Scope:* Remove the 5 downloaded Wikimedia BGM files; add procedural BGM generator script & generate balanced pure-instrumental project stems (`8+` files); peak-normalize quiet repo WAV SFX & deduplicate MD5 SFX clones; align `config.yaml`, `assets/manifest.yaml` (register `21` props, remove `legacy_svg_path`, fix `dwaraka_durbar.json`), `CREDITS.md`, `episodes.db` Series 2 `bgm_track` via `--repair`, `sound_mixer.py` L303/LUFS/act fixes, and `elevenlabs_tts.py` `sha256` default.
   * *Tests Updated:* `test_runtime.py`, `test_audio_pipeline_v2.py`, and missing-`epic_history.mp3` fixtures across DB/audio tests.
2. **Phase 2 — Database Schema `v4 -> v5` Simplification & Automated Playlist Engine**
   * *Scope:* Update `docs/schema.sql`, implement `v4 -> v5` backup + lossless migration in `db.py`, remove `--create-series` / `NewSeriesPlan` / `SeriesBible*` / `content_format` / `episode_number_in_series` / `global_episode_number`, add `PlaylistSelection` to `models.py`, compact `cmd_context()` to `v5`, backfill `audio_ledger.video_id`, decouple `build_audio.py` series continuity locks, upgrade `publishing/` (`resolve_or_create_playlist` with descriptions & normalized duplicate checks, unconditional playlist assignment, two-phase `UPLOADED` recovery, `--sync-playlists`, `v1_legacy_svg` thumbnail check), and migrate live `episodes.db` + `docs/ARCHITECTURE.md` DB overview.
   * *Tests Updated:* `test_db_models.py`, `test_db_manager.py`, `test_publish_youtube.py`, `test_publishing_v2.py` (`test_06` `schema_version == 5` alignment), `test_config_standardization.py`, `test_build_audio.py`, `test_audio_speed_pacing.py`, `test_audio_pipeline_v2.py`, `test_production_acceptance.py`, `test_render_pipeline.py`, `test_render_qa.py` fixtures.
3. **Phase 3 — Caption Centering & Narrator/Character Separation**
   * *Scope:* Fix `.caption-group` centering in `captions.html.jinja2` (`192px` symmetric insets / `50%` proportional centering) and `MAX_WINDOW_WORDS=4`; fix `storyboard_composer.py` L663–L669 lip-sync bug; restrict `sutradhar_narrator` to opt-in and update `thumbnail_builder.py` cover themes; add caption-centering & silent-narrator checks to `hyperframes_runner.py` & `quality_gate.py`.
4. **Phase 4 — Audio-First Decoupled Timeline & Dynamic Visual Choreography**
   * *Scope:* Split `NarrationSegment` vs. `VisualShot` in `models.py` (removing ~18 dead v1 scene fields), update `build_audio.py` for pre-storyboard runs, implement word-cue resolution + timeline compilation + `0s` `"cut"` + SFX/BGM forwarding in `storyboard_composer.py`, and upgrade `seek_runtime.js`, `scene_director.js`, and `props_library.js` for camera framing, movement, pose changes, and prop reveals.
5. **Phase 5 — Pipeline Speed, Quality Gate Hardening, Doc Rewrite & Dry-Run Validation**
   * *Scope:* Remove redundant double mixing between `preview_frames.py` & `render_and_qa.py`, wire `video.render_quality`, add shot-pacing (`<= 5.0s` hold), `dropped_sfx == 0`, `bgm_acts <= 3`, and shot-aligned grid capture in `quality_gate.py` & `hyperframes_runner.py`. Rewrite `docs/INSTRUCTIONS.md`, create `docs/ASSET_AUTHORING.md`, finalize `docs/ARCHITECTURE.md`, `docs/SETUP_AND_OPERATIONS.md`, `README.md`, and update `tests/test_publishing_v2.py` `test_06` doc assertions in lockstep. Run full offline `pytest` suite and complete dry-run episode generation (up to `render_and_qa.py`, without publishing).

---

## 10. Phase & System Verification Criteria

Each implementation phase must pass all existing offline tests (`pytest -q`, isolated temp directories) plus the targeted acceptance criteria below:

1. **BGM Provenance & Audio Hygiene Gate (Phase 1+):**
   * `0` externally downloaded audio files remain in `assets/audio/bgm/`; `assets/manifest.yaml` & `assets/audio/bgm/CREDITS.md` map every BGM track strictly to in-repo generation with `0` duplicate MD5s.
   * Automated Whisper (`vad_filter=True`) scan over every file in `assets/audio/bgm/` and `assets/audio/sfx/` returns `0` speech/vocal detections.
   * `0` references to `epic_history.mp3`, `wrath_confrontation.mp3`, `serene_blessing.mp3`, or deleted Wikimedia stems remain in `config.yaml`, `scripts/`, `tests/`, or `episodes.db`.
   * Normalized SFX library has no duplicate MD5s (`len(md5s) == len(files)`), impact/hit WAVs (`metal_clang`, `foot_thud`, `conch_blast`, `chain_rattle`) are peak-calibrated above `-6.0 dBFS`, and ambient/soft cues (`fire_crackle`, `whoosh_soft`) meet usable RMS headroom (`>= -28.0 dBFS` / peak `>= -12.0 dBFS`) before mixer attenuation.
   * *(Requires post-Phase-1 listening verification)*: Human ear review of newly generated project BGM stems & `master_mix.wav` confirms natural musicality without metallic artifacts.
2. **Database Simplification, Playlist Assignment & Migration Parity (Phase 2+):**
   * `PRAGMA user_version == 5`, `PRAGMA integrity_check == "ok"`, `PRAGMA foreign_key_check` is empty, and `sqlite_master` contains `playlists`, `videos`, `publishing_history`, and `audio_ledger` with `0` references to `series`, `series_bible_json`, `episode_number_in_series`, `global_episode_number`, or `content_format`.
   * `db_manager.py --context` outputs valid Schema `v5` JSON `<= 8 KiB` (reducing the `56,650 B` baseline by `> 85%`) containing active `playlists` (`video_count`, `recent_titles`) and zero speculative series bibles.
   * `PlaylistSelection` validation enforces either a valid existing `playlist_id` or `create_new: true` with pure-English `title` + `description`; normalized case/punctuation collision checks block duplicate playlist creation; mock `publish_episode()` assigns a YouTube playlist for **100% of videos** (`playlist_id != None` invariant).
   * Crash-recovery test: simulating an error after `videos().insert` returns `video_id` preserves an `'UPLOADED'` row + `video_id` in `build/publish_result.json`, and `--record-published` / `--sync-playlists` finishes playlist & metadata commit idempotently without duplicate rows or uploads.
   * Migration verification on an isolated copy of live `episodes.db` preserves Playlists `1..4` (English titles + valid English descriptions + original `youtube_playlist_id`s), Videos `1..6` (`v1_legacy_svg` on `1..2`, valid `bgm_track`s), Publishing History `1..12` (plus `history_id=10` backfilled playlist), and Audio Ledger `1..12` (`video_id` linkage verified on new publishes), while `verify_live_channel_state` passes against mocked/live channel parity.
3. **Caption Horizontal Centering & Multi-Resolution Layout (Phase 3+):**
   * `run_chromium_runtime_probe()` samples `>= 6` active cue timestamps and asserts `abs(((left + right) / 2) - (width / 2)) <= 2.0px` (`538..542px` at `1080px`), `right <= 888px`, `rect.bottom <= 1395px`, and `scrollHeight <= clientHeight + 2`.
   * Parameterized CSS/layout test verifies proportional normalized caption center (`0.500 ± 0.002`) across `720x1280`, `1080x1920`, and `1440x2560` compositions.
4. **Narration vs. On-Screen Characters Separation (Phase 3+):**
   * `storyboard_compiled.json` audit confirms `speaking == False` for **every** character in all intervals with `speaker_role == "narrator"`; `speaking == True` occurs exclusively for the matching `speaker_character_id` in `speaker_role == "character_dialogue"`.
   * Frame comparison at `2` spoken timestamps inside a narrator-only shot confirms character mouths stay identically closed while gestures/poses/props evolve.
   * Default story generation produces `0` `sutradhar_narrator` instances unless explicitly opted in; `0`-character atmospheric/prop shots pass `preview_frames.py` & `quality_gate.py`.
5. **Narration-Driven Shot Durations & Pacing (Phase 4–5):**
   * `storyboard_compiled.json` proves decoupled visual granularity (`len(shots) > len(narration_segments)` on multi-beat scripts), typical `1.8s–4.5s` shot lengths, continuous `[0.0..total_duration_sec]` coverage with zero gaps, and **zero** static holds `> 5.0s` without timed internal animation/cue events.
6. **BGM & SFX Timing, Synchronization & Mixing (Phase 1, 4, 5):**
   * `0` dropped cues (`audio_mix_report["dropped_sfx"] == 0` across `transition_sfx`, `sfx_cue`, `sfx_events`, `prop.sfx`), `1 <= bgm_acts <= 3`, full-track BGM LUFS measured (no `-t 45` cutoff), peak-aligned transitions at `+33ms ± 15ms`, spoken `cue_word` SFX within `±40ms` of `word.global_start`, `48 kHz` stereo output, `-14.0 ± 0.5 LUFS`, WAV peak `<= -2.2 dBTP`, MP4 peak `<= -1.5 dBTP`, quiet tail `<= -16.0 dBFS`.
   * Spectrographic/RMS energy delta test verifies audible SFX transient power in `master_mix.wav` at expected `cue_word` timestamps above ducked BGM.
7. **Synchronization, Storytelling Polish & End-to-End Dry Run (Phase 5):**
   * All `cue_word` anchors resolve deterministically; `"cut"` compiles to `0.0s` blend (verified via sharp frame diff across cut boundary); `hf-seek` sequential-vs-direct `MAE <= 0.5`.
   * Full dry-run rebuild of a self-contained Short (e.g., recreating Episode 6's astronomy topic assigned via `PlaylistSelection` through `render_and_qa.py`, without publishing) passes `hyperframes lint`, `hyperframes check --strict --safe-zone shorts`, dual KinoCut (`dark >= 88.0`, `default >= 55.0`, `color_balance PASS`, `static_fraction <= 0.15`), `<= 55 MiB`, and passes human/AI visual review of `final_qa_grid.jpg`, `thumbnail.jpg`, and rendered playback comparing visual storytelling variety, subject accuracy, caption centering, and audio cleanliness against the Ep 6 baseline.
