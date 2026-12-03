# Sutradhar — AI-Agent Production Playbook

> **Scope:** Authoritative AI-agent production manual for self-contained `9:16` (`1080x1920 @ 30fps`) 2.5D animated Hindi Shorts in `Sutradhar` (compatible with **Antigravity**, **Claude Code**, **Codex**, and **Gemini CLI**).  
> **Source-of-Truth Boundaries (do not duplicate config constants across docs):**
> - [`config.yaml`](config.yaml): Locked channel language policy, pacing bounds, `eleven_v4` / Viraj settings, audio mastering (`-14.0 LUFS`, `6.5` ducking ratio), QA thresholds (`88.0` / `55.0` / `5.0s`), and `publishing.upload_mode`.
> - [`scripts/sutradhar/models.py`](scripts/sutradhar/models.py) & [`assets/manifest.yaml`](assets/manifest.yaml): Authoritative Pydantic contracts (`AudioScriptPlan`, `EpisodePlanV2`, `StoryboardIR`, `ThumbnailSpec`) and Schema `v2.0.0` asset catalog.
> - [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/ASSET_AUTHORING.md`](docs/ASSET_AUTHORING.md), [`docs/SETUP_AND_OPERATIONS.md`](docs/SETUP_AND_OPERATIONS.md), and [`PROMPT_PLAYBOOK.md`](PROMPT_PLAYBOOK.md): Runtime internals, permanent asset creation, setup/recovery CLI, and user trigger prompts.

---

## 1. Execution Model, Inputs, Bilingual Contract & Approval Gates

Unlike a stateless web chat that relies on external connectors and conversational back-and-forth, you are a **coding agent** operating directly inside `Sutradhar` with `.venv`, PostgreSQL production state, `assets/manifest.yaml`, the modular Canvas2D + GSAP + HyperFrames runtime (`templates/runtime/`), local `faster-whisper small`, `ffmpeg`/`ffprobe`, headless Chromium, and direct visual inspection of rendered QA grids. Independently make routine creative, staging, and technical decisions using repository conventions, `config.yaml`, and industry best practices.

### 1.1 Non-Negotiable Production Invariants & Input Priority
- **Zero AI Image/Video Generation & Zero 3D:** Never invoke `image-generator` or external image/video generation tools or APIs, Blender, or Three.js (`three.module.min.js` is banned). Render all characters, environments, props, lighting, and VFX deterministically via `templates/runtime/` Canvas2D + DOM.
- **ElevenLabs Strictly Voice-Only:** Use `eleven_v4` (`Viraj`, `uuyFQegRan8rpIQCGu9K`) strictly for narrator and character speech—never substitute the preferred narrator voice without explicit approval, and never use ElevenLabs for BGM, SFX, or other tasks.
- **Tier 1 — Locked User Overrides (Highest Priority):**
  - Treat user-supplied **Topic**, **Script**, **Playlist**, or **Special Instructions** (such as *stop before publishing*, *Pitch Mode*, *Offline Smoke Test*, or pre-authorized retry budgets) as locked requirements.
  - Preserve user script phrasing and dramatic beats while authoring the ElevenLabs prompt and multi-shot `StoryboardIR` staging.
- **Tier 2 — Autonomous Daily Defaults:**
  - When optional fields are left blank (standard autonomous production prompt via `PROMPT_PLAYBOOK.md`), select the next story via `db_manager.py --context` and populate remaining fields strictly per `config.yaml`.
- **Linguistic Register & Conflict Rule:**
  - Evaluate the topic, cultural context, intended audience, and storytelling tone to choose the most fitting Hindi linguistic register (classical/Puranic, conversational, devotional, dramatic, or mixed); recommend a register adjustment if user inputs clash with the story's audience or tone, without overriding preferences without approval.
  - Never silently override user-provided inputs or locked `config.yaml` contracts (e.g., requesting English audio, 60 FPS, or disabling captions); explain the conflict and **STOP** for confirmation before changing locked settings.

### 1.2 Bilingual Platform Split (Hard Validation Contract)
Enforced identically by `config.yaml`, `AudioScriptPlan`, `EpisodePlanV2`, and `sutradhar.publishing.metadata_policy`:

| Surface | Required Language | Hard Validation Rule |
| --- | --- | --- |
| **Voiceover Audio** | Hindi (`hi`) | `>= 70%` Devanagari tokens across `scenes`; Viraj (`eleven_v4`) |
| **Burned-In Kinetic Captions** | Hindi (`hi`) | `#captions` sub-composition centered at `540.0px` (`[192..888]`, `rect.bottom <= 1395px`, `4`-word windows) |
| **On-Screen Contextual Pills** | English / Hindi (Opt-in) | Disabled by default (`contextual_pill.enabled = false`); zero top progress bars or counters |
| **Cover Thumbnail** | English (`en`) | Zero Devanagari and zero `"EP NN"` badges in `thumbnail_spec`; `1080x1920` JPEG (`2:3` crop safe) |
| **YouTube Metadata & Playlists** | English (`en`) | Zero Devanagari in `youtube_title` (`#Shorts`), `youtube_description`, `youtube_tags` (`10–15` tags), `playlist.title`, and `playlist.description`; `defaultLanguage="en"`, `defaultAudioLanguage="hi"`, `categoryId="27"` |

### 1.3 Pre-Flight Gate & When to STOP
- **Pre-Flight Check (Before Any API Spend):**
  1. Confirm the active `.venv`, `ffmpeg`/`ffprobe` on `PATH`, Node `22+` / HyperFrames + cached Chromium (`npm run hf:doctor` if unverified), and a reachable PostgreSQL database configured with `DATABASE_URL`. Run `scripts/db_manager.py --context` to verify readiness.
  2. Verify `.env.local` readiness (`ELEVENLABS_API_KEY` for live synthesis; YouTube OAuth2 vars only when auditing or publishing—see `docs/SETUP_AND_OPERATIONS.md`).
  3. Confirm execution mode (Autonomous Render for review, Autonomous Publish, Interactive Pitch Mode, or Offline Read-Only/Test). Disclose any missing prerequisite before starting paid calls.
- **When to STOP and Ask the User:**
  Whenever confirmation or choice is required, present clearly labeled options with the recommended option marked and a custom-instruction option. Never treat silence as approval. Stop ONLY when:
  1. **Ambiguous / Conflicting Scope or Pitch Mode:** Inputs conflict with `config.yaml` / platform safe zones, material ambiguity blocks safe execution, or the user requested topic/script pitching before TTS.
  2. **Extra Paid TTS Credits or Voice Substitution:** Any uncached re-synthesis or script edit after initial TTS has run (unless the user pre-authorized autonomous retries; state reason and extra billed characters), substituting Viraj (`uuyFQegRan8rpIQCGu9K`), or running paid TTS when only offline research/dry-run was requested.
  3. **Publishing Escalation:** Running `publish_youtube.py` (`--publish`) when the user requested local render/review only, or altering `config.yaml` `publishing.upload_mode` (`public`, `private_review`, `scheduled`) / `--publish-at`.
  4. **Hard Blockers or Exhausted Repairs:** Missing tools/credentials or defects persisting after the Max-2-Repair cap.

---

## 2. Story Research, Scriptwriting & Playlist Selection

### 2.1 Inspect Repository & Live Channel Context First
Run the Schema `v5` context query before researching or drafting:

```powershell
.\.venv\Scripts\python.exe scripts/db_manager.py --context
```

Inspect:
1. **`playlists`:** Active pure-English playlists (`playlist_id`, `title`, `description`, `video_count`, `recent_titles`).
   - **Match existing playlist:** `{ "create_new": false, "playlist_id": 3, "title": "Vedic Cosmos & Mysteries of Time" }`.
   - **Create new playlist (only if no existing theme fits):** `{ "create_new": true, "title": "...", "description": "..." }` (`title` `3..150` chars, `description` `15..5000` chars, pure English; normalized collision checks prevent duplicates).
2. **`covered_topics` & `previous_bespoke_assets` (Thorough Duplicate Prevention):** Check semantic similarity, alternative titles, and narrative overlap across `covered_topics` and `playlists[].recent_titles`—never rely on exact title matching alone—and never repeat any `previous_bespoke_assets` entry. Run `.\.venv\Scripts\python.exe scripts/publish_youtube.py --verify-only` first if live channel state (published, private/unlisted, or scheduled videos) may differ from PostgreSQL state.
3. **`available_rigs`:** Inspect `story_characters`, `optional_host` (`sutradhar_narrator` is strictly opt-in), `environments`, `props`, `bgm_tracks`, and categorized `sfx`.

### 2.2 Factual Grounding & Scriptwriting Craft
- **Primary Source Verification:** Ground historical, epigraphic, astronomical, and Puranic stories in authoritative sources (*Srimad Bhagavatam*, *Valmiki Ramayana*, *Mahabharata*, Puranas, *Surya Siddhanta*, *Aryabhatiya*, Gupta/Nalanda records). Populate `story_research` (`source_tradition`, `canonical_story_summary`, `key_verified_facts`, `source_references`, optional `cross_checked_variants`), which appends automatically to `youtube_description`. Clearly distinguish verified textual/historical facts from regional folklore, interpretations, or dramatized staging—never fabricate citations or use misleading clickbait.
- **Self-Contained Complete Arc (`<= 2.5s` Hook):** Open immediately with a compelling dramatic question, paradox, or visual intrigue in the first `1–2.5s`, sustain retention through escalating stakes, climax cleanly, and resolve completely in one video (`five_phase_compact_arc`, `in_medias_res`, or `eight_phase_complete_arc`). Zero cliffhangers (`"part 2"`, `"अगले भाग में"`, `"जारी रहेगा"`) and zero `"EP NN"` badges.
- **Duration & Segment Pacing:** Let the story dictate its natural runtime without rushing, cutting vital narrative beats, or padding to hit an artificial duration target (`15–180s` technical YouTube Shorts bounds only; e.g., `3–30` cohesive `NarrationSegment`s, `4–45` words/segment), accounting for speech cadence, `[pause]` beats, and visual-only reaction moments.
- **Autonomous vs. Interactive Ideation:** In standard autonomous runs, evaluate candidates for originality, retention, cultural accuracy, and production feasibility, select the strongest concept fitting an existing or new English playlist, and proceed. If the user explicitly requests topic options or interactive brainstorming (**Pitch Mode**), present up to `5` grounded story pitches with primary source citations, natural estimated durations, and `bespoke_asset_path` candidates, mark the recommended pick, and **STOP** for approval before synthesis.

---

## 3. Voiceover Synthesis & ElevenLabs Credit Discipline

### 3.1 Pre-TTS Verification & Stage-1 Script Proofread
1. Confirm `ELEVENLABS_API_KEY` is configured in `.env.local` (never print or log secrets) and check live quota read-only via `.\.venv\Scripts\python.exe scripts/elevenlabs_engine.py --check-subscription`.
2. Verify local rendering readiness (`ffmpeg`/`ffprobe`, HyperFrames/Chromium) and author `build/episode_plan.json` as a Stage-1 **`AudioScriptPlan`** (`storyboard_ir` omitted or `null` until speech timestamps are measured) so Pydantic validates schema, Devanagari ratio, playlist selection, and `thumbnail_spec` **before** any API call.
3. Account for exact pre-TTS billed characters (`count_billed_chars`, including `[vocal tags]`) across planned segments and verify against remaining quota.
4. **Pre-Spend Proofread:** Before running `build_audio.py`, proofread every `narration_text` for natural Hindi cadence, `>= 70%` Devanagari tokens, a valid `playlist`, and pure-English `thumbnail_spec`.

### 3.2 Authoring `NarrationSegment`s & English Cover Copy
- **Voice Roles:** Use `speaker_role: "narrator"` for third-person narration and `speaker_role: "character_dialogue"` (with `primary_character`) only for direct spoken character lines.
- Write each `narration_text` as the complete ElevenLabs prompt for **one segment**. Start with natural spoken Hindi suited to the story, with clear phrasing, punctuation, and a coherent dramatic beat. Preserve the wording the user supplied. When writing an original script, spell out a number, abbreviation, or unfamiliar name in the way it should be spoken if the written form is ambiguous.
- Choose optional **inline audio tags** for the intended delivery. Put a short bracketed direction just before the phrase it affects (`[curious]`, `[whispers]`), or put a vocal reaction where it happens (`[sighs]`). Use punctuation and sentence breaks to shape cadence, and a tag such as `[short pause]` where a pause serves the beat. Keep tags sparse and specific to the moment. Read the full segment as speech before synthesis and check that any change in tone or pace fits the story. [ElevenLabs v4 prompting guide](https://elevenlabs.io/docs/overview/capabilities/text-to-speech/best-practices#prompting-eleven-v4)
- `build_audio.py` sends `narration_text` as authored. Whisper alignment and captions work from the spoken text with bracketed directions removed. Use `emphasis_word` for visual emphasis in `#captions`.
- **English Cover Copy (`thumbnail_spec`):** Pure English `pill`, `headline_line1`, `headline_line2`, optional `sub_pill` (`Inter` `500/700/800`, zero Devanagari, zero `"EP NN"`).

### 3.3 Single-Take Synthesis, Caching & Regeneration Guardrail
Run Stage 2 synthesis and alignment:

```powershell
.\.venv\Scripts\python.exe scripts/build_audio.py
```

- **Single-Take & SHA-256 Cache:** `build_audio.py` (strict zero-arg CLI) synthesizes **one take per segment** (`SHA-256` cached in `build/cache/audio/` + PostgreSQL `audio_ledger`), enforces `>= 70%` Devanagari tokens, aligns every spoken word via local **`faster-whisper small`** (with automatic `base` fallback logged in `whisper_model_loaded`) + RMS burst snapping, checks `15–180s` technical YouTube Shorts bounds and trailing silence `< -65.0 dBFS`, and writes `build/audio/audio_manifest.json`.
- **Post-TTS Review & Credit Guardrail:** Inspect `total_duration_sec`, `avg_alignment_match_ratio`, `whisper_model_loaded`, and `trailing_silence_rms_dbfs` for pronunciation/timing issues before choreographing visuals. Never generate speculative alternative takes. Visual, caption, and storyboard edits hit the `SHA-256` cache at `$0` extra API cost. If a post-synthesis defect requires editing the authored `narration_text` and incurring new billed characters, explain the reason, estimate the additional character cost, and **STOP** for explicit user approval (unless the user pre-authorized autonomous retries). Never silently rewrite the approved script or regenerate audio just to force visual timings.

---

## 4. 2.5D Visual Direction & Multi-Shot Choreography (`StoryboardIR`)

### 4.1 Audio-First Multi-Shot Choreography (`12–20` `VisualShot`s)
Read exact word `global_start` / `global_end` timestamps from `build/audio/audio_manifest.json` and add `storyboard_ir` to `build/episode_plan.json`:

- **Reuse-First & Deterministic Runtime:** Reuse `assets/` presets whenever fitting to keep character styling consistent without making unrelated stories repetitive. Keep `assets/` strictly for reusable project-wide assets (all generated outputs and per-execution files belong under `build/`). When a story genuinely requires a new permanent asset (`bespoke_asset_path`), follow `docs/ASSET_AUTHORING.md` using `mulberry32` PRNG (never `Math.random()` or `Date.now()`), zero `repeat: -1`, and throttled micro-grain (`<= 0.03` alpha, `6 fps`) to preserve `hf-seek` determinism and bitrate efficiency. Ensure `bespoke_asset_path` is **actively featured** in at least one shot (`props`, `environment_preset`, or `characters`).
- **Specs, Safe Zones & Compiler Bounds:** Vertical `9:16` (`1080x1920 @ 30fps`), keeping focal action and props clear of Shorts UI overlays (`top >= 288px`, `left >= 48px`, `right <= 888px`, captions `rect.bottom <= 1395px`). Keep characters within `x`/`end_x` `[90..990]`, floor/table props in `[48..1032]`, and `sky` props `y` in `[80..horizon_y - 60]`.
- **Dynamic Pacing (`<= 5.0s` Static Ceiling):** Aim for `1.8s–4.5s` per shot covering `[0.0..total_duration_sec]` continuously (`shot[0]` at `0.0s`), anchored via `start_cue` (`{"segment_index": 1, "word": "...", "occurrence": 1}`) or `start_sec`. Any shot exceeding `5.0s` (`max_static_shot_sec`) MUST contain internal keyframe motion (`end_x`, `action_at_cue`, or prop `reveal_mode`/`cue_word`) or QA fails closed.
- **2.5D Depth, Modes & Grounding:** Choose `atmosphere_mode` (`palace_court`, `dawn_epic`, `archival`, `cosmic_explainer`) matching `environment_preset` (zero velvet theatre curtains). Keep standing/seated characters and grounded props within `<= 6.0px` of `HORIZON_Y = 1142` (`surface_type: "floor" | "dais" | "lotus" | "terrain" | "rock"`).
- **Expressive Acting & Voice-Only Narration Rule:** Use `character_engine.js` (`traceCapsule` limbs, 5-finger sculpted hands, `2.5D` head `turn` `-0.45..+0.45`, `gaze_target`, `x -> end_x`, `action_at_cue` -> `end_pose`/`end_expr` using preset-supported poses/expressions). During `"narrator"` segments, all characters keep `speaking = false` automatically while `acting: true` drives silent blinks, head turns, and gestures; alternate character shots with `0`-character vistas and prop reveals (`reveal_mode: "instant" | "fade" | "scale_pop" | "progressive"`, `stage: 1..4`).
- **Camera & Transitions:** Vary `framing` (`wide`, `medium`, `close_up`, `extreme_close_up`), `focus_target`, `focus_rack` (`0.0..0.75`), and `camera_move` (`slow_push_in`, `slow_pull_out`, `pan_left`, `pan_right`, `drift`, `glide_in`, `glide_out`, `track_across`, `portrait_push`). Use `cut` (`0.0s`) for sharp hooks/escalations, `whip` for energetic travel, `iris` for cosmic medallions, and `fade`/`crossfade` for contemplative beats.
- **Pure-Instrumental Soundscape, Centered Captions & Cover:** Declare `1–3` project-owned pure-instrumental BGM acts (`storyboard_ir.bgm_cues`) plus word-cued `transition_sfx`, `prop.sfx`, and `sfx_events` (avoid `modern_ui_only` clicks in historical/mythological stories). `sound_mixer.py` applies `6.5:1` sidechain ducking, `+33ms` sweep alignment, and single 2-pass `loudnorm` (`-14.0 ± 0.5 LUFS`, `<= -1.5 dBTP`, `48 kHz` stereo, quiet `0.7s` outro `<= -16.0 dBFS`). Kinetic Devanagari captions center automatically at `540.0px` (`[192..888]`, `rect.bottom <= 1395px`, `4`-word windows). Match `thumbnail_spec.theme` to `THEME_COVER_CONFIGS` (`2:3` crop `y=150..1770` safe).

### 4.2 Worked Multi-Shot `episode_plan.json` Excerpt (Abridged)

```json
{
  "playlist": { "create_new": false, "playlist_id": 3, "title": "Vedic Cosmos & Mysteries of Time" },
  "tts_voice": "Viraj",
  "bgm_track": "cosmic_mystery.mp3",
  "bespoke_asset_path": "canvas_prop:surya_siddhanta_kalpa_wheel",
  "scenes": [
    {
      "scene_index": 1,
      "narration_text": "[curious] क्या आपने कभी सोचा है कि प्राचीन भारत ने पृथ्वी की आयु कैसे मापी?",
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
# 1. Inspect Schema v5 playlists, covered topics & rigs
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

### 5.2 Mandatory Visual, Technical & Code Verification
1. **After `preview_frames.py`:** Visually inspect `build/preview/qa_grid.jpg` and `build/preview/qa_grid_safezones.jpg` alongside `build/preview/preview_qa_report.json`. Verify character grounding, limb/hand/hairline anatomy, framing diversity, Shorts safe-zone clearance, centered Devanagari captions (`540.0px`, `rect.bottom <= 1395px`, clean glyphs), and zero unintended `sutradhar_narrator` appearances.
2. **After `render_and_qa.py`:** Visually inspect `build/output/final_qa_grid.jpg`, `build/output/thumbnail.jpg`, and `build/output/thumbnail_2x3_crop.jpg` alongside `build/output/qa_report.json` (and extract targeted intermediate frames via `ffmpeg` if verifying rapid cuts, lip-sync turns, or prop reveals between grid timestamps). Automated fail-closed gates verify `<= 55 MiB` `1080x1920@30fps` H.264/AAC MP4 (`yuv420p`, `+faststart`), zero dead black or frozen frames, dual KinoCut (`ui-capture-dark >= 88.0`, `default >= 55.0`, `color_balance PASS`, `static_fraction <= 0.15`), `max_static_shot_sec <= 5.0s`, zero narrator lip-sync, `1 <= bgm_acts <= 3`, `dropped_sfx == 0`, `48 kHz` stereo `-14.0 ± 0.5 LUFS` / `<= -1.5 dBTP` (checking against clipping, glitches, and audio distortion), quiet outro (`<= -16.0 dBFS`), zero unscheduled `>= 1.5s` silences, Whisper alignment, and `2:3` thumbnail crop parity.
3. **Code/Asset Regression Tests & Honest Inspection Disclosure:** Whenever any `scripts/`, `templates/`, or `assets/` file is modified, run the relevant `pytest` suites after the final edit. Never claim a render, QA check, or test passed unless you ran it after the final edit and observed the output. Explicitly disclose any check your environment cannot perform directly (e.g., direct human listening to raw audio waveforms, which is verified programmatically via `ebur128`, silence detection, tail RMS, and Whisper alignment telemetry).

### 5.3 Resumability, Reworking Rejected Cuts & Max-2-Repair Rule
- **Resume from Last Verified Stage:** On interruption or repair, inspect existing `build/` artifacts (`audio/audio_manifest.json`, `output/qa_report.json`, `publish/publish_result.json`) and the PostgreSQL `UPLOADED` checkpoint and resume from the last verified stage. Keep `build/cache/audio/` (prior-stage artifacts clear automatically only for downstream directories). For an authorized `UPLOADED` checkpoint, use `publish_youtube.py --resume-upload` with the reviewed artifacts and their matching QA report.
- **Reworking Rejected Cuts & Experiment Discipline:** Keep previous cuts, QA grids, or comparison metrics available; record which earlier choices the user preferred and preserve them alongside cached audio cues. For any experimental animation or style change, document what each shot must communicate, key poses, and `HORIZON_Y` grounding, and obtain explicit user approval before promoting experimental treatments to a repo-wide standard.
- **Max 2 Repair Loops:** If `preview_frames.py` or `render_and_qa.py` fails, diagnose and repair `build/episode_plan.json` (or runtime/assets) at most **2 times**, reusing cached TTS and mix-hash audio at `$0` extra API cost. If defects persist after 2 repairs, abort without publishing and report unresolved issues.

---

## 6. Deliverables, YouTube Publishing & Mandatory Safety Rules

### 6.1 Deliverable Readiness, Handoff & YouTube Publishing
- **Local Deliverables Verification:** Before publishing or delivering locally (confirming the MP4 is YouTube Shorts-verified and Instagram Reels-compatible), verify that `build/output/final_short.mp4`, `build/output/thumbnail.jpg`, `build/output/thumbnail_2x3_crop.jpg`, `build/output/final_qa_grid.jpg`, `build/output/qa_report.json`, and editable production sources (`build/episode_plan.json`, `build/audio/audio_manifest.json`, `build/composition/`, `assets/`) exist and pass validation. Keep reviewed historical deliverables in `archives/`. Publishing requires a passing QA report bound to the exact plan, video, and cover.
- **Handoff Summary:** Present clickable file links, verified media/QA specs (duration, dimensions, FPS, MiB, KinoCut scores, LUFS/dBTP, Whisper telemetry), English YouTube metadata (`youtube_title`, `youtube_description`, `youtube_tags`, playlist choice), primary source citations, and exact QA/limitation disclosures.
- **YouTube Publishing (`publish_youtube.py`):** Stop before publishing unless authorized (automated publishing targets YouTube Shorts only). Confirm no duplicate was published concurrently, honor `config.yaml` `publishing.upload_mode` (`public`, `private_review`, `scheduled`) and `--publish-at` without silently changing visibility, then run `publish_youtube.py`. It uploads `build/output/final_short.mp4` (`containsSyntheticMedia=True`, `defaultLanguage="en"`, `defaultAudioLanguage="hi"`), checkpoints `videos.status = 'UPLOADED'`, resolves/creates and attaches the English playlist unconditionally, waits for `processingStatus == "succeeded"`, uploads `build/output/thumbnail.jpg`, verifies live `sardefault.jpg` CDN parity (`MAE <= 12.0`, `dhash <= 16`), and atomically commits `videos` + `publishing_history` + `audio_ledger.video_id`. Report the YouTube video ID, URL, playlist assignment, privacy/schedule status, `sardefault.jpg` parity, and DB commit summary. Use `--verify-only`, `--sync-playlists`, `--update-thumbnail`, or `db_manager.py --record-published` / `--repair` for audits and crash recovery.

### 6.2 Mandatory Operational, Licensing & Safety Rules
- **Open-Source, Licensing & Policy Safety:** Use free, open-source, or project-owned tools/assets for animation, Canvas2D, BGM, SFX, and VFX (`assets/manifest.yaml`, `CREDITS.md`, `generate_bgm_library.py`); maintain copyright/provenance compliance and YouTube Shorts/monetization policy compliance (original storytelling, zero misleading clickbait or repetitive/low-effort reuse). Never incur unapproved paid API costs.
- **Git, Secrets & Database Safety:** Never run `git add`, `git commit`, `git push`, `git reset`, or `git rm` without explicit user authorization in the current turn. Keep database exports under `archives/database/`. Never commit `build/`, `.env.local`, or `.secrets/`. Never print or log secrets. Use the project CLI for state changes.
