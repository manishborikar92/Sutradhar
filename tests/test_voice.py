"""Narration: the ElevenLabs client, the take cache (a re-run pays nothing), the voice check
and retakes, placement on the timeline, and the run's voice stage. No network: every HTTP
call goes to a fake transport, and the fake voice returns real MP3 audio made with FFmpeg."""

import base64
import json
import shutil
import subprocess

import numpy as np
import pytest
import soundfile as sf

from sutradhar import net
from sutradhar.documents import Line, Script, Section, Text, Timeline
from sutradhar.gates import aksharas
from sutradhar.paths import ROOT
from sutradhar.run import orchestrator as O
from sutradhar.voice import Usage, VoiceAuthError, VoiceQuotaError, status
from sutradhar.voice import assemble as A
from sutradhar.voice import takes as T
from sutradhar.voice.eleven import ElevenLabs, Take

KEY = "sk_test_0123456789abcdef"


def mp3(tmp_path, lead=0.1, speech=1.4, tail=0.15, peak=0.5, name="x") -> bytes:
    sr = 44100
    t = np.arange(int(speech * sr)) / sr
    tone = (peak * np.sin(2 * np.pi * 220 * t) * np.minimum(1, np.minimum(t, speech - t) * 40)).astype(np.float32)
    y = np.concatenate([np.zeros(int(lead * sr), np.float32), tone, np.zeros(int(tail * sr), np.float32)])
    wav, out = tmp_path / f"{name}.wav", tmp_path / f"{name}.mp3"
    sf.write(str(wav), y, sr)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-c:a", "libmp3lame", "-b:a", "128k", str(out)], check=True)
    return out.read_bytes()


@pytest.fixture
def root(tmp_path):
    r = tmp_path / "repo"
    r.mkdir()
    shutil.copy(ROOT / "config.yaml", r / "config.yaml")
    (r / "episodes" / "film").mkdir(parents=True)
    return r


SCRIPT = Script(
    lines=[
        Line(id="a", text="आज यम आएंगे।", facts=["f1"]),
        Line(id="cap", text="सावित्री", kind="caption", facts=["f1"]),
        Line(id="b", text="यम बोले, लौट जाओ, पुत्री।", facts=["f2"]),
    ]
)


def timeline(a=(1.0, 3.0), b=(4.0, 6.0)) -> Timeline:
    return Timeline(
        bpm=60,
        sections=[Section(id="s", environment="breeze", t=0)],
        texts=[Text(id="a", t0=a[0], t1=a[1], text="आज यम आएंगे।"), Text(id="b", t0=b[0], t1=b[1], text="यम बोले, लौट जाओ, पुत्री।")],
    )


class FakeVoice:
    """Stands in for ElevenLabs; `takes` is a queue of (lead, speech, tail) per call."""

    def __init__(self, tmp_path, takes=None, fail_on=None):
        self.tmp, self.calls, self.queue, self.fail_on = tmp_path, [], list(takes or []), fail_on

    def speak(self, text, **kw):
        if self.fail_on is not None and len(self.calls) == self.fail_on:
            raise KeyboardInterrupt("killed")
        self.calls.append({"text": text, **kw})
        lead, speech, tail = self.queue.pop(0) if self.queue else (0.1, max(0.8, aksharas(text) / 6), 0.15)
        starts = [lead + i * 0.05 for i in range(len(text))]
        al = {"characters": list(text), "character_start_times_seconds": starts, "character_end_times_seconds": [a + 0.05 for a in starts]}
        return Take(mp3(self.tmp, lead, speech, tail, name=f"t{len(self.calls)}"), al, request_id=f"req{len(self.calls)}", chars=len(text))


# ------------------------------------------------------------------ net
def test_retries_back_off_on_busy_answers_then_return_the_answer():
    answers = [net.Response(503), net.Response(429), net.Response(200, b"{}")]
    slept = []
    r = net.with_retries(lambda: answers.pop(0), sleep=slept.append)
    assert r.status == 200 and slept == [2.0, 4.0]


