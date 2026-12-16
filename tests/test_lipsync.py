"""Lip sync from Devanagari text, and the captions: the file and the phrases on screen."""

from sutradhar import captions, lipsync
from sutradhar.documents import Timeline


def test_split_aksharas_keeps_conjuncts_together():
    assert lipsync.split_aksharas("सावित्री") == ["सा", "वि", "त्री"]
    assert lipsync.split_aksharas("क्षमा") == ["क्ष", "मा"]


def test_openness_by_vowel_and_lips():
    assert lipsync.openness("सा")[0] > lipsync.openness("वि")[0]
    assert lipsync.openness("मा") == (0.85, True)


def test_track_fits_span_and_closes_at_end():
    tr = lipsync.track("लौट जाओ", 2.0, 3.2)
    assert tr[0][1] == 0.0 and tr[-1][1] == 0.0
    assert all(2.0 - 0.06 <= t <= 3.3 for t, _ in tr)
    assert max(o for _, o in tr) >= 0.6
    assert [t for t, _ in tr] == sorted(t for t, _ in tr)


def test_track_with_word_timings():
    tr = lipsync.track("", 0, words=[("यम", 1.0, 1.4)])
    assert any(abs(t - 1.4) < 1e-6 for t, _ in tr)


def test_srt_format():
    tl = Timeline(bpm=90, sections=[], texts=[{"id": "a", "t0": 1.5, "t1": 4.25, "text": "आज वह दिन है।", "kind": "caption"}])
    s = captions.srt(tl)
    assert s.startswith("1\n00:00:01,500 --> 00:00:04,250\nआज वह दिन है।")


def test_a_long_line_splits_into_phrases_at_its_punctuation():
    from sutradhar.gates import aksharas

    text = "सागर के ऊपर, हवा से भी तेज़, हनुमान उड़ रहे थे। लंका की ओर, सीता माता की खोज में।"
    parts = captions.split_phrases(text)
    assert len(parts) > 1 and " ".join(parts) == text
    assert all(aksharas(p) <= captions.PHRASE_AKSHARAS for p in parts)
    # a phrase never runs across the end of a sentence
    assert all("। " not in p for p in parts)


def test_phrases_follow_the_spoken_words_and_cover_the_line():
    tl = Timeline(bpm=90, sections=[], texts=[{"id": "a", "t0": 1.0, "t1": 7.0, "text": "पहला वाक्य यहाँ है। दूसरा वाक्य भी यहाँ है।", "kind": "caption"}])
    x = tl.texts[0]
    words = [
        ["पहला", 1.2, 1.5],
        ["वाक्य", 1.5, 1.9],
        ["यहाँ", 1.9, 2.2],
        ["है।", 2.2, 2.5],
        ["दूसरा", 4.0, 4.4],
        ["वाक्य", 4.4, 4.8],
        ["भी", 4.8, 5.0],
        ["यहाँ", 5.0, 5.3],
        ["है।", 5.3, 5.6],
    ]
    ph = captions.phrases(x, words)
    assert [p[0] for p in ph] == ["पहला वाक्य यहाँ है।", "दूसरा वाक्य भी यहाँ है।"]
    assert ph[0][1] == 1.0 and ph[-1][2] == 7.0
    assert abs(ph[1][1] - (4.0 - 0.08)) < 1e-6 and ph[0][2] == ph[1][1]
    # the subtitles file gets one entry a phrase
    assert captions.srt(tl, words={"a": words}).count(" --> ") == 2


def test_v1_captions_respect_hindi_postpositions_compound_verbs_and_strip_speakers():
    parts = captions.split_phrases("नचिकेता: हनुमान के लिए विशाल समुद्र पार करना कठिन नहीं था, फिर भी वह आगे बढ़े।")
    assert all(not p.startswith("नचिकेता:") for p in parts)
    assert any("हनुमान के लिए" in p for p in parts)

    lines = captions.wrap_lines("हनुमान जी लंका की ओर तेज़ी से उड़ रहे थे।")
    assert len(lines) == 2
    assert "उड़ रहे थे।" in lines[1], f"compound verb split awkwardly across lines: {lines}"

    tl = Timeline(
        bpm=90,
        sections=[],
        texts=[{"id": "q", "t0": 1.0, "t1": 4.0, "text": "नचिकेता: पिताजी, आप मुझे किसे दान करेंगे?", "kind": "subtitle"}],
    )
    spoken = [["पिताजी,", 1.1, 1.35], ["आप", 1.5, 1.7], ["मुझे", 1.8, 2.0], ["किसे", 2.1, 2.4], ["दान", 2.5, 2.8], ["करेंगे?", 2.9, 3.3]]
    rc = captions.rich_cues(tl, words={"q": spoken})[0]
    assert "नचिकेता" not in rc["body"]
    assert rc["phrases"][0]["words"][0][0] == "पिताजी,"
    assert rc["phrases"][0]["words"][-1][0] == "करेंगे?"
    assert "नचिकेता: " in captions.srt(tl, words={"q": spoken})
