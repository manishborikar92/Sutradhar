# Sutradhar (सूत्रधार)

> **Autonomous Indian Mythological, Historical & Cosmic YouTube Shorts Engine**  
> *Sutradhar Kinetic Storycraft v2 — Audio-First Multi-Shot `Canvas2D + DOM` Animation via HyperFrames, ElevenLabs v4 Hindi Narration, `48 kHz` Multi-Act Audio Mastering, and Automated Playlist-First YouTube Data API v3 Publishing.*

---

## 1. Project Overview

**Sutradhar** produces complete, self-contained, story-driven `9:16` (`1080x1920 @ 30fps`) YouTube Shorts rooted in Puranic/Itihasic literature, ancient Indian epigraphy & metallurgy, and Vedic astronomical texts (*Surya Siddhanta*, *Aryabhatiya*).

### Core Architectural Pillars
- **Bilingual Platform Policy:** Pure **Hindi (`hi`)** narration and symmetrically centered bottom kinetic captions (`Noto Sans Devanagari`, `540.0px` center / `[192..888]`, strictly `rect.bottom <= 1395px`, `4`-word windows) paired with pure **English (`en`)** `1080x1920` cover thumbnails (`2:3` Shorts shelf safe, zero `"EP NN"` badges), YouTube titles (`#Shorts`), descriptions with scriptural citations, `10–15` tags, and English playlists.
- **Audio-First Multi-Shot Choreography:** Decouples spoken **`NarrationSegment`**s (`5–8` speech blocks validated via `AudioScriptPlan`) from dynamic **`VisualShot`**s (`12–20` word-anchored shots in `StoryboardIR.shots` with camera framing, focus targets, `x -> end_x` motion, `action_at_cue` pose/expr shifts, progressive prop reveals, true `0s` `"cut"` transitions, and voice-only narration where `sutradhar_narrator` is opt-in and silent characters keep mouths closed).
- **Single Master Storyteller (`eleven_v4`):** Voiced exclusively by **Viraj** (`uuyFQegRan8rpIQCGu9K`) via ElevenLabs v4 (`44.1 kHz` synthesis mastered to `48,000 Hz` 24-bit stereo WAV) with scene-level **`SHA-256`** caching (`audio_ledger` linked to `video_id`).
- **`48 kHz` Pure-Instrumental Broadcast Audio Pipeline:** Local `16 kHz` **`faster-whisper small`** (with observable `whisper_model_loaded` fallback telemetry) + RMS speech-burst alignment, em-dash-safe keyword highlighting, `1–3` project-owned pure-instrumental BGM stems (`scripts/generate_bgm_library.py`, `allow_synth_fallback: false`), `+33ms` peak-aligned word-cued SFX (`dropped_sfx == 0`), **`6.5:1` (`ratio=6.5`)** sidechain ducking, single 2-pass `loudnorm` (**`-14.0 ± 0.5 LUFS`**, **`<= -1.5 dBTP`**), and deterministic mix-hash caching.
- **Fail-Closed QA & Bitrate Guardrails:** `hyperframes check --strict --safe-zone shorts --json`, `<= 55 MiB` (`57,671,680 B`) H.264 MP4 ceiling, `video.render_quality` wiring, dual KinoCut profiles (`ui-capture-dark >= 88.0`, `default >= 55.0`, `color_balance PASS`, `static_fraction <= 0.15`), `max_static_shot_sec <= 5.0s`, horizontal caption-center gate (`<= 2.0px`), narrator lip-sync gate, and `thumbnail_2x3_crop.jpg` (`y=150..1770`) verification.
- **Playlist-First SQLite v5 & Crash-Safe YouTube Publishing:** Schema `v5` (`playlists`, `videos`, `publishing_history`, `audio_ledger`), automatic English playlist matching/creation with normalized collision guards, `UPLOADED` crash checkpoint, post-processing `thumbnails.set` gating (`processingStatus == "succeeded"`), live `sardefault.jpg` CDN parity (`MAE <= 12.0`, `dhash <= 16`), and privacy-preserving `--sync-playlists`.

---

## 2. System Architecture

```mermaid
flowchart LR
    A["1. Research & Playlist\ndb_manager --context ->\nAudioScriptPlan + PlaylistSelection"] --> B["2. Audio-First Synthesis\nbuild_audio.py ->\nElevenLabs SHA-256 + Whisper Align"]
    B --> C["3. Multi-Shot Preview QA\npreview_frames.py ->\n12-20 VisualShots + Shorts Check + 15-Frame Grid"]
    C --> D["4. Render & Fail-Closed QA\nrender_and_qa.py ->\nMix-Hash Cache + <=55 MiB MP4 + KinoCut"]
    D --> E["5. Crash-Safe Publish\npublish_youtube.py ->\nUPLOADED + Auto-Playlist + sardefault CDN + SQLite v5"]
```

