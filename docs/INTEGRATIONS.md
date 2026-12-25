# Integrations: ElevenLabs and YouTube

Setup, credentials, limits and failure handling for the two outside services Sutradhar uses.
Every other part of a film is made in code on this computer.

Secrets live only in `.env.local` at the repository root (ignored by git) or in the
environment. Nothing in Sutradhar prints, logs or commits them; error messages replace any
key or token with `***`. Agents never read `.env.local` (`.claude/settings.json` denies it).

```
ELEVENLABS_API_KEY="..."        # narration
YOUTUBE_CLIENT_ID="..."         # the Google Cloud OAuth client ("Desktop app")
YOUTUBE_CLIENT_SECRET="..."
YOUTUBE_REFRESH_TOKEN="..."     # written by `python -m sutradhar youtube auth`
```

## ElevenLabs

The narration is the only AI-made part of a film. Music, effects and pictures never are. One
narrator tells every film; no character speaks in a voice of their own.

### Setup

Takes are always voiced with the highest-quality storytelling model (`elevenlabs.model_id`:
`eleven_v4`, never downgraded to Flash/Turbo to cut credits), and can be made two ways ending in
the same committed takes:

1. **Direct REST API — Primary when `ELEVENLABS_API_KEY` is set** (local execution or API-enabled
   cloud): `python -m sutradhar voice status` reads the plan, characters left, and commercial licence;
   `python -m sutradhar voice plan <slug>` shows missing lines, `model_id`, detected `provider`
   (`rest_api` vs `connector_import`), and both the expected cost (`elevenlabs.credits_per_char` per
   prompt character, measured on the films made so far) and the `1.0` list-price ceiling;
   after the owner's yes at `go_ahead`, `python -m sutradhar voice make <slug>` synthesizes via
   `sutradhar/voice/eleven.py`, uniquely providing native `/with-timestamps` word sync,
   `previous_text`/`next_text` stitching, seed reproducibility, and workspace-owned history IDs for free
   `voice restore`.
2. **ElevenLabs Connector / External Import — Cloud fallback when no API key is configured** (or
   if an active runtime connector provides verified equivalent `eleven_v4` output with word timings at
   lower cost): `python -m sutradhar voice requests <slug>` prints each missing line's `voice_id`,
   `model_id`, `language`, and prompt (direction tags + words). Synthesize with the ElevenLabs connector
   using `eleven_v4`, then bring each take and its word timings in via
   `python -m sutradhar voice import <slug> <line> <file> --words words.json --made made.json`.

The narrator, model, settings and seed are pinned in `config.yaml` under `elevenlabs` (the
narrator is "Viraj - Calm Devotional Narrator", `uuyFQegRan8rpIQCGu9K`). Change them there, never in code.

### Budget

Until the channel earns, a film may spend at most `elevenlabs.film_credit_budget` credits
(1,200) on voice, retakes included. `voice plan <slug>` prices the missing prompt characters
(spoken words plus `[direction]` tags) at `elevenlabs.credits_per_char` (the rate the films made so
far were charged, alongside the `1.0` list-rate ceiling) and fails when cost exceeds the budget. When
a film's takes cost more than `voice plan` said, measure the rate on its takes and set it there. Keep
audio quality intact without waste by writing concise 1–2 word `direction` tags (`warmly`, `awe`)
instead of long clauses, and fit a smaller incident rather than speeding up speech.

### Performance

A spoken line can carry a `direction` in `01_story/script.yaml`: ElevenLabs v4 audio tags without the
brackets, such as `warmly` or `whispering, awed`. It is voiced ahead of the words, counts
toward the take's key, and is never shown on screen.

### Licence

The free plan does not include a commercial licence, and a monetised channel needs a paid
plan: the commercial right covers takes made while subscribed. With `elevenlabs.commercial_tiers_only: true` (the
default), `voice make` refuses a free plan with that reason so the account can be upgraded
instead of spending unlicenced credits or silently disabling narration.

### How narration is made

- `01_story/script.yaml` holds every spoken line. `python -m sutradhar voice plan <slug>`
  shows which lines need a take and how many characters they cost.
- Each take is cached in `episodes/<slug>/voice/` under a key made from its text, voice,
  model, settings and seed. A take is never bought twice, and editing one line buys only
  that line. The manifest is saved after every paid take, so a run killed halfway keeps
  what it paid for.
