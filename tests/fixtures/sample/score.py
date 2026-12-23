"""The test film's score: every sound is synthesized here (no samples, no AI audio).

compose(s, cues) gets a Score `s` and the cue times (03_timeline.yaml cues plus episode.yaml
cues). Every time comes from the timeline in s.timeline: the events' sounds, rhythm on its tempo
grid (s.beat), and the sound bridges the editor listed. Sa is D; s.hz(semitones) gives a pitch.
"""

from sutradhar.audio import instruments as I

MOHANAM = [0, 2, 4, 7, 9]  # Sa Ri Ga Pa Dha: a bright morning raga


def compose(s, cues):
    h, tl, end = s.hz, s.timeline, s.duration

    def deg(k, octave=1):
        return h(MOHANAM[k % 5] + 12 * (octave + k // 5))

    # the timeline events' sounds
    s.foley(tl["events"])

    # a shruti drone under the whole film, and a veena phrase opening each section
    s.shruti(0.0, end, (0, 7, 12), g=0.55)
    for i, sec in enumerate(tl["sections"]):
        phrase = [0, 2, 4, 3, 2] if i % 2 == 0 else [4, 3, 1, 0]
        s.veena([(sec["t"] + 0.2 + k * 0.5, deg(n + i), 0.0) for k, n in enumerate(phrase)], g=0.6)
        if sec.get("pace") in ("mid", "fast"):
            step = s.beat(1) - s.beat(0)
            nxt = tl["sections"][i + 1]["t"] if i + 1 < len(tl["sections"]) else end
            s.mridangam_pattern(sec["t"], nxt, ["thom", "-", "nam", "ta", "dhin", "-", "nam", "ta"], step=step / 2)

    # the picture's transitions, and the sounds that carry across cuts
    s.transitions()
    for b in tl["bridges"]:
        s.bridge(b["t"], b["kind"], I.veena_pluck(deg(4), 2.0, 0.6, 0.0), length=0.3, g=0.9, label="veena")