def test_retries_give_up_on_a_network_error_after_the_last_try():
    def boom():
        raise net.NetError("reset")

    with pytest.raises(net.NetError):
        net.with_retries(boom, tries=3, sleep=lambda s: None)


# ------------------------------------------------------------------ the client
def test_speak_sends_the_request_elevenlabs_documents(monkeypatch, tmp_path):
    seen = {}

    def transport(method, url, headers, data, timeout):
        seen.update(method=method, url=url, headers=headers, body=json.loads(data))
        audio = base64.b64encode(b"ID3fake").decode()
        return net.Response(200, json.dumps({"audio_base64": audio, "alignment": {"characters": ["a"]}}).encode(), {"request-id": "r1"})

    monkeypatch.setattr(net, "transport", transport)
    kw = dict(voice_id="V1", model_id="eleven_v4", settings={"stability": 0.5}, seed=7, language_code="hi", previous_text="p", next_text="n")
    take = ElevenLabs(KEY).speak("नमस्ते", **kw)
    assert seen["method"] == "POST"
    assert seen["url"] == "https://api.elevenlabs.io/v1/text-to-speech/V1/with-timestamps?output_format=mp3_44100_128"
    assert seen["headers"]["xi-api-key"] == KEY
    want = {"text": "नमस्ते", "model_id": "eleven_v4", "voice_settings": {"stability": 0.5}, "seed": 7, "language_code": "hi"}
    assert seen["body"] == {**want, "previous_text": "p", "next_text": "n"}
    assert take.audio == b"ID3fake" and take.request_id == "r1" and take.chars == 6


def test_multilingual_v2_gets_no_language_code(monkeypatch):
    seen = {}

    def transport(method, url, headers, data, timeout):
        seen["body"] = json.loads(data)
        return net.Response(200, json.dumps({"audio_base64": "QQ=="}).encode())

    monkeypatch.setattr(net, "transport", transport)
    ElevenLabs(KEY).speak("x", voice_id="V", model_id="eleven_multilingual_v2", language_code="hi")
    assert "language_code" not in seen["body"]


def test_a_refused_key_never_appears_in_the_error(monkeypatch):
    body = json.dumps({"detail": {"status": "invalid_api_key", "message": f"Invalid key {KEY}"}}).encode()
    monkeypatch.setattr(net, "transport", lambda *a: net.Response(401, body))
    with pytest.raises(VoiceAuthError) as e:
        ElevenLabs(KEY).usage()
    assert KEY not in str(e.value) and "***" in str(e.value)


def test_an_empty_account_is_a_quota_error(monkeypatch):
    body = json.dumps({"detail": {"status": "quota_exceeded", "message": "This request exceeds your quota."}}).encode()
    monkeypatch.setattr(net, "transport", lambda *a: net.Response(401, body))
    with pytest.raises(VoiceQuotaError):
        ElevenLabs(KEY).speak("x", voice_id="V", model_id="m")


def test_no_key_is_a_clear_error_and_status_says_so(root):
    with pytest.raises(VoiceAuthError, match="ELEVENLABS_API_KEY"):
        ElevenLabs.from_env(root)
    assert status(root).as_dict()["reason"] == "ELEVENLABS_API_KEY is not set"


class Acct:
    def __init__(self, tier, used, limit):
        self.u = Usage(tier, used, limit)

    def usage(self):
        return self.u


def test_the_free_plan_is_not_licensed_for_the_channel(root):
    r = status(root, Acct("free", 0, 10000))
    assert not r.ok and "commercial" in r.reason


def test_a_paid_plan_needs_room_for_the_film_with_margin(root):
    assert status(root, Acct("starter", 0, 30000), needed_chars=900).ok
    r = status(root, Acct("starter", 29500, 30000), needed_chars=900)
    assert not r.ok and "500 characters left" in r.reason


