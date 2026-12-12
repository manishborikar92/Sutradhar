# Sutradhar: from studio tool to autonomous video system

Review and implementation plan, 11 December 2026. Checked against the code at commit `d7537b0`
on `studio-pipeline`, the removed code at `7837c15`, and the current YouTube and ElevenLabs
documentation. Status on 12 December 2026: P1 to P4 and P6 to P9 are built and tested; P5 and
the paid or credentialed parts of P4, P7 and P10 are open. The phase table in section 5 says
exactly what is verified and what waits on credits or credentials.

## 1. Verdict

Sutradhar today is a strong **studio**: given a hand-written story, shot list, timeline,
`scene.js` and `score.py`, it gates, renders, masters, checks and packages a film. It is
**not yet an autonomous system**. Five things an autonomous run needs do not exist in the
current code:

1. **Topic research and selection.** No code proposes, scores or picks a story. A person or
   agent writes `00_brief.yaml` by hand.
2. **Duplicate prevention that survives rewording.** The only check is an exact,
   case-insensitive match of the brief's `topic` string against `episodes/_registry.yaml`
   (`gate_brief`). "Savitri wins Satyavan's life back from Yama" and "How Savitri defeated
   death" pass as different stories.
3. **Voice.** No ElevenLabs client, no budget check, no cache, no timing data. The pipeline
   can only duck a WAV someone else made under the score (`audio.voice` in `episode.yaml`).
4. **YouTube.** No upload, metadata, playlist, scheduling or status tracking.
5. **Unattended authoring of the animation.** Each film's `scene.js` is bespoke code
   (Savitri: 656 lines plus a 106-line score), refined over several rounds of your notes. An
   agent working alone would have to write that from scratch every time, with no reusable
   cast, sets or actions to build from.

The voice and YouTube gaps are partly my doing: the round-6 cleanup removed the legacy
ElevenLabs engine, YouTube publisher and Postgres history because they were wired to the old
narrated pipeline's outputs. That code is still in git history at `7837c15`, and parts of it
are good (content-hashed TTS cache, budget check, resumable upload with an `UPLOADED`
checkpoint, playlist resolution, post-upload verification). This plan ports those parts into
the new structure rather than rewriting them.

## 2. What exists, verified against the code

| Capability | Status | Where, and what it really does |
|---|---|---|
| Episode documents (brief, story, bible, shots, timeline) | Built | `sutradhar/documents.py`, validated with pydantic |
| Pre-production gates | Built | `sutradhar/gates/preproduction.py`: story length, beat count, shot coverage, timeline reading time, 6-trait "distinct look" check |
| Sound, art, picture gates | Built | `gates/sound.py`, `art.py`, `gates/picture.py` (640 probed frames for Savitri) |
| Render, master, QA, review pack, approve | Built | `render.py`, `audio/master.py`, `qa.py` (10 checks), `review.py` |
| Music and effects made in code | Built | `sutradhar/audio/` (instruments, theory, sfx, score, master) |
| Captions from timeline | Built | `captions.py` writes `.srt` and JSON from on-screen texts |
| Lip sync from word timings | Built, unused | `lipsync.py` accepts `(word, start, end)` but nothing produces timings |
| Topic research and selection | **Missing** | none |
| Source research and fact checking | **Missing** | `beats.yaml` has a `facts` list, but nothing checks a fact against a source |
| Script for narration | **Missing** | Savitri has no narration; there is no script document or script gate |
| Duplicate prevention | **Weak** | exact topic string match plus 4-of-6 look traits; registry updated by hand after `approve` |
| History of rejected or researched topics | **Missing** | the registry only holds approved films |
| Voice generation | **Missing** | removed in `d7537b0`; legacy engine in history |
| Audio-first timing (picture follows the voice) | **Missing** | today the timeline is written first and the music follows it |
| Thumbnail and metadata | **Missing** | removed; legacy metadata policy in history |
| YouTube upload and status | **Missing** | removed; legacy client in history |
| Run state, resume after a crash | **Partial** | each step is re-runnable, but no state file records which stage passed |
| Reusable cast, sets and actions | **Partial** | `engine/puppet.js` and `looks/tholu/` hold the puppet system and one look; characters, sets and staging live in each `scene.js` |
| Looks | **One** | only `tholu` exists; the distinctness gate will push every new film towards a different look, and none are ready |

