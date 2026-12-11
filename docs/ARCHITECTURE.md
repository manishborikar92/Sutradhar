# Architecture

Sutradhar turns an episode folder into a finished, reviewed vertical Short. Everything in the
film is made in code: the picture is Canvas2D, the music and effects are synthesized in numpy,
and HyperFrames renders the result in headless Chrome. The same episode always renders the
same file.

## Layout

```
sutradhar/                 Python package: the pipeline (python -m sutradhar ...)
  cli.py                   the command line
  pipeline.py              make, check, status: the steps in order, stopping at a failed gate
  paths.py                 where things live (repo root, engine, starter, build folders)
  episode.py               episode.yaml (EpisodeSpec)
  documents.py             the production documents 00..05 (pydantic models, load_doc, load_all)
  gates/                   quality gates
    common.py              GateResult, frame constants, the distinctness registry
    preproduction.py       brief, story, bible, art, shots, timeline
    sound.py               the rendered sound (hushes, dead air, cuts, music bed, low end)
    picture.py             the probed frames (scale, ground, contact, camera, sky, faces, ...)
    engine_data.py         facts read from the engine (emotions, size ranges)
  audio/                   the sound engine
    dsp.py                 envelopes, filters, noise, panning, hall reverb (seeded)
    theory.py              tonic, scales, chords
    instruments.py         physically modelled and additive instruments
    sfx.py                 effects, ambience beds and puppet-theatre foley
    score.py               Score: buses, cue-sheet verbs, hushes, bridges, foley, render
    master.py              FFmpeg mastering and the optional voice premix
  composition.py           mounts build/<slug>/composition/ and writes cues.js
  render.py                HyperFrames preview and render, and the frame probe
  probe.mjs                headless Chrome probe: frames plus what the scene registered
  art.py                   03_art: colour script, model sheet, style frames, storyboard
  captions.py, lipsync.py  captions.srt and jaw tracks from the timeline's texts
  qa.py                    format, loudness, motion and size checks on the MP4
  review.py                the review pack, REVIEW.md and sign-off
  starter/                 the episode `new` copies
engine/                    the picture engine, mounted into every composition as ./engine/
  runtime.js               the paused GSAP timeline HyperFrames seeks
  core.js                  canvas size, easing, ramps, seeded prng, camera noise
  film.js                  createFilm: takes, transitions, the look's finish, probe hooks
  camera.js                pathCamera: smooth long takes through the world
  world.js                 one world in metres: scale, ground, contact and sky registration
  puppet.js                the rig: poses, acting keys, emotions, walk, springs, IK, lip sync
  looks/tholu/             leather shadow-puppet look: cloth, hides, puppets, scenery
  fonts/, vendor/          Devanagari fonts and GSAP
  index.html.jinja2        the composition page
episodes/
  _registry.yaml           earlier episodes, for the topic and distinctness gates
  <slug>/                  one film (see docs/PRODUCTION.md)
tests/                     pytest: documents and gates, audio, episodes and CLI, lip sync
```

## How a film is made

`python -m sutradhar make <slug>` runs these steps and stops at the first failure:

1. **Pre-production gates.** `documents.py` loads `00_brief` to `05_timeline`; `gates/preproduction.py`
   checks each one.
2. **Score.** `score.py` in the episode composes on a `Score` (`audio/score.py`) with the
   timeline in `s.timeline`. The sound gate checks the pre-mix and the music stem.
3. **Master.** `audio/master.py` brings the mix to the loudness in `episode.yaml`.
4. **Composition.** `composition.py` copies `engine/` and the episode's files into
   `build/<slug>/composition/`, writes `cues.js` (the documents as JS constants) and the page.
5. **Art.** `art.py` renders the colour script, model sheet, style frames and storyboard, and
   the art gate checks them.
6. **Picture gate.** `render.probe` runs `probe.mjs`: it seeks the composition, saves frames and
   reads what the scene registered (subjects, scale, ground, contacts, sky, texts, camera).
   `gates/picture.py` judges it.
7. **Preview** contact sheet, then the **render** (HyperFrames, H.264 + AAC).
8. **QA and review.** `qa.py` checks the MP4; `review.py` writes the review pack and `REVIEW.md`.
   `approve` signs off once every line is ticked.

## One clock

`05_timeline.yaml` is the only place a time is written. `cues.js` gives the scene `TIMELINE`,
`SHOTS`, `CAPTIONS` and `LIPSYNC`; the score gets the same timeline as `s.timeline`. A step,
chop or stamp moves the figure and lays its sound from the same event, so picture and sound
cannot drift apart.

## What the scene reports

The engine's draw calls register what they drew while the probe runs: `registerSubject`
(joints, face, clothes, depth), `registerScale` (pixels per metre of every physical thing),
`registerGround`, `registerContact` (a tool point and its target), `registerSky` (a sun or moon
and how much of it shows) and `registerText`. `cameraAt(t)` exports the camera track. The
picture gate measures those numbers rather than guessing from pixels.

## Determinism

No `Math.random()` or `Date.now()` in the engine or a scene: `prng(seed)` from `core.js`. The
audio generators are seeded from the episode. The tests fail on either call, and a change that
should not alter the film is checked by probing frames and hashing the stems before and after.

## Outputs

Everything goes to `build/<slug>/` (ignored by git): `audio/` (pre-mix, stems, master),
`composition/`, `preview/contact_sheet.jpg`, `output/<slug>.mp4` with `captions.srt`,
`qa_report.json` and `contact_sheet.jpg`, and `review/`.
