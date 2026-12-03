# Sutradhar — System Architecture & Maintainer Reference

> **Scope:** Developer, maintainer, and historical engineering reference for the **Sutradhar** autonomous YouTube Shorts production system (*Sutradhar Kinetic Storycraft v2*).  
> **Source-of-Truth Companions:** AI-agent production rules live in [AGENTS.md](../AGENTS.md); creating new rigs, environments, props, or BGM/SFX lives in [ASSET_AUTHORING.md](./ASSET_AUTHORING.md); operator setup and CLI recovery live in [SETUP_AND_OPERATIONS.md](./SETUP_AND_OPERATIONS.md).

---

## 1. System Overview & Package Topology

Sutradhar is structured around deep, cohesive Python modules in `scripts/sutradhar/`, thin zero-argument CLI facades in `scripts/`, and lightweight browser ES/JavaScript primitives in `templates/core/` supporting bespoke episode compositions under `build/composition/`.

```text
scripts/
├── sutradhar/
│   ├── config.py                    # Pydantic-validated config.yaml & strict LanguagePolicy
│   ├── db.py                        # PostgreSQL state, playlists, covered topics, --context & --repair
│   ├── models.py                    # PlaylistSelection, AudioScriptPlan, EpisodePlanV2, BgmCue, SfxEvent, ThumbnailSpec
│   ├── audio/
│   │   ├── elevenlabs_tts.py        # Authored prompt transport, pre-TTS quota gate, SHA-256 scene cache
│   │   ├── whisper_aligner.py       # 16 kHz ffmpeg PCM + faster-whisper small + RMS snapping & cold-start download
│   │   ├── caption_builder.py       # Em-dash-safe tokenizer, 4-word windows, non-overlap clamp, kw highlights
│   │   └── sound_mixer.py           # 3-act BGM crossfade, +33ms peak-aligned SFX, 6.5:1 ducking, single 2-pass loudnorm
│   ├── visual/
│   │   ├── storyboard_composer.py   # Mounts templates/core/, assets/props/, captions & audio mix -> build/composition/
│   │   └── thumbnail_builder.py     # 1080x1920 JPEG cover (cover_shell or custom thumb/) + y=150..1770 2:3 Shorts crop
│   ├── qa/
│   │   ├── hyperframes_runner.py    # hyperframes lint, check --strict --safe-zone shorts, snapshot, measure look, hf-seek parity
│   │   ├── render_optimizer.py      # CRF/VBV encode control enforcing <= 55 MiB 1080x1920@30fps H.264 output
│   │   └── quality_gate.py          # Fail-closed DOM/Canvas telemetry, ebur128, KinoCut dual-profile, thumbnail bounds
│   └── publishing/
│       ├── oauth_refresh.py         # Local loopback + PKCE OAuth refresh helper
│       ├── thumbnail_verifier.py    # Pre-upload validation, processing poll, live sardefault.jpg CDN MAE/dhash parity
│       ├── metadata_policy.py       # English titles/tags/descriptions + Hindi audio lock + scriptural citations
│       └── youtube_client.py        # Resumable upload, paginated playlist sync, atomic DB + publishing_history commit
├── db_manager.py                    # Thin CLI facade (--init, --context, --create-playlist, --record-published, --repair)
├── build_audio.py                   # Thin CLI facade for sutradhar.audio
├── preview_frames.py                # Thin CLI facade for runtime mount + strict Shorts check + 15-frame grid
├── render_and_qa.py                 # Thin CLI facade for <= 55 MiB render + 48 kHz mix + KinoCut + thumbnail
└── publish_youtube.py               # Thin CLI facade (--publish, --sync-playlists, --update-thumbnail, --verify-only)

templates/
└── core/
    ├── index.html.jinja2            # Minimal HyperFrames composition shell importing ./episode.js + #captions
    ├── styles.css                   # Safe-zone stage & #captions host stylesheet
    ├── seek_runtime.js              # mountDeterministicRuntime, loadAssetImage, hf-seek, mulberry32, transitions
    ├── canvas_primitives.js         # Palette-parameterized Canvas2D skies, stars, ridges, fog, cosmic grid & motes
    ├── character_primitives.js      # Parametric traceCapsule limbs, sculpted hands, 2.5D head turn & mouth shapes
    ├── captions.html.jinja2         # Centered 4-word Devanagari #captions sub-composition (rect.bottom <= 1395px)
    └── cover_shell.html.jinja2      # Clean 1080x1920 English cover shell + prop SVG backdrop (2:3 crop safe)
```