---

## 3. Repository Structure

```text
Sutradhar/
├── assets/
│   ├── manifest.yaml                # Schema v2.0.0 catalog (fonts, audio, characters, environments, props)
│   ├── fonts/                       # Canonical 31 SIL OFL .woff2 files + fonts.css
│   ├── characters/                  # Parametric JSON hero/deity/sage rig configs (17 presets; narrator opt-in)
│   ├── environments/                # Parametric palace, dawn, archival & cosmos presets (11 presets)
│   ├── props/                       # Declarative story prop & diagram descriptors (22 presets)
│   └── audio/
│       ├── bgm/                     # 8 project-created pure-instrumental BGM stems + CREDITS.md (0 dup MD5s)
│       └── sfx/                     # Calibrated repo WAV + verified Pixabay SFX cues + CREDITS.md
├── templates/
│   ├── runtime/                     # Modular HyperFrames Canvas2D + DOM ES runtime
│   │   ├── index.html.jinja2        # Composition shell + #captions sub-composition
│   │   ├── styles.css               # Safe-zone calibrated stage & opt-in .ctx-pill styles
│   │   ├── core/                    # seek_runtime.js, scene_director.js
│   │   ├── backdrops/               # atmosphere_v1.js, architectural_stage.js
│   │   ├── rigs/                    # character_engine.js (traceCapsule, 2.5D head turn)
│   │   ├── props/                   # props_library.js (timed reveal_mode / stage support)
│   │   ├── fx/                      # transitions.js
│   │   └── captions/                # captions.html.jinja2 (540px center, [192..888], <= Y=1395px)
│   └── thumbnail/
│       └── cover_template.html.jinja2 # Shared 1080x1920 English cover (2:3 crop safe)
├── scripts/
│   ├── sutradhar/
│   │   ├── config.py, db.py, models.py
│   │   ├── audio/                   # elevenlabs_tts.py, whisper_aligner.py, caption_builder.py, sound_mixer.py
│   │   ├── visual/                  # storyboard_composer.py, thumbnail_builder.py
│   │   ├── qa/                      # hyperframes_runner.py, render_optimizer.py, quality_gate.py
│   │   └── publishing/              # thumbnail_verifier.py, metadata_policy.py, youtube_client.py, oauth_refresh.py
│   ├── db_manager.py                # --init, --context, --create-playlist, --record-published, --repair
│   ├── build_audio.py               # Stage-1 AudioScriptPlan TTS (SHA-256), Whisper alignment & captions
│   ├── preview_frames.py            # Multi-shot StoryboardIR compile, strict Shorts check & qa_grid.jpg
│   ├── render_and_qa.py             # Mix-hash cached audio, <=55 MiB MP4, KinoCut & thumbnail QA
│   ├── publish_youtube.py           # --publish, --sync-playlists, --update-thumbnail, --verify-only
│   ├── generate_bgm_library.py      # Deterministic pure-instrumental BGM stem generator
│   ├── thumbnail_utils.py           # Re-export facade for sutradhar.publishing.thumbnail_verifier
│   └── audition_voices.py           # Standalone voice audition utility (build/auditions/)
├── docs/                            # ASSET_AUTHORING.md, SETUP_AND_OPERATIONS.md, ARCHITECTURE.md, schema.sql
├── tests/                           # Pytest unit, contract & Chromium/pipeline verification suites
├── build/                           # Ephemeral build artifacts (git-ignored)
├── AGENTS.md                        # AI-Agent Operating Manual (workflow, choreography, QA & safety)
├── PROMPT_PLAYBOOK.md               # Ready-to-use prompts for triggering AI coding agents
├── config.yaml                      # Single source of truth for pacing, captions, audio, qa & publishing
├── pronunciations_hi.yaml           # Authentic Devanagari phonetic overrides
├── package.json                     # HyperFrames ^0.9.70 & GSAP ^3.15.1
└── requirements.txt                 # Python 3.12+ dependencies
```

---

## 4. Quickstart & Installation