- `run` never calls ElevenLabs TTS synthesis directly. Existing valid takes in
  `episodes/<slug>/voice/manifest.json` are reused automatically at zero credit cost.
  New or changed takes are recorded only up to the characters the owner allowed at
  [the first stop](RUNBOOK.md#go_ahead), kept with what was used in `episodes/<slug>/approvals.yaml`: `voice make`
  and `voice requests` refuse more. Synthesis checks that characters left cover the film with
  `voice.margin`. Each take is checked (leading and trailing silence, clipping and missing
  speech) and retaken once with the next seed if it fails. Judge the speaking rate in context
  when you watch the film at review.
- The API returns each character's timing. Those times place the lines on the timeline
  (`python -m sutradhar voice times <slug>` suggests start times), drive the captions and
  the plates' timing, and the voice gate checks that no line overlaps another or runs past
  the film.
- A take made elsewhere (the ElevenLabs website, for example) can be brought in with
  `python -m sutradhar voice import <slug> <line> <file>`; it is checked the same way.
  `--made made.json` records how it was made: `voice_id`, `model_id`, `settings`, `seed`,
  `history_item_id`, `request_id`, `language` and a `note` in words.

### Keeping takes

Takes are paid for once and kept for good: the MP3s and `voice/manifest.json` are committed
with the episode. The manifest records each take's text, voice, model, settings, seed,
neighbouring text, the ElevenLabs request and history ids, and the file's SHA-256.

- `python -m sutradhar voice restore <slug>` checks every take against its checksum. A take
  that is missing or changed is fetched again from the account's history (free: no
  characters) by its history id, or found there by its request id or exact text. It never
  generates a new take. Audio that does not match the checksum is saved beside the take as
  `<take>.history.mp3` to compare, and never replaces it.
- Git is the backup that does not depend on ElevenLabs: history items can be deleted from the
  account, so a take with no history id says so in `python -m sutradhar repro check <slug>`.

### When it fails

| Symptom | Cause | What happens |
|---|---|---|
| `ELEVENLABS_API_KEY is not set` | no key | the voice stage stops; nothing is spent |
| `quota` or `not enough characters` | the month's characters are used | the stage stops before any call |
| `free plan` | no commercial licence | the stage stops; upgrade the plan (narration is never dropped) |
| `401` | wrong or revoked key | the stage stops; replace the key |
| a line fails voice QA twice | the take sounds wrong | the run asks for the line to be rewritten |
| `take ... is missing` or `is not the approved file` | a take was deleted or edited | `make` stops; `voice restore <slug>` fetches it |

## YouTube

Uploads go to the pinned channel in `ledger/control.yaml`, through its Google Cloud project and
OAuth client.

### Setup (once, on the computer that publishes)

1. In Google Cloud Console, in the Sutradhar project, check that **YouTube Data
   API v3** is enabled and that the OAuth client is a **Desktop app**. Put its id and secret in
   `.env.local` (they may already be there).
2. **Move the OAuth consent screen to "In production".** While it is in "Testing", Google
   expires the refresh token after 7 days and unattended publishing stops working. Google may
   show an "unverified app" warning during sign-in; that is expected for your own project.
3. `python -m sutradhar youtube auth` opens Google's sign-in page. Sign in with the account
   that owns the channel and allow every permission. The refresh token is written to
   `.env.local`; nothing is printed.
4. `python -m sutradhar youtube check` signs in, reads the channel and pins its id and title
   in `ledger/control.yaml`. Every later upload refuses any other channel.
5. `python -m sutradhar youtube check --enable` turns publishing on (`publishing: on`). Until
   then it is `off`: `python -m sutradhar youtube plan <slug>` checks everything locally and
   shows what would upload without touching the network.

Check thumbnail eligibility in YouTube Studio. If the configured thumbnail request fails,
the run reports a blocked publish. A private upload may already have a scheduled time.
Check its status before taking further action.

