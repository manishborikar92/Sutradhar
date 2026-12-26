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

Each call prints JSON. Copy its `next` command to carry on. `skills` names the craft this stage needs: read
that, and not the others. `runbook` names the section below, and `format_guide` the guide to this kind of
film: what is particular to its length, pace, cover and release stands there.

| status | exit | what to do |
|---|---|---|
| `needs_author` | 3 | write or fix the files in `write`, using `failures` and the section named in `runbook`, then run `next` |
| `ask_owner` | 4 | show the owner everything in `show` and wait; on their yes run `next` with their own words |
| `blocked` | 2 | something outside the episode stops the run (a tool, the ledger, the kill switch, a key, YouTube): fix it or ask |
| `failed` | 2 | the episode is parked in the ledger (research dropped the story, or one fault stood after `run.max_repairs` fixes): tell the owner why |
| `done` | 0 | the film is approved, scheduled and recorded in the ledger; running it again does nothing |

```mermaid
flowchart TD
    A["start: tools, the roadmap's next film, its story claimed"] --> B["research: dossier.yaml, its quotes found on their pages"]
    B --> C["tell: three tellings, the story, a fresh reader"]
    C --> D{{"STOP 1, go_ahead: story, reading, playlist, narration cost"}}
    D --> E["voice: the takes"]
    E --> F["plan: bible + timeline"]
    F --> G["film: key scenes tried as stills, then film.mjs + score.py"]
    G --> H["look: the storyboard, then --approve"]
    H --> I["make: sound, render, gates, QA, review pack"]
    I --> J["review: watch, tick REVIEW.md"]
    J --> K["release: 04_release.yaml"]
    K --> L{{"STOP 2: the film, its title, its time"}}
    L --> M(["uploaded private, scheduled, in its playlist"])
```

A run keeps its place in `episodes/<slug>/state.json`. A stage is done for the inputs it ran
on; change an input and that stage and those after it run again, nothing earlier. A run stopped
or killed carries on where it was, and a finished render or a bought take is never paid for
twice. It also counts each stage's tries and minutes (yours, not the owner's), and leaves them in the ledger
with the film. One run works on an episode at a time (`episodes/<slug>/.run.lock`). The run never commits.

The owner's yes is kept in `episodes/<slug>/approvals.yaml` for exactly what they were shown. Change
the words of the script or the playlist after the first yes, or the film, its title or its playlist
after the second, and the run stops there again.

## start

Python 3.11+, Node 22+, FFmpeg, the npm packages (`npm ci`), at least `run.min_free_gb` free, a
valid ledger, the kill switch off (`ledger/control.yaml`), no claim older than
`claims.ttl_hours`, and the `main` branch. `python -m sutradhar preflight --voice-chars <N>` also
checks the voice budget: with `ELEVENLABS_API_KEY` set the account is read live; without one,
`python -m sutradhar preflight --voice-left <N>` records what the account shows, and that record
counts for `voice.usage_max_age_minutes`.

`python -m sutradhar ledger release --stale` frees old claims; `ledger resume` lifts the kill
switch, but only when whoever paused it says so.

### Choosing the story

