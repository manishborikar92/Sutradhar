# Architecture

Sutradhar turns an episode folder into a finished, reviewed film. Everything but the
narration is made in code on this computer: the picture is drawn frame by frame in Canvas2D by the
theatre library (Node, `@napi-rs/canvas`), the music and effects are synthesized in numpy, and
FFmpeg encodes and measures the result. Python owns the documents, the timing, the sound, the gates
and the ledger; Node owns the picture.

## Layout

```
sutradhar/                  Python package: the pipeline (python -m sutradhar ...)
  cli.py                    the command line
  config.py                 config.yaml read, and the settings of one film by its format
  paths.py                  where things live (the repository, the theatre library, the starter, build folders)
  episode.py                episode.yaml (EpisodeSpec)
  documents.py              the documents: brief, dossier, tellings, story, bible, timeline
  quotes.py                 is each quote in the dossier on the page it cites
  timing.py                 when everything happens: the story's moments laid on the clock from their takes
  reader.py, prompts/       the fresh reader: the tellings, the script and the topics read by another mind
  hindi.py                  what is read out of Hindi text: its length, its script, the numbers it states
  library.py                what the theatre library offers: its characters and its sets
  pipeline.py               check and make: the steps in order, stopping at a failed gate
  staging.py                the staging trials: key scenes drawn two or three ways, side by side
  film.py                   the bridge to the renderer: export, plan, storyboard, render, posters
  captions.py               Hindi caption phrases with word times, and captions.srt
  qa.py                     format, loudness, size and freeze checks on the MP4
  review.py                 the review pack, REVIEW.md, sign-off and the ledger record
  repro.py                  can a film be made again: committed sources, approved takes, re-render comparison
  gates/                    quality gates (pure checks returning a GateResult)
    common.py               GateResult, and which checks are advice
    action.py               what the characters do, on every frame: arrows, hands, faces, sizes, shadows
    fresh.py                the film against the most recent ones
    preproduction.py        brief, story, bible, timeline
    research.py             the dossier
    telling.py              the tellings, the story, and what the fresh reader made of it
    film.py                 the director's plan, the storyboard's continuity, the rendered film against the references
    sound.py                the rendered score and mix: it never breaks, its background is steady, only kept sounds, voice clarity
    continuity.py           the sound across cuts and bridges, and the encoded AAC against the master
  audio/                    the sound engine
    dsp.py, theory.py       envelopes, filters, noise, panning, hall reverb (seeded); tonic, scales, chords
    instruments.py          modelled and additive instruments
    melody.py               raag lines composed for a mood
    sfx.py                  effects by name (FOLEY), and a record of what a score makes by hand
    bed.py                  the steady bed under every film: strings, tanpura, the mood's colour, the place
    score.py                Score: the verbs a score.py uses, every level, bridges, transitions, render
    dialogue.py, layered.py the narration prepared, and laid over the background at one fixed distance
    master.py               mastering to the target loudness and true peak
  voice/                    narration (ElevenLabs): client, cached takes and voice QA, the takes on the timeline
  ledger/                   the channel's memory: productions, judgments, topic research, dedupe, and the roadmap
  publish/                  release folder, metadata sheet, thumbnails, YouTube upload and sync
  run/                      python -m sutradhar run: stages, state, preflight, the owner's approvals
  starter/                  the episode `new` copies
theatre/                    the animation library and renderer (Node)
  render.mjs                the renderer: a plan, stills, posters or the whole film in parallel workers
  film.mjs                  film(): a cast and a chain of plates become what the renderer plays
  core/                     the frame and its light layer, a canvas that paints nothing (dry) and one that knows what changed (trace), seeded maths, the finish (bloom, grade, grain, vignette), fonts
  rig/                      the pin rig, the humanoid every character shares, poses, how a piece is painted
  cast/                     the characters, by source (Puranas, Mahabharata, people, animals); canon.mjs keeps one
                            design per character with its marks, likeness.mjs measures how alike two look,
                            review.mjs reviews them, canon.lock.json locks each design
  actions/                  what characters do to each other: shoot, give, strike, hurl, bow, snatch, grapple, embrace, offer, menace, curse, each exact and reported
  sets/                     places: night stage, forest, snow mountain, temple courtyard, the first shore with the column of fire and the earth and sky it runs through, moonlit sea and river mouth, star terrace and open sky, sacrifice hall, farmland, star wheel, shadow screen
  props/                    sky bodies on threads, flora, water, lamps, temples, atmosphere, effects
  stage/                    the director, the camera, plates, transitions (compose), curtains, puppets, captions,
                            posters, soft layers near and far (depth), the light and its one shadow rule, and what a frame says it shows (facts)
  tools/castsheet.mjs       a model sheet of any characters
  tools/likeness.mjs        the cast library reviewed (python -m sutradhar cast), or locked
episodes/<slug>/            one film's documents, takes, film.mjs and score.py
ledger/                     videos.yaml, roadmap.yaml, research.yaml, channel.yaml, control.yaml
research/topics/            topic research, one file per search
tests/                      pytest, with a small complete sample film in tests/fixtures/sample/
```

