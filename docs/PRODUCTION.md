# Making an episode

How each part of a film is made: the documents, the picture, the sound, and what the gates and
the reviewer hold them to. [The runbook](RUNBOOK.md) says in which order; this guide says how.
`tests/fixtures/sample/` is a small complete episode the tests check (a king, his guard and a
sage, 24 s, captions only); `episodes/chandra-kshaya/` is a full narrated film.

```
python -m sutradhar new <slug>                  scaffold episodes/<slug>/ from the starter
python -m sutradhar check <slug>                every pre-production gate, with what fails and why
python -m sutradhar status <slug>               the same, as JSON
python -m sutradhar plan <slug>                 the director's shots for film.mjs, and the plan gate
python -m sutradhar storyboard <slug>           a frame per shot, the cast sheet, the continuity gate
python -m sutradhar storyboard <slug> --approve  sign it off once looked at
python -m sutradhar score <slug>                the sound only: score and master
python -m sutradhar make <slug>                 the whole film: gates, sound, picture, render, QA, review pack
python -m sutradhar qa <slug>                   check build/<slug>/output/<slug>.mp4 again
python -m sutradhar approve <slug>              sign off once every line of review/REVIEW.md is ticked
```

Exit code 0 means success, 2 a failed gate or QA check, 1 an error.

## The episode

```
episodes/<slug>/
  00_brief.yaml              Producer: topic, story_id, format, duration, audience, voice: true, limits
  01_research/dossier.yaml   Researcher: sources, quoted facts, variants, verdict
  01_research/topic.yaml     the topic research's ranking (written by run)
  01_story/beats.yaml        Story writer: the arc, the hook, the turn, beats with intensity, emotion and who is in them
  01_story/script.yaml       Story writer: every line, the facts it rests on, its direction, who it names off screen
  01_story/read_through.yaml Story editor and owner: the read-through and the owner's approval
  voice/                     the narration takes and manifest.json (committed)
  02_bible.yaml              Director: tone, palette, cast, places, music, sound world
  03_timeline.yaml           Editor and music director: line times, sections, events, hushes, bridges
  film.mjs                   the picture: a cast and a chain of plates, written with the theatre library
  score.py                   compose(s, cues): music, effects and beds from the timeline and the plan
  episode.yaml               title, duration, fps, seed, extra cues, the mix
  04_release.yaml            Hinglish title, description, tags, hashtags, thumbnail
```

| Document | The gate checks |
|---|---|
| `00_brief.yaml` | the topic set and not made before (the ledger), the claimed `story_id`, a format that is switched on, a length it allows, an allowed fps |
| `01_research/dossier.yaml` | `research.min_sources` sources including the text or a translation, facts quoted word for word with refs, variants decided, verdict go |
| `01_story/beats.yaml` | a chosen structure, the hook inside `story.max_hook_s`, the turn within `story.min_turn_share`..`story.max_turn_share`, one incident told whole, contiguous beats with colours, sourced facts, every beat saying who is in it |
| `01_story/script.yaml` | `script.min_hooks` hooks weighed, no cliché opening, every line resting on quoted facts, numbers matching the sources, Devanagari, the spoken time within budget, no cliffhanger |
| `01_story/read_through.yaml` | this very script read through, every question in `story_edit.questions` answered yes with reasons, the owner's `approved: true` |
| `02_bible.yaml` | 3 to 8 colours; every character from `theatre/cast`, once each; everyone the story has is cast and named; every place a set in `theatre/sets` (or `film`); a playable ensemble led by its lead; a known mode and tonic; a sound world |
| `03_timeline.yaml` | times inside the film, cues on the beat grid, readable captions without collisions, ordered sections, a reason for every silence, word-synced events on their words |
| the takes | every spoken line has a take and a slot, no two overlap, speech ends inside the film |
| the director's plan | every plate placed in a place the bible lists, shots paced like the references (`film.shot_s`, `film.max_shot_s`), no move repeated in one place, cuts carrying the film (`film.max_transition_share`) |
| the storyboard | everyone a beat puts on stage is seen in it; whoever the narration names is on screen while it is said (unless the line lists them `offscreen`); captions in the Shorts safe zone and off faces |
| the score | every timeline event heard on time, the music bed never dropping out, hushes that ring out, no dead air, no sound cut off while ringing, the band and tonic the bible declares |
| the mix | the finished mix with the narration: no dead air or hard cut, every line clear of the bed |
| the render | the film measured against the reference films (`film.reference`): it moves as much, holds still as rarely, is never boxed in by walls, and its music never drops |
| QA | format, length, loudness, true peak, size, no frozen or black stretch |

### Formats