---

## 2. Core Architectural Decisions & Rationale

### 2.1 Canvas2D + HyperFrames `data-composition-src` vs Legacy Presets
- **Modular Core Primitives + Freeform Composition:** Shared `templates/core/` ES primitives (`seek_runtime.js`, `canvas_primitives.js`, `character_primitives.js`) and standalone props in `assets/props/*.{svg,js}` mount into `build/composition/`, letting each episode author custom Canvas2D/HTML motion in `build/composition/episode.js` while kinetic Hindi captions mount as a separate HyperFrames sub-composition (`#captions` with `data-composition-src="captions/captions.html"`).
- **No hidden canvas UI labels:** `<canvas data-layout-ignore="true">` is reserved strictly for scene artwork. Any opt-in HTML/DOM overlay MUST obey HyperFrames `--strict --safe-zone shorts`.

### 2.2 Seek Determinism
- Every composition registers a single GSAP timeline (`paused: true`) via `mountDeterministicRuntime()` tweening `proxy = { t }` with `ease: "none"`, `immediateRender: false`, and `lazy: false`, listening to `hf-seek` (`detail.time`) and exposing `window.__timelines[id]`.
- Procedural randomness uses a seeded `mulberry32` PRNG (never `Math.random()`), and rendering gates on `window.__sutradharFontsReady` and `window.__sutradharAssetsReady` so headless Chromium frame workers produce identical frames whether stepped sequentially or sought randomly (`hf-seek(12.6s)` parity `MAE <= 0.5`).

### 2.3 Bitrate & Compression Control (`<= 55 MiB`)
- Shifting full-screen `128x128` film-grain every `1/30s` frame under HyperFrames `--quality looks` (`has_b_frames=0`) defeated H.264 inter-frame compression on Episode 4, inflating the MP4 to `553.76 MB` (`71.29 Mbps`).
- Production caps micro-grain to static or `6 fps`-quantized overlays (`<= 0.03` alpha) and enforces a deterministic `libx264` CRF/VBV pass in `render_optimizer.py` (`1080x1920 @ 30fps`, `yuv420p`, `+faststart`), guaranteeing `file_bytes <= 57,671,680` (`55 MiB`).

### 2.4 KinoCut Dual-Profile & Full-Res Motion Telemetry
- `quality_gate.py` enforces **both** KinoCut profiles: `ui-capture-dark >= 88.0` (`all_passed: true`) and `default >= 55.0`, with `color_balance PASS`.
- Temporal motion uses full-resolution `extractplanes=y` frame diffs (avoiding downscaled-luma false positives) to enforce `static_fraction <= 0.15`, zero static shots `> 5.0s` without internal keyframe motion (`max_static_shot_sec`), and zero frozen scenes (`>= 1.2s`).

### 2.5 Audio Mastering (`-14.0 LUFS`, `-2.2 dBTP` WAV Headroom, `+33ms` SFX, `6.5:1` Ducking)
- Voiceover (`44.1 kHz` ElevenLabs synthesis) is EQ-shaped, mixed with up to `3` distinct non-duplicate BGM stems (`0` duplicate MD5s, `allow_synth_fallback: false`), and ducked via `6.5:1` sidechain compression (`ratio: 6.5`, `threshold: 0.03`, `attack_ms: 20`, `release_ms: 500`).
- Transition/sweep SFX (`whoosh-cinematic.mp3`, `riser.mp3`) compute negative pre-roll offsets so energy crests land `+33ms` after visual cuts (`DEFAULT_CUT_CREST_OFFSET_SEC`), with zero orphaned UI pops.
- A **single** 2-pass `loudnorm` targets **`-14.0 ± 0.5 LUFS`** and **`-2.2 dBTP`** in the `48,000 Hz` stereo WAV master so AAC encoding stays safely **`<= -1.5 dBTP`** without inter-sample clipping.

