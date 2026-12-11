# Runbook: making the next video

This is the procedure an agent (or a person) follows to take one film from an idea to an
approved video with `python -m sutradhar run`. The run does the bookkeeping: it picks and
claims a story, checks every document, renders, and records the film in the ledger. It never
writes a document itself. Where writing is needed it stops, prints what to write, and you run
the same command again.

```
python -m sutradhar run                       # start: picks the best available story
python -m sutradhar run --story nachiketa     # start with a named catalog story
python -m sutradhar run <slug>                # carry on after writing what it asked for
```

Every call prints one JSON object. Read `status`:

| status | exit | what to do |
|---|---|---|
| `needs_author` | 3 | write or fix the files in `write`, using `failures` and the section of this runbook named in `runbook`, then run `next` |
| `blocked` | 2 | something outside the episode stops the run (a tool, the ledger, the kill switch, a stage not built yet): fix it or tell the person |
| `failed` | 2 | the episode is parked in the ledger (dropped by research, or a gate still failing after `run.max_repairs` fixes); tell the person why |
| `done` | 0 | the film is approved and recorded in the ledger |

Modes: `--mode offline` (default) spends nothing and ends at an approved film. `--mode semi`
may spend voice characters within the recorded budget and stops before publishing. `--mode
auto` will also publish once publishing exists (phase 7). No mode uploads anything today.

A run keeps its place in `episodes/<slug>/state.json`. A stage is done for the inputs it ran
on; edit an input and that stage and the ones after it run again, nothing earlier. A run that
is stopped or killed carries on where it was, and a finished render is never paid for twice.
One run works on an episode at a time (`episodes/<slug>/.run.lock`).

Rules that hold at every step: no AI-generated pictures, music or effects; no 3D; deterministic
frames; voice only with the person's approval; never commit or publish without the person's
go-ahead (see AGENTS.md).

## preflight

Python 3.11+, Node 22+, FFmpeg, HyperFrames installed, at least `run.min_free_gb` free, a valid
ledger, the kill switch off (`ledger/control.yaml`), no claim older than `claims.ttl_hours`,
and not on `main`. A narrated film in semi or auto mode also needs a fresh voice budget:

1. Read the characters left from the voice provider's usage page (for ElevenLabs, the
   account usage tool).
2. `python -m sutradhar preflight --voice-left <N>` records it in `build/_voice_usage.json`.
   It counts for `voice.usage_max_age_minutes`, and the film must fit `voice.margin` times its
   estimate.

Fix what fails. `python -m sutradhar ledger release --stale` frees old claims; `ledger resume`
lifts the kill switch, but only when the person who paused it says so.

## ideate

`python -m sutradhar ideate` ranks the available catalog stories: priority first, then a
penalty for a source or lead characters used in the last `ideate.recent_window` films. Stories
already made, claimed, rejected or too close to a made film are left out. To add stories, edit
`ledger/catalog.yaml` (its header lists the fields) and run `python -m sutradhar ledger
validate`, which exits 2 if a new entry duplicates a made film.

Before proposing an idea that is not in the catalog, check it:
`python -m sutradhar ledger check "<the idea in a sentence>"`. A `duplicate` is never made. A
`review` needs a person's decision, recorded with
`python -m sutradhar ledger judge same|different <idea or id> <story> --why "..."`.

## claim

The run claims the story in `ledger/videos.yaml` (one live production per story), scaffolds
`episodes/<slug>/` from the starter and fills `story_id` and `topic` in the brief. Nothing to
write here.

## research

Write `episodes/<slug>/01_research/dossier.yaml` before any story document.

1. Find the story in the source the catalog's `anchors` name. Read the text itself, or a
   translation of it, not only retellings. The anchors are starting points: correct them in
   the catalog if the story sits elsewhere, and set `verified: true` once quoted.
2. List at least `research.min_sources` sources with a url or an edition, and when you read
   them.
3. Write each fact the film may state as a `claim` in your own words, with `ref` (chapter and
   verse, or the section as that source numbers it) and a `quote` of at least
   `research.min_quote_chars` characters copied exactly. Never quote from memory: copy from the
   page you read. Facts must rest on at least two sources.
4. Where tellings differ, add a `variants` entry and say which one the film follows.
5. List in `not_in_source` what popular versions add that the sources lack.
6. If the sources do not support a film, set `verdict: drop` and say why: the run records it in
   the ledger and the story is never picked again.

`episodes/savitri/01_research/dossier.yaml` is a worked example.

## script

Needed when the brief has `voice: true`; checked whenever it exists. Write every line the film
says or shows in `01_story/script.yaml`. Each line lists the dossier `facts` it rests on; only
`framing` lines (a question to the viewer, a title) may state nothing. A number in a line must
appear in a fact it cites. The film ends on its own last line: no "part 2", no "next video", no
question or trailing dots at the end. Hindi lines are written in Devanagari and stay under
`script.max_segment_aksharas`; narration must fit the film's length.

## voice

Narration arrives in phase 4. Until then a narrated brief stops here: make the film captioned
(`voice: false`) unless the person asks otherwise.

## plan

The pre-production documents, in order, as docs/PRODUCTION.md describes: `01_story/beats.yaml`,
`02_bible.yaml`, `04_shots.yaml`, `05_timeline.yaml`, and the brief's remaining fields. Take the
story's facts from the dossier (`facts` in beats.yaml cite them) and the words on screen from
the script. `python -m sutradhar check <slug>` shows every failure at once.

## animate

Write `scene.js` and `score.py` from the timeline (docs/PRODUCTION.md, craft rules). The run
waits until both differ from the starter.

## make

The run calls `make`: score, master, composition, art, picture gate, render, QA and the review
pack. A failed gate stops it with the report in `failures`: fix the cause in the scene, the
score or the documents, never the gate. Each failed attempt counts toward `run.max_repairs`.

## review

Open `build/<slug>/review/`: watch the MP4 with sound, then the strips, `faces.jpg`,
`shots.jpg` and `timeline.jpg`. Tick a line of `REVIEW.md` only for what you checked across the
whole film; fix anything that fails and run again (a new render needs a new review). When every
line is ticked the run approves the film and records it in the ledger as produced, with its
hash and its six distinct traits for the next film's check.

## package

Title, description and thumbnail: phase 6. Offline runs end before this stage.

## publish

Upload and schedule: phase 7. Nothing is published without the person's explicit approval.

## sync

Checking the channel against the ledger: phase 7.

## When something goes wrong

- **A stage keeps failing.** After `run.max_repairs` fixes the episode is parked (`failed` in
  the ledger) and the story is free again. Tell the person what failed.
- **The run says another run holds the lock.** Wait for it. A lock left by a process that has
  ended is taken over on the next run.
- **Start an episode over.** Delete `episodes/<slug>/state.json`; the documents stay.
- **Stop everything.** `python -m sutradhar ledger pause --why "..."`: no run starts until
  `ledger resume`.
