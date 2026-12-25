"""Packaging and publishing, against a fake Google: nothing here reaches the network, uploads
or spends anything. The fake keeps the channel's state, so a crash mid-upload, a resumed
session and a re-run after the upload finished can be checked for duplicates."""

from __future__ import annotations

import json
import shutil
import subprocess
import urllib.parse
from datetime import UTC, datetime

import pytest
import yaml
from conftest import SAMPLE, SAMPLE_STORY, SHELF, sample_root
from PIL import Image

from sutradhar import net
from sutradhar.config import config
from sutradhar.documents import load_all
from sutradhar.ledger import Ledger
from sutradhar.ledger.roadmap import Entry
from sutradhar.paths import ROOT, STARTER
from sutradhar.publish import auth as A
from sutradhar.publish import publisher as PB
from sutradhar.publish import release as R
from sutradhar.publish import schedule as S
from sutradhar.publish import thumbnail as TH
from sutradhar.publish.youtube import AuthError, QuotaError, YouTube, YouTubeError
from sutradhar.review import file_sha256

AT = datetime(2026, 12, 12, 6, 0, tzinfo=UTC)  # 11:30 IST: today's 18:30 IST slot is free
SLOT = "2026-12-12T13:00:00Z"

RELEASE = {
    "title": "Raja ne rishi se aashirvaad kaise paaya?",
    "title_options": [
        "Raja ne rishi se aashirvaad kaise paaya?",
        "Raja aur rishi: ek subah ki chhoti katha",
        "Rishi ki kutiya tak raja ka paidal safar",
    ],
    "keywords": ["raja", "rishi"],
    "description": (
        "Ek raja, ek rishi, aur ek subah ka aashirvaad.\n\n"
        "Subah ki pehli roshni mein raja apne ek sainik ke saath jungle se rishi ki kutiya tak paidal gaye. "
        "Unhone rishi ko pranaam kiya, aur rishi ne haath utha kar aashirvaad diya. Yeh chhoti katha, "
        "chamde ki kathputliyon mein."
    ),
    "pinned_comment": "Aapke hisaab se raja paidal kyon gaye, rath mein kyon nahi?",
    "tags": ["raja aur rishi", "aashirvaad", "kathputli", "Hindi kahani"],
    "hashtags": ["#Shorts", "#Kahani", "#Rishi"],
    "thumbnail": {"eyebrow": "Upanishad", "headline": "Raja aur Rishi", "kicker": "Subah Ki Katha", "options": [{"t": 0.5}, {"t": 1.5}, {"t": 2.5}], "pick": 2},
}


def fake_thumbnails(root, release=RELEASE, **report):
    """What `thumbnail` would draw, without a browser: three good pairs and their report."""
    r = R.Release(**release)
    out = TH.thumbs_dir(root, SAMPLE)
    out.mkdir(parents=True, exist_ok=True)
    posters = []
    for it in TH.items(r):
        Image.new("RGB", (it["w"], it["h"]), (120, 60, 30)).save(out / f"{it['name']}.jpg")
        p = {
            "name": it["name"],
            "t": it["t"],
            "w": it["w"],
            "h": it["h"],
            "px_share": 0.058,
            "contrast": 9.0,
            "fill_contrast": 9.0,
            "safe_2_3": True,
            "face_crown_clear": True,
            "figures": [{"id": "raja", "h": 0.5, "area": 0.2, "face_in": True, "face_clear": True}],
            "file": f"{it['name']}.jpg",
        }
        posters.append(p | report)
    rep = {"slug": SAMPLE, "spec": TH.spec_hash(r.thumbnail), "video": TH.drawn_from(root, SAMPLE), "pick": r.thumbnail.pick, "posters": posters}
    (out / "report.json").write_text(json.dumps(rep), encoding="utf-8")
    return rep


def as_read(root, release=RELEASE, ok=True):
    """The release with a viewer's read of this very text: every question answered, with why."""
    d = load_all(root / "episodes" / SAMPLE)
    answers = {q: {"ok": ok, "note": "read on the sample's own text, as a viewer meets it"} for q in config(root)["release"]["read_questions"]}
    return release | {"read": {"digest": R.copy_digest(R.Release(**release), d), "answers": answers}}


# ------------------------------------------------------------------ fixtures
@pytest.fixture
def root(tmp_path):
    cfg = yaml.safe_load((ROOT / "config.yaml").read_text(encoding="utf-8"))
    cfg["publish"]["chunk_mb"] = 0.25  # 256 KiB chunks, so the fake film takes several
    (tmp_path / "config.yaml").write_text(yaml.safe_dump(cfg, allow_unicode=True), encoding="utf-8")
    sample_root(tmp_path, made=True)
    ep = tmp_path / "episodes" / SAMPLE
    out = tmp_path / "build" / SAMPLE / "output"
    out.mkdir(parents=True)
    mp4 = out / "sample.mp4"
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=360x640:r=30:d=3",
         "-c:v", "libx264", "-b:v", "4M", "-pix_fmt", "yuv420p", str(mp4)],
        check=True,
    )  # fmt: skip
    (out / "captions.srt").write_text("1\n00:00:00,000 --> 00:00:02,000\nnamaste\n", encoding="utf-8")
    led = Ledger.load(tmp_path)
    led.video(SAMPLE).sha256 = file_sha256(mp4)
    led.save()
    (ep / R.RELEASE_FILE).write_text(yaml.safe_dump(as_read(tmp_path), allow_unicode=True), encoding="utf-8")
    fake_thumbnails(tmp_path)
    return tmp_path


@pytest.fixture
def packaged(root):
    R.build(root, SAMPLE, 3.0)
    return root