### 2.6 Speech Alignment & Em-Dash Compound Caption Tokenization
- `whisper_aligner.py` resamples scene WAVs to `16 kHz` mono PCM via `ffmpeg` and runs locally cached `WhisperModel("small", compute_type="int8", vad_filter=True, local_files_only=True)` paired with RMS speech-burst onset snapping.
- `caption_builder.py` splits tokens on internal punctuation (`—`, `-`, `/`) before stripping non-word characters so compound Devanagari phrases like `"कहलाए—नीलकंठ!"` preserve titular keyword highlighting (`kw: true`) inside `4`-word sliding windows (`rect.bottom <= 1395px`).

### 2.7 Database Schema v6 (`docs/schema.sql` & `sutradhar/db.py`)
- Formalizes three filesystem-independent domain tables in PostgreSQL (`playlists`, `videos`, `publishing_history`): `playlists` (pure-English `title`, `description`, `youtube_playlist_id`, per-playlist `privacy_status`, `status`), `videos` (`playlist_id NOT NULL`, unique active `topic_key`, `youtube_title`, `summary`, `research_sources_json`, `youtube_video_id`, `duration_sec`, `file_bytes`, `kinocut_score`, `static_fraction`, `tts_billed_chars`, `published_at`, `video_url`, `cdn_thumbnail_exempt`, plus `'UPLOADED'` checkpoint state), and `publishing_history` (`video_id` FK audit log with `youtube_playlist_id`, CDN telemetry, and upload checkpoint `artifact_sha256` hashes).

### 2.8 YouTube Publishing & OAuth Hardening
- `youtube_client.py` executes a 4-step crash-safe upload sequence: (1) resolve/insert local `playlists` row, (2) `videos.insert` followed immediately by `videos.status = 'UPLOADED'` checkpoint + `VIDEO_UPLOADED` history, (3) `resolve_or_create_playlist` (with `normalize_playlist_title` collision/adoption guard) + unconditional `playlistItems.insert` for 100% of Shorts, and (4) wait until `uploadStatus == "processed"` AND `processingDetails.processingStatus == "succeeded"` before `thumbnails.set`, `sardefault.jpg` CDN parity, and atomic `PUBLISHED` / `PRIVATE_REVIEW` commit + `publishing_history`.
- Live `sardefault.jpg` CDN parity (`HTTP 200`, `1080x1920`, `MAE <= 12.0`, `dhash <= 16`) is mandatory for all standard videos; `cdn_thumbnail_exempt = TRUE` baselines (`Ep 1–2`) remain exempt, and optional local comparison images resolve by convention from `archives/releases/<youtube_video_id>/`.
- `sync_playlists` honors stored per-playlist `privacy_status` (never downgrading live `public` playlists to `private` under `private_review`) and imports untracked English YouTube Studio playlists into PostgreSQL.
- `oauth_refresh.py` implements local loopback + PKCE token refresh; `verify_live_channel_state(..., readonly=True)` uses `scopes=None` so read-only verification works with any valid token scope set.

---

## 3. ElevenLabs Scene Caching & Telemetry

- **Voice & Model:** `eleven_v4`, Viraj (`uuyFQegRan8rpIQCGu9K`), with read-only live subscription diagnostics via `scripts/elevenlabs_engine.py --check-subscription` (`GET /v1/user/subscription`).
- **SHA-256 Scene Caching:** Per-scene source audio is cached as MP3 under `build/cache/audio/` using the authored prompt, voice ID, model ID, and voice settings, and scene prompt telemetry is saved in `build/audio/audio_manifest.json`. Visual, caption, and thumbnail revisions reuse the saved audio manifest and narration offline.

