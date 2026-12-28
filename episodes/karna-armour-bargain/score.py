"""The film's score: every sound is synthesized here (no samples, no AI audio).

compose(s, cues) gets a Score `s` and the cue times (03_timeline.yaml cues plus episode.yaml
cues). s.timeline is the timeline with every word-synced event placed at its word; s.shots is the
director's plan. The steady bed under the whole film, its colour in each section, the places and every
level are laid by the engine. Write what this story plays over it: the line that carries each section
(s.lead, on the mood's own instrument), its rhythm and its few great moments.
"""

from sutradhar.audio.theory import SCALES


def compose(s, cues):
    tl, end = s.timeline, s.duration
    raag = SCALES[s.mode]

    def deg(k, octave=1):
        return s.hz(raag[k % len(raag)] + 12 * (octave + k // len(raag)))

    # the lead carries each section in its mood, each line starting where the last ended
    sections = tl["sections"]
    last = None
    for i, sec in enumerate(sections):
        a = sec["t"]
        z = sections[i + 1]["t"] if i + 1 < len(sections) else end
        last = s.lead(a + 0.2, z, sec.get("mood") or "calm", deg, seed=i, start=last)
    # the story's sounds, by the names its events give them, and the picture's changes of place
    s.foley(tl["events"])
    s.transitions()
