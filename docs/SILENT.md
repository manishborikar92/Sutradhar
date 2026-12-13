# Silent Stories: telling a story with no words

A Silent Stories film has no narration, no dialogue and no captions. Everything the audience
understands comes from what they see and hear: who is where, what each face feels, what each
hand does, the comic symbols over a head, the timing of a pause, and a score that moves with
the action. This page is the craft guide; [PRODUCTION.md](PRODUCTION.md) has the documents and
gates every film shares with Sutradhar.

## The gag map

`01_story/beats.yaml` is the gag map: the film's beats in order, 35 to 60 seconds in all. Name
each beat for what happens in it in this story; no list of beat names fits every story. A beat
is one thing the audience must understand, with the one picture and the one sound that tell it.
If a beat needs a word to make sense, it is the wrong beat.

How many beats, where the turn falls and how early the premise shows are good-practice defaults
(docs/QUALITY.md, Hard limits, defaults and the film's own requirements): the story gate checks
them, and a film may depart from one with a story reason the challenger accepts. A Short is
swiped away in its first seconds, so a late start needs a strong reason.

Some ways the shape can go, as illustrations only, each from a different kind of story:

- a chase: who wants what, the first try, the pursuit growing, the catch going wrong, the turn.
- a battle of wits: the problem, the trap being set, the other side walking into it, the reveal.
- a quiet devotional moment: stillness, a small act of care, a threat to it, the act completed.

## The story model and the film's own requirements

After the gag map, write the story model and the requirements as docs/QUALITY.md says. The model
says who knows what at every moment; the requirements say what the picture and sound must get
right for this story to be understood with no words. A trick that fools a character has to be
hidden from that character on screen, not only from the camera.

## The camera and the sound

With no words to carry the viewer from one moment to the next, the camera and the sound do it.
Plan the camera as one path through the film and choose each join from the story
(docs/PRODUCTION.md, One camera path through the film): a join that breaks the path says why,
and nothing about which join to use is fixed in advance. Give sounds their source on the stage
(`at`, or `space: true` on the timeline) so a sound is heard from where it happens, and a
character reacts only to what the stage says they could hear.

## The silent test

Before a film is called done, retell it from the frames alone (the review pack's strips and
contact sheet, two frames a second) and the list of sounds, without reading the documents. Every
beat of the gag map must be in the retelling: who did what, what they felt, and why it is funny
or moving. A beat the retelling misses is re-staged (bigger pose, clearer face, a symbol, a held
moment, a camera move to it), not explained.

The run does this test itself at the critique stage: a blind viewer that never saw the documents
retells the film, and every point of the story model it misses is a failure to fix
(docs/QUALITY.md, Critics, the blind viewer and fixing). Watching the film yourself at review
still comes after it.

## The documents of a wordless film

A wordless film uses the same documents as any Sutradhar film, with three differences the gates
check:

- `00_brief.yaml` sets `wordless: true` (and `voice: false`). The brief gate then refuses a voice.
- `01_story/script.yaml` holds `kind: action` lines only: one line per picture beat the audience
  sees and nobody says or reads. Each still names the dossier facts it rests on, so the story
  stays true to its source even with nothing spoken.
- `05_timeline.yaml` has no `texts`: no title card, captions or words on screen.

Folk tales such as Tenali Rama's are told aloud and have no single text to cite. A dossier for
one sets `oral: true`, and three retellings from different publishers then stand in for a
primary text.

The toon set has two keyed details made for gags: a chest's `shift` slides it to another spot
(into a well, say) and its `rim` hides whatever is below a height in metres; a house's `lamp`
puts its window light out and back on.

## Tone by source

Tenali Rama, Akbar and Birbal, the Panchatantra and folk tales are comedy. Stories marked
`sacred` in the catalog are told as wonder or devotion: no slapstick, no bonks, no comic symbols
on a deity, and music in a devotional register.

## The toon look

Every Silent Stories film uses the `toon` look (`engine/looks/toon/`): flat colour, a thick
dark outline, one hard cel shadow and big heads, so a face reads on a phone without a word.

- **Faces.** The 25 emotions in `engine/puppet.js` include ten made for comedy: smug, shocked,
  realise, innocent, furious, terrified, triumph, confused, sneaky and tired. They use the same
  face fields as before, so the picture gate still checks that each beat's `feel` is on screen.
- **Moves.** 36 poses, with comedy moves such as tiptoe, sneak, run, leap, recoil, point, shrug,
  cower, scratch, peek, haulUp, haulDown, carry, yawn and slump, and stoop for picking up, setting
  down or taking hold of something low.
- **Squash, blush, sweat.** Numeric pose fields: `squash` (-1 stretched to 1 squashed, the
  volume kept), `blush` and `sweat` (0 to 1).
- **Symbols.** A pose's `mark` puts a cartoon symbol over the head: `!`, `?`, `anger`, `sweat`,
  `zzz`, `stars`, `bulb`, `steam`, `hearts`, `shock`. Key it in a blocking act like any field.
- **Cast.** Recurring characters in `cast.js`: tenali, king, courtier, wife, thief, guard,
  villager, child. A film's bible picks from these so a character looks the same in every film.
- **Set.** house, well (keyed bucket and splash), garden (keyed `wet`), tree, palm, bush, fence,
  pot, chest (keyed `open`, `lift`), pillar, throne, curtain. `params.sky` is a sky name or a
  list of `[time, name]` changes (day, dusk, dark, dawn).

Model sheets show every character, face, move and symbol before a film is made:

```
python -m sutradhar sheets toon tenali king
```

They land in `build/sheets/toon/` (cast lineup, turnarounds, faces, moves, symbols).

## The sound kit

With no words, sound tells the joke. Timeline events can use the cartoon foley types
`boing`, `slide_up`, `slide_down`, `bonk`, `pop`, `zip`, `ratchet`, `gulp`, `ding`, `tiptoe`,
`clank`, `pour`, `dig`, `snore` and `crash` (all synthesized, no samples).

Recurring characters can have hero themes (`sutradhar/audio/themes.py`, a library like the cast
library, which a film may add to). A score plays one with `s.theme("<character>", t0, beat,
mood)`, where mood is `plain`, `sneak`, `triumph` or `sad`. The theme's instrument must be in the
bible's ensemble.