class FakeGoogle:
    """Google's token endpoint and the parts of the YouTube Data API the publisher uses."""

    def __init__(self, channel="UCmine", title="Cog & Code"):
        self.channel, self.title = channel, title
        self.videos: dict[str, dict] = {}
        self.uploads: list[str] = []  # the channel's uploads playlist, newest first
        self.playlists: dict[str, dict] = {"PLold": self.playlist("Sutradhar: Kathayein", "Old films")}
        self.fail_once: str = ""  # a path whose next write is made, then its answer is lost
        self.sessions: dict[str, dict] = {}
        self.calls: list[tuple[str, str]] = []
        self.token_error = ""
        self.die_after_chunks: int | None = None  # raise KeyboardInterrupt once, like a killed run
        self.drop_chunks: set[int] = set()  # chunk numbers whose connection drops (NetError)
        self.after_upload = None  # hook(video) to change what the channel reads back
        self.thumbnail_status = 200
        self.thumbnails: list[tuple[str, str]] = []  # (video, its uploadStatus when the thumbnail was set)
        self.captions: dict[str, list[dict]] = {}
        self.caption_status = 200
        self.caption_word = b"namaste"  # a word the uploaded captions must carry
        self.reads_to_process = 1  # reads of a new video before YouTube calls it processed
        self.new_playlist_lag = 0  # reads of a new playlist that answer playlistNotFound
        self.not_yet_found: dict[str, int] = {}
        self.quota = False
        self.chunks = 0

    @staticmethod
    def playlist(title, description="", privacy="public"):
        return {"title": title, "description": description, "privacy": privacy, "items": []}

    def __call__(self, method, url, headers, data, timeout):
        r = self._answer(method, url, headers, data)
        if self.fail_once and method == "POST" and self.fail_once in url:
            self.fail_once = ""
            raise KeyboardInterrupt("the connection is lost before the answer comes")
        return r

    def _answer(self, method, url, headers, data):
        u = urllib.parse.urlparse(url)
        q = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}
        self.calls.append((method, u.path))
        if u.netloc == "oauth2.googleapis.com":
            if self.token_error:
                return self._json(400, {"error": self.token_error})
            return self._json(200, {"access_token": "at-secret-1", "expires_in": 3600})
        if self.quota and u.path.endswith("/videos") and method == "POST":
            return self._json(403, {"error": {"message": "quota", "errors": [{"reason": "quotaExceeded"}]}})
        assert headers.get("Authorization") == "Bearer at-secret-1"
        if u.netloc == "upload.example":
            return self._put(u.path, headers, data)
        path = u.path.split("/v3", 1)[1]
        if path == "/channels":
            item = {"id": self.channel, "snippet": {"title": self.title}, "contentDetails": {"relatedPlaylists": {"uploads": "UU"}}}
            return self._json(200, {"items": [item]})
        if path == "/videos" and method == "POST":  # resumable start
            sid = f"s{len(self.sessions) + 1}"
            self.sessions[sid] = {"meta": json.loads(data), "size": int(headers["X-Upload-Content-Length"]), "got": b""}
            return net.Response(200, b"", {"location": f"https://upload.example/{sid}"})
        if path == "/videos" and method == "GET":
            ids = q["id"].split(",")
            assert len(ids) <= 50, "videos.list takes 50 ids at most"
            for i in ids:
                v = self.videos.get(i)
                if v and v["status"].get("uploadStatus") == "uploaded":
                    v["_reads"] = v.get("_reads", 0) + 1
                    if v["_reads"] > self.reads_to_process:
                        v["status"]["uploadStatus"] = "processed"
            return self._json(200, {"items": [{k: x for k, x in self.videos[i].items() if k != "_reads"} for i in ids if i in self.videos]})
        if path == "/captions" and method == "GET":
            if self.caption_status != 200:
                return self._json(self.caption_status, {"error": {"message": "scope", "errors": [{"reason": "insufficientPermissions"}]}})
            return self._json(200, {"items": self.captions.get(q["videoId"], [])})
        if path == "/captions":
            if self.caption_status != 200:
                return self._json(self.caption_status, {"error": {"message": "scope", "errors": [{"reason": "insufficientPermissions"}]}})
            assert headers["Content-Type"].startswith("multipart/related; boundary=")
            head = json.loads(data.split(b"\r\n\r\n", 1)[1].split(b"\r\n--", 1)[0])["snippet"]
            assert self.caption_word in data and head["isDraft"] is False
            tracks = self.captions.setdefault(head["videoId"], [])
            tracks.append({"id": f"cap{len(tracks) + 1}", "snippet": {"language": head["language"], "name": head["name"], "trackKind": "standard"}})
            return self._json(200, {"id": tracks[-1]["id"]})
        if path == "/playlistItems" and method == "GET":
            if q["playlistId"] in self.not_yet_found:
                self.not_yet_found[q["playlistId"]] -= 1
                if self.not_yet_found[q["playlistId"]] <= 0:
                    del self.not_yet_found[q["playlistId"]]
                return self._json(404, {"error": {"message": "not found", "errors": [{"reason": "playlistNotFound"}]}})
            if q["playlistId"] == "UU":
                at = int(q.get("pageToken", 0))
                more = {"nextPageToken": str(at + 50)} if len(self.uploads) > at + 50 else {}
                return self._json(200, {"items": [{"contentDetails": {"videoId": v}} for v in self.uploads[at : at + 50]], **more})
            if q["playlistId"] not in self.playlists:
                return self._json(404, {"error": {"message": "not found", "errors": [{"reason": "playlistNotFound"}]}})
            items = self.playlists[q["playlistId"]]["items"]
            return self._json(200, {"items": [{"contentDetails": {"videoId": i}} for i in items]})
        if path == "/playlistItems":
            body = json.loads(data)["snippet"]
            items = self.playlists[body["playlistId"]]["items"]
            items.insert(body.get("position", len(items)), body["resourceId"]["videoId"])
            return self._json(200, {"id": "pi1"})
        if path == "/playlists" and method == "GET":
            row = lambda k, p: {  # noqa: E731
                "id": k,
                "snippet": {"title": p["title"], "description": p["description"], "defaultLanguage": "hi"},
                "status": {"privacyStatus": p["privacy"]},
                "contentDetails": {"itemCount": len(p["items"])},
            }
            return self._json(200, {"items": [row(k, p) for k, p in self.playlists.items()]})
        if method == "PUT":  # an update replaces every part it names
            body = json.loads(data)
            if path == "/playlists":
                sn = body["snippet"]
                self.playlists[body["id"]].update(title=sn["title"], description=sn.get("description", ""), privacy=body["status"]["privacyStatus"])
            else:
                was = self.videos[body["id"]]["status"]
                self.videos[body["id"]]["status"] = {"uploadStatus": was.get("uploadStatus", "processed"), **body["status"]}
            return self._json(200, {})
        if path == "/playlists":
            pid = f"PL{len(self.playlists) + 1}"
            sn = json.loads(data)["snippet"]
            self.playlists[pid] = self.playlist(sn["title"], sn["description"])
            self.not_yet_found[pid] = self.new_playlist_lag
            return self._json(200, {"id": pid})
        if path == "/thumbnails/set":
            self.thumbnails.append((q["videoId"], self.videos[q["videoId"]]["status"]["uploadStatus"]))
            refused = {"error": {"message": "verify", "errors": [{"reason": "forbidden"}]}}
            return self._json(self.thumbnail_status, {} if self.thumbnail_status == 200 else refused)
        raise AssertionError(f"unexpected call {method} {url}")

    def _put(self, path, headers, data):
        s = self.sessions.get(path.strip("/"))
        if s is None:
            return net.Response(404)
        rng = headers["Content-Range"]
        if rng.startswith("bytes */"):
            return self._where(s)
        self.chunks += 1
        if self.chunks in self.drop_chunks:
            raise net.NetError("connection reset")
        start = int(rng.split()[1].split("-")[0])
        assert start == len(s["got"]), "chunks must continue where the session stands"
        s["got"] += data
        if self.die_after_chunks is not None and self.chunks >= self.die_after_chunks:
            self.die_after_chunks = None
            raise KeyboardInterrupt("killed mid-upload")
        return self._where(s)

    def _where(self, s):
        if len(s["got"]) < s["size"]:
            return net.Response(308, b"", {"range": f"bytes=0-{len(s['got']) - 1}"} if s["got"] else {})
        if "video" not in s:
            vid = f"vid{len(self.videos) + 1}"
            meta = s["meta"]
            st = {**meta["status"], "uploadStatus": "uploaded", "madeForKids": False}
            s["video"] = {"id": vid, "snippet": dict(meta["snippet"]), "status": st}
            self.videos[vid] = s["video"]
            self.uploads.insert(0, vid)
            if self.after_upload:
                self.after_upload(s["video"])
        return self._json(200, {"id": s["video"]["id"]})

    @staticmethod
    def _json(status, d):
        return net.Response(status, json.dumps(d).encode(), {"content-type": "application/json"})