A film names its `format` in the brief; `short` is the only one switched on, and what a brief that
says nothing gets. `config.yaml` `formats` holds all that depends on it: the picture's size, the
longest length, the safe area captions stay in, and any other setting the format changes. Never
write a frame size, a length limit or a safe area anywhere else: in Python ask `film_config` and
`format_of` (`sutradhar/config.py`), in the theatre library use `W` and `H` from
`theatre/core/frame.mjs`. New places and props are drawn to fill `W` by `H`, so they serve a wide
picture too. Switching on another format is the owner's decision.

## The picture standard

Every film is a lamp-lit puppet theatre, drawn after the reference Shorts the channel studied:
painted wooden string puppets with visible pins, flat ornamented colour and one warm ink line,
before layered paper scenery with the sun, moon and stars hanging on threads, finished with a
warm bloom, a heavy vignette and coarse grain. What it holds to:

- **Characters.** Each character has one design in `theatre/cast` and looks the same in every
  shot and every film: the same face, hair, crown, colours and costume (see
  [Characters](#characters)). No two characters can be taken for each other. Natural
  proportions on full builds (the head about a seventh of the height); faces act (brows, eyes,
  mouth) and bodies breathe and sway between gestures, never frozen. Clothes drape over the legs
  in every pose.
- **Gods and places are recognisable.** Shiva with his matted jata, crescent, blue throat, third
  eye and serpent; Somnath as a Maru-Gurjara temple on its sea wall. Research a figure or a place
  before drawing it, and draw it after its tradition.
- **Cinema, not a slideshow.** The director (`theatre/stage/direct.mjs`) shoots every plate: a
  new place opens wide, the camera comes closer as the beat's intensity rises, it always moves
  (in on tension, back or up on release, across a group), a god is seen from below, anger tilts
  the frame, loss looks down. Shots change on the narration's phrases, every 2 to 4 s; cuts carry
  the film, with a dissolve for a new place, a dip for time passing, a flash for divine light.
- **Never boxed in.** The frame stays inside the painted set; no wall or drape frames the sides.
  Curtains close only at the curtain call.
- **Every word on screen.** Whoever the narration speaks of is on screen while it is said; the
  moon in the sky is Chandra, a shadow on the cloth is whoever casts it.
- **Always alive.** Something moves in every frame: the camera, breathing puppets, swinging
  lamps, drifting dust.
- **Captions and thumbnails** stay the channel's own: backgroundless Noto Sans Devanagari phrases
  bottom-centre, the spoken word lit in gold; a 9:16 Hinglish lockup in the upper sky.

## The film

`film.mjs` declares a cast and a chain of plates; the library does the rest.

```js
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { film, chain } from '../../theatre/film.mjs';
import { shoot } from '../../theatre/stage/direct.mjs';
import { puppet } from '../../theatre/stage/puppet.mjs';
import { seaShore } from '../../theatre/sets/shore.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

const { plates, plate } = chain();

// starts on word 0 of the line `tapas`, 0.4 s early; shows Chandra on the shore
plate(['tapas', 0, -0.4], { place: 'sea', on: [330, 1640, 1.15], shot: 'full' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);                        // the camera the director planned
  seaShore(fr, t, { moon: 0.1 });           // the place, from the library
  puppet(fr, S.chandra, [[sh.t0, 'sit'], [sh.t0 + 1.5, 'namaste']], t, 330, 1640, 1.15);
});

export default film({ seed: 20261220, plates, cast: () => ({ chandra: humanoid(CAST.chandra) }) });
```

- **A plate** starts at `[line id, word index, offset]` of the narration (or at seconds) and
  lasts until the next. Its spec says what it shows: `place` (a bible place), who to look at
  (`on: [x, ground, scale]`) or a point (`focus: [x, y]`), and only where it matters `shot`
  (establish, wide, full, medium, close, extreme), `angle` (low, high, dutch), `move` (push,
  pull, panL, panR, rise, sink), `group`, `time` (time passes: a dip), `divine` (a flash). A
  fourth argument fixes the transition in (`{ kind: 'cut', dur: 0 }`). Write one plate per
  phrase, so no shot outstays its line.
- **The cast** builds each puppet with `humanoid(CAST.<name>)` (a kin's extra with
  `CAST.nakshatra(k)`), exactly as the library designs it, and the puppet carries the
  character's id on screen. A film never changes a character inline (`{ ...CAST.daksha, crown }`
  is not Daksha and fails the cast gate); a change a character needs is made in `theatre/cast`
  for every film. The bible maps the story's ids to library characters (`id: king`,
  `identity: yudhishthira`).
- **A performance** is keys `[[t, pose], ...]` of `POSES` (`theatre/rig/poses.mjs`: stand,
  namaste, bless, point, kneel, sit, lie, bow and more) or `{ j, face, hands }`; `puppet()`
  breathes, blinks and sways it, plants the feet, and registers who is on screen.
