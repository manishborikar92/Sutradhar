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
python -m sutradhar run --mode auto           # the whole way: voice, release, upload, schedule, git
```

The one-prompt workflow in Claude Code is `/silent-story` (`.claude/commands/silent-story.md`), or
simply "Make the next silent story.": the agent runs `run --mode semi` and writes whatever it
asks for until the run ends.

Every call prints one JSON object. Read `status`:

| status | exit | what to do |
|---|---|---|
| `needs_author` | 3 | write or fix the files in `write`, using `failures` and the section of this runbook named in `runbook`, then run `next` |
| `blocked` | 2 | something outside the episode stops the run (a tool, the ledger, the kill switch, a missing key or sign-in, a used-up quota): fix it or tell the person |
| `failed` | 2 | the episode is parked in the ledger (dropped by research, or a gate still failing after `run.max_repairs` fixes); tell the person why |
| `done` | 0 | the film is approved and recorded in the ledger |

Modes:

- `offline` (default) spends nothing, reaches the network for nothing, and ends at an
  approved film. A narrated brief needs its takes already made.
- `semi` also writes the release folder, and stops before publishing. Voice takes are bought
  only with `voice make <slug> --spend`.
- `auto` does everything: buys the voice takes (paid ElevenLabs plan only), packages,
  uploads privately and schedules the film for the next free 6:30 PM IST slot (when
  `publishing: on` in `ledger/control.yaml`; `dry_run` says what it would upload), reads the
  channel back, then commits the episode and the ledger under the configured author and
  pushes them to `studio-pipeline`. It never commits on `main` and never force-pushes.

A run keeps its place in `episodes/<slug>/state.json`. A stage is done for the inputs it ran
on; edit an input and that stage and the ones after it run again, nothing earlier. A run that
is stopped or killed carries on where it was, and a finished render is never paid for twice.
One run works on an episode at a time (`episodes/<slug>/.run.lock`).

Rules that hold at every step: no AI-generated pictures, music or effects; no 3D; deterministic
frames; never commit, publish or buy voice outside what the mode allows (see AGENTS.md).

## preflight

Python 3.11+, Node 22+, FFmpeg, HyperFrames installed, at least `run.min_free_gb` free, a valid
ledger, the kill switch off (`ledger/control.yaml`), no claim older than `claims.ttl_hours`,
and not on `main`. A narrated film in semi or auto mode also needs voice characters: with
`ELEVENLABS_API_KEY` set, the account is read live (`python -m sutradhar voice status`).
Without a key, a budget can be recorded by hand: `python -m sutradhar preflight --voice-left
<N>` writes `build/_voice_usage.json`, which counts for `voice.usage_max_age_minutes`. Either
way the film must fit `voice.margin` times its estimate.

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

`tests/fixtures/sample/01_research/dossier.yaml` is a small worked example.

## script

Needed when the brief has `voice: true`; checked whenever it exists. Write every line the film
says or shows in `01_story/script.yaml`. Each line lists the dossier `facts` it rests on; only
`framing` lines (a question to the viewer, a title) may state nothing. A number in a line must
appear in a fact it cites. The film ends on its own last line: no "part 2", no "next video", no
question or trailing dots at the end. Hindi lines are written in Devanagari and stay under
`script.max_segment_aksharas`; narration must fit the film's length.

## voice

Only for a brief with `voice: true` (docs/INTEGRATIONS.md#elevenlabs). An `auto` run with a
fresh brief chooses narration itself when ElevenLabs is set up on a paid plan, and makes the
film captioned otherwise.

1. The stage makes a take for every spoken line of `01_story/script.yaml` that has none, in
   `episodes/<slug>/voice/`, within the characters left. Cached takes cost nothing.
2. A take that fails voice QA twice stops the run with the line named: shorten or reword it.
3. If the stage is `blocked` (no key, a free plan, too few characters), either set
   `voice: false` in the brief to make the film captioned, or tell the person what to fix.
4. In `05_timeline.yaml`, each spoken line has a text with the script line's id; its `t0` is
   where the line starts speaking and its caption shows from `t0` to `t1`.
   `python -m sutradhar voice times <slug>` suggests times from the take lengths. The voice
   gate checks that every line has a take and a slot, that no two lines overlap, that speech
   ends inside the film and that captions stay up about as long as their lines.

## plan

The pre-production documents, in order, as docs/PRODUCTION.md describes: `01_story/beats.yaml`,
`02_bible.yaml`, `04_shots.yaml`, `05_timeline.yaml`, and the brief's remaining fields. Take the
story's facts from the dossier (`facts` in beats.yaml cite them) and the words on screen from
the script. `python -m sutradhar check <slug>` shows every failure at once.

A wordless film adds two documents after the gag map and before the bible (docs/QUALITY.md):

1. `01_story/model.yaml`: the story as who knows what and when. Write it from the dossier and
   the gag map: every character, thing and place, the facts the story turns on, each event with
   who does it, who notices it and who it is kept from, and the moments with what each mind
   feels and believes. The `model` gate shows where the logic does not hold; fix the story, not
   the gate.
2. `01_story/requirements.yaml`: what this film must get right on screen. Answer every question
   in `sutradhar/quality/questions.yaml` for this story, then write the requirements, measured
   where the engine can measure and judged where it cannot, each serving events or moments of
   the model. Then start a second agent with fresh context (a subagent that is given only the two
   files and docs/QUALITY.md, "The challenger") to challenge the list. Record each of its notes
   under `challenge` with its outcome and reason, change the list for each accepted note, and set
   `done: true`.

Never write a requirement that names something not in this film's model, and never copy one from
another film: each film finds its own.
The gate also asks for a measured requirement for every measurable kind that applies, and for
every sight or sound the story rests on (see docs/QUALITY.md).

## animate

Block the film in `06_blocking.yaml` and write `score.py` from the timeline (docs/PRODUCTION.md,
"The scene kit" and the craft rules). The run waits until both differ from the starter, then
runs the blocking gate. Keep the starter `scene.js` (it stages the blocking with the kit) unless
the film has a signature moment the kit cannot stage: draw that in a hook (`behind`, `front`,
`over`, `actors`, `light`). A film whose own `scene.js` draws everything needs no blocking.

## make

The run calls `make`: score, master, composition, art, picture gate, render, QA and the review
pack. A failed gate stops it with the report in `failures`: fix the cause in the scene, the
score or the documents, never the gate. Each failed attempt counts toward `run.max_repairs`.

## critique

For a film with a story model (every wordless film), agents judge the render before anyone
reviews it, in `08_review/critique.yaml` (docs/QUALITY.md, Critics, the blind viewer and fixing).
`failures` lists what the round must cover, from the film itself: a story critic on every moment,
a character critic for each character on each of their moments, a camera critic on every take,
an answer to every judged requirement, and the points the blind viewer must have understood.

1. Start a fresh subagent as the blind viewer. Give it the MP4, the frame strips, the contact
   sheet and the list of sounds, nothing else, and ask it to retell the film. Copy its retelling
   word for word.
2. Start a separate subagent for each critic. Each judges with the frames in hand and gives the
   seconds of the frames that show what it says.
3. Look each point up in the retelling: `found: true` only with words copied from it.
4. When anything fails, fix it at the cheapest level (the story model, the staging, the camera,
   the timing or the sound) and run `next`; the film is made again. Judge the new render as the
   next round, and record how each failure of the round before was fixed. A requirement changes
   only through an accepted change in `01_story/requirements.yaml`.

After three rounds, what still fails stops the run as `blocked`, with what was tried, for a
person to decide.

## review

Open `build/<slug>/review/`: watch the MP4 with sound, then the strips, `faces.jpg`,
`shots.jpg` and `timeline.jpg`. Tick a line of `REVIEW.md` only for what you checked across the
whole film; fix anything that fails and run again (a new render needs a new review). When every
line is ticked the run approves the film and records it in the ledger as produced, with its
hash, its declared identity and its measured fingerprint for the next film's check.

## package

Write `episodes/<slug>/07_release.yaml` (the run copies a starter with the rules in it):

- `title`: natural, engaging Hinglish in Roman script, 20 to 100 characters: the story's hook
  as a question or a promise, with the main name in it. No all-caps, no clickbait words, never a
  title used before.
- `description`: two or three sentences in the same Hinglish that tell the viewer what the
  story is and where it comes from. Do not add sources, the AI disclosure or hashtags: code
  appends them.
- `tags`: a few names and topics people search for; `hashtags`: 2 to 5, `#Shorts` first.
- `cover_t`: the second of the film whose frame makes the thumbnail: a clear face or the
  signature moment, never a fade.