## The episode

```
episodes/<slug>/
  00_brief.yaml              Producer: topic, story_id, format, audience, voice: true, limits
  01_research/dossier.yaml   Researcher: sources, quoted facts, the people, variants, verdict
  01_research/quotes.yaml    each quote looked for on its page (written by run)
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

`tests/fixtures/sample/` is a small complete episode the tests check (a king, his guard and a sage, 24 s,
captions only).

## How a film is made

`python -m sutradhar make <slug>` runs these steps and stops at the first failed gate:

1. **Pre-production gates.** `documents.py` loads the documents; `gates/preproduction.py`,
   `gates/research.py` and `gates/telling.py` check them, the library gate (`gates/cast.py`) checks every character in
   `theatre/cast`, and the voice gate checks the takes against the timeline.
2. **The director's plan.** `export()` in `sutradhar/film.py` writes `build/<slug>/film/episode.json`: the duration,
   the caption cues with their word times, the timeline with every word-synced event placed on
   its word, and the story's beats. `node theatre/render.mjs --plan` loads `film.mjs`, and the
   director (`theatre/stage/direct.mjs`) plans every shot from the plates and the beats:
   size, angle, move and transition. `gate_plan` checks it. Before it, `--cast` reviews every
   puppet the film builds (`theatre/cast/review.mjs`): each the library's own locked design,
   described and marked, and no two alike. `gate_cast` checks it. Then `--facts` runs every frame on a
   canvas that paints nothing (`theatre/core/dry.mjs`) and writes what each one shows, and
   `gate_action` checks what the characters do.
3. **Score.** The episode's `score.py` composes on a `Score` with the timeline (`s.timeline`) and
   the plan (`s.shots`, so each transition is heard). The sound gate checks the pre-mix.
4. **Master.** The narration is laid on the timeline, prepared and ridden under the score, and
   mastered to `episode.yaml`'s loudness. The mix gate checks the finished mix.
5. **Storyboard.** `--stills` draws a frame from every shot and every narration line and reports
   who is on screen in each, where the captions are and how long the frame took to draw.
   `gate_continuity` checks it; a face outside the frame is not on screen.
6. **Render.** The renderer first runs the film on a canvas that paints nothing and folds every drawing call
   into a mark (`theatre/core/trace.mjs`): two frames with one mark are one picture, whatever code drew them. A
   plate is a piece of video named by the marks of its frames, the canvas library, the fonts and the
   encoder's settings, kept in `build/<slug>/film/pieces/`. Workers draw only the pieces that are not there;
   then all are joined and muxed with the master. No list of what depends on what is kept, so none
   can be wrong; `make --fresh` draws everything all the same.
7. **The film against the references.** `gates/film.py` `measure()` reads the encoded film the
   way a viewer feels it (motion, stillness, walls at the frame's sides, the music bed) and
   `gate_render` holds it to the reference films' range (`film.reference`).
8. **QA and review.** `qa.py` checks the MP4; `review.py` writes the review pack and `REVIEW.md`.
   The run signs it off once every line is ticked and records the film in the ledger.

## What is shared, and what is one film's

Four levels, and each thing stands on one of them:

| Level | Where | What belongs there |
|---|---|---|
| every film | `config.yaml`, `docs/`, `sutradhar/`, `theatre/` | what is true whatever the story and however long it is |
| a format | `config.yaml` `formats`, `docs/formats/` | what a kind of film changes: its frame, length, pace, budget, cover, release |
| the library | `theatre/cast`, `theatre/sets`, `theatre/props`, `theatre/actions`, `sutradhar/audio` | a character, place, act or sound any film may use, drawn after its tradition |
| one film | `episodes/<slug>/` | its story, staging, palette, music and every choice made for it |

Code asks for a film's own settings (`film_config`, `format_of`), and a format that leaves out a setting
another gives is refused. `tests/test_shared.py` fails when a shared file names a film or is written for
one format.

A film names its `format` in the brief; one that names none gets `default_format`. What a format changes stands in two places only: its numbers in `config.yaml` `formats` (the
picture's size, the longest length, the safe area captions stay in, and every other setting that depends on it),
and how such a film is told in its own guide in [docs/formats/](formats/). The run names
the guide with every step (`format_guide`): read it before the story. Never
write a frame size, a length limit or a safe area anywhere else: in Python ask `film_config` and
`format_of` (`sutradhar/config.py`), in the theatre library use `W` and `H` from
`theatre/core/frame.mjs`. New places and props are drawn to fill `W` by `H`, so they serve a wide
picture too. Switching on another format is the owner's decision.

## Where an instruction lives

A fact the code needs is a setting in `config.yaml`. A step with one right answer is code. A judgement is
in a skill (`.claude/skills/`: story, stage, sound, release), read only at the stages that need it. How to
run or recover is in the runbook. Each thing is said in one place.

## One clock

No one types when a line is spoken. `timing.py` lays the story's moments end to end: each line's
recorded take (an estimate until there is one), then the silence it asks for. The captions, the scenes,
the length of the film and every anchor in `03_timeline.yaml` follow from that, so a changed line or a
new tempo moves everything with it. From there on there is one clock: a plate starts on a word, an event is anchored to a word, and `film.mjs` and
`score.py` both read the same exported times (`S.event(id)` and `s.timeline`), so picture and
sound cannot drift apart. The director's plan goes the other way, from the picture to the score,
so every transition is heard where it is seen.

## Who judges a story

Code checks what has one right answer (`gates/telling.py`): a claim has its quote, a number is the
source's, what is kept back does not leak. Whether anyone would keep watching is asked of a fresh reader
(`reader.py`), because a writer who marks its own work passes it. The reader is another program with
nothing in its context but the question; it never sees the bible, the writer's reasons or an earlier
script. Every question and its answer is a file, so a read can stop and carry on, and what it said is
kept for the exact words it was said of. It has no score to raise: it says where it would leave, retells
the story, and names what to cut, and the writer changes the story or answers.

## What the picture reports

Every puppet drawn registers itself on the frame (`theatre/stage/puppet.mjs`: its id, its box,
its head), and so does anything that stands for a character without a puppet (`fr.appear`: a face in
the moon, a silhouette on a cloth). Captions report their
boxes. The storyboard's `stills.json` carries both, and the continuity gate measures them rather
than guessing from pixels; the thumbnail frames its hero by the same subjects.

A puppet and an action also say what they do (`theatre/stage/facts.mjs`): where each stands, its
hands and what they hold, what flies and where it is aimed, who acts on whom, the light and every
shadow. The picture is drawn from the same numbers, so the two cannot disagree. The action gate reads
these facts for every frame of the film.

## Not making a story twice

The roadmap (`ledger/roadmap.yaml`) says what should be made, the ledger what was made, and YouTube
what is live; each fact is kept in one place. A film's story is found by topic research
(`research/topics/`), chosen for the roadmap by the owner, and recorded with its production in `ledger/videos.yaml`: a fixed id, its
titles and aliases in any script, where the sources tell it (`anchors`), its characters, key
events and a synopsis. A candidate is compared with every story already made or claimed:

1. **Same id**: a duplicate.
2. **Marked separate** (`separate_from`): different tales that share a chapter.
3. **Overlapping source range** in the same text: a duplicate.
4. **Fingerprint** (the overlap of cast and events, names folded across Devanagari, IAST and
   English) and **synopsis** (TF-IDF over character n-grams): above `dedupe.fingerprint_block` or
   `dedupe.synopsis_block` a duplicate, above the `*_review` values a near match for the owner.
5. **Recorded judgment** (`ledger judge`): the owner's "same" or "different" settles a near match.
6. **Public videos** no film here made (`ledger/channel.yaml`): a title that names two of the story's
   characters, or one no other story has, is a near match.

## Determinism

No `Math.random()` or `Date.now()` in the theatre library or a film: `prng(seed)` from
`theatre/core/math.mjs`, and every film has its seed. The audio generators are seeded. The tests
fail on either call. Every frame is a pure function of its time, so frames render in any order and
in parallel. A canvas kept from one frame to the next is `reset()` before it is drawn on, so neither
its pixels nor its settings (line caps, font, dashes) carry over (`tests/test_order.py`).

Renders are not bit-identical across computers: the canvas library, FFmpeg and the encoders
differ. A film made again is checked against the original with `python -m sutradhar repro compare`
(average and worst-frame SSIM, the sound's difference in dB). Python packages are pinned in
`constraints.txt` (numpy and scipy decide the score's samples) and npm packages in
`package-lock.json`; an approved film's ledger record keeps the tool versions it was made with
(`made_with`) and the commit of its sources (`source_commit`).

## Outputs

Build products go to `build/<slug>/` (ignored by git): `film/` (episode.json, plan.json,
storyboard/, pieces/), `audio/` (pre-mix, stems, master, reports), `output/` (`<slug>.mp4`, captions,
`qa_report.json`, `contact_sheet.jpg`), `review/`, `thumbnails/` and `release/`. The metadata
sheets live beside the episode's sources.
