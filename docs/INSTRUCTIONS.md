# Sutradhar — AI Video Creator Playbook

> **Primary AI Directive:** Read and follow `docs/INSTRUCTIONS.md` to produce every self-contained Sutradhar YouTube Short (`9:16`, `1080x1920 @ 30fps`).  
> **Architecture Reference:** Low-level GSAP/Canvas2D determinism, FFmpeg DSP math, and Schema v5 internals live in `docs/ARCHITECTURE.md`; creating new rigs, props, or BGM stems lives in `docs/ASSET_AUTHORING.md`.

---

## 1. Priority Hierarchy & Non-Negotiable Principles

1. **Tier 1 — Explicit User Overrides (Highest Priority):**
   - If the user provides a **Topic**, **Script**, **Playlist**, or **Visual Direction**, treat those inputs as locked requirements and fill remaining fields autonomously.
   - Preserve user script phrasing and dramatic beats while adding ElevenLabs `[vocal tags]` and multi-shot `StoryboardIR` staging.
2. **Tier 2 — Six Production Principles:**
   - **Self-Contained Complete Stories:** Every Short opens with a sharp hook (`<= 2.5s`), escalates, climaxes, and resolves cleanly in one video—zero cliffhangers (`"part 2"`, `"अगले भाग में"`, `"जारी रहेगा"`) and zero episode numbers (`"EP 02"`) on thumbnails or plans.
   - **Unconditional Topical Playlist Assignment:** Every Short belongs to an English-titled, well-described YouTube playlist (matched from active playlists or created automatically during publishing).
   - **Audio-First Multi-Shot Choreography:** Synthesize and align ElevenLabs voiceover first (`5–8` cohesive `NarrationSegment`s), then direct `12–20` purposeful `VisualShot`s anchored to aligned word timestamps (`<= 5.0s` static hold ceiling).
   - **Voice-Only Narration by Default:** `sutradhar_narrator` is strictly opt-in; story characters never flap their lips during third-person `"narrator"` voiceover (`speaking = false`), acting silently via gestures, camera framing, and `0`-character vista/prop shots.
   - **Centered Captions & Pure Project-Owned BGM:** Kinetic Hindi captions center symmetrically at `540.0px` (`[192..888]`, `rect.bottom <= 1395px`, `4`-word windows), paired with `1–3` project-owned pure-instrumental BGM stems and synchronized SFX.
   - **Lean 5-Step Linear Workflow:** `db_manager --context` -> `build_audio.py` -> `preview_frames.py` -> `render_and_qa.py` -> `publish_youtube.py`.

---

## 2. Bilingual Platform Split (Hard Validation Contract)

Enforced identically by `config.yaml`, `AudioScriptPlan`, `EpisodePlanV2`, and `sutradhar.publishing.metadata_policy`:

| Surface | Required Language | Hard Validation Rule |
| --- | --- | --- |
| **Voiceover Audio** | Hindi (`hi`) | `>= 70%` Devanagari tokens across `scenes`; Viraj (`eleven_v4`) |
| **Burned-In Kinetic Captions** | Hindi (`hi`) | `#captions` sub-composition centered at `540.0px` (`[192..888]`, `rect.bottom <= 1395px`, `4`-word windows) |
| **On-Screen Contextual Pills** | English / Hindi (Opt-in) | Disabled by default (`contextual_pill.enabled = false`); zero top progress bars or counters |
| **Cover Thumbnail** | English (`en`) | Zero Devanagari and zero `"EP NN"` badges in `thumbnail_spec`; `1080x1920` JPEG (`2:3` crop safe) |
| **YouTube Metadata & Playlists** | English (`en`) | Zero Devanagari in `youtube_title` (`#Shorts`), `youtube_description`, `youtube_tags` (`10–15` tags), `playlist.title`, and `playlist.description`; `defaultLanguage="en"`, `defaultAudioLanguage="hi"`, `categoryId="27"` |

---

## 3. Stage 1 — Topic Research & Topical Playlist Choice

Run the compact Schema `v5` context query first:

```powershell
.\.venv\Scripts\python.exe scripts/db_manager.py --context
```

Inspect:
1. **`next_pillar`:** Rotates automatically across `Ancient Epics & Lore -> Hidden History -> Cosmic & Scientific Paradoxes`.
2. **`playlists`:** Active English playlists with `playlist_id`, `title`, `description`, `video_count`, and `recent_titles`.
   - **Match existing playlist:** `{ "create_new": false, "playlist_id": 3, "title": "Vedic Cosmos & Mysteries of Time" }`.
   - **Create new playlist (only when no existing playlist fits the theme):** `{ "create_new": true, "title": "...", "description": "..." }` (pure English, `title` `3..150` chars, `description` `15..5000` chars). Normalized title collision checks prevent duplicates automatically.
