# Daily Prompt Playbook

All workflow steps, 2.5D Canvas2D acting standards, ElevenLabs `eleven_v4` credit guardrails, fail-closed QA gates, and safety rules live in [`docs/AGENTS.md`](docs/AGENTS.md). Use the short prompts below to trigger your AI coding agent without duplicating instructions.

## Daily Production Prompt (Autonomous Render & Package for Review)

> "Follow `docs/AGENTS.md` to research, script, synthesize Hindi narration, choreograph `StoryboardIR`, preview, render, and QA-verify today's 2.5D Hindi YouTube Short. Stop before publishing (do not run `scripts/publish_youtube.py` yet) and present `build/final_short.mp4`, `build/thumbnail.jpg`, `build/thumbnail_2x3_crop.jpg`, `build/final_qa_grid.jpg`, English YouTube metadata, primary source citations, and the `build/qa_report.json` summary."

## Daily Production Prompt with Optional Overrides

> "Follow `docs/AGENTS.md` to produce today's Short (stop before publishing, or publish per `config.yaml`):
>
> - Topic: [optional]
> - Script: [optional]
> - Playlist: [optional]
> - Special Instructions: [optional]"

## Interactive Topic Pitch Prompt (Approve Story Before Spending Credits)

> "Follow `docs/AGENTS.md` Section 2 to inspect context, playlist fit, and semantic/narrative duplicates, then pitch 3–5 verified Hindi Short ideas with primary source citations, estimated durations (`42–58s`), `bespoke_asset_path` candidates, and your recommended pick. Wait for my selection before synthesizing audio or consuming ElevenLabs credits."

## Daily Autonomous Publish Prompt (Public / Scheduled / Private Review)

> "Follow `docs/AGENTS.md` end-to-end to produce today's 2.5D Hindi Short, pass all preview and render QA gates, and publish via `scripts/publish_youtube.py` (using `config.yaml` `publishing.upload_mode`, or `--publish-at "YYYY-MM-DDTHH:MM:SS+05:30"` for scheduled release). Report the YouTube video ID, English playlist assignment, `sardefault.jpg` CDN parity result, and SQLite Schema `v5` commit summary."

## Offline QA & Smoke Test Prompt (Zero Credits / Zero Writes)

> "Follow `docs/AGENTS.md` using read-only and isolated checks only (`scripts/db_manager.py --context`, the isolated `pytest` suite, and `scripts/publish_youtube.py --verify-only`) without spending ElevenLabs credits or mutating YouTube or `episodes.db`."
