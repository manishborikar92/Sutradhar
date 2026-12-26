---
name: story
description: Tell a story for a Sutradhar film, from the quoted sources to a script a stranger would keep watching. Use at the run's research and tell stages, when writing tellings.yaml or story.yaml, when answering what the fresh reader said, and when judging whether a script is dull.
---

# Telling the story

A film works when someone who has never heard of it needs to know what happens to a person. Pictures,
facts and good Hindi do not make up for that. You write; you do not judge your own work. A reader who
has seen nothing but the text does that, and it is right about what it felt even when it is wrong
about why.

There is no structure to follow, no ending you must have, no length to reach. If the last films opened
with a question, turned on a god's gift and ended on a lesson, that is a reason to do something else.

## 1. Read for people

In `01_research/dossier.yaml` the facts keep the film true. `people` make it worth watching. For each
one who matters write what they want, what they fear, what they know, what they do not know yet, and
the words the source has them say. Look for the moment someone could still walk away.

## 2. Three tellings

Write three in `01_story/tellings.yaml`, each under `story.pitch_words` words. Change what matters:
whose eyes we use, where it starts, what is kept back. Three openings of one telling are one telling.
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

- `say`: what Viraj says. He is the only voice, so when two people clash let him be them: short, bare
  lines in their words ("दम है, तो चलाओ तीर।"), not a chain of "he said, she said".
- `show`: one sentence on what we see that the words leave out. If it only repeats `say`, cut one.
- `hold`: seconds of silence after the words. Use it where something lands: a name, a loss, a look. A
  moment with no `say` at all is often the best one in the film.

Join moments with "but" or "so". Where only "and then" fits, something is missing or should go.

Start inside the trouble. The first whole thought is over in a few seconds, and it is about someone,
not about the text it comes from. End when the story ends: a fact of today, a lesson or a request to
the viewer goes in only when it is the point of the film. The follow request lives in the description
and the pinned comment.

Say each thing as you would across a table: short sentences, everyday Hindi, a name explained by what
its owner does. Numbers only when the number is the shock.

**True and free.** Events, names, numbers, outcomes and teachings are the source's: `kind: claim`, with
their `facts`. A feeling, a gesture, a look, a question, natural speech that says what the source has
someone say are yours: `kind: telling`, no fact needed. Never invent an event, a result or a teaching,
and where tellings differ keep to the one the dossier chose.

**Kept back.** Whatever the film is waiting to reveal goes in `kept_back`, with the moment that lets it
out. Then look at what gives it away without saying it: a title, a name, a face in `show`.

## 4. Cut

Take a line out and read what is left. If nothing is lost, it stays out. Do this until every line is
missed. The length is what remains.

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
