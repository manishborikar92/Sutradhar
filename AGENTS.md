# Agent guide

Rules for coding agents (Claude Code, Codex, Gemini CLI, Antigravity) working in Sutradhar.
Read [docs/RUNBOOK.md](docs/RUNBOOK.md) before making a video, [docs/PRODUCTION.md](docs/PRODUCTION.md)
before making or changing an episode, [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) before
touching voice or YouTube, and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing the
pipeline or the engine.

## When you are asked to

| The request | What to do |
|---|---|
| "Make the next Sutradhar video", `/next-video` | follow `.claude/commands/next-video.md`: research topics, then `python -m sutradhar run --topics <file>`, writing what it asks for until it prints `done`, `blocked` or `failed` |
| "Make a video about X" | `python -m sutradhar ledger check "X"`; if it is distinct, research it as a proposal and `run --topics <file> --pick <id>`; a near match needs the person's decision |
| "Carry on with <slug>" | Resume using the run's `next` command. Check `episodes/<slug>/state.json` if unsure. |
| "Publish <slug>" | `python -m sutradhar youtube publish <slug>` (needs `publishing: on`) |
| "What should we make next?" | research topics ([RUNBOOK](docs/RUNBOOK.md#ideate)), then `python -m sutradhar topics <file>` |
| "Stop all videos" | `python -m sutradhar ledger pause --why "..."` |

## Non-negotiable

- **No AI-generated visuals, music or effects.** Draw everything in Canvas2D, DOM or SVG.
  Synthesize all music and effects in `sutradhar/audio/` without samples.
- **No 3D.** No Three.js, no Blender, no WebGL scenes.
- **ElevenLabs is for voice only**, never music or effects. Always keep `elevenlabs.model_id`
  (`eleven_v4`) for highest storytelling quality; optimize cost via concise `direction` tags and
  preferring Direct REST (`ELEVENLABS_API_KEY` via `voice make`, same workspace rate plus native
  timestamps/stitching/restore) when available, or an active ElevenLabs connector in Cloud sessions
  without a key (`voice requests` + `voice import`). Every narrated video uses ElevenLabs
  (starter briefs default to `voice: true`): never silently skip narration or switch to
  `voice: false` without explicit user instruction. Valid existing takes in `episodes/<slug>/voice/`
  are reused automatically at zero credit cost. `python -m sutradhar run` never calls ElevenLabs
  generation directly; whenever missing or modified lines need new audio, run zero-cost
  `python -m sutradhar voice plan <slug>` and (when `ELEVENLABS_API_KEY` is set)
  `python -m sutradhar voice status`, explain what needs generating, the provider/model, and
  estimated credits (`credits` verified rate and `list_credits` ceiling), and ask the owner for
  explicit confirmation before running `python -m sutradhar voice make <slug>` (or connector
  `voice import`). Once confirmed, generate all required audio within `elevenlabs.film_credit_budget`
  and continue `python -m sutradhar run <slug>` without re-asking for the same authorized lines.
  If declined, pause production without generating audio or removing narration.
- **Deterministic frames.** No `Math.random()` or `Date.now()` in the engine or a scene; use
  `prng(seed)` from `engine/core.js`. Audio generators stay seeded.
- **Git.** Never run `git add`, `git commit`, `git push`, `git reset` or `git rm` without the
  user's explicit go-ahead in the current conversation. Commit under the repository's configured
  identity (`manishborikar92` / `manishborikar92@gmail.com`) with no AI attribution or co-author
  lines, in the repository's conventional style (`feat: ...`, `fix: ...`). Never commit `build/`,
  `.env*` or secrets, and never switch off `main`.
- **Publishing.** Only `python -m sutradhar youtube publish <slug>` uploads (after explicit user
  go-ahead and only with `publishing: on` in `ledger/control.yaml`), always private and scheduled
  for the daily slot (6:30 PM IST), and only to the channel pinned there. Never make a video
  public directly.
- **Secrets.** Keys and tokens stay in `.env.local`; never read, print, log or commit it.

- **Never make a story twice.** The ledger (`ledger/`) is the channel's memory. Every film starts
  from fresh topic research (`research/topics/`), never a fixed list, and a story already made,
  claimed or judged the same is never started again. Never edit `ledger/videos.yaml` by hand to get around a check.

## Making an episode

`python -m sutradhar run` does these steps in order and says which one needs writing; by hand:

1. Research topics into `research/topics/<date>-<subject>.yaml` and rank them (`python -m
   sutradhar topics <file>`), then `python -m sutradhar ledger claim <story> <slug> --topics
   <file>` and `python -m sutradhar new <slug>`; set `story_id` in the brief. Fill the documents
   in order: brief, research dossier, story beat sheet (`01_story/beats.yaml`, hook `<= 3 s`),
   script + owner-approved read-through (`01_story/script.yaml`, `01_story/read_through.yaml`),
   bible, shots, timeline. Run `python -m sutradhar check <slug>` after each and fix what it reports.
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
4. Before rendering, `sutradhar run` runs `animatic`: inspect `build/<slug>/animatic/animatic.mp4`
   at normal speed twice following [Pacing in the production guide](docs/PRODUCTION.md#pacing),
   adjust timing if needed, then sign off with `python -m sutradhar animatic <slug> --approve`.
   Once approved, `make` renders, checks gates/QA, and builds the review pack.
5. Watch the MP4 and the review pack yourself, frame strips and faces included, before you call it
   done. Tick `review/REVIEW.md` only for what you actually checked, then `approve`: it records the
   film in the ledger.
6. Keep all production sources cleanly ready for the authorized commit (`git add`/`commit`/`push`
   still require explicit approval in the current conversation). After committing,
   `python -m sutradhar repro check <slug>` must pass so the film can be made again from a
   fresh clone. Voice takes are committed with their manifest; never delete one or regenerate a
   take that exists (`python -m sutradhar voice restore <slug>` fetches a lost one for free).

## Changing the code

- Keep a film the same unless the change is meant to alter it: probe a fixed set of frames and
  hash the audio stems before and after, and compare.
- Run `pytest` and `ruff check . && ruff format --check .` after the last edit, and `node --check`
  on any JavaScript you touched.
- A new gate needs a test that fails without the fix. Every film is drawn in the one house look,
  `engine/look/`: never add a second look, a per-film look switch or a look field. Change the
  house look in place, for every film. See [Changing the house look](docs/PRODUCTION.md#changing-the-house-look).
- Say what you verified and how. Never claim a render, a gate or a test passed without running it.
