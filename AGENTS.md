# Agent guide

Rules for coding agents (Claude Code, Codex, Gemini CLI, Antigravity) working in Sutradhar.
Read [docs/PRODUCTION.md](docs/PRODUCTION.md) before making or changing an episode and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing the pipeline or the engine.

## Non-negotiable

- **No AI-generated pictures, video or audio.** Never call an image or video generator, and
  never use generated or sampled music or effects. Draw everything in Canvas2D, DOM or SVG; make
  every sound in `sutradhar/audio/`.
- **No 3D.** No Three.js, no Blender, no WebGL scenes.
- **ElevenLabs is for voice only**, and only with the user's approval: it costs credits. Never use
  it for music or effects.
- **Deterministic frames.** No `Math.random()` or `Date.now()` in the engine or a scene; use
  `prng(seed)` from `engine/core.js`. Audio generators stay seeded.
- **Git.** Never run `git add`, `git commit`, `git push`, `git reset` or `git rm` without the user's
  explicit go-ahead in the current conversation. Commit under the user's configured identity, with
  no AI attribution or co-author lines, in the repository's conventional style
  (`feat: ...`, `fix: ...`, `refactor: ...`). Never commit `build/`, `.env*` or secrets.
- **Publishing.** Sutradhar never uploads. Do not publish a film anywhere without the user's
  explicit approval.

## Making an episode

1. `python -m sutradhar new <slug>`, then fill the documents in order: brief, story, bible, shots,
   timeline. Run `python -m sutradhar check <slug>` after each and fix what it reports.
2. Ground every story fact in a primary source (Mahabharata, Ramayana, Puranas and the like) and
   list it in `01_story/beats.yaml` `facts`. Mark folklore and dramatisation as such; never invent
   a citation. Hindi on screen should read naturally for the audience the brief names.
3. Write `scene.js` and `score.py` from the timeline; never hard-code a time that belongs in
   `05_timeline.yaml`.
4. `python -m sutradhar make <slug>`. A failed gate stops the build: fix the cause, not the gate.
5. Watch the MP4 and the review pack yourself, frame strips and faces included, before you call it
   done. Tick `review/REVIEW.md` only for what you actually checked, then `approve`, and add the
   registry entry it prints to `episodes/_registry.yaml`.

## Changing the code

- Keep a film the same unless the change is meant to alter it: probe a fixed set of frames and
  hash the audio stems before and after, and compare.
- Run `pytest` and `ruff check . && ruff format --check .` after the last edit, and `node --check`
  on any JavaScript you touched.
- A new gate needs a test that fails without the fix. A new look goes in `engine/looks/<name>/`
  and registers what it draws, like `tholu`.
- Say what you verified and how. Never claim a render, a gate or a test passed without running it.
