---
name: sound
description: Write the score and place the sounds of a Sutradhar film over its narration. Use when writing score.py or the music in 02_bible.yaml, when adding an instrument, effect or place to sutradhar/audio/, and when a sound, mix or continuity gate fails.
---

# The sound of a film

The voice tells it; the music says what it feels like to be there. Decide first where the music should get out
of the way: the moment the story turns on is usually the quietest one in the film.

`python -m sutradhar score <slug>` makes and masters the sound alone. Nobody hears a film from its gates:
listen to it whole, once in stereo and once in mono, at one volume.

## The score

The engine lays one steady bed under the whole film (`sutradhar/audio/bed.py`): held strings on Sa and
Pa, a quiet tanpura, soft voices in the colour of each section's mood, a little air, and the place a
section names. It also sets every level (`config.yaml` `sound`): the music over the bed, each effect
under the voice, the narration over all of it. So no film can leave a gap, and no film chooses how loud
anything is.

`score.py` defines `compose(s, cues)` and says what this story plays over the bed. `s.timeline` is the
timeline with every word-synced event placed on its word; `s.shots` is the director's plan.

- **The lead carries each section**: `s.lead(t0, t1, mood, step_hz, start=last)` composes a raag line on
  the mood's own instrument (`sutradhar/audio/melody.py` `MOODS`; name another of `score.py` `LEADS` to
  change it) and returns its last note, so the next line picks up from it across the cut.
- **The story's sounds**: `s.foley(tl["events"])` plays each event by its name, and `s.effect(name, t)`
  places one more. An event whose sound the channel does not keep is seen, not heard: `unheard` in the
  score report lists them. Give the moment the story turns on `priority: story`.
- **Its great moments**: `s.build_into`, `s.hit`, `s.thunder`, `s.conch`, `s.bell`, on their events.
- **The picture's changes of place**: `s.transitions()`.
- **The place**: a section's `environment`, one of `sound.keep.places` or empty.
- **The colour**: a section's `mood` gives the bed its chord; `s.colour(section, semitones)` gives it another.
- **Quiet**: a `pauses` entry dips the music by `depth_db` under a moment. The bed goes on.
- **A sound across a cut**: `s.bridge(t, "J" or "L", x)`, listed in the timeline's `bridges`.

**What may be heard** is `sound.keep`: the instruments, effects and places the owner listened to and kept.
A new sound is made in `sutradhar/audio/`, played to the owner, and added to the list on their yes. The
gate refuses anything else.

## The narration and its captions

One narrator voices every spoken line with ElevenLabs `eleven_v4`
([ElevenLabs](../../../docs/INTEGRATIONS.md#elevenlabs)). The takes are laid one after another, each followed by the silence its moment asks for (`hold`, else
`script.breath_s`), and every time in the film follows from that (`sutradhar/timing.py`). Then
the mix prepares the voice the way a dialogue editor would: `audio.voice_clarity` (a clean-up EQ),
`audio.de_ess_db`, `audio.voice_rooms` (the space the voice is in), and it
stands `sound.voice_over_background_db` over the background for the whole film. Nothing ducks under a
line: between lines the background rises by `sound.lift_between_lines_db`, slowly, and settles again. The
mix gate holds every line `sound.min_voice_over_bed_db` clear.

Captions come from the story's lines and the takes' word times: phrases of at most
`caption_style.max_phrase_aksharas` aksharas, split on Hindi clause, postposition and compound-verb
boundaries, drawn bottom-centre inside the format's safe area (`formats`) with the spoken word lit;
`output/captions.srt` carries them for YouTube.
