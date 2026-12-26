# Making an episode

How each part of a film is made: the documents, the picture, the sound, and what the gates and
the reviewer hold them to. [The runbook](RUNBOOK.md) says in which order; this guide says how.
`tests/fixtures/sample/` is a small complete episode the tests check (a king, his guard and a
sage, 24 s, captions only).

```
python -m sutradhar new <slug>                  scaffold episodes/<slug>/ from the starter
python -m sutradhar check <slug>                every pre-production gate, with what fails and why
python -m sutradhar status <slug>               the same, as JSON
python -m sutradhar plan <slug>                 the director's shots for film.mjs, the plan gate and the action gate
python -m sutradhar storyboard <slug>           a frame per shot, the cast sheet, the continuity gate
python -m sutradhar storyboard <slug> --approve  sign it off once looked at
python -m sutradhar score <slug>                the sound only: score and master
python -m sutradhar make <slug>                 the whole film: gates, sound, picture, render, QA, review pack
python -m sutradhar qa <slug>                   check build/<slug>/output/<slug>.mp4 again
```

Exit code 0 means success, 2 a failed gate or QA check, 1 an error.

## The episode

```
episodes/<slug>/
  00_brief.yaml              Producer: topic, story_id, format, audience, voice: true, limits
  01_research/dossier.yaml   Researcher: sources, quoted facts, the people, variants, verdict
  01_research/topic.yaml     the topic research's ranking (written by run)
  01_story/tellings.yaml     Story writer: three ways to tell it, and the one chosen
  01_story/story.yaml        Story writer: scenes (intensity, emotion, who is in them) of moments, said, shown or held
  01_story/reading.yaml      Fresh reader: what someone who had never met the story made of it (written by run)
  voice/                     the narration takes and manifest.json (committed)
  02_bible.yaml              Director: tone, palette, cast, places, music, sound world
  03_timeline.yaml           Editor and music director: sections, events, pauses, bridges
  02_staging.yaml            Director: key scenes staged two or three ways (staging/*.mjs), and the picks
  choices.yaml               the advice this film goes against, and why
  approvals.yaml             the owner's yes at the two stops (written by run)
  film.mjs                   the picture: a cast and a chain of plates, written with the theatre library
  score.py                   compose(s, cues): what is played over the steady bed, from the timeline and the plan
  episode.yaml               title, fps, seed, extra cues, the mix
  04_release.yaml            Hinglish title, description, tags, hashtags, thumbnail
```

| Document | The gate checks |
|---|---|
| `00_brief.yaml` | the topic set and not made before (the ledger), the claimed `story_id`, a format that is switched on, an allowed fps |
| `01_research/dossier.yaml` | `research.min_sources` sources including the text or a translation, facts quoted word for word with refs, variants decided, verdict go |
| `01_story/tellings.yaml` | `story.tellings` of them, small and different; the one the fresh reader kept, or a reason |
| `01_story/story.yaml` | every claim resting on quoted facts, every number theirs (in words or digits), nothing `kept_back` let out early, a length the format allows, Devanagari, no worn opening, no cliffhanger, every scene saying who is in it; as advice, `story.first_thought_s`, `story.silence_s` and no line said twice |
| `01_story/reading.yaml` | this very script read by a fresh reader, who would tell it on; every point it raised changed or answered; as advice, `story.after_story_s` and a shape unlike the last films' |
| `02_bible.yaml` | 3 to 8 colours; every character from `theatre/cast`, once each; everyone the story has is cast and named; every place a set in `theatre/sets` (or `film`); an ensemble of the instruments the channel keeps, led by its lead; a known mode and tonic; a sound world |
| `03_timeline.yaml` | times inside the film, cues on the beat grid, readable captions, ordered sections in places the channel keeps, word-synced events on their words |
| the takes | every spoken line has a take, and its place in the film |
| `02_staging.yaml` | `film.staging` scenes and options, the opening and the turn among them, every option drawn, no two the same picture, a pick with its reason |
| the director's plan | every plate placed in a place the bible lists, shots paced like the references (`film.shot_s`, `film.max_shot_s`), no move repeated in one place, cuts carrying the film (`film.max_transition_share`) |
| the storyboard | everyone a beat puts on stage is seen in it; whoever the narration names is on screen while it is said (unless the line lists them `offscreen`); captions in the format's safe area and off faces |
| the score | the sound never breaks (`sound_never_breaks`), the background stays steady, effects ring out, only sounds the channel keeps, every one of them on time, the band and tonic the bible declares |
| the mix | the finished mix with the narration: it never breaks, its background stays steady, every line is clear of the bed |
| the render | the film measured against the reference films (`film.reference`): it moves as much, holds still as rarely, is never boxed in by walls, and its sound never breaks |
| QA | format, length, loudness, true peak, size, no frozen or black stretch |

