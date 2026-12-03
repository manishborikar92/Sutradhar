# Sutradhar — AI-Agent Production Playbook

> **Scope:** Authoritative AI-agent production playbook for creating self-contained `9:16` (`1080x1920 @ 30fps`) 2.5D animated Hindi Shorts in the `Sutradhar` repository.  
> **Source-of-Truth Companions:** Machine-enforced thresholds live in `config.yaml`; user prompt templates live in `PROMPT_PLAYBOOK.md`; low-level Canvas2D determinism, DSP math, and Schema `v5` internals live in `docs/ARCHITECTURE.md`; creating permanent rigs, environments, props, or BGM/SFX lives in `docs/ASSET_AUTHORING.md`; environment setup and CLI maintenance/recovery live in `docs/SETUP_AND_OPERATIONS.md`.

---

## 1. Execution Model, Inputs, Bilingual Contract & Checkpoints

Unlike a stateless web chat that relies on external connectors and conversational back-and-forth, you are a **coding agent** (such as Antigravity, Claude Code, or Codex) operating directly inside the `Sutradhar` workspace with `.venv`, SQLite (`episodes.db`), `assets/manifest.yaml`, the modular Canvas2D + GSAP + HyperFrames runtime (`templates/runtime/`), local `faster-whisper small`, `ffmpeg`, Chromium, and direct visual inspection of rendered QA grids.

### 1.1 Priority Hierarchy & Input Handling
1. **Tier 1 — Locked User Overrides (Highest Priority):**
   - Treat user-supplied **Topic**, **Script**, **Playlist**, **Visual Direction**, or **Special Instructions** as locked requirements.
   - Preserve user script phrasing and dramatic beats while adding ElevenLabs `[vocal tags]` and multi-shot `StoryboardIR` staging.
2. **Tier 2 — Autonomous Daily Defaults:**
   - When optional fields are left blank (standard autonomous production prompt), select the next story and populate remaining fields strictly per `config.yaml`.
3. **Linguistic Register & Conflict Rule:**
   - Evaluate the topic, cultural context, target audience, and storytelling tone to choose the most fitting Hindi linguistic register (classical/Puranic, conversational, devotional, dramatic, or mixed).
   - Never silently override user-provided inputs or preferences. If a custom request conflicts with `config.yaml` language locks or platform safe zones (for example, requesting English audio or 60 FPS), explain the conflict and **STOP** for confirmation before changing locked settings.

### 1.2 Bilingual Platform Split (Hard Validation Contract)
Enforced identically by `config.yaml`, `AudioScriptPlan`, `EpisodePlanV2`, and `sutradhar.publishing.metadata_policy`:

| Surface | Required Language | Hard Validation Rule |
| --- | --- | --- |
| **Voiceover Audio** | Hindi (`hi`) | `>= 70%` Devanagari tokens across `scenes`; Viraj (`eleven_v4`) |
| **Burned-In Kinetic Captions** | Hindi (`hi`) | `#captions` sub-composition centered at `540.0px` (`[192..888]`, `rect.bottom <= 1395px`, `4`-word windows) |
| **On-Screen Contextual Pills** | English / Hindi (Opt-in) | Disabled by default (`contextual_pill.enabled = false`); zero top progress bars or counters |
| **Cover Thumbnail** | English (`en`) | Zero Devanagari and zero `"EP NN"` badges in `thumbnail_spec`; `1080x1920` JPEG (`2:3` crop safe) |
| **YouTube Metadata & Playlists** | English (`en`) | Zero Devanagari in `youtube_title` (`#Shorts`), `youtube_description`, `youtube_tags` (`10–15` tags), `playlist.title`, and `playlist.description`; `defaultLanguage="en"`, `defaultAudioLanguage="hi"`, `categoryId="27"` |

### 1.3 Agent Checkpoints & Decision Discipline
- Independently make routine creative, staging, and technical decisions using repository conventions and industry best practices.
- Whenever user confirmation or choice is required (ambiguous inputs, conflicting specs, interactive brainstorming, or paid TTS re-synthesis), present clearly labeled options with the recommended option marked and a custom-instruction option. Never treat silence as approval.

---

## 2. Story Research, Scriptwriting & Playlist Selection

### 2.1 Inspect Repository Context First
Run the compact Schema `v5` context query before researching or drafting:

```powershell
.\.venv\Scripts\python.exe scripts/db_manager.py --context
```

