---
description: Make the next Sutradhar video through packaging in one run
argument-hint: "[story id or slug to carry on]"
---

Make the next Sutradhar video. Read [AGENTS.md](../../AGENTS.md) and [the runbook](../../docs/RUNBOOK.md) first. Their rules hold
throughout. Continue without stopping until `run` reaches `done`, `blocked` (e.g. spending or permission needed) or `failed`.

Arguments: $ARGUMENTS

1. Choose the command. If the arguments name an episode under `episodes/`, run
   its saved `next` command. If they name a catalog story, run
   `python -m sutradhar run --story <id>`. Otherwise run
   `python -m sutradhar run`.
2. Read the JSON it prints. While `status` is `needs_author`, write or fix the files in `write`
   as the RUNBOOK section named in `runbook` says, using `failures`, then run `next`. Keep going
   on your own: research from pages you actually read and quote them word for word, write the
   documents, the blocking (`06_blocking.yaml`, staged by the scene kit) and the score, and the Hinglish release text.
   Make whatever the film needs that does not exist yet: a character, creature, prop, place,
   effect, instrument or sound the libraries lack is drawn or synthesized in code and added to
   the shared library (or the film's own `scene.js` and `score.py` when only this story has it),
   following [Making what the film needs](../../docs/PRODUCTION.md#making-what-the-film-needs).
   Aim for the best film the story deserves, not the best the existing pieces allow. Test what
   you add and run `pytest`, `ruff check . && ruff format --check .` and `node --check` before
   the film renders.
   Before any voice is recorded, read the script through as its story editor
   (`01_story/read_through.yaml`): aloud, as a newcomer hears it, and change the script wherever
   an answer is no.
   Before rendering, follow the animatic and pacing review in AGENTS.md step 4.
3. At the review stage, watch the film and the review sheets yourself (open the frame strips,
   `faces.jpg`, `shots.jpg` and `timeline.jpg`) and tick only what you checked. Fix what fails
   and run again.
4. By default, runs complete at packaging (`build/<slug>/release/`) and never buy voice takes,
   publish to YouTube, or commit/push Git changes automatically. Whenever missing or modified
   lines need new ElevenLabs audio (`voice plan <slug>` shows `make`), check
   `python -m sutradhar voice status`, explain what needs generating and the estimated credit cost,
   and ask the owner for explicit confirmation before running
   `python -m sutradhar voice make <slug>`. Never skip narration or switch to `voice: false`
   without explicit instruction; if declined, pause production without generating audio. Once
   approved, generate all required takes with `python -m sutradhar voice make <slug>` and resume
   `python -m sutradhar run <slug>`. Only after explicit user approval, run
   `python -m sutradhar youtube publish <slug>` -> `youtube verify <slug>` -> `youtube sync`, or
   standard `git` commands on `main` followed by `python -m sutradhar repro check <slug>`. Never
   switch branches, force-push, edit `ledger/videos.yaml` by hand, or read `.env.local`.
5. When the run ends, tell me in a few lines: the story, the status, where the MP4 and release
   deliverables are, any YouTube link/slot if explicitly published, what the film added to the
   shared libraries (and `ruff`/`pytest`/`node --check` results), and anything you could not check.
   When you share the metadata, give the picked thumbnail's file and put the title, description,
   tags, hashtags and pinned comment each in its own fenced block, named above it, as
   `episodes/<slug>/metadata.md` does. On `blocked` or `failed`, say why and what would unblock it.