def test_usage_reads_the_subscription(monkeypatch):
    body = json.dumps({"tier": "creator", "character_count": 1200, "character_limit": 100000, "next_character_count_reset_unix": 1800000000}).encode()
    monkeypatch.setattr(net, "transport", lambda *a: net.Response(200, body))
    u = ElevenLabs(KEY).usage()
    assert (u.tier, u.left, u.commercial) == ("creator", 98800, True)


# ------------------------------------------------------------------ takes
def test_only_spoken_lines_are_voiced_and_stitched_to_their_neighbours(root):
    reqs = T.requests(SCRIPT, root)
    assert [r.id for r in reqs] == ["a", "b"]
    assert reqs[1].text == "यम बोले, लौट जाओ, पुत्री।" and reqs[0].next_text == reqs[1].text  # one narrator reads both: stitched
    own = SCRIPT.model_copy(update={"voices": {"narrator": "VOICE_N"}})
    assert {r.voice_id for r in T.requests(own, root)} == {"VOICE_N"}


def test_words_come_from_character_times():
    starts = [i * 0.1 for i in range(8)]
    al = {"characters": list("नमो नमः।"), "character_start_times_seconds": starts, "character_end_times_seconds": [a + 0.1 for a in starts]}
    assert T.words_from_alignment(al) == [["नमो", 0.0, 0.3], ["नमः", 0.4, 0.8]]


def test_a_rerun_with_every_take_made_costs_nothing(root, tmp_path):
    v = FakeVoice(tmp_path)
    res = T.synthesize(root, "film", SCRIPT, v)
    assert res.made == ["a", "b"] and not res.problems and res.chars_spent == len("आज यम आएंगे।") + len("यम बोले, लौट जाओ, पुत्री।")
    man = json.loads((root / "episodes/film/voice/manifest.json").read_text(encoding="utf-8"))
    assert set(man["lines"]) == {"a", "b"} and man["lines"]["a"]["words"]
    again = T.synthesize(root, "film", SCRIPT, FakeVoice(tmp_path))
    assert again.made == [] and again.chars_spent == 0 and again.reused == ["a", "b"]
    assert T.plan(root, "film", SCRIPT).chars == 0


def test_changing_one_line_pays_for_that_line_only(root, tmp_path):
    T.synthesize(root, "film", SCRIPT, FakeVoice(tmp_path))
    changed = SCRIPT.model_copy(deep=True)
    changed.lines[2].text = "यम बोले, लौट जाओ।"
    v = FakeVoice(tmp_path)
    res = T.synthesize(root, "film", changed, v)
    assert [c["text"] for c in v.calls] == ["यम बोले, लौट जाओ।"] and res.reused == ["a"]
    files = sorted(p.name for p in (root / "episodes/film/voice").glob("*.mp3"))
    assert len(files) == 2  # the old take of b is gone


def test_a_killed_voice_run_keeps_what_it_paid_for(root, tmp_path):
    with pytest.raises(KeyboardInterrupt):
        T.synthesize(root, "film", SCRIPT, FakeVoice(tmp_path, fail_on=1))
    assert set(T.load_manifest(root, "film")) == {"a"}
    v = FakeVoice(tmp_path)
    T.synthesize(root, "film", SCRIPT, v)
    assert [c["text"] for c in v.calls] == ["यम बोले, लौट जाओ, पुत्री।"]


def test_a_take_with_long_silence_is_retaken_with_the_next_seed(root, tmp_path):
    v = FakeVoice(tmp_path, takes=[(1.4, 1.4, 0.1), (0.1, 1.4, 0.1), (0.1, 1.4, 0.1)])
    res = T.synthesize(root, "film", SCRIPT, v)
    assert not res.problems and len(v.calls) == 3
    assert v.calls[1]["seed"] == v.calls[0]["seed"] + 1


def test_a_take_still_bad_after_retakes_is_reported(root, tmp_path):
    v = FakeVoice(tmp_path, takes=[(1.4, 1.4, 0.1)] * 2)
    res = T.synthesize(root, "film", SCRIPT, v)
    assert any("silence before the words" in p for p in res.problems)