@pytest.fixture
def google(monkeypatch):
    g = FakeGoogle()
    monkeypatch.setattr(net, "transport", g)
    monkeypatch.setattr("sutradhar.publish.youtube.UPLOAD", "https://www.googleapis.com/upload/youtube/v3")
    return g


def yt(root):
    return YouTube("cid", "csecret-1", "refresh-secret-1", root=root, sleep=lambda s: None)


def turn_on(root, channel="UCmine"):
    led = Ledger.load(root)
    led.control.publishing, led.control.channel_id = "on", channel
    led.save()


@pytest.fixture(autouse=True)
def fake_sessions(monkeypatch):
    """Resumable sessions live on upload.example in the fake, so the client must use the
    Location it was given, never build one."""
    real = YouTube.start_upload

    def start(self, meta, size, mime="video/mp4"):
        loc = real(self, meta, size, mime)
        assert loc.startswith("https://upload.example/")
        return loc

    monkeypatch.setattr(YouTube, "start_upload", start)


# ------------------------------------------------------------------ the daily slot
def test_the_slot_is_six_thirty_in_the_evening_india_time():
    assert S.next_slot("18:30", "Asia/Kolkata", [], 90, AT) == SLOT


def test_a_slot_too_close_or_taken_moves_to_the_next_day():
    late = datetime(2026, 12, 12, 12, 0, tzinfo=UTC)  # 17:30 IST: an hour before the slot
    assert S.next_slot("18:30", "Asia/Kolkata", [], 90, late) == "2026-12-13T13:00:00Z"
    assert S.next_slot("18:30", "Asia/Kolkata", [SLOT, "2026-12-13T13:00:00Z"], 90, AT) == "2026-12-14T13:00:00Z"


def test_the_slot_works_without_a_time_zone_database(monkeypatch):
    def missing(name):
        raise S.ZoneInfoNotFoundError(name)

    monkeypatch.setattr(S, "ZoneInfo", missing)  # Windows without tzdata
    assert S.next_slot("18:30", "Asia/Kolkata", [], 90, AT) == SLOT


# ------------------------------------------------------------------ the release gate
def test_a_good_release_packages_the_reviewed_film(packaged):
    rdir = R.release_dir(packaged, SAMPLE)
    names = ["captions.srt", "cover.jpg", "manifest.json", "metadata.json", "metadata.md", "video.mp4"]
    assert sorted(p.name for p in rdir.iterdir()) == names
    assert not (rdir / "cover-16x9.jpg").exists()
    # the cover is the picked 9:16 P1-R1 design, not a frame grab
    assert (rdir / "cover.jpg").read_bytes() == (TH.thumbs_dir(packaged, SAMPLE) / "option-2-9x16.jpg").read_bytes()
    assert Image.open(rdir / "cover.jpg").size == (1080, 1920)
    meta = json.loads((rdir / "metadata.json").read_text(encoding="utf-8"))
    sn, st = meta["snippet"], meta["status"]
    assert st == {"privacyStatus": "private", "selfDeclaredMadeForKids": False, "containsSyntheticMedia": False, "license": "youtube", "embeddable": True}
    # the description is the author's words, the sources and the hashtags: nothing else is added
    d = load_all(packaged / "episodes" / SAMPLE)
    assert sn["description"] == "\n\n".join([RELEASE["description"], R.sources_block(d), "#Shorts #Kahani #Rishi"])
    assert sn["tags"][-1].startswith("sutradhar-r") and sn["categoryId"] == "27" and set(meta) == {"snippet", "status"}
    v = Ledger.load(packaged).video(SAMPLE)
    assert v.status == "packaged" and v.youtube["title"] == RELEASE["title"]
    assert R.verify(packaged, SAMPLE)["video_sha256"] == v.sha256


def test_a_captioned_film_with_the_untouched_starter_script_still_cites_its_sources(root):
    """claim copies the starter's empty script.yaml into every episode; it must not hide the
    dossier's sources from the description."""
    shutil.copy(STARTER / "01_story" / "script.yaml", root / "episodes" / SAMPLE / "01_story" / "script.yaml")
    d = load_all(root / "episodes" / SAMPLE)
    assert d["script"] is not None and not d["script"].lines
    assert R.sources_block(d).startswith("Sources:\n- The King and the Sage, telling A")


def test_a_narrated_film_declares_ai_through_youtubes_setting_not_its_text(root):
    d = {"brief": type("B", (), {"voice": True})()}
    meta = R.metadata(root, SAMPLE, R.Release(**RELEASE), d, "0" * 64)
    assert meta["status"]["containsSyntheticMedia"] is True
    assert meta["snippet"]["description"] == "\n\n".join([RELEASE["description"], " ".join(RELEASE["hashtags"])])


def test_the_public_text_is_read_as_a_viewer_before_it_packages(root):
    d = load_all(root / "episodes" / SAMPLE)
    checks = lambda rel: R.gate_release(root, SAMPLE, R.Release(**rel), d, 3.0).checks  # noqa: E731
    assert all(ok for ok, _ in checks(as_read(root)).values())
    assert not checks(RELEASE)["read_as_viewer"][0]
    # a word changed after the read means the text is read again
    changed = as_read(root) | {"description": RELEASE["description"] + " Shiv ki katha."}
    assert not checks(changed)["read_on_this_copy"][0]
    # a reader's no keeps it from packaging until the text is rewritten
    assert not checks(as_read(root, ok=False))["nothing_left_open"][0]
    bare = as_read(root)
    bare["read"]["answers"]["comment"]["note"] = "yes"
    assert not checks(bare)["answers_say_why"][0]


def test_each_films_comment_is_its_own(root):
    d = load_all(root / "episodes" / SAMPLE)
    r = R.Release(**as_read(root))
    other = "Aapke hisaab se raja paidal kyon gaye, rath mein kyon nahi??"
    assert not R.gate_release(root, SAMPLE, r, d, 3.0, comments=[other]).checks["comment_unique"][0]
    fresh = "Rishi ne raja ko kya sikhaaya hoga, aapko kya lagta hai?"
    assert R.gate_release(root, SAMPLE, r, d, 3.0, comments=[fresh]).checks["comment_unique"][0]