### Why the documentation kept failing (your question 7)

I read every version of `AGENTS.md` and the docs in history. They failed for structural
reasons, not wording:

- **Three architectures layered on top of each other.** The legacy narrated pipeline, Studio v1
  and Studio v2 each added rules without removing the previous ones, so instructions
  contradicted each other (two make paths, two looks, two sets of thresholds).
- **Rules that only lived in prose.** "Check semantic similarity against covered topics" was an
  instruction to the agent with no code behind it. An agent could skip it and nothing failed.
  A rule that matters has to be a check that fails the run.
- **Seven mandatory approval stops.** The legacy playbook required your answer at stages 1, 2, 3,
  5 and 6, which is the opposite of autonomy.
- **Environment assumptions.** Windows PowerShell paths, a local Docker Postgres and a
  `.venv` that cloud agents never had, so every cloud session started by failing pre-flight.
- **Constants copied into many files** (voice id, LUFS, thresholds), which drifted apart.
- **No failure procedures.** The docs said what to do when things work, not what to do when the
  upload fails at 80 percent or credits run out mid-script.

The round-6 docs are accurate but cover only the studio part. Section 9 sets out the
replacement.

## 3. Target architecture

### 3.1 One orchestrator, one state file per episode

A new command, `python -m sutradhar run`, drives an episode through fixed stages. Each stage
reads inputs, writes outputs, records a result in `episodes/<slug>/state.json`, and is
**idempotent**: running it again with the same inputs does nothing and costs nothing. A crash
at any point resumes from the last stage that passed.

```
S0 preflight     tools, credentials, connector, credits, quota, disk, kill switch
S1 ideate        candidate stories from the story catalog, scored
S2 dedupe+claim  reject anything already made, reserve the winner in the ledger
S3 research      source dossier with exact passages and references
S4 script        beats, Hindi narration, on-screen text; script gates
S5 voice         narration audio with word timings; voice QA        (skipped in silent films)
S6 plan          bible (look, distinct traits), shots, timeline built from the voice timings
S7 animate       blocking spec -> scene, plus custom code for signature moments; score
S8 render+QA     existing gates, QA, agent visual review; at most 2 repair loops
S9 package       title, description with sources, tags, hashtags, playlist, cover, captions,
                 release manifest with file hashes
S10 publish      upload, verify, playlist, schedule                 (autonomous mode only)
S11 sync         reconcile the ledger with the live channel
```

Each stage has a **gate** (pass or fail with reasons), a **retry policy** and a **failure
action**: retry, repair (at most twice), park the episode as `FAILED` with a report, or stop
the whole run.

### 3.2 Where history lives: a ledger in the repository

History moves from the hand-edited `_registry.yaml` (and the legacy Postgres database) to a
git-tracked `ledger/` folder:

- `ledger/catalog.yaml`: the **story catalog**. One entry per canonical story with a stable id
  (`savitri-satyavan`), names and aliases in English, Devanagari and IAST transliteration,
  primary source anchors (text, book, chapter, verse range), main characters, key events, and
  a status: `available`, `claimed`, `produced`, `published`, `rejected` or `blocked`.
- `ledger/videos.yaml`: one record per production: slug, story id, run mode, status, stage
  results, costs (voice characters, model tokens if known), release hash, YouTube id, publish
  time, playlist.
- `ledger/research.yaml`: stories that were researched and dropped, with the reason
  ("sources disagree", "too similar to savitri-satyavan", "needs violence we can't show"),
  so no session researches them again.
- `ledger/control.yaml`: kill switch (`paused: true`), daily publish slot, budgets.

**Why the repository and not Postgres or a hosted database:** every place a run can happen
(a Claude cloud session, Claude Code on your PC, GitHub Actions) already has the repository.
Git gives history, review and rollback for free, needs no server, and is readable by any
agent. The live YouTube channel stays the ground truth for what is published, and stage S11
reconciles the ledger with it.

**Concurrency:** S2 claims a story by committing the `claimed` status and pushing. If the push
is rejected because another run pushed first, the run pulls, re-checks and picks another
story. A claim older than 48 hours with no progress is released.

### 3.3 Duplicate prevention that survives new titles and wording