With nothing named, the run makes the next film on [the roadmap](#the-roadmap). It reads the channel
first (`youtube sync`), so a film taken off the schedule in YouTube Studio is seen. If the next
story has no research yet, it names the file to write. A withdrawn film is made again in its own
folder: its research, script and recorded voice stand, and everything from the plan on is done anew.

Research goes to `research/topics/<date>-<subject>.yaml` (the model is `sutradhar/ledger/topics.py`;
`tests/fixtures/topics.yaml` is a worked example):

- `method`: where you searched and what you read.
- At least three `proposals` (one is enough for a story the roadmap names), each with a `story` (id, titles, aliases, kind, source `anchors`,
  `characters`, key `events`, `synopsis`), the `hook` (the first moment: what we meet that has to be
  followed), the `choice` (who in it has to choose, and what it costs them), `interest`
  (signs people want it now, each with where it was seen), `sources` (title, ref, url, a `quote`
  copied word for word, `primary: true` for the text itself) and `risks` (disputed versions, what is
  folklore). `real_world` is something of today the story meets, only where it does.
- `rejected`: ideas looked at and set aside, and why.

Check each idea first: `python -m sutradhar ledger check "<the idea in a sentence>"`. Then
`python -m sutradhar topics <file>` puts the proposals in order: a [fresh reader](#tell) who found none
of them ranks them, and `topics.same_source` and `topics.same_lead` move one down for a source or
lead used in the last `topics.recent_window` films. A proposal with no primary text quoted (folk
tales aside), dropped before, or not distinct from every made film is left out. `run --topics <file>` takes the top one and writes the ranking to `01_research/topic.yaml`.
A `duplicate` is never made; a `review` needs the owner's decision, recorded with
`python -m sutradhar ledger judge same|different <idea or id> <story> --why "..."`.

Look for one incident in which someone has to make a hard choice and pays for it. A dark ending is no
reason to pass one over, and a story is not better for having a festival or a fact of today beside it.

A public video on the channel that no film here made is known by its title: a story whose
characters it names comes back as `review`. Settle it with `ledger judge same|different <id> youtube:<video id> --why "..."`.

The run then claims the story in `ledger/videos.yaml` (one live production per story), makes
`episodes/<slug>/` from the starter and fills `story_id` and `topic` in the brief.

## research

Write `01_research/dossier.yaml` as [the story skill](../.claude/skills/story/SKILL.md) says. The gate wants sources,
facts quoted word for word, variants decided and a verdict. Then the run opens every page a fact cites and looks
for the quote on it (`sutradhar/quotes.py`; what it found is kept in `01_research/quotes.yaml`). A quote that
is not there fails: open the page and copy the words again, or drop the fact. A page the computer cannot read (a PDF, a
site that turns programs away) is listed as `quotes_unread` for the owner at `go_ahead`: look at those yourself first.
`python -m sutradhar quotes` does the same for every film's dossier at once.

## tell

[The story skill](../.claude/skills/story/SKILL.md) again, a step at a time: `01_story/tellings.yaml`, `01_story/story.yaml`, then what the
reader said. The gate checks what has one right answer: every claim rests on dossier facts, every number is theirs,
nothing in `kept_back` gets out before its moment, the film fits its format.

**The fresh reader** is the first of `config.yaml` `reader.with` on this machine: Antigravity, else a
clean Claude. Each question goes to it alone, in an empty folder. It hears the opening alone, then a few lines
more at a time, and says where it would leave; then it reads the script whole, retells it, and checks the teller's own
lines against the sources. When neither answers, the run names the question files in `build/<slug>/reading/`: give
each, alone, to a new helper that knows nothing of the film, and save its JSON beside it under the same name.

New words are read again; a direction, a picture or a silence is not a new script. After `reader.rounds` scripts the
film goes to the owner with the verdict it has. Words that are already recorded are settled: they keep to their
sources, and are not weighed or read again.

## go_ahead

The first stop. Put the film in its playlist when the run asks ([the roadmap](#the-roadmap)); then it
prints `ask_owner`. Show the owner, together: the story and every line of it, what the fresh reader
made of it (its verdict, how it retold the story, each point left standing and why), its length and
silences (`clock`), the playlist and why, and the narration: its lines, the model and the estimated
credits. Their yes allows the narration to be recorded, up to that cost.

## voice

For a brief with `voice: true` (every film). Valid takes in `episodes/<slug>/voice/` are reused
free. When lines need takes the run names them:

1. `python -m sutradhar voice make <slug>` (with a key), or `voice requests` + the ElevenLabs
   connector + `voice import` (without one). See [ElevenLabs](INTEGRATIONS.md#elevenlabs). Both refuse
   what the owner has not allowed.
2. A take that fails voice QA twice stops the run with the line named: shorten or reword it. New words
   go back to `go_ahead`; a line read again beyond the agreed cost asks for that cost alone.

If the narration runs slow, `python -m sutradhar voice retime <slug> --tempo 1.08` closes it up
without buying it again; the silences are `breath` and `hold` in the story. Keep within `elevenlabs.film_credit_budget` by telling one
incident well, never by speeding the telling up.

## plan

Follow [the stage skill](../.claude/skills/stage/SKILL.md) for the bible and the timeline; the music in them
is [the sound skill](../.claude/skills/sound/SKILL.md)'s.

## film

Two steps, each of which the run asks for: the key scenes tried as stills (`02_staging.yaml`), then the picture
(`film.mjs`, [stage](../.claude/skills/stage/SKILL.md)) and the score (`score.py`,
[sound](../.claude/skills/sound/SKILL.md)). The run waits until both differ from the starter, then runs the cast, plan
and action gates (`python -m sutradhar plan <slug>` runs the same by hand) and compares the film with the
most recent ones.

## look

Look at the storyboard and sign it off ([stage](../.claude/skills/stage/SKILL.md)):
`python -m sutradhar storyboard <slug> --approve`.

## make

The run calls `make`: every pre-production gate, the director's plan, the score and the sound
gate, the master and the mix gate, the storyboard and the continuity gate, the render, the film
measured against the reference films (the render gate), QA and the review pack. A failed gate
stops it with the report in `failures`: fix the cause in the film, the score or the documents,
never the gate. Each failed attempt counts toward `run.max_repairs`.

Only the plates that would come out differently are drawn again, so a small fix costs minutes and not a whole
render (`python -m sutradhar make <slug> --fresh` draws them all).

QA (`output/qa_report.json`, fail-closed): the format's size at the declared fps and length, H.264
yuv420p with AAC 48 kHz stereo, loudness within 0.5 LU of `master.lufs` and the true peak at or
under `master.true_peak`, at most 150 MB, no shot frozen over 2.5 s, no black gap but the ends.

## review

Watch `build/<slug>/output/<slug>.mp4` with sound, at normal speed, whole. Then look at
`build/<slug>/review/`: `shots.jpg` (every shot), `beats.jpg` (every beat), `timeline.jpg` (the
film every 2 s), `cast.png`, `measures.json`, `continuity.json` and the gates. Listen in stereo
and mono at a fixed volume. Tick a line of `REVIEW.md` only for what you checked across the whole
film; fix anything that fails and make again (a new render needs a new review). When every line is
ticked the run records the film in the ledger.

## release

Follow [the release skill](../.claude/skills/release/SKILL.md): write `04_release.yaml`, read it as a viewer, then
show the owner the finished film. Their yes uploads it, private and scheduled.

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

## Rules and advice

Most checks are strict: facts, continuity, clear narration, no gap or hard cut in the sound, a picture
that works. Some are advice, craft rules that usually make a better film: how long a shot holds,
how many camera moves, which colours, how soon the first thought lands, being unlike the last films. A report marks
these `advice`. Follow them, or break one on purpose: name the check in `choices.yaml` with what the
film gains, in a sentence. The owner reads every such choice before the film is scheduled, and a rule
that three films have broken is put to them to drop. The list is `ADVICE` in
`sutradhar/gates/common.py`.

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

- **A stage keeps failing.** After `run.max_repairs` fixes of one fault the episode is parked (`failed` in the
  ledger) and the story is free again. Tell the owner what failed.
- **Another run holds the lock.** Wait for it. A lock left by a process that has ended is taken over.
- **Start an episode over.** Delete `episodes/<slug>/state.json`; the documents stay.
- **Scheduling stopped.** Read the reason, fix it ([YouTube](INTEGRATIONS.md#youtube)), then run the
  film again: the ledger and the upload marker make a repeat safe.
- **Stop everything.** `python -m sutradhar ledger pause --why "..."`: no run starts until `ledger resume`.
