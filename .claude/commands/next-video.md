---
description: Make the next Sutradhar video through packaging in one run
argument-hint: "[a subject to research, or a slug to carry on]"
---

Make the next Sutradhar video. Read [AGENTS.md](../../AGENTS.md) and [the runbook](../../docs/RUNBOOK.md) first. Their rules hold
throughout. Continue without stopping until `run` reaches `done`, `blocked` (e.g. spending or permission needed) or `failed`.

Arguments: $ARGUMENTS

1. Choose the command. If the arguments name an episode under `episodes/`, run
   its saved `next` command. Otherwise research topics first, as
   [the runbook's ideate section](../../docs/RUNBOOK.md#ideate) says (fresh research every time:
   read sources, gather signs of interest, check the films already made), write
   `research/topics/<date>-<subject>.yaml`, and run `python -m sutradhar run --topics <file>`.
2. Read the JSON it prints and follow `runbook` / `failures` until `run` reaches `done`:
   - **Research (`01_research/dossier.yaml`):** read actual sources and quote facts word for word.
   - **Story before Script (`01_story/beats.yaml`):** shape one whole incident, `hook` inside
     `story.max_hook_s` (`<= 3.0 s`), and `turn_at` within `0.35..0.85` of duration.
   - **Script & Checkpoint 1 (`01_story/script.yaml`, `01_story/read_through.yaml`):** compare `3+`
     hooks in `hooks_considered`, avoid cliché openings, keep spoken duration within budget, use
     concise `1–2` word `direction` tags, answer all `11` read-through questions aloud as a
     newcomer, present to the owner, and set `approved: true` only after confirmation.
   - **Plan & Animate (`02_bible.yaml`..`06_blocking.yaml`, `score.py`):** add any missing
     library piece per [Making what the film needs](../../docs/PRODUCTION.md#making-what-the-film-needs)
     and test/verify (`pytest`, `ruff check . && ruff format --check .`, `node --check`) before render.
   - **Animatic & Checkpoint 3 (`animatic`):** inspect `build/<slug>/animatic/animatic.mp4` twice at
     `1x` speed, adjust timing if needed, and sign off with `python -m sutradhar animatic <slug> --approve`.
3. At `review`, watch `build/<slug>/output/<slug>.mp4` and inspect the review sheets (`faces.jpg`,
   `shots.jpg`, `timeline.jpg`, `motion/`), tick `REVIEW.md` only for verified items, and resume.
4. **Gates & Permissions (Non-Negotiable):** Runs finish at `package` (`build/<slug>/release/`) and
   never buy ElevenLabs credits, publish to YouTube, or commit/push automatically:
   - **Narration (`eleven_v4` quality-first):** Cached takes reuse free. If takes are missing/modified,
     run zero-cost `python -m sutradhar voice plan <slug>` (plus `voice status` when
     `ELEVENLABS_API_KEY` is set), report missing lines, `model_id` (`eleven_v4`), detected
     `provider`, and estimated vs. list-ceiling credits, then get explicit confirmation before
     running `python -m sutradhar voice make <slug>` (Direct REST API) or `voice requests` +
     ElevenLabs connector + `voice import` (cloud environments lacking an API key). Never switch to
     `voice: false` without explicit instruction; if declined, pause production.
   - **Delivery, YouTube & Git:** In local runs with `.env.local`, `youtube publish <slug>` ->
     `youtube verify <slug>` -> `youtube sync` and `git` commands on `main` (followed by
     `python -m sutradhar repro check <slug>`) run **only** after explicit user approval. In cloud
     environments without publishing credentials, never run `youtube publish`; deliver packaged files
     in `build/<slug>/release/` (`video.mp4`, `cover.jpg`, `captions.srt`, `episodes/<slug>/metadata.md`)
     directly. Never switch branches, force-push, edit `ledger/videos.yaml` by hand, or read `.env.local`.
5. When the run ends, tell me in a few lines: the story, the status, where the MP4 and release
   deliverables are, any YouTube link/slot if explicitly published, what the film added to the
   shared libraries (and `ruff`/`pytest`/`node --check` results), and anything you could not check.
   When you share the metadata, give the picked thumbnail's file and put the title, description,
   tags, hashtags and pinned comment each in its own fenced block, named above it, as
   `episodes/<slug>/metadata.md` does. On `blocked` or `failed`, say why and what would unblock it.
