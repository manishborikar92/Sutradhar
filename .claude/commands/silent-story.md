---
description: Make the next Silent Stories film (wordless, code-drawn) from one prompt, with no questions
argument-hint: "[story id or slug to carry on] [--mode semi|offline|auto]"
---

Make the next Silent Stories film. Read AGENTS.md, docs/SILENT.md, docs/QUALITY.md and docs/RUNBOOK.md first;
their rules hold throughout. This is an autonomous run: do not stop to ask me anything until the
run prints `done`, `blocked` or `failed`.

Arguments: $ARGUMENTS

1. Choose the command. If the arguments name an episode under `episodes/`, run
   `python -m sutradhar run <slug> --mode semi`. If they name a catalog story, run
   `python -m sutradhar run --story <id> --mode semi`. Otherwise run
   `python -m sutradhar run --mode semi`. Use the `--mode` in the arguments instead when one is
   given.
2. Read the JSON it prints. While `status` is `needs_author`, write or fix the files in `write`
   as the RUNBOOK section named in `runbook` says, using `failures`, then run `next`. Keep going
   on your own: research from pages you actually read and quote them word for word, then write
   the gag map (`01_story/beats.yaml`, beats named for what happens in this story), the
   story model and the film's own requirements (`01_story/model.yaml` and
   `01_story/requirements.yaml`, docs/QUALITY.md), with a fresh subagent as the challenger, the
   bible in the `toon` look, the shots and timeline (the camera planned as one path through the
   film, with the joins in docs/PRODUCTION.md chosen from the story, and every sound given its
   source on the stage), the blocking (`06_blocking.yaml`, staged by
   the scene kit, with expressions and comic symbols on every beat) and the score (cartoon
   effects on every contact, a theme for the hero where one fits, silences where the story holds
   its breath), and the
   English release text. The film has no words: no voice, no captions.
3. At the critique stage, judge the render with fresh subagents as docs/RUNBOOK.md (critique)
   says: one blind viewer that sees only the video, frames, contact sheet and sound list, and
   separate story, character and camera critics. Fix every failure at the cheapest level and
   judge the new render as the next round; after three rounds the run stops for me.
   At the review stage, watch the film and the review sheets yourself (open the frame strips,
   `faces.jpg`, `shots.jpg` and `timeline.jpg`), do the silent test in docs/SILENT.md (retell
   the story from the frames alone, beat by beat), and tick only what you checked. Fix what
   fails and run again, at most three times; then stop and report what still fails.
4. The run packages the film (video, thumbnail, title and description in
   `build/<slug>/release/`). Publishing is off: nothing is uploaded. Never run `git` yourself,
   never touch `main` or `studio-pipeline`, never edit `ledger/videos.yaml` by hand, and never
   read `.env.local`.
5. When the run ends, tell me in a few lines: the story, the status, where the MP4, thumbnail,
   title and description are, and anything you could not check. On `blocked` or `failed`, say
   why and what would unblock it.