@pytest.mark.parametrize(
    "change, check",
    [
        ({"title": "SAVITRI AUR YAMRAJ KI KAHANI"}, "title_not_shouting"),
        ({"title": "Shocking! Raja vs Rishi"}, "title_not_shouting"),
        ({"title": "राजा और ऋषि की कहानी जो आपने नहीं सुनी"}, "title_hinglish"),
        ({"title": "Raja"}, "title_length"),
        ({"description": "Short."}, "description_written"),
        ({"tags": ["a <b>"]}, "no_angle_brackets"),
        ({"hashtags": ["#Shorts"]}, "hashtags_count"),
        ({"hashtags": ["#Shorts", "#two words"]}, "hashtags_valid"),
        ({"thumbnail": None}, "thumbnail_planned"),
        ({"title_options": []}, "title_options"),
        ({"title_options": ["Raja aur rishi ki katha hai yeh", "Ek doosri katha jo alag hai", "Teesri katha jo alag hai"]}, "title_options"),
        ({"keywords": []}, "keywords_given"),
        ({"title": "Ek subah jungle ki kutiya mein jo hua, raja aur rishi"}, "keyword_up_front"),
        ({"description": "Subah ki pehli roshni mein ek aadmi jungle ki or chala, kyunki use koi kaam tha. " * 3}, "hook_first"),
        ({"pinned_comment": ""}, "pinned_comment"),
    ],
)
def test_the_release_gate_refuses(root, change, check):
    from sutradhar.documents import load_all

    r = R.Release(**(RELEASE | change))
    g = R.gate_release(root, SAMPLE, r, load_all(root / "episodes" / SAMPLE), 3.0)
    assert not g.passed and any(f.startswith(check) for f in g.failures()), g.failures()


def test_the_metadata_sheet_is_kept_with_the_episode(root):
    d = load_all(root / "episodes" / SAMPLE)
    md = R.write_metadata(root, SAMPLE, R.Release(**RELEASE), d)
    js = json.loads((md.parent / R.METADATA_JSON).read_text(encoding="utf-8"))
    assert js["title"] == RELEASE["title"] and len(js["title_options"]) == 3 and js["pinned_comment"]
    assert "Sources:" in js["description"] and js["thumbnail"]["files"] == ["option-2-9x16.jpg"]
    text = md.read_text(encoding="utf-8")
    assert "1280x720" not in text
    for part in ("## Title", "## Description", "## Pinned comment", "## Thumbnail", "Eyebrow:", "Kicker:", "Option 2: frame at 1.5 s (picked)"):
        assert part in text


def test_every_field_on_the_metadata_sheet_copies_whole_and_alone(root):
    d = load_all(root / "episodes" / SAMPLE)
    s = R.sheet(R.Release(**RELEASE), d)
    s["pinned_comment"] = "Use ``` to fence code?"  # a field that holds backticks still copies whole
    text = R.sheet_markdown(SAMPLE, s)
    blocks, fence, body = [], None, []
    for line in text.splitlines():
        if fence is None and line.startswith("```"):
            fence, body = line[: len(line) - len(line.lstrip("`"))], []
        elif fence is not None and line == fence:
            blocks.append("\n".join(body))
            fence = None
        elif fence is not None:
            body.append(line)
    assert fence is None, "every fence is closed"
    fields = [s["title"], *[o for o in s["title_options"] if o != s["title"]], s["description"], ", ".join(s["tags"])]
    fields += [" ".join(s["hashtags"]), s["pinned_comment"], s["thumbnail"]["eyebrow"], s["thumbnail"]["headline"], s["thumbnail"]["kicker"]]
    for f in fields:
        assert f in blocks, f"{f[:40]!r} is not a block of its own"
    assert R.copy_block("a ```` b")[0] == "`````text"


@pytest.mark.parametrize(
    "change, report, check",
    [
        ({"headline": "Raja aur Rishi Ki Ek Bahut Lambi Kahani"}, {}, "headline_short"),
        ({"headline": "राजा और ऋषि"}, {}, "headline_hinglish"),
        ({"eyebrow": "Yeh Eyebrow Bahut Zyada Lamba Hai"}, {}, "pills_short"),
        ({"options": [{"t": 0.5}, {"t": 0.9}, {"t": 2.5}]}, {}, "options_to_choose"),
        ({"options": [{"t": 0.5}, {"t": 1.5}]}, {}, "options_to_choose"),
        ({"pick": 4}, {}, "pick_valid"),
        ({}, {"w": 1280, "h": 720}, "cover_shape"),
        ({}, {"px_share": 0.03}, "headline_legible"),
        ({}, {"contrast": 2.1}, "headline_contrast"),
        ({}, {"safe_2_3": False}, "headline_safe_crops"),
        ({}, {"figures": [{"id": "raja", "h": 0.2, "area": 0.05, "face_in": True, "face_clear": True}]}, "subject_big"),
        ({}, {"figures": [{"id": "raja", "h": 0.5, "area": 0.2, "face_in": True, "face_clear": False}]}, "face_clear"),
        ({}, {"face_crown_clear": False}, "face_clear"),
    ],
)
def test_the_thumbnail_gate_refuses(root, change, report, check):
    rel = RELEASE | {"thumbnail": RELEASE["thumbnail"] | change}
    fake_thumbnails(root, rel, **report)
    g = TH.gate_thumbnail(root, SAMPLE, R.Release(**rel), 3.0)
    assert not g.passed and any(f.startswith(check) for f in g.failures()), g.failures()


def test_thumbnail_allows_deliberate_devanagari_override(root):
    rel = RELEASE | {"thumbnail": RELEASE["thumbnail"] | {"headline": "राजा और ऋषि", "allow_devanagari": True}}
    fake_thumbnails(root, rel)
    assert TH.gate_thumbnail(root, SAMPLE, R.Release(**rel), 3.0).passed


def test_a_thumbnail_drawn_from_an_older_plan_is_drawn_again(root):
    rel = RELEASE | {"thumbnail": RELEASE["thumbnail"] | {"headline": "Rishi Ka Aashirwad"}}
    g = TH.gate_thumbnail(root, SAMPLE, R.Release(**rel), 3.0)
    assert any(f.startswith("thumbnails_drawn") for f in g.failures())
    with pytest.raises(R.ReleaseError, match="thumbnails_drawn"):
        (root / "episodes" / SAMPLE / R.RELEASE_FILE).write_text(yaml.safe_dump(as_read(root, rel), allow_unicode=True), encoding="utf-8")
        R.build(root, SAMPLE, 3.0)