A story is a duplicate if it is the **same events from the same source**, whatever the title,
language or structure. The check runs in layers, cheapest first, and every decision is logged
with its evidence:

1. **Canonical id.** Every candidate must resolve to a catalog id before research starts. Two
   films can never share an id. New stories get an id from their source anchor, not their
   title.
2. **Source anchor overlap.** If the candidate's verse range overlaps a produced story's range
   in the same text, it is a duplicate, unless the catalog lists them as separate stories
   within one larger tale (for example two separate episodes of the Ramayana's Sundara Kanda).
3. **Character and event fingerprint.** Normalized names (aliases and transliteration folded
   together, so `सावित्री`, `Savitri` and `Sāvitrī` are one token) plus key events. A Jaccard
   overlap above 0.6 with any produced story blocks the candidate; 0.35 to 0.6 goes to step 5.
4. **Synopsis similarity.** Character n-gram TF-IDF cosine on transliterated synopses and
   titles (pure Python, no machine-learning model to install). Above 0.55 blocks; a middle band
   goes to step 5.
5. **Agent judgment, recorded.** For the middle band, the agent writes a short argument for
   "same story" or "different story" into `ledger/research.yaml`. The default when unsure is to
   skip the candidate.
6. **Live channel check.** S11 pulls the titles and descriptions of every upload on the
   channel and runs steps 3 and 4 against them, so a video uploaded by hand is also counted.

Thresholds live in `config.yaml` and are tuned on the five existing films plus a test set of
known pairs (same story, different title; different stories, same hero).

Separately, the existing **form** check (6 traits: look, structure, opening, signature, score
shape, ending; at least 4 must differ) stays. It matters more than ever because YouTube's
"inauthentic content" monetization policy targets "channels that upload narrative stories with
only superficial differences between them".

### 3.4 Voice (ElevenLabs)

One interface, two backends:

- **API backend** for unattended runs and Claude Code on your PC: direct REST calls to
  `POST /v1/text-to-speech/{voice_id}/with-timestamps`, which returns the audio plus
  per-character start and end times. Those times drive captions, lip sync and the timeline.
  Key in `.env.local` as `ELEVENLABS_API_KEY`.
- **Connector backend** for Claude sessions: the agent uses the ElevenLabs connector.
  `account_get_usage` is the pre-flight check (it worked from this session today: free tier,
  9,953 of 10,000 characters used, reset on 26 December). Speech is made with
  `creative_generate_speech` with `generations_count: 1` (the tool's default of 2 would double
  the cost) after an `estimate_only` call, then fetched from the generation's signed URL and
  handed to `sutradhar voice import`. The connector returns no timings, so narration is
  generated **one segment per call**: segment boundaries are then known exactly, and word times
  inside a segment are spread by syllable count with the existing `lipsync.py` logic. I have
  not yet confirmed that a speech generation exposes a downloadable URL the way images do; that
  is the first test once credits allow (about 20 characters).

Rules for both:

- **Pinned settings.** Model, voice id, voice settings and seed live in `config.yaml`. The
  legacy setting was `eleven_v4` with the voice `uuyFQegRan8rpIQCGu9K` ("Viraj"). Several
  library voices share the name Viraj, so pre-flight resolves the id in your account and fails
  if it is missing, rather than picking one by name.
- **Cost before spend.** Count billable characters (including inline tags) for every segment,
  compare with the remaining credits and a per-video cap, and stop before any call if either
  fails.
- **Content-addressed cache.** Each segment's key is a hash of text, voice, model, settings and
  seed. A cached segment is never generated again; editing one line regenerates one line. The
  cache is the legacy engine's design, kept.
- **One take.** No speculative alternatives. A retake happens only when voice QA fails, at most
  once per segment, and counts against the budget.
- **Voice QA.** Duration within the plan, no clipping, leading and trailing silence limits,
  speaking rate within bounds, every character aligned (API backend), Devanagari ratio checked
  before the call, and a pronunciation dictionary for names.
- **Continuity.** Segments are stitched with `previous_request_ids` (API backend) so tone does
  not reset between lines.

### 3.5 YouTube

Port the legacy client into `sutradhar/publish/` with these changes and checks:

- **Credentials.** A Google Cloud OAuth desktop client with a long-lived refresh token in
  `.env.local` or CI secrets. If the consent screen is left in **Testing**, Google expires the
  refresh token **after 7 days**, which silently breaks an unattended pipeline. The app must be
  moved to **In production**. Google may then ask for verification of the YouTube scopes;
  setup has to confirm this for your project.
- **Quota.** Per the current quota page: uploads have their own bucket of 100 calls a day; the
  general bucket is 10,000 units a day, with `thumbnails.set`, `playlistItems.insert` and
  `videos.update` at 50 each and `videos.list` at 1. One publish costs about 1 upload and
  150 units, so quota is not a constraint at one video a day.
- **Private uploads.** The current `videos.insert` page says uploads from unverified API
  projects are **not** restricted to private (the old 2020 rule no longer applies). Setup still
  verifies it with a first private test upload.
- **No duplicate uploads.** Before uploading, the release hash is written to the ledger as
  `UPLOADING`. The upload carries the hash as a marker in its description. On a retry, the run
  first lists recent uploads from the channel's uploads playlist (1 unit per page) and adopts a
  video that already carries the marker instead of uploading again. The legacy `UPLOADED`
  checkpoint and post-upload field verification are kept.
- **Resumable upload** in chunks with exponential backoff for 5xx and network errors; a
  permanent error (quota, auth, invalid metadata) parks the episode and notifies.
- **Status machine.** `PACKAGED -> UPLOADING -> UPLOADED -> PROCESSED -> SCHEDULED or PUBLISHED
  -> VERIFIED`, with `FAILED` carrying a reason. `videos.list` confirms privacy, `publishAt`, the
  audience setting and processing state after upload.
- **Scheduling.** Upload as private with `publishAt` set to the next free daily slot from
  `ledger/control.yaml` (approved: 18:30 IST). This doubles as a **veto window**: you can
  delete or keep the video before it goes public.
- **Metadata.** Generated from the dossier and script, then checked by policy code: title up to
  100 characters and in the language you choose; description with the story summary, source
  citations and hashtags; tags; category; `defaultAudioLanguage: hi`. Playlists are resolved
  by normalized title and created only when no theme fits.
- **Audience and disclosure.** Each upload must set `selfDeclaredMadeForKids` and may set
  `containsSyntheticMedia`. YouTube's guidance lists "animated content that appeals to
  everyone" as general audience, but "stories for children" as a made-for-kids factor, so the
  setting is your decision (section 7: not made for kids).

### 3.6 Making animation authorable without a human in the loop

This is the largest piece of work and the one that decides quality. The plan is a **scene
kit** in the engine plus a declarative **blocking document**:

- **Cast library**: reusable, parameterised puppets (sage, king, queen, warrior, child, deity
  types, demon, animals) with costume, colour and emblem options, in each look.
- **Set library**: hut, palace, forest, river bank, battlefield, sky paths, interiors, with real
  scale.
- **Action vocabulary**: walk, run, kneel, bow, bless, argue, strike, fall, carry, fly, lift,
  each with contact solving and the acting rules already in `puppet.js`.
- **`06_blocking.yaml`**: who is where, doing what, when, and which camera grammar applies. A
  compiler turns it plus the timeline into the scene. Hand-written code is needed only for a
  film's signature moment (Savitri's soul drawn out by the noose).