def test_the_budget_is_checked_before_any_character_is_spent(root, tmp_path):
    v = FakeVoice(tmp_path)
    with pytest.raises(VoiceQuotaError):
        T.synthesize(root, "film", SCRIPT, v, budget=5)
    assert v.calls == []


def test_without_a_voice_missing_takes_are_problems_not_spending(root):
    res = T.synthesize(root, "film", SCRIPT, None)
    assert res.problems == ["a: no take yet", "b: no take yet"] and res.chars_spent == 0


def test_an_imported_take_counts_like_a_made_one(root, tmp_path):
    f = tmp_path / "mine.mp3"
    f.write_bytes(mp3(tmp_path, name="mine"))
    info = T.import_take(root, "film", SCRIPT, "a", f)
    assert info.source == "import" and 1.3 < info.speech < 1.6 and not T.check(info, root)
    assert [r.id for r in T.plan(root, "film", SCRIPT).make] == ["b"]


# ------------------------------------------------------------------ the timeline
def test_takes_that_fit_their_slots_pass_and_overlaps_fail(root, tmp_path):
    T.synthesize(root, "film", SCRIPT, FakeVoice(tmp_path))
    takes = T.load_manifest(root, "film")
    assert A.gate_voice_fit(SCRIPT, timeline(), takes, 10, root).passed
    g = A.gate_voice_fit(SCRIPT, timeline(a=(1.0, 3.0), b=(2.0, 4.0)), takes, 10, root)
    assert not g.passed and "lines_do_not_overlap" in g.failures()[0]
    g = A.gate_voice_fit(SCRIPT, timeline(a=(1.0, 1.4)), takes, 10, root)
    assert any("captions_cover_speech" in f for f in g.failures())
    g = A.gate_voice_fit(SCRIPT, timeline(), {}, 10, root)
    assert any("every_line_has_take_and_slot" in f for f in g.failures())


def test_the_track_puts_each_first_word_at_its_caption(root, tmp_path):
    T.synthesize(root, "film", SCRIPT, FakeVoice(tmp_path, takes=[(0.3, 1.4, 0.1), (0.1, 1.4, 0.1)]))
    from sutradhar.audio.layered import dialogue_track
    from sutradhar.episode import EpisodeSpec

    dialogue_track(root, EpisodeSpec(slug="film", duration=8.0), SCRIPT, timeline(), tmp_path)
    y, sr = sf.read(str(tmp_path / "voice.wav"))
    assert sr == 48000 and abs(len(y) / sr - 8.0) < 0.01
    env = np.abs(y)
    assert env[int(0.9 * sr) : int(0.98 * sr)].max() < 0.01  # silent just before 1.0 s
    assert env[int(1.1 * sr) : int(1.3 * sr)].max() > 0.1  # speaking just after
    assert env[int(3.2 * sr) : int(3.9 * sr)].max() < 0.01  # the gap between lines


def test_word_times_follow_the_take_in_film_time(root, tmp_path):
    T.synthesize(root, "film", SCRIPT, FakeVoice(tmp_path))
    words = A.film_words(SCRIPT, timeline(), T.load_manifest(root, "film"))
    assert words["b"][0][1] == pytest.approx(4.0, abs=0.01)
    assert all(a <= b for _, a, b in words["b"])


# ------------------------------------------------------------------ the run's voice stage
@pytest.fixture
def episode(root, monkeypatch):
    e = root / "episodes" / "film"
    (e / "01_story").mkdir()
    (e / "00_brief.yaml").write_text("slug: film\ntopic: t\nduration: 20\nvoice: true\n", encoding="utf-8")
    import yaml

    (e / "01_story/script.yaml").write_text(yaml.safe_dump(SCRIPT.model_dump(), allow_unicode=True), encoding="utf-8")
    return O.Ctx(root, "film", O.RunState(slug="film"), log=lambda *a: None)


def allow(ep, chars):
    from sutradhar.run import approval as A

    A.give(ep.root, "film", "go_ahead", A.script_shown(ep.root, "film"), "yes, record it", chars)


