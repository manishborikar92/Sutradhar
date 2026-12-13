# Quality: each film finds its own requirements

A film goes wrong in ways that no fixed list of rules can foresee: a character reacts to
something they could not have seen, a trick is played in full view of the person it fools, a
lamp goes out and is lit again in the next shot. Rules written for one story do not fit the
next one, and they make the agents follow the rule instead of the story.

So the code holds no condition about any story. Every wordless film writes down its own story
as a model of who knows what and when, works out from that model what it must get right, has a
second agent challenge the list, and is then measured against it. The checks in the code test
only logic and structure: a belief has to come from something noticed, a reaction has to come
after its cause, and every requirement has to serve the story and be checkable.

The code is in `sutradhar/quality/`. The made-up scenes in `tests/fixtures/scenes/` show the
method on stories of different kinds, and `tests/test_quality.py` breaks each of them in generic
ways to prove the checks catch the break.

## The story model: `01_story/model.yaml`

Written after the gag map (`01_story/beats.yaml`) and before the bible. It says what happens
and who knows it, with no camera and no drawing:

- `effect`: what the viewer should feel by the end, in one line.
- `entities`: everything that acts or matters, each with a `kind` (character, animal, group,
  object, place, force), what it `is`, and for a mind, what it `believes` at the start.
- `places`: where things are, what each contains and what it is near.
- `propositions`: the facts the story turns on, each with whether it `holds` at the start
  ("the chest holds gold", "the calf is stuck"). Beliefs and tricks are about these.
- `events`: what happens, at a time `t`. An event can `make` a proposition true or false,
  `show` something (true or not) to those who notice it, be `noticed_by` some minds (by sight
  or by sound), be `secret_from` others, `react_to` an earlier event, happen `because` the doer
  believes something, and change the `state` of a thing.
- `moments`: the film cut into stretches that cover it end to end, each with where it is, what
  happens, its `effect`, and each mind's `feels`, `wants`, `shows` and `believes`.
- `audience_must_end_believing`: what the viewer has to understand by the last frame.

The audience is a mind too: it notices every event unless the event says `audience: false`.

The model gate (`python -m sutradhar check <slug>`, stage `model`) checks that the model holds
together: every name resolves, the moments cover the film, no one notices a secret kept from
them, every reaction comes after something the reactor noticed, every action that rests on a
belief has a belief behind it that the actor got from something they noticed, what each moment
says a mind believes is what that mind could know by then, the audience ends understanding what
it must, and every character takes part.

## The requirements: `01_story/requirements.yaml`

From the model, an agent works out what this film must get right on screen. It does this by
answering every open question in `sutradhar/quality/questions.yaml` (viewing continuity,
perception, belief, motivation, readability, cause and effect, time and place, physical truth,
continuity, sound perspective) for this story:

- `questions`: each question's id with `applies` and `why`, in a sentence about this story. A
  question that does not apply still says why not.
- `requirements`: what the film must get right. Each has an `id`, what it `says`, the events
  or moments it `serves`, the question `kinds` it answers, and either:
  - `kind: measure` with a `check` the engine measures (below), or
  - `kind: judge` with a `question` a critic answers by watching the film.
  `weight` is `must` (the default) or `should`.
- `challenge`: the second agent's review (below).
- `departures`: a good-practice default this film departs from, with the reason, what it
  serves and the review (`accepted` or not).
- `changes`: any requirement added, edited or dropped after the first round, with the reason
  and the review. A requirement is never dropped to make a film pass.

The requirements gate checks that every question is answered with a reason, that every question
that applies has a requirement, that every requirement serves something in the model, that every
measured check names only things in the model, that every moment is checked, that every risky
event is checked (one kept secret from someone, one that shows something untrue, a reaction, or
an action resting on a belief), and that the list was challenged and every change reviewed.

Two of its checks keep measurable failures from being left to judgement alone:

- `measurable_kinds_measured`: each kind of failure the engine can measure (viewing, perception,
  readability, continuity, sound) that applies to the film has at least one measured requirement.
  Measure what can be measured; the critics judge the rest.
- `senses_measured`: when the story rests on what someone sees or hears (an event kept from
  them, or one they must take in by sight or sound because it shows them something or they
  react to it), a measured requirement checks that sense for that character while it happens.

### Writing requirements

Read the model, not the gag map, and ask of each event: who must see this, who must not, what
must they believe afterwards, and what would the viewer need to see to follow it? Ask of each
moment: what does the viewer have to read in it, and what could break it? Then write the fewest
requirements that cover these, each about this story's people and things by their ids.

Measure what can be measured; judge the rest. "The keeper does not see the pluck" is measured
(`not sees(keeper, parrot)` during the pluck). "Is the parrot findable by the viewer while it is
believable that the keeper misses it?" is judged.

Write in the story's own terms. A requirement that would fit any film ("the main character is
visible") belongs to the defaults, not to the film.

### The challenger