---

## 4. Historical Milestone Benchmarks & Design Evolution

| Milestone | Video ID | Size / Duration | KinoCut (`dark` / `default`) | Static Fraction | Billed Chars | Key Engineering Lesson |
| --- | --- | --- | --- | --- | --- | --- |
| **Legacy Pre-Redesign** | `cd1cc1mhfwg` (Ep 1), `hcKmhzjQkz4` (Ep 2) | `14.5–25.2 MB` | Synthetic / `~90` fake | `62.5%` | `1,018` / `805` | Un-seekable DOM/SVG puppets, broken captions, `sine=` BGM, `404` `sardefault.jpg` |
| **V1 — Dawn Ridge** | Benchmark only | `112.81 MB` / `63.50s` | `88.8` / `57.0` | `3.68%` | Reused Ep 3 | Proved deterministic Canvas2D atmospheric ridges, volumetric sun & bird flocks |
| **Candidate B — Ref-1 Cinema** | `oBcyiPy26rg` (Ep 3) | `36.92 MB` / `63.53s` | `89.4` / `52.7` | `47.24%` | `917` | Proved `HORIZON_Y = 1142` grounding, clean top bar, `2:3` English cover & `sardefault.jpg` CDN parity |
| **Episode 4 — Neelakantha Shiva** | `7PWFV7lQG6U` (Ep 4) | `553.76 MB` / `61.97s` | `94.0` / `59.8` | `0.54%` | `776` | Proved `traceCapsule` anatomy, `2.5D` head turn & `color_balance PASS`; exposed `553 MB` grain bloat & em-dash tokenizer bug |
| **Episode 5 — Nalanda Archive** | `kdTCMC9q7S4` (Ep 5) | `45.65 MiB` (`47.86 MB`) | `93.6` / `>= 55` | `5.87%` | `799` | First full end-to-end production Short on the unified `sutradhar/` + `templates/runtime/` architecture |

---

## 5. Maintainer Tooling, Test Architecture & Repo Layout

### 5.1 Maintainer CLI Summary
Full flag usage and examples live in [SETUP_AND_OPERATIONS.md](./SETUP_AND_OPERATIONS.md). Core maintainer entry points:
- `scripts/db_manager.py`: `--init`, `--context` (Schema v6 JSON), `--create-playlist`, `--repair` (metadata and state reference checks), `--record-published`.
- `scripts/publish_youtube.py`: `--publish` (default), `--verify-only` (read-only audit), `--sync-playlists`, `--update-thumbnail --video-id <ID>`.
- `scripts/elevenlabs_engine.py`: `--check-subscription`, `--voice-info`, `--clear-cache`.

### 5.2 Domain Test Suite (`tests/`)
All tests run in isolated temporary directories with zero live ElevenLabs or YouTube write calls:
- `test_db_models.py`: PostgreSQL Schema v6 initialization, `PlaylistSelection`, `EpisodePlanV2` / `topic_key` validation.
- `test_runtime.py`: Core assets, `templates/core/` ES primitives, all standalone SVG/JS props in Chromium, deterministic `hf-seek`, English `cover_shell`.
- `test_audio_pipeline_v2.py`: Exact authored prompts, `>= 70%` Devanagari validation, `faster-whisper small` + cold-start fallback + RMS alignment, em-dash tokenization, `sound_mixer`.
- `test_render_qa.py`: Runtime mounting, `<= 55 MiB` `render_optimizer`, fail-closed `quality_gate` & end-to-end Chromium/KinoCut checks.
- `test_publishing_v2.py`: Metadata policy, `sardefault.jpg` CDN parity (`cdn_thumbnail_exempt` baseline exemption), normalized playlist collision/adoption, `'UPLOADED'` crash recovery + `artifact_sha256` tamper rejection, privacy-preserving `--sync-playlists`, read-only verify, cross-document consistency.
- Supporting unit/contract suites: `test_config_standardization.py`, `test_db_manager.py`, `test_build_audio.py`, `test_elevenlabs_engine.py`, `test_audio_speed_pacing.py`, `test_render_pipeline.py`, `test_publish_youtube.py`, `test_thumbnail_verifier.py`, `test_sutradhar_oauth_refresh.py`, `test_production_acceptance.py`.
---