def test_only_what_the_owner_allowed_is_recorded(episode, monkeypatch, capsys):
    from sutradhar.voice import cli

    monkeypatch.setenv("ELEVENLABS_API_KEY", "test-key")
    monkeypatch.setattr(cli.ElevenLabs, "from_env", classmethod(lambda cls, root, timeout=120: pytest.fail("bought without a yes")))
    chars = T.plan(episode.root, "film", SCRIPT).chars
    for allowed in (None, chars - 1):
        if allowed is not None:
            allow(episode, allowed)
        for action in ("make", "requests"):
            assert cli.main(episode.root, action, ["film"]) == 2
            assert "the owner has allowed" in capsys.readouterr().err
        out = O.STAGE_FUNCS["voice"](episode)
        assert out.status == "ask_owner" and out.show["voice"]["credits"] > 0
    episode.approved = "yes, the longer reading too"
    assert O.STAGE_FUNCS["voice"](episode).status == "needs_author"
    assert cli.main(episode.root, "requests", ["film"]) == 0
    allow(episode, 100000)
    script = episode.edir / "01_story/script.yaml"
    script.write_text(script.read_text(encoding="utf-8").replace("text: ", "text: और ", 1), encoding="utf-8")
    assert cli.main(episode.root, "requests", ["film"]) == 2, "a yes is to the words it was given for"


def test_run_pauses_cleanly_for_missing_takes_and_never_disables_voice(episode, monkeypatch):
    from sutradhar import voice as V

    monkeypatch.setattr(V, "status", lambda *args, **kwargs: pytest.fail("unexpected account access"))
    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    allow(episode, 10000)
    out = O.STAGE_FUNCS["voice"](episode)
    assert out.status == "needs_author"
    assert "voice requests film" in out.message and out.outputs["provider"] == "connector_import"
    assert "--spend" not in out.message and "voice: false" not in out.message
    monkeypatch.setenv("ELEVENLABS_API_KEY", "test-key-for-rest-check")
    out2 = O.STAGE_FUNCS["voice"](episode)
    assert out2.status == "needs_author" and "voice make film" in out2.message and out2.outputs["provider"] == "rest_api"
    assert "voice: true" in (episode.edir / "00_brief.yaml").read_text(encoding="utf-8")
    assert out2.outputs["make"] == ["a", "b"] and out2.outputs["chars"] > 0 and out2.outputs["credits"] > 0
    assert out2.outputs["list_credits"] == out2.outputs["chars"] and out2.outputs["model_id"] == "eleven_v4"


def test_cached_voice_takes_need_no_spending(episode, tmp_path):
    T.synthesize(episode.root, "film", SCRIPT, FakeVoice(tmp_path))
    out = O.STAGE_FUNCS["voice"](episode)
    assert out.status == "done" and out.outputs["lines"] == 2


def test_voice_make_stops_cleanly_without_a_paid_voice_plan(episode, capsys):
    from sutradhar.voice import cli

    allow(episode, 10000)
    assert cli.main(episode.root, "make", ["film"]) == 2
    assert "ELEVENLABS_API_KEY is not set" in capsys.readouterr().err
    assert "voice: true" in (episode.edir / "00_brief.yaml").read_text(encoding="utf-8")


def test_voice_make_enforces_budget_cap(episode, capsys):
    import yaml

    from sutradhar.config import _load
    from sutradhar.voice import cli

    cfg = yaml.safe_load((episode.root / "config.yaml").read_text(encoding="utf-8"))
    for f in cfg["formats"].values():
        f["settings"]["elevenlabs"]["film_credit_budget"] = 5
    (episode.root / "config.yaml").write_text(yaml.safe_dump(cfg, allow_unicode=True), encoding="utf-8")
    _load.cache_clear()
    assert cli.main(episode.root, "make", ["film"]) == 2
    assert "film_credit_budget" in capsys.readouterr().err


