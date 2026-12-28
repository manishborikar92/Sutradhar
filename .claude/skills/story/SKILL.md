---
name: story
description: Tell a story for a Sutradhar film, from the quoted sources to a script a stranger would keep watching. Use at the run's research and tell stages, when writing tellings.yaml or story.yaml, when answering what the fresh reader said, and when judging whether a script is dull.
---

# Telling the story

A film works when someone who has never heard of it needs to know what happens to a person. Pictures,
facts and good Hindi do not make up for that. You write; you do not judge your own work. A reader who
has seen nothing but the text does that, and it is right about what it felt even when it is wrong
about why.

There is no structure to follow, no ending you must have, no length to reach. If the last films all
turned on a god's gift and ended on a lesson, that is a reason to do something else.

## 1. Read for people

`01_research/dossier.yaml` comes before any story document. Find the story where the topic research's `anchors`
put it and read the text itself or a translation, not only retellings.

The facts keep the film true. Each is a `claim` in your own words with its `ref` and a `quote` copied from the open
page, never from memory: the run opens the page and looks for it. Name `research.min_sources` sources or more with
their url or edition. Where tellings differ, `variants` says which one the film follows; `not_in_source` lists
what popular versions add. If the sources hold no film, `verdict: drop` and why.

`people` make it worth watching. For each one who matters write what they want, what they fear, what they
know, what they do not know yet, and the words the source has them say. Look for the moment someone could still
walk away.

## 2. Three tellings

Write three in `01_story/tellings.yaml`, each under `story.pitch_words` words. Change what matters:
whose eyes we use, where it starts, what is kept back. `starts` is the opening itself, the first words
as Viraj would say them, because the opening is all most viewers ever hear. Three openings of one
telling are one telling.
A telling is small on purpose: throw it away without regret.

Ask of each:

1. Who has to choose, and what does it cost them? If no one does, find the person in the story for whom
   something is at stake, even a minor one, and stand beside them.
2. What does the viewer believe that turns out wrong?
3. Which moment needs no words?
4. What picture is left when it stops?

The run shows them to a fresh reader, unlabelled. Take the one it would keep watching, or say in `why`
what yours has that it lacks.

## 3. Scenes

Write `01_story/story.yaml`. A scene is one change. Each of its moments has up to three parts:

- `say`: what Viraj says. He is the only voice and he is telling someone a story: whole sentences that
  lead into each other, so it is always clear who speaks and why. When two people clash give him their
  words, and name the speaker ("इंद्र बोले, इसे छोड़ दो।"). Clipped fragments read well and are hard to
  follow by ear.
- `show`: one sentence on what we see that the words leave out. If it only repeats `say`, cut one.
- `hold`: seconds of silence after the words. Use it where something lands: a name, a loss, a look. A
  moment with no `say` at all is often the best one in the film.

The file holds no times; they come from the words. Hindi in Devanagari, a `direction` of one or two words for the
voice, and `offscreen` for someone a line names on purpose without showing them.

Join moments with "but" or "so". Where only "and then" fits, something is missing or should go.

**The opening** makes the viewer need one thing answered. In its first breath they can say who it is
about, what is strange or at stake, and what they do not know yet; the film is the answer, and gives it
late. Look for it in the story's own contradiction, the thing that does not fit until you know why, and
say that plainly, even if it lies at the far end of the story: then go back and tell it in order. A
handsome picture of a stranger is not an opening, nor is a fall or a stone in a hand before we know why
it matters. Nor is an opening that gives its own answer away. Asking the viewer the question outright
works well here: the owner, shown pairs without labels, kept choosing the openings that did. If a friend
who heard only this would not want the answer, write another.

End when the story ends: a fact of today, a lesson or a request to the viewer goes in only when it is
the point of the film. The follow request lives in the description and the pinned comment.

Say each thing as you would across a table: short sentences, everyday Hindi, a name explained by what
its owner does. Numbers only when the number is the shock.

**True and free.** Events, names, numbers, outcomes and teachings are the source's: `kind: claim`, with
their `facts`. A feeling, a gesture, a look, a question, natural speech that says what the source has
someone say are yours: `kind: telling`, no fact needed. Never invent an event, a result or a teaching,
and where tellings differ keep to the one the dossier chose.

**Kept back.** Whatever the film is waiting to reveal goes in `kept_back`, with the moment that lets it
out. Then look at what gives it away without saying it: a title, a name, a face in `show`.

## 4. Cut

Tell it whole first, then take a line out and read what is left. If nothing is lost, it stays out. Do
this until every line is missed. Cut lines, not the words that join them: what goes is the side trip, the
exchange that changes nothing, the thing said twice, the fact that only shows we did the research. What
stays is still told in full. The length is what remains.

## 5. What the reader said

`01_story/reading.yaml` holds it: where it would have left, how it retells the story, whether anyone
had to choose, what to cut, what it missed, what stood in the wrong place. A bad retelling is the
clearest sign: the film it describes is the film you wrote.

Change the story first. Answer a point under `answers` only when leaving it is better for the film, and
say why in a sentence the owner will read. A new script is read again, by a reader who has not seen the
old one. After `reader.rounds` scripts the owner decides, with the verdict in front of them.

When no reader is on the machine the run names the question files. Give each one, alone, to a new
helper that knows nothing of the film. Do not answer them yourself, and do not tell the helper what you
hope to hear.

[Two openings, weak and strong](examples.md)