def test_covers_drawn_before_the_film_was_made_again_are_drawn_again(root):
    r = R.Release(**as_read(root))
    assert TH.gate_thumbnail(root, SAMPLE, r, 3.0).checks["thumbnails_drawn"][0]
    mp4 = root / "build" / SAMPLE / "output" / "sample.mp4"
    mp4.write_bytes(mp4.read_bytes() + b"made again")  # a new render: a redesigned character, a changed set
    assert not TH.gate_thumbnail(root, SAMPLE, r, 3.0).checks["thumbnails_drawn"][0]


def test_a_title_is_never_used_twice(root):
    from sutradhar.documents import load_all

    g = R.gate_release(root, SAMPLE, R.Release(**RELEASE), load_all(root / "episodes" / SAMPLE), 3.0, [RELEASE["title"].upper()])
    assert any(f.startswith("title_unique") for f in g.failures())


def test_nothing_is_uploaded_before_the_owner_has_approved_the_film(packaged, google):
    turn_on(packaged)
    led = Ledger.load(packaged)
    led.video(SAMPLE).approved_at = ""
    led.save()
    with pytest.raises(PB.PublishError, match="the owner has not approved"):
        PB.publish(packaged, SAMPLE, yt(packaged))
    assert not google.videos


def test_only_the_reviewed_video_is_packaged(root):
    mp4 = root / "build" / SAMPLE / "output" / "sample.mp4"
    mp4.write_bytes(mp4.read_bytes() + b"x")
    with pytest.raises(R.ReleaseError, match="changed since it was reviewed"):
        R.build(root, SAMPLE, 3.0)


def test_a_changed_release_file_is_caught(packaged):
    (R.release_dir(packaged, SAMPLE) / "cover.jpg").write_bytes(b"not the cover")
    with pytest.raises(R.ReleaseError, match="cover.jpg"):
        R.verify(packaged, SAMPLE)


# ------------------------------------------------------------------ the YouTube client
def test_tokens_are_refreshed_once_and_never_leak(root, google):
    c = yt(root)
    assert c.my_channel()["id"] == "UCmine"
    c.my_channel()
    assert sum(1 for _, p in google.calls if p == "/token") == 1
    google.token_error = "invalid_grant"
    with pytest.raises(AuthError, match="youtube auth"):
        yt(root).token()


def test_missing_credentials_name_the_setting(root):
    with pytest.raises(AuthError, match="YOUTUBE_REFRESH_TOKEN"):
        YouTube("cid", "secret", "")


def test_errors_say_what_went_wrong_without_secrets(root):
    c = yt(root)
    c._token = "at-secret-1"
    body = json.dumps({"error": {"message": "bad at-secret-1 refresh-secret-1", "errors": [{"reason": "invalidTitle"}]}}).encode()
    with pytest.raises(YouTubeError) as e:
        c._raise(net.Response(400, body), "videos.insert")
    assert "invalidTitle" in str(e.value) and "secret" not in str(e.value)
    quota = json.dumps({"error": {"errors": [{"reason": "uploadLimitExceeded"}]}}).encode()
    with pytest.raises(QuotaError):
        c._raise(net.Response(400, quota), "videos.insert")


# ------------------------------------------------------------------ publishing
def test_plan_runs_offline_without_network(packaged, monkeypatch):
    def no_network(*a, **k):
        raise AssertionError("publish plan must not reach the network")

    monkeypatch.setattr(net, "transport", no_network)
    p = PB.plan(packaged, SAMPLE, at=AT)
    assert p["publish_at"] == SLOT and p["made_for_kids"] is False and p["mode"] == "off"
    assert p["privacy"].startswith("private") and p["marker"].startswith("sutradhar-r")


def test_publishing_refuses_unless_it_is_on_and_the_channel_is_pinned(packaged, google):
    with pytest.raises(PB.PublishError, match="off"):
        PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    turn_on(packaged, channel="UCsomeoneelse")
    with pytest.raises(PB.PublishError, match="UCsomeoneelse"):
        PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert not google.videos


def test_a_film_is_uploaded_private_and_scheduled_for_the_slot(packaged, google):
    turn_on(packaged)
    rec = PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert rec["status"] == "scheduled" and rec["publish_at"] == SLOT and len(google.videos) == 1
    vid = rec["id"]
    item = google.videos[vid]
    assert item["status"]["privacyStatus"] == "private" and item["status"]["publishAt"] == SLOT
    assert item["status"]["selfDeclaredMadeForKids"] is False
    sent = google.sessions["s1"]["got"]
    assert sent == (R.release_dir(packaged, SAMPLE) / "video.mp4").read_bytes()
    assert google.chunks > 2  # several 256 KiB chunks
    led = Ledger.load(packaged)
    v = led.video(SAMPLE)
    assert v.status == "scheduled" and v.youtube["id"] == vid and v.youtube["thumbnail"] == "set"
    assert vid in google.playlists[led.control.playlists[SHELF["id"]]]["items"] and not google.playlists["PLold"]["items"]
    assert [h["status"] for h in v.history][-3:] == ["uploading", "uploaded", "scheduled"]
    assert not (R.release_dir(packaged, SAMPLE) / PB.SESSION_FILE).exists()
    # publishing again changes nothing on the channel
    PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert len(google.videos) == 1 and len(google.playlists[led.control.playlists[SHELF["id"]]]["items"]) == 1


def test_a_run_killed_mid_upload_resumes_the_same_session(packaged, google):
    turn_on(packaged)
    google.die_after_chunks = 2
    with pytest.raises(KeyboardInterrupt):
        PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert Ledger.load(packaged).video(SAMPLE).status == "uploading" and not google.videos
    rec = PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert rec["status"] == "scheduled" and len(google.videos) == 1 and len(google.sessions) == 1


def test_a_dropped_connection_carries_on_from_where_the_session_stands(packaged, google):
    turn_on(packaged)
    google.drop_chunks = {2}
    rec = PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert rec["status"] == "scheduled" and len(google.videos) == 1


def test_a_run_killed_after_the_upload_finds_it_again_by_its_marker(packaged, google):
    turn_on(packaged)

    def killed(video):
        raise KeyboardInterrupt("killed before the ledger heard back")

    google.after_upload = killed
    with pytest.raises(KeyboardInterrupt):
        PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    google.after_upload = None
    (R.release_dir(packaged, SAMPLE) / PB.SESSION_FILE).unlink()  # even with the session gone
    assert Ledger.load(packaged).video(SAMPLE).status == "uploading" and len(google.videos) == 1
    rec = PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert rec["status"] == "scheduled" and len(google.videos) == 1 and rec["id"] == next(iter(google.videos))


def test_a_film_with_no_playlist_is_not_uploaded(packaged, google):
    turn_on(packaged)
    led = Ledger.load(packaged)
    led.roadmap.queue = []
    led.save()
    with pytest.raises(PB.PublishError, match="no playlist"):
        PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert not google.videos and len(google.playlists) == 1