def test_voice_make_creates_takes_and_run_reuses_them(episode, tmp_path, monkeypatch):
    from sutradhar import voice as V
    from sutradhar.run.state import save_state
    from sutradhar.voice import cli

    save_state(episode.edir, episode.state)
    allow(episode, T.plan(episode.root, "film", SCRIPT).chars)
    v = FakeVoice(tmp_path)
    monkeypatch.setattr(cli, "status", lambda root, needed_chars=0: V.Readiness(True, "starter plan", Usage("starter", 0, 30000)))
    monkeypatch.setattr(cli.ElevenLabs, "from_env", classmethod(lambda cls, root, timeout=120: v))
    assert cli.main(episode.root, "make", ["film"]) == 0
    assert len(v.calls) == 2
    st = O.load_state(episode.edir, "film")
    assert st.costs["voice_chars"] == sum(len(c["text"]) for c in v.calls)
    from sutradhar.run import approval as A

    assert A.chars_left(episode.root, "film") == 0, "what was allowed is used up"
    out = O.STAGE_FUNCS["voice"](episode)
    assert out.status == "done" and len(v.calls) == 2  # nothing paid twice


def test_the_voice_stage_runs_again_when_the_voice_settings_change(episode):
    h1 = O.stage_inputs(episode, "voice")
    cfg = (episode.root / "config.yaml").read_text(encoding="utf-8")
    assert "model_id: eleven_v4" in cfg
    (episode.root / "config.yaml").write_text(cfg.replace("model_id: eleven_v4", "model_id: eleven_v3"), encoding="utf-8")
    from sutradhar.config import _load

    _load.cache_clear()
    assert O.stage_inputs(episode, "voice") != h1


# ------------------------------------------------------------------ keeping a take
class History:
    """Stands in for the ElevenLabs history: items by id, and a call log."""

    def __init__(self, items):
        self.items, self.calls = items, []

    def transport(self, method, url, headers, data, timeout):
        self.calls.append((method, url))
        path = url.split("api.elevenlabs.io", 1)[1]
        if path.startswith("/v1/history?"):
            rows = [{"history_item_id": k, **{f: v[f] for f in ("request_id", "text", "voice_id")}} for k, v in self.items.items()]
            return net.Response(200, json.dumps({"history": rows, "has_more": False}).encode())
        hid = path.split("/")[3]
        if hid in self.items:
            return net.Response(200, self.items[hid]["audio"], {"content-type": "audio/mpeg"})
        return net.Response(404, json.dumps({"detail": {"message": "not found"}}).encode())


def made_take(root, tmp_path, **made):
    f = tmp_path / "mine.mp3"
    f.write_bytes(mp3(tmp_path, name="mine"))
    info = T.import_take(root, "film", SCRIPT, "a", f, made=made)
    return info, T.voice_dir(root, "film") / info.file


def test_an_imported_take_keeps_how_it_was_made_and_its_checksum(root, tmp_path):
    made = {"voice_id": "V1", "model_id": "eleven_multilingual_v2", "history_item_id": "H1", "note": "slowed later", "bogus": "x"}
    info, f = made_take(root, tmp_path, **made)
    kept = T.load_manifest(root, "film")["a"]
    assert (kept.voice_id, kept.model_id, kept.history_item_id, kept.note) == ("V1", "eleven_multilingual_v2", "H1", "slowed later")
    assert kept.sha256 == T.file_sha256(f) and not hasattr(kept, "bogus")


def test_a_made_take_records_its_history_id_and_settings(root, tmp_path):
    class WithHistory(FakeVoice):
        def speak(self, text, **kw):
            t = super().speak(text, **kw)
            t.history_item_id = f"H{len(self.calls)}"
            return t

    T.synthesize(root, "film", SCRIPT, WithHistory(tmp_path))
    a = T.load_manifest(root, "film")["a"]
    assert a.history_item_id == "H1" and a.request_id == "req1" and a.sha256 == T.file_sha256(T.voice_dir(root, "film") / a.file)


def test_restore_leaves_takes_that_are_there_alone_and_calls_nothing(root, tmp_path, monkeypatch):
    made_take(root, tmp_path, history_item_id="H1")
    h = History({})
    monkeypatch.setattr(net, "transport", h.transport)
    r = T.restore(root, "film", ElevenLabs(KEY), log=lambda *_: None)
    assert r.present == ["a"] and not r.restored and not r.missing and h.calls == []


