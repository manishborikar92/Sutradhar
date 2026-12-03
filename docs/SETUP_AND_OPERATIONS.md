# Sutradhar — Setup, Configuration & Operations Guide

> **Authoritative Operations Manual:** Complete guide to installing dependencies, configuring ElevenLabs & YouTube OAuth credentials, running the **5-command daily CLI pipeline**, and verifying system health.  
> **Source-of-Truth Companions:** AI-agent production rules live in [AGENTS.md](../AGENTS.md); user prompt templates live in [PROMPT_PLAYBOOK.md](../PROMPT_PLAYBOOK.md); system internals live in [ARCHITECTURE.md](./ARCHITECTURE.md); asset creation lives in [ASSET_AUTHORING.md](./ASSET_AUTHORING.md).

---

## 1. Prerequisites & Environment Setup

### 1.1 System Dependencies
- **Python 3.12+** (with `pip` and `venv`)
- **Node.js 22+** (`package.json` `engines.node >= 22.0.0`) & `npm`
- **FFmpeg 6.0+** (7.x recommended) with `ffprobe` on system `PATH`

### 1.2 Local Workspace Installation
Run from the repository root in PowerShell:

```powershell
# 1. Create and activate Python virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 2. Install Python dependencies
pip install --upgrade pip
pip install -r requirements.txt

# 3. Install Node.js dependencies (HyperFrames ^0.9.70 + GSAP ^3.15.1)
npm install
npx hyperframes browser ensure

# 4. Initialize the schema after configuring DATABASE_URL
.\.venv\Scripts\python.exe scripts/db_manager.py --init
```

---

### 1.3 Local PostgreSQL

Use the shared Docker PostgreSQL instance on Windows. Its host setup is documented in
`~/.local-postgres/README.md`. For a fresh installation, start the shared service and create the
dedicated database once from PowerShell.

```powershell
docker exec -i local-postgres psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE sutradhar;"
```

Copy the repository's `.env.local.example` if needed. Set `DATABASE_URL` in `.env.local` to the PostgreSQL
connection URL for the dedicated database. Percent-encode special characters in the URL credentials.
Run the schema initialization command in section 1.2, then run `scripts/db_manager.py --context`
to verify that the application can read the channel state.

## 2. API Credentials & Configuration

Store all secrets in `.env.local` in the repository root (git-ignored; never commit or log).

### 2.1 ElevenLabs Setup (Hindi Neural Voice)
Sutradhar uses **ElevenLabs v4 (`eleven_v4`)** with **Viraj** (`uuyFQegRan8rpIQCGu9K`), synthesized at `44.1 kHz` (`mp3_44100_128`) and mastered to `48,000 Hz` 24-bit stereo WAV.

