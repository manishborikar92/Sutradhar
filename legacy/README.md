# Early films

These four films were made before today's pipeline (`python -m sutradhar`), with tools that
were later replaced. Their sources are kept here exactly as they were made, so each film can
be made again with the engine that drew it. None of them was published.

| Film | Made with | Engine at commit | Length |
|---|---|---|---|
| Dhruva | Sutradhar Studio v1 (`scripts/studio.py`) | `08ea537` | 45 s |
| Neelkanth | Sutradhar Studio v1 | `08ea537` | 45 s |
| Kakudmi | Sutradhar Studio v1 | `08ea537` | 45 s |
| Gangavataran (v4) | its own canvas episode on the old runtime | `60780d0` | 48 s |

Everything in them is drawn and synthesized in code: no voice, no samples, no pictures.

## Making one again

From the repository root, with the virtual environment active and after `npm ci` and
`npm run browser` (see the README):

```
python legacy/rebuild.py --list
python legacy/rebuild.py dhruva
```

The script checks out the film's commit as a git worktree in `build/legacy/<film>/tree`
(so the clone needs its history, which a normal `git clone` has), links in this
repository's `node_modules`, copies the film's sources in and runs the commands it was
made with. The finished MP4 path is printed at the end. To see how close it is to the
original:

```
python -m sutradhar repro compare <original.mp4> build/legacy/<film>/.../<film>.mp4
```

## What is here

- `studio-v1/<film>/`: `episode.yaml`, `scene.js` and `score.py`, as rendered on
  11 December 2026. The engine files they used (`templates/studio/`) are identical to
  commit `08ea537`.
- `gangavataran-v4/source/`: `episode.js`, `characters2.js`, `index.html` and
  `mount.sh`, which put the episode on the old canvas runtime (`templates/core/`,
  `assets/` at `60780d0`).
- `gangavataran-v4/audio/`: `score.py` (the score and effects, made in numpy) and
  `master.sh` (three passes to -14 LUFS, then a limiter). `rebuild.py` does the same
  steps in Python so they run on Windows too.

The only edits made when archiving: machine-specific paths in `mount.sh`, `master.sh` and
`score.py` became arguments or environment variables. The originals' render settings for
Gangavataran were not recorded, so `rebuild.py` uses the HyperFrames defaults at high
quality; expect a close match, not identical bytes.

The original renders are kept outside git with the project's files (MP4s are not
committed). If they are ever lost, these sources and commits make the films again.
