# Sutradhar (सूत्रधार)

Sutradhar is a local production pipeline for self-contained, vertical 2.5D animated YouTube Shorts about Indian epics and lore, hidden history, and cosmic and scientific paradoxes. Each episode pairs Hindi narration and burned-in Devanagari captions with an English cover, title, description, tags, and playlist.

An AI coding agent researches the story, writes the narration, and directs each shot. The pipeline synthesizes and aligns speech, renders the animation, checks the finished media, and supports publishing after approval.

**Start here** · [Quickstart](#quickstart) · [Episode workflow](#episode-workflow) · [Configuration](#configuration) · [Development and maintenance](#development-and-maintenance)

## Key features

- **Audio-first direction.** ElevenLabs synthesizes the authored Hindi narration with Viraj. Local faster-whisper alignment supplies word timings for captions, camera cuts, prop reveals, and sound cues. Per-segment caching supports revisions using saved narration.
- **Deterministic Canvas2D + DOM animation.** Lightweight core primitives (`templates/core/`) and standalone SVG/JS props (`assets/props/`) support bespoke per-episode compositions (`build/composition/episode.js`) rendered cleanly through HyperFrames and headless Chromium.
- **Reviewable release quality.** Preview grids make composition and Shorts safe zones visible before rendering. The final quality gate checks motion, captions, audio, video encoding, and the cover crop. The passing report records fingerprints for the exact plan, video, and cover.
- **Recoverable publishing.** PostgreSQL tracks playlists, covered topics, audio usage, and publishing history. An `UPLOADED` checkpoint lets an authorized retry finish the existing upload. The publisher archives release files and records thumbnail verification.

## Architecture

```mermaid
flowchart TD
    Context["PostgreSQL channel context"] --> Plan["Episode plan"]
    Plan --> Audio["Speech and word alignment"]
    Plan --> Storyboard["Shot choreography"]
    Audio --> Storyboard
    Audio --> Mix["Narration, music, and effects"]
    Storyboard --> Mix
    Storyboard --> Render["Canvas2D render and QA"]
    Mix --> Render
    Render --> Publish["Authorized YouTube release"]
```

| Location | Responsibility |
| --- | --- |
| [`scripts/`](scripts/) | CLI entry points for context, synthesis, preview, render, and publishing |
| [`scripts/sutradhar/models.py`](scripts/sutradhar/models.py) | Pydantic contracts for `AudioScriptPlan`, `EpisodePlanV2`, `BgmCue`, `SfxEvent`, and `ThumbnailSpec` |
| [`scripts/sutradhar/audio/`](scripts/sutradhar/audio/) and [`scripts/sutradhar/visual/`](scripts/sutradhar/visual/) | Speech synthesis, alignment, captions, sound mix, core runtime mount, and cover generation |
| [`templates/core/`](templates/core/) and [`assets/`](assets/) | Lean ES runtime primitives and reusable standalone SVG/JS props, fonts, music, and effects |
| [`scripts/sutradhar/qa/`](scripts/sutradhar/qa/) | HyperFrames and Chromium checks, FFmpeg encoding, and KinoCut quality evaluation |
| [`scripts/sutradhar/publishing/`](scripts/sutradhar/publishing/) and [`docs/schema.sql`](docs/schema.sql) | YouTube integration, playlist handling, thumbnail verification, and PostgreSQL state |

See [Architecture](docs/ARCHITECTURE.md) for data flow, rendering internals, and publishing state transitions.

## Quickstart

The commands below use PowerShell from the repository root. Install **Python 3.12+**, **Node.js 22+** with npm, and **FFmpeg** with `ffprobe` on your PATH. Start the local PostgreSQL server, create the dedicated `sutradhar` database, and set `DATABASE_URL` in `.env.local` before running `--init`. See [local database setup](docs/SETUP_AND_OPERATIONS.md#13-local-postgresql).

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm ci
npm run hf:browser
.\.venv\Scripts\python.exe scripts/db_manager.py --init
.\.venv\Scripts\python.exe scripts/db_manager.py --context
```

`--init` initializes the schema in the configured PostgreSQL database. `--context` prints the language policy, playlists, previous topics and assets, and the available rigs and audio. These steps work without ElevenLabs or YouTube credentials.

Before building new narration, provision the local Whisper model once. The production aligner uses cached weights.

```powershell
.\.venv\Scripts\python.exe -c "from faster_whisper import WhisperModel; WhisperModel('small', device='cpu', compute_type='int8')"
```

### Credentials

Create `.env.local` from [`.env.local.example`](.env.local.example) if it does not already exist.

```powershell
if (-not (Test-Path .env.local)) { Copy-Item .env.local.example .env.local }
```

| Variable | Used for |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection for production state |
| `ELEVENLABS_API_KEY` | Live speech synthesis and subscription checks |
| `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN` | YouTube API operations, including live audits and authorized publishing |

Keep credentials in the ignored environment file. See [Setup and Operations](docs/SETUP_AND_OPERATIONS.md) for the YouTube Desktop OAuth flow, token refresh, browser diagnostics, and local model setup.

## Sutradhar Studio (default)

New Shorts are made as episode folders with `scripts/studio.py`: film-graded Canvas2D animation, a rigged character library, effects, and a score and sound effects synthesized in code, mastered to -14 LUFS and checked automatically. Voiceover is optional.

```
python scripts/studio.py new my-story      # scaffold episodes/my-story/
python scripts/studio.py preview my-story  # contact sheet in about a minute
python scripts/studio.py make my-story     # finished MP4 + QA report in build/studio/my-story/output/
```

See [docs/STUDIO.md](docs/STUDIO.md). `episodes/gangavataran/` is the reference episode.

## Episode workflow (legacy narrated pipeline)

Use `.\.venv\Scripts\python.exe` to invoke each script from the repository root. Complete the authoring and review work between commands.

| Stage | Command | Input and result |
| --- | --- | --- |
| 1. Inspect context | `scripts/db_manager.py --context` | Check covered topics, available props/audio, and playlist fit before drafting. |
| 2. Build audio | `scripts/build_audio.py` | Author `build/episode_plan.json` (`PlaylistSelection`, `scenes`, optional `bgm_cues`/`sfx_events`, `ThumbnailSpec`). The build writes synthesis, alignment, and caption data to `build/audio/`. |
| 3. Preview | `scripts/preview_frames.py` | Author bespoke animation in `build/composition/episode.js` using measured word timings in `audio_manifest.json`. Preview mounts `templates/core/` + props into `build/composition/` and writes contact sheets and a QA report under `build/preview/`. |
| 4. Render | `scripts/render_and_qa.py` | After preview review, render the final MP4 and the cover with its 2:3 crop into `build/output/`. Check `build/output/final_qa_grid.jpg` and `build/output/qa_report.json` before handoff. |
| 5. Publish with approval | `scripts/publish_youtube.py --publish` | Verify the reviewed artifact fingerprints, upload to YouTube, assign the English playlist, record the release under `build/publish/`, and update PostgreSQL. |

The main local review files are `build/output/final_short.mp4`, `build/output/thumbnail.jpg`, `build/output/thumbnail_2x3_crop.jpg`, `build/output/final_qa_grid.jpg`, and `build/output/qa_report.json`. Stop after render and QA when the requested outcome is a local review.

### Using an AI coding agent

Start with [AGENTS.md](AGENTS.md) for production rules and [PROMPT_PLAYBOOK.md](PROMPT_PLAYBOOK.md) for ready-to-use prompts. Select the workflow in your prompt and supply any locked topic, script, playlist, or release instructions.

> Follow AGENTS.md to produce a self-contained Hindi Short on the supplied topic. Use the local channel context, deliver the reviewed MP4, cover, and QA report, and stop before publishing.

Use **Pitch Mode** to review story options before synthesis. For offline work, use the local context, test fixtures, or saved narration. During production, the agent authors each `narration_text` as the ElevenLabs prompt for that segment and chooses any inline audio tags based on the intended delivery.

## Configuration

[`config.yaml`](config.yaml) is the source of truth for production settings. Review it alongside the policy in [AGENTS.md](AGENTS.md) before changing a locked choice.

| Settings | Control |
| --- | --- |
| `channel`, `playlists`, `episode_pacing` | Language policy, playlist rules, and technical pacing bounds |
| `tts` | Voice and model settings, output format, and audio cache location |
| `video`, `captions` | Output geometry, Shorts safe zones, caption layout, and file size limit |
| `audio_mastering`, `qa` | Loudness, peak levels, music ducking, and render acceptance thresholds |
| `assets`, `paths` | Music mood defaults plus build and asset locations |
| `publishing` | Release mode, permission for public and scheduled releases, and default scheduling time |

The publishing modes are `public`, `private_review`, and `scheduled`. Check the configured mode before an authorized publish. To schedule a particular release, use `--publish-at` with an ISO 8601 timestamp that includes a timezone offset. The `--verify-only` command performs a live YouTube audit.

## Development and maintenance

**Run regression tests.** Use the full suite for runtime and render changes. For faster feedback on Python-only changes, run the suite that omits the browser-heavy runtime and render QA modules.

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pytest -q --ignore=tests/test_runtime.py --ignore=tests/test_render_qa.py
```

**Keep assets reproducible.** Register new reusable assets in the catalog and follow [Asset Authoring](docs/ASSET_AUTHORING.md) for deterministic animation, audio provenance, and browser-safe composition.

**Preserve recovery data.** `build/` holds the active work, including paid speech in `build/cache/audio/`. PostgreSQL holds channel state. Keep a database dump alongside the local archives for recovery. Published release packages are kept under `archives/releases/<YouTube video ID>/`. These local paths are excluded from version control. Keep the archive and database together when backing up or moving a workspace.

**Resume a pending upload.** With authorization, use `scripts/publish_youtube.py --resume-upload` with the original reviewed files and matching QA report. See [Setup and Operations](docs/SETUP_AND_OPERATIONS.md) for playlist sync, thumbnail updates, database repair, and archive relocation.
