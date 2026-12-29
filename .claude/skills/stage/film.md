# Writing film.mjs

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
  `embrace`, `offer` (laying something down before someone), `menace` (a weapon raised over someone, and held), `haul`
  (pulling at a rope, a tree, a tail) and `curse` (words that strike). Make it once in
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
- **What most plates share** is in `theatre/stage/scene.mjs`: `place(set)` (a plate in a set, camera first), `one` (one figure),
  `step` (a walk), `shape` (someone against the light), `says` (words on the lips), `lampDark` (a dark cloth for a thing seen alone), `lotusThrone`. A film names its own places with them, in a file its plates and its staging trials share.
- **The library**: `theatre/sets/` draws places (`nightStage`, `forest`, `mountain`, `courtyard`, `pillar`, `nightSea`,
  `starTerrace`, `openSky`, `wideSky`, `heavenWar`, `hermitage`, `plantainGrove`, `seaShore`, `openSea`, `underSea`, `seaCity`, `seaPalace`, `brahmaHall`, `brahmaEdge`, `ageLand`, `battlefield`, `forge`, `ghats`, `sacrificeHall`, `farmland`, `riverTerrace`, `bedChamber`, `cloth` and more), `theatre/props/` the things in them (sky
  bodies on threads, the moon and its phases, leaves and lotuses, lamps, temples, effects such as `glowText`, `mantra`, `shatter`, a pot cut open to its water (`waterPot`), grains of light inside anything (`within`), the turning earth (`globe`), Indra's one-throw dart (`shakti`), golden mail off the body (`breastplate`)),
  `theatre/stage/` the camera, plates, curtains, captions and posters. Look at a figure with
  `node theatre/tools/castsheet.mjs arjuna,bhima out.png`.

## An action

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
| `haul({ by, at, both, low, start, grip, end })` | the hands close on it at `grip`, and strain until `end` | `at` within reach of someone stooped by `low` (0 to 1) |
| `curse({ by, to, start, strike, end })` | the light lands at `strike` | room for it to cross, 0.7 of a body height or more |

`shoot`'s `drawn` is when the bow is first drawn, for a string held taut before the release. `volley({ by, to, start,
end })` is a storm of arrows, for a shot of the one it breaks on. `strike`'s `breaks: true` snaps the blade where it lands.

The action gate reads what every frame says of itself (no picture is drawn, so it takes seconds) and
names the moment and the fault: `python -m sutradhar plan <slug>` runs it. An action the library lacks
is added to `theatre/actions/`, with a scene in `tests/fixtures/actions/film.mjs`, so it is checked too.