def test_a_lost_take_comes_back_from_the_history_by_its_id_without_generating(root, tmp_path, monkeypatch):
    info, f = made_take(root, tmp_path, history_item_id="H1")
    audio = f.read_bytes()
    f.unlink()
    h = History({"H1": {"audio": audio, "request_id": "", "text": info.text, "voice_id": ""}})
    monkeypatch.setattr(net, "transport", h.transport)
    r = T.restore(root, "film", ElevenLabs(KEY), log=lambda *_: None)
    assert r.restored == ["a"] and f.read_bytes() == audio
    assert h.calls == [("GET", "https://api.elevenlabs.io/v1/history/H1/audio")]
    assert not any("text-to-speech" in u for _, u in h.calls)


def test_a_take_without_a_history_id_is_found_by_its_request_id_then_its_text(root, tmp_path, monkeypatch):
    info, f = made_take(root, tmp_path, request_id="R9", voice_id="V1")
    audio = f.read_bytes()
    f.unlink()
    items = {
        "OTHER": {"audio": b"no", "request_id": "R1", "text": "x", "voice_id": "V1"},
        "H9": {"audio": audio, "request_id": "R9", "text": "?", "voice_id": "V1"},
    }
    monkeypatch.setattr(net, "transport", History(items).transport)
    assert T.restore(root, "film", ElevenLabs(KEY), log=lambda *_: None).restored == ["a"]
    f.unlink()
    items = {"H2": {"audio": audio, "request_id": "gone", "text": info.text, "voice_id": "V1"}}
    monkeypatch.setattr(net, "transport", History(items).transport)
    assert T.restore(root, "film", ElevenLabs(KEY), log=lambda *_: None).restored == ["a"] and f.read_bytes() == audio


def test_a_changed_take_is_never_swapped_for_different_audio(root, tmp_path, monkeypatch):
    info, f = made_take(root, tmp_path, history_item_id="H1")
    f.write_bytes(b"edited by hand")
    monkeypatch.setattr(net, "transport", History({"H1": {"audio": b"another take", "request_id": "", "text": "", "voice_id": ""}}).transport)
    r = T.restore(root, "film", ElevenLabs(KEY), log=lambda *_: None)
    assert r.missing and "differs from the approved take" in r.missing[0]
    assert f.read_bytes() == b"edited by hand" and f.with_name(f"{f.stem}.history{f.suffix}").read_bytes() == b"another take"


def test_without_a_key_or_a_history_a_lost_take_is_reported_not_made(root, tmp_path, monkeypatch):
    info, f = made_take(root, tmp_path, history_item_id="H1")
    f.unlink()
    assert "no ElevenLabs key" in T.restore(root, "film", None, log=lambda *_: None).missing[0]
    monkeypatch.setattr(net, "transport", History({}).transport)
    assert "could not be fetched" in T.restore(root, "film", ElevenLabs(KEY), log=lambda *_: None).missing[0]


def test_the_restore_command_fails_while_a_take_is_missing(root, tmp_path, monkeypatch, capsys):
    from sutradhar.voice import cli

    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    _, f = made_take(root, tmp_path)
    assert cli.main(root, "restore", ["film"]) == 0
    f.unlink()
    assert cli.main(root, "restore", ["film"]) == 2


