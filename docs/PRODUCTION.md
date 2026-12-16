# Making an episode

An episode is a folder of production documents plus a scene and a score. Each document is one
role's work, and a gate checks it before the next role starts, the way an animation studio
runs. `tests/fixtures/sample/` is a small complete example the tests check: a king and a sage
in the house look, 24 s, no voiceover.

```
python -m sutradhar new <slug>       scaffold episodes/<slug>/ from the starter
python -m sutradhar check <slug>     run every pre-production gate, print what fails and why
python -m sutradhar status <slug>    the same, as JSON
python -m sutradhar art <slug>       03_art/: colour script, model sheet, style frames
python -m sutradhar board <slug>     03_art/storyboard.png, one panel per take
python -m sutradhar score <slug>     make and master the sound only
python -m sutradhar preview <slug>   sound, composition and a contact sheet
python -m sutradhar animatic <slug>  the film as held frames (every 0.5 s and each shot) over the finished sound
python -m sutradhar make <slug>      gates, score, sound gate, master, art, picture gate, render, QA, review pack
python -m sutradhar qa <slug>        re-check build/<slug>/output/<slug>.mp4
python -m sutradhar approve <slug>   sign off once every line of review/REVIEW.md is ticked
```

Exit code 0 means success, 2 a failed gate or QA check, 1 an error.

## Hard rules

- Draw the visuals in code. Synthesize music and effects in `sutradhar/audio/` without
  samples. Only the optional spoken performances may use ElevenLabs.
