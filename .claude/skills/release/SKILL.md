---
name: release
description: Write what a viewer reads before a Sutradhar film plays, and put the film on the channel. Use at the run's release stage, when writing 04_release.yaml (title, description, tags, thumbnail, pinned comment), when a release or thumbnail gate fails, and when showing the owner a finished film.
---

# Releasing the film

The title and the cover promise one thing, and the film's first line keeps it. Write for someone who has
never heard of the story and owes it nothing.

## 1. The words and the cover

Write `episodes/<slug>/04_release.yaml` (the run copies a starter with the rules in it):

- `title`: natural Hinglish in Roman script, 20 to 100 characters: the story's hook as a question
  or a promise, with the main name in it; three `title_options`, the pick among them.
- `description`: two or three sentences in the same Hinglish on what the story is and where it
  comes from (the sources and the hashtags are added for you), and the request to follow the channel,
  which the film itself does not make. Everything public is written for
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

## 2. The owner's yes

The second stop, and then the last step. The run shows the film, its title, its playlist, when it goes
public (the next free 6:30 PM IST slot), what it spent, and each piece of advice the film went against
with its reason. Show the owner all of it; if `rules_to_drop` names a rule that three films have
broken, propose dropping it. Their yes uploads the film: private, scheduled, in its playlist, read
back and recorded ([what an upload is](../../../docs/INTEGRATIONS.md#what-an-upload-is)). If YouTube cannot finish,
the run is `blocked` and the same yes stands until that time has gone: run it again. With `publishing: off` it ends after the
yes and uploads nothing.

The pinned comment is posted and pinned by hand once the film is public (metadata.md has it ready).