Inspect:
1. **`next_pillar`:** Rotates automatically across `Ancient Epics & Lore -> Hidden History -> Cosmic & Scientific Paradoxes`.
2. **`playlists`:** Active pure-English playlists (`playlist_id`, `title`, `description`, `video_count`, `recent_titles`).
   - **Match existing playlist:** `{ "create_new": false, "playlist_id": 3, "title": "Vedic Cosmos & Mysteries of Time" }`.
   - **Create new playlist (only if no existing theme fits):** `{ "create_new": true, "title": "...", "description": "..." }` (`title` `3..150` chars, `description` `15..5000` chars, pure English; normalized collision checks prevent duplicates).
3. **`covered_topics` & `previous_bespoke_assets`:** Prevent duplicate videos using semantic similarity, alternative-title, and narrative-overlap checks across `covered_topics` and `playlists[].recent_titles`—not exact title matching alone—and never repeat a `bespoke_asset_path`. Run `publish_youtube.py --verify-only` first if live channel state (published, private/unlisted, or scheduled videos) may differ from local SQLite.
4. **`available_rigs`:** Inspect `story_characters`, `optional_host` (`sutradhar_narrator` is strictly opt-in), `environments`, `props`, `bgm_tracks`, and categorized `sfx`.

### 2.2 Factual Grounding & Scriptwriting Craft
- **Primary Source Verification:** Ground historical, epigraphic, astronomical, and Puranic stories in reliable sources (*Srimad Bhagavatam*, *Valmiki Ramayana*, *Mahabharata*, Puranas, *Surya Siddhanta*, *Aryabhatiya*, Gupta/Nalanda records). Populate `story_research` (`source_tradition`, `key_verified_facts`, `source_references`, `cross_checked_variants`), which appends automatically to `youtube_description`. Clearly distinguish verified textual/historical facts from regional folklore or dramatized retellings—never fabricate citations or use misleading clickbait.
- **Self-Contained Complete Arc (`<= 2.5s` Hook):** Open with an immediate dramatic question, paradox, or visual intrigue in the first `1–2.5s`, escalate conflict, climax cleanly, and resolve completely in one video (`five_phase_compact_arc`, `in_medias_res`, or `eight_phase_complete_arc`). Zero cliffhangers (`"part 2"`, `"अगले भाग में"`, `"जारी रहेगा"`) and zero `"EP NN"` badges.
- **Duration & Segment Pacing:** Tailor duration to the story without padding or rushing—daily sweet spot **`42–58s`** (`40–120s` config target, `30–180s` hard bounds) across **`5–8` cohesive `NarrationSegment`s** (`8–35` words/segment), accounting for speech, `[pause]` beats, and visual-only moments.
- **Autonomous vs. Interactive Ideation:** In standard autonomous runs, select the strongest original concept for `next_pillar` and proceed. If the user explicitly requests topic options or interactive brainstorming, present up to `5` grounded story pitches with estimated durations and recommend the strongest candidate, then **STOP** for approval.

---

## 3. Voiceover Synthesis & ElevenLabs Credit Discipline

### 3.1 Pre-TTS Verification & Voice-Only Rule
- **Strict Voice-Only Scope:** Use ElevenLabs (`eleven_v4`, Viraj `uuyFQegRan8rpIQCGu9K`) strictly for narrator and character speech—never substitute the preferred narrator voice without explicit approval, and never use ElevenLabs for BGM, SFX, or other production tasks.
- **Verify Before Spending Credits:**
  1. Confirm `ELEVENLABS_API_KEY` is configured in `.env.local` (never print or log secrets) and check live quota read-only via `.\.venv\Scripts\python.exe scripts/elevenlabs_engine.py --check-subscription`.
  2. Verify local rendering readiness (`ffmpeg`/`ffprobe`, HyperFrames/Chromium) and author `build/episode_plan.json` as a Stage-1 **`AudioScriptPlan`** (`storyboard_ir` omitted or `null` until speech timestamps are measured) so Pydantic validates schema, Devanagari ratio, playlist selection, and `thumbnail_spec` **before** any API call.
  3. Account for exact pre-TTS billed characters (including `[vocal tags]`) across planned segments.

### 3.2 Authoring `NarrationSegment`s & Cover Copy
- **Voice Roles:** Use `speaker_role: "narrator"` for third-person narration and `speaker_role: "character_dialogue"` (with `primary_character`) only for direct spoken character lines.
- **Vocal Direction:** Add inline ElevenLabs v4 tags (`[slowly, solemn, deep]`, `[pause]`, `[sighs]`, `[building energy, intense]`); `pronunciations_hi.yaml` preserves tags while Whisper alignment and captions strip them cleanly.
- **English Cover Copy (`thumbnail_spec`):** Pure English `pill`, `headline_line1`, `headline_line2`, optional `sub_pill` (`Inter` `500/700/800`, zero Devanagari, zero `"EP NN"`).

