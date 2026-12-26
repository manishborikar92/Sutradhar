# Agent guide

Rules for coding agents (Claude Code, Codex, Gemini CLI, Antigravity) working in Sutradhar.
They hold in every task. Each kind of work has one guide:

| To | Read |
|---|---|
| tell a story: research, tellings, scenes, what the fresh reader said | [.claude/skills/story/SKILL.md](.claude/skills/story/SKILL.md) |
| stage and draw a film: bible, timeline, `film.mjs`, characters, places | [.claude/skills/stage/SKILL.md](.claude/skills/stage/SKILL.md) |
| write the music and the sounds: `score.py` | [.claude/skills/sound/SKILL.md](.claude/skills/sound/SKILL.md) |
| write the title, the cover and the release, and show the owner the film | [.claude/skills/release/SKILL.md](.claude/skills/release/SKILL.md) |
| run a film, stage by stage, or recover one | [docs/RUNBOOK.md](docs/RUNBOOK.md) |
| touch narration or YouTube | [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) |
| change the pipeline, the gates or the theatre library | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |

The run names the skill each stage needs, and the guide to this kind of film ([docs/formats/](docs/formats/)). Read
that one when you reach it, not all of them at the start.

## When you are asked to

| The request | What to do |
|---|---|
| "Create a new video", `/new-video` | follow [.claude/commands/new-video.md](.claude/commands/new-video.md): `python -m sutradhar run` starts the next film on the roadmap; write what it asks for, stop where it says `ask_owner`, and end at `done`, `blocked` or `failed` |
| "Make a video about X" | `python -m sutradhar ledger check "X"`; if it is distinct, research it as a proposal and `run --topics <file> --pick <id>`; a near match needs the owner's decision |
| "Carry on with <slug>" | `python -m sutradhar run <slug>` |
| "What should we make next?" | `python -m sutradhar roadmap show`; when it is finished, research topics ([choosing the story](docs/RUNBOOK.md#choosing-the-story)) and propose them |
| "Add X to what we make" | after the owner's yes: `python -m sutradhar roadmap add <story>` ([the roadmap](docs/RUNBOOK.md#the-roadmap)) |
| "Yes" to what a film stopped to show | `python -m sutradhar run <slug> --approved "<their words>"` |
| "Stop all videos" | `python -m sutradhar ledger pause --why "..."` |

## Non-negotiable

- **Nothing made by AI but the narration.** Every picture is drawn in code with the theatre
  library (`theatre/`, Canvas2D through `@napi-rs/canvas`); every note of music and every effect
  is synthesized in `sutradhar/audio/`, without samples. No image, video, music or effects
  generators, no 3D.
- **One narrator.** ElevenLabs voices the narration only, with `elevenlabs.model_id`
  (`eleven_v4`) and the narrator in `config.yaml`. Valid takes in `episodes/<slug>/voice/` are
  reused free. No take is bought before the owner has said yes to the script and its cost; if
  they say no, pause, and never drop the narration. A film stays within
  `elevenlabs.film_credit_budget`.
- **A film stops for the owner twice.** At `go_ahead` they approve the story, the
  playlist and what the narration costs, together; at `release` the finished film, its title and
  its time. Show everything in the run's `show`, ask, and wait. Pass `--approved` only with the
  owner's own words from this conversation, for this film and this stop: never write a yes for
  them, never carry one over. Between the stops you decide, and you do not ask.
- **You never judge your own story.** The tellings and the script are read by a fresh reader
  (`config.yaml` `reader`), who sees nothing but the text. Never answer its questions yourself, tell it
  what you hope to hear, or write its verdict by hand.
- **True and free.** Events, names, numbers, outcomes and teachings are the sources', each quoted in
  the dossier from its page. Feeling, gesture, silence and natural speech are the teller's own.
- **Deterministic frames.** Every frame is a pure function of time: no `Math.random()` or
  `Date.now()` in the theatre library or a film; use `prng(seed)` from `theatre/core/math.mjs`.
  Audio generators stay seeded.
- **Git.** Never run `git add`, `git commit`, `git push`, `git reset` or `git rm` without the
  owner's explicit go-ahead in the current conversation. Commit under the repository's
  configured identity (check `git config user.name` and `user.email` first; never change the
  global config), with no AI attribution or co-author lines, in the repository's conventional
  style (`feat(scope): ...`, `fix(scope): ...`). Never commit `build/`, `.env*` or secrets, and
  never switch off `main` for a production run.
- **Publishing.** The run's last step uploads the film, only after the second yes and with
  `publishing: on` in `ledger/control.yaml`: always private, scheduled for the daily slot (6:30 PM
  IST), to the channel pinned there. Never make a video public. Hiding or moving a video that is
  already on the channel waits for the owner's yes; nothing on YouTube is deleted.
- **Secrets.** Keys and tokens stay in `.env.local`; never read, print, log or commit it.
- **The owner chooses the films, you choose their playlist.** `ledger/roadmap.yaml` says which films
  are made and in what order: never add, drop or reorder one without the owner's yes, and never pick
  a story outside it. Where a film belongs is your call: put it in the playlist that suits it, or
  make a new one when none does, and show the choice with the script. Playlists are the only
  grouping: no seasons, no numbered episodes. Nothing runs on a
  timer: a film is made only when the owner asks for one.
- **Never make a story twice.** The ledger (`ledger/`) is the channel's memory. Every film rests
  on topic research (`research/topics/`), and a story already made, claimed or judged
  the same is never started again. Never edit `ledger/videos.yaml` by hand to get around a check.
- **Fix the cause, never the gate.** A strict check has no way round: change the film, the score or
  the documents until it passes. Advice is a craft rule you may break for a better film, with the
  reason in `choices.yaml` ([Rules and advice](docs/RUNBOOK.md#rules-and-advice)).

## Changing the code

- Keep the films the same unless the change is meant to alter them: render a fixed set of stills
  of each episode (`node theatre/render.mjs --episode <slug> --stills ...`) and hash the audio
  stems before and after, and compare.
- What a film needs and the library lacks goes into the library (a character into
  `theatre/cast/`, a place into `theatre/sets/`, a prop or effect into `theatre/props/`, something one
  does to another into `theatre/actions/`, a sound into `sutradhar/audio/`), so the next film has it; only what one story alone has stays in its
  `film.mjs` or `score.py`. See [Making what the film needs](.claude/skills/stage/characters.md#making-what-the-film-needs).
- Shared files hold what is true of every film. What only one story needs stays in its episode folder;
  what depends on the kind of film goes to `config.yaml` `formats` and `docs/formats/`, never into the other
  guides, the code or a general setting ([the levels](docs/ARCHITECTURE.md#what-is-shared-and-what-is-one-films)).
- A character is designed once, in `theatre/cast`, from what its tradition says sets it apart,
  and never changed inside a film. `python -m sutradhar cast` must pass: no two characters alike,
  every mark drawn, every design locked ([characters](.claude/skills/stage/characters.md)).
- Run `pytest` and `ruff check . && ruff format --check .` after the last edit, and
  `node --check` on every `.mjs` you touched. A new gate needs a test that fails without the fix.
- Say what you verified and how. Never claim a render, a gate or a test passed without running it.