A second agent, started fresh with only the model and the requirements, reviews the list as an
adversary: what could go wrong on screen that nothing here checks? Is any requirement vague,
unmeasurable when it could be measured, or not about this story? Each of its notes is recorded
with an outcome (`accepted` or `rejected`) and a reason, and the list is changed for each accepted
note. The gate refuses a list with no challenge, an unfinished one or a note left pending.

## The check language

A measured check is a small expression over predicates the engine answers for any frame:

| predicate | means |
|---|---|
| `in_frame(x)` | x is inside the frame |
| `visible(x)` | x is in frame and not hidden behind something |
| `size(x)` | x's height as a share of the frame's |
| `screen_x(x)`, `screen_y(x)` | where x is on screen, 0 to 1 |
| `sees(a, b)` | b is in a's field of view with a clear line of sight |
| `line_of_sight(a, b)` | nothing solid between a's eyes and b |
| `faces(a, b)` | a is turned toward b |
| `hears(a, b)` | a is near enough to hear b over the scene's noise |
| `distance(a, b)` | metres between a and b on the stage |
| `lit(x)` | x is lit enough to read |
| `moving(x)` | x moves this frame |
| `state(x, 'key')` | a keyed detail of x, such as a lamp's flame |
| `cut()` | the picture cuts this frame |

Join them with `and`, `or`, `not` and comparisons. `when` is a moment id, an event id (the second
after it), `{from: a, to: b}`, `[t0, t1]` or `film`. `mode` is `always` (the default), `ever`,
`start` or `end`. A value the engine could not measure fails the check rather than passing it.

## On the stage

The blocking puts the model on the stage (docs/PRODUCTION.md, "The scene kit": depth and what
the stage reports). Every name a measured requirement uses must be on the stage: an actor, a set
piece's `id`, a model id the blocking `binds` to one, or a model group in `groups`. The
`binding` gate (with the blocking) checks this, and that every `state(x, 'key')` names something
the stage keys over time. A thing that should hide something from someone has to hide it in the
stage's own geometry: behind a solid piece, out of their view or out of earshot.

`make` then asks the stage where everything is every 0.1 s and measures every requirement
(`build/<slug>/measured.json`). A `must` that fails stops the film like any other gate; a
`should` that fails is reported. The scene query layer is `sutradhar/quality/space.py`: sight
is a field of view around where a character faces and a clear line from their eyes past every
solid piece; the camera shows a thing when at least a third of it is in frame and not behind a
nearer solid piece; hearing reaches `hearing` metres and halves behind each solid piece.

### The camera and sound on the stage

The stage report also carries what the camera does and where sounds come from, so requirements
can be written about them with the same predicates: `cut` is true in the first frame of any break
in the camera's path (every join but `through`), and `hears(audience, x)` asks whether a source
is on the stage at all. Two things are measured for every film that uses them, because they are
technical, not a story's choice: a `cover` join's thing must fill the frame before the camera
jumps behind it (the **joins** gate), and a `lapse` must hold the frame. Sound placement
(docs/PRODUCTION.md, Sound in space) uses the same snapshots, so a sound's loudness follows the
same geometry that decides who can hear it.

### Hands, hiding and quiet acts

Three more things are measured for every film on the scene kit, because they hold in any story:

- **Hands** (`sutradhar/quality/handling.py`). The stage reports where every actor's two hands
  are, who holds each piece (`held_by`), who has it in their hands (`in_hands`), how high it
  truly is (`rise`) and any share it keeps of something hands move (`amounts`, such as what is
  left of a heap or how full a box is). A carried piece must touch one of each carrier's hands
  (`carried_things_in_hand`); a piece nobody holds rests or falls, and never rises, slides or
  drifts down slower than a fall (`free_things_rest_or_fall`); and a share changes only with
  someone's hand at the piece, a hand that holds what it took just after and held what it put in
  just before (`amounts_change_by_hand`). A small thing moved by hand, like one stone, is its own
  piece that the hand carries. Where the stage also says how many things make a whole share
  (`holds`), each one is counted: every thing that leaves a heap comes into a hand at the heap,
  and every thing that goes into a box leaves a hand at the box, within 0.2 s, one for one, so a
  box never gains two stones from one hand or a stone from a hand held above it. A carried load
  rises only with every carrier's hands at or below its top, so it is lifted from its sides or
  from below and never floats up to hands hovering over it; and a part of a piece that only a hand
  moves (`parts`, such as a lid) moves only with a hand at the piece. The `stoop` pose takes the
  hands down near the ground to pick a thing up, set it down or take hold of a load.
- **Hiding** (`kept_hidden` in `sutradhar/quality/gates.py`). When an event kept from someone puts
  a character in a place, the character hides there until an event moves them. Any later event
  at that place that the watcher notices, by sight or by sound, draws the watcher's eye to it, so
  every hider there other than the ones the watcher saw doing it must be measured unseen by them
  over that event (`senses_measured` names any that is not). The self-test plants the fault
  `hider_seen` to prove a scene's requirements catch it.