[YouTube cannot replace an uploaded file in place](https://support.google.com/youtube/answer/55770?hl=en).
A new upload gets a different URL. Keep the original release intact. A revised cut needs
its own caption timing and changes the hash-based marker tag.

### What an upload is

`python -m sutradhar package <slug>` builds `build/<slug>/release/` from the reviewed film and
`episodes/<slug>/04_release.yaml`; the release gate checks it first.

- Title and description in natural Hinglish (Roman script), written by the agent for the viewer
  and read through as one before packaging (`read` in `04_release.yaml`). The description gets
  the sources (from the dossier) and the hashtags appended by code, so they are never forgotten.
  Nothing about how the film was made goes in the public text.
- Not made for kids (`channel.made_for_kids: false`).
- Altered or synthetic content is declared when the film has AI narration, through the upload's
  `containsSyntheticMedia` setting: YouTube's own place for it, which adds its own label
  ([Disclosing use of altered or synthetic content](https://support.google.com/youtube/answer/14328491)).
- Category and languages come from `config.yaml` `channel`.
- The video joins its playlist (`ledger/roadmap.yaml`) at its place in the story. The playlist is
  found on the channel by its title, or made (public) with its first film; its id is kept in
  `ledger/control.yaml` `playlists`. A film with no playlist is not uploaded.
- The release's `captions.srt` goes up as a published Hindi track (`publish.captions`).

The run's last step uploads the film the owner approved ([schedule](RUNBOOK.md#schedule)), with
`publishing: on`. `python -m sutradhar youtube publish <slug>` does the same by hand and refuses a film
they have not approved:

1. Takes the slot the owner approved (once that time has gone, the run asks them about the next): 6:30 PM in Asia/Kolkata (`ledger/control.yaml`
   `publish_slot` and `timezone`), one film per day, at least `publish.lead_minutes` away.
2. Marks the film `uploading` in the ledger, then uploads it **private** with `publishAt` set
   to the slot, in resumable chunks. A dropped connection resumes where the upload stood.
3. Waits for processing, requests the custom thumbnail, uploads the captions and adds
   the video to its playlist, before the first film that comes later in the story.
4. Checks private visibility, scheduled time, audience setting, returned title,
   description, tag set, category and languages, a non-automatic Hindi caption track
   and playlist membership. A missing thumbnail receipt in the ledger also blocks
   completion. The ledger records `scheduled` after those checks pass.

`python -m sutradhar youtube verify <slug>` repeats those checks without writing changes.
It expects a private scheduled video. It cannot establish exact thumbnail pixels, caption
contents, tag order or the synthetic-media disclosure. Check those separately when needed.

YouTube makes the video public at the slot.

### Keeping the records true

`python -m sutradhar youtube sync` compares the ledger and the roadmap with every upload and
playlist on the channel, and corrects the ledger; it changes nothing on YouTube. The run does it
before choosing the next film. Running it twice changes nothing the second time.

| On the channel | In the ledger |
|---|---|
| public | `published`, then `verified` once processed |
| private with a date | `scheduled`, at the channel's own date |
| private with no date, unlisted, or deleted | `withdrawn`: its slot is free and it can be made again |
| taken out of a playlist, or the playlist deleted | taken out of the record, and reported |
| a public video no film here made | kept by title in `ledger/channel.yaml` for the duplicate check |

It also reports what it leaves to you: a date that passed with the film still private, an old upload
back beside its remake, a playlist out of the story's order, a Sutradhar upload the ledger does not know.

- `python -m sutradhar youtube place <slug>` puts a film already on the channel into its playlist.
- `python -m sutradhar youtube move <slug> --to <YYYY-MM-DD>` shows what giving a film another day would
  change; with `--yes` (after the owner's yes) it does it. A scheduled film is moved on YouTube and read
  back; one not uploaded yet keeps the day for its upload. A day another film has is refused.
- `python -m sutradhar youtube hide <id>` shows what making a video or playlist private would change;
  with `--yes` (after the owner's yes) it does it and reads it back. Nothing is deleted.
- `python -m sutradhar ledger remove <slug> --why "..."` shows an entry leaving the ledger, and
  `--yes` removes it and keeps the reason. A film that is scheduled or out is never removed.

The pinned comment is posted and pinned by hand once the film is public; metadata.md has it
ready to copy. The YouTube Data API can post a comment (`commentThreads.insert`) but has no call
that pins one, and posting at the 6:30 PM release would need something running then, which this
pipeline does not have, so the upload leaves both to the owner.

### Never twice

Each release has a marker tag (`sutradhar-r` and 12 hex digits from the film's hash). A run
that dies after the ledger says `uploading` finds its upload again by the saved upload
session or by that tag among the channel's uploads, and never uploads a second copy.

### Quota

The project has 10,000 units a day, and uploads have their own limit. One film costs one
upload plus about 150 units, so one film a day is far inside it.

### When it fails

| Symptom | Cause | What happens |
|---|---|---|
| `YOUTUBE_REFRESH_TOKEN not set` | not signed in | publish stops; run `youtube auth` |
| `Google refused the saved sign-in (invalid_grant)` | token expired (consent screen in Testing) or revoked | run `youtube auth` again; move the consent screen to production |
| `signed in to channel ... but the ledger publishes to ...` | another account | sign in with the channel's owner |
| `quotaExceeded` or `uploadLimitExceeded` | the day's quota is used | the run stops as `blocked`; run it again the next day |
| `the upload does not read back as it was sent` | YouTube changed a setting, or a step below failed | fix it, then run the film again (it does not upload again) |
| `YouTube is still processing` | processing took longer than `publish.processing_wait_minutes` | run the film again later |
| `custom thumbnail not set` | channel not phone-verified | verify the channel, then run the film again |
| `captions not uploaded: the sign-in lacks a permission` | the sign-in predates the captions permission (`youtube.force-ssl`) | run `youtube auth` again and allow every permission, then run the film again |
