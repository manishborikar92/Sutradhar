# Runbook: making a video

The procedure an agent (or a person) follows to take one film from an idea to a packaged,
approved video with `python -m sutradhar run`. The run does the bookkeeping: it takes the next film
from the roadmap, claims its story, checks every document, renders, and records the film in the ledger. It never writes a
document itself. Where writing is needed it stops, says what to write, and you run it again.

```
python -m sutradhar run                               # the roadmap's next film: start it, or carry it on
python -m sutradhar run --topics <file>               # the best story in the topic research
python -m sutradhar run --topics <file> --pick <id>   # a lower-ranked proposal, with a reason
python -m sutradhar run --story <id>                  # make a recorded story again (its film withdrawn)
python -m sutradhar run <slug>                        # carry an episode on
```

Each call prints JSON. Copy its `next` command to carry on.

| status | exit | what to do |
|---|---|---|
| `needs_author` | 3 | write or fix the files in `write`, using `failures` and the section named in `runbook`, then run `next` |
| `blocked` | 2 | something outside the episode stops the run (a tool, the ledger, the kill switch, a key, or narration waiting for the owner's yes): fix it or ask |
| `failed` | 2 | the episode is parked in the ledger (research dropped the story, or a gate still failed after `run.max_repairs` fixes): tell the owner why |
| `done` | 0 | the film is approved, packaged in `build/<slug>/release/` and recorded in the ledger |

```mermaid
flowchart TD
    A["preflight, ideate, claim"] --> B["research: dossier.yaml"]
    B --> C["story: beats.yaml"]
    C --> D["script + read-through, owner approves"]
    D --> E{"voice: takes cached, or owner buys them"}
    E --> F["plan: bible + timeline"]
    F --> G["film: film.mjs + score.py, plan gate"]
    G --> H["storyboard: look, then --approve"]
    H --> I["make: sound, render, gates, QA, review pack"]
    I --> J["review: watch, tick REVIEW.md"]
    J --> K(["package: build/slug/release/"])
```

A run keeps its place in `episodes/<slug>/state.json`. A stage is done for the inputs it ran
on; change an input and that stage and those after it run again, nothing earlier. A run stopped
or killed carries on where it was, and a finished render or a bought take is never paid for
twice. One run works on an episode at a time (`episodes/<slug>/.run.lock`). The run never buys
narration, publishes or commits: those wait for the owner (see [AGENTS.md](../AGENTS.md)).

## preflight

Python 3.11+, Node 22+, FFmpeg, the npm packages (`npm ci`), at least `run.min_free_gb` free, a
valid ledger, the kill switch off (`ledger/control.yaml`), no claim older than
`claims.ttl_hours`, and the `main` branch. `python -m sutradhar preflight --voice-chars <N>` also
checks the voice budget: with `ELEVENLABS_API_KEY` set the account is read live; without one,
`python -m sutradhar preflight --voice-left <N>` records what the account shows, and that record
counts for `voice.usage_max_age_minutes`.

`python -m sutradhar ledger release --stale` frees old claims; `ledger resume` lifts the kill
switch, but only when whoever paused it says so.

## ideate

With nothing named, the run makes the next film on [the roadmap](#the-roadmap). It reads the channel
first (`youtube sync`), so a film taken off the schedule in YouTube Studio is seen. If the next
story has no research yet, it names the file to write. A withdrawn film is made again in its own
folder: its research, script and recorded voice stand, and everything from the plan on is done anew.

Research goes to `research/topics/<date>-<subject>.yaml` (the model is `sutradhar/ledger/topics.py`;
`research/topics/2026-12-20-moon.yaml` is a worked example):

- `method`: where you searched and what you read.
- At least three `proposals` (one is enough for a story the roadmap names), each with a `story` (id, titles, aliases, kind, source `anchors`,
  `characters`, key `events`, `synopsis`), the `hook` the film opens on (a question about
  something people see, believe or do), the `real_world` tie ("and truly ..."), `interest`
  (signs people want it now, each with where it was seen), `sources` (title, ref, url, a `quote`
  copied word for word, `primary: true` for the text itself), `scores` 1..5 for `hook`,
  `curiosity`, `originality`, `accuracy` and `visual` with `reasons`, and `risks` (disputed
  versions, what is folklore).
- `rejected`: ideas looked at and set aside, and why.

Check each idea first: `python -m sutradhar ledger check "<the idea in a sentence>"`. Then
`python -m sutradhar topics <file>` ranks the proposals: the weighted mean of the scores
(`topics.weights`), less `topics.same_source` and `topics.same_lead` for a source or lead used in
the last `topics.recent_window` films (a story on the roadmap loses nothing: a season keeps its
book and its heroes). A proposal under `topics.min_accuracy`, with no primary
text quoted (folk tales aside), dropped before, or not distinct from every made film is left
out. `run --topics <file>` takes the top one and writes the ranking to `01_research/topic.yaml`.
A `duplicate` is never made; a `review` needs the owner's decision, recorded with
`python -m sutradhar ledger judge same|different <idea or id> <story> --why "..."`.

Favour stories the library can stage well and a viewer can follow in under three minutes: one
incident with a clear want, a turn and an ending that answers the opening question.

A public video on the channel that no film here made is known by its title: a story whose
characters it names comes back as `review`. Settle it with `ledger judge same|different <id> youtube:<video id> --why "..."`.

## The roadmap

`ledger/roadmap.yaml` says what the channel makes. A **collection** is an open group of whole
stories and a **season** is one long story in numbered episodes; each is one YouTube playlist. A film
has one `home`, and may stand in one more collection (`also`). In a collection its `place` is its
place in the larger story, whenever it is made; in a season it has its episode number, `ep`. The
`queue` is the order films are made in.

```
python -m sutradhar roadmap show                    # every playlist in story order, and what is next
python -m sutradhar roadmap propose <file>          # a change, and what is wrong with it; adds nothing
python -m sutradhar roadmap approve <id>            # record the owner's yes to a collection or season
python -m sutradhar roadmap approve --from <file>   # add an approved proposal
```

A proposal file has the roadmap's own lists (`collections`, `seasons`, `queue`) with only what is new
or changed; `before: <story>` puts a film ahead of another. Show the owner the proposal and approve it
only after their yes. The run refuses an unapproved collection or season, an episode before the one
that comes before it is scheduled, a story listed twice and a film with no place. When the queue is
finished it stops: research new stories and propose them.

A season's episode ends its own part of the story, and may point to the next one, except the last.
Its title gets the season's name and number, and its description the link to the episode before; both
are added for you.

## claim

The run claims the story in `ledger/videos.yaml` (one live production per story), scaffolds
`episodes/<slug>/` from the starter and fills `story_id` and `topic` in the brief. Nothing to write.

## research

Write `episodes/<slug>/01_research/dossier.yaml` before any story document.

1. Find the story in the source the topic research's `anchors` name. Read the text itself or a
   translation, not only retellings.
2. List at least `research.min_sources` sources with a url or an edition, and when you read them.
3. Write each fact the film may state as a `claim` in your own words, with `ref` (chapter and
   verse, or the section as that source numbers it) and a `quote` of at least
   `research.min_quote_chars` characters copied exactly from the page you read, never from memory.
4. Where tellings differ, add a `variants` entry and say which one the film follows.
5. List in `not_in_source` what popular versions add that the sources lack.
6. If the sources do not support a film, set `verdict: drop` and say why: the run records it and
   the story is never picked again.

## story

Write `01_story/beats.yaml`: narrow the tale to one whole encounter (`arc`: incident, want,
obstacle, turn, resolution), compare at least three `structures`, place the opening `hook`
inside `story.max_hook_s`, place `turn_at` between `story.min_turn_share` and
`story.max_turn_share` of the length, and cover the film with beats. Each beat has its
`intensity` (0..1) and `emotion` (-1..1), from which the director chooses every shot, its
`colors`, and in `feel` who is in it and what they feel. The `characters` are the ids the bible
will cast.

## script

Write every line the narrator says or the screen shows in `01_story/script.yaml`. Compare at least
`script.min_hooks` opening lines in `hooks_considered`, avoid `script.cliche_openings`, and let
each line name the dossier `facts` it rests on (only `framing` lines, a title or a question to
the viewer, state nothing). Hindi in Devanagari, each line under `script.max_segment_aksharas`,
the spoken time within `script.max_speech_share` of the film at
`script.target_aksharas_per_second` (an estimate until the takes are recorded; then the film need
only hold the takes). Give a line a short `direction` (one or two words:
`warmly`, `awed`). Where a line names someone on purpose who is not on screen (a source's title,
reported speech, a god yet to come), list their cast id in `offscreen`. The film ends on its own
last line: no "part 2", no trailing question (a season's episode before the last may lead on).

Then read it through as the story editor, as a newcomer would hear it
(`01_story/read_through.yaml`): answer every question in `story_edit.questions` yes or no with
what shows it. A no means change the script and read again. Show the owner the beats, the
script and the read-through; set `approved: true` only after they say yes. Changing the words
asks for a fresh read and approval; changing a direction does not.

## voice

For a brief with `voice: true` (every film). Valid takes in `episodes/<slug>/voice/` are reused
free. When lines need takes the run stops `blocked` with the lines and the estimated credits:

1. Run `python -m sutradhar voice plan <slug>` (and `python -m sutradhar voice status` with a
   key), tell the owner the lines, `eleven_v4`, the provider and the cost, and wait for their yes.
2. Then `python -m sutradhar voice make <slug>` (with a key), or `voice requests` + the ElevenLabs
   connector + `voice import` (without one). See [ElevenLabs](INTEGRATIONS.md#elevenlabs).
3. A take that fails voice QA twice stops the run with the line named: shorten or reword it.

If the narration runs slow, `python -m sutradhar voice retime <slug> --tempo 1.08 --gap 0.4`
closes it up without buying it again. Keep within `elevenlabs.film_credit_budget` by telling one
incident well, never by speeding the telling up.

## plan

Write the bible and the timeline ([the documents](PRODUCTION.md#the-episode)):

- `02_bible.yaml`: the tone, the palette, the `cast` (every character from `theatre/cast`, with
  every form in which the narration names them), the `places` (each a set from `theatre/sets`, or
  `film` for one drawn in the film alone) and the `music` (an ensemble from
  `sutradhar/audio/instruments.py`, its lead, mode, tonic, tempo, meter and form). A character or
  a place the library lacks is added to the library first.
- `03_timeline.yaml`: after the takes, from `python -m sutradhar voice times <slug>`: a text per
  spoken line at its take's time, the sections (each with its ambience `environment` and its
  `mood` for the lead), and the events the picture and the sound share, anchored to the words
  (`sync: word`, `line`, `word`).

Set the duration in the brief and `episode.yaml` from the takes: the film ends as the curtain closes,
at most `story.max_tail_s` after its last spoken word, never on a long tail of music.
`python -m sutradhar check <slug>` shows every failure at once.

## film

Write the picture, `film.mjs`, and the score, `score.py`
([The film](PRODUCTION.md#the-film), [The score](PRODUCTION.md#the-score)). The run waits until
both differ from the starter, then runs the cast gate (every puppet built from its character in
`theatre/cast`, unchanged, and no two alike: [Characters](PRODUCTION.md#characters)), asks the
director for its plan and runs the plan gate: every
plate in a place the bible lists, shots paced like the reference films, the camera never
repeating a move in one place, cuts carrying the film. `python -m sutradhar plan <slug>` runs
the same by hand.

## storyboard

The run draws a frame from every shot and from the middle of every narration line, and the cast
sheet, and runs the continuity gate: everyone a beat puts on stage is seen in it, whoever the
narration names is on screen while it is said, and the captions stay in the safe zone and off
faces. Then look at `build/<slug>/film/storyboard/storyboard.jpg` and `cast.png` against
[the picture standard](PRODUCTION.md#the-picture-standard), fix what falls short in `film.mjs`,
and sign off: `python -m sutradhar storyboard <slug> --approve`. A change to the film, the bible,
the timeline or the library afterwards asks for a fresh look.

## make

The run calls `make`: every pre-production gate, the director's plan, the score and the sound
gate, the master and the mix gate, the storyboard and the continuity gate, the render, the film
measured against the reference films (the render gate), QA and the review pack. A failed gate
stops it with the report in `failures`: fix the cause in the film, the score or the documents,
never the gate. Each failed attempt counts toward `run.max_repairs`.

## review

Watch `build/<slug>/output/<slug>.mp4` with sound, at normal speed, whole. Then look at
`build/<slug>/review/`: `shots.jpg` (every shot), `beats.jpg` (every beat), `timeline.jpg` (the
film every 2 s), `cast.png`, `measures.json`, `continuity.json` and the gates. Listen in stereo
and mono at a fixed volume. Tick a line of `REVIEW.md` only for what you checked across the whole
film; fix anything that fails and make again (a new render needs a new review). When every line is
ticked the run approves the film and records it in the ledger.

## package

Write `episodes/<slug>/04_release.yaml` (the run copies a starter with the rules in it):

- `title`: natural Hinglish in Roman script, 20 to 100 characters: the story's hook as a question
  or a promise, with the main name in it; three `title_options`, the pick among them.
- `description`: two or three sentences in the same Hinglish on what the story is and where it
  comes from (the sources and the hashtags are added for you). Everything public is written for
  the viewer about the story: how the film was made, its tools and our own notes stay out. AI
  narration is declared through YouTube's altered-content setting, which the upload sets.
- `keywords` (one in the title's first 40 characters), `tags`, `hashtags` (2 to 5, `#Shorts`
  first) and a `pinned_comment`: the channel's own comment, one question only this story raises
  that a viewer would want to answer (never another film's comment reworded).
- `thumbnail`: a 9:16 Hinglish lockup in the upper sky: an optional `eyebrow`, a 1 to 4 word
  `headline`, an optional `kicker`, three `options` at least a second apart and the `pick`.
  `python -m sutradhar thumbnail <slug>` draws them from the film, captions off, and checks them.

`python -m sutradhar metadata <slug>` writes `episodes/<slug>/metadata.md`: every field ready to
copy, each in its own fenced block. Share metadata the same way anywhere else. Then read that
sheet as a viewer who has just found the film, and answer each of `release.read_questions` under
`read` in `04_release.yaml`, yes or no with what in the text shows it, on the `digest` the command
prints; a no means rewrite and read again. The run checks the release and builds
`build/<slug>/release/` (by hand: `python -m sutradhar package <slug>`).

## Publishing and Git

Neither runs inside `run`; both wait for the owner's go-ahead.

- `python -m sutradhar youtube plan <slug>` shows the upload and the next free 6:30 PM IST slot
  and the playlists it joins, without a network call. With `publishing: on` and the owner's yes,
  `python -m sutradhar youtube publish <slug>` uploads it private and scheduled, then
  `python -m sutradhar youtube verify <slug>` and `python -m sutradhar youtube sync`. The
  pinned comment is posted and pinned by hand once the film is public (metadata.md has it
  ready): YouTube's API cannot pin, and nothing runs at the 6:30 PM release.
- Before a commit: `pytest`, `ruff check . && ruff format --check .` and `node --check` on every
  `.mjs` touched; then, with the owner's yes, commit under the configured identity and run
  `python -m sutradhar repro check <slug>`.

## Making a film again

Any committed film can be made again from a fresh clone:

```
git clone https://github.com/manishborikar92/Sutradhar.git
cd Sutradhar
python -m venv .venv && . .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -e ".[dev]" -c constraints.txt
npm ci
python -m sutradhar repro check <slug>
python -m sutradhar make <slug>
```

`repro check` fails when a source is uncommitted or changed, or a voice take is missing or not
the approved file (`python -m sutradhar voice restore <slug>` fetches it from the ElevenLabs
history for free). Compare with `python -m sutradhar repro compare <original.mp4> <new.mp4>`.
A film whose sources are no longer in the tree names, in `ledger/videos.yaml`, the
`source_commit` that holds them: check that commit out into a worktree and `make` it there, with
the tools its `made_with` lists.

## When something goes wrong

- **A stage keeps failing.** After `run.max_repairs` fixes the episode is parked (`failed` in the
  ledger) and the story is free again. Tell the owner what failed.
- **Another run holds the lock.** Wait for it. A lock left by a process that has ended is taken over.
- **Start an episode over.** Delete `episodes/<slug>/state.json`; the documents stay.
- **Publishing stopped.** Read the reason, fix it ([YouTube](INTEGRATIONS.md#youtube)), then publish
  again: the ledger and the upload marker make a repeat safe.
- **Stop everything.** `python -m sutradhar ledger pause --why "..."`: no run starts until `ledger resume`.
