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
- Characters act: poses change on story beats, hands are shaped, faces change expression and blink, and each beat's feeling reads on the face and in the body.
- Clothes cover the body in every pose; no leg, arm or head passes through clothing.
- Something moves in every frame (camera, particles, water, light).
- Titles are legible on every background (use `plate` on bright skies) and stay inside the safe zone.
- Every visual hit (impact, flash, cut) has a sound on the same cue.
- The score follows the story: each act changes instrumentation or harmony.

## Studio v2: the production pipeline (story to master)

Studio v2 runs an episode the way an animation studio does: each role writes one
document, and a gate checks it before the next role starts. An episode with
`00_brief.yaml` is a v2 episode; one without it is made the v1 way (above), unchanged.

```
python scripts/studio.py new <slug> --v2   # scaffold the documents (templates/studio/starter_v2/)
python scripts/studio.py check <slug>      # run every pre-production gate, print what fails and why
python scripts/studio.py status <slug>     # the same, as JSON
python scripts/studio.py art <slug>        # 03_art/: colour script, model sheet, style frames
python scripts/studio.py board <slug>      # 03_art/storyboard.png, one panel per shot
python scripts/studio.py make <slug>       # gates -> score -> sound gate -> master -> art -> picture gate -> render -> QA -> review pack
```