def test_a_refused_thumbnail_keeps_the_film_from_counting_as_scheduled(packaged, google):
    turn_on(packaged)
    google.thumbnail_status = 403
    with pytest.raises(PB.PublishError, match="custom thumbnail not set"):
        PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert Ledger.load(packaged).video(SAMPLE).status == "uploaded"
    google.thumbnail_status = 200  # the channel is verified; publishing again finishes without a second upload
    rec = PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert rec["status"] == "scheduled" and len(google.videos) == 1


def test_the_thumbnail_is_set_only_once_youtube_has_processed_the_short(packaged, google):
    turn_on(packaged)
    google.reads_to_process = 2
    PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert google.thumbnails == [(next(iter(google.videos)), "processed")]


def test_a_film_still_processing_is_not_finished_or_called_scheduled(packaged, google):
    turn_on(packaged)
    google.reads_to_process = 99
    with pytest.raises(PB.PublishError, match="still processing"):
        PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None, wait_processing=False)
    assert not google.thumbnails and not google.captions and Ledger.load(packaged).video(SAMPLE).status == "uploaded"


def test_the_captions_are_uploaded_once_as_a_published_track(packaged, google):
    turn_on(packaged)
    rec = PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    tracks = google.captions[rec["id"]]
    assert [t["snippet"]["language"] for t in tracks] == ["hi"] and rec["captions"] == "uploaded"
    v = Ledger.load(packaged).video(SAMPLE)
    v.youtube.pop("captions_id")  # even when the ledger forgot, the track on the video counts
    PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert len(google.captions[rec["id"]]) == 1


def test_captions_refused_for_a_missing_permission_say_how_to_sign_in_again(packaged, google):
    turn_on(packaged)
    google.caption_status = 403
    with pytest.raises(PB.PublishError, match="youtube auth"):
        PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert Ledger.load(packaged).video(SAMPLE).status == "uploaded"


def ours(google):
    """The playlists made for the roadmap (the channel's old one apart)."""
    return {k: p for k, p in google.playlists.items() if k != "PLold"}


def test_the_films_own_playlist_is_made_with_its_first_film(packaged, google):
    assert PB.plan(packaged, SAMPLE, at=AT)["playlist"].startswith(SHELF["title"] + " (made on YouTube")
    vid = published(packaged)
    [(pid, pl)] = ours(google).items()
    assert (pl["title"], pl["description"], pl["items"]) == (SHELF["title"], SHELF["about"], [vid])
    led = Ledger.load(packaged)
    assert led.control.playlists == {"kings": pid} and led.video(SAMPLE).youtube["playlist"] == "kings"


def test_a_film_goes_in_before_the_films_that_come_later_in_the_story(packaged, google):
    led = Ledger.load(packaged)
    for story, at in (("early", 10), ("late", 30)):
        led.claim(SAMPLE_STORY.model_copy(update={"id": story}), story, by="t")
        led.progress(story, "verified", "x").youtube = {"id": f"v-{story}", "playlist": "kings"}
        led.roadmap.queue.append(Entry(story=story, playlist="kings", place=at))
        on_channel(google, f"v-{story}", story)
    led.control.playlists = {"kings": "PLk"}
    led.save()
    google.playlists["PLk"] = google.playlist(SHELF["title"]) | {"items": ["v-early", "byhand", "v-late"]}
    vid = published(packaged)
    assert google.playlists["PLk"]["items"] == ["v-early", "byhand", vid, "v-late"] and len(ours(google)) == 1


@pytest.mark.parametrize("step", ["/playlists?", "/playlistItems?", "/captions?", "/thumbnails/"])
def test_a_connection_lost_half_way_leaves_one_upload_one_playlist_and_one_place(packaged, google, step):
    google.fail_once = step
    with pytest.raises(KeyboardInterrupt):
        published(packaged)
    vid = published(packaged)
    [pl] = ours(google).values()
    assert len(google.videos) == 1 and pl["items"] == [vid] and len(google.captions[vid]) == 1


def test_a_new_playlist_not_yet_readable_is_waited_for_never_made_twice(packaged, google):
    google.new_playlist_lag = 2
    vid = published(packaged)
    assert [p["items"] for p in ours(google).values()] == [[vid]]


def test_a_film_taken_out_of_its_playlist_by_hand_is_noticed_and_can_be_put_back(packaged, google):
    vid = published(packaged)
    [pl] = ours(google).values()
    pl["items"].clear()
    rep = PB.sync(packaged, yt(packaged), at=AT)
    assert "no longer in playlist" in rep["changes"][0] and "youtube place sample" in rep["problems"][0]
    assert "playlist" not in Ledger.load(packaged).video(SAMPLE).youtube
    assert PB.sync(packaged, yt(packaged), at=AT)["changes"] == [], "recorded once"
    assert PB.place(packaged, SAMPLE, yt(packaged))["problems"] == [] and pl["items"] == [vid]
    assert PB.sync(packaged, yt(packaged), at=AT)["problems"] == []


def test_a_playlist_deleted_by_hand_is_forgotten_and_made_again(packaged, google):
    vid = published(packaged)
    del google.playlists[next(iter(ours(google)))]
    assert any("no longer on the channel" in c for c in PB.sync(packaged, yt(packaged), at=AT)["changes"])
    assert Ledger.load(packaged).control.playlists == {}
    PB.place(packaged, SAMPLE, yt(packaged))
    assert [p["items"] for p in ours(google).values()] == [[vid]]


def test_hiding_shows_first_then_makes_private_and_reads_back(packaged, google):
    on_channel(google, "old1", "An old film", embeddable=True, license="youtube", selfDeclaredMadeForKids=False)
    google.videos["old1"]["snippet"]["channelId"] = "UCmine"
    c = yt(packaged)
    rep = PB.hide(c, ["PLold", "old1"])
    assert not rep["hidden"] and [(r["kind"], r["was"]) for r in rep["items"]] == [("playlist", "public"), ("video", "public")]
    assert google.playlists["PLold"]["privacy"] == "public" and google.videos["old1"]["status"]["privacyStatus"] == "public"
    rep = PB.hide(c, ["PLold", "old1"], yes=True)
    assert rep["hidden"] and {r["now"] for r in rep["items"]} == {"private"}
    old = google.playlists["PLold"]
    assert (old["title"], old["description"], old["privacy"]) == ("Sutradhar: Kathayein", "Old films", "private")
    st = google.videos["old1"]["status"]
    assert st["embeddable"] is True and st["license"] == "youtube" and st["selfDeclaredMadeForKids"] is False


def test_hiding_a_scheduled_film_takes_its_date_off(packaged, google):
    vid = published(packaged)
    google.videos[vid]["snippet"]["channelId"] = "UCmine"
    assert PB.hide(yt(packaged), [vid], yes=True)["hidden"] and "publishAt" not in google.videos[vid]["status"]


