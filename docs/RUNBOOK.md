# Runbook: making the next video

This is the procedure an agent (or a person) follows to take one film from an idea to an
approved video with `python -m sutradhar run`. The run does the bookkeeping: it picks and
claims a story, checks every document, renders, and records the film in the ledger. It never
writes a document itself. Where writing is needed it stops, prints what to write, and you run
the same command again.

```
python -m sutradhar run --topics <file>       # start: the best story in the topic research
python -m sutradhar run --topics <file> --pick <id>   # a lower-ranked proposal, with a reason
python -m sutradhar run --story <id>          # make a recorded story again (its film withdrawn)
python -m sutradhar run <slug>                # resume an interrupted run
```

Each call prints JSON. When resuming, copy the returned `next` command.

| status | exit | what to do |
|---|---|---|
| `needs_author` | 3 | write or fix the files in `write`, using `failures` and the section of this runbook named in `runbook`, then run `next` |
| `blocked` | 2 | something outside the episode stops the run (a tool, the ledger, the kill switch, a missing key or sign-in, or missing voice takes awaiting owner approval): fix it or ask for confirmation |
| `failed` | 2 | the episode is parked in the ledger (dropped by research, or a gate still failing after `run.max_repairs` fixes); tell the person why |
| `done` | 0 | the film is approved, packaged in `build/<slug>/release/`, and recorded in the ledger |

One unified workflow takes every film cleanly through `package` (`build/<slug>/release/`). `run`
never buys ElevenLabs credits directly (cached valid takes reuse for free; missing takes pause
for `voice plan` cost review and explicit owner approval before `voice make <slug>`), and
never runs `git add/commit/push` or `youtube publish` automatically: those happen only when
explicitly authorized by the owner (see AGENTS.md).

```mermaid
flowchart TD
    Pre["preflight -> ideate -> claim"] --> Res["research (dossier.yaml)"]
    Res --> Story["story (beats.yaml: <=3s hook, bounded turn)"]
    Story --> Scr["script + read_through (3+ hooks, 11 checks, approved: true)"]
    Scr --> Voice{"voice: cached or confirm?"}
    Voice -->|"Direct REST / Connector"| Pln["plan (bible, art, shots, timeline) -> animate"]
    Pln --> Anim["animatic -> --approve (Checkpoint 3)"]
    Anim --> Make["make -> review (Checkpoint 4) -> package"]
    Make --> Out(["build/<slug>/release/"])
```

A run keeps its place in `episodes/<slug>/state.json`. A stage is done for the inputs it ran
on; edit an input and that stage and the ones after it run again, nothing earlier. A run that
is stopped or killed carries on where it was, and a finished render is never paid for twice.
One run works on an episode at a time (`episodes/<slug>/.run.lock`).

Rules that hold at every step: no AI-generated pictures, music or effects; no 3D; deterministic
frames; never commit, publish or buy ElevenLabs credits without explicit owner approval (see AGENTS.md).

## preflight

Python 3.11+, Node 22+, FFmpeg, HyperFrames installed, at least `run.min_free_gb` free, a valid
ledger, the kill switch off (`ledger/control.yaml`), no claim older than `claims.ttl_hours`,
and on `main` (never `master` or another branch). Passing `--voice-chars N` to `preflight` also
checks the voice budget manually. With
`ELEVENLABS_API_KEY` set, the account is read live (`python -m sutradhar voice status`).
Without a key, a budget can be recorded by hand: `python -m sutradhar preflight --voice-left
<N>` writes `build/_voice_usage.json`, which counts for `voice.usage_max_age_minutes`. Either
way the film must fit `voice.margin` times its estimate.

Fix what fails. `python -m sutradhar ledger release --stale` frees old claims; `ledger resume`
lifts the kill switch, but only when the person who paused it says so.

## ideate

Every film starts from fresh research; there is no list of stories to pick from. Write what you
found to `research/topics/<date>-<subject>.yaml` (the model is `sutradhar/ledger/topics.py`):

