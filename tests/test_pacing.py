from sutradhar.captions import cues, srt, timed_phrases
from sutradhar.documents import Script, Text, Timeline
from sutradhar.gates.preproduction import gate_timeline
from sutradhar.voice.assemble import gate_voice_fit, suggest_times
from sutradhar.voice.takes import TakeInfo


def timeline(*texts, **kwargs):
    return Timeline(bpm=80, sections=[], texts=list(texts), **kwargs)


def line(name="question", start=1, end=4, text="पिताजी, आप मुझे किसे दान करेंगे?"):
    return Text(id=name, text=text, t0=start, t1=end, kind="subtitle")


def take(name, du=2):
    return TakeInfo(id=name, file="none", key="k", text="word", chars=4, duration=du, lead=0, tail=0, peak_dbfs=-3, rate=5, words=[["word", 0, 0.5]])


def test_phrase_timing_matches_render_and_srt():
    x = line(text="पिताजी, बताइए। आप मुझे किस ऋषि को दान करेंगे?")
    alignment = [
        ["पिताजी,", 1, 1.3],
        ["बताइए।", 1.35, 1.6],
        ["आप", 1.65, 1.8],
        ["मुझे", 2, 2.2],
        ["किस", 2.25, 2.45],
        ["ऋषि", 2.5, 2.75],
        ["को", 2.78, 2.9],
        ["दान", 2.95, 3.15],
        ["करेंगे?", 3.2, 3.45],
    ]
    words = {x.id: alignment}
    tl = timeline(x)
    new = timed_phrases(x, alignment)
    assert new[0][2] == new[1][1] == 1.875
    assert new[0][1] == 1 and new[-1][2] == 4
    assert cues(tl, words=words)[0]["phrases"] == new
    assert "00:00:01,875" in srt(tl, words=words)
    assert gate_timeline(tl, 5, words=words).checks["text_reading_time"][0]
    assert not gate_timeline(tl, 5).checks["text_reading_time"][0]


def test_a_short_sentence_under_21_aksharas_stays_one_phrase():
    x = line()
    alignment = [["पिताजी,", 1, 1.3], ["आप", 1.65, 1.8], ["मुझे", 2, 2.2], ["किसे", 2.3, 2.6], ["दान", 2.8, 3], ["करेंगे?", 3.2, 3.45]]
    ph = timed_phrases(x, alignment)
    assert ph == [["पिताजी, आप मुझे किसे दान करेंगे?", 1.0, 4.0]]


def test_caption_collisions_fail():
    g = gate_timeline(timeline(line(), line("answer", 3, 6)), 7)
    assert not g.checks["caption_slots"][0]


def test_impossible_phrase_and_short_title_fail():
    x = line(end=1.6)
    assert not gate_timeline(timeline(x), 5, words={x.id: [["one", 1, 1.3]]}).checks["text_reading_time"][0]
    x.kind = "title"
    x.text = "एक"
    x.t1 = 3
    assert not gate_timeline(timeline(x), 5, words={x.id: [["one", 1, 1.3]]}).checks["text_reading_time"][0]


def test_early_caption_fails_even_when_duration_is_close():
    script = Script(lines=[dict(id="question", text="question")])
    g = gate_voice_fit(script, timeline(line(end=2.9)), {"question": take("question")}, 7)
    assert not g.checks["caption_through_speech"][0]


def test_speech_can_fill_the_film_but_must_fit():
    sc = Script(lines=[dict(id="a", text="word")])
    tl = timeline(line("a", 0, 2))
    ts = {"a": take("a")}
    assert gate_voice_fit(sc, tl, ts, 2).passed
    assert not gate_voice_fit(sc, tl, ts, 1.9).checks["speech_inside_film"][0]


def test_an_expressive_rate_alone_never_triggers_a_paid_retry(tmp_path):
    from sutradhar.voice.takes import check

    t = take("a")
    for rate in (2.5, 8.4):
        t.rate = rate
        assert not check(t, tmp_path)
    t.peak_dbfs = 0
    assert check(t, tmp_path)


def test_draft_uses_recorded_timing_without_prescribing_a_pause_after_questions():
    sc = Script(lines=[dict(id="a", text="why?"), dict(id="b", text="answer")])
    ts = {"a": take("a", 2.31), "b": take("b")}
    ts["a"].tail = 0.31
    assert suggest_times(sc, ts) == {"a": (0, 2), "b": (2.31, 4.31)}
    assert suggest_times(sc, ts, start=1, gap=0.6)["b"][0] == 3.6


def test_spoken_handoff_can_be_immediate_but_must_not_overlap():
    sc = Script(lines=[dict(id="a", text="word"), dict(id="b", text="reply")])
    ts = {k: take(k) for k in ("a", "b")}
    tl = timeline(line("a", 1, 3), line("b", 3, 5))
    assert gate_voice_fit(sc, tl, ts, 5).passed
    tl.texts[1].t0 -= 0.01
    assert not gate_voice_fit(sc, tl, ts, 5).checks["lines_do_not_overlap"][0]


def test_a_caption_phrase_is_as_long_as_the_settings_allow(monkeypatch):
    from sutradhar import captions
    from sutradhar.config import config

    text = "अर्जुन ने अपना धनुष उठाया और उस शिकारी की ओर बहुत सारे तीर एक साथ चला दिए"
    usual = captions.split_phrases(text)
    monkeypatch.setitem(config()["caption_style"], "max_phrase_aksharas", 10)
    assert len(captions.split_phrases(text)) > len(usual)