- **More looks.** The distinctness gate needs at least three or four looks, for example
  Pattachitra, Madhubani, Kalamkari and paper cut-out, alongside tholu, all drawn in code.

**Acceptance test:** Savitri rebuilt on the kit matches the approved film shot for shot, with
the handwritten code reduced to its signature moments. The current film then becomes a
regression test for the kit.

### 3.7 Run modes

| | Fully autonomous (`auto`) | Semi-autonomous (`semi`) | Offline |
|---|---|---|---|
| Where | Claude Code on his Windows PC, started by his one prompt (no schedule) | Claude Code on his PC or this app | anywhere |
| Voice | ElevenLabs API key on a paid plan; without one the film is made captioned | takes made only with `voice make --spend`, or imported | none (captioned film) |
| Questions to you | none; a failure parks the episode with the reason | none by default | none |
| Publishing | upload private, scheduled for the next free 6:30 PM IST slot (`publishing: on`); `dry_run` says what it would send | **skipped**; ends with a ready-to-publish release folder | skipped |
| History | episode and ledger committed under his name and pushed to `studio-pipeline` | committed only with `--commit` | not recorded |

(Updated 12 December 2026 for the approved decisions in section 7.)

Semi-autonomous pre-flight order, which fails fast and costs nothing:

1. Repository on the right branch and clean; kill switch off.
2. Tools: Python 3.11+, Node 22+, FFmpeg, Chrome for rendering.
3. ElevenLabs connector present and answering `account_get_usage`; voice id resolves; remaining
   credits cover the estimated script plus 20 percent. Otherwise stop and say which of these
   failed.