- `method`: where you searched and what you read.
- At least three `proposals`, each a `story` (id, titles, aliases, kind, source `anchors`,
  `characters`, key `events`, `synopsis`), the `hook` the film would open on (a question about
  something people believe or do), the `real_world` tie ("and truly ..."), `interest` (signs
  people want it now, each with where it was seen: search suggestions, festivals, news, questions
  people ask), `sources` (title, ref, url, a `quote` copied word for word, `primary: true` for
  the text itself), `scores` 1..5 for `hook`, `curiosity`, `originality`, `accuracy` and
  `visual` with `reasons`, and `risks` (disputed versions, what is folklore).
- `rejected`: ideas looked at and set aside, and why.

First check each idea against the films made: `python -m sutradhar ledger check "<the idea in a
sentence>"`, and look at `ledger/videos.yaml` and `ledger/research.yaml` (stories dropped before). Then
`python -m sutradhar topics <file>` ranks the proposals: the weighted mean of the scores
(`topics.weights`), less `topics.same_source` and `topics.same_lead` for a source or lead used in
the last `topics.recent_window` films. A proposal under `topics.min_accuracy`, with no primary
text quoted (folk tales aside), dropped before, or not distinct from every made film is left out.
`run --topics <file>` takes the top one and writes the ranking to `01_research/topic.yaml`.

A `duplicate` is never made. A `review` needs a person's decision, recorded with
`python -m sutradhar ledger judge same|different <idea or id> <story> --why "..."`.

## claim

The run claims the story in `ledger/videos.yaml` (one live production per story), scaffolds
`episodes/<slug>/` from the starter and fills `story_id` and `topic` in the brief. Nothing to
write here.

## research

Write `episodes/<slug>/01_research/dossier.yaml` before any story document.

1. Find the story in the source the topic research's `anchors` name. Read the text itself, or a
   translation of it, not only retellings. The anchors are starting points: if the story sits
   elsewhere, say so in the dossier.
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

## story

Before writing spoken lines, write `episodes/<slug>/01_story/beats.yaml`: narrow the tale to
one complete encounter (`arc`), compare alternative `structures`, place the viewer-stopping opening
`hook` inside `story.max_hook_s` (`<= 3.0 s`), place `turn_at` between `story.min_turn_share` and
`story.max_turn_share` (`35%..85%` of duration), and cover the film with colour- and feeling-tagged
beats grounded in dossier `facts`.

## script

Required when the brief has `voice: true` and checked whenever it has lines. Write every line the film
says or shows in `01_story/script.yaml`. Compare at least `script.min_hooks` opening hook candidates
in `hooks_considered` before picking the opening line, and avoid cliché openings (`script.cliche_openings`).
Each line lists the dossier `facts` it rests on; only `framing` lines (a question to the viewer, a
title) may state nothing. A number in a line must appear in a fact it cites. The film ends on its
own last line: no "part 2", no "next video", no question or trailing dots at the end. Keep concise
1–2 word ElevenLabs v4 `direction` tags (`warmly`, `awe`) rather than multi-word clauses. Hindi lines
are written in Devanagari, stay under `script.max_segment_aksharas`, and keep estimated spoken duration
within `script.max_speech_share` at `script.target_aksharas_per_second`.

For a narrated film, the stage then wants the story editor's read-through before any voice is
recorded (`01_story/read_through.yaml`, from the starter): read the script aloud as someone who
has never heard the story would hear it, identifying what the picture or sound must convey. Answer all
eleven questions in `story_edit.questions` yes or no with what in the script shows it. A no means
change the script and read it again. Present `01_story/beats.yaml`, `01_story/script.yaml`, and
`01_story/read_through.yaml` for owner Checkpoint 1 approval, then set `approved: true`.
`script` is the digest of the script read (the gate prints it); changing the words or who says them
asks for a new read and fresh approval, a voice direction change does not.

## voice