def test_hiding_changes_nothing_when_one_id_is_not_on_the_channel(packaged, google):
    on_channel(google, "theirs", "Someone else's")
    google.videos["theirs"]["snippet"]["channelId"] = "UCother"
    for other in ("theirs", "nosuch"):
        with pytest.raises(PB.PublishError, match="not on this channel"):
            PB.hide(yt(packaged), ["PLold", other], yes=True)
    assert google.playlists["PLold"]["privacy"] == "public"


def test_verify_reads_back_every_field_that_was_sent(packaged, google):
    turn_on(packaged)
    rec = PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert PB.check_upload(packaged, SAMPLE, yt(packaged)) == []
    sn = google.videos[rec["id"]]["snippet"]
    sn["description"], sn["tags"] = "changed in Studio", sn["tags"][:1]
    google.captions[rec["id"]].clear()
    google.playlists[Ledger.load(packaged).control.playlists[rec["playlist"]]]["items"].clear()
    bad = " | ".join(PB.check_upload(packaged, SAMPLE, yt(packaged)))
    assert "description differs" in bad and "tags differ" in bad and "caption track" in bad and "not in playlist" in bad


def test_an_upload_that_reads_back_wrong_is_not_called_scheduled(packaged, google):
    turn_on(packaged)

    def public_now(video):
        video["status"]["privacyStatus"] = "public"

    google.after_upload = public_now
    with pytest.raises(PB.PublishError, match="privacy is 'public'"):
        PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert Ledger.load(packaged).video(SAMPLE).status == "uploaded"


def test_a_used_up_quota_stops_before_any_upload(packaged, google):
    turn_on(packaged)
    google.quota = True
    with pytest.raises(QuotaError):
        PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    assert not google.videos


def test_two_films_get_two_days(packaged, google):
    turn_on(packaged)
    PB.publish(packaged, SAMPLE, yt(packaged), at=AT, log=lambda m: None)
    led = Ledger.load(packaged)
    assert PB.taken(led, "other") == [SLOT]
    assert S.next_slot("18:30", "Asia/Kolkata", PB.taken(led, "other"), 90, AT) == "2026-12-13T13:00:00Z"


def published(root):
    """The sample film uploaded and scheduled; returns its YouTube id."""
    turn_on(root)
    return PB.publish(root, SAMPLE, yt(root), at=AT, log=lambda m: None)["id"]


def on_channel(google, vid, title, privacy="public", **status):
    """A video on the channel that no film in the ledger made."""
    google.videos[vid] = {"id": vid, "snippet": {"title": title, "tags": status.pop("tags", [])}, "status": {"privacyStatus": privacy, **status}}
    google.uploads.insert(0, vid)


def test_sync_follows_the_channel(packaged, google):
    vid = published(packaged)
    google.videos[vid]["status"]["privacyStatus"] = "public"
    on_channel(google, "stray", "Stray", "private", tags=["sutradhar-r000000000000"])
    rep = PB.sync(packaged, yt(packaged), at=AT)
    assert rep["changes"] == ["sample: scheduled -> verified (public on the channel)"] and rep["untracked_uploads"] == ["stray"]
    assert Ledger.load(packaged).video(SAMPLE).status == "verified"
    del google.videos[vid]
    PB.sync(packaged, yt(packaged), at=AT)
    v = Ledger.load(packaged).video(SAMPLE)
    assert v.status == "withdrawn" and v.youtube["privacy"] == "deleted" and "publish_at" not in v.youtube


@pytest.mark.parametrize("was", ["scheduled", "public"])
def test_sync_sees_a_film_made_private_with_no_date_and_frees_its_slot(packaged, google, was):
    vid = published(packaged)
    if was == "public":
        google.videos[vid]["status"].update(privacyStatus="public")
        PB.sync(packaged, yt(packaged), at=AT)
    google.videos[vid]["status"].update(privacyStatus="private")
    google.videos[vid]["status"].pop("publishAt")
    rep = PB.sync(packaged, yt(packaged), at=AT)
    assert len(rep["changes"]) == 1 and "withdrawn (private on the channel, with no date)" in rep["changes"][0]
    led = Ledger.load(packaged)
    v = led.video(SAMPLE)
    assert v.status == "withdrawn" and v.youtube["privacy"] == "private" and v.youtube["id"] == vid
    assert PB.taken(led, "other") == [] and led.live_video_for(v.story_id) is None


def test_a_second_sync_changes_nothing(packaged, google):
    vid = published(packaged)
    google.videos[vid]["status"].pop("publishAt")
    on_channel(google, "byhand", "Savitri aur Yamraj")
    assert PB.sync(packaged, yt(packaged), at=AT)["changes"]
    before = {p.name: p.read_bytes() for p in (packaged / "ledger").iterdir()}
    assert PB.sync(packaged, yt(packaged), at=AT)["changes"] == []
    assert {p.name: p.read_bytes() for p in (packaged / "ledger").iterdir()} == before


def test_sync_follows_a_date_moved_or_given_back_in_studio(packaged, google):
    vid = published(packaged)
    st = google.videos[vid]["status"]
    st["publishAt"] = "2026-12-20T13:00:00Z"
    assert "2026-12-20" in PB.sync(packaged, yt(packaged), at=AT)["changes"][0]
    assert Ledger.load(packaged).video(SAMPLE).youtube["publish_at"] == "2026-12-20T13:00:00Z"
    st.pop("publishAt")
    PB.sync(packaged, yt(packaged), at=AT)
    st["publishAt"] = "2026-12-21T13:00:00Z"
    PB.sync(packaged, yt(packaged), at=AT)
    v = Ledger.load(packaged).video(SAMPLE)
    assert v.status == "scheduled" and v.youtube["publish_at"] == "2026-12-21T13:00:00Z"


def test_a_scheduled_film_is_moved_on_the_channel_and_read_back(packaged, google):
    vid = published(packaged)
    before = dict(google.videos[vid]["status"])
    shown = PB.move(packaged, SAMPLE, "2026-12-21", yt(packaged), at=AT)
    assert not shown["moved"] and google.videos[vid]["status"] == before
    rep = PB.move(packaged, SAMPLE, "2026-12-21", yt(packaged), yes=True, at=AT)
    assert rep["moved"] and rep["problems"] == []
    st = google.videos[vid]["status"]
    assert st["publishAt"] == "2026-12-21T13:00:00Z" and st["privacyStatus"] == "private"
    assert st["containsSyntheticMedia"] == before["containsSyntheticMedia"] and st["selfDeclaredMadeForKids"] == before["selfDeclaredMadeForKids"]
    v = Ledger.load(packaged).video(SAMPLE)
    assert v.status == "scheduled" and v.youtube["publish_at"] == "2026-12-21T13:00:00Z"
    assert PB.sync(packaged, yt(packaged), at=AT)["changes"] == []


