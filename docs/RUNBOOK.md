# Runbook: making the next video

This is the procedure an agent (or a person) follows to take one film from an idea to an
approved video with `python -m sutradhar run`. The run does the bookkeeping: it picks and
claims a story, checks every document, renders, and records the film in the ledger. It never
writes a document itself. Where writing is needed it stops, prints what to write, and you run
the same command again.

```
python -m sutradhar run                       # start: picks the best available story
python -m sutradhar run --story <id>          # choose an available catalog story
python -m sutradhar run <slug> --mode offline # resume an offline run. Keep the original mode.
python -m sutradhar run --mode auto           # the whole way: voice, release, upload, schedule, git
```

The one-prompt workflow in Claude Code is `/next-video` (`.claude/commands/next-video.md`), or
simply "Make the next Sutradhar video.": the agent runs `run --mode auto` and writes whatever it
asks for until the run ends.

Each call prints JSON. When resuming, copy the returned `next` command. Omitting
`--mode` selects offline even when the previous invocation used another mode.

| status | exit | what to do |
|---|---|---|
| `needs_author` | 3 | write or fix the files in `write`, using `failures` and the section of this runbook named in `runbook`, then run `next` |
| `blocked` | 2 | something outside the episode stops the run (a tool, the ledger, the kill switch, a missing key or sign-in, a used-up quota): fix it or tell the person |
| `failed` | 2 | the episode is parked in the ledger (dropped by research, or a gate still failing after `run.max_repairs` fixes); tell the person why |
| `done` | 0 | the film is approved and recorded in the ledger |

Modes:

- `offline` (default) spends nothing, reaches the network for nothing, and ends at an
  approved film. A narrated brief needs its takes already made.
- `semi` also writes the release folder and stops before publishing. Like offline, it uses
  existing takes. Buying missing takes separately requires explicit spending approval.
- `auto` does everything: buys the voice takes (paid ElevenLabs plan only), packages,
  uploads privately and schedules the film for the next free 6:30 PM IST slot (when
  `publishing: on` in `ledger/control.yaml`; `dry_run` says what it would upload), reads the
  channel back, then commits the episode, the ledger and any library pieces the film added
  (once they pass ruff, `node --check` and the tests) under the configured author and pushes
  them to `studio-pipeline`. It never commits on `main` and never force-pushes.

A run keeps its place in `episodes/<slug>/state.json`. A stage is done for the inputs it ran
on; edit an input and that stage and the ones after it run again, nothing earlier. A run that
is stopped or killed carries on where it was, and a finished render is never paid for twice.
One run works on an episode at a time (`episodes/<slug>/.run.lock`).

Rules that hold at every step: no AI-generated pictures, music or effects; no 3D; deterministic
frames; never commit, publish or buy voice outside what the mode allows (see AGENTS.md).

## preflight

Python 3.11+, Node 22+, FFmpeg, HyperFrames installed, at least `run.min_free_gb` free, a valid
ledger, the kill switch off (`ledger/control.yaml`), no claim older than `claims.ttl_hours`,
and off `main` and `master`. An auto run planning narration checks the voice budget. With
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

Required when the brief has `voice: true` and checked whenever it has lines. Write every line the film
says or shows in `01_story/script.yaml`. Each line lists the dossier `facts` it rests on; only
`framing` lines (a question to the viewer, a title) may state nothing. A number in a line must
appear in a fact it cites. The film ends on its own last line: no "part 2", no "next video", no
question or trailing dots at the end. Hindi lines are written in Devanagari and stay under
`script.max_segment_aksharas`; the voice gate checks the actual recorded timings.

For a narrated film, the stage then wants the story editor's read-through before any voice is
recorded (`01_story/read_through.yaml`, from the starter): read the script aloud as someone who
has never heard the story would hear it, identifying what the picture or sound must convey. Answer each question in
config.yaml `story_edit.questions` (hook, names, followable, turns, one incident, who speaks,
ending) yes or no with what in the script shows it. A no means change the script and read it
again; add questions of your own where the story needs them. `script` is the digest of the script
read (the gate prints it); changing the words or who says them asks for a new read, a voice
direction does not.

## voice