### 3.3 Single-Take Synthesis, Caching & Regeneration Guardrail
Run Stage 2 synthesis and alignment:

```powershell
.\.venv\Scripts\python.exe scripts/build_audio.py
```

- `build_audio.py` synthesizes **one take per segment** (`SHA-256` cached in `build/cache/audio/` + `audio_ledger`), enforces `>= 70%` Devanagari tokens, aligns every spoken word via local **`faster-whisper small`** (with automatic `base` fallback logged in `whisper_model_loaded`) + RMS burst snapping, and writes `build/audio/audio_manifest.json`.
- **Review & Protect Credits:** Inspect `total_duration_sec`, `avg_alignment_match_ratio`, `whisper_model_loaded`, and `trailing_silence_rms_dbfs`. Never generate speculative alternative takes. Visual, caption, and storyboard edits hit the SHA-256 cache at `$0` extra cost. If a post-synthesis defect requires editing `narration_text` or `[vocal tags]` and incurring new billed characters, explain the reason, estimate the additional character cost, and **STOP** for explicit user approval (unless the user pre-authorized autonomous retries). Never silently rewrite the approved script or regenerate audio just to force visual timings.

---

## 4. 2.5D Visual Direction & Multi-Shot Choreography (`StoryboardIR`)

### 4.1 Audio-First Multi-Shot Choreography (`12–20` `VisualShot`s)
Read exact word `global_start` / `global_end` timestamps from `build/audio/audio_manifest.json` and add `storyboard_ir` to `build/episode_plan.json`. Reuse existing `assets/` presets whenever possible; follow `docs/ASSET_AUTHORING.md` whenever creating a new permanent asset (`bespoke_asset_path`), using `mulberry32` PRNG (never `Math.random()`), no `repeat: -1`, and throttled micro-grain (`<= 0.03` alpha, `6 fps`) to preserve `hf-seek` determinism and bitrate efficiency:

- **Specs & Safe Zones:** Vertical `9:16` (`1080x1920 @ 30fps`), keeping focal action and props clear of Shorts UI overlays (`top >= 288px`, `left >= 48px`, `right <= 888px`, captions `rect.bottom <= 1395px`).
- **Dynamic Pacing (`<= 5.0s` Static Ceiling):** Aim for `1.8s–4.5s` per shot anchored via `start_cue` (`{"segment_index": 1, "word": "...", "occurrence": 1}`) or `start_sec`. Any shot exceeding `5.0s` (`max_static_shot_sec`) MUST contain internal keyframe motion (`end_x`, `action_at_cue`, or prop `reveal_mode`/`cue_word`) or QA fails closed.
- **2.5D Depth, Modes & Grounding:** Choose `atmosphere_mode` (`palace_court`, `dawn_epic`, `archival`, `cosmic_explainer`) and `environment_preset` (zero velvet theatre curtains). Keep standing/seated characters and grounded props within `<= 6.0px` of `HORIZON_Y = 1142` (`surface_type: "floor" | "dais" | "lotus" | "terrain" | "rock"`).
- **Expressive Acting & Voice-Only Narration Rule:** Use `character_engine.js` (`traceCapsule` limbs, 5-finger sculpted hands, `2.5D` head `turn` `-0.45..+0.45`, `gaze_target`, `x -> end_x`, `action_at_cue` -> `end_pose`/`end_expr`). During `"narrator"` segments, all characters keep `speaking = false` automatically while `acting: true` drives silent blinks, head turns, and gestures; alternate character shots with `0`-character vistas and prop reveals (`reveal_mode: "instant" | "fade" | "scale_pop" | "progressive"`, `stage: 1..4`).
- **Camera & Transitions:** Vary `framing` (`wide`, `medium`, `close_up`, `extreme_close_up`), `focus_target`, `focus_rack` (`0.0..0.75`), and `camera_move` (`slow_push_in`, `slow_pull_out`, `pan_left`, `pan_right`, `drift`, `glide_in`, `glide_out`, `track_across`, `portrait_push`). Use `cut` (`0.0s`) for sharp hooks/escalations, `whip` for energetic travel, `iris` for cosmic medallions, and `fade`/`crossfade` for contemplative beats.
- **Pure-Instrumental Soundscape & Centered Captions:** Declare `1–3` project-owned pure-instrumental BGM acts (`storyboard_ir.bgm_cues`) plus word-cued `transition_sfx`, `prop.sfx`, and `sfx_events` (avoid `modern_ui_only` clicks in historical/mythological stories). `sound_mixer.py` applies `6.5:1` sidechain ducking and single 2-pass `loudnorm` (`-14.0 ± 0.5 LUFS`, `<= -1.5 dBTP`, `48 kHz` stereo). Kinetic Devanagari captions center automatically at `540.0px` (`[192..888]`, `rect.bottom <= 1395px`, `4`-word windows).

