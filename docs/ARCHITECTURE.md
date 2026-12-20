# Architecture

Sutradhar turns an episode folder into a finished, reviewed vertical Short. Everything in the
film is made in code: the picture is Canvas2D, the music and effects are synthesized in numpy,
and HyperFrames renders the result in headless Chrome. See [Determinism](#determinism)
for the limits of reproducibility across toolchains.

## Layout

```
sutradhar/                 Python package: the pipeline (python -m sutradhar ...)
  cli.py                   the command line
  config.py                config.yaml with defaults (dedupe, claims, runs, voice, story, script, story_edit)
  pipeline.py              make, check, status: the steps in order, stopping at a failed gate
  paths.py                 where things live (repo root, engine, starter, build folders)
  episode.py               episode.yaml (EpisodeSpec)
  documents.py             production documents 00..05, dossier, beats, script, read_through (pydantic models)
  gates/                   quality gates
    common.py              GateResult, frame constants, the films already made (from the ledger)
    preproduction.py       brief (ledger dedupe), story (<=3s hook, bounded turn), bible, art, shots, timeline
    research.py            dossier, script (hooks, anti-cliché, duration, facts, endings), 11-check approved read_through
    continuity.py          cue survival, bridges, ambience, mono and decoded AAC checks
    sound.py               the rendered sound (hushes, dead air, cuts, music bed, low end)
    picture.py             the probed frames (scale, ground, contact, camera, sky, faces, ...)
    engine_data.py         facts read from the engine (emotions, size ranges)
  audio/                   the sound engine
    dsp.py                 envelopes, filters, noise, panning, hall reverb (seeded)
    theory.py              tonic, scales, chords
    instruments.py         physically modelled and additive instruments
    sfx.py                 effects, ambience beds and puppet-theatre foley
    score.py               Score: buses, cue-sheet verbs, hushes, bridges, foley, render
    dialogue.py            clarity EQ, de-esser, voice rooms, speech spans and clearing dip
    layered.py             speaker tracks, independent rides and selective music ducking
    master.py              FFmpeg mastering to target loudness and true peak
  composition.py           mounts build/<slug>/composition/ and writes cues.js
  render.py                HyperFrames snapshots, preview and render, and the frame probe
  animatic.py              held frames over the finished sound, input-hashed with `--approve` before make
  probe.mjs                headless Chrome probe: frames plus what the scene registered
  art.py                   03_art: colour script, model sheet, style frames, storyboard
  captions.py, lipsync.py  V1 backgroundless Hindi phrases with word sync, plus jaw tracks from timeline texts
  qa.py                    format, loudness, motion and size checks on the MP4
  review.py                the review pack, REVIEW.md and sign-off
  starter/                 the episode `new` copies
  ledger/                  the channel's memory (reads and writes ledger/*.yaml)
    model.py               Story, Anchor, Video, Judgment, Control
    store.py               load, validate, claim, progress, judgments; atomic saves of changed files
    text.py                one spelling per name across Devanagari, IAST and English
    dedupe.py              is it made already: id, source range, fingerprint, synopsis, judgment
    topics.py              topic research: proposals, sources, scores; the next story, ranked
  env.py, net.py           secrets from .env.local (never printed); a small HTTPS client with retries
  voice/                   narration (ElevenLabs)
    eleven.py              the API client: usage, voice, text to speech with timestamps
    takes.py               cached takes keyed by text, voice, model, settings and seed; voice QA
    assemble.py            takes on the timeline: the voice gate, the narration track, word times
    cli.py                 voice status | plan | requests | make | import | times | restore
  publish/                 release and YouTube
    release.py             07_release.yaml, the release gate, metadata.md, build/<slug>/release/
    thumbnail.py           9:16 P1-R1 Hinglish upper-sky thumbnail options drawn by the film (engine/kit/poster.js) and their gate
    youtube.py             the YouTube Data API client: resumable upload, playlists, read-back
    schedule.py            the daily 6:30 PM IST slot
    publisher.py           plan, publish, check_upload (youtube verify), sync
    auth.py                youtube auth: loopback sign-in with PKCE
  run/                     python -m sutradhar run
    state.py               episodes/<slug>/state.json (13 ordered STAGES), input hashes, the run lock
    preflight.py           tools, disk, ledger, kill switch, branch, voice budget
    orchestrator.py        unified stages (preflight..story..animatic..package), repairs, parking, costs
engine/                    the picture engine, mounted into every composition as ./engine/
  runtime.js               the paused GSAP timeline HyperFrames seeks
  core.js                  canvas size, easing, ramps, seeded prng, camera noise
  film.js                  createFilm: takes, transitions, the look's finish, probe hooks
  camera.js                pathCamera: smooth long takes through the world
  world.js                 one world in metres and depth: scale, ground, contact, sky, place and solid registration
  puppet.js                the rig: poses, acting keys, emotions, blinks, IK, lip sync
  figure.js                shared geometry, clothing, turn width and subject registration
  kit/                     the scene kit: stage.js (06_blocking.yaml to a film), walk, tracks, takes
  look/                    the house look, Bommalata: painted jointed puppets on a lamp-lit night
                           stage, on ones; the only look (kit.js is the stage's contract)
    look.js                palette, ink line, sky, backgroundless word-sync captions, lamp and curtain cuts, finish
    figures.js             the puppets on the solved joints: faces, crowns, dhoti, sari, tail, coils
    cast.js                the cast library (ARCHETYPES)
    set.js                 the sea and its backdrop, tree, hut, altar, gate, cow, fort, pavilion, throne
    vista.js               the far scenery, the floor, the lakes, the clouds and the foreground, in depth
    air.js                 fog veils, shafts of glow, motes and the dust a step raises
    kit.js                 the kit contract: SET, TRANSITIONS, MOTION, FONTS, POSTER, backdrop, ground
  fonts/, vendor/          Poppins, Noto Sans Devanagari, Rozha One (plus Tiro Devanagari Hindi), and GSAP
  index.html.jinja2        the composition page
ledger/                    the channel's memory, in git
  videos.yaml              every production: the story it tells (id, titles, source anchors, cast,
                           events, synopsis), status, history, hash, identity, fingerprint, costs
  research.yaml            judgments on near matches, and stories researched and dropped
  control.yaml             the kill switch, publish slot, publishing mode, pinned channel
research/topics/           topic research, one file per search: proposals with sources and scores
config.yaml                thresholds the ledger, runs and gates read
episodes/
  <slug>/                  one film (see docs/PRODUCTION.md); state.json while a run makes it
tests/                     pytest, with fixtures/sample/: a small complete film the tests check
```

## Not making a story twice

There is no list of stories to pick from. Each film's story is found by topic research
(`research/topics/`) and recorded with its production in `ledger/videos.yaml`: a fixed id, its
titles and aliases in any script, where the sources tell it (`anchors`: text and chapter range),
its characters, key events and a synopsis. A candidate (a researched proposal or an idea in a
sentence) is compared with every story already made or claimed, in this order:

1. **Same id**: a duplicate.
2. **Marked separate** (`separate_from`): different tales that share a chapter; not compared further.
3. **Overlapping source range** in the same text: a duplicate.
4. **Fingerprint**: overlap of the cast (names folded across Devanagari, IAST and English, aliases
   joined) and of the event words. **Synopsis**: TF-IDF over character n-grams. Above
   `dedupe.*_block` a duplicate, above `*_review` a near match for a person to judge. A free-text
   idea is scored by how much of it the story's text covers.
5. **Recorded judgment** (`ledger judge`): a person's "same" or "different" settles a near match.

The brief gate runs this check for the episode's `story_id`, and `approve` writes the film into
the ledger with its hash, the bible's declared identity and the film's measured fingerprint,
which the bible gate and the identity gate compare against (`sutradhar/identity.py`).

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
7. **Preview.** Build the contact sheet.
8. **Render.** HyperFrames encodes H.264 video and AAC audio.
9. **QA and review.** `qa.py` checks the MP4, the identity gate compares the fingerprint
   and `review.py` writes the review pack and `REVIEW.md`.
   `approve` signs off once every line is ticked.

## One clock

`05_timeline.yaml` is the only place a time is written. `cues.js` gives the scene `TIMELINE`,
`SHOTS`, `CAPTIONS`, `LIPSYNC` and the resolved `BLOCKING`; the score gets the same timeline as `s.timeline`. A step,
chop or stamp moves the figure and lays its sound from the same event, so picture and sound
cannot drift apart.

## What the scene reports

The engine's draw calls register what they drew while the probe runs: `registerSubject`
(joints, face, clothes, depth), `registerScale` (pixels per metre of every physical thing),
`registerGround`, `registerContact` (a tool point and its target), `registerSky` (a sun or moon
and how much of it shows), `registerPlace` (a body's floor) and `registerSolid` (a set piece's
footprint) and `registerText`. `cameraAt(t)` exports the camera track. The
picture gate measures those numbers rather than guessing from pixels.

The stage has depth (`world.js`: `HORIZON_M` 3 m, `EYE_D` 7.5 m, `depthScale`). Each probed frame
carries it: each scale item, contact and subject carries its `lane` (metres back) and `ds` (the scale
that depth is drawn at); the ground carries `hz`, the horizon's
screen y; `places` lists each body on the floor (its id, `lane`, `ds`, floor y, `span` in metres
along the ground padded by 0.10 m (`nobody_stands_on_a_body` shrinks it back to the body), `feet`, whether it is `lying`, `wet` or `wade`, who it is
`touching`, and whether it is in the `air`: flying, or its root more than 5 cm off the floor, so
the staging checks leave it out); `solids` lists each set piece's footprint (`id`, `kind`, `span`, `d`). A blocking
with no `lane`, `lanes` or `d` anywhere was written before depth (it resolves to `depth: false`,
`blocking.staged_in_depth`): its cast always stood in front of its set, so the stage registers no
solids for it. Adding any one of those fields to such a film switches solids on for every piece
in it, each at its own `d` (0 by default), and `clear_of_set_pieces` then judges the old staging
against them. So `clear_of_set_pieces` applies only to a blocking staged in depth; the starter
(`sutradhar/starter/06_blocking.yaml`) names its depths so every new film is. The picture
gate takes the depth out before it compares pixels per metre, and judges two figures as one
space only within `LANE_GAP` (0.45 m) of each other in depth. A frame from before depth, with
none of these, is judged as it was.

## Determinism

No `Math.random()` or `Date.now()` in the engine or a scene: `prng(seed)` from `core.js`. The
audio generators are seeded from the episode. The tests fail on either call, and a change that
should not alter the film is checked by probing frames and hashing the stems before and after.

Renders are not bit-identical across computers: Chrome, FFmpeg and the encoders differ. A
film made again is checked against the original with `python -m sutradhar repro compare`
(average and worst-frame SSIM, and the sound's difference in dB). Python packages are pinned
in `constraints.txt` because numpy and scipy decide the score's samples; the tool versions an
approved film was rendered with are kept in its ledger record (`made_with`).

## Outputs

Build products go to `build/<slug>/` (ignored by git). These include `audio/` (pre-mix, stems, master),
`composition/`, `preview/contact_sheet.jpg`, `output/<slug>.mp4` with `captions.srt`,
`qa_report.json` and `contact_sheet.jpg`, and `review/`. The animatic, thumbnails and
release have their own subfolders there. Art goes in `episodes/<slug>/03_art/`.
The metadata sheets live alongside the episode sources.
