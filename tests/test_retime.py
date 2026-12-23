"""voice retime: laying a timeline out again for quicker takes keeps every time with its words."""

from sutradhar.voice.retime import relay
from sutradhar.voice.takes import TakeInfo


def take(line: str, words: list[list], lead: float = 0.1, tempo: float = 1.0) -> TakeInfo:
    end = words[-1][2]
    return TakeInfo(
        id=line, file=f"{line}.mp3", key="k", text="x", chars=1, duration=end + 0.3, lead=lead, tail=0.3, peak_dbfs=-6.0, rate=5.0, words=words, tempo=tempo
    )


def test_relay_closes_gaps_and_moves_times_with_their_words():
    old = {"a": take("a", [["w", 0.1, 0.5], ["x", 0.6, 2.1]]), "b": take("b", [["y", 0.1, 1.1]])}
    # the same takes at 1.1x: every word a tenth sooner within its take
    new = {k: take(k, [[w, round(s / 1.1, 3), round(e / 1.1, 3)] for w, s, e in t.words], lead=0.09, tempo=1.1) for k, t in old.items()}
    tl = {
        "sections": [{"id": "one", "t": 0.0}, {"id": "two", "t": 4.5}],
        "cues": {"word_b": 5.2, "end": 7.0},
        "texts": [{"id": "a", "t0": 1.0, "t1": 3.2}, {"id": "b", "t0": 5.0, "t1": 6.2}],
        "pauses": [{"start": 3.5, "end": 3.8, "reason": "a breath"}],
    }
    out, end, f = relay(tl, old, new, gap=0.4)
    a_end = 1.0 - 0.09 + 2.1 / 1.1
    # the scene changes between the lines, so the rest keeps a little more than the gap
    assert abs(out["texts"][1]["t0"] - (a_end + 0.4 * 1.75)) < 0.02
    # a time inside line b keeps its place in the words
    assert abs(out["cues"]["word_b"] - (out["texts"][1]["t0"] + 0.2 / 1.1)) < 0.03
    # the tail after the last word keeps its length, and the map never runs backwards
    assert end < 7.0 and abs(end - out["cues"]["end"]) < 1e-6
    xs = [f(x / 10) for x in range(0, 70)]
    assert all(b >= a for a, b in zip(xs, xs[1:], strict=False))
