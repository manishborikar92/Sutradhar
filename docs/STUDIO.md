# Sutradhar Studio

Sutradhar Studio is the default way to make a Short. It exists so that every video
comes out the same way, at the same quality: film-graded animation, effects, a score and
sound effects made entirely in code, mastered and checked automatically. An episode is a
small folder; the engine supplies everything else.

```
python scripts/studio.py new <slug>        # scaffold episodes/<slug>/ from the starter
python scripts/studio.py preview <slug>    # score + master + contact sheet (about 1 minute)
python scripts/studio.py make <slug>       # finished MP4 with a QA report (a few minutes)
python scripts/studio.py score <slug>      # audio only
python scripts/studio.py qa <slug>         # re-check an existing render
```

Outputs go to `build/studio/<slug>/` (never committed): `audio/` (pre-mix, stems,
`master_mix.wav`), `composition/` (the mounted HyperFrames project), `preview/contact_sheet.jpg`,
and `output/<slug>.mp4` with `contact_sheet.jpg` and `qa_report.json`.

## Hard rules

- No AI-generated visuals or audio. No samples or recordings. Every picture is Canvas2D,
  every sound is synthesized in `scripts/sutradhar/studio/audio/`. ElevenLabs is used only
  for an optional voiceover; a video renders fully without one.
- No 3D libraries, no Blender, no image generation.
- Every frame is a pure function of time: no `Math.random()`, no `Date.now()`; use
  `prng(seed)`. Every sound is deterministic too (seeded generators). The same episode
  renders the same file every time. `tests/test_studio_*.py` enforce this.
- 1080x1920, 30 fps (24/25/60 allowed), H.264 yuv420p, AAC 48 kHz stereo, at most 55 MiB.

## An episode

```
episodes/<slug>/
  episode.yaml   title, duration, fps, seed, fonts, cues, optional voice, master target, sources
  scene.js       one draw function per shot + createFilm({...}).mount()
  score.py       compose(s, cues): music, effects and ambience on a timeline
  (anything else: extra props or images, copied into the composition as-is)
```

`cues` are named times in seconds. The pipeline writes them to a generated `cues.js`
(`CUES`, `META`) for the picture and passes the same dict to `compose()` for the sound, so
an impact in the picture and the hit in the score land on the same frame. Change a cue in
one place and both move.

`episodes/gangavataran/` is the reference episode: six shots, two rigged characters with
hand acting, storm, vortex, water, sunrise, Hindi title cards, a full synthesized score.
Copy its patterns. `templates/studio/starter/` is the minimal two-shot example that
`studio.py new` copies.

## The picture engine (`templates/studio/`, mounted as `./engine/studio/`)

| File | What it gives a scene |
| --- | --- |
| `core.js` | Canvas size and safe zones, easing (`smooth`, `easeOut`, `easeBack`, `spring`), windows and ramps (`win`, `ramp`), colour mixing, `prng`, camera noise (`shakeN`, `driftN`), Catmull-Rom paths (`pathAt`), keyframe tracks. |
| `film.js` | `createFilm({ duration, shots, post, fonts })`: shot list with per-shot grade and entry transition (`cut`, `dissolve`, `flash`, `whip`, `dip`), and the post stack applied to every frame: soft-light grade, bloom, zoom blur on flash cuts, vignette, throttled film grain, fade in/out. `GRADES` holds the house looks (cosmic, dusk, storm, divine, mountain, golden, fire, night, temple). `camera()` for push-ins, pans and shake; `flash()` for impacts. |
| `vfx.js` | Glow, god rays, lightning, starfields, parallax ridges, mist, particles, rain, motes, water ribbons with flowing texture and caustics, title cards and subtitles (each with an optional legibility plate). |
| `rig.js` | The character rig: blended poses and expressions, IK arms, shaped hands with finger poses, eyes, brows, mouth, jewellery, cel shading. `acting([[start, end, pose], ...], lt)` turns a list of story beats into smooth pose blends; `poseTrack` does the same for any keyed value. |
| `characters/*.js` | Finished characters on the rig: `drawShiva` (with `throat` 0..1 for the blue Neelkantha glow), `drawBhagiratha`, `drawKing` (crown, long coat with sleeves, palettes `royal` and `sun`) and `drawChild` (a young boy, with `oneLeg`, `tears` and `sob`). Add new ones here, built from rig parts, so every episode can reuse them. A palette with `sleeve` colours draws costume sleeves with bare hands. |
| `props.js` | Shared scene props: `chakra`, `shankh`, `lotus`, `mandorla` (divine light body), `palace` skyline, `tree`, `moon` with phases, `ocean`, `clouds` and `diya`. |