- No 3D libraries, no Blender, no image generation.
- Every frame is a pure function of time: no `Math.random()`, no `Date.now()`; use
  `prng(seed)`. Seed the sound generators too. See [Determinism](ARCHITECTURE.md#determinism).
- 1080x1920, 30 fps (24, 25 or 60 allowed), H.264 yuv420p, AAC 48 kHz stereo, at most 55 MiB.

## The folder

```
episodes/<slug>/
  episode.yaml        title, duration, fps, seed, fonts, extra cues, optional voice, master target, notes
  00_brief.yaml       Producer: topic, audience, limits
  01_story/beats.yaml Story Writer: structure, hook, turn, beats with feelings, sourced facts
  02_bible.yaml       Creative Director: references, palette, camera grammar, the film's identity
  03_art/             art makes the colour script, model sheet and style frames. board adds the storyboard.
  04_shots.yaml       Cinematographer: shot design, camera path keys and cut reasons
  05_timeline.yaml    Editor and Music Director: tempo, sections, cues, events, texts, hushes, bridges
  06_blocking.yaml    Animation Director: cast, set, walks, acting, feelings, sky, light, camera (the scene kit)
  scene.js            the picture: the starter stages 06_blocking.yaml with the kit; signature hooks only
  score.py            compose(s, cues): music, effects and beds from the timeline
  01_research/dossier.yaml  Researcher: sources, quoted facts, variants (before any story document)
  01_story/script.yaml      every line the film says or shows, each citing its facts
  01_story/read_through.yaml  Story Editor: the script read through as a newcomer hears it (narrated films)
  voice/              narration takes and manifest.json (made by the voice stage; narrated films)
  07_release.yaml     Hinglish title, description, tags, hashtags, cover frame (before publishing)
```

Any other file in the folder (a prop, an image) is copied into the composition as it is.

## Documents and gates

| Folder / file | Role | The gate checks |
|---|---|---|
| `00_brief.yaml` | Producer | topic set, `story_id` a free catalog story not made before (the ledger), allowed fps |
| `01_research/dossier.yaml` | Researcher | 2+ sources incl. the text or a translation, 3+ facts quoted word for word with refs, variants decided, verdict go |
| `01_story/script.yaml` | Story Writer | every line rests on quoted facts, numbers come from them, no cliffhanger, Devanagari, spoken lines present for narrated films |
| `01_story/read_through.yaml` | Story Editor | before any take: this very script read through, each question in `story_edit.questions` answered yes with its reason (narrated films) |
| `01_story/beats.yaml` | Story Writer | chosen structure, opening interest and turn placed within the film, contiguous beats with colours, every fact has a source, and **every beat says what each character feels** (`feel: { savitri: [grief, resolve] }`, names from `EMOTIONS` in `puppet.js`) |
| `02_bible.yaml` | Creative Director | references say what to learn and what not to copy, 3 to 8 colours, text contrast 4.5:1, camera approach, playable ensemble, sound world, native move and distinct identity |
| `03_art/` (generated) | Art Director | colour script, model sheet, 2 to 3 style frames exist |
| `04_shots.yaml` | Cinematographer | named takes with positive durations cover the film, reasons for shots and cuts, ordered camera path keys inside their takes, a key take for visibility checks, the signature take exists |
| `05_timeline.yaml` | Editor + Music Director | beat and offbeat cues match the grid, readable captions, ordered sections, valid action timings, an environment per section and an audio plan for each cut in v2 |
| `06_blocking.yaml` | Animation Director | every actor is cast from the kit's archetypes and named in the cast, every time resolves (a number, a cue, `cue+0.5`, `step:sage#3`, `shot:arrive`, `end`) and sits inside the film, every move and feeling is in the vocabulary, walks have steps that the camera can see, camera takes are in the shot list and their keys inside their take, and every key holds an actor who is on stage |
| sound gate (after the score) | Sound Designer | every timeline event has its sound within 15 ms, the held second half of each exceptional silence measures -38 dB or quieter, no dead air (the mix never drops to digital silence), no abrupt cuts (no 30 dB fall within 0.1 s), sound falls no faster than a room lets it (config `sound.max_fall_db_per_s`) outside a declared cut, no effect stops dead while ringing, the music bed never drops out for more than 1.5 s outside a hush, the low end is not heavier than the rest |
| mix gate (after the master) | Re-recording Mixer | the finished mix with its voices: no dead air, no cut that stays down, no fall faster than a room, every line clear of the score under it |
| picture gate (probe) | Animation Director | key subjects big enough when the camera is close and visibly separated from the background, every text inside the safe zone, no joint pops (a contact or a deliberate flip excepted); **one scale per frame** (every physical thing drawn at the same pixels per metre) and **real sizes** (each registered kind within its range in `world.js` KINDS); **feet on the ground** (no figure floats or sinks against the ground line); **no two heads overlap**; **tools meet their targets** at the exact frame of every timeline event with a `target` (the axe edge within 6 cm of the bark); **the camera moves smoothly** (speed, zoom rate, roll and acceleration limits, measured on the exported camera track, cuts excepted); **words clear of faces and feet** (no caption over a key character's face or feet); **sky clear of figures** (no sun or moon behind a key character, and no title or caption touching one); **sky moves naturally** (a sun or moon rises, sets or leaves the frame: it never fades, pops in or out of open sky, or jumps); **key figures stay sharp** (a key figure is lifted soft or see-through only as it enters or leaves, never in the middle of a take); **clothes cover the legs** (no leg pokes out of a skirt or sari in any pose, kneeling and striding included); **bodies clear of clothes** (no head inside another character's clothes, which reads as a dark blot through the leather); **faces alive** (every visible face blinks at least every 6 s and its expression changes); **faces match the beats** (for most of each beat, every visible character's face is within reach of a feeling the beat declares); **flies along its way** (a figure in the air covering more than its own length a second keeps its body, feet to head, within 40 degrees of the way it moves for all but a moment: a flare, a turn, a dive or a climb pass, and so does a drop with its feet first; constants `FLIGHT_*` in `gates/picture.py`); **joints move smoothly** (no joint starts, stops or turns dead between drawings: its change of speed, in its own body lengths a second, stays under `JERK`, read drawing to drawing for a look on twos, cuts, contacts, turns and story size changes excepted); **planted feet hold** (a foot carrying the weight drifts no more than 6 cm along the ground through a stance); **poses read on a phone** (the figure that plays each key action, its `who` in the timeline or else the biggest key figure on screen, fills at least 12% of the frame and holds a hand clear of its body line for most of the action; a figure the story shrinks is left out; constants in `gates/motion.py`); characters the framing leaves out on purpose are not judged |
| QA (after render) | Editor | format, loudness, motion, size (below) |

## The scene kit

Most of a film is the same few things: a cast, a set, walks, acting, a sky, a light and a camera.
The kit draws them from `06_blocking.yaml`, so a new film is written mostly as data. What the
kit does not have yet, the film makes (see [Making what the film needs](#making-what-the-film-needs)). The stage (`engine/kit/stage.js`) knows nothing about how the
picture is drawn: it hands every drawing to the house look's kit (`engine/look/kit.js`).

- **The kit contract.** `engine/look/kit.js` exports `look` (grade, finish, its own
  transitions), `FONTS`, `TRANSITIONS` (its own cuts and their lengths), `MOTION` (`step`:
  characters drawn on ones), `SET` (the set library), `castOf` (from `cast.js`, whose
  `ARCHETYPES` is the cast library), `upmOf`, `surface(c, env)`, `layer(c, fn)`,
  `backdrop(L, env)`, `ground(L, y, env)`, `drawFigure(c, pose, spec, o)`, `enter(t, t0)` (its
  entrance), `caption`, `plate`, `POSTER` (the thumbnail headline's colours) and `PAL` (the
  palette, for a film's own scene code). `env` carries the time, the camera, the light (`at`,
  `dim`, `warm`), the `backdrop`, `ground` and `sky` from the blocking, and the drawing number.
  The gates read the cast, set and transition tables straight from the kit
  (`gates/engine_data.py`).
- **Shared rig** (`engine/figure.js`, `engine/puppet.js`): the garment that drapes around the
  legs, placement, reach and turning, and the subject and scale registration every figure
  needs. The arms hang from shoulders set `shoulderW` from the spine (the house puppets are
  broad), while the hands still aim from the spine, so a namaste meets in the middle. The look
  draws the body on the solved joints.
- **Cast** (`engine/look/cast.js`): child, youth, hero, king, queen, brahmin, sage, warrior,
  maiden, deity, demon, rakshasi, vanara (a tail) and naga (a serpent body and a fan of hoods).
  An actor takes an archetype and may change its dress (colours as `PAL` names or `[r, g, b]`:
  `skin`, `cloth`, `border`, `crown`, `height`, `build`, `hair` ...).
- **Set** (`engine/look/kit.js` `SET`): tree, hut, altar (fire keys), gate (Yama's door),
  cow, fort (a golden walled city on the horizon), pavilion (a palace arch over the stage),
  throne, emblem and flame, plus sky bodies on a sky path and the far backdrop: faceted
  mountains lit on their lamp side, a low ridge and bushes (`backdrop: { height, ridge,
  bushes }`). The ground is a lit clearing of earth or the sea (`ground: { kind: sea, flow,
  swell }`: rows of curling waves).
- **Acting**: walks on step times (planted feet, arm swing, hip drop), turns, poses from
  `puppet.js` `POSES` with their fields, hits on events, feelings from `EMOTIONS`, jaw from
  `LIPSYNC`. Characters are drawn at the held time (`motion.step` 2 holds each pose two frames;
  the house look moves on ones) while the camera moves on every frame.
- **Flight** (`flight(pose, path, t, o)` in `tracks.js`): a figure in the air is posed from the
  way it moves, not from a fixed pose. Faster than its cruise speed it lies along its way, head
  first, turned about its chest (`pivot`), climbing or diving as the path does; slower, it swings
  upright toward the pose the blocking gave, with a flare as it brakes into a hover. The film
  chooses the path, the cruise speed (`o.cruise`, metres a second), the body it flies with
  (`o.body`), how closely it follows a climb (`o.follow`) and how hard it flares (`o.flare`);
  `flyCycle` adds the kick and bob on top. A deliberate tumble or a fall is the film's own pose.
- **Follow-through** (`engine/kit/follow.js`): what hangs off a body (a tail, crown ribbons,
  a scarf, a garment's hem) trails its moves and settles after them. The stage replays each
  figure's last moments through a damped spring and hands the look a `drag` in the pose; the
  look bends its chains by it (`bendChain`). A film tunes it per character in the cast's
  `dress` (`follow: {freq, damping, stream, max}`, or `follow: false` for a stiff costume),
  and turns the crown ribbons off with `ribbons: false`.
- **Times** are always the timeline's names: a number, a cue, `cue+off`, an event as
  `type:who#n` or `type#n`, `shot:<id>`, or `end`. The blocking gate checks them.
- **Shared pieces** (`engine/kit/walk.js`, `tracks.js`, `takes.js`): the stepper, event lookup,
  the light track, the base transitions (`cut`, `dissolve`, `flash`, `whip`, `dip`) and
  captions.

## Making what the film needs

The libraries are where a film starts, never a limit on it. Every picture and sound is made in
code, so nothing is missing for want of an asset: when the story needs a character, creature,
prop, place, weather, effect, instrument or sound that the kit and `sutradhar/audio/` do not
have, build it, as well as the best films in the house look would show it. Never stand in a
near miss (a generic demon for the one the source describes, a whoosh for a conch, a hut for a
palace), never stage around the gap, and never cut a beat because nothing draws it. Decide
while planning the film (the bible's cast and setting, the shots, the score's sound list), not
when a gate fails.

**Where it goes.** If another story could use it (a kind of being, a chariot, a river bank, a
bow, rain, a temple bell, a horse's hooves), it goes into the shared library, so every film
after this one has it. If it belongs to this story alone (Surasa's mouth widening, the shrinking
Hanuman), it goes in the film's own `scene.js` hooks or `score.py`.

| The film needs | Add it to |
|---|---|
| a kind of character | `engine/look/cast.js` `ARCHETYPES` (body, build, height, dress); a body the puppets cannot carry (a wing, a hood, an extra head or arm) in `engine/look/figures.js`, registering what it draws |
| a set piece, prop, building or place | a drawing in `engine/look/set.js` and an entry in `engine/look/kit.js` `SET` (`half`, `draw`); it registers its real size (`registerScale`) under a kind in `engine/world.js` `KINDS`, with a new kind and its real-world range when none fits |
| a backdrop, ground, sky or weather | `engine/look/kit.js` (`backdrop`, `ground`) and `engine/look/look.js`, as a field the blocking names |
| an effect on screen (fire, water, dust, light, magic) | `engine/look/` (a drawing the set or a hook calls) |
| a sound effect | a seeded generator in `sutradhar/audio/sfx.py`; in `FOLEY` when a timeline event type should sound by itself |
| an ambience | `sutradhar/audio/sfx.py` `BEDS`, so a section's `environment` can name it |
| an instrument | `sutradhar/audio/instruments.py` |

**Rules for what you build.**

- It is drawn in the house look: the palette (`PAL`), the ink line, the lamp light and the
  puppet's jointed parts. A new piece is never a second look or a per-film style.
- Drawn in Canvas2D, synthesized in numpy: no AI-generated picture, music or sound, no sample
  or recording, no 3D. Deterministic: `prng(seed)` in the engine, seeded audio generators.
- Real sizes, registered, so the picture gate judges it like everything else.
- A new library piece leaves every other film as it was. Adding an entry changes nothing else;
  if you changed shared drawing or sound code, probe a fixed set of frames of the sample film
  and of each approved film and hash their audio stems before and after, and compare
  ([Changing the house look](#changing-the-house-look)).
- Test it: `tests/test_look.py` and `tests/test_audio.py` read the libraries; add a case that
  draws or sounds the new piece. Then `pytest`, `ruff check . && ruff format --check .` and
  `node --check` on every JavaScript file you touched.
- Look at it and listen to it before the film uses it: `python -m sutradhar art <slug>` shows
  a new character on the model sheet and in the style frames; the animatic shows it moving.
- It is part of the film's commit. An `auto` run commits the library files it changed with its
  episode after the checks above pass (ruff, `node --check`, the whole test suite); files that
  were already changed when the run started, or any that fail a check, are left uncommitted
  and the run's result lists them (`library_left`).

## The craft rules

**One clock for picture and sound.** `05_timeline.yaml` is the only place a time is
written. The pipeline puts it in `cues.js` as `TIMELINE` (events, texts, cues), `SHOTS`
(the shot list) and `LIPSYNC` (a jaw track for every line with a `who`, made from its Hindi
aksharas), and gives the same timeline to `score.py` as `s.timeline`. `s.foley(events)`
lays one sound per event; the scene moves feet, axes and stamps on the same event times.
Move an event and both move.

**The house look.** Every film is drawn in one look, Bommalata (`engine/look/`), after the
painted leather puppets of Andhra: opaque jointed puppets in saturated flat colour (turmeric,
vermilion, emerald, indigo, lac) with one warm-black ink line, gold borders, beaded jewellery
and tall crowns; broad chests, big almond eyes and a strong profile; on a charcoal night stage
whose lamp glows amber from behind faceted mountains, over a lit clearing. `look.js` holds the
palette (`PAL`), the line, the sky, backgroundless Hindi captions (Noto Sans Devanagari with
word sync, no box or speaker name, anchored above the Shorts bottom bar; titles in Rozha One)
and the finish; `figures.js` draws the puppets on the solved
joints; `cast.js` and `set.js` are the libraries; `kit.js` is the contract. Its own cuts are
`lamp` (the lamp cupped and opened) and `curtain` (a painted cloth swept across). A film makes
the look its own by what it stages in it: its palette accents, its set and sky, its camera and
its music. There is no second look and no per-film switch: change the house look itself, for
every film, or not at all.

**Rig** (`engine/puppet.js`): a pose library, `act(keys, t)` key poses with
anticipation, overshoot and overlap (hands and head trail the body), a hand-held `tremor` (keep it at zero near a contact), and `visemeAt(LIPSYNC[who], t)` for the jaw.
**One world in metres** (`engine/world.js`). A film is one continuous world:
world x runs along the ground, the ground is a world y, and `UNIT` (400) world px is one
metre. Characters are sized by their real height (an archetype's `height`, a woman 1.58 m, a man
1.72 m, a god 2.15 m); trees, huts, doors and props take sizes in metres (`tree(L, x, y, { h: 6 })`,
`hut(L, x, y, { h: 3.9 })`). Nothing is drawn at a size chosen by eye,
so proportions hold in every framing. Draw calls report what they drew
(`registerScale`, `registerGround`, `registerContact`) and the picture gate checks it.

**No control rods.** Puppets are drawn without visible rods: a rod that is not attached to
a moving hand reads as a bug, and the gate fails any scene that draws one.

**Acting.** A puppet without a face that acts is a cut-out. Every character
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
Check every dark-skinned character's face (a deity in indigo, a demon) at phone size in
`faces.jpg`: the eyes and brows must still read.

**Costume.** Clothes are built around the legs, not drawn as a fixed shape. A sari or skirt
is `garment(joints, spec)` (`engine/figure.js`): a hull around discs along each thigh and
shin down to the hem, its corners rounded, the border on the hem. A dhoti is two baggy legs
and a hip wrap built on the solved joints (`dhotiCloth` in `engine/look/figures.js`), mitred
at the knee so a bent knee stays wrapped. Either way a kneel, a stride or a run stays covered,
and `bareCount` reports any leg point left outside (the picture gate fails it). Keep heads out of other characters' clothes: when one character rests their head in
another's lap, put the head on top of the thigh (not inside the skirt), have the one who
kneels shuffle in under the head as they lift it and back out before they lay it down. When
a figure has to pass another lying on the ground, draw it passing behind: give the one in
front the higher `z` (the puppets are opaque, so the one drawn first passes behind, both stay
sharp, and nobody steps over a head). Do not fade a key figure to pass behind.

**Sharpness.** A key figure stays sharp while it acts. Lifting it into the dark (`depth`) or
making it see-through (`alpha` under 1) blurs and fades it, which in the middle of an action
reads as a rendering fault, not as staging; use it only as a figure enters (the kit's
`enter`, set by an actor's `enter` time) or leaves, or for figures marked `key: false`
(shadows, ghosts, visions). The look registers each subject's `depth` and `alpha`, and the picture gate
(`key_figures_sharp`) fails a key figure that goes soft (depth over 0.12 or alpha under 0.85)
with sharp frames of it on both sides inside one take.

**Contact.** A tool that must hit something is aimed, not posed by eye: `reach(pose, spec,
{ x, y }, target, tool)` returns the pose whose tool point lands on a world target, and the
grip to hold through the swing. Give the contact event a `target` in the timeline and call
`registerContact(ctx, "<who>.<target>", toolPoint, target)` at that frame. Walks plant
their feet (step on the timeline's strike times; the swinging foot lands a step ahead and
the other does not slide); the kit's `stepper` (`engine/kit/walk.js`) is the pattern. A body is not a plank:
someone lying who lifts their head (into a lap, or to sit up) keeps the legs flat and bends
at the hip (`lean`); only a fall pivots the whole body on the
feet. A catch is part of the fall: when someone breaks a fall, the head lands already
partway up, so it never drops to the ground and bounces back into their arms. A turning
figure narrows to a third of its width and flips (`turnSquash` in `engine/figure.js`); it is never drawn edge-on, because a sliver of hide reads as a control rod.

**Words and sky.** Captions sit low on the screen, so frame people with their feet clear of
them, above or (when the words run without a break) below, and never
let a zoom drag the feet through the caption band while words are up: the gate fails a
caption over a key character's face or feet. A sun or moon is far away: keep it in screen space, clip it to the sky above the ground line,
and keep it in clear sky. Behind a figure it reads as sitting on the body, so where figures
fill the horizon, bring it up above them; register it with `registerSky` and the gate fails one that sits behind a key figure or touches a title or caption.
A sun or moon comes and goes only the way a real one does: it rises or sets behind something
in front of it, or the camera leaves it behind. Never fade one in or out, and never make it
appear or vanish in open sky: a fading disc reads as a ghost (with a carved moon the carve
fades too and leaves a full ring). The kit's backdrop draws the blocking's `sky` bodies first
and the mountains, ridge and bushes over them, so they hide what sets behind them, and moves
each body with `skyPath(keys, t, setY)` from `world.js`: keys `{ t, x, y }` in screen pixels,
where `y: "set"` resolves to just below the backdrop's line at that x (`skyline` in
`engine/look/set.js`), with the whole disc below the line even on a slope. The path eases into its first and last keys and never overshoots a key,
so a body rises, slows and settles. Pass the share of the disc that is on screen and above the
hills or scenery as `registerSky(ctx, id, centre, r, { vis })` and register nothing while it
is fully hidden. Tint a low sun red and warm it toward turmeric as it climbs. The gate
**sky moves naturally** fails a body drawn with alpha under 1 while it shows, one that appears
or vanishes in open sky within one take (more than 6% of its disc per frame), and one
that crosses the screen faster than 600 px a second.

**Camera** (`engine/camera.js`): `pathCamera(keys, t)` moves through keys `{ t, on,
metres | framing, eyeline, hold }` with smooth (C1) motion; `on` may be a function of t so
the camera travels with a character. Framings are metres of world in the frame height
(`FRAME_M`: ews 16, ws 8, fs 2.6, ms 1.5, mcu 0.95, cu 0.6). The frame is 0.5625 times as wide
as it is high: two people 2 m apart need about 5 m of height. Pass `cameraAt(t)` to
`createFilm` so the probe exports the camera track. Choose a hold, camera move or cut according to what the viewer should notice. Explain cuts in
`cut_reason`. Follow a smooth point (a walking root, a fixed eyeline),
not a joint that keyed poses jerk around.

**Sound:** veena (Karplus-Strong with gamakas), nadaswaram, mridangam strokes, talam,
shruti box; puppet-theatre foley (plank stamp, leather clack, axe chop, step, rope, lamp
flutter); `s.silence(t0, t1)` a hush; `s.bridge(t, "J"|"L", sound)`.

## Pacing

Choose the duration and rhythm for this story and audience. Decide what the viewer needs
to notice, understand or feel, and whether performance, framing, a cut, sound or stillness
best carries it. Use the recorded takes at their natural speed. At normal playback, check
where attention drifts or an idea needs more time. Change only what helps the story.

`voice times` lists recorded speech slots. Allow for caption reading and sound tails in the
edit. The starter uses word timings to keep caption phrases readable within their line.
Older films retain their original caption formatting.

## Audio version 2

The starter sets `sound_version: 2` in the timeline. Unversioned films use the legacy
score, word tracks, two silences and mix for reproducibility. To revise an existing film,
preserve the source and output first. Set the version, add a location to every section,
choose each cut's sound, remove obsolete silence calls and adopt the starter audio settings.

**Plan by ear.** Name each section's `environment` using a bed from `sfx.BEDS`. Shape each
location with `s.ambience` over the whole film. Keep it stable across camera changes.
Crossfade different locations with overlapping ramps. Give every picture cut exactly one
`bridges` entry at its shot start. A `carry` names the continuing bed. A `crossfade` names
the pair as `hearth to breeze`. A `J` or `L` names a matching `s.bridge` label. For J the
length is the time before the cut, for L the time the source continues after it. The
source buffer must straddle the cut and retain energy on both sides. Use one placement for
a continuing note. Never retrigger it just to mark the cut.

**Quiet beats.** Use `pauses` with start, end, depth_db and reason to recess the direct
music smoothly. Keep the environment, Foley, voices and tails. There is no pause quota.
A rare near-silence needs a matching reason in `silence_reasons` for each `silences` entry,
a matching score call and listening review. Hard stops fail. Keep required cues outside
exceptional silences. Let every source decay before its buffer ends.

**Actions.** Use the same step or contact event for motion and sound. The optional
`material` selects another generator (e.g. bare, heavy) while preserving the step event.
An explicit ID stays stable when other events move. Mark key effects `priority: story`.
Use `sync: word` with line, word, optional occurrence and the actual time t from that take.
A wrong word or time fails the voice gate. Gestures, contacts, anticipation and beat-grid
cues have different intentions. Write an effect only when the action or story calls for it.
The timeline carries all times. For v2 use the current starter settings in episode.yaml.

**Listening checks.** Review `audio/continuity.json` for effect levels, masking warnings,
pauses, line adjustments and cut measurements. Cue levels estimate each source's strongest
20 ms after automation. The mixed bus is checked at that point as well. Listen to verify
whether the effect actually reads. Check the full movie, including the end, at fixed volume
in stereo and mono. Review every exception and listen through every transition before sign-off.
The legacy ringing, fall-rate, dead-air, voice clarity and musical coverage tests still apply.
The AAC delivery check compares duration, envelope and alignment against the master,
checks mono compatibility, clipping, sustained holes and the configured true peak ceiling.

## Finishing and review

The look's finish runs its grade, then bloom, a tone pass, vignette and grain. Bloom keys
only the highlights (`post.bloomFrom`, default 0.72 of full brightness) so it adds glow to the
lamp and the gold without laying a haze over the whole frame, which lifts the blacks and washes
the picture out. `info.tone({ contrast, saturate })` is the final contrast and colour curve
(`post.tone`, default contrast 1.1, saturate 1.08); the house look keeps its night deep and
its dyes rich (`engine/look/look.js` `finish`). Grade with the finish on, from the encoded MP4, not from a single frame.

**Review pack and sign-off.** `make` writes `build/<slug>/review/`: a frame from every
take and every 2 s, a 0.2 s strip through each key action, every gate's report and
`REVIEW.md`, a checklist for the visual inspection the gates cannot do (proportions, contact,
feet, clipping, acting, costume, sharpness, sky, motion, camera, sound, picture, sync, text), and `faces.jpg`, the faces close up in every beat, and `motion/`: every shot at half speed and an
onion skin through each key action (its drawings over one another, older ones fainter), where
a pop, a slide or cloth that does not follow through shows. Watch the MP4 and the strips, tick every line, then run
`python -m sutradhar approve <slug>`: it refuses while a line is unticked, a gate failed
or the video changed after the review, and writes `review/approved.json`. Do not commit or
deliver an episode that is not approved.

**Identity.** YouTube's Partner Program does not pay for "inauthentic" content: videos that
look made from a template with little variation from one to the next. So every film must be
its own film, and two checks hold that line (`sutradhar/identity.py`):

- **Declared**, in the bible gate. The bible's `identity` (music with its ensemble, mode,
  tonic, tempo, meter and form, sound world, structure, opening, signature, ending), with its
  palette, camera grammar and the cuts its shot list uses, is compared with every film already
  made. A shared band (more than half the instruments), the same mode and meter, the same sound
  world, a palette under 12 Lab units away, the same set of cuts, a camera grammar or a story
  shape whose content words mostly match all fail it. Every film shares the house look, so its
  medium, motion and lettering are not compared: a film is its own by its story, staging,
  palette accents, camera and music. The band must be playable (names
  from `sutradhar/audio/instruments.py`) and the sound gate checks the score plays exactly
  that band and pitches it on the declared tonic.
- **Measured**, after the render (step 9 of `make`). The film's picture (a Lab colour
  histogram, how busy its lines and textures are, how much it moves) and its score before any
  voice (harmony as a pitch-class profile, spectrum, brightness, onsets) are reduced to a
  fingerprint and compared with every approved film's. At 0.85 or more in picture, or 0.75 or
  more in sound (0 nothing alike, 1 the same), the film fails, whatever its bible says. Every
  film shares the house look, so the picture threshold sits above what two different stories in
  it measure (0.715 for the first two; see the runbook, "Remaking a film in the house look").

`approve` writes the bible's identity and the film's fingerprint (`output/fingerprint.json`)
into the ledger (`ledger/videos.yaml`), so the next film is checked against it. A film that is
already approved is not judged against itself. Use [the reproduction workflow](RUNBOOK.md#making-a-film-again)
to compare a new render with the original.

## QA (fail-closed, `output/qa_report.json`)

1. 1080x1920, the declared fps, duration matching `episode.yaml`.
2. H.264 yuv420p video, AAC 48 kHz stereo audio.
3. Loudness within 0.5 LU of the target, true peak at or below the ceiling.
4. File at most 55 MiB.
5. No take frozen longer than 2.5 s; no black gaps except the fades at the ends.

## Narration (optional)

A brief with `voice: true` is narrated: the voice stage makes one ElevenLabs take per spoken
line of `01_story/script.yaml` (see [ElevenLabs](INTEGRATIONS.md#elevenlabs)), the voice gate checks each at
its timeline text's `t0`, and `make` renders the narration track and mixes the score's stems
under it. Version 2 processes each take separately and keeps speaker stems. The starter
sets a 4.5 dB music ride, a 1 dB environmental ride, lighter Foley and protected story
effects. A delay-compensated speech-band adjustment on music makes extra space for words.
Use speaker_trim_db and line_trim_db mappings for expressive exceptions. Inspect
audio/dialogue_report.json for the applied gain. Direction tags are excluded from the
spoken times used by captions, the jaw track and word cues.

For legacy episodes (audio/duck.py), the voice track is known in advance, so
music and beds start to dip 0.3 s before a line, hold through the short pauses inside it, and
come back over 0.7 s after it. `audio.voice_duck_db` in `episode.yaml` (9 dB) sets how far music
and beds dip and `audio.duck_effects` (0.4) the share of that for effects, so a wave or a whoosh
under a line is still heard. The take's own word times drive the captions' check and the
puppets' mouths.
Before the mix the voice is prepared the way a dialogue editor would (audio/dialogue.py), each
pass a setting the film may change: `audio.voice_clarity` scales a clean-up EQ (high-pass at
80 Hz, a small dip in the boxy low mids, a lift around 3 kHz so words read on a phone speaker);
`audio.de_ess_db` is the most the "s" band (5-9.5 kHz) is turned down, and only while it
outweighs the body of the voice; `audio.voice_rooms` puts the voice in the scene's space over
time (keys `{t: seconds or cue, room: open | chamber | hall | cave | dry}` or a room of the
film's own `{size, wet, bright}`; more presets in config.yaml `sound.rooms`). Where a line would
still stand less than `audio.voice_clear_db` (6 dB) over the score in the speech band (a quiet
line, a loud bar), the bed dips further under that line, by at most `audio.voice_clear_max_db`.
The mix gate's `voices_clear_of_the_bed` holds every line at least `sound.min_voice_over_bed_db`
(3 dB) over the rest of the mix for most of the time its words sound.
Captions come from the timeline's texts (`output/captions.srt`, which retains speaker labels for
CC accessibility). On screen, V1 renders pure backgroundless `Noto Sans Devanagari` text centred at
`caption_style.bottom_y` (`1506 px`, above the Shorts bottom UI), stripping speaker prefixes and
splitting lines longer than `caption_style.max_phrase_aksharas` (`21`) along Hindi postposition,
genitive and compound-verb boundaries; each active spoken word highlights in gold from its word timestamp.

Before `make`, `python -m sutradhar animatic <slug>` draws a frame every half second and one
just inside each new take, holds each over the mastered sound with the narration, and writes
`build/<slug>/animatic/animatic.mp4` (540x960) and a contact sheet. Watch it for the story,
the pacing, the voices and the framing: a change there is a minute's work, after the render an
hour's.

## Changing the house look

There is one look, `engine/look/`, and every film is drawn in it. Change it there, for every
film, never with a per-film switch or a second kit:

- `look.js`: the palette (`PAL`), the ink line, the sky, the V1 caption and title renderers, the cuts
  (`look.transitions`) and the `finish(ctx, t, info)` (grade, bloom, tone, vignette, grain
  through `info`).
- `figures.js`: the puppets drawn on the solved joints. Everything it draws registers itself
  (subjects, cloth and bare count, crown) so the picture gate can judge it.
- `cast.js` (`ARCHETYPES`) and `set.js` with `kit.js` (`SET`, `TRANSITIONS`, `MOTION`): the
  libraries a blocking may use, which grow whenever a film needs something they lack
  ([Making what the film needs](#making-what-the-film-needs)). The gates read them from these files
  (`sutradhar/gates/engine_data.py`), so a new archetype or set piece needs no Python change;
  every set piece registers its real size (`registerScale`) under a kind in `world.js` `KINDS`.
- A change to the look changes every film made after it, and a remade film too: probe a fixed
  set of frames of the sample film and of each approved film before and after, and compare.
  `tests/test_look.py` checks the contract, the libraries and that a dhoti covers the legs
  in every pose.

## Publishing

An approved film is packaged from `07_release.yaml` (`python -m sutradhar package <slug>`) and,
in `auto` runs with `publishing: on`, uploaded private and scheduled for the next free daily
slot (6:30 PM IST). See [packaging](RUNBOOK.md#package), [publishing](RUNBOOK.md#publish),
[sync](RUNBOOK.md#sync) and [YouTube verification](INTEGRATIONS.md#youtube).