Only for a brief with `voice: true` (default for all narrated films; see [ElevenLabs](INTEGRATIONS.md#elevenlabs)).

1. Every run reuses valid cached or imported takes in `episodes/<slug>/voice/manifest.json` at
   zero credit cost. When takes are missing or modified, `run` pauses with the missing lines and
   estimated credit cost. Run zero-cost `python -m sutradhar voice plan <slug>` and
   `python -m sutradhar voice status`, explain what needs generating and the estimated credit
   cost, and ask the owner for explicit confirmation before running
   `python -m sutradhar voice make <slug>` (or `voice import` / `voice restore`).
2. Once confirmed, `voice make <slug>` generates all missing takes and `run <slug>` continues
   uninterrupted. If the owner declines, pause production without generating audio; never silently
   skip narration or switch to `voice: false` without explicit owner instruction.
3. A take that fails voice QA twice stops the run with the line named: shorten or reword it.
4. In `05_timeline.yaml`, each spoken line has a text with the script line's id; its `t0` is
   where the line starts speaking and its caption shows from `t0` to `t1`.
   `python -m sutradhar voice times <slug>` suggests times from the take lengths.
   `python -m sutradhar voice retime <slug> --tempo 1.1 --gap 0.4` closes up a slow read without
   voicing it again: every take is stretched from its recorded original (pitch kept), and the
   timeline and beat sheet are laid out again with `gap` s between lines (a little more where the
   scene changes). The music never stops under the narration: a declared silence is a held
   breath of at most 0.4 s, and the sound gate fails any longer gap in the music bed. The voice
   gate checks that every line has a take and a slot, that no two lines overlap, that speech
   ends inside the film and that captions stay up about as long as their lines.
5. Long lines are shown phrase by phrase on the take's word times; nothing to write for that.
   Keep a film's narration within `elevenlabs.film_credit_budget`: narrow the story to one incident
   with a beginning, middle and end rather than speeding the telling up.

## plan

Complete the [production documents](PRODUCTION.md#documents-and-gates) in order. Fill in `01_story/beats.yaml`,
`02_bible.yaml`, `04_shots.yaml`, `05_timeline.yaml`, and the brief's remaining fields. Take the
story's facts from the dossier (`facts` in beats.yaml cite them) and the words on screen from
the script. `python -m sutradhar check <slug>` shows every failure at once.

Choose the length and rhythm for this audience using [Pacing](PRODUCTION.md#pacing).
For narrated films, build around the actual takes. Set the duration in both the brief
and `episode.yaml`.

Plan one audio transition per shot boundary and an environment for each section. Prefer
music-only pauses when the story needs stillness. Check action anchors against the visual
blocking and spoken anchors against the approved take timings.

## animate

Block the film in `06_blocking.yaml` and write `score.py` from the timeline. See
[the scene kit](PRODUCTION.md#the-scene-kit) and [craft rules](PRODUCTION.md#the-craft-rules).
The run waits until both differ from the starter, then
runs the blocking gate. Plan what the film needs first: every character, creature, prop, place, effect and sound in
the story. Whatever the kit or `sutradhar/audio/` lacks, build before blocking it, in the
shared library when another story could use it, as
[Making what the film needs](PRODUCTION.md#making-what-the-film-needs) says; never substitute
a near miss or stage around the gap. Keep the starter `scene.js` (it stages the blocking with
the kit) unless the film has a signature moment only this story has: draw that in a hook
(`behind`, `front`, `over`, `actors`, `light`). A film whose own `scene.js` draws everything needs no blocking.

Run `python -m sutradhar animatic <slug>` (the `animatic` stage runs this automatically before `make`).

## animatic

Held frames over the finished sound (`build/<slug>/animatic/animatic.mp4` and `contact_sheet.jpg`).
Watch with sound at normal speed twice for story clarity, hook immediacy, and rhythm; adjust
`05_timeline.yaml`, `06_blocking.yaml`, or `score.py` if anything drags or lands late (any edit invalidates
prior approval and rebuilds the animatic). Once satisfied (Checkpoint 3), sign off with
`python -m sutradhar animatic <slug> --approve` before `make` begins the full render.

## make

The run calls `make`: score, master, composition, art, picture gate, render, QA and the review
pack. A failed gate stops it with the report in `failures`: fix the cause in the scene, the
score or the documents, never the gate. Each failed attempt counts toward `run.max_repairs`.

## review

Inspect `audio/continuity.json`, the mix gate and the encoded QA report.
Audition the film in stereo and mono including every cut, soft line, masked cue and decay.
Watch `build/<slug>/output/<slug>.mp4` with sound. In `build/<slug>/review/` check the strips, `faces.jpg`,
`shots.jpg` and `timeline.jpg`, then `motion/`: the shots at half speed and the onion skins, for the Motion line. Tick a line of `REVIEW.md` only for what you checked across the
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
- `title_options`: three different titles, the pick among them; `keywords`: the names a viewer
  searches, one in the title's first 40 characters; `pinned_comment`: one question about the
  story a viewer would want to answer.
- `thumbnail`: P1-R1 Hinglish upper-sky lockup in 9:16 only (`1080x1920`, Roman script): an
  optional short `eyebrow` gold pill, a 1 to 4 word Hinglish `headline`, an optional dark
  `kicker` sub-pill (`allow_devanagari: true` or `place: bottom` only when a story genuinely
  needs an override), three `options` at least a second apart (each may override copy or crop),
  and the `pick`. The film itself draws them, captions off: `python -m sutradhar thumbnail <slug>`
  writes 9:16 images and checks legibility, contrast, `2:3` / `4:5` framing and clear face/crown.

`python -m sutradhar metadata <slug>` checks the release text and writes `episodes/<slug>/metadata.md`
and `episodes/<slug>/metadata.json`,
everything ready to copy. Each field a person pastes into YouTube Studio (title, other titles,
description, tags, hashtags, pinned comment, thumbnail headline) is in its own fenced block so it
copies whole. Show metadata the same way wherever you share it (a chat, a report): one fenced
block per field, with the field's name above it. The run checks it (`release_written`, `title_*`, `keywords_*`,
`description_*`, `sources_cited`, `hashtags_*`, `tags_length`, the thumbnail checks) and builds
`build/<slug>/release/`. By hand: `python -m sutradhar package <slug>`.

## Publishing and Git (explicit authorization)

YouTube publishing and Git commits never run inside `sutradhar run`; both require explicit user
go-ahead in the conversation (see AGENTS.md and [YouTube](INTEGRATIONS.md#youtube)).

- **Preview / Publish:** `python -m sutradhar youtube plan <slug>` inspects the upload metadata and
  next free 6:30 PM IST slot with no network call. With `publishing: on` and explicit approval,
  `python -m sutradhar youtube publish <slug>` uploads privately, sets the thumbnail and captions,
  adds to the playlist, and verifies the scheduled video, followed by `youtube verify <slug>` and
  `youtube sync`.
- **Git commit / push:** After running `ruff check . && ruff format --check .`, `node --check`,
  and `pytest` on any shared library additions, ask for explicit permission before staging,
  committing (under the repo's configured `manishborikar92` / `manishborikar92@gmail.com` on
  `main`), or pushing, then confirm `python -m sutradhar repro check <slug>`.

## Making a film again

Any committed film can be made again from a fresh clone:

```
git clone https://github.com/manishborikar92/Sutradhar.git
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

The engine and the house look change over time (the stage gained depth, a new environment and
a softer finish), so a film made again on today's code is the same film in a newer look. To
remake an older film exactly as it was, check out the commit that holds its sources before
`make`, then compare. Use the commit its ledger record names (`made_with.commit` in
`ledger/videos.yaml`) only as a starting point: it is the head when the film was approved, and
the film is committed after that, so take the commit that added its sources, at or after it
(`git log -- episodes/<slug>`). A record from before that key was added has none: find the
commit with `git log -- episodes/<slug>` alone.

## When something goes wrong

- **A stage keeps failing.** After `run.max_repairs` fixes the episode is parked (`failed` in
  the ledger) and the story is free again. Tell the person what failed.
- **The run says another run holds the lock.** Wait for it. A lock left by a process that has
  ended is taken over on the next run.
- **Start an episode over.** Delete `episodes/<slug>/state.json`; the documents stay.
- **Publishing stopped.** Read the reason, fix it using [YouTube troubleshooting](INTEGRATIONS.md#youtube), then
  `python -m sutradhar youtube publish <slug>`. The ledger and the upload marker make a repeat
  safe.
- **Stop everything.** `python -m sutradhar ledger pause --why "..."`: no run starts until
  `ledger resume`.
