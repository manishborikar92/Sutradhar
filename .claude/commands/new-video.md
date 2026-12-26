---
description: Make the next Sutradhar video on the roadmap, or one the owner names, to a scheduled upload
argument-hint: "[optional: a subject, or a slug to carry on]"
---

Create a new Sutradhar video. Follow [AGENTS.md](../../AGENTS.md) and work until `python -m sutradhar run`
prints `done`, `blocked` or `failed`. Do not stop to ask what the next step is: the run says it.

Arguments: $ARGUMENTS

1. **Start.** If the arguments name an episode under `episodes/`, carry it on with
   `python -m sutradhar run <slug>`. If they name a subject, research it
   ([choosing the story](../../docs/RUNBOOK.md#choosing-the-story)), write `research/topics/<date>-<subject>.yaml` and run
   `python -m sutradhar run --topics <file>`. With no arguments run `python -m sutradhar run`: it
   reads the channel, corrects the records and starts the roadmap's next film. Say which film it is
   and what the channel showed. If the roadmap is finished, stop and ask the owner;
   never pick a story yourself.
2. **Write what the run asks for.** Each call prints JSON: read the files in `skills` when a stage first names
   them, and `format_guide` before the story; write or fix the files in `write` using `failures`; then
   run its `next` command. `runbook` names the section that explains a stage that will not pass.
3. **Stop only where the run says `ask_owner`**, twice in a film. Show the owner everything in `show`,
   in plain words, with what the fresh reader made of it and the advice you went against; ask one question
   and end your turn. On their yes run `next` with their own words in `--approved`. On a no or a
   change, change the film and run it again.
4. **Look before you sign off.** At `film` (the staging trials), `look` and `review`, look at every sheet and
   watch the film yourself; sign off only what you checked.
5. **Report** in a few lines: the story, the status, when the film goes public, where the film and the release are, what the
   film added to the theatre library or the sound library, the test results, and anything you
   could not check. Give the metadata as `episodes/<slug>/metadata.md` does: each field in its
   own fenced block, its name above it. On `blocked` or `failed`, say why and what would unblock it.