def test_a_film_not_uploaded_yet_keeps_the_day_it_was_given_until_that_day_has_gone(packaged):
    PB.move(packaged, SAMPLE, "2026-12-21", None, yes=True, at=AT)
    assert PB.plan(packaged, SAMPLE, at=AT)["publish_at"] == "2026-12-21T13:00:00Z"
    assert PB.plan(packaged, SAMPLE, at=datetime(2026, 12, 22, 3, tzinfo=UTC))["publish_at"] == "2026-12-22T13:00:00Z"


def test_a_film_is_not_moved_to_a_day_that_is_taken_or_gone(packaged, monkeypatch):
    with pytest.raises(PB.PublishError, match="not free"):
        PB.move(packaged, SAMPLE, "2020-01-01", None, yes=True, at=AT)
    monkeypatch.setattr(PB, "taken", lambda led, slug: ["2026-12-21T13:00:00Z"])
    with pytest.raises(PB.PublishError, match="not free"):
        PB.move(packaged, SAMPLE, "2026-12-21", None, yes=True, at=AT)


def test_sync_reports_a_date_that_passed_with_the_film_still_private(packaged, google):
    published(packaged)
    rep = PB.sync(packaged, yt(packaged), at=datetime(2026, 12, 14, tzinfo=UTC))
    assert rep["changes"] == [] and "still private" in rep["problems"][0]


def test_an_old_upload_going_public_beside_its_remake_is_reported_not_recorded(packaged, google):
    vid = published(packaged)
    google.videos[vid]["status"].pop("publishAt")
    PB.sync(packaged, yt(packaged), at=AT)
    led = Ledger.load(packaged)
    led.claim(led.video(SAMPLE).story, "sample-2", by="t")
    led.save()
    google.videos[vid]["status"]["privacyStatus"] = "public"
    rep = PB.sync(packaged, yt(packaged), at=AT)
    assert "sample-2" in rep["problems"][0] and Ledger.load(packaged).video(SAMPLE).status == "withdrawn"


def test_every_upload_on_the_channel_is_read_not_the_newest_fifty(packaged, google):
    for i in range(120):
        on_channel(google, f"old{i}", f"Old {i}", tags=["sutradhar-r00000000000a"] if i == 0 else [])
    vid = published(packaged)
    c = yt(packaged)
    assert len(c.uploads("UU")) == 121 and c.find_by_tag("UU", "sutradhar-r00000000000a")["id"] == "old0"
    assert [v["id"] for v in c.videos([vid, *(f"old{i}" for i in range(120))])] == [vid, *(f"old{i}" for i in range(120))]
    rep = PB.sync(packaged, c, at=AT)
    assert rep["untracked_uploads"] == ["old0"] and rep["public_videos"] == 120


def test_sync_notes_the_public_videos_no_film_in_the_ledger_made(packaged, google):
    vid = published(packaged)
    google.videos[vid]["status"]["privacyStatus"] = "public"
    on_channel(google, "byhand", "Savitri aur Yamraj")
    on_channel(google, "hidden", "Not public", "private")
    PB.sync(packaged, yt(packaged), at=AT)
    assert [(c.id, c.title) for c in Ledger.load(packaged).channel] == [("byhand", "Savitri aur Yamraj")]


def test_a_film_made_again_uploads_a_new_video_and_keeps_the_record_of_the_old(packaged, google):
    old = published(packaged)
    google.videos[old]["status"].pop("publishAt")
    PB.sync(packaged, yt(packaged), at=AT)
    led = Ledger.load(packaged)
    v = led.claim(led.video(SAMPLE).story, SAMPLE, by="t")
    assert "id" not in v.youtube and [e["id"] for e in v.earlier] == [old] and not v.sha256
    led.save()
    assert PB.sync(packaged, yt(packaged), at=AT)["changes"] == []


# ------------------------------------------------------------------ sign-in
def test_the_sign_in_link_asks_for_offline_access_with_pkce():
    verifier, challenge = A.pkce()
    assert 43 <= len(verifier) <= 128 and "=" not in challenge
    q = urllib.parse.parse_qs(urllib.parse.urlparse(A.consent_url("cid", "http://127.0.0.1:5/", "st", challenge)).query)
    assert q["access_type"] == ["offline"] and q["prompt"] == ["consent"] and q["code_challenge_method"] == ["S256"]
    assert set(q["scope"][0].split()) == {
        "https://www.googleapis.com/auth/youtube.upload",
        "https://www.googleapis.com/auth/youtube",
        "https://www.googleapis.com/auth/youtube.force-ssl",
    }


def test_the_sign_in_needs_every_permission(monkeypatch):
    def answer(scope):
        def t(method, url, headers, data, timeout):
            assert b"code_verifier=v" in data
            return net.Response(200, json.dumps({"refresh_token": "r1", "scope": scope}).encode())

        return t

    monkeypatch.setattr(net, "transport", answer(" ".join(A.SCOPES)))
    assert A.exchange("cid", "sec", "code", "v", "http://127.0.0.1:5/") == "r1"
    monkeypatch.setattr(net, "transport", answer(A.SCOPES[0]))
    with pytest.raises(AuthError, match="did not grant"):
        A.exchange("cid", "sec", "code", "v", "http://127.0.0.1:5/")


def scheduling(root, words=""):
    """The run's last stage on this film, as `run <slug>` reaches it."""
    from sutradhar.run import orchestrator as O
    from sutradhar.run.state import load_state

    st = load_state(root / "episodes" / SAMPLE, SAMPLE)
    c = O.Ctx(root, SAMPLE, st, approved=words)
    out = O.STAGE_FUNCS["schedule"](c)
    st.stage("schedule").outputs = out.outputs  # as the run keeps them
    O.save_state(root / "episodes" / SAMPLE, st)
    return out


def test_an_upload_that_fails_keeps_the_yes_and_the_time_it_was_given_for(packaged, google, monkeypatch):
    turn_on(packaged)
    monkeypatch.setattr(YouTube, "from_env", classmethod(lambda cls, root, **k: yt(packaged)))
    slots = iter(["2099-01-05T13:00:00Z", *["2099-01-06T13:00:00Z"] * 9])
    monkeypatch.setattr(PB, "next_slot", lambda *a, **k: next(slots))
    asked = scheduling(packaged)
    assert asked.status == "ask_owner" and asked.show["goes_public"] == "2099-01-05T13:00:00Z"
    google.token_error = "invalid_grant"
    failed = scheduling(packaged, "yes, schedule it")
    assert failed.status == "blocked" and "invalid_grant" in failed.message and not google.videos
    google.token_error = ""
    done = scheduling(packaged)
    assert done.status == "done", (done.message, done.show)
    (v,) = google.videos.values()
    assert v["status"]["publishAt"] == "2099-01-05T13:00:00Z", "the time the owner approved, not the next free one"