- **Quiet acts** (`sutradhar/quality/quiet.py`). The world's sounds of an act kept from someone,
  made on what the act changes and within earshot of someone it is kept from, must sit at least
  6 dB under the music at that moment (`secret_acts_stay_soft`). Cartoon accents that nobody in
  the world hears are left out, and so are people the story says notice the act by sound.

## Critics, the blind viewer and fixing

What cannot be measured is judged after the render, in `08_review/critique.yaml`
(`sutradhar/quality/critique.py`, the `critique` run stage). Each round is written down so
nothing passes on trust, and what a round must cover comes from the film itself:

- a **story critic** asks of every moment whether it makes sense where it falls;
- a **character critic** for each character walks through the film as that character, moment by
  moment, asking whether what they do, show and know follows from what they could have noticed;
- a **camera critic** asks of every take whether each move has a purpose and shows what the
  moment needs;
- every requirement of `kind: judge` gets a verdict.

Every finding and verdict gives the seconds of the frames that show it, and those frames must sit
inside what it is about. A finding may name the kind of failure from `sutradhar/quality/questions.yaml`.

The critics work from a viewing pack, `python -m sutradhar critique pack <slug> [--out DIR]`
(`sutradhar/quality/pack.py`): the film, frames at 2 a second in numbered sheets, six frames
across each moment of the story model, the contact sheet, and a list of every sound with how
loud each effect plays against the music, so a critic reading the list hears a soft sound as
soft.

Then a **blind viewer**, an agent that judged nothing and never saw the documents, watches only
the video, frames, contact sheet and list of sounds and retells the film. The points it must have
understood come from the story model: every moment, every wrong belief of a character that the
audience knows is wrong, and what the audience must end up believing. Each point is looked up
in the retelling, with words copied from it. A point the retelling misses is a failure, however
well the critics liked the film.

When anything fails, the failures are fixed at the cheapest level that removes the cause: the
story model, the staging, the camera, the timing or the sound. The film is made again and judged
as the next round, which records how each failure of the round before was fixed. A requirement
changes only through a change in `01_story/requirements.yaml` that the challenger accepted. After
three rounds, what still fails stops the run for a person, with what was tried. The person may
let the film be fixed and judged again (`python -m sutradhar critique allow <slug> --by <who>
--why <reason>`), which records who decided and why under `granted` and allows one more round;
the film stops again if that round still fails.

## Hard limits, defaults and the film's own requirements

Every gate check is in one of three groups (`sutradhar/quality/defaults.py`):

- **Hard limits** hold for every film the same way: rendering faults such as pose glitches and
  floating feet, walks with steps, text inside the safe zone, loudness and low end, silences
  that are silent, no words in a wordless film, sourced facts, no story made twice, and a reason
  for every break in the camera's path. No film departs from one.
- **Defaults** are good-practice habits: how often the camera cuts, how long a take lasts, how
  many framings and camera moves, where the hook and the turn fall, how many beats, how the
  intensity moves, palette and instrument counts, camera speed, a sound for every event. A film
  may depart from one by its name, with a reason from its own story, reviewed by the challenger
  and recorded under `departures` (`review: accepted`). The check still runs and its measurement
  is reported beside the reason.
- **The film's own requirements** decide what the story model knows better than any fixed rule:
  whether two figures may overlap (with depth, an overlap can be meant), and how large and how
  clear the subject must be at each moment. For a film with a story model these checks are
  reported but do not stop the film; its requirements say what must hold.

A film with no story model (a narrated film) keeps every check as before. `departures` naming
anything but a default fails the requirements gate.

## Seeded faults and held-back stories

`python -m sutradhar selftest` tests the whole approach on made-up scenes of many kinds in
`tests/fixtures/scenes/` (a chase, mistaken identity, a battle of wits, a devotional moment, a
theft, a rescue). For each scene it plants one fault of each measurable kind into the measured
facts of a clean render, built from the story model alone and never from the requirements: a
character who must not see an event can see everything, one who must see or hear it cannot,
everything is drawn too small, the camera looks away while events happen, or an object never
shows the change an event makes. A scene passes when its clean facts pass every measured
requirement and every fault that applies breaks at least one `must` requirement. Time and place
and physical truth are left to the critics and the blind viewer.

`tests/fixtures/held-back/` holds stories kept out of development. Run them only to check the
system on stories it has not seen (`python -m sutradhar selftest --held-back`, or pytest with
`SUTRADHAR_HELD_BACK=1`), never to tune it. A gap one of them shows is fixed in the system in
general terms; that story then counts as seen, moves to `tests/fixtures/scenes/`, and a new
held-back story of another kind takes its place.

## Adding a kind of failure

The questions in `sutradhar/quality/questions.yaml` are the open list of ways a film can fail. When a film fails in
a way none of them names, propose a new kind with an example from that film. It is added only with
the owner's approval, because every later film then has to answer it.