4. Ledger readable; no other run holds a claim younger than 48 hours.

Then S1 to S9 run without stopping. The release folder holds the MP4, cover image, captions,
`metadata.json` (title, description, tags, hashtags, playlist, audience, schedule suggestion),
the source dossier, the QA report and review pack, and a manifest with hashes, so publishing
later (by hand or by the autonomous mode) needs nothing more.

### 3.8 The standard prompt

One sentence, the same every time:

> **Make the next Sutradhar video.**

Optional variations, all understood by the same workflow:

- "Make the next Sutradhar video about Nachiketa." (locks the story; dedupe still runs)
- "Make the next Sutradhar video without voice." (offline mode)
- "Publish the Sutradhar video that's ready." (runs S10 and S11 only, on your go-ahead)

How the agent knows what to do without being told again:

- `AGENTS.md` opens with a trigger table: "If asked to make the next video, follow
  `docs/RUNBOOK.md` section 2 in semi-autonomous mode."
- A Claude Code slash command, `.claude/commands/next-video.md`, holds the same instruction for
  `/next-video`.
- In this app, project memory already points at the repository, and the runbook does the rest.

## 4. Additional requirements and failure scenarios

Items your brief did not list that the plan covers:

- **Voice licensing.** ElevenLabs' free plan "does not include a commercial license and cannot
  be used for any commercial purpose", and free-plan content must carry "elevenlabs.io" in the
  title. A monetized channel needs a paid plan, and the commercial right covers only audio made
  while subscribed. Today's balance is 47 characters until 26 December.
- **Monetization policy.** Since July 2025 YouTube's "inauthentic content" policy excludes
  mass-produced or near-identical narrative videos from monetization. Form distinctness and a
  growing look library are the defence.
- **Audience setting and disclosure** (made for kids, synthetic media), decided once and
  applied by code.
- **Respectful depiction.** Rules for depicting deities, avoiding sectarian or contested
  versions, and labelling folklore against scripture. The research stage records which version
  of a story is told and why.
- **Fabricated citations.** The dossier must quote the passage it relies on, with a reference
  and the URL of an accessible text. A gate rejects facts with no quote.
- **Hindi quality.** Script gates for Devanagari ratio and reading speed, plus a pronunciation
  dictionary for names, applied before any spend.
- **Token expiry, revoked access, password changes.** Pre-flight checks the refresh token with a
  read call before rendering anything.
- **Quota exhaustion, processing failure, rejected uploads.** Each maps to a status and a
  retry or park action.
- **Catalog depletion.** The catalog is finite. S1 also proposes new catalog entries from
  sources, which go through the same dedupe as candidates.
- **Concurrency.** Claims in the ledger (section 3.2).
- **Disk and time.** A render takes 15 to 20 minutes and several gigabytes of frames; pre-flight
  checks free space, and runs clean their build folders.
- **Secrets.** Only in `.env.local` or CI secrets, never in logs, briefs or the ledger.
- **Kill switch and notifications.** `ledger/control.yaml` pauses everything; unattended
  failures open a GitHub issue or send an email.
- **Model cost of autonomy.** A headless agent run uses Claude tokens on every video. On your
  PC with Claude Code this draws on your plan; on GitHub Actions it needs an Anthropic API key
  billed per use.
- **Commits from unattended runs.** Your standing rule requires commits under your own name
  and identity. A scheduled run that commits the ledger needs your explicit standing approval
  and your identity configured in that environment.
- **Shorts length.** Shorts can now run up to 3 minutes; the pipeline keeps a configurable cap
  (default 60 s).

## 5. Implementation phases

Each phase ends with tests and a demonstrable result. Sizes are rough.