3. **`covered_topics` & `previous_bespoke_assets`:** Never repeat a previously covered topic or `bespoke_asset_path`.
4. **`available_rigs`:** Use `story_characters`, `environments`, `props`, `bgm_tracks`, and categorized `sfx` (`mythology_action`, `transition_reveal`; avoid `modern_ui_only` clicks in historical/mythological stories). Keep `optional_host` (`sutradhar_narrator`) excluded unless explicitly requested.
5. **Scriptural Grounding (`story_research`):** Verify canonical facts from Puranic, Itihasic, epigraphic, or astronomical texts (*Srimad Bhagavatam*, *Vishnu/Shiva/Skanda/Padma Puranas*, *Valmiki Ramayana*, *Mahabharata*, *Surya Siddhanta*, *Aryabhatiya*, Gupta/Nalanda records). Citations render into the YouTube description automatically.

---

## 4. Stage 2 — Self-Contained Scriptwriting & Stage 3 — Audio-First Synthesis

Author `build/episode_plan.json` as a Stage-1 **`AudioScriptPlan`** (with `storyboard_ir` omitted or `null` until word timestamps are measured):
- **Duration & Segment Pacing:** Target **`42–58s`** total runtime (config target `40–120s`, hard bounds `30–180s`) across **`5–8` cohesive `NarrationSegment`s** (`8–35` words/segment) using `five_phase_compact_arc`, `in_medias_res`, or `eight_phase_complete_arc`.
- **Voice Roles:** Set `speaker_role: "narrator"` for third-person narration and `speaker_role: "character_dialogue"` (with `primary_character`) only for direct spoken character lines.
- **Vocal Tags:** Add inline ElevenLabs v4 tags (`[slowly, solemn, deep]`, `[pause]`, `[sighs]`, `[building energy, intense]`); `pronunciations_hi.yaml` preserves tags while alignment/captions strip them cleanly.
- **Cover Copy (`thumbnail_spec`):** Pure English `pill`, `headline_line1`, `headline_line2`, optional `sub_pill` (topic-only, zero `"EP NN"` numbering, `Inter` `500/700/800`).

Run Stage 3 to synthesize and align spoken Hindi words:

```powershell
.\.venv\Scripts\python.exe scripts/build_audio.py
```

`build_audio.py` validates `AudioScriptPlan`, enforces `>= 70%` Devanagari ratio, synthesizes with Viraj (`eleven_v4`, SHA-256 cached in `build/cache/audio/` and logged to `audio_ledger`), aligns every spoken word via local `faster-whisper small` (with automatic `base` fallback logged transparently in `whisper_model_loaded`) + RMS burst snapping, and writes `build/audio/audio_manifest.json`.

---

## 5. Stage 4 — Multi-Shot Visual & Sound Choreography (`StoryboardIR.shots`)

Read exact word `global_start` / `global_end` timestamps from `build/audio/audio_manifest.json` and add `storyboard_ir` to `build/episode_plan.json`:

- **Dynamic Multi-Shot Pacing (`12–20` `VisualShot`s):** Aim for `1.8s–4.5s` per shot anchored via `start_cue` (`{"segment_index": 1, "word": "...", "occurrence": 1}`) or `start_sec`. Any shot exceeding `5.0s` (`qa.max_static_shot_sec`) MUST include internal keyframe motion (`end_x`, `action_at_cue`, or prop `reveal_mode`/`cue_word`) or QA fails closed.
- **Visual Modes & Grounding:** Choose `palace_court`, `dawn_epic`, `archival`, or `cosmic_explainer` matching the story (zero velvet theatre curtains). Keep standing/seated characters and grounded props within `<= 6.0px` of `HORIZON_Y = 1142` (`surface_type: "floor" | "dais" | "lotus" | "terrain" | "rock"`).
- **Camera Framing & Acting:** Vary `framing` (`wide`, `medium`, `close_up`, `extreme_close_up`), `focus_target` (`center | left | right | upper | lower | {"x": ..., "y": ...}`), `camera_move` (`slow_push_in`, `slow_pull_out`, `pan_left`, `pan_right`, `drift`), `focus_rack` (`0.0..0.75`), character motion (`x -> end_x`, `action_at_cue` -> `end_pose`/`end_expr`), and prop reveals (`cue_word`, `reveal_mode: "instant" | "fade" | "scale_pop" | "progressive"`, `stage: 1..4`).
- **Voice-Only Narration Rule:** During `"narrator"` segments, all characters keep `speaking = false` automatically while silent expressive `acting` animates naturally; mix character shots with `0`-character vista and prop close-ups.
- **Transitions:** Use `cut` (`0.0s` instant cut) for sharp reveals/escalations, `whip` for energetic travel, `iris` for cosmic medallions, and `fade`/`crossfade` for contemplative beats.
- **Soundscape (`<= 3` BGM Acts + Word-Cued SFX):** Declare `1–3` project-owned pure-instrumental BGM cues in `storyboard_ir.bgm_cues` (or shot `bgm_mood`), and pair `transition_sfx`, `prop.sfx`, and `sfx_events` (`cue_word` or `timestamp`). `sound_mixer.py` applies `6.5:1` sidechain ducking and single 2-pass `loudnorm` (`-14.0 ± 0.5 LUFS`, `<= -1.5 dBTP`, `48 kHz` stereo) with deterministic mix-hash caching.