The run checks it (`release_written`, `title_*`, `description_*`, `sources_cited`, `hashtags_*`,
`tags_length`, `cover_inside_film`) and builds `build/<slug>/release/`. By hand:
`python -m sutradhar package <slug>`.

## publish

`auto` runs only (docs/INTEGRATIONS.md#youtube). With `publishing: on` the film is uploaded
private and scheduled for the next free 6:30 PM IST slot; with `dry_run` the run says what it
would send and uploads nothing; with `off` it stops at the release folder. A `blocked` publish
names the cause (sign-in, quota, channel): fix it, then `python -m sutradhar youtube publish
<slug>` carries on and never uploads twice. `python -m sutradhar youtube plan <slug>` shows
what would be sent without any network call.

## sync

`auto` runs with publishing on read the channel back (`python -m sutradhar youtube sync`):
films that went public become `published`, then `verified`; deleted ones `withdrawn`. A
failure here never fails the film. The run then commits the episode and the ledger and pushes
them to `studio-pipeline`; a push refused because the branch moved on is rebased once and
retried, never forced. `state.json` stays on the PC (it is in `.gitignore`). When the push
fails, the result's `git` line says `committed <hash> but not pushed` and why; the commit is
kept, and the next run's push carries it.

## Making a film again

Any committed film can be made again from a fresh clone:

```
git clone -b studio-pipeline https://github.com/manishborikar92/Sutradhar.git
cd Sutradhar
python -m venv .venv && . .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -e ".[dev]" -c constraints.txt
npm ci && npm run browser
python -m sutradhar repro check <slug>
python -m sutradhar make <slug>
```

`repro check` fails when a source is uncommitted or changed, a voice take is missing or is
not the approved file, or a font is not shipped. A missing take comes back with
`python -m sutradhar voice restore <slug>` (needs `ELEVENLABS_API_KEY`, spends nothing).
Compare the result with `python -m sutradhar repro compare <original.mp4> <new.mp4>`.

## Remaking a film before it is published

An approved film that has not been uploaded can be made again from its story:
`python -m sutradhar run --story <id> --remake`. The remake gets a new slug and starts from the
story alone (research, gag map, story model and requirements are written fresh). It is not judged
for looking or sounding like the film it replaces. When the remake is approved, the old film is
marked `withdrawn` ("replaced by <slug>, never published"); its files stay. A published film is
never remade this way.

## When something goes wrong

- **A stage keeps failing.** After `run.max_repairs` fixes the episode is parked (`failed` in
  the ledger) and the story is free again. Tell the person what failed.
- **The run says another run holds the lock.** Wait for it. A lock left by a process that has
  ended is taken over on the next run.
- **Start an episode over.** Delete `episodes/<slug>/state.json`; the documents stay.
- **Publishing stopped.** Read the reason, fix it (docs/INTEGRATIONS.md#youtube), then
  `python -m sutradhar youtube publish <slug>`. The ledger and the upload marker make a repeat
  safe.
- **Stop everything.** `python -m sutradhar ledger pause --why "..."`: no run starts until
  `ledger resume`.
