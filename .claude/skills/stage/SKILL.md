---
name: stage
description: Stage and draw a Sutradhar film as lamp-lit puppet theatre, from the finished story to a picture worth rendering. Use at the run's plan, film, look and review stages, when writing 02_bible.yaml, 03_timeline.yaml, 02_staging.yaml or film.mjs, when adding a character, place, prop or action to theatre/, and when a cast, plan, action, continuity or render gate fails.
---

# Staging the film

The story is settled; now someone has to want to look at it. Show what the words leave out: the hand that
stops, the face of the one who is not speaking, how far apart two people stand. A picture that only
repeats its line is a slide.

[film.md](film.md) has the library's own words: plates, performances, actions, the light.
[characters.md](characters.md) says how a character is designed, and where anything the library lacks is added.

## 1. Plan

- `02_bible.yaml`: the tone, the palette, the `cast` (every character from `theatre/cast`, with
  every form in which the narration names them), the `places` (each a set from `theatre/sets`, or
  `film` for one drawn in the film alone) and the `music` (an ensemble from
  `config.yaml` `sound.keep.instruments`, its lead, mode, tonic, tempo, meter and form). A character or
  a place the library lacks is added to the library first ([how](characters.md)).
- `03_timeline.yaml`: the sections (each with the place heard in it, `environment`, and its `mood` for
  the lead) and the events the picture and the sound share, on their words (`sync: word`, `line`,
  `word`). Write any other time as an anchor, so it moves with the voice: `[m1]`, `[m1, 3, -0.2]`,
  `[m1, hold, 0.5]`. When each line is spoken, the captions and the film's length are worked out from
  the takes (`python -m sutradhar voice times <slug>` shows them).

`python -m sutradhar check <slug>` shows every failure at once.

## 2. Try the key scenes

Try the key scenes before drawing the film. In `02_staging.yaml` stage at least
`film.staging.scenes` scenes of the story, the opening and the turn among them, two or three ways each. The ways
differ in what the viewer feels (whose eyes we see through, who is large and who is small, what is
hidden), not in small numbers. Each is a small film file of its own in `staging/`, with only that
scene's plates. The run draws them side by side in `build/<slug>/film/staging/staging.jpg`: look, then
write each scene's `pick` and `why` it is the better picture, and build the film from the picks.

## 3. Draw it

Write `film.mjs` from the picks ([film.md](film.md)): a cast, and a plate for each phrase or silence.
`python -m sutradhar plan <slug>` runs the cast, plan and action gates in seconds and names the moment and the
fault. Draw single frames as you work:
`node theatre/render.mjs --episode <slug> --stills 12,40.5 --out build/stills`.

## 4. Look

The run draws a frame from every shot and every line, and the cast sheet. Look at
`build/<slug>/film/storyboard/storyboard.jpg` and `cast.png` against the standard below, fix what falls short
in `film.mjs`, and sign off with `python -m sutradhar storyboard <slug> --approve`. A change to anything the
pictures are drawn with asks for a fresh look.

`make` redraws only the plates that would come out differently, so a small fix after the render is cheap: make it.

## The picture standard

Every film is a lamp-lit puppet theatre, drawn after the reference films the channel studied:
painted wooden string puppets with visible pins, flat ornamented colour and one warm ink line,
before layered paper scenery with the sun, moon and stars hanging on threads, finished with a
warm bloom, a heavy vignette and coarse grain. What it holds to:

- **Characters.** Each character has one design in `theatre/cast` and looks the same in every
  shot and every film: the same face, hair, crown, colours and costume (see
  [characters](characters.md)). No two characters can be taken for each other. Natural
  proportions on full builds (the head about a seventh of the height); faces act (brows, eyes,
  mouth) and bodies breathe and sway between gestures, never frozen. Clothes drape over the legs
  in every pose.
- **Gods and places are recognisable.** A god wears and holds what the texts give them; a temple is
  built in the style of its region. Research a figure or a place before drawing it, and draw it
  after its tradition.
- **Cinema, not a slideshow.** The director (`theatre/stage/direct.mjs`) shoots every plate: a
  new place opens wide, the camera comes closer as the beat's intensity rises, it always moves
  (in on tension, back or up on release, across a group), a god is seen from below, anger tilts
  the frame, loss looks down. Shots change on the narration's phrases, at the format's pace; cuts carry
  the film, with a dissolve for a new place, a dip for time passing, a flash for divine light.
- **Never boxed in.** The frame stays inside the painted set; no wall or drape frames the sides.
  Curtains close only at the curtain call.
- **Every word on screen.** Whoever the narration speaks of is on screen while it is said; a face
  in the moon or a shadow on the cloth counts as whoever it is.
- **What they do is true.** An arrow leaves the bow, flies point first and lands on the one it was
  aimed at; a hand holds what it touches; two who act on each other stand on one ground, face each
  other and keep their size; whoever acts, whoever it is done to and the weapon are in the frame.
- **One light, one shadow.** Each figure casts one shadow, its own, from its own feet, away from the
  light. A shadow of another shape is only for a story about that shadow.
- **A calm face.** No one smiles unless the moment asks for it.
- **Always alive.** Something moves in every frame: the camera, breathing puppets, swinging
  lamps, drifting dust.
- **Captions and thumbnails** stay the channel's own: backgroundless Noto Sans Devanagari phrases
  bottom-centre, the spoken word lit in gold; a Hinglish lockup in the upper sky.