| Phase | What | Done when | Status (12 December 2026) |
|---|---|---|---|
| P0 | Your decisions (section 7); accounts and keys | decisions recorded in `config.yaml` | **Done.** Decisions in section 7, `config.yaml` and `ledger/control.yaml`. Keys stay on his PC in `.env.local`. |
| P1 | Ledger, story catalog, dedupe engine; migrate the 5 existing films; `sutradhar ideate`, `claim`, `sync` | known duplicate pairs are blocked and known distinct pairs pass, in tests | **Done and re-verified.** Tests pass. Nachiketa is recorded as produced (his answer 3A), so it is never made twice. |
| P2 | Orchestrator `run --mode auto|semi|offline`, state file, pre-flight, resume, cost tracking | a run killed at any stage resumes without repeating paid work | **Done and re-verified.** Windows fixes (process check, console encoding, Chrome path). A real `auto` run of Savitri in a scratch copy went claim to sync. |
| P3 | Research dossier and script documents, with gates | a script with an unquoted fact or a cliffhanger fails | **Done.** Fixed: the starter's empty `script.yaml`, copied into every episode, failed every captioned film at make and hid the sources from the description. |
| P4 | Voice: provider interface, API backend and `voice import`, cache, budget, voice QA, audio-first timeline, captions and lip sync from timings | one narrated test segment end to end; cached re-run costs zero | **Built, tested with a fake ElevenLabs.** The live narrated segment waits on a paid ElevenLabs plan (decision 1). |
| P5 | Scene kit and blocking compiler; Savitri rebuilt on it; one new look | Savitri matches; a new story renders from blocking with signature code only | **Open, a task of its own** (his answer 2A). Small engine fixes only (cow scale, long title plates). Until it is built, the agent writes each film's `scene.js` and `score.py` itself, as Savitri was made. |
| P6 | Packaging: metadata generator and policy checks, cover image, release manifest | release folder passes a schema check | **Done.** Real Savitri release folder built and checked. |
| P7 | Publishing: YouTube client, OAuth setup, marker-based duplicate guard, scheduling, playlists, verification, channel sync | private test upload verified; a forced crash mid-upload does not create a second video | **Built, tested against a fake YouTube** (crash mid-upload, crash after upload, dropped connection, quota). The private test upload waits on his credentials and his yes. |
| P8 | Autonomous runner: one prompt in Claude Code on his PC, kill switch, veto window | a dry run with publishing disabled completes unattended | **Done.** `/next-video`, `.claude/settings.json`, `ledger/control.yaml` kill switch; publishing `dry_run` by default; private until 6:30 PM IST is the veto window. No schedule (decision 2). |
| P9 | Documentation rewrite (section 6) with doc tests | every command and path named in the docs exists | **Done.** `tests/test_docs.py` parses every documented command and checks every path. |
| P10 | Trials: offline run, auto dry run, narrated run, private upload | five unique films, zero duplicates, zero manual fixes | **Partly.** Offline and `auto` dry runs pass on Savitri. A new film, a narrated run and a private upload wait on his PC, credits and credentials. |

What is left needs either more engineering (P5) or something only Manish can give: a paid
ElevenLabs plan for P4's live segment, the YouTube credentials on his PC and his yes for P7's
private test upload, and his PC for P10's first new film. `docs/INTEGRATIONS.md` has the
setup steps.

Reproducibility (his request of 12 December): every film's sources, voice takes (with their
ElevenLabs history ids and checksums) and the Python versions are committed, and
`python -m sutradhar repro check <slug>` proves it per film. Lost takes come back from the
ElevenLabs history with `voice restore`, never regenerated. The four early films made
with the replaced code were never published, so on 12 December their code was removed and the
ledger marks them withdrawn: their stories can be made again on the current pipeline. Nachiketa was made again from a fresh clone of
GitHub and compared with the approved film (`repro compare`).

## 6. Documentation plan

Seven files, one fact in one place, each with a fixed job:

| File | Reader | Holds |
|---|---|---|
| `README.md` | people | what it is, setup in five commands, links |
| `AGENTS.md` | any agent | the hard rules, the trigger table, which file to read for which job; under 150 lines |
| `docs/RUNBOOK.md` | agents and you | each mode step by step: inputs, commands, decision rules, the error table (symptom, cause, action), recovery |
| `docs/ARCHITECTURE.md` | developers | stages, data flow, state, ledger, modules |
| `docs/PRODUCTION.md` | the agent as director | craft rules for story, look, camera, acting, sound |
| `docs/INTEGRATIONS.md` | setup | ElevenLabs and YouTube setup, credentials, quotas, limits |
| `config.yaml` | code and docs | every constant; docs refer to keys, never copy values |