| Folder / file | Role | The gate checks |
|---|---|---|
| `00_brief.yaml` | Producer | topic set and not made before (`episodes/_registry.yaml`), allowed fps |
| `01_story/beats.yaml` | Story Writer | 3 structures considered and one chosen, hook by 3 s, turn between 35% and 85%, ending echoes the opening, beats cover the film with colours, intensity varies and peaks at or after the turn, every fact has a source, and **every beat says what each character feels** (`feel: { savitri: [grief, resolve] }`, names from `EMOTIONS` in `puppet.js`) |
| `02_bible.yaml` | Creative Director | the look exists, references say what to learn and what not to copy, 3 to 8 colours, text contrast 4.5:1, 4+ camera moves named, 3+ sound materials, a native climax move, and **at least 4 of 6 traits differ from every earlier episode** (look, structure, opening, signature shot, score shape, ending) |
| `03_art/` (generated) | Art Director | colour script, model sheet, 2 to 3 style frames exist |
| `04_shots.yaml` | Cinematographer | takes cover the film, at most 4 cuts a minute, every take 3 s or longer, a `cut_reason` for every cut, camera path keys inside their take and in order, 3+ framings across takes and keys, a close framing, a key take, a reason for every take, the signature take exists |
| `05_timeline.yaml` | Editor + Music Director | events sit within one frame of the beat grid, every text stays long enough to read (aksharas / 6 + 1.2 s), a still or slow section and a fast one, 3+ instrumentations, 2+ real silences, 2+ J/L sound bridges on cuts, 2+ key actions |
| sound gate (after the score) | Sound Designer | every timeline event has its sound within 15 ms, the held part of each hush measures -38 dB or quieter, no dead air (the mix never drops to digital silence), no abrupt cuts (no 30 dB fall within 0.1 s), the music bed never drops out for more than 1.5 s outside a hush, the low end is not heavier than the rest |
| picture gate (probe) | Animation Director | key subjects big enough when the camera is close and visibly separated from the background, every text inside the safe zone, no joint pops (a contact or a deliberate flip excepted); **one scale per frame** (every physical thing drawn at the same pixels per metre) and **real sizes** (each registered kind within its range in `world.js` KINDS); **feet on the ground** (no figure floats or sinks against the ground line); **no two heads overlap**; **tools meet their targets** at the exact frame of every timeline event with a `target` (the axe edge within 6 cm of the bark); **the camera moves smoothly** (speed, zoom rate, roll and acceleration limits, measured on the exported camera track, cuts excepted); **words clear of faces and feet** (no caption over a key character's face or feet); **sky clear of figures** (no sun or moon behind a key character, and no title or caption touching one); **sky moves naturally** (a sun or moon rises, sets or leaves the frame: it never fades, pops in or out of open sky, or jumps); **key figures stay sharp** (a key figure is lifted soft or see-through only as it enters or leaves, never in the middle of a take); **clothes cover the legs** (no leg pokes out of a skirt or sari in any pose, kneeling and striding included); **bodies clear of clothes** (no head inside another character's clothes, which reads as a dark blot through the leather); **faces alive** (every visible face blinks at least every 6 s and its expression changes); **faces match the beats** (for most of each beat, every visible character's face is within reach of a feeling the beat declares); characters the framing leaves out on purpose are not judged |
| QA (after render) | Editor | the v1 checks: format, loudness, motion, size |

**One clock for picture and sound.** `05_timeline.yaml` is the only place a time is
written. The pipeline puts it in `cues.js` as `TIMELINE` (events, texts, cues), `SHOTS`
(the shot list) and `LIPSYNC` (a jaw track for every line with a `who`, made from its Hindi
aksharas), and gives the same timeline to `score.py` as `s.timeline`. `s.foley(events)`
lays one sound per event; the scene moves feet, axes and stamps on the same event times.
Move an event and both move.

**Looks.** `createFilm({ look })` takes a look module from `templates/studio/looks/<name>/look.js`:
its grade, its finish (bloom, vignette, grain) and its own transitions. `luminous` is the v1
look. `tholu` is Andhra leather shadow-puppet theatre: lamp-lit cloth with a breathing
flicker, translucent dyed hides with carved holes, puppets that go huge and soft when lifted
toward the lamp and snap sharp when pressed on the cloth (`pressOn`, `liftOff`), words carved out of a leather plate, and `lamp` and `cloth` cuts. A new look is a new
folder; the bible's `look` names it.

**Rig v2** (`templates/studio/puppet.js`): a pose library, `act(keys, t)` key poses with
anticipation, overshoot and overlap (hands and head trail the body), `walkCycle`, springs
for secondary motion, a hand-held `tremor` (keep it at zero near a contact), and `visemeAt(LIPSYNC[who], t)` for the jaw.
**One world in metres** (`templates/studio/world.js`). A film is one continuous world:
world x runs along the ground, the ground is a world y, and `UNIT` (400) world px is one
metre. Characters are sized by their real height (`CAST[...].height`, a woman 1.58 m, a man
1.72 m, a god 2.15 m); trees, huts, doors and props take sizes in metres (`tree(L, x, y, { h: 6 })`,
`hut(L, x, y, { h: 3.9 })`, `axe(L, p, ang, upm)`). Nothing is drawn at a size chosen by eye,
so proportions hold in every framing. Draw calls report what they drew
(`registerScale`, `registerGround`, `registerContact`) and the picture gate checks it.

**No control rods.** Puppets are drawn without visible rods: a rod that is not attached to
a moving hand reads as a bug, and the gate fails any scene that draws one.

**Acting.** A puppet without a face that acts is a cut-out. Every character in a v2 film
gets an emotion track in `scene.js`, `[[t, feeling, blend seconds], ...]`, written from the
beats' `feel`, and every pose goes through `withFeel(pose, track, t)`: it sets the face
(brows up and tilted, lids, mouth curve, gaze, tears) and adds the feeling's body (head
drop, lean, jaw) on top of the action. `EMOTIONS` in `puppet.js` has fifteen: neutral,
content, joy, tender, sorrow, grief, fear, pain, effort, anger, stern, resolve, surprise,
sly and asleep; add a new one there, not in a scene. Pass `t` to `drawPuppet` so the eyes
blink (every 2.5 to 5.5 s, a different rhythm per character), and give strong feelings a
body as well as a face: grief rocks, a laugh shakes the head, joy lifts it. Change the
feeling on the story's beats, not on a timer, and blend over about half a second (a shock
can be faster). `make` puts every visible face, close up, three times in each beat into
`review/faces.jpg`, labelled with the beat's feeling: check each reads at phone size.
Features drawn in dark ink vanish on a dark hide, so a dark character gets pale `ink` in
its `CAST` spec (Yama does).