```powershell
# 1. Create Python 3.12+ virtual environment and install packages
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install --upgrade pip
pip install -r requirements.txt

# 2. Install Node.js (22+) dependencies and HyperFrames browser
npm install
npx hyperframes browser ensure

# 3. Configure .env.local (ELEVENLABS_API_KEY, YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN)
# See docs/SETUP_AND_OPERATIONS.md for credential & local faster-whisper cache setup

# 4. Initialize or migrate SQLite database to Schema v5
.\.venv\Scripts\python.exe scripts/db_manager.py --init
```

---

## 5. Daily 5-Command Production Runbook

| Step | Command | Purpose |
| --- | --- | --- |
| **1. Context** | `.\.venv\Scripts\python.exe scripts/db_manager.py --context` | Inspect compact Schema `v5` (`<= 10 KiB`) pillar rotation, `playlists`, `covered_topics`, and categorized `available_rigs`. |
| **2. Audio Build** | `.\.venv\Scripts\python.exe scripts/build_audio.py` | Validate `AudioScriptPlan` (`>= 70%` Devanagari), synthesize via Viraj (`SHA-256` cache), align with `faster-whisper small` + RMS (`whisper_model_loaded`), and build `4`-word captions. |
| **3. Preview QA** | `.\.venv\Scripts\python.exe scripts/preview_frames.py` | Compile multi-shot `StoryboardIR.shots`, run `hyperframes check --strict --safe-zone shorts`, probe centered captions & stitch shot-aligned 15-frame `build/qa_grid.jpg` (`build/preview_qa_report.json`). |
| **4. Render & QA** | `.\.venv\Scripts\python.exe scripts/render_and_qa.py` | Reuse mix-hash cached `48 kHz` audio, render `<= 55 MiB` `1080x1920@30fps` MP4, build `1080x1920` cover + `2:3` crop & run fail-closed Quality Gate (`build/qa_report.json`). |
| **5. Publish** | `.\.venv\Scripts\python.exe scripts/publish_youtube.py` | Upload MP4, checkpoint `UPLOADED`, auto-create/assign English playlist, poll processing, `thumbnails.set`, verify live `sardefault.jpg` CDN parity & commit SQLite `v5` atomically. |

For credential setup, offline Whisper cache provisioning, maintenance flags (`--verify-only`, `--sync-playlists`, `--update-thumbnail`), and SQLite crash recovery (`--record-published`, `--repair`), see [docs/SETUP_AND_OPERATIONS.md](./docs/SETUP_AND_OPERATIONS.md).

---

## 6. Automated Testing

```powershell
# Run full Python test suite
.\.venv\Scripts\python.exe -m pytest -q

# Fast non-render test suite (skips full Chromium/MP4 render tests)
.\.venv\Scripts\python.exe -m pytest -q --ignore=tests/test_runtime.py --ignore=tests/test_render_qa.py

# Run HyperFrames strict Shorts safe-zone check
npm run hf:check
```

---

## 7. Documentation Index

- [AGENTS.md](./AGENTS.md) — AI-Agent 2.5D Animation & Production Playbook (mandatory reading for Short production runs).
- [PROMPT_PLAYBOOK.md](./PROMPT_PLAYBOOK.md) — Ready-to-use prompts for autonomous render/review, topic pitching, scheduled publishing, and offline smoke tests.
- [ASSET_AUTHORING.md](./docs/ASSET_AUTHORING.md) — Contributor guide for authoring characters, environments, Canvas2D props, and project-owned BGM/SFX.
- [SETUP_AND_OPERATIONS.md](./docs/SETUP_AND_OPERATIONS.md) — Prerequisites, OAuth & local Whisper cache setup, and daily 5-command operations runbook.
- [ARCHITECTURE.md](./docs/ARCHITECTURE.md) — System architecture, Schema `v5` design, Canvas2D determinism, DSP/KinoCut math, and mix-hash caching.
- [schema.sql](./docs/schema.sql) — Canonical SQLite Schema `v5` (`playlists`, `videos`, `publishing_history`, `audio_ledger`).
- [manifest.yaml](./assets/manifest.yaml) — Schema `v2.0.0` asset catalog (`fonts`, `audio`, `characters`, `environments`, `props`, `runtime`).

---

## 8. Running an AI Agent

Use the ready-to-paste prompt templates in [PROMPT_PLAYBOOK.md](./PROMPT_PLAYBOOK.md) (autonomous render for review, optional topic/script overrides, interactive topic pitching, scheduled publishing, or offline smoke tests). All agent execution rules live in [AGENTS.md](./AGENTS.md).
