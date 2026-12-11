---
description: Make the next Sutradhar video, from a story nobody has made to an approved film
argument-hint: "[story id or slug to carry on] [--mode offline|semi]"
---

Make the next Sutradhar video. Read AGENTS.md and docs/RUNBOOK.md first; their rules hold
throughout (no AI-generated pictures or sound, no 3D, deterministic frames, voice only with my
approval, no commit or publish without my go-ahead).

Arguments: $ARGUMENTS

1. If the arguments name an episode that exists under `episodes/`, run
   `python -m sutradhar run <slug>`. If they name a catalog story, run
   `python -m sutradhar run --story <id>`. Otherwise run `python -m sutradhar run`.
   Pass `--mode` if given; the default is offline.
2. Read the JSON it prints. While `status` is `needs_author`, write or fix the files in `write`
   as the RUNBOOK section named in `runbook` says, using `failures`, then run `next`.
   Research from pages you actually read and quote them word for word.
3. At the review stage, watch the film and the review sheets yourself and tick only what you
   checked.
4. Stop and tell me when `status` is `done`, `blocked` or `failed`, or when a step needs my
   decision (a near match in the duplicate check, voice, anything that costs money). Say what
   was made, where the MP4 is, and what you could not check.