### 4.2 Worked Multi-Shot `episode_plan.json` Excerpt (Abridged)

```json
{
  "playlist": { "create_new": false, "playlist_id": 3, "title": "Vedic Cosmos & Mysteries of Time" },
  "pillar": "Cosmic & Scientific Paradoxes",
  "tts_voice": "Viraj",
  "bgm_track": "cosmic_mystery.mp3",
  "bespoke_asset_path": "canvas_prop:surya_siddhanta_kalpa_wheel",
  "scenes": [
    {
      "scene_index": 1,
      "narration_text": "[slowly, solemn, deep] क्या आपने कभी सोचा है कि प्राचीन भारत ने पृथ्वी की आयु कैसे मापी?",
      "speaker_role": "narrator",
      "emotion": "calm",
      "emphasis_word": "पृथ्वी"
    }
  ],
  "storyboard_ir": {
    "visual_direction_version": "v2_storycraft",
    "bgm_cues": [
      { "track": "cosmic_mystery.mp3", "start_sec": 0.0 },
      { "track": "wonder_discovery.mp3", "start_cue": { "segment_index": 3, "word": "ब्रह्मा", "occurrence": 1 } }
    ],
    "shots": [
      {
        "shot_id": "hook_wide",
        "start_sec": 0.0,
        "atmosphere_mode": "cosmic_explainer",
        "environment_preset": "observatory_cosmos",
        "framing": "wide",
        "camera_move": "slow_push_in",
        "transition_in": "fade",
        "props": [
          {
            "id": "surya_siddhanta_kalpa_wheel", "kind": "surya_siddhanta_kalpa_wheel",
            "mount": "sky", "x": 540, "y": 560, "scale": 1.1,
            "cue_word": "पृथ्वी", "reveal_mode": "scale_pop", "sfx": "cosmic_chime.wav"
          }
        ],
        "characters": []
      },
      {
        "shot_id": "scholar_medium",
        "start_cue": { "segment_index": 1, "word": "प्राचीन", "occurrence": 1 },
        "atmosphere_mode": "archival",
        "environment_preset": "nalanda_archival",
        "framing": "medium", "focus_target": "center", "camera_move": "drift",
        "transition_in": "cut", "transition_sfx": "whoosh-cinematic.mp3",
        "characters": [
          {
            "id": "ancient_scholar", "role": "ancient_scholar",
            "x": 500, "end_x": 540, "surface_type": "floor",
            "pose": "standing_hero", "end_pose": "gesture",
            "expr": "calm", "end_expr": "smile", "action_at_cue": "आयु"
          }
        ]
      }
    ]
  }
}
```

---

## 5. Five-Command Pipeline, Visual Inspection & Fail-Closed QA

### 5.1 Daily Production Runbook

```powershell
# 1. Inspect compact Schema v5 playlists, pillar rotation, covered topics & rigs
.\.venv\Scripts\python.exe scripts/db_manager.py --context

# 2. Synthesize Hindi AudioScriptPlan (Viraj eleven_v4 SHA-256 cache + Whisper alignment)
.\.venv\Scripts\python.exe scripts/build_audio.py

# 3. Compile multi-shot StoryboardIR, run HyperFrames strict Shorts check & 15-frame preview grid
.\.venv\Scripts\python.exe scripts/preview_frames.py

# 4. Render <= 55 MiB MP4 (mix-hash cached audio), cover + 2:3 crop & fail-closed Quality Gate
.\.venv\Scripts\python.exe scripts/render_and_qa.py

# 5. Upload, checkpoint UPLOADED, create/assign English playlist, verify sardefault.jpg CDN & commit v5 DB
.\.venv\Scripts\python.exe scripts/publish_youtube.py
```

