# Every film its own: creative identity for Sutradhar

Design record, 12 December 2026, for the work on `studio-pipeline` that gives each film its own
medium, motion, sound and story shape. It sits on top of the autonomous system in
`2026-12-11-autonomous-production-plan.md` and changes none of its workflow: one prompt still
makes a film, every gate still runs, and a film is still made again identically from a fresh
clone.

## 1. Why

YouTube's Partner Program does not pay for **inauthentic content** (the policy's name since
15 July 2025, formerly "repetitious content"). Its channel monetization policy names content
that looks made from a template, templated storylines, generic AI content that gives the
impression of mass production, characters put in the same situation with the same outcome,
and minimal variation from one video to the next. It allows a series with recurring
characters and a shared intro or outro when the substance of each video differs. The check is
made on the channel as a whole. Fully animated, clearly non-realistic films need no
altered-content disclosure.

An audit of the branch at `e598635` found that every film would read as the same film:

- One look for everything: the tholu lamp-lit cloth, the same caption plate, hills, ground
  strip and puppet set, the same lamp and cloth transitions.
- One band: veena, mridangam, nadaswaram, bansuri over a shruti drone.
- The distinctness check compared six free-text traits as strings, so any rewording passed.
- The stage and the blocking gates were wired to tholu: no other look could be cast or set.

## 2. What changed

**A medium is a kit.** `engine/kit/stage.js` draws any look that keeps one contract; the looks
are registered in `engine/looks/index.js`. Each kit brings its own cast library, set library,
transitions, caption plate, grade and motion timing (`MOTION.step`: on ones, twos or threes,
with optional line boil). The gates read all of these from the kit files, so a new look needs
no Python change (docs/PRODUCTION.md, Adding a look).

| Look | Tradition | Motion | Own cuts | Light |
|---|---|---|---|---|
| tholu | Andhra leather shadow puppets | on ones | lamp, cloth | lamp behind the cloth |
| ink | Kalighat pat, brush and wash on paper | on twos, the line boils | wash, ink | paper tone |
| paper | Sanjhi cut paper in a paper theatre | on ones, layered depth | fold, slide | pieces cast shadows |
| scroll | Rajasthani phad painted cloth | on threes, held poses | panel, unroll | the bhopa's lamp, keyed |

**Sound has more than one band.** Ten folk instruments and new foley (wings, screech, coo,
creak, clink, unroll, paper, vajra, soul, whoosh) join the score library. The sound gate
records what a score actually plays and fails a film whose band differs from the one it
declares.

**Identity is checked twice** (`sutradhar/identity.py`).

- *Declared*, in the bible: look, motion, camera, cuts, lettering, palette (Lab distance at
  least 12 from every film), ensemble, mode, tempo, meter, sound world and the shape of the
  story are compared with every film in the ledger. Words are compared as content-word sets,
  so a reworded idea does not pass as new.
- *Measured*, after the render: colour, texture, movement, harmony, brightness of sound and
  onset rate. A film whose picture or sound scores above 0.75 against any made film fails,
  whatever its bible says. `approve` stores each approved film's fingerprint in the ledger.

## 3. Three films

| Film | Story and source | Look | Band, mode, meter | Shape |
|---|---|---|---|---|
| aruni-embankment | Aruni lies in the breach (Mahabharata 1.3) | ink | dotara, khol, swarmandal; kafi; 6 (dadra) | an errand that fails until the boy offers himself |
| hanuman-sun | Child Hanuman leaps for the sun (Valmiki Ramayana 7.35-36) | paper | jaltarang, morsing, kanjira; yaman; 7 (misra chapu) | a child's mistake, a god's blow, a world that stops |
| shibi-dove | Shibi weighs his flesh for a pigeon (Mahabharata, Vana Parva 196) | scroll | ravanhatta, dholak, manjira, ghungroo; bhairav; 8 (kaharwa) | a refuge, a price paid with the giver's body, a test revealed |

Each has its own palette, mode, tempo and meter, and none has narration (no ElevenLabs credits
were spent). Each episode's `02_bible.yaml` holds the full identity and
`01_research/dossier.yaml` the quoted sources.

## 4. What is verified

Each claim below was checked by running the command, not assumed.

- `pytest`, `ruff check .` and `ruff format --check .` pass; `node --check` passes on every
  changed JavaScript file.
- `python -m sutradhar check` passes for all five episodes, and `repro check` says each new
  film can be made again from git.
- `make` passes every gate (pre-production, sound, art, picture, QA, identity) for the three new
  films. Their frames were read through the film; framing problems found that way (a figure cut
  at the edge, a caption over feet, a camera that lagged a walking figure) were fixed and the
  films made again.
- Measured against each other and the two approved films, the new films score 0.25 to 0.43 in
  picture and 0.58 to 0.70 in sound (the limit is 0.75).
- Savitri and Nachiketa were not re-rendered. They draw through their own scene code, not the
  stage, so the stage changes do not reach them, and the short-hush fade only changes hushes
  under 0.45 s, which neither film has.

## 5. Open

- Savitri and Nachiketa, both approved before this work, measure 0.85 in picture and 0.78 in
  sound against each other. The identity gate does not re-judge approved films, but the
  channel should not publish both as they are; remaking one in another look would fix it.
- The three new films wait for Manish's review; `approve` is his sign-off and records their
  fingerprints.
- More looks (Gond, Pattachitra, Warli, Madhubani, Kathakali mask theatre) fit the same kit
  contract and would keep a growing catalogue from repeating.