### Worked Multi-Shot `episode_plan.json` Excerpt

```json
{
  "playlist": {
    "create_new": false,
    "playlist_id": 3,
    "title": "Vedic Cosmos & Mysteries of Time"
  },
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
            "id": "surya_siddhanta_kalpa_wheel",
            "kind": "surya_siddhanta_kalpa_wheel",
            "mount": "sky",
            "x": 540,
            "y": 560,
            "scale": 1.1,
            "cue_word": "पृथ्वी",
            "reveal_mode": "scale_pop",
            "sfx": "cosmic_chime.wav"
          }
        ],
        "characters": []
      },
      {
        "shot_id": "scholar_closeup",
        "start_cue": { "segment_index": 1, "word": "प्राचीन", "occurrence": 1 },
        "atmosphere_mode": "archival",
        "environment_preset": "nalanda_archival",
        "framing": "medium",
        "focus_target": "center",
        "camera_move": "drift",
        "transition_in": "cut",
        "transition_sfx": "whoosh-cinematic.mp3",
        "characters": [
          {
            "id": "ancient_scholar",
            "role": "ancient_scholar",
            "x": 500,
            "end_x": 540,
            "surface_type": "floor",
            "pose": "standing_hero",
            "end_pose": "gesture",
            "expr": "calm",
            "end_expr": "smile",
            "action_at_cue": "आयु"
          }
        ]
      }
    ]
  }
}
```

---

## 6. Stage 5 — Preview, Master Render, QA & Auto-Playlist Publish

### 6.1 Five-Command Daily Production Runbook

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

### 6.2 Mandatory Visual Checkpoints & Fail-Closed Gates
1. **After `preview_frames.py`:** Visually inspect `build/qa_grid.jpg` and `build/qa_grid_safezones.jpg` (confirm centered captions at `540.0px`, `rect.bottom <= 1395px`, clean framing, grounded feet/props, and zero unwanted `sutradhar_narrator` appearances). Pre-render telemetry saves to `build/preview_qa_report.json`.
2. **After `render_and_qa.py`:** Visually inspect `build/final_qa_grid.jpg`, `build/thumbnail.jpg`, and `build/thumbnail_2x3_crop.jpg`. Fail-closed QA (`build/qa_report.json`) enforces `<= 55 MiB` H.264/AAC MP4, dual KinoCut (`ui-capture-dark >= 88.0`, `default >= 55.0`, `static_fraction <= 0.15`), `max_static_shot_sec <= 5.0s`, zero narrator lip-sync, `1 <= bgm_acts <= 3`, `dropped_sfx == 0`, `48 kHz` stereo `-14.0 ± 0.5 LUFS` / `<= -1.5 dBTP`, and `2:3` thumbnail crop parity.
3. **During `publish_youtube.py`:** Uploads MP4, checkpoints `videos.status = 'UPLOADED'` immediately, resolves/creates and attaches the English YouTube playlist unconditionally, waits for `processingStatus == "succeeded"`, verifies live `sardefault.jpg` CDN parity (`MAE <= 12.0`, `dhash <= 16`), and atomically commits `videos` + `publishing_history` + `audio_ledger.video_id`.

### 6.3 Safety Boundaries & Max-2-Repair Rule
- **Max 2 Repair Loops:** If `preview_frames.py` or `render_and_qa.py` fails, diagnose and repair `build/episode_plan.json` at most **2 times** (reusing cached TTS & mix-hash audio at `$0` extra API cost). If defects persist, abort without uploading.
- **Git & Database Safety:** Never run `git add`, `git commit`, `git push`, `git reset`, or `git rm` without explicit user authorization. Never edit `episodes.db` directly outside `scripts/db_manager.py`, and never print secrets from `.env.local`.