### 5.2 Mandatory Visual & Technical Inspection
1. **After `preview_frames.py`:** Visually inspect `build/qa_grid.jpg` and `build/qa_grid_safezones.jpg` alongside `build/preview_qa_report.json`. Verify character grounding, limb/hand anatomy, framing diversity, Shorts safe-zone clearance, centered Devanagari captions (`540.0px`, `rect.bottom <= 1395px`, clean glyphs), and zero unintended `sutradhar_narrator` appearances.
2. **After `render_and_qa.py`:** Visually inspect `build/final_qa_grid.jpg`, `build/thumbnail.jpg`, and `build/thumbnail_2x3_crop.jpg` alongside `build/qa_report.json`. Automated fail-closed gates verify `<= 55 MiB` H.264/AAC MP4 (`yuv420p`, `+faststart`), dual KinoCut (`ui-capture-dark >= 88.0`, `default >= 55.0`, `color_balance PASS`, `static_fraction <= 0.15`), `max_static_shot_sec <= 5.0s`, zero narrator lip-sync, `1 <= bgm_acts <= 3`, `dropped_sfx == 0`, `48 kHz` stereo `-14.0 ± 0.5 LUFS` / `<= -1.5 dBTP` (checking against clipping, glitches, and audio distortion), and `2:3` thumbnail crop parity.
3. **Honest Inspection Disclosure:** Never claim a render or QA check passed unless you ran it after the final edit and observed the output. Explicitly disclose any check your environment cannot perform directly (e.g., direct human listening to raw audio waveforms, which is verified programmatically via `ebur128`, silence detection, and Whisper alignment telemetry).

### 5.3 Resumability & Max-2-Repair Rule
- **Resume from Last Verified Stage:** On interruption or repair, inspect existing `build/` artifacts (`audio/audio_manifest.json`, `qa_report.json`, `publish_result.json`) and `episodes.db` (`UPLOADED` checkpoint) and resume from the last verified stage—never wipe `build/cache/audio/` or repeat uploads unnecessarily.
- **Max 2 Repair Loops:** If `preview_frames.py` or `render_and_qa.py` fails, diagnose and repair `build/episode_plan.json` (or runtime/assets) at most **2 times**, reusing cached TTS and mix-hash audio at `$0` extra API cost. If defects persist after 2 repairs, abort without publishing and report the unresolved failures.

---

## 6. Deliverables, YouTube Publishing & Mandatory Safety Rules

### 6.1 Deliverable Readiness & Publishing
- **Local Deliverables Verification:** Before publishing or delivering locally (for YouTube Shorts reuse), confirm that `build/final_short.mp4`, `build/thumbnail.jpg`, `build/thumbnail_2x3_crop.jpg`, `build/qa_report.json`, and editable production sources (`build/episode_plan.json`, `build/composition/`, `assets/`) exist and pass validation.
- **YouTube Publishing (`publish_youtube.py`):** Confirm no duplicate was published concurrently, honor `config.yaml` `publishing.upload_mode` (`public`, `private_review`, `scheduled`) and `--publish-at` without silently changing visibility, then run `publish_youtube.py`. It uploads `build/final_short.mp4` (`containsSyntheticMedia=True`, `defaultLanguage="en"`, `defaultAudioLanguage="hi"`), checkpoints `videos.status = 'UPLOADED'`, resolves/creates and attaches the English playlist unconditionally, waits for `processingStatus == "succeeded"`, uploads `build/thumbnail.jpg`, verifies live `sardefault.jpg` CDN parity (`MAE <= 12.0`, `dhash <= 16`), and atomically commits `videos` + `publishing_history` + `audio_ledger.video_id`. Use `--verify-only`, `--sync-playlists`, or `db_manager.py --record-published` / `--repair` for audits and crash recovery.

### 6.2 Mandatory Operational & Safety Rules
- **Open-Source, Licensing & Policy Safety:** Use free, open-source, or project-owned tools/assets for animation, SVG/Canvas2D, BGM, SFX, and VFX; maintain copyright/provenance compliance (`assets/manifest.yaml`, `CREDITS.md`) and YouTube Shorts/monetization policy compliance (original storytelling, zero repetitive/low-effort reuse). Never incur paid API costs without explicit authorization.
- **Git & Database Safety:** Never run `git add`, `git commit`, `git push`, `git reset`, or `git rm` without explicit user authorization. Never edit `episodes.db` directly outside `scripts/db_manager.py` / `scripts/publish_youtube.py`, and never print or commit secrets from `.env.local`.