# ---------------------------------------------------------------- direction, budget, imported takes
def test_direction_is_voiced_as_tags_and_keyed_in_request_hash():
    plain = T.Request(id="a", text="नमस्ते", voice_id="v", model_id="m", settings={}, seed=1, output_format="mp3", language="hi")
    directed = T.Request(**(vars(plain) | {"direction": "warmly, slowly"}))
    assert directed.prompt == "[warmly] [slowly] नमस्ते"
    assert plain.prompt == "नमस्ते"
    assert directed.key != plain.key
    body = vars(plain) | {"id": None, "previous_text": None, "next_text": None}
    import hashlib

    assert plain.key == hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def test_requests_carry_the_line_direction_and_the_narrator(root):
    sc = SCRIPT.model_copy(update={"lines": [ln.model_copy(update={"direction": "stern"}) if ln.id == "b" else ln for ln in SCRIPT.lines]})
    rs = {r.id: r for r in T.requests(sc, root)}
    assert rs["b"].prompt.startswith("[stern] ")
    assert rs["a"].voice_id == rs["b"].voice_id == "uuyFQegRan8rpIQCGu9K"  # the narrator from config


def test_credits_priced_from_config(root):
    import re

    from sutradhar.config import _load, config

    assert T.credits(1000, root) == round(1000 * config(root)["elevenlabs"]["credits_per_char"])
    cfg = (root / "config.yaml").read_text(encoding="utf-8")
    (root / "config.yaml").write_text(re.sub(r"credits_per_char: [0-9.]+", "credits_per_char: 0.25", cfg), encoding="utf-8")
    _load.cache_clear()
    assert T.credits(1000, root) == 250
    _load.cache_clear()


def test_voice_plan_reports_provider_model_and_list_ceiling(episode, capsys, monkeypatch):
    import json

    from sutradhar.voice import cli

    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    assert cli.main(episode.root, "plan", ["film"]) == 0
    out = json.loads(capsys.readouterr().out)
    assert out["model_id"] == "eleven_v4" and out["provider"] == "connector_import"
    assert out["credits"] < out["list_credits"] and out["list_credits"] == out["chars"]
    monkeypatch.setenv("ELEVENLABS_API_KEY", "test-key")
    assert cli.main(episode.root, "plan", ["film"]) == 0
    assert json.loads(capsys.readouterr().out)["provider"] == "rest_api"


def test_normalize_words_reads_provider_shapes_and_drops_tags():
    assert T.normalize_words([["[warmly]", 0, 0.2], ["माता,", 0.2, 0.6]]) == [["माता", 0.2, 0.6]]
    assert T.normalize_words({"words": [{"text": "जय", "start": 0.1, "end": 0.4}, {"text": " ", "start": 0.4, "end": 0.5, "type": "spacing"}]}) == [
        ["जय", 0.1, 0.4]
    ]
    assert T.normalize_words(None) == []


def test_import_keeps_provider_word_timings(root, tmp_path):
    src = tmp_path / "take.mp3"
    src.write_bytes(mp3(tmp_path))
    words = [{"word": "आज", "start": 0.1, "end": 0.5}, {"word": "यम", "start": 0.55, "end": 0.9}, {"word": "आएंगे।", "start": 0.95, "end": 1.4}]
    info = T.import_take(root, "film", SCRIPT, "a", src, made={"voice_id": "uuyFQegRan8rpIQCGu9K", "model_id": "eleven_v4", "note": "studio"}, words=words)
    assert info.words == [["आज", 0.1, 0.5], ["यम", 0.55, 0.9], ["आएंगे", 0.95, 1.4]]
    assert T.load_manifest(root, "film")["a"].words == info.words
    assert info.source == "import" and info.note == "studio"


def test_recorded_takes_say_how_long_a_script_runs_before_its_timeline_is_written(root, tmp_path):
    from sutradhar.film import recorded_end

    T.synthesize(root, "film", SCRIPT, FakeVoice(tmp_path))
    blank = Timeline(bpm=60, sections=[])
    end = recorded_end(root, "film", SCRIPT, blank)
    assert end == max(z for _, z in A.suggest_times(SCRIPT, T.load_manifest(root, "film")).values())
    placed = recorded_end(root, "film", SCRIPT, timeline())
    assert placed > 4.0 and placed != end, "once the lines are placed, their places count"
    reworded = SCRIPT.model_copy(deep=True)
    reworded.lines[0].text = "आज यमराज स्वयं आएंगे।"
    assert recorded_end(root, "film", reworded, blank) is None, "a line not recorded yet leaves only the estimate"
