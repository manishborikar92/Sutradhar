---
description: Make the next Sutradhar video and schedule it, from one prompt, with no questions
argument-hint: "[story id or slug to carry on] [--mode auto|semi|offline]"
---

Make the next Sutradhar video. Read [AGENTS.md](../../AGENTS.md) and [the runbook](../../docs/RUNBOOK.md) first. Their rules hold
throughout. This is an autonomous run: do not stop to ask me anything until the run prints
`done`, `blocked` or `failed`.

Arguments: $ARGUMENTS

1. Choose the command. If the arguments name an episode under `episodes/`, run
   its saved `next` command or use the mode recorded in `episodes/<slug>/state.json`. If they name a catalog story, run
   `python -m sutradhar run --story <id> --mode auto`. Otherwise run
   `python -m sutradhar run --mode auto`. Use the `--mode` in the arguments instead when one is
   given.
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
4. In `auto` the run can buy narration on a paid ElevenLabs plan. It packages the film, uploads privately,
   schedules the film for the next free 6:30 PM IST slot (only when `publishing: on`), and reads
   the video back as described in [YouTube verification](../../docs/INTEGRATIONS.md#youtube). A `blocked` publish
   says what differs; fix it and run again (it never uploads twice). It then commits and pushes
   the episode, the ledger and the library files it added to `main` under the configured author. Never run `git`
   yourself, never switch branches or force-push, never edit `ledger/videos.yaml` by hand, and never read
   `.env.local`. Offline runs end at approval and semi runs end at packaging. Neither buys takes.
5. When the run ends, tell me in a few lines: the story, the status, where the MP4 is, the
   YouTube link and the time it goes public (or what the dry run would have sent), what
   `python -m sutradhar youtube verify <slug>` reports for a scheduled upload, the commit if any, what the film added to the shared
   libraries (the result's `library`) and any library files left uncommitted (`library_left`,
   with why), and anything you could not check. When you share the metadata, give the picked thumbnail's file and put
   the title, description, tags, hashtags and pinned comment each in its own fenced block, named
   above it, as `episodes/<slug>/metadata.md` does. On `blocked` or `failed`, say why and what would unblock it.