## 6. Low-Level Rendering, Audio Sync, DSP & QA Reference

### 6.1 Audio-First Validation & Freeform Composition Mounting
- **Stage 1 (`AudioScriptPlan`):** Validated by `scripts/build_audio.py` before TTS across authored `NarrationSegment`s (`3–30`), `PlaylistSelection`, and pure-English `ThumbnailSpec`.
- **Stage 2 (`build/composition/` + `EpisodePlanV2`):** Author `build/composition/episode.js` (and optionally custom `index.html`, custom props in `build/composition/props/`, or custom `build/composition/thumb/index.html`) anchored to word timestamps in `build/audio/audio_manifest.json`. `storyboard_composer.py` mounts `templates/core/`, `assets/props/*.{svg,js}`, fonts, captions, and mixed audio into `build/composition/` without overwriting agent-authored episode files.
- **Deterministic Seek Contract:** Single paused GSAP timeline (`ease: "none"`, `immediateRender: false`, `lazy: false`) registered via `mountDeterministicRuntime()`, `hf-seek` listener, `mulberry32` PRNG, throttled grain (`<= 0.03` alpha, `6 fps`), zero `Math.random()` / `repeat: -1`.

### 6.2 Captions, DSP Mastering & Deterministic Mix-Hash Caching
- **Centered Captions:** `#captions` (`z-index: 35`, `templates/core/captions.html.jinja2`) uses symmetric `left: 192px; right: 192px;` (`[192..888]`, width `696px`, center `540.0px`, `rect.bottom <= 1395px`, `max_window_words = 4`, `Noto Sans Devanagari` `46px` weight `800`).
- **Flattened Mixer Schedule & Caching:** `storyboard_composer.py` resolves `bgm_cues` (`1..3` acts) and `sfx_events` (or segment transitions/cues) to exact float seconds. `sound_mixer.py` computes `compute_audio_mix_hash()` (SHA-256 over narration WAV + BGM/SFX file hashes + schedules + `audio_mastering` config) and writes a `.mix_cache.json` sidecar so `preview_frames.py` and `render_and_qa.py` never repeat FFmpeg mastering passes on unchanged audio.
- **Broadcast Mastering Constants:** `48,000 Hz` 24-bit stereo WAV, `6.5:1` sidechain ducking (`threshold: 0.03`, `attack_ms: 20`, `release_ms: 500`), single 2-pass `loudnorm` (`-14.0 ± 0.5 LUFS`, `-2.2 dBTP` WAV headroom yielding AAC MP4 `<= -1.5 dBTP`), and quiet `0.7s` outro tail (`<= -16.0 dBFS`).

### 6.3 Fail-Closed QA Gates (`config.yaml` `qa:`)
- `quality_gate.py` reads thresholds from `cfg["qa"]` (`kinocut_dark_min_score: 88`, `kinocut_default_min_score: 55`, `max_static_fraction: 0.15`, `max_static_shot_sec: 5.0`), wires `cfg["video"]["render_quality"]` to `render_optimizer.py`, and enforces:
  1. Horizontal caption centering (`abs(center_x - width / 2) <= 2.0px`), `right <= 888px`, `bottom <= 1395px`.
  2. Zero narrator lip-sync (`validate_narrator_lip_sync`, when character metadata is declared).
  3. Motion continuity (`static_fraction <= 0.15`, `verify_per_scene_motion_and_grid`, plus `validate_shot_pacing` when shot metadata is declared).
  4. Audio mix contract (`validate_audio_mix_contract`: `1 <= bgm_acts <= 3`, `dropped_sfx == 0`).
  5. Shot-aligned 15-frame preview/QA grids (`select_storyboard_timestamps`) and separate `build/preview/preview_qa_report.json` vs `build/output/qa_report.json`.