1. Log in to [ElevenLabs](https://elevenlabs.io/), open **Profile + API key**, and create an API key with Text-to-Speech permissions.
2. Add **Viraj** (`uuyFQegRan8rpIQCGu9K`) to your Voice Library.
3. Add the key to `.env.local`:
   ```env
   ELEVENLABS_API_KEY="your_elevenlabs_api_key_here"
   ```

> [!NOTE]
> **Scene-Level Audio Caching:**  
> Scene-level SHA-256 source MP3 caching in `build/cache/audio/` + PostgreSQL `audio_ledger` ensures visual edits make zero TTS API calls and single-scene rewrites re-synthesize only that scene. `audio_ledger` rows are linked to `videos.video_id` automatically on publish via `audio_ledger_ids` in `build/audio/audio_manifest.json`.

### 2.2 Google Cloud & YouTube Data API v3 OAuth Setup
1. Open [Google Cloud Console](https://console.cloud.google.com/), create a project, and enable **YouTube Data API v3**.
2. Configure the **OAuth Consent Screen** (`External`, add your YouTube account as a **Test User**) with scopes:
   - `https://www.googleapis.com/auth/youtube.upload`
   - `https://www.googleapis.com/auth/youtube`
   - `https://www.googleapis.com/auth/youtube.readonly`
3. Create an **OAuth 2.0 Client ID** (**Desktop App**) and note the **Client ID** and **Client Secret** (store any downloaded `client_secret*.json` inside git-ignored `.secrets/`).
4. Obtain a long-lived **Refresh Token** for that Desktop OAuth client by running `.\.venv\Scripts\python.exe scripts\refresh_youtube_token.py` (which uses a local loopback + PKCE flow and updates `YOUTUBE_REFRESH_TOKEN` in `.env.local` without printing secrets), or as a fallback via [Google OAuth 2.0 Playground](https://developers.google.com/oauthplayground/) configured with your own Client ID/Secret in *Settings -> Use your own OAuth credentials*.
5. Populate `.env.local`:
   ```env
   YOUTUBE_CLIENT_ID="your_client_id.apps.googleusercontent.com"
   YOUTUBE_CLIENT_SECRET="your_client_secret"
   YOUTUBE_REFRESH_TOKEN="your_refresh_token"
   ```

### 2.3 YouTube Studio Custom Thumbnails Verification
Verify your channel under **YouTube Studio -> Settings -> Channel -> Feature Eligibility -> Intermediate Features (Phone verification)**. Without this, `thumbnails.set` returns HTTP `403` (handled gracefully without failing the upload, while custom thumbnails remain pending until verified).

---

## 3. Daily 5-Command Operations Runbook

Production runs follow a **two-stage audio-first build**: author `build/episode_plan.json` (with `PlaylistSelection`, pure-English `ThumbnailSpec`, `scenes`, and optional `bgm_cues`/`sfx_events`), synthesize audio in Step 2, then author custom episode visuals in `build/composition/episode.js` (using measured word timings in `audio_manifest.json`) before Step 3:

```mermaid
flowchart LR
    S1["1. db_manager.py --context"] --> S2["2. build_audio.py"]
    S2 --> S3["3. preview_frames.py"]
    S3 --> S4["4. render_and_qa.py"]
    S4 --> S5["5. publish_youtube.py"]
```

### Step 1: Inspect Pipeline Context & Playlists
```powershell
.\.venv\Scripts\python.exe scripts/db_manager.py --context
```
- Returns compact Schema `v5` context (`<= 10 KiB`): `language_policy` (`hi` audio/captions, `en` metadata/thumbnails), `playlists` (existing IDs, English descriptions, video counts, recent titles), `covered_topics`, `previous_bespoke_assets`, and categorized `available_rigs` (`props` `.svg`/`.js`, `bgm_tracks`, categorized `sfx`).
- Choose an existing `playlist_id` (`create_new: false`) or specify a pure-English new playlist (`create_new: true`, `title`, `description`) inside `episode_plan.json["playlist"]`.

### Step 2: Synthesize Hindi Audio & Build Captions
```powershell
.\.venv\Scripts\python.exe scripts/build_audio.py
```
- Validates `EpisodePlan` + `PlaylistSelection` against the configured production state (failing early on normalized duplicate playlist titles or missing/inactive `playlist_id`), enforces `>= 70%` Devanagari ratio.
- Sends each authored `narration_text` directly to ElevenLabs and caches the resulting scene audio. Word alignment and captions use a copy with bracketed directions removed. The build records `audio_ledger`, resamples to `16 kHz` PCM for local Whisper and RMS speech-burst snapping, and writes word timings, caption cues, and the exact submitted prompts to `build/audio/audio_manifest.json`.
- To revise visuals for an existing episode, start from its saved plan and audio manifest. For newly authorized synthesis of an archived plan with a separate `vocal_tag`, put any desired direction in `narration_text` and remove the archived field. Cache reuse requires the same prompt text, voice, model, and settings.

### Step 3: Preview Composition & Safe Zones
```powershell
.\.venv\Scripts\python.exe scripts/preview_frames.py
```
- Mounts `templates/core/`, standalone `assets/props/`, captions, and mixed audio into `build/composition/` (preserving agent-authored `episode.js`, custom `index.html`, and custom `props/`), runs `hyperframes lint` + **`hyperframes check --strict --safe-zone shorts --json`** (`0` errors, `0` warnings), probes live Chromium DOM (`hf-seek`, caption `rect.bottom <= 1395px`), and writes 15-frame `build/preview/qa_grid.jpg`, `build/preview/qa_grid_safezones.jpg`, and `build/preview/preview_qa_report.json`.
- Visually inspect `build/preview/qa_grid.jpg` before full video rendering.

### Step 4: Render Video, Master Audio & Build Thumbnail
```powershell
.\.venv\Scripts\python.exe scripts/render_and_qa.py
```
- Renders `1080x1920 @ 30fps` H.264 MP4 (`build/output/final_short.mp4`, `<= 55 MiB` / `57,671,680 B` guardrail) via `render_optimizer.py`.
- Mixes multi-act BGM (`ratio=6.5` sidechain ducking) + `+33ms` peak-aligned SFX + single 2-pass `loudnorm` (`-14.0 ± 0.5 LUFS`, `-2.2 dBTP` WAV headroom -> `<= -1.5 dBTP` MP4, `48 kHz` stereo).
- Renders English `1080x1920` JPEG `build/output/thumbnail.jpg` (`<= 2.0 MiB`) + `build/output/thumbnail_2x3_crop.jpg` (`y=150..1770`).
- Runs fail-closed `quality_gate.py` (`ui-capture-dark >= 88.0`, `default >= 55.0`, `color_balance PASS`, `static_fraction <= 0.15`, `ebur128`, Whisper alignment telemetry, `build/output/final_qa_grid.jpg`, `build/output/qa_report.json`).

### Step 5: Crash-Safe YouTube Publish, Playlist Sync & PostgreSQL Commit
```powershell
.\.venv\Scripts\python.exe scripts/publish_youtube.py
```
- **Step 1 — Validate & Resolve Local Playlist:** Requires a passing `build/output/qa_report.json` with matching SHA-256 fingerprints for the plan, MP4, and cover. Validates `EpisodePlanV2`, English metadata (`#Shorts`, 10–15 tags, citations), `1080x1920` JPEG + `2:3` crop, and resolves/inserts the target row in PostgreSQL `playlists`.
- **Step 2 — Upload & Immediate Checkpoint:** Uploads `build/output/final_short.mp4` (`containsSyntheticMedia=True`, `defaultLanguage="en"`, `defaultAudioLanguage="hi"`) and immediately checkpoints `videos.status = 'UPLOADED'` + `youtube_video_id` + `VIDEO_UPLOADED` history + `build/publish/publish_result.json`.
- **Step 3 — Playlist Create/Adopt & Attach:** Calls `resolve_or_create_playlist` (normalized collision check + Studio adoption) and ensures the Short belongs to that playlist.
- **Step 4 — Processing Poll, CDN Parity & Atomic Commit:** Waits for **`uploadStatus == "processed"` & `processingStatus == "succeeded"`**, uploads `build/output/thumbnail.jpg`, verifies live `sardefault.jpg` CDN parity (`MAE <= 12.0`, `dhash <= 16`), writes `build/publish/publish_result.json` & `build/publish/publish_verification.json`, and **atomically promotes `videos` (`PUBLISHED` / `PRIVATE_REVIEW`) + writes `publishing_history` + links `audio_ledger.video_id`** in PostgreSQL.

#### Additional `publish_youtube.py` & `db_manager.py` Maintenance Commands
```powershell
# Strictly read-only live audit (playlists, published videos, sardefault.jpg CDN & DB parity)
.\.venv\Scripts\python.exe scripts/publish_youtube.py --verify-only

# Sync English playlist titles, descriptions & privacy (never downgrades public playlists) and import Studio playlists
.\.venv\Scripts\python.exe scripts/publish_youtube.py --sync-playlists

# Upload & CDN-verify custom thumbnail only (without re-uploading video)
.\.venv\Scripts\python.exe scripts/publish_youtube.py --update-thumbnail --video-id <ID>

# Optional standalone playlist creation helper (rarely needed; publish_youtube.py handles new playlists automatically)
.\.venv\Scripts\python.exe scripts/db_manager.py --create-playlist --title "..." --description "..."

# Resume the reviewed build at its existing upload checkpoint
.\.venv\Scripts\python.exe scripts/publish_youtube.py --resume-upload

# Record a separately verified upload locally or repair the database
.\.venv\Scripts\python.exe scripts/db_manager.py --record-published
.\.venv\Scripts\python.exe scripts/db_manager.py --repair
```

---

## 4. Maintenance & Automated Verification

### 4.1 ElevenLabs Quota Check
```powershell
.\.venv\Scripts\python.exe scripts/elevenlabs_engine.py --check-subscription
```

### 4.2 Database Health & Schema v5
Schema v5 is defined in [docs/schema.sql](./schema.sql) (`playlists`, `videos`, `publishing_history`, `audio_ledger`). The schema also preserves stored reconciliation and synthesis budget records. Use pg_dump to back up the project database to archives/database. To repair episode metadata and check state references, run the following command.
```powershell
.\.venv\Scripts\python.exe scripts/db_manager.py --repair
```

### 4.3 Local Archives

- `build/` contains the active episode and reusable caches. Keep `build/cache/audio/` because it contains paid narration. Older exact-prompt cache entries can still be read by their original keys.
- `archives/releases/<YouTube video ID>/` stores the reviewed video, cover, plan, and available production evidence. The publisher writes stable archive paths to PostgreSQL. Verified cover replacements are stored alongside the reviewed original.
- `archives/review/` contains retained review cuts and experiments. The cleanup inventory in `archives/inventory.json` maps historical paths to verified copies. Before replaying an older package, check the audio paths in its manifest and point them to the archived narration in an isolated build.
- `archives/database/` contains recovery snapshots. To repair verified historical release pointers, use `scripts/db_manager.py --relocate-artifacts <manifest.json>`. The manifest is keyed by YouTube video ID and supplies matching `previous` and `paths` objects. Use a null destination only for an artifact known to be unavailable.

### 4.4 Automated Verification Suites

Set SUTRADHAR_TEST_DATABASE_URL to a PostgreSQL connection with schema creation privileges to run the database integration tests. Each test uses a randomly named schema. The suite uses local fixtures and simulated provider responses.
```powershell
# Full Python suite with integration tests when SUTRADHAR_TEST_DATABASE_URL is set
.\.venv\Scripts\python.exe -m pytest -q

# Fast non-render unit & contract suite
.\.venv\Scripts\python.exe -m pytest -q --ignore=tests/test_runtime.py --ignore=tests/test_render_qa.py

# HyperFrames strict Shorts safe-zone check (on a compiled composition)
npm run hf:check
```

### Local `faster-whisper small` Cache Provisioning
`whisper_aligner.py` checks `~/.cache/huggingface/hub/models--Systran--faster-whisper-small/snapshots/*/model.bin` (with local fallback to cached `base`), and automatically downloads `small` (`local_files_only=False`) on cold start when neither model exists in cache. To pre-warm `small` explicitly:

```powershell
.\.venv\Scripts\python.exe -c "from faster_whisper import WhisperModel; WhisperModel('small', device='cpu', compute_type='int8')"
```
