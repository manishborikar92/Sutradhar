# Runbook: making a video

The procedure an agent (or a person) follows to take one film from an idea to a scheduled
video with `python -m sutradhar run`. The run does the bookkeeping: it takes the next film
from the roadmap, claims its story, checks every document, renders, schedules the upload and records
it all in the ledger. It never writes a document itself. Where writing is needed it stops, says what to write, and you run it again.

```
python -m sutradhar run                               # the roadmap's next film: start it, or carry it on
python -m sutradhar run --topics <file>               # the best story in the topic research
python -m sutradhar run --topics <file> --pick <id>   # a lower-ranked proposal, with a reason
python -m sutradhar run --story <id>                  # make a recorded story again (its film withdrawn)
python -m sutradhar run <slug>                        # carry an episode on
python -m sutradhar run <slug> --approved "<their words>"   # the owner said yes to what it stopped to show
```

Each call prints JSON. Copy its `next` command to carry on. `runbook` names the section below to follow, and
`format_guide` the guide to this kind of film ([formats](PRODUCTION.md#formats)): what is particular to its
length, pace, cover and release stands there, not here.

| status | exit | what to do |
|---|---|---|
| `needs_author` | 3 | write or fix the files in `write`, using `failures` and the section named in `runbook`, then run `next` |
| `ask_owner` | 4 | show the owner everything in `show` and wait; on their yes run `next` with their own words |
| `blocked` | 2 | something outside the episode stops the run (a tool, the ledger, the kill switch, a key, YouTube): fix it or ask |
| `failed` | 2 | the episode is parked in the ledger (research dropped the story, or a gate still failed after `run.max_repairs` fixes): tell the owner why |
| `done` | 0 | the film is approved, scheduled and recorded in the ledger; running it again does nothing |

```mermaid
flowchart TD
    A["preflight, ideate, claim"] --> B["research: dossier.yaml"]
    B --> C["story + script, read through"]
    C --> D{{"STOP 1, go_ahead: story, script, playlist, narration cost"}}
    D --> E["voice: the takes"]
    E --> F["plan: bible + timeline"]
    F --> S["staging: key scenes tried as stills"]
    S --> G["film: film.mjs + score.py"]
    G --> H["storyboard: look, then --approve"]
    H --> I["make: sound, render, gates, QA, review pack"]
    I --> J["review: watch, tick REVIEW.md"]
    J --> K["package: build/slug/release/"]
    K --> L{{"STOP 2, schedule: the film, its title, its time"}}
    L --> M(["uploaded private, scheduled, in its playlist"])
```

A run keeps its place in `episodes/<slug>/state.json`. A stage is done for the inputs it ran
on; change an input and that stage and those after it run again, nothing earlier. A run stopped
or killed carries on where it was, and a finished render or a bought take is never paid for
twice. One run works on an episode at a time (`episodes/<slug>/.run.lock`). The run never commits.

The owner's yes is kept in `episodes/<slug>/approvals.yaml` for exactly what they were shown. Change
the words of the script or the playlist after the first yes, or the film, its title or its playlist
after the second, and the run stops there again.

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
`tests/fixtures/topics.yaml` is a worked example):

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
the last `topics.recent_window` films. A proposal under `topics.min_accuracy`, with no primary
text quoted (folk tales aside), dropped before, or not distinct from every made film is left
out. `run --topics <file>` takes the top one and writes the ranking to `01_research/topic.yaml`.
A `duplicate` is never made; a `review` needs the owner's decision, recorded with
`python -m sutradhar ledger judge same|different <idea or id> <story> --why "..."`.

Favour stories the library can stage well and a viewer can follow at the length of the format: one
incident with a clear want, a turn and an ending that answers the opening question.

A public video on the channel that no film here made is known by its title: a story whose
characters it names comes back as `review`. Settle it with `ledger judge same|different <id> youtube:<video id> --why "..."`.

## The roadmap

`ledger/roadmap.yaml` says what the channel makes: its `playlists`, each a YouTube playlist, and the
`queue`, the films in the order they are made. A film belongs to one playlist, and its `place` there
is its place in the larger story (10 stands before 20), whenever it is made.

```
python -m sutradhar roadmap show                                  # every playlist in story order, and what is next
python -m sutradhar roadmap add <story> --before <story>          # queue a film the owner chose (--tells "..." says what it is)
python -m sutradhar roadmap place <story> --playlist <id>         # put a film where it belongs (--at <place>)
```

The owner chooses the films: `roadmap add` only after their yes. When the queue is finished the run
stops: research new stories and propose them.

You choose the playlist. The run asks for it before `go_ahead`, so the owner sees the choice with the
script. Ask which playlist a viewer who liked this film
would look in, by the heroes and the theme and not by the source book alone. Make a new one
(`--title`, `--about`, `--why`) only when none that stands suits, and at least three stories you
could name would belong there; its title follows the others (Hindi name · English name). It is made
on YouTube, public, when its first film is scheduled. A film already scheduled or out is moved only
with the owner's yes.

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
last line: no "part 2", no trailing question.

Then read it through as the story editor, as a newcomer would hear it
(`01_story/read_through.yaml`): answer every question in `story_edit.questions` yes or no with
what shows it. A no means change the script and read again. Changing the words
asks for a fresh read; changing a direction does not.

## go_ahead

The first stop. Put the film in its playlist when the run asks ([the roadmap](#the-roadmap)); then it
prints `ask_owner`. Show the owner, together: the story and its turn, every line of the script, what
the read-through doubted, the playlist and why, and the narration: its lines, the model and the
estimated credits. Their yes allows the narration to be recorded, up to that cost.

## voice

For a brief with `voice: true` (every film). Valid takes in `episodes/<slug>/voice/` are reused
free. When lines need takes the run names them:

1. `python -m sutradhar voice make <slug>` (with a key), or `voice requests` + the ElevenLabs
   connector + `voice import` (without one). See [ElevenLabs](INTEGRATIONS.md#elevenlabs). Both refuse
   what the owner has not allowed.
2. A take that fails voice QA twice stops the run with the line named: shorten or reword it. New words
   go back to `go_ahead`; a line read again beyond the agreed cost asks for that cost alone.

If the narration runs slow, `python -m sutradhar voice retime <slug> --tempo 1.08 --gap 0.4`
closes it up without buying it again. Keep within `elevenlabs.film_credit_budget` by telling one
incident well, never by speeding the telling up.

## plan

Write the bible and the timeline ([the documents](PRODUCTION.md#the-episode)):

- `02_bible.yaml`: the tone, the palette, the `cast` (every character from `theatre/cast`, with
  every form in which the narration names them), the `places` (each a set from `theatre/sets`, or
  `film` for one drawn in the film alone) and the `music` (an ensemble from
  `config.yaml` `sound.keep.instruments`, its lead, mode, tonic, tempo, meter and form). A character or
  a place the library lacks is added to the library first.
- `03_timeline.yaml`: after the takes, from `python -m sutradhar voice times <slug>`: a text per
  spoken line at its take's time, the sections (each with the place heard in it, `environment`, and its
  `mood` for the lead), and the events the picture and the sound share, anchored to the words
  (`sync: word`, `line`, `word`).

Set the duration in the brief and `episode.yaml` from the takes: the film ends as the curtain closes,
at most `story.max_tail_s` after its last spoken word, never on a long tail of music.
`python -m sutradhar check <slug>` shows every failure at once.

## staging

Try the key scenes before drawing the film. In `02_staging.yaml` stage at least
`film.staging.scenes` beats, the hook and the turn among them, two or three ways each. The ways
differ in what the viewer feels (whose eyes we see through, who is large and who is small, what is
hidden), not in small numbers. Each is a small film file of its own in `staging/`, with only that
scene's plates. The run draws them side by side in `build/<slug>/film/staging/staging.jpg`: look, then
write each scene's `pick` and `why` it is the better picture, and build the film from the picks.

## film

Write the picture, `film.mjs`, and the score, `score.py`
([The film](PRODUCTION.md#the-film), [The score](PRODUCTION.md#the-score)). The run waits until
both differ from the starter, then runs the cast gate (every puppet built from its character in
`theatre/cast`, unchanged, and no two alike: [Characters](PRODUCTION.md#characters)), asks the
director for its plan and runs the plan gate: every
plate in a place the bible lists, shots paced like the reference films, the camera never
repeating a move in one place, cuts carrying the film. Then the action gate checks what the characters
do on every frame ([An action](PRODUCTION.md#an-action)): arrows, hands, faces, distances, sizes and
shadows. Last, the film is compared with the most recent
ones: one that repeats their opening, closing line or palette is told so. `python -m sutradhar plan <slug>` runs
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
ticked the run records the film in the ledger.

## package

Write `episodes/<slug>/04_release.yaml` (the run copies a starter with the rules in it):

- `title`: natural Hinglish in Roman script, 20 to 100 characters: the story's hook as a question
  or a promise, with the main name in it; three `title_options`, the pick among them.
- `description`: two or three sentences in the same Hinglish on what the story is and where it
  comes from (the sources and the hashtags are added for you). Everything public is written for
  the viewer about the story: how the film was made, its tools and our own notes stay out. AI
  narration is declared through YouTube's altered-content setting, which the upload sets.
- `keywords` (one in the title's first 40 characters), `tags`, `hashtags` (2 to 5, the
  format's own first: `release.format_hashtag`) and a `pinned_comment`: the channel's own comment, one question only this story raises
  that a viewer would want to answer (never another film's comment reworded).
- `thumbnail`: a Hinglish lockup in the upper sky: an optional `eyebrow`, a 1 to 4 word
  `headline`, an optional `kicker`, three `options` at least a second apart and the `pick`.
  `python -m sutradhar thumbnail <slug>` draws them from the film, captions off, and checks them.

`python -m sutradhar metadata <slug>` writes `episodes/<slug>/metadata.md`: every field ready to
copy, each in its own fenced block. Share metadata the same way anywhere else. Then read that
sheet as a viewer who has just found the film, and answer each of `release.read_questions` under
`read` in `04_release.yaml`, yes or no with what in the text shows it, on the `digest` the command
prints; a no means rewrite and read again. The run checks the release and builds
`build/<slug>/release/` (by hand: `python -m sutradhar package <slug>`).

## schedule

The second stop, and then the last step. The run shows the film, its title, its playlist, when it goes
public (the next free 6:30 PM IST slot), what it spent, and each piece of advice the film went against
with its reason. Show the owner all of it; if `rules_to_drop` names a rule that three films have
broken, propose dropping it. Their yes uploads the film: private, scheduled, in its playlist, read
back and recorded ([what an upload is](INTEGRATIONS.md#what-an-upload-is)). If YouTube cannot finish,
the run is `blocked` and the same yes stands until that time has gone: run it again. With `publishing: off` it ends after the
yes and uploads nothing.

The pinned comment is posted and pinned by hand once the film is public (metadata.md has it ready).

## Commits

Before a commit: `pytest`, `ruff check . && ruff format --check .` and `node --check` on every `.mjs`
touched; `pytest -m slow` too (it makes and schedules a whole film on a pretend YouTube) after a change
to the run, `make` or the renderer. Then, with the owner's yes, commit under the configured identity
and run `python -m sutradhar repro check <slug>`.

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
- **Scheduling stopped.** Read the reason, fix it ([YouTube](INTEGRATIONS.md#youtube)), then run the
  film again: the ledger and the upload marker make a repeat safe.
- **Stop everything.** `python -m sutradhar ledger pause --why "..."`: no run starts until `ledger resume`.