- **Times the sound shares** come from the timeline: `S.event('curse-strike')`; a word's time is
  `S.word(line, w)`. Never write a time by hand that the sound also needs.
- **What is on screen without a puppet** says so: `fr.appear(ctx, 'shiva', x, y, r)` (the library
  already does it for the moon, a shore linga and the Somnath temple); a silhouette names its
  figures, `silhouette(fr, draw, { who: ['daksha'] })`.
- **The library**: `theatre/sets/` draws places (`nightStage`, `palace`, `court`, `fields`,
  `seaShore`, `somnath`, `nakshatraWheel`, `cloth`), `theatre/props/` the things in them (sky
  bodies on threads, trees, water, lamps, temples, effects such as `bolt`, `mantra`, `mandala`),
  `theatre/stage/` the camera, plates, curtains, captions and posters. Look at a figure with
  `node theatre/tools/castsheet.mjs shiva,chandra out.png`.

Render single frames while you work:
`node theatre/render.mjs --episode <slug> --stills 12,40.5 --out build/stills` (after
`python -m sutradhar plan <slug>` has exported the data).

## The score

`score.py` defines `compose(s, cues)` and places sounds on the score's buses. `s.timeline` is the
timeline with every word-synced event placed on its word; `s.shots` is the director's plan.

- **A bed that never stops**: `s.drone`, `s.shruti`, `s.pad` under the whole film.
- **The lead carries each section**: `s.lead(t0, t1, mood, step_hz, 'bansuri', start=last)`
  composes a raag line for the section's mood (`sutradhar/audio/melody.py` `MOODS`) and returns
  its last note, so the next line picks up from it and the melody runs on across cuts.
- **One sound per event**: `s.foley(tl["events"])`, and the story's hits (`s.hit`, `s.thunder`,
  `s.conch`, `s.bell`) on their events.
- **The picture's changes heard**: `s.transitions()` sounds every dissolve, dip, flash, door and
  curtain the director chose.
- **Places heard**: `s.ambience(bed, points)` for each section's `environment` (a bed in
  `sutradhar/audio/sfx.py` `BEDS`).
- **Quiet**: a `pauses` entry dips the music under a moment; a `silences` entry (with its reason)
  is a held breath of at most a few tenths of a second; the music bed never stops under the
  narration.

Instruments and effects are synthesized (`sutradhar/audio/instruments.py`, `sutradhar/audio/sfx.py`):
tanpura, bansuri, santoor, sitar, veena, ravanhatta, nadaswaram, tabla, mridangam, dholak, damru,
shankh, temple bell, swarmandal, jaltarang, shruti box and more (`NAMES` lists them).

## Narration and captions