The legacy primitives in `templates/core/` (`canvas_primitives.js`, `character_primitives.js`,
`seek_runtime.js`) are mounted as `./engine/core/` and still usable.

## The sound engine (`scripts/sutradhar/studio/audio/`)

| Module | Contents |
| --- | --- |
| `dsp.py` | Envelopes, filters (static and time-varying), noise, panning, synthetic hall reverb. |
| `theory.py` | Tonic Sa = D by default, ragas as scales, chords. |
| `instruments.py` | Tanpura, pads, bells, santoor, bansuri (with glides), sitar, tabla bols, damru, low drums, brass, strings, shankh. All physically modelled or additive, no samples. |
| `sfx.py` | Whoosh, thunder, riser, reverse swell, impact, splash, sparkle, birds, fire, metal, gong, heartbeat, footsteps, rumble, and full-length beds (wind, rain, roar, babble, fire, drone). |
| `score.py` | `Score`: a timeline with music, sfx and ambience buses plus a shared reverb send. High-level verbs (`drone`, `pad`, `melody`, `arpeggio`, `theka`, `ostinato`, `build_into`, `hit`, `thunder`, `whoosh`, `ambience`, `duck`) so a score reads like a cue sheet. Renders a pre-mix and stems. |
| `master.py` | Mastering through FFmpeg: compression, gain match to the target loudness, oversampled true-peak limiting. Optional voiceover premix with sidechain ducking (6.5:1). |

Targets: -14 LUFS integrated (within 0.5), true peak at or below -1.5 dBTP.

## Quality bar (what `make` checks, and what a reviewer checks)

Automatic, fail-closed (`qa_report.json`):

1. 1080x1920, declared fps, duration matches `episode.yaml`.
2. H.264 yuv420p video, AAC 48 kHz stereo audio.
3. Loudness -14 LUFS within 0.5, true peak at or below -1.5 dBTP.
4. File at most 55 MiB.
5. No shot frozen longer than 2.5 s; no black gaps except the fades at the ends.

By eye, on the contact sheet and the video:

- Every shot has its own grade and a motivated transition; nothing is flat or ungraded.
- Characters act: poses change on story beats, hands are shaped, faces change expression.
- Something moves in every frame (camera, particles, water, light).
- Titles are legible on every background (use `plate` on bright skies) and stay inside the safe zone.
- Every visual hit (impact, flash, cut) has a sound on the same cue.
- The score follows the story: each act changes instrumentation or harmony.

## Voiceover (optional)

Set `audio.voice` in `episode.yaml` to a WAV inside the episode folder (an ElevenLabs
render, made through the legacy `build_audio.py` flow or by hand). The score is ducked
under it and mastered together. Captions for narrated studio episodes are not built in
yet; for captioned, narrated Shorts the legacy pipeline below still works.

## Legacy pipeline

The original five-command narrated pipeline (`build_audio.py`, `preview_frames.py`,
`render_and_qa.py`, `publish_youtube.py`) and its project BGM/SFX files are unchanged and
still work. Studio stops at a reviewed, QA-checked MP4; it never uploads anything.
