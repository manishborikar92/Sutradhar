# Sutradhar Studio v2: a production pipeline with roles and quality gates

Plan for Manish's review, 2026-12-11. Nothing here is built yet. Branch work stays on
`studio-pipeline` (or a new branch); `main` is never touched.

## 1. What you asked for, in one paragraph

Turn Sutradhar into a studio that makes every Short the way a professional animation
house would: a story developed before anything is drawn, a director and art director who
give each story its own look, a cinematographer who plans every shot, characters that act
(faces, hands, bodies, lip-sync), effects, sound effects and an original score that serve
the story, and an edit, grade and master at the end. Each role is a stage with a clear
job, a written output and a quality check, and no two stories should come out looking or
sounding the same.

Your standing limits still hold: no AI-generated pictures or audio, music and effects
made in code, ElevenLabs only for voiceover (credits on your yes), and every video must
also work with no voiceover.

## 2. How real studios work (the research, short)

Feature and TV animation runs in three phases. The names vary; the jobs don't.

| Phase | Stage | What it produces | Who |
| --- | --- | --- | --- |
| Development | Pitch, research, story | Logline, treatment, beat sheet, script | Writer, story artist |
| Pre-production | Visual development | Style guide, color script (the film's colour and light, beat by beat), model sheets (turnaround, expressions, poses), style frames | Art director, character designer |
| | Storyboard and story reel (animatic) | Every shot drawn, then timed to scratch sound so the film can be watched before it is animated | Story artist, editor |
| | Layout | Camera, lens, framing and staging for each shot | Layout artist, cinematographer |
| | Music and timing | Tempo map, cue sheet, spotting session (where music and effects land) | Composer, sound designer |
| Production | Animation | Blocking (key poses) then splining then polish; acting with anticipation, follow-through, overlap | Animation director, animators |
| | Effects and lighting | Effects animation, lighting keys matched to the color script | VFX, lighting |
| Post | Editorial | Final cut, pacing, transitions | Editor |
| | Sound | Foley, effects, ambience, mix; score recorded and mixed | Sound designer, music director |
| | Finishing | Grade, titles, captions, master, delivery checks | Colorist, finishing |

The two habits that matter most and that Sutradhar does not have yet:

1. **The film is watched before it is made.** A beat sheet, color script and timed
   animatic catch story and pacing problems when they cost minutes, not renders.
2. **Every stage hands off a document the next stage works from**, and a supervisor
   signs it off. That is what keeps quality steady and what lets each film be different
   on purpose (the style guide is written per film, not inherited).

Code-made film practice adds three useful rules: one timeline drives picture, music,
sound and subtitles; every visible action has a sound; and checks are scripts (cue sync,
text reading time, loudness, blank frames), so a stage can't pass by accident.

Sources: [CG Spectrum pipeline guide](https://cgspectrum.com/blog/guide-to-animation-pipeline),
[RMCAD pipeline overview](https://www.rmcad.edu/blog/breaking-down-the-animation-pipeline-from-concept-to-screen/),
[Blender Studio on color scripting](https://studio.blender.org/blog/color-scripting/),
[StudioBinder on color scripts](https://www.studiobinder.com/blog/what-is-a-color-script-definition/),
[RMCAD on lip-sync](https://www.rmcad.edu/blog/lip-sync-like-a-pro-dialogue-animation-performance/),
[Autodesk on phonemes and visemes](https://download.autodesk.com/global/docs/softimage2014/en_us/files/face_lipsync_AboutPhonemesandVisemes.htm),
and the directing and technique guides of the open Lemo-Opuscar code-film library
(method only, no code taken).

## 3. What Sutradhar is missing today

Judged against the table above and against the four studio videos (Gangavataran, Dhruva,
Neelkanth, Kakudmi).

**One formula for everything.** All four share the same look: flat vector character
standing front-on in the centre, gold Rozha title with glow, palace silhouette, god rays,
star fields, blue-purple cosmic grade, the same post stack and the same tanpura-pad
score shape. There is no per-story style guide, so every episode inherits the last.

**Story.** No development stage: no logline, no alternative structures considered, no beat
sheet, no character arc, no hook check (first 3 s), no fact sheet with sources.

**Direction and pacing.** No shot list with reasons, no animatic, no tempo grid planned
before animation, no check that text stays on screen long enough to read in Hindi.

**Characters.** Front view only (no profile or three-quarter, no head turn), no walk, run,
kneel or bow, no lip-sync, characters often small in frame, and no model sheet to keep
them consistent across shots.

**Animation.** Pose blending exists, but no built-in anticipation, overshoot or
follow-through, little secondary motion (cloth, hair, jewellery), no stepped timing option.

**Cinematography.** Mostly locked wide shots with push-ins. Few close-ups, low or high
angles, over-the-shoulder shots or depth (parallax planes, focus pulls).

**VFX.** One shared kit (glow, god rays, stars) used everywhere; effects can hide the
subject (Neelkanth's poison cloud covers the mountain for about a second).

**Sound.** No foley layer tied to animation events, no designed silences, no sound
bridges across cuts (J and L cuts), a small instrument set, and checked only by meters.

**Editing and finishing.** No editorial pass, one grade method (soft-light overlay) for every
look, no captions for narrated videos, Kakudmi's counter shows Latin digits in its font.

**Quality control.** Only technical checks (size, codec, loudness, frozen frames). No
creative gates: hook, subject size, contrast, readability, cue sync, effect occlusion,
and no check that a new episode differs from earlier ones.

## 4. Approaches I considered

1. **Agent-run studio with written stage documents and script checks (recommended).**
   Each role is a stage that writes one file into the episode folder; a checker script
   gates it; `studio.py` runs the stages in order and refuses to go on when a gate fails.
   Each story gets its own style bible and picks or creates a "look" (rendering, grade,
   type, transitions, motion rules, sound palette). Fits every limit you set and builds on
   the Studio pipeline already on the branch.
2. **Style presets only.** Add five or six fixed looks and keep the current flow. Cheaper,
   but the story, direction and sound stay formula-driven, which is what you want to avoid.
3. **One AI helper per role, talking to each other.** Closest to the studio picture, but
   slow, costly and hard to keep consistent; the same roles work better as stages with
   documents a single director follows.

## 5. The pipeline (approach 1)

Every episode becomes a production folder. Each stage writes its file, `studio.py check
<stage>` gates it, and `studio.py status <slug>` shows where the episode stands.

```
episodes/<slug>/
  00_brief.yaml          Producer
  01_story/              Story Writer      research.md, treatment.md, beats.yaml
  02_bible.yaml          Creative Director
  03_art/                Art Director      palette, color_script.png, model sheets, style frames
  04_shots.yaml          Cinematographer + Animation Director (layout and staging)
  05_timeline.yaml       Music Director    tempo grid, sections, every cue (single source of truth)
  animatic.mp4           Editor            timed blocking render with scratch score
  scene.js, score.py     Production (animation, VFX, music, sound)
  reviews/               Supervisor sign-offs and dailies
```

| # | Role | Input | Output | Gate (automatic unless marked) |
| --- | --- | --- | --- | --- |
| 0 | Producer | your topic or pick | `00_brief.yaml`: topic, length, voice yes/no, audience, must-haves | fields complete; topic not already made (episode registry) |
| 1 | Story Writer | brief | research with sources, three candidate structures and the chosen one, logline, beat sheet with an emotional curve, character arcs | hook lands by 3 s; one clear turn; ending echoes the opening; beat count fits the length; every fact has a source |
| 2 | Creative Director | story | style bible: look, reference works (what to learn, what not to copy), tone, palette family, camera grammar, sound palette, the one "native move" for the climax, the signature shot | **distinctness**: at least 4 of 6 differ from every earlier episode (look, structure, opening image, signature shot, score shape, ending) |
| 3 | Art Director | bible | color script (one swatch strip per beat), model sheets rendered with the real rig (turnaround, 4 expressions, 3 key poses), 2 or 3 style frames | renders without errors; text and subject contrast above threshold; palette adherence; by eye: sheet looks on-model |
| 4 | Cinematographer and Animation Director | story, bible | shot list: framing, angle, move, lens feel, duration, staging, and why | at least 4 kinds of camera move and 4 framings; subject at least a third of frame height at key beats; safe zones; no shot longer than its reason |
| 5 | Music Director | shots | tempo grid, sections, instrumentation per act, every hit point | every visual cue lands on a beat or deliberate off-beat (cue checker, within one frame) |
| 6 | Editor (animatic) | shots, timeline | low-res timed blocking render with scratch score | text reading time (Devanagari hold rule); pacing has at least one acceleration and one held breath; by eye: you can follow the story with no sound |
| 7 | Animation | animatic | final acting: blocking, spline, polish; lip-sync when there is voice | no pose pops (joint speed spikes); 0.2 s frame strips of key actions reviewed; expressions checked at full size |
| 8 | VFX Artist | animation | look-specific effects | effects never hide the subject at a key beat (visibility check); compression budget |
| 9 | Sound Designer | animation events | ambience, foley from the scene's own event list, designed silences | every visual event has a sound; at least two silences before peaks; at least two sound bridges across cuts; low end balanced |
| 10 | Music Director (final) | timeline | final score in the look's instruments | follows the act changes; ducks under voice and key foley |
| 11 | Editor and Colorist | everything | conform, transitions in the look's grammar, look grade, captions (burned in and `.srt` when narrated), master | existing technical QA plus blank-frame check, loudness, captions in sync and off the subject |
| 12 | Producer review | final | review pack: contact sheet, key-action strips, all gate reports | **your yes** before anything is committed or published |

Any stage can be re-run; later stages are marked stale when an earlier file changes.
A failed gate stops the run with the reason, with at most two repair loops, as today.

## 6. One look per story: the look system

A look is a folder in `templates/studio/looks/<name>/`:

- `LOOK.md`: what it is and what it is not, how it renders, colour logic, type, motion
  rules, camera grammar, transitions, sound palette, native moves.
- `look.js`: the rendering model (materials, lighting, post stack, grade, title and caption
  design, transitions), loaded by the film engine instead of the one shared post stack.
- `sound.py`: the look's instruments, percussion and foley materials.

The style bible picks a look and tunes it (palette, lamp count, grain, camera grammar), or
asks for a new one. Looks drawn from Indian traditions suit Sutradhar's stories and give
very different films:

| Look | Feel | Good for |
| --- | --- | --- |
| Tholu bommalata (Andhra leather shadow puppetry) | Translucent dyed leather lit by oil lamps, profile acting, percussion score | legends with a clear hero and opponent |
| Rajput and Pahari miniature | Flat perspective, gold borders, jewel colours, pages that turn | court stories, romance, history |
| Kerala mural | Ochre and green, bold outlines, dense ornament, temple drums | gods, cosmic scale |
| Ink and wash monsoon | Brush strokes, wet bleeds, grey-blue paper, bansuri | sorrow, nature, quiet stories |
| Warli and Madhubani line | White line on earth, rhythmic patterns, folk percussion | village tales, origin stories |
| Luminous (today's look, kept) | Glow, god rays, cosmic grade | the cosmic stories it already suits |

These are traditions, not specific artworks; nothing is copied from a particular painting,
puppet or recording.

## 7. Engine work this needs

**Rig v2.** Profile and three-quarter views with head turn, body lean, walk, run, kneel,
bow and fall poses; built-in anticipation, overshoot and follow-through; spring-driven
secondary motion for cloth, hair and jewellery; stepped timing on twos per look; a
character registry so a character looks the same in every shot and episode.

**Lip-sync.** A viseme mouth set (about eight shapes) mapped from Hindi phonemes, timed
from the voiceover's word timings (faster-whisper, already in the repo), with co-articulation
and easing. Only used when there is a voice.

**Cinematography.** Camera rigs with real framings (extreme wide to close-up), angles,
dolly, crane, rack focus between parallax planes, depth of field blur, one world-to-screen
function so effects follow subjects.

**Sound.** Foley generated from the scene's event list (every step, hand clap, landing,
cloth swing emits an event); new physically modelled instruments (plucked veena and
ektara, nadaswaram-style reed, mridangam, chenda, thavil, manjira, bells); silence and
sound-bridge tools; a band-balance check.

**Checks.** Story checker, distinctness checker with an episode registry, contrast,
reading time for Devanagari, cue sync, subject visibility, joint pop detection,
blank frames, plus today's technical QA.

**Fixes.** Devanagari digits (use real ० to ९ or a font that has them), and the
Neelkanth cloud.

## 8. What is possible here and what is not

Possible now: everything above is code on this cloud computer (Canvas2D, HyperFrames,
headless Chrome, FFmpeg, numpy). A 45 to 60 s film takes minutes to render.

Not possible, or limited:
- True 3D or photoreal movement. Characters stay stylised 2.5D; "realistic" means weight,
  timing and follow-through, not real bodies.
- Lip-sync needs a voice, and a voice needs ElevenLabs credits on your yes.
- Synthesized music won't match a live orchestra; physically modelled Indian instruments
  get much closer than today's pads.
- The by-eye reviews are mine (contact sheets, frame strips, full viewing) and then yours.
  I can't watch with human ears, so sound is checked by measures plus the rules above.
- Each new look is real engineering work. I'd build looks one or two at a time.

## 9. What I'd build now (phase 1) and later

Phase 1:
1. The stage pipeline: folder layout, `studio.py` stage commands, status, gates, registry.
2. Rig v2 essentials: profile and three-quarter views, head turn, kneel and bow, anticipation
   and follow-through, secondary motion, viseme mouth set.
3. Camera rig upgrades and depth of field.
4. Event-driven foley and three new instruments (veena pluck, reed, mridangam).
5. All the checks in section 7, plus captions for narrated videos and the two fixes.
6. The look system, with today's look ported as "Luminous" and one new look:
   tholu bommalata.
7. A test Short made through every stage: **Savitri and Yama** (she follows Death and wins
   her husband back by wit), 45 to 60 s, in the shadow-puppet look with a lamp-lit
   percussion score. No voiceover unless you want lip-sync shown (then two or three short
   lines through ElevenLabs on your yes).

Later, on your word: more looks (miniature, Kerala mural, ink-wash, folk line), a
lip-sync demo with full narration, and a dailies page to review episodes.

Nothing is committed until you say so, and nothing is ever published by the studio.
