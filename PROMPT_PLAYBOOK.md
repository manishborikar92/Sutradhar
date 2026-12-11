# Daily Prompt Playbook

All workflow rules, 2.5D Canvas2D acting standards, ElevenLabs `eleven_v4` credit guardrails, fail-closed QA gates, and safety rules live in [`AGENTS.md`](AGENTS.md). Every video-creation prompt below follows the **7-stage sequential approval workflow (`AGENTS.md §1.4`)**—stopping for your confirmation at Topic Selection (Stage 1), Story & Script (Stage 2), Voice & Dialogue Plan (Stage 3), Representative Preview Frames (Stage 5), and Final Rendered Output before Publishing (Stage 6/7).

## Studio Video Prompt (Default: Best-Quality Short, Voiceover Optional)

```
Follow `AGENTS.md §4.0` and `docs/STUDIO.md` to make today's Short with Sutradhar Studio. Propose the story and its sources first and wait for my OK. Then scaffold `episodes/<slug>/` with `scripts/studio.py new`, build it to the standard of `episodes/gangavataran/` (graded shots with motivated transitions, characters acting with hands and faces, effects in every shot, a score and SFX made in code on the same cues), show me the `studio.py preview` contact sheet, then run `studio.py make` and deliver the MP4, contact sheet and `qa_report.json`. No voiceover unless I ask for one. Do not commit or publish anything without my OK.
```

## Daily Video Creation Prompt (Step-by-Step Render & Local Review)

```
Follow `AGENTS.md` (`§1.4` sequential approval workflow) to create today's 2.5D Hindi YouTube Short for local review. Start at Stage 1 (`db_manager.py --context`) and stop at each required approval gate (Topic, Story & Script, Voice & Dialogue Plan, Representative Preview Frames, and Final Rendered Video). Stop before publishing (do not run `scripts/publish_youtube.py --publish` unless explicitly approved at Stage 7) and deliver `build/output/final_short.mp4`, `build/output/thumbnail.jpg`, `build/output/thumbnail_2x3_crop.jpg`, `build/output/final_qa_grid.jpg`, English YouTube metadata, primary source citations, and the `build/output/qa_report.json` summary.
```

## Daily Video Creation Prompt with Optional Overrides

```
Follow `AGENTS.md` (`§1.4` sequential approval workflow) to produce today's 2.5D Hindi Short using the locked overrides below (stop before publishing unless directed otherwise):

- Topic: [optional]
- Script: [optional]
- Playlist: [optional]
- Special Instructions: [optional]

Validate any locked `Topic`, `Script`, or `Playlist` per `AGENTS.md §1.1`, start at the earliest unapproved stage, and stop for my confirmation at every remaining approval gate.
```

## Topic Ideation & Pitch Prompt (Pre-Production Shortlist Only)

```
Follow `AGENTS.md` (`§1.4` Stage 1 and `§2`) to inspect context, playlist fit, and semantic/narrative duplicates, then pitch 3–5 verified Hindi Short ideas with primary source citations, natural estimated durations, `topic_key` candidates, and your recommended pick with justification as selectable options. Stop after topic selection—do not proceed to Stage 2, synthesize audio, or consume ElevenLabs credits until I instruct you to move forward.
```

## Daily Production & YouTube Publish Prompt (Public / Scheduled / Private Review)

```
Follow `AGENTS.md` (`§1.4` sequential approval workflow) end-to-end to create and publish today's 2.5D Hindi Short. Stop at every required approval gate (Topic, Story & Script, Voice & Dialogue Plan, Representative Preview Frames, and Final Rendered Video). **Do not publish automatically**—run `scripts/publish_youtube.py --publish` (using `config.yaml` `publishing.upload_mode`, or `--publish-at "YYYY-MM-DDTHH:MM:SS+05:30"` for scheduled release) only after I explicitly approve the final Stage 6 video, cover, and metadata. After publishing, report the YouTube video ID, English playlist assignment, `sardefault.jpg` CDN parity result, and PostgreSQL commit summary.
```

## Offline QA & Smoke Test Prompt

```
Follow `AGENTS.md` in **Offline QA & Smoke Test** mode using local `scripts/db_manager.py --context` and isolated `pytest` checks. Use fixtures or saved audio for previews, keep outputs inside the isolated workspace, and avoid live YouTube and ElevenLabs calls.
```