---
description: Make the next Sutradhar video and schedule it, from one prompt, with no questions
argument-hint: "[story id or slug to carry on] [--mode auto|semi|offline]"
---

Make the next Sutradhar video. Read AGENTS.md and docs/RUNBOOK.md first; their rules hold
throughout. This is an autonomous run: do not stop to ask me anything until the run prints
`done`, `blocked` or `failed`.

Arguments: $ARGUMENTS

1. Choose the command. If the arguments name an episode under `episodes/`, run
   `python -m sutradhar run <slug> --mode auto`. If they name a catalog story, run
   `python -m sutradhar run --story <id> --mode auto`. Otherwise run
   `python -m sutradhar run --mode auto`. Use the `--mode` in the arguments instead when one is
   given.
2. Read the JSON it prints. While `status` is `needs_author`, write or fix the files in `write`
   as the RUNBOOK section named in `runbook` says, using `failures`, then run `next`. Keep going
   on your own: research from pages you actually read and quote them word for word, write the
   documents, the blocking (`06_blocking.yaml`, staged by the scene kit) and the score, and the Hinglish release text.
   Before any voice is recorded, read the script through as its story editor
   (`01_story/read_through.yaml`): aloud, as a newcomer hears it, and change the script wherever
   an answer is no.
   Before the film renders, make the animatic (`python -m sutradhar animatic <slug>`) and watch it
   yourself: fix any line heard over the wrong picture, anyone out of frame while they speak or act,
   and any beat that rushes.
3. At the review stage, watch the film and the review sheets yourself (open the frame strips,
   `faces.jpg`, `shots.jpg` and `timeline.jpg`) and tick only what you checked. Fix what fails
   and run again.
4. The run itself narrates (only on a paid ElevenLabs plan), packages, uploads privately,
   schedules the film for the next free 6:30 PM IST slot (only when `publishing: on`), and reads
   the video back: settings, text, custom thumbnail, captions and playlist. A `blocked` publish
   says what differs; fix it and run again (it never uploads twice). It then commits and pushes
   the episode and the ledger to `studio-pipeline` under the configured author. Never run `git`
   yourself, never touch `main`, never edit `ledger/videos.yaml` by hand, and never read
   `.env.local`.
5. When the run ends, tell me in a few lines: the story, the status, where the MP4 is, the
   YouTube link and the time it goes public (or what the dry run would have sent), what
   `python -m sutradhar youtube verify <slug>` reports, the commit, and anything you could not
   check. When you share the metadata, give the picked thumbnail's file and put
   the title, description, tags, hashtags and pinned comment each in its own fenced block, named
   above it, as `episodes/<slug>/metadata.md` does. On `blocked` or `failed`, say why and what would unblock it.
