# Agent guide: Silent Stories

This is the `silent-stories` branch: **Silent Stories**, a channel of wordless animated Shorts
from Indian folk tales and epics (Tenali Rama, Akbar and Birbal, the Panchatantra, the Jatakas,
the Ramayana, folk tales). It is built on Sutradhar's engine but is a separate product: it never
merges into `studio-pipeline` or `main`, and nothing here changes how Sutradhar's films are made.

Rules for coding agents (Claude Code, Codex, Gemini CLI, Antigravity) working on this branch.
Read [docs/SILENT.md](docs/SILENT.md) before making a film (what makes a wordless film work and
how the toon look acts), [docs/QUALITY.md](docs/QUALITY.md) before writing a film's story model and
requirements, [docs/RUNBOOK.md](docs/RUNBOOK.md) for the run,
[docs/PRODUCTION.md](docs/PRODUCTION.md) before making or changing an episode, and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing the pipeline or the engine.

## When you are asked to

| The request | What to do |
|---|---|
| "Make the next silent story", `/silent-story` | follow `.claude/commands/silent-story.md`: `python -m sutradhar run --mode semi`, writing what it asks for, without stopping, until it prints `done`, `blocked` or `failed` |
| "Make a test film" | the same with `--mode offline`: spends nothing, reaches no network |
| "Make a film about X" | `python -m sutradhar ledger check "X"`; if it is a catalog story, `run --story <id>`; a near match needs the person's decision |
| "Carry on with <slug>" | `python -m sutradhar run <slug> --mode semi` (or the mode it was started in) |
| "What should we make next?" | `python -m sutradhar ideate` |
| "Stop all videos" | `python -m sutradhar ledger pause --why "..."` |

## The channel (decided by Manish, 2026-12-12)

- **No words.** No narration, no dialogue, no captions telling the story, no speech bubbles with
  text. The picture and the sound tell everything: faces, poses, comic symbols (sweat drops, a
  light bulb, a question mark), timing and music. ElevenLabs is not used at all.
- **Everything is code.** Pictures are drawn in Canvas2D in the `toon` look (or a folk look for a
  mythology special); every sound is synthesized in `sutradhar/audio/`. No AI pictures, video,
  music or effects, and no recorded or sampled sounds.
- **Tone by source.** Tenali Rama, Birbal, the Panchatantra and folk tales are comedy. A story
  marked `sacred` in the catalog (deities, Rama, holy figures) is told as wonder or devotion:
  no slapstick, no bonks, no comic symbols on a deity, ever.
- **Only stories that play silent.** The catalog scores each story `wordless` 1..5; a story that
  turns on a pun or a riddle is not made (`ideate.min_wordless`).
- **Delivery is files.** A run ends with the film, a thumbnail, a title and a description in
  `build/<slug>/release/`. Publishing stays `off` in `ledger/control.yaml` until Manish turns it
  on; the channel is a new one, not Sutradhar's and not @cogandcode, and is not made for kids.

## Non-negotiable

- **No AI-generated pictures, video or audio.** Never call an image or video generator, and
  never use generated or sampled music or effects. Draw everything in Canvas2D, DOM or SVG; make
  every sound in `sutradhar/audio/`. Never call ElevenLabs: these films have no voice.
- **No 3D.** No Three.js, no Blender, no WebGL scenes.
- **Deterministic frames.** No `Math.random()` or `Date.now()` in the engine or a scene; use
  `prng(seed)` from `engine/core.js`. Audio generators stay seeded.
- **Git.** Work only on `silent-stories`. An `auto` run commits its episode and the ledger and
  pushes them to `silent-stories` by itself, under the author in `config.yaml` `git`. It refuses
  `main`, `studio-pipeline`, other branches and other identities, and never force-pushes. Otherwise never run `git add`,
  `git commit`, `git push`, `git reset` or `git rm` without the user's explicit go-ahead in the
  current conversation. Commit under the user's configured identity, with no AI attribution or
  co-author lines, in the repository's conventional style (`feat: ...`, `fix: ...`). Never commit
  `build/`, `.env*` or secrets, and never touch `main`.
- **Publishing.** Off until Manish says otherwise. When he turns it on, only `auto` runs and
  `youtube publish` upload, only with `publishing: on` in `ledger/control.yaml`, always private and
  scheduled for the daily slot (6:30 PM IST), and only to the channel pinned there. Never make a
  video public directly.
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
2. Ground every story fact in a written source (a published collection or retelling of the
   tale, or the text itself for the Panchatantra, Jatakas and epics), quoted word for word in
   `01_research/dossier.yaml` from a page you read, never from memory. `01_story/beats.yaml`
   `facts` cite those quotes. Mark folklore and dramatisation as such; never invent a citation
   or a quote. A film ends on its own last beat, never on a "part 2". There is no script: the
   brief has no voice, and the timeline has no texts.
3. Block the film in `06_blocking.yaml` (cast from the kit's archetypes, set pieces, walks,
   acting, feelings, sky, light and camera, every time as a timeline name) and write `score.py`
   from the timeline; never hard-code a time that belongs in `05_timeline.yaml`. The starter's
   `scene.js` hands the blocking to the scene kit (`engine/kit/stage.js`); add code to it only
   for a signature moment the kit cannot stage.
4. `python -m sutradhar make <slug>`. A failed gate stops the build: fix the cause, not the gate.
   A film with a story model is then judged by critics and a blind viewer (docs/QUALITY.md,
   Critics, the blind viewer and fixing) before review.
5. Watch the MP4 and the review pack yourself, frame strips and faces included, before you call it
   done, and retell the story from the frames alone (docs/SILENT.md, The silent test): if a beat
   cannot be read without words, re-stage it. Tick `review/REVIEW.md` only for what you actually checked, then `approve`: it records the
   film in the ledger.
6. Commit everything the film is made from (the run's `--commit` does it): `python -m sutradhar
   repro check <slug>` must pass, so the film can be made again from a fresh clone. Voice takes
   are committed with their manifest; never delete one or regenerate a take that exists
   (`python -m sutradhar voice restore <slug>` fetches a lost one for free).

## Changing the code

- Keep a film the same unless the change is meant to alter it: probe a fixed set of frames and
  hash the audio stems before and after, and compare.
- Run `pytest` and `ruff check . && ruff format --check .` after the last edit, and `node --check`
  on any JavaScript you touched.
- A new gate needs a test that fails without the fix. A new look goes in `engine/looks/<name>/`,
  registers in `engine/looks/index.js` and registers what it draws (docs/PRODUCTION.md, Adding a
  look).
- Say what you verified and how. Never claim a render, a gate or a test passed without running it.