**Costume.** Clothes are built around the legs, not drawn as a fixed shape. In the tholu
look, `garment(joints, spec)` wraps a hull around discs along each thigh and shin (the hide
width plus a margin) down to the hem, rounds its corners, and hangs the border on the hem;
so a kneel, a stride or a run stays covered, and `bareCount` reports any leg point left
outside (the picture gate fails it). A new look that dresses its figures registers the
cloth's outline (`cloth`) and its uncovered count (`bare`) with `registerSubject` the same
way. Keep heads out of other characters' clothes: when one character rests their head in
another's lap, put the head on top of the thigh (not inside the skirt), have the one who
kneels shuffle in under the head as they lift it and back out before they lay it down. When
a figure has to pass another lying on the ground, draw it passing behind: give the one in
front `keepAs: "<id>"` and the one passing `behind: "<id>"` (the `tholu` look cuts the passing
figure away wherever the other covers it, both stay sharp, and nobody steps over a head).
Switch `behind` on before the two overlap and leave it on while they touch, or parts pop in
and out. Do not lift a key figure toward the lamp to pass behind.

**Sharpness.** A key figure stays pressed sharp on the cloth while it acts. Lifting it toward
the lamp (`depth`) or making it see-through (`alpha` under 1) blurs, swells and fades it, which
in the middle of an action reads as a rendering fault, not as staging; use it only as a figure
enters (`pressOn`) or leaves (`liftOff`), or for figures marked `key: false` (shadows, ghosts,
visions). The look registers each subject's `depth` and `alpha`, and the picture gate
(`key_figures_sharp`) fails a key figure that goes soft (depth over 0.12 or alpha under 0.85)
with sharp frames of it on both sides inside one take.

**Contact.** A tool that must hit something is aimed, not posed by eye: `reach(pose, spec,
{ x, y }, target, tool)` returns the pose whose tool point lands on a world target, and the
grip to hold through the swing. Give the contact event a `target` in the timeline and call
`registerContact(ctx, "<who>.<target>", toolPoint, target)` at that frame. Walks plant
their feet (step on the timeline's strike times; the swinging foot lands a step ahead and
the other does not slide); the Savitri `stepper` is the pattern. A body is not a plank:
someone lying who lifts their head (into a lap, or to sit up) keeps the legs flat and bends
at the hip (`lean`), as Satyavan does in Savitri; only a fall pivots the whole body on the
feet. A catch is part of the fall: when someone breaks a fall, the head lands already
partway up, so it never drops to the ground and bounces back into their arms. A turning
figure narrows to a third of its width and flips (`turnSquash` in the look's
`puppets.js`); it is never drawn edge-on, because a sliver of hide reads as a control rod.

