"""Starter score: every sound is synthesized here (no samples, no AI audio).

compose(s, cues) gets a Score `s` and the cue times (05_timeline.yaml cues plus episode.yaml
cues). Every time comes from the timeline in s.timeline: one foley sound per event, rhythm on
its tempo grid (s.beat), and the hushes and sound bridges the editor listed. Sa is D;
s.hz(semitones) gives a pitch. The pipeline mixes the buses, adds the room, ducks under a
voice and masters to the loudness in episode.yaml.
"""

from sutradhar.audio import instruments as I

MOHANAM = [0, 2, 4, 7, 9]  # Sa Ri Ga Pa Dha: a bright morning raga


def compose(s, cues):
    h, tl, end = s.hz, s.timeline, s.duration

    def deg(k, octave=1):
        return h(MOHANAM[k % 5] + 12 * (octave + k // 5))

    # one sound for every timeline event (the sound gate checks each one)
    s.foley(tl["events"])
    # Crossfade between locations. Vary the intensity and materials to fit the story.
    sections = tl["sections"]
    for i, section in enumerate(sections):
        a = section["t"]
        z = sections[i + 1]["t"] if i + 1 < len(sections) else end
        s.ambience(section["environment"], [(a - 0.5, 0), (a + 0.5, 0.08), (z - 0.5, 0.08), (z + 0.5, 0)])

    # a shruti drone under the whole film, and a veena phrase opening each section
    s.shruti(0.0, end, (0, 7, 12), g=0.55)
    for i, sec in enumerate(tl["sections"]):
        phrase = [0, 2, 4, 3, 2] if i % 2 == 0 else [4, 3, 1, 0]
        s.veena([(sec["t"] + 0.2 + k * 0.5, deg(n + i), 0.0) for k, n in enumerate(phrase)], g=0.6)
        if sec.get("pace") in ("mid", "fast"):
            step = s.beat(1) - s.beat(0)
            nxt = tl["sections"][i + 1]["t"] if i + 1 < len(tl["sections"]) else end
            s.mridangam_pattern(sec["t"], nxt, ["thom", "-", "nam", "ta", "dhin", "-", "nam", "ta"], step=step / 2)

    # the editor's hushes and the sounds that carry across cuts
    for t0, t1 in tl["silences"]:
        s.silence(t0, t1)
    for b in tl["bridges"]:
        if b["kind"] in ("J", "L"):
            # Choose a sound that matches the bridge declaration.
            s.bridge(b["t"], b["kind"], I.veena_pluck(deg(4, 2), 2.0, 0.6, 0.0), length=0.8, g=0.5, bus="music", label="veena")
