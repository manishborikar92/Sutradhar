# Agent guide

Rules for coding agents (Claude Code, Codex, Gemini CLI, Antigravity) working in Sutradhar.
Read [docs/RUNBOOK.md](docs/RUNBOOK.md) before making a video, [docs/PRODUCTION.md](docs/PRODUCTION.md)
before making or changing an episode, [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) before
touching voice or YouTube, and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing the
pipeline or the engine.

## When you are asked to

| The request | What to do |
|---|---|
| "Make the next Sutradhar video", `/next-video` | follow `.claude/commands/next-video.md`: `python -m sutradhar run --mode auto`, writing what it asks for, without stopping, until it prints `done`, `blocked` or `failed` |
| "Make it but don't publish", "make a test video" | the same with `--mode semi` (or `offline`: spends nothing) |
| "Make a video about X" | `python -m sutradhar ledger check "X"`; if it is a catalog story, `run --story <id>`; a near match needs the person's decision |
| "Carry on with <slug>" | Resume in the original mode using the run's `next` command. Check `episodes/<slug>/state.json` if unsure. |
| "Publish <slug>" | `python -m sutradhar youtube publish <slug>` (needs `publishing: on`) |
| "What should we make next?" | `python -m sutradhar ideate` |
| "Stop all videos" | `python -m sutradhar ledger pause --why "..."` |

## Non-negotiable

- **No AI-generated visuals, music or effects.** Draw everything in Canvas2D, DOM or SVG.
  Synthesize all music and effects in `sutradhar/audio/` without samples.
- **No 3D.** No Three.js, no Blender, no WebGL scenes.
- **ElevenLabs is for voice only**, never music or effects. Characters are bought only by an
  `auto` run or `voice make --spend`, only on a paid plan, and only within the characters left.
- **Deterministic frames.** No `Math.random()` or `Date.now()` in the engine or a scene; use
  `prng(seed)` from `engine/core.js`. Audio generators stay seeded.
- **Git.** An `auto` run commits its episode, the ledger and the shared library files it added
  for the film (in `engine/`, `sutradhar/audio/` and `tests/`, once ruff, `node --check` and the
  tests pass; files changed before the run started are left alone) and pushes them to `studio-pipeline`
  by itself, under the author in `config.yaml` `git` (the owner approved this). It refuses `main`,
  other branches and other identities, and never force-pushes. Otherwise never run `git add`,
  `git commit`, `git push`, `git reset` or `git rm` without the user's explicit go-ahead in the
  current conversation. Commit under the user's configured identity, with no AI attribution or
  co-author lines, in the repository's conventional style (`feat: ...`, `fix: ...`). Never commit
  `build/`, `.env*` or secrets, and never touch `main`.
- **Publishing.** Only `auto` runs and `youtube publish` upload, only with `publishing: on` in
  `ledger/control.yaml`, always private and scheduled for the daily slot (6:30 PM IST), and only
  to the channel pinned there. Never make a video public directly.
- **Secrets.** Keys and tokens stay in `.env.local`; never read, print, log or commit it.

- **Never make a story twice.** The ledger (`ledger/`) is the channel's memory. Every film starts
  from a catalog story, and a story already made, claimed or judged the same is never started
  again. Never edit `ledger/videos.yaml` by hand to get around a check.

## Making an episode

`python -m sutradhar run` does these steps in order and says which one needs writing; by hand:

1. Pick a story (`python -m sutradhar ideate`), then `python -m sutradhar ledger claim <story>
   <slug>` and `python -m sutradhar new <slug>`; set `story_id` in the brief. Fill the documents
   in order: brief, research dossier, script (narrated films), story, bible, shots, timeline. Run
   `python -m sutradhar check <slug>` after each and fix what it reports.
2. Ground every story fact in a primary source (Mahabharata, Ramayana, Puranas and the like),
   quoted word for word in `01_research/dossier.yaml` from a page you read, never from memory.
   Every line of the script names the facts it rests on, and `01_story/beats.yaml` `facts` cite
   the same. Mark folklore and dramatisation as such; never invent a citation or a quote. A film
   ends on its own last beat, never on a "part 2". Hindi on screen should read naturally for the
   audience the brief names.
3. Block the film in `06_blocking.yaml` (cast from the kit's archetypes, set pieces, walks,
   acting, feelings, sky, light and camera, every time as a timeline name) and write `score.py`
   from the timeline; never hard-code a time that belongs in `05_timeline.yaml`. The starter's
   `scene.js` hands the blocking to the scene kit (`engine/kit/stage.js`). Build whatever the
   film needs that the kit and `sutradhar/audio/` lack (a character, creature, prop, place,
   effect, instrument or sound): in the shared library when another story could use it, in the
   film's `scene.js` hooks or `score.py` when only this story has it. Never settle for a near
   miss. See [Making what the film needs](docs/PRODUCTION.md#making-what-the-film-needs).
4. Before rendering, run `python -m sutradhar animatic <slug>` and follow
   [Pacing in the production guide](docs/PRODUCTION.md#pacing). Watch at normal speed twice for clarity and rhythm. Recheck timing edits.
   Run `python -m sutradhar make <slug>` and fix any failed gate at its source.
5. Watch the MP4 and the review pack yourself, frame strips and faces included, before you call it
   done. Tick `review/REVIEW.md` only for what you actually checked, then `approve`: it records the
   film in the ledger.
6. Keep all production sources for the authorized commit. Outside `auto`, even `--commit`
   requires explicit approval. After committing, `python -m sutradhar repro check <slug>`
   must pass so the film can be made again from a fresh clone. Voice takes
   are committed with their manifest; never delete one or regenerate a take that exists
   (`python -m sutradhar voice restore <slug>` fetches a lost one for free).

## Changing the code

- Keep a film the same unless the change is meant to alter it: probe a fixed set of frames and
  hash the audio stems before and after, and compare.
- Run `pytest` and `ruff check . && ruff format --check .` after the last edit, and `node --check`
  on any JavaScript you touched.
- A new gate needs a test that fails without the fix. Every film is drawn in the one house look,
  `engine/look/`: never add a second look, a per-film look switch or a look field. Change the
  house look in place, for every film. See [Changing the house look](docs/PRODUCTION.md#changing-the-house-look).
- Say what you verified and how. Never claim a render, a gate or a test passed without running it.
