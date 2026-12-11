# Sutradhar — AI-Agent Production Playbook

> **Scope:** Authoritative AI-agent production manual for self-contained `9:16` (`1080x1920 @ 30fps`) 2.5D animated Hindi Shorts in `Sutradhar` (compatible with **Antigravity**, **Claude Code**, **Codex**, and **Gemini CLI**).  
> **Source-of-Truth Boundaries (do not duplicate config constants across docs):**
> - [`config.yaml`](config.yaml): Locked channel language policy, pacing bounds, `eleven_v4` / Viraj settings, audio mastering (`-14.0 LUFS`, `6.5` ducking ratio), QA thresholds (`88.0` / `55.0` / `5.0s`), and `publishing.upload_mode`.
> - [`scripts/sutradhar/models.py`](scripts/sutradhar/models.py) & [`assets/manifest.yaml`](assets/manifest.yaml): Authoritative Pydantic contracts (`AudioScriptPlan`, `EpisodePlanV2`, `BgmCue`, `SfxEvent`, `ThumbnailSpec`) and Schema `v2.0.0` asset catalog.
> - [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/ASSET_AUTHORING.md`](docs/ASSET_AUTHORING.md), [`docs/SETUP_AND_OPERATIONS.md`](docs/SETUP_AND_OPERATIONS.md), and [`PROMPT_PLAYBOOK.md`](PROMPT_PLAYBOOK.md): Runtime internals, permanent asset creation, setup/recovery CLI, and user trigger prompts.

---

## 1. Execution Model, Inputs, Bilingual Contract & Approval Gates

Unlike a stateless web chat that relies on external connectors and conversational back-and-forth, you are a **coding agent** operating directly inside `Sutradhar` with `.venv`, PostgreSQL production state, `assets/manifest.yaml`, the core Canvas2D + GSAP + HyperFrames utilities (`templates/core/`), standalone SVG/JS props (`assets/props/`), local `faster-whisper small`, `ffmpeg`/`ffprobe`, headless Chromium, and direct visual inspection of rendered QA grids. Independently make routine creative, staging, and technical decisions using repository conventions, `config.yaml`, and industry best practices.

### 1.1 Non-Negotiable Production Invariants & Input Priority
- **Zero AI Image/Video Generation & Zero 3D:** Never invoke `image-generator` or external image/video generation tools or APIs, Blender, or Three.js (`three.module.min.js` is banned). Render all characters, environments, props, lighting, and VFX deterministically via custom Canvas2D + DOM/SVG code in `build/composition/` using `templates/core/`.
- **ElevenLabs Strictly Voice-Only:** Use `eleven_v4` (`Viraj`, `uuyFQegRan8rpIQCGu9K`) strictly for narrator and character speech—never substitute the preferred narrator voice without explicit approval, and never use ElevenLabs for BGM, SFX, or other tasks.
- **Tier 1 — Locked User Overrides (Highest Priority):**
  - Treat user-supplied **Topic**, **Script**, **Playlist**, or **Special Instructions** (such as *stop before publishing*, *Topic Pitch / Ideation Only*, *Offline Smoke Test*, or pre-authorized retry budgets) as locked requirements.
  - Preserve user script phrasing and dramatic beats while authoring the ElevenLabs prompt and bespoke episode visual staging.
  - Locked overrides advance cleanly to the earliest unapproved stage in `§1.4` without redundant selection prompts: a locked `Topic` still runs duplicate and playlist-fit checks (`db_manager.py --context`) and advances to Stage 2 unless a duplicate, conflict, or playlist ambiguity is found; a locked `Script` still validates primary sources, `>= 70%` Devanagari ratio, and complete-arc rules and advances to Stage 3 Voice & Dialogue Planning unless a conflict exists; a locked `Playlist` pre-binds `PlaylistSelection` across all stages.
- **Tier 2 — Standard Gated Workflow Defaults:**
  - When optional fields are left blank (standard daily prompt via `PROMPT_PLAYBOOK.md`), follow the **7-stage sequential approval workflow (`§1.4`)**, starting at Stage 1 topic research via `db_manager.py --context`, and populate technical settings strictly per `config.yaml`.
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

### 1.3 Pre-Flight Gate, Interaction Format & When to STOP
- **Pre-Flight Check (Before Any API Spend):**
  1. Confirm the active `.venv`, `ffmpeg`/`ffprobe` on `PATH`, Node `22+` / HyperFrames + cached Chromium (`npm run hf:doctor` if unverified), and a reachable PostgreSQL database configured with `DATABASE_URL`. Run `scripts/db_manager.py --context` to verify readiness.
  2. Verify `.env.local` readiness (`ELEVENLABS_API_KEY` for live synthesis; YouTube OAuth2 vars only when auditing or publishing—see `docs/SETUP_AND_OPERATIONS.md`).
  3. Confirm execution mode (**Gated Production — Local Review**, **Gated Production — Publish After Final Approval**, **Topic Pitch / Ideation Only**, or **Offline QA & Smoke Test**). Disclose any missing prerequisite before starting paid calls.
- **Multiple-Choice Gate Format:**
  At every approval gate or decision point, present clearly selectable options (using interactive multiple-choice prompts when available, or labeled options), mark one `(Recommended)` choice with a concise justification, and always include an option to request changes or provide custom instructions. Never treat silence as approval.
- **When to STOP and Ask the User:**
  1. **Mandatory Stage Approval Gates (`§1.4`):** Always stop and wait for explicit user input at each designated gate (Stages 1, 2, 3, 5, and 6 before Stage 7) unless `Special Instructions` explicitly waives specific intermediate gates.
  2. **Exception & Safety Stops (Any Stage):**
     - **Ambiguous / Conflicting Scope:** Inputs conflict with `config.yaml` / platform safe zones, or material ambiguity/duplicates block safe execution.
     - **Extra Paid TTS Credits or Voice Substitution:** Any uncached re-synthesis or `narration_text` edit after initial TTS has run (unless the user pre-authorized autonomous retries; state reason and extra billed characters), substituting Viraj (`uuyFQegRan8rpIQCGu9K`), or running paid TTS when only offline research/dry-run was requested.
     - **Publishing Escalation:** Running `publish_youtube.py --publish` without explicit Stage 6/7 approval of the final output, or altering `config.yaml` `publishing.upload_mode` (`public`, `private_review`, `scheduled`) / `--publish-at`.
     - **Hard Blockers or Exhausted Repairs:** Missing tools/credentials or defects persisting after the Max-2-Repair cap.

### 1.4 Sequential 7-Stage Approval Workflow
Every video-creation run executes the stages below strictly in order (respecting Tier 1 overrides in `§1.1`). Technical rules for each stage live in `§2–§6`:

1. **Stage 1 — Topic Research & Selection (`§2.1–§2.2`):** Run `db_manager.py --context` (and `publish_youtube.py --verify-only` if needed), filter semantic/narrative and `topic_key` duplicates against `covered_topics`, and shortlist `3–5` grounded topic options (each with hook/angle, primary source tradition, target English playlist, natural estimated duration, and `topic_key` candidate). Present selectable options with the `(Recommended)` pick justified and an option to choose another or supply a custom topic. **STOP and wait for topic selection.** *(In Topic Pitch / Ideation Only mode, stop after selection until the user directs Stage 2.)*
2. **Stage 2 — Story Research & Script Development (`§1.1–§1.2`, `§2.2`):** Research authoritative primary sources (`story_research`), choose the narrative arc and appropriate Hindi linguistic register, and draft the **complete, clean Hindi script** (segment-by-segment text focused on narrative flow, hook, stakes, climax, and resolution, without premature ElevenLabs technical markup), listing verified sources and the target English playlist. Present for review with selectable options (`Approve script & proceed to Voice/Dialogue Plan (Recommended)`, `Request script/tone edits`, or `Provide custom script`). **STOP and wait for script approval.**
3. **Stage 3 — Detailed Voice & Dialogue Planning (`§3.2`, `§4.1`):** Convert the approved script into a structured segment-by-segment **Speaking & Delivery Plan** that explicitly distinguishes `[NARRATOR]` (`speaker_role: "narrator"`, character mouth closed) from `[CHARACTER: <name>]` (`speaker_role: "character_dialogue"`, `primary_character` lip-sync), specifying exact spoken lines, character/narrator delivery tone, `emotion`, pacing/pauses, `emphasis_word`, and planned BGM/SFX beats. Present selectable options (`Approve speaking plan & generate ElevenLabs audio (Recommended)`, `Adjust character/narrator split`, `Adjust delivery/tone/pacing`, or `Custom changes`). **STOP and wait for confirmation** before authoring final ElevenLabs prompts and spending TTS credits.
4. **Stage 4 — ElevenLabs Audio Preparation & Generation (`§3.1–§3.3`):** After Stage 3 approval, verify live quota (`elevenlabs_engine.py --check-subscription`), author `build/episode_plan.json` (translating the approved speaking plan into `NarrationSegment` ElevenLabs prompts with sparse inline audio tags, `Viraj` / `eleven_v4`, `PlaylistSelection`, `bgm_cues`/`sfx_events`, and pure-English `thumbnail_spec`), validate schema/`>= 70%` Devanagari/`count_billed_chars`, and run `build_audio.py` (single take + `SHA-256` cache + Whisper alignment). Inspect `build/audio/audio_manifest.json`; **STOP** per `§3.3` only if an audio defect requires editing `narration_text` and spending extra credits—otherwise proceed immediately to Stage 5 using the verified audio manifest.
5. **Stage 5 — Visual Planning & Frame Review (`§4.1`, `§5.1–§5.2`):** Author bespoke visuals in `build/composition/episode.js` (reusing `templates/core/` and `assets/props/`), run `preview_frames.py`, and inspect `build/preview/qa_grid.jpg`, `qa_grid_safezones.jpg`, and `preview_qa_report.json`. Present the Stage 4 audio telemetry summary (`total_duration_sec`, `avg_alignment_match_ratio`, `trailing_silence_rms_dbfs`, billed/cached chars), visual staging summary, and representative preview frames with selectable options (`Approve frames & render full video (Recommended)`, `Request visual/framing/caption revisions` at `$0` extra TTS cost, or `Stop here`). **STOP and wait for frame approval.**
6. **Stage 6 — Video Creation & Review (`§5.1–§5.3`, `§6.1`):** Only after Stage 5 frame approval, run `render_and_qa.py`, inspect `build/output/final_qa_grid.jpg`, `thumbnail.jpg`, `thumbnail_2x3_crop.jpg`, and `qa_report.json` (applying Max-2-Repair for automated QA failures at `$0` extra TTS cost). Present the full handoff package (`final_short.mp4`, cover, `2:3` crop, final QA grid, QA metrics + inspection disclosures, English YouTube metadata, primary sources) with selectable options aligned to the session's delivery intent (`Finish with local deliverables` vs. `Approve final video & publish to YouTube` vs. `Request revisions`). **STOP and wait for explicit final approval.**
7. **Stage 7 — Publishing (`§6.1`):** Execute `publish_youtube.py --publish` (honoring `config.yaml` `publishing.upload_mode` or `--publish-at`) **only after explicit Stage 6 approval to publish**, verify playlist assignment and `sardefault.jpg` CDN parity, and report YouTube video ID, URL, visibility/schedule status, and PostgreSQL commit summary.

---

## 2. Story Research, Scriptwriting & Playlist Selection

### 2.1 Inspect Repository & Live Channel Context First
Run the Schema `v6` context query before researching or drafting:

```powershell
.\.venv\Scripts\python.exe scripts/db_manager.py --context
```

Inspect:
1. **`playlists`:** Active pure-English playlists (`playlist_id`, `title`, `description`, `video_count`, `recent_titles`).
   - **Match existing playlist:** `{ "create_new": false, "playlist_id": 3, "title": "Vedic Cosmos & Mysteries of Time" }`.
   - **Create new playlist (only if no existing theme fits):** `{ "create_new": true, "title": "...", "description": "..." }` (`title` `3..150` chars, `description` `15..5000` chars, pure English; normalized collision checks prevent duplicates).
2. **`covered_topics` (Thorough Duplicate Prevention):** Check semantic similarity, alternative titles, `topic_key` slugs, and narrative overlap across `covered_topics` and `playlists[].recent_titles`—never rely on exact title matching alone. Run `.\.venv\Scripts\python.exe scripts/publish_youtube.py --verify-only` first if live channel state (published, private/unlisted, or scheduled videos) may differ from PostgreSQL state.
3. **`available_rigs`:** Inspect standalone `props` (`assets/props/*.{svg,js}`), pure-instrumental `bgm_tracks`, and categorized `sfx`.

### 2.2 Factual Grounding & Scriptwriting Craft
- **Primary Source Verification:** Ground historical, epigraphic, astronomical, and Puranic stories in authoritative sources (*Srimad Bhagavatam*, *Valmiki Ramayana*, *Mahabharata*, Puranas, *Surya Siddhanta*, *Aryabhatiya*, Gupta/Nalanda records). Populate `story_research` (`source_tradition`, `canonical_story_summary`, `key_verified_facts`, `source_references`, optional `cross_checked_variants`), which appends automatically to `youtube_description`. Clearly distinguish verified textual/historical facts from regional folklore, interpretations, or dramatized staging—never fabricate citations or use misleading clickbait.
- **Self-Contained Complete Arc (`<= 2.5s` Hook):** Open immediately with a compelling dramatic question, paradox, or visual intrigue in the first `1–2.5s`, sustain retention through escalating stakes, climax cleanly, and resolve completely in one video (`five_phase_compact_arc`, `in_medias_res`, or `eight_phase_complete_arc`). Zero cliffhangers (`"part 2"`, `"अगले भाग में"`, `"जारी रहेगा"`) and zero `"EP NN"` badges.
- **Duration & Segment Pacing:** Let the story dictate its natural runtime without rushing, cutting vital narrative beats, or padding to hit an artificial duration target (`15–180s` technical YouTube Shorts bounds only; e.g., `3–30` cohesive `NarrationSegment`s, `4–45` words/segment), accounting for speech cadence, `[pause]` beats, and visual-only reaction moments.
- **Stage 1 Ideation & Topic Pitching:** Evaluate `3–5` grounded candidates for originality, retention, cultural accuracy, playlist fit, and production feasibility (`topic_key` candidates, primary source citations, natural estimated durations), mark the recommended pick with a clear justification, and **STOP** for user selection per `§1.4` Stage 1. In **Topic Pitch / Ideation Only** mode, stop after topic selection until the user directs Stage 2.

---

## 3. Voiceover Synthesis & ElevenLabs Credit Discipline

### 3.1 Pre-TTS Verification & Pre-Spend Proofread (Stage 4 Gate)
1. Confirm Stage 3 Voice & Dialogue Plan approval (`§1.4`), verify `ELEVENLABS_API_KEY` in `.env.local` (never print or log secrets), and check live quota read-only via `.\.venv\Scripts\python.exe scripts/elevenlabs_engine.py --check-subscription`.
2. Verify local rendering readiness (`ffmpeg`/`ffprobe`, HyperFrames/Chromium) and author `build/episode_plan.json` as an `AudioScriptPlan` / `EpisodePlanV2` (with `PlaylistSelection`, `scenes`, optional `bgm_cues`/`sfx_events`, and pure-English `thumbnail_spec`) so Pydantic validates schema, Devanagari ratio, playlist selection, and `thumbnail_spec` **before** any API call.
3. Account for exact pre-TTS billed characters (`count_billed_chars`, including `[vocal tags]`) across planned segments and verify against remaining quota.
4. **Pre-Spend Proofread:** Before running `build_audio.py`, proofread every `narration_text` against the approved Stage 3 speaking plan for natural Hindi cadence, `>= 70%` Devanagari tokens, a valid `playlist`, and pure-English `thumbnail_spec`.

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

- **Single-Take & SHA-256 Cache:** `build_audio.py` (strict zero-arg CLI) synthesizes **one take per segment** (`SHA-256` cached in `build/cache/audio/`), enforces `>= 70%` Devanagari tokens, aligns every spoken word via local **`faster-whisper small`** (with automatic `base` fallback logged in `whisper_model_loaded`) + RMS burst snapping, checks `15–180s` technical YouTube Shorts bounds and trailing silence `< -65.0 dBFS`, and writes `build/audio/audio_manifest.json`.
- **Post-TTS Review & Credit Guardrail:** Inspect `total_duration_sec`, `avg_alignment_match_ratio`, `whisper_model_loaded`, and `trailing_silence_rms_dbfs` for pronunciation/timing issues before choreographing visuals. Never generate speculative alternative takes. Visual, caption, and storyboard edits hit the `SHA-256` cache at `$0` extra API cost. If a post-synthesis defect requires editing the authored `narration_text` and incurring new billed characters, explain the reason, estimate the additional character cost, and **STOP** for explicit user approval (unless the user pre-authorized autonomous retries). Never silently rewrite the approved script or regenerate audio just to force visual timings.

---

## 4. Freeform Composition, Reusable Primitives & Soundscape

### 4.0 Default: Sutradhar Studio (`episodes/<slug>/`)
Every new Short is made with Sutradhar Studio unless the user asks for the legacy narrated flow. Read [`docs/STUDIO.md`](docs/STUDIO.md) first. Scaffold with `python scripts/studio.py new <slug>`, write `episode.yaml` (cues), `scene.js` (one draw function per shot on `createFilm`) and `score.py` (`compose(s, cues)`), study `episodes/gangavataran/` as the reference, iterate with `studio.py preview <slug>`, then `studio.py make <slug>` and review `build/studio/<slug>/output/` (MP4, contact sheet, `qa_report.json`). Music and SFX are synthesized in code only (no samples, recordings or AI audio); a voiceover is optional and video-only Shorts are allowed. Add reusable characters to `templates/studio/characters/` and reusable effects to `templates/studio/vfx.js` rather than inside one episode. A new episode should be a Studio v2 episode (`studio.py new <slug> --v2`): write the production documents role by role (brief, story, bible, shots, timeline), run `studio.py check <slug>` until every gate passes, make the art pack, then `make`; every story gets its own look, structure, opening, signature shot, score shape and ending (the bible's distinctness gate compares them with `episodes/_registry.yaml`). See the v2 section of `docs/STUDIO.md` and `episodes/savitri/`. Every v2 film is one continuous world in real metres (characters by real height, trees, buildings and props by real size), puppets have no visible control rods, a tool that hits something is aimed with `reach()` and its contact registered, walks plant their feet, a lying body bends at the hip rather than lifting as a plank, a turning figure flips at a third of its width and is never drawn edge-on (a sliver reads as a rod), every beat in `01_story/beats.yaml` says what each character feels (`feel`) and `scene.js` plays it with an emotion track and `withFeel` (faces blink, brows, lids, mouth and tears change, and strong feelings show in the body), clothes are built around the legs (`garment`) so no leg pokes out in any pose and no head ever sits inside another character's clothes, a sun or moon comes and goes only by rising or setting behind far hills or scenery (`farHills`, `skyPath`) or by leaving the frame, never by fading, key figures stay pressed sharp on the cloth while they act (lift a figure toward the lamp or fade it only as it enters or leaves; to pass one figure behind another use `keepAs` and `behind`), a silence is a hush with room tone under it and sounds ringing out into it (never digital zero, never a sudden cut, and the music keeps playing up to it), the finish keeps a full range (bloom only on highlights, then the tone pass), captions stay off faces and feet, and the camera travels through a few long takes (`pathCamera`) with a reason for every cut. After `make`, watch the full MP4 and the review strips, tick every line of `build/studio/<slug>/review/REVIEW.md`, and run `studio.py approve <slug>`; never commit or deliver an unapproved film. Sections 4.1–4.2 below describe the legacy narrated pipeline.

### 4.1 Audio-First Bespoke Episode Authoring (`build/composition/`)
Read exact word `global_start` / `global_end` timestamps from `build/audio/audio_manifest.json` and author bespoke visual code inside `build/composition/episode.js` (and optionally custom `build/composition/index.html`, custom props in `build/composition/props/`, or custom `build/composition/thumb/index.html`):

- **Reuse-First & Deterministic Runtime:** Reuse `templates/core/` (`seek_runtime.js`, `canvas_primitives.js`, `character_primitives.js`) and standalone props in `assets/props/*.{svg,js}` (`loadAssetImage("./props/<slug>.svg")` or `import { draw } from "./props/<slug>.js"`) whenever fitting. Keep `assets/` strictly for reusable project-wide assets (all generated outputs and per-episode files belong under `build/`). Register timelines via `mountDeterministicRuntime({ compositionId: "main", duration, renderWorld })` using `mulberry32(seed)` PRNG (never `Math.random()` or `Date.now()`), zero `repeat: -1`, and throttled micro-grain (`<= 0.03` alpha, `6 fps`) so `hf-seek` is 100% deterministic. Wait for `window.__sutradharFontsReady` and `window.__sutradharAssetsReady`.
- **Specs, Safe Zones & Motion Pacing:** Vertical `9:16` (`1080x1920 @ 30fps`), keeping focal action and props clear of Shorts UI overlays (`top >= 288px`, `left >= 48px`, `right <= 888px`, captions `rect.bottom <= 1395px`). Keep continuous camera/character/prop motion across every beat (`static_fraction <= 0.15`; never hold any static frame `> 5.0s`).
- **2.5D Craft & Voice-Only Narration Rule:** Use `canvas_primitives.js` (atmospheric skies, clamped ridges, colonnades, stepped daises, motes) and `character_primitives.js` (`drawMythCharacter` / `traceCapsule` limbs / 5-finger hands / `2.5D` head turns), anchoring grounded characters and floor props cleanly. Keep character mouth closed (`mouthOpen = 0`) during `"narrator"` intervals and sync speech mouth motion (`computeSpeechMouthOpen(t)`) only during `"character_dialogue"`.
- **Pure-Instrumental Soundscape, Centered Captions & Cover:** Declare `1–3` project-owned pure-instrumental BGM acts (`bgm_cues`) plus word-cued or timestamped `sfx_events` inside `build/episode_plan.json` (avoid `modern_ui_only` clicks in historical/mythological stories). `sound_mixer.py` applies `6.5:1` sidechain ducking, `+33ms` sweep alignment, and single 2-pass `loudnorm` (`-14.0 ± 0.5 LUFS`, `<= -1.5 dBTP`, `48 kHz` stereo, quiet `0.7s` outro `<= -16.0 dBFS`). Kinetic Devanagari captions center automatically at `540.0px` (`[192..888]`, `rect.bottom <= 1395px`, `4`-word windows). Render the pure-English `1080x1920` cover cleanly (`cover_shell.html.jinja2` via `thumbnail_spec` or custom `build/composition/thumb/index.html`, `2:3` crop `y=150..1770` safe).

### 4.2 Worked `episode_plan.json` Excerpt (Abridged)

```json
{
  "playlist": { "create_new": false, "playlist_id": 3, "title": "Vedic Cosmos & Mysteries of Time" },
  "tts_voice": "Viraj",
  "bgm_track": "cosmic_mystery.mp3",
  "bgm_cues": [
    { "track": "cosmic_mystery.mp3", "start_sec": 0.0 },
    { "track": "wonder_discovery.mp3", "start_cue": { "segment_index": 3, "word": "ब्रह्मा", "occurrence": 1 } }
  ],
  "sfx_events": [
    { "sfx": "cosmic_chime.wav", "cue_word": "पृथ्वी", "segment_index": 1, "occurrence": 1 }
  ],
  "topic_key": "surya-siddhanta-kalpa-wheel",
  "thumbnail_spec": {
    "pill": "VEDIC COSMOS",
    "headline_line1": "4.32 BILLION",
    "headline_line2": "YEARS MEASURED",
    "prop_svg": "props/surya_siddhanta_kalpa_wheel.svg"
  },
  "scenes": [
    {
      "scene_index": 1,
      "narration_text": "[curious] क्या आपने कभी सोचा है कि प्राचीन भारत ने पृथ्वी की आयु कैसे मापी?",
      "speaker_role": "narrator",
      "emotion": "calm",
      "emphasis_word": "पृथ्वी"
    }
  ]
}
```

---

## 5. Five-Command Pipeline, Visual Inspection & Fail-Closed QA

### 5.1 Daily Production Runbook

```powershell
# Stage 1: Inspect Schema v6 playlists, covered topics & available props/audio (before Stage 1 selection)
.\.venv\Scripts\python.exe scripts/db_manager.py --context

# Stage 4: Synthesize Hindi AudioScriptPlan after Stage 3 Voice & Dialogue Plan approval (Viraj eleven_v4 SHA-256 cache + Whisper alignment)
.\.venv\Scripts\python.exe scripts/build_audio.py

# Stage 5: Mount templates/core + custom build/composition/episode.js, run HyperFrames strict Shorts check & 15-frame preview grid (present for frame review)
.\.venv\Scripts\python.exe scripts/preview_frames.py

# Stage 6: Render <= 55 MiB MP4 (mix-hash cached audio), cover + 2:3 crop & fail-closed Quality Gate after Stage 5 frame approval
.\.venv\Scripts\python.exe scripts/render_and_qa.py

# Stage 7: Upload, checkpoint UPLOADED, create/assign English playlist, verify sardefault.jpg CDN & commit v6 DB (only after explicit Stage 6 approval)
.\.venv\Scripts\python.exe scripts/publish_youtube.py --publish
```

### 5.2 Mandatory Visual, Technical & Code Verification
1. **After `preview_frames.py`:** Visually inspect `build/preview/qa_grid.jpg` and `build/preview/qa_grid_safezones.jpg` alongside `build/preview/preview_qa_report.json`. Verify grounding, limb/hand/hairline anatomy, shot framing diversity, Shorts safe-zone clearance, centered Devanagari captions (`540.0px`, `rect.bottom <= 1395px`, clean glyphs), and zero unintended mouth animation during narration.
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
- **YouTube Publishing (`publish_youtube.py`):** Stop before publishing until the user explicitly approves the final Stage 6 output (automated publishing targets YouTube Shorts only). Confirm no duplicate was published concurrently, honor `config.yaml` `publishing.upload_mode` (`public`, `private_review`, `scheduled`) and `--publish-at` without silently changing visibility, then run `publish_youtube.py --publish`. It uploads `build/output/final_short.mp4` (`containsSyntheticMedia=True`, `defaultLanguage="en"`, `defaultAudioLanguage="hi"`), checkpoints `videos.status = 'UPLOADED'`, resolves/creates and attaches the English playlist unconditionally, waits for `processingStatus == "succeeded"`, uploads `build/output/thumbnail.jpg`, verifies live `sardefault.jpg` CDN parity (`MAE <= 12.0`, `dhash <= 16`), and atomically commits `videos` + `publishing_history`. Report the YouTube video ID, URL, playlist assignment, privacy/schedule status, `sardefault.jpg` parity, and DB commit summary. Use `--verify-only`, `--sync-playlists`, `--update-thumbnail`, or `db_manager.py --record-published` / `--repair` for audits and crash recovery.

### 6.2 Mandatory Operational, Licensing & Safety Rules
- **Open-Source, Licensing & Policy Safety:** Use free, open-source, or project-owned tools/assets for animation, Canvas2D, BGM, SFX, and VFX (`assets/manifest.yaml`, `CREDITS.md`, `generate_bgm_library.py`); maintain copyright/provenance compliance and YouTube Shorts/monetization policy compliance (original storytelling, zero misleading clickbait or repetitive/low-effort reuse). Never incur unapproved paid API costs.
- **Git, Secrets & Database Safety:** Never run `git add`, `git commit`, `git push`, `git reset`, or `git rm` without explicit user authorization in the current turn. Keep database exports under `archives/database/`. Never commit `build/`, `.env.local`, or `.secrets/`. Never print or log secrets. Use the project CLI for state changes.