One narrator voices every spoken line with ElevenLabs `eleven_v4`
([ElevenLabs](INTEGRATIONS.md#elevenlabs)). Each take is placed at its timeline text's `t0`, and
the mix prepares the voice the way a dialogue editor would: `audio.voice_clarity` (a clean-up EQ),
`audio.de_ess_db`, `audio.voice_rooms` (the space the voice is in), and where a line would stand
less than `audio.voice_clear_db` over the score, the bed dips further under it, by at most
`audio.voice_clear_max_db`. The mix gate holds every line `sound.min_voice_over_bed_db` clear.

Captions come from the timeline's texts and the takes' word times: phrases of at most
`caption_style.max_phrase_aksharas` aksharas, split on Hindi clause, postposition and compound-verb
boundaries, drawn bottom-centre inside the format's safe area (`formats`) with the spoken word lit;
`output/captions.srt` carries them for YouTube.

## Characters

A character is one design, kept once in `theatre/cast` and cast the same in every film. Look a
character up in its tradition before drawing it, and draw what the tradition says sets it apart:
Brahma's four faces and four arms, the Vedas, mala and kamandalu, his long white beard and
jata-mukuta; Daksha as a proud king of middle years, curled hair going grey, a short dark beard
and curled moustache, a kirita and a sceptre; Shiva's jata, crescent, third eye, blue throat,
serpent, tiger skin and trishul. The rig draws such attributes from the design, so a fix there
reaches every film: Shiva's Vasuki is coiled once round his neck with its tail down his chest, and
its five hoods spread behind the far shoulder above the head and arms, where no pose hides them (a
test holds every pose to that). Every figure is drawn in one house style, set by the approved
Shani Dev design: flat colour inside a thin dark outline, a profile head and neck cut in one piece
with a small almond eye, a frontal torso with a gold collar band and a sash from the back shoulder
to the front hip, slim tube limbs pinned with gold studs at the joints, plain gold bands, booted
feet, and a knee-length dhoti of two panels with a pleated fall (a sari for women). Every
character is made with `character()` (`theatre/cast/canon.mjs`):

```js
export const daksha = character({
  id: 'daksha',
  about: "Daksha Prajapati, Brahma's son ... (Bhagavata Purana 4.2-4.7; Shiva Purana, Rudra Samhita 2).",
  marks: ['kirita crown', 'curled hair', 'grey streaks', 'curled moustache', 'short beard', 'shawl', 'holds a sceptre'],
  skin: '#c99868',
  hair: { color: '#2a2420', style: 'curls', streak: '#a8a29a' },
  face: { moustache: 2.2, curl: true, tilak: 'line', beard: { color: '#3a3430', style: 'short' } },
  crown: { type: 'kirita', jewel: '#2f8a6a' },
  ...
});
```

- `about` says who the character is and from which source; `marks` name at least two things a
  viewer knows them by, from `MARKS` in `theatre/cast/canon.mjs`. Each mark is tested against the
  design, so a mark claimed is a mark drawn.
- The rig's vocabulary is wide on purpose: hair (`fall`, `cap`, `curls`, `mane`, `wild`, `braid`,
  `veil`, a `streak` of grey), beards (`full`, `long`, `short`), moustaches (with a `curl`),
  crowns (`tiered`, with its own `tiers`, `plume` and `finial` when a design needs them, `kirita`,
  `jatamukuta`, `jata`, `flame`), ear ornaments (`rim`, `drop`), garment `motif`s, extra `heads` and `arms`, an
  `upper` cloth (`shawl` or the sacrificer's `hide`), a star `tikka`, and what each hand
  `holds` (lotus, kamandalu, Vedas, mala, sceptre, staff, mace, bow). A character the vocabulary
  cannot tell apart is a reason to add to it in `theatre/rig/humanoid.mjs`, never to settle for a
  recolour.
- Extras who stand together are a kin, `kin(name, size, make)`: the nakshatras, a court of
  devas. They may resemble each other, never a named character, and no two are the same picture.
- No two characters look alike. `python -m sutradhar cast` draws every figure alone and compares
  the head (face, hair, crown, beard) and the whole figure picture to picture, against
  `config.yaml` `film.cast` (`likeness`, `head`); a pair too close is named with the marks they
  share, which is where to make one of them different. Try a new design before adding it:
  `python -m sutradhar cast --try designs.json`.
- The designs are locked in `theatre/cast/canon.lock.json`, so a recurring character keeps its
  look from film to film. A deliberate redesign is locked with `python -m sutradhar cast --lock`
  and committed with it; films already made are made again from their own source commit.

The library gate runs with the pre-production gates, and the cast gate checks the puppets each
`film.mjs` builds before the plan, the storyboard and the render.

## Making what the film needs

The library is where a film starts, never a limit on it. When the story needs a character,
creature, place, prop, effect, instrument or sound the library lacks, build it, as well as the
reference films would show it. Never stand in a near miss, stage around the gap or cut a beat
because nothing draws it. Decide while writing the bible, not when a gate fails.

| The film needs | Add it to |
|---|---|
| a character | a design made with `character()` in `theatre/cast/` (in the file of its source), exported from `theatre/cast/index.mjs` ([Characters](#characters)); a crown, hair style, garment or attribute the rig lacks in `theatre/rig/humanoid.mjs`, with its mark in `theatre/cast/canon.mjs` |
| a place | a function in `theatre/sets/` that draws it, so the bible can name it |
| a prop, building or effect | `theatre/props/` |
| a shot, transition or camera behaviour | `theatre/stage/` (the director, the plates, the composer) |
| a sound effect or an ambience | `sutradhar/audio/sfx.py` (`BEDS` for an ambience) |
| an instrument | `sutradhar/audio/instruments.py` |

Only what this one story has (a god's particular transformation) stays in `film.mjs` or `score.py`.
What you build is drawn in the theatre look, deterministic (`prng(seed)`), and registers what is on
screen (`puppet()` or `fr.appear`). Look at it on the cast sheet or a still before the film uses it,
and add a test where it can break.

## Review and QA

`make` builds `build/<slug>/review/`: `shots.jpg` (every planned shot), `beats.jpg` (the middle
of every beat), `timeline.jpg` (every 2 s), `cast.png` (the model sheet), `measures.json` (the
film against the references), `continuity.json` (the sound across every cut), every gate's
report, and `REVIEW.md`, the checklist of what the gates cannot judge: characters, costume,
acting, camera, transitions, places, continuity, picture, sound, sync, captions and story. Watch
the film, tick only what holds for the whole film, then `python -m sutradhar approve <slug>`: it
refuses while a line is unticked, a gate failed or the video changed after the review.

QA (`output/qa_report.json`, fail-closed): 1080x1920 at the declared fps and length, H.264
yuv420p with AAC 48 kHz stereo, loudness within 0.5 LU of `master.lufs` and the true peak at or
under `master.true_peak`, at most 128 MiB, no shot frozen over 2.5 s, no black gap but the ends.
