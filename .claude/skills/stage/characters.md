# Characters, and whatever else the library lacks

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
  `veil`, `bun`, a student's `shikha`, a `streak` of grey), beards (`full`, `long`, `short`), moustaches (with a `curl`),
  crowns (`tiered`, with its own `tiers`, `plume` and `finial` when a design needs them, `kirita`,
  `jatamukuta`, `jata`, `flame`, `horns`, a `diadem`, a sun's `rays`), ear ornaments (`rim`, `drop`), garment `motif`s, extra `heads` and `arms`, an
  `upper` cloth (`shawl`, a plain `stole` the wind can take, or the sacrificer's `hide`), `mail` grown on the body (a player's `mail`, 1 to 0, says how much is left), a star `tikka`, and what each hand
  `holds` (lotus, kamandalu, Vedas, mala, sceptre, staff, mace, bow, vajra, hammer). Someone who has given up the
  world is `plain` (no gold at all, a cord for a belt) in a `bark` garment, a bare head's hair grown to the
  `brow`. A character the vocabulary
  cannot tell apart is a reason to add to it in `theatre/rig/humanoid.mjs`, never to settle for a
  recolour.
- Extras who stand together are a kin, `kin(name, size, make)`: the nakshatras, a court of
  devas. They may resemble each other, never a named character, and no two are the same picture.
- One person in two forms or two ages is two designs under one name, the form's after it (`bhima`,
  `bhimaVana`), and those two may resemble each other: it is the same person.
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
| a character | a design made with `character()` in `theatre/cast/` (in the file of its source), exported from `theatre/cast/index.mjs` (above); a crown, hair style, garment or attribute the rig lacks in `theatre/rig/humanoid.mjs`, with its mark in `theatre/cast/canon.mjs` |
| a place | a function in `theatre/sets/` that draws it, so the bible can name it |
| an action between characters | `theatre/actions/` (it poses, draws and reports both sides: `theatre/stage/facts.mjs`) |
| a prop, building or effect | `theatre/props/` |
| a shot, transition or camera behaviour | `theatre/stage/` (the director, the plates, the composer) |
| a sound effect | `sutradhar/audio/sfx.py` (`FOLEY`), then the owner's yes and `sound.keep` ([sound](../sound/SKILL.md)) |
| the sound of a place | `sutradhar/audio/bed.py` (`PLACES`), then the same |
| an instrument | `sutradhar/audio/instruments.py`, then the same |

Only what this one story has (a god's particular transformation) stays in `film.mjs` or `score.py`.
What you build is drawn in the theatre look, deterministic (`prng(seed)`), and registers what is on
screen (`puppet()` or `fr.appear`). Look at it on the cast sheet or a still before the film uses it,
and add a test where it can break.