Only for a brief with `voice: true` (see [ElevenLabs](INTEGRATIONS.md#elevenlabs)). An `auto` run with a
fresh brief chooses narration itself when ElevenLabs is set up on a paid plan, and makes the
film captioned otherwise.

1. Every mode reuses takes in `episodes/<slug>/voice/`. Only `auto` buys missing takes during a run.
   In other modes import existing audio or use `python -m sutradhar voice make <slug> --spend` with approval.
2. A take that fails voice QA twice stops the run with the line named: shorten or reword it.
3. If the stage is `blocked` (no key, a free plan, too few characters), either set
   `voice: false` in the brief to make the film captioned, or tell the person what to fix.
4. In `05_timeline.yaml`, each spoken line has a text with the script line's id; its `t0` is
   where the line starts speaking and its caption shows from `t0` to `t1`.
   `python -m sutradhar voice times <slug>` suggests times from the take lengths. The voice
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

Run `python -m sutradhar animatic <slug>` and review `build/<slug>/animatic/animatic.mp4`
with sound at normal speed. Check clarity, then rhythm. Repeat after timing changes.
When a person is directing the film, show them the animatic and wait for their go-ahead.

## make

The run calls `make`: score, master, composition, art, picture gate, render, QA and the review
pack. A failed gate stops it with the report in `failures`: fix the cause in the scene, the
score or the documents, never the gate. Each failed attempt counts toward `run.max_repairs`.

## review

For v2, inspect `audio/continuity.json`, the mix gate and the encoded QA report.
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

## publish

Only `auto` runs this stage. See [YouTube](INTEGRATIONS.md#youtube). With `publishing: on` the film is uploaded
private and scheduled for the next free 6:30 PM IST slot; with `dry_run` the run says what it
would send and uploads nothing; with `off` it stops at the release folder. A `blocked` publish
names the cause (sign-in, quota, channel): fix it, then `python -m sutradhar youtube publish
<slug>` carries on and never uploads twice. `python -m sutradhar youtube plan <slug>` shows
what would be sent without any network call.

Once YouTube has processed the video, the run requests the custom thumbnail,
uploads `captions.srt` as a published Hindi track, and adds the film
to the "Sutradhar: Kathayein" playlist, making the playlist if the channel has none. It then
runs the [scheduled upload checks](INTEGRATIONS.md#youtube) before recording `scheduled`.
Use `python -m sutradhar youtube verify <slug>` for a read-only check while scheduled.
Publishing again cannot replace an uploaded file.

## sync

`auto` runs with publishing on read the channel back (`python -m sutradhar youtube sync`):
films that went public become `published`, then `verified`; deleted ones `withdrawn`. A
failure here never fails the film. The run then commits the episode and the ledger, with the
library files it changed (after ruff, `node --check` on the JavaScript and the whole test
suite pass), and pushes them to `studio-pipeline`. Library files already changed before the run
started, or that fail a check, stay uncommitted and the result lists them under
`library_left`; a push refused because the branch moved on is rebased once and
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

## Remaking a film in the house look

Every film is drawn in the one house look (`engine/look/`, Bommalata). A film made in an older
look is remade **picture only**: the story, research, script, voice takes, timeline times,
`score.py` and the audio stay exactly as they are; only the bible's look notes, the shot
list's cuts, the blocking and the scene change.

1. `python -m sutradhar status <slug>`; confirm the voice takes are present
   (`python -m sutradhar voice restore <slug>` if not; never regenerate one).
2. Hash the sound before you start: `python -m sutradhar score <slug>`, then record the
   SHA-256 of `build/<slug>/audio/master_mix.wav`.
3. `02_bible.yaml`: delete `look` and `identity.medium`, `identity.motion` and
   `identity.lettering` (the house look decides them). Keep the music and the story's
   identity. Keep the palette unless it no longer describes the film's accents (colours from
   `engine/look/look.js` `PAL`).
4. `04_shots.yaml`: every transition must be `cut`, `dissolve`, `flash`, `whip`, `dip`, `lamp`
   or `curtain` (an old look's own cut, such as `cloth`, `unroll`, `panel`, `fold` or `slide`,
   becomes the nearest of these). Keep every take's times.
5. `06_blocking.yaml`: delete `look` and `params`. Cast from `engine/look/cast.js`, the set
   from `engine/look/kit.js` `SET`, `backdrop` and `ground` in the fields
   [the production guide](PRODUCTION.md#the-scene-kit) lists (the sea is
   `ground: { kind: sea }`). Every time stays a timeline name.
6. `scene.js`: import nothing from an old look. Signature moments use the stage's hooks and
   the kit (`rig.look`), drawing in the house palette (`import { PAL } from
   "./engine/look/look.js"`).
7. `python -m sutradhar check <slug>` and fix what it reports; `python -m sutradhar animatic
   <slug>` and watch it twice at normal speed ([Pacing](PRODUCTION.md#pacing)); `python -m
   sutradhar make <slug>` and fix any failed gate at its source.
8. The SHA-256 of `build/<slug>/audio/master_mix.wav` must equal step 2's.
9. `python -m sutradhar thumbnail <slug>` with the Hinglish eyebrow, headline and kicker; pick
   the frames at the same story moments in the new film.
10. Watch the MP4, the review pack, the frame strips and `faces.jpg`; tick `review/REVIEW.md`
    only for what you checked; `python -m sutradhar approve <slug>` (it records the new film's
    hash and fingerprint over the old ones).
11. `python -m sutradhar package <slug>`. Stop and report to the owner: no upload, no change
    to a schedule and no commit without their go-ahead in that conversation.

Every film shares the house look, so the identity gate's `PICTURE_MAX`
(`sutradhar/identity.py`) is set from what two different stories in it measure: the first
two (hanuman-surasa and nachiketa) scored 0.715 in picture, and the threshold is 0.85. If two
different stories in the house look ever fail it, measure them
(`sutradhar.identity.similarity` on their `fingerprint` in `ledger/videos.yaml`) before
moving it, and say in the comment what was measured.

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
