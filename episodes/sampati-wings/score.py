"""The film's score: every sound is synthesized here (no samples, no AI audio).

compose(s, cues) gets a Score `s` and the cue times (03_timeline.yaml cues plus episode.yaml
cues). s.timeline is the timeline with every word-synced event placed at its word; s.shots is the
director's plan. Write it from the bible's music: a drone and a pad that never stop, the lead
instrument's line through each section (s.lead), a sound for every timeline event (s.foley), the
picture's transitions (s.transitions) and the hushes and bridges the timeline lists. The pipeline
mixes the buses, adds the room, ducks under the narration and masters to episode.yaml's loudness.
"""

from sutradhar.audio.theory import SCALES

MODE = "pentatonic"  # the bible's music.mode


def compose(s, cues):
    tl, end = s.timeline, s.duration
    raag = SCALES[MODE]

    def deg(k, octave=1):
        return s.hz(raag[k % len(raag)] + 12 * (octave + k // len(raag)))

    # the bed: a drone under the whole film, never a gap
    s.drone(0, end)
    s.shruti(0.0, end, (0, 7, 12), g=0.45)
    # the lead carries each section in its mood, each line starting where the last ended
    sections = tl["sections"]
    last = None
    for i, sec in enumerate(sections):
        a = sec["t"]
        z = sections[i + 1]["t"] if i + 1 < len(sections) else end
        last = s.lead(a + 0.2, z, sec.get("mood") or "calm", deg, "bansuri", seed=i, start=last)
        s.ambience(sec["environment"] or "breeze", [(a - 0.5, 0), (a + 0.5, 0.08), (z - 0.5, 0.08), (z + 0.5, 0)])
    # one sound for every timeline event (the sound gate checks each one)
    s.foley(tl["events"])
    # the picture's changes of place, heard as well as seen
    s.transitions()
    # the editor's hushes and the sounds carried across a change
    for t0, t1 in tl["silences"]:
        s.silence(t0, t1)