**Words and sky.** Captions sit low on the screen, so frame people with their feet clear of
them, above or (when the words run without a break, as in Savitri's road) below, and never
let a zoom drag the feet through the caption band while words are up: the gate fails a
caption over a key character's face or feet. A sun or moon is far away: keep it in screen space, clip it to the sky above the ground line,
and keep it in clear sky. Behind a figure it shows through the translucent hide and reads as
sitting on the body, so where figures fill the horizon (Savitri's dawn), bring it up above
them; register it with `registerSky` and the gate fails one that sits behind a key figure or touches a title or caption.
A sun or moon comes and goes only the way a real one does: it rises or sets behind something
in front of it, or the camera leaves it behind. Never fade one in or out, and never make it
appear or vanish in open sky: a fading disc reads as a ghost (with a carved moon the carve
fades too and leaves a full ring). Draw `farHills(L, at, groundY, k)` from the look's
`scenery.js` after the sky bodies in the same scenery layer, so the hills hide what sets
behind them, and move each body with `skyPath(keys, t, setY)` from `world.js`: keys
`{ t, x, y }` in screen pixels, where `y: "set"` resolves to just below the hill line at that
x (`hillHeight(x)`), with the whole disc below the line even on a slope. The path eases into its first and last keys and never overshoots a key,
so a body rises, slows and settles. Pass the share of the disc that is on screen and above the
hills or scenery as `registerSky(ctx, id, centre, r, { vis })` and register nothing while it
is fully hidden. Tint a low sun red and warm it toward turmeric as it climbs. The gate
**sky moves naturally** fails a body drawn with alpha under 1 while it shows, one that appears
or vanishes in open sky within one take (more than 6% of its disc per frame), and one
that crosses the screen faster than 600 px a second.

**Camera** (`templates/studio/camera.js`): `pathCamera(keys, t)` moves through keys `{ t, on,
metres | framing, eyeline, hold }` with smooth (C1) motion; `on` may be a function of t so
the camera travels with a character. Framings are metres of world in the frame height
(`FRAME_M`: ews 16, ws 8, fs 2.6, ms 1.5, mcu 0.95, cu 0.6). The frame is 0.5625 times as wide
as it is high: two people 2 m apart need about 5 m of height. Pass `cameraAt(t)` to
`createFilm` so the probe exports the camera track. Prefer a few long takes; cut only when
the cut does something for the story, and write why in `cut_reason`. A big zoom change
(more than double) needs about 3 s. Follow a smooth point (a walking root, a fixed eyeline),
not a joint that keyed poses jerk around. `shotCamera` remains for v1 episodes.

**Sound v2:** veena (Karplus-Strong with gamakas), nadaswaram, mridangam strokes, talam,
shruti box; puppet-theatre foley (plank stamp, leather clack, axe chop, step, rope, lamp
flutter); `s.silence(t0, t1)` a hush; `s.bridge(t, "J"|"L", sound)`.

**Silence is a hush, never a hole.** `s.silence(t0, t1)` does not switch the mix off. The music
and ambience beds breathe out over 0.6 s ending at t0 (at an even rate in dB, the way a sound
dies in a room) and back in over 0.45 s from t1; effects and reverb that are already ringing are
left alone up to t0 and die away over the first 0.45 s of the hush, and new effects after t1
land crisp. Under the whole film a quiet room tone (seeded, filtered air, 48 dB under the loud
parts; `s.room_tone_db`, `None` turns it off) keeps the mix from ever reaching digital silence,
which a viewer hears as a dropout. Keep the music playing up to the hush: the hush is what takes
it away, so do not end a drone or bed seconds before it. The sound gate checks this on every
build: the held part of each hush (after its ring-out) measures -38 dB or quieter, **no dead
air** (no 50 ms window between the fades below -62 dB against the loud parts), **no abrupt
cuts** (the level never falls more than 30 dB in 0.1 s; a struck sound or reverb tail decays
slower than that, a mute does not) and **the music bed is continuous** (the music stem never
drops 30 dB under its usual level for more than 1.5 s outside a declared hush).

**Finish.** A look's finish runs bloom, then a tone pass, then vignette and grain. Bloom keys
only the highlights (`post.bloomFrom`, default 0.72 of full brightness) so it adds glow to the
lamp and lit cloth without laying a haze over the whole frame, which lifts the blacks and washes
the picture out. `info.tone({ contrast, saturate })` is the final contrast and colour curve
(`post.tone`, default contrast 1.1, saturate 1.08); `tholu` uses contrast 1.16 and makes its
dyes richer at the hide (`saturate(1.22) contrast(1.06)`), the way lamp light through stained
leather looks. Grade with the finish on, from the encoded MP4, not from a single frame.

**Review pack and sign-off.** `make` writes `build/studio/<slug>/review/`: a frame from every
take and every 2 s, a 0.2 s strip through each key action, every gate's report and
`REVIEW.md`, a checklist for the visual inspection the gates cannot do (proportions, contact,
feet, clipping, acting, costume, sharpness, sky, motion, camera, sound, picture, sync, text), and `faces.jpg`, the faces close up in every beat. Watch the MP4 and the strips, tick every line, then run
`python scripts/studio.py approve <slug>`: it refuses while a line is unticked, a gate failed
or the video changed after the review, and writes `review/approved.json`. Do not commit or
deliver an episode that is not approved.

**Distinctness registry.** When an episode is approved, add its six traits to
`episodes/_registry.yaml`, so the next film is checked against it.

`episodes/savitri/` is the v2 reference: Savitri and Yama in the tholu look, 56 s, no
voiceover.

## Voiceover (optional)

Set `audio.voice` in `episode.yaml` to a WAV inside the episode folder (an ElevenLabs
render, made through the legacy `build_audio.py` flow or by hand). The score is ducked
under it and mastered together. Captions for narrated studio episodes are not built in
yet; for captioned, narrated Shorts the legacy pipeline below still works.

## Legacy pipeline

The original five-command narrated pipeline (`build_audio.py`, `preview_frames.py`,
`render_and_qa.py`, `publish_youtube.py`) and its project BGM/SFX files are unchanged and
still work. Studio stops at a reviewed, QA-checked MP4; it never uploads anything.