Rules that keep it honest: every rule that matters is enforced by a gate and names that gate;
a test fails if a doc mentions a command, flag, file or config key that does not exist; no
platform-specific shell syntax; each procedure says what to do on failure.

## 7. Approved decisions (12 December 2026)

Manish answered the open questions. Each answer and where the code applies it:

| # | Decision | Applied in |
|---|---|---|
| 1 | **ElevenLabs:** he will move to a paid plan for commercial use later. Everything that needs no paid credits is built now. | `config.yaml` `elevenlabs.commercial_tiers_only: true`: a free plan never narrates a published film; the voice stage blocks with a clear reason and the run can go on as a captioned film (`voice: false`). Paid credits are spent only in `auto` runs or by `voice make --spend`. |
| 2 | **Autonomous mode** runs on his Windows PC through Claude Code. No scheduled production: he starts each video with one prompt, and the whole workflow then runs on its own. | `.claude/commands/next-video.md` and `docs/RUNBOOK.md`; `python -m sutradhar run --mode auto`. No Task Scheduler, cron or GitHub Actions job. |
| 3 | **YouTube and Google Cloud:** the same channel and Google Cloud project as the `main` branch. | The legacy credential names are kept (`YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN` in `.env.local`). `youtube check` pins the signed-in channel in `ledger/control.yaml`, and every upload refuses any other channel. |
| 4 | **Audience:** not made for kids. | `channel.made_for_kids: false`; checked again on the uploaded video. |
| 5 | **Metadata:** natural, engaging, professionally optimised Hinglish titles and descriptions. | `episodes/<slug>/07_release.yaml` written by the agent; the release gate checks Roman-script Hinglish, length, no clickbait, unique title, sources cited, hashtags. |
| 6 | **Publishing:** each video is scheduled to go public daily at 6:30 PM IST. Scheduled publishing, not scheduled production. | `ledger/control.yaml` `publish_slot: '18:30'`, `timezone: Asia/Kolkata`; one film per day on the first free day at least `publish.lead_minutes` away; uploaded private with `publishAt`. |
| 7 | **Git:** autonomous runs may commit and push ledger updates under his name to `studio-pipeline`. Never `main`. | `config.yaml` `git`; `commit_episode` and `push` refuse `main`, any other branch and any other author name, and never force-push. |
| 8 | **Progress:** P1 to P3 were believed done; audit them independently and fix gaps first. | Audit done on 12 December: they work as described; fixed Windows bugs (process check, console encoding, Chrome path) and the empty starter script that blocked new captioned films. |

Changes to the original design that follow from these answers:

- The connector voice backend (section 3.4) is replaced by the API backend plus `voice import`:
  Claude Code on his PC calls the ElevenLabs API directly, which also returns word timings.
- The duplicate-upload marker is a video tag (`sutradhar-r` + 12 hex), not a description line,
  so it stays out of what viewers read.
- `ledger/control.yaml` `publishing` (`on`, `dry_run`, `off`) replaces the veto question:
  `dry_run` is the default until `youtube check --enable`; every upload is still private until
  its slot, so a film can be cancelled in YouTube Studio before it goes public.

## 8. Sources

- YouTube `videos.insert` reference: https://developers.google.com/youtube/v3/docs/videos/insert
- YouTube quota costs: https://developers.google.com/youtube/v3/determine_quota_cost
- OAuth refresh tokens expire after 7 days in Testing: https://discuss.google.dev/t/oauth2-refresh-token-expiration-and-youtube-api-v3/160874
- Made for kids guidance: https://support.google.com/youtube/answer/9528076
- Inauthentic content policy: https://www.socialmediatoday.com/news/youtube-clarifies-monetization-update-inauthentic-repeated-content/752892/
- ElevenLabs text to speech with timestamps: https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps
- ElevenLabs commercial use and attribution: https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform
- ElevenLabs model comparison (third-party): https://haass.io/blog/elevenlabs-v4-vs-v3-vs-flash
- ElevenLabs MCP server: https://github.com/elevenlabs/elevenlabs-mcp