### Rules and advice

Most checks are strict: facts, continuity, clear narration, no gap or hard cut in the sound, a picture
that works. Some are advice, craft rules that usually make a better film: how long a shot holds,
how many camera moves, which colours, how soon the first thought lands, being unlike the last films. A report marks
these `advice`. Follow them, or break one on purpose: name the check in `choices.yaml` with what the
film gains, in a sentence. The owner reads every such choice before the film is scheduled, and a rule
that three films have broken is put to them to drop. The list is `ADVICE` in
`sutradhar/gates/common.py`.

### Formats

A film names its `format` in the brief; one that names none gets `default_format`. This guide is true
of every film. What a format changes stands in two places only: its numbers in `config.yaml` `formats` (the
picture's size, the longest length, the safe area captions stay in, and every other setting that depends on it),
and how such a film is told in its own guide in [docs/formats/](formats/). The run names
the guide with every step (`format_guide`): read it before the story. Never
write a frame size, a length limit or a safe area anywhere else: in Python ask `film_config` and
`format_of` (`sutradhar/config.py`), in the theatre library use `W` and `H` from
`theatre/core/frame.mjs`. New places and props are drawn to fill `W` by `H`, so they serve a wide
picture too. Switching on another format is the owner's decision.

## The picture standard

Every film is a lamp-lit puppet theatre, drawn after the reference films the channel studied:
painted wooden string puppets with visible pins, flat ornamented colour and one warm ink line,
before layered paper scenery with the sun, moon and stars hanging on threads, finished with a
warm bloom, a heavy vignette and coarse grain. What it holds to:

- **Characters.** Each character has one design in `theatre/cast` and looks the same in every
  shot and every film: the same face, hair, crown, colours and costume (see
  [Characters](#characters)). No two characters can be taken for each other. Natural
  proportions on full builds (the head about a seventh of the height); faces act (brows, eyes,
  mouth) and bodies breathe and sway between gestures, never frozen. Clothes drape over the legs
  in every pose.
- **Gods and places are recognisable.** A god wears and holds what the texts give them; a temple is
  built in the style of its region. Research a figure or a place before drawing it, and draw it
  after its tradition.
- **Cinema, not a slideshow.** The director (`theatre/stage/direct.mjs`) shoots every plate: a
  new place opens wide, the camera comes closer as the beat's intensity rises, it always moves
  (in on tension, back or up on release, across a group), a god is seen from below, anger tilts
  the frame, loss looks down. Shots change on the narration's phrases, at the format's pace; cuts carry
  the film, with a dissolve for a new place, a dip for time passing, a flash for divine light.
- **Never boxed in.** The frame stays inside the painted set; no wall or drape frames the sides.
  Curtains close only at the curtain call.
- **Every word on screen.** Whoever the narration speaks of is on screen while it is said; a face
  in the moon or a shadow on the cloth counts as whoever it is.
- **What they do is true.** An arrow leaves the bow, flies point first and lands on the one it was
  aimed at; a hand holds what it touches; two who act on each other stand on one ground, face each
  other and keep their size; whoever acts, whoever it is done to and the weapon are in the frame.
- **One light, one shadow.** Each figure casts one shadow, its own, from its own feet, away from the
  light. A shadow of another shape is only for a story about that shadow.
- **A calm face.** No one smiles unless the moment asks for it.
- **Always alive.** Something moves in every frame: the camera, breathing puppets, swinging
  lamps, drifting dust.
- **Captions and thumbnails** stay the channel's own: backgroundless Noto Sans Devanagari phrases
  bottom-centre, the spoken word lit in gold; a Hinglish lockup in the upper sky.

## The film

`film.mjs` declares a cast and a chain of plates; the library does the rest.

```js
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { film, chain } from '../../theatre/film.mjs';
import { shoot } from '../../theatre/stage/direct.mjs';
import { puppet } from '../../theatre/stage/puppet.mjs';
import { nightStage } from '../../theatre/sets/night.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

const { plates, plate } = chain();

// starts on word 0 of the line `prayer`, 0.4 s early; shows the king before the hut
plate(['prayer', 0, -0.4], { place: 'hut', on: [330, 1640, 1.15], shot: 'full' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);                        // the camera the director planned
  nightStage(fr, t, { moon: 0.5 });         // the place, from the library
  puppet(fr, S.king, [[sh.t0, 'sit'], [sh.t0 + 1.5, 'namaste']], t, 330, 1640, 1.15);
});

export default film({ seed: 20261220, plates, cast: () => ({ king: humanoid(CAST.yudhishthira) }) });
```

- **A plate** starts at `[line id, word index, offset]` of the narration (or at seconds) and
  lasts until the next. Its spec says what it shows: `place` (a bible place), who to look at
  (`on: [x, ground, scale]`) or a point (`focus: [x, y]`), and only where it matters `shot`
  (establish, wide, full, medium, close, extreme), `angle` (low, high, dutch), `move` (push,
  pull, panL, panR, rise, sink), `group`, `time` (time passes: a dip), `divine` (a flash). A
  fourth argument fixes the transition in (`{ kind: 'cut', dur: 0 }`). A moment without words starts a
  plate by its name (`['m2']`), and the silence after a line as `['m1', 'hold', 0]`. Write one plate per
  phrase, so no shot outstays its line.
- **The cast** builds each puppet with `humanoid(CAST.<name>)` (a kin's extra with
  `CAST.nakshatra(k)`), exactly as the library designs it, and the puppet carries the
  character's id on screen. A film never changes a character inline (`{ ...CAST.<name>, crown }`
  is no longer that character and fails the cast gate); a change a character needs is made in `theatre/cast`
  for every film. The bible maps the story's ids to library characters (`id: king`,
  `identity: yudhishthira`). One who takes another shape lists the library characters they appear as
  (`forms: [<name>, ...]`), and is on screen whenever any of them is.
- **A performance** is keys `[[t, pose], ...]` of `POSES` (`theatre/rig/poses.mjs`: stand,
  namaste, bless, point, kneel, sit, lie, bow and more) or `{ j, face, hands }`; `puppet()`
  breathes, blinks and sways it, plants the feet, and registers who is on screen.
- **An action** comes from `theatre/actions/index.mjs`, never by hand: `shoot` (archery), `give`,
  `strike`, `hurl` (a thrown weapon), `bowTo` (joined palms, or touching the feet), `snatch`, `grapple`,
  `embrace`, `offer` (laying something down before someone), `menace` (a weapon raised over someone, and held) and `curse` (words that strike). Make it once in
  the film's `cast` from two `player`s and the times the story gives, and draw it in the plate; both
  bodies, what passes between them and the shadows are then exact ([an example](#an-action)).
- **The light** is the place's: `moonlight(fr, [x, y])` (`theatre/stage/light.mjs`) after the set is
  drawn, with the point the light comes from. Every puppet of that frame then stands in it: a lit
  rim, a shaded far side, and its own shadow. Keep the light on the same side of a figure in every
  shot of a place. A story about a shadow gives `puppet()` its `shadow: { rig, story: 'why' }`.
- **A smile** is asked for: `puppet(..., { face: { smile: 0.3 } })`.
- **Depth**: a set paints each part at its own distance (`theatre/stage/depth.mjs`), so the camera moves
  through it. `forest` has two more parts, drawn after the puppets: `canopy` (leaves overhead) and
  `nearLeaves` (ferns at the lens). A set is sized by the picture, so it fills any format.
- **Times the sound shares** come from the timeline: `S.event('blessing')`; a word's time is
  `S.word(line, w)`. Never write a time by hand that the sound also needs.
- **One who is in the air** is a player with `aloft: true`, and casts no shadow. One seen as a dark shape
  against a light is drawn, then darkened: `drawDark(fr, rig, pose, color, amount)` (`theatre/stage/light.mjs`).
- **What is on screen without a puppet** says so: `fr.appear(ctx, '<id>', x, y, r)` (a library
  place or prop that stands for a god already does it); a silhouette names its
  figures, `silhouette(fr, draw, { who: ['king'] })`.
- **The library**: `theatre/sets/` draws places (`nightStage`, `forest`, `mountain`, `courtyard`, `pillar`, `nightSea`,
  `starTerrace`, `openSky`, `sacrificeHall`, `farmland`, `cloth` and more), `theatre/props/` the things in them (sky
  bodies on threads, the moon and its phases, leaves and lotuses, lamps, temples, effects such as `glowText`, `mantra`, `shatter`),
  `theatre/stage/` the camera, plates, curtains, captions and posters. Look at a figure with
  `node theatre/tools/castsheet.mjs arjuna,bhima out.png`.

### An action

```js
import { player, shoot as archery } from '../../theatre/actions/index.mjs';

cast: (S) => {
  const arjuna = humanoid(CAST.arjuna), bhima = humanoid(CAST.bhima);
  return {
    // player(rig, x, ground, scale, options): at least 1.8 body heights apart for archery
    duel: archery({ by: player(arjuna, 200, 1500, 0.6), to: player(bhima, 880, 1500, 0.6, { flip: true }), releases: [S.event('shot-1'), S.event('shot-2')], after: 'break' }),
  };
},
// in a plate: both of them; or, in a shot of the one aimed at, S.duel.draw(fr, t, { only: 'to' })
S.duel.draw(fr, t);
```

| Action | Times | Where they stand |
|---|---|---|
| `shoot({ by, to, releases, after })` | each arrow's release, 0.85 s apart or more | 1.8 body heights apart or more |
| `give({ by, to, what, start, meet, end })` | it changes hands at `meet` | 0.55 to 0.85 of a body height apart |
| `strike({ by, to, weapon, start, hit, end })` | the weapon lands at `hit` | within the arm and the weapon |
| `hurl({ by, to, what, spin, start, release })` | it leaves the hand at `release` | 1.2 body heights apart or more |
| `bowTo({ by, to, how, start, down, up, end })` | down at `down` | for the feet, within 0.65 of a body height |
| `snatch({ by, to, what, start, grip, end })` | `by` has hold of it at `grip` | within reach of what the other holds |
| `grapple({ by, to, start, press, end })` | they close at `start`; `by` bears down from `press` | 0.4 to 0.5 of a body height apart |
| `embrace({ by, to, start, close })` | arms closed at `close` | within arm's reach |
| `offer({ by, at, what, start, lay, end, both })` | it is laid down at `lay` | the spot within reach of the hand |
| `menace({ by, to, weapon, start, up, lower, end })` | raised at `up`; it comes down unused from `lower`, or stays | near enough that it could fall |
| `curse({ by, to, start, strike, end })` | the light lands at `strike` | room for it to cross, 0.7 of a body height or more |

`shoot`'s `drawn` is when the bow is first drawn, for a string held taut before the release. `volley({ by, to, start,
end })` is a storm of arrows, for a shot of the one it breaks on. `strike`'s `breaks: true` snaps the blade where it lands.

The action gate reads what every frame says of itself (no picture is drawn, so it takes seconds) and
names the moment and the fault: `python -m sutradhar plan <slug>` runs it. An action the library lacks
is added to `theatre/actions/`, with a scene in `tests/fixtures/actions/film.mjs`, so it is checked too.

Render single frames while you work:
`node theatre/render.mjs --episode <slug> --stills 12,40.5 --out build/stills` (after
`python -m sutradhar plan <slug>` has exported the data).

## The score

The engine lays one steady bed under the whole film (`sutradhar/audio/bed.py`): held strings on Sa and
Pa, a quiet tanpura, soft voices in the colour of each section's mood, a little air, and the place a
section names. It also sets every level (`config.yaml` `sound`): the music over the bed, each effect
under the voice, the narration over all of it. So no film can leave a gap, and no film chooses how loud
anything is.

`score.py` defines `compose(s, cues)` and says what this story plays over the bed. `s.timeline` is the
timeline with every word-synced event placed on its word; `s.shots` is the director's plan.

- **The lead carries each section**: `s.lead(t0, t1, mood, step_hz, start=last)` composes a raag line on
  the mood's own instrument (`sutradhar/audio/melody.py` `MOODS`; name another of `score.py` `LEADS` to
  change it) and returns its last note, so the next line picks up from it across the cut.
- **The story's sounds**: `s.foley(tl["events"])` plays each event by its name, and `s.effect(name, t)`
  places one more. An event whose sound the channel does not keep is seen, not heard: `unheard` in the
  score report lists them. Give the moment the story turns on `priority: story`.
- **Its great moments**: `s.build_into`, `s.hit`, `s.thunder`, `s.conch`, `s.bell`, on their events.
- **The picture's changes of place**: `s.transitions()`.
- **The place**: a section's `environment`, one of `sound.keep.places` or empty.
- **The colour**: a section's `mood` gives the bed its chord; `s.colour(section, semitones)` gives it another.
- **Quiet**: a `pauses` entry dips the music by `depth_db` under a moment. The bed goes on.
- **A sound across a cut**: `s.bridge(t, "J" or "L", x)`, listed in the timeline's `bridges`.

**What may be heard** is `sound.keep`: the instruments, effects and places the owner listened to and kept.
A new sound is made in `sutradhar/audio/`, played to the owner, and added to the list on their yes. The
gate refuses anything else.

## Narration and captions

One narrator voices every spoken line with ElevenLabs `eleven_v4`
([ElevenLabs](INTEGRATIONS.md#elevenlabs)). The takes are laid one after another, each followed by the silence its moment asks for (`hold`, else
`script.breath_s`), and every time in the film follows from that (`sutradhar/timing.py`). Then
the mix prepares the voice the way a dialogue editor would: `audio.voice_clarity` (a clean-up EQ),
`audio.de_ess_db`, `audio.voice_rooms` (the space the voice is in), and it
stands `sound.voice_over_background_db` over the background for the whole film. Nothing ducks under a
line: between lines the background rises by `sound.lift_between_lines_db`, slowly, and settles again. The
mix gate holds every line `sound.min_voice_over_bed_db` clear.

Captions come from the story's lines and the takes' word times: phrases of at most
`caption_style.max_phrase_aksharas` aksharas, split on Hindi clause, postposition and compound-verb
boundaries, drawn bottom-centre inside the format's safe area (`formats`) with the spoken word lit;
`output/captions.srt` carries them for YouTube.

## Characters

A character is one design, kept once in `theatre/cast` and cast the same in every film. Look a
character up in its tradition before drawing it, and draw what the tradition says sets it apart: how many
faces and arms, the crown or the matted hair, the beard, the marks on the brow, the garment, what the
hands hold. What a character is, and why it looks so, is written beside its design (`about`), not here. The
rig draws such attributes from the design, so a fix there
reaches every film. Every figure is drawn in one house style: flat colour inside a thin dark outline, a profile head and neck cut in one piece
with a small almond eye, a frontal torso with a gold collar band and a sash from the back shoulder
to the front hip, slim tube limbs pinned with gold studs at the joints, plain gold bands, booted
feet, and a knee-length dhoti of two panels with a pleated fall (a sari for women). Every
character is made with `character()` (`theatre/cast/canon.mjs`):

```js
export const name = character({
  id: 'name',
  about: 'Who they are, how the text describes them (the text, its chapter and verse).',
  marks: ['kirita crown', 'curled hair', 'short beard', 'holds a sceptre'],
  skin: '#c99868',
  hair: { color: '#2a2420', style: 'curls' },
  face: { moustache: 1.4, tilak: 'line', beard: { color: '#3a3430', style: 'short' } },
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
  `holds` (lotus, kamandalu, Vedas, mala, sceptre, staff, mace, bow, vajra). Someone who has given up the
  world is `plain` (no gold at all, a cord for a belt) in a `bark` garment, a bare head's hair grown to the
  `brow`. A character the vocabulary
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
| an action between characters | `theatre/actions/` (it poses, draws and reports both sides: `theatre/stage/facts.mjs`) |
| a prop, building or effect | `theatre/props/` |
| a shot, transition or camera behaviour | `theatre/stage/` (the director, the plates, the composer) |
| a sound effect | `sutradhar/audio/sfx.py` (`FOLEY`), then the owner's yes and `sound.keep` ([The score](#the-score)) |
| the sound of a place | `sutradhar/audio/bed.py` (`PLACES`), then the same |
| an instrument | `sutradhar/audio/instruments.py`, then the same |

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
the film, tick only what holds for the whole film, then run it again: it
refuses while a line is unticked, a gate failed or the video changed after the review.

QA (`output/qa_report.json`, fail-closed): the format's size at the declared fps and length, H.264
yuv420p with AAC 48 kHz stereo, loudness within 0.5 LU of `master.lufs` and the true peak at or
under `master.true_peak`, at most 128 MiB, no shot frozen over 2.5 s, no black gap but the ends.
