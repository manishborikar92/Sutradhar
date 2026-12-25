"""Publishing: upload a packaged film as a private video scheduled to go public at the
next free daily slot, and keep the ledger in step with the channel.

Never a duplicate: before uploading, the ledger is set to `uploading` and the release's marker
tag goes on the video. A run that dies anywhere after that finds the upload again (by the
ledger's id, by resuming its saved upload session, or by the marker among the channel's
uploads) instead of uploading twice. Nothing is ever made public directly: YouTube turns the
private video public at publishAt, so a film can still be cancelled in YouTube Studio until then.
Every film goes into its playlist, at its place in the story (ledger/roadmap.yaml); the playlist
is found on the channel by its title, or made with its first film.

    packaged -> uploading -> uploaded (id known) -> scheduled (read back and verified)
    scheduled -> published (public on the channel, checked by sync)
"""

from __future__ import annotations

import json
import time
from datetime import UTC, datetime
from pathlib import Path

from ..config import config
from ..ledger import ChannelVideo, Ledger, LedgerError, now
from ..ledger.model import OUT
from ..ledger.roadmap import shelf_line
from .release import release_dir, verify
from .schedule import is_free, next_slot, parse, slot_on
from .youtube import YouTube, YouTubeError

CAPTIONS_FILE = "captions.srt"
SESSION_FILE = "upload_session.json"  # machine-local (build/ is gitignored): the session URL uploads to the channel


class PublishError(RuntimeError):
    pass


def publishing_mode(led: Ledger) -> str:
    return getattr(led.control, "publishing", "off")


def taken(led: Ledger, slug: str) -> list[str]:
    return [v.youtube.get("publish_at", "") for v in led.videos if v.slug != slug and v.status in OUT]


def plan(root: Path, slug: str, *, at: datetime | None = None, slot: str = "") -> dict:
    """What publishing would do, without calling YouTube: the checks that need no network."""
    led = Ledger.load(root)
    v = led.video(slug)
    if v is None:
        raise PublishError(f"no production {slug} in the ledger")
    if v.status not in ("packaged", "uploading", "uploaded", "scheduled"):
        raise PublishError(f"{slug} is {v.status}: only a packaged film is published")
    if led.roadmap.playlist_of(v.story_id) is None:
        raise PublishError(f"{slug} has no playlist: `python -m sutradhar roadmap place {v.story_id}` puts it in one")
    man = verify(root, slug)
    if man["video_sha256"] != v.sha256:
        raise PublishError("the packaged video is not the reviewed one: package it again")
    meta = json.loads((release_dir(root, slug) / "metadata.json").read_text(encoding="utf-8"))
    c = led.control
    cfg = config(root)["publish"]
    given = v.youtube.get("publish_at", "")
    if v.status == "packaged" and given and not is_free(given, c.timezone, taken(led, slug), cfg["lead_minutes"], at):
        given = ""  # the day it was moved to has gone, or another film has it
    slot = given or slot or next_slot(c.publish_slot, c.timezone, taken(led, slug), cfg["lead_minutes"], at)
    return {
        "slug": slug,
        "status": v.status,
        "title": meta["snippet"]["title"],
        "publish_at": slot,
        "privacy": "private until publish_at",
        "made_for_kids": meta["status"]["selfDeclaredMadeForKids"],
        "synthetic_media": meta["status"]["containsSyntheticMedia"],
        "playlist": shelf_line(led, v.story_id),
        "marker": man["marker"],
        "channel_id": c.channel_id,
        "bytes": (release_dir(root, slug) / "video.mp4").stat().st_size,
        "mode": publishing_mode(led),
    }


def publish(root: Path, slug: str, yt: YouTube, *, at: datetime | None = None, log=print, wait_processing: bool = True, slot: str = "") -> dict:
    """Upload (or find again) and schedule one packaged film, for `slot` (the time its owner approved)
    or the next free one; returns its YouTube record."""
    p = plan(root, slug, at=at, slot=slot)
    led = Ledger.load(root)
    if led.control.paused:
        raise PublishError(f"the channel is paused: {led.control.paused_reason}")
    if p["mode"] != "on":
        raise PublishError(f"publishing is {p['mode']} in ledger/control.yaml: nothing is uploaded")
    if not led.video(slug).approved_at:
        raise PublishError(f"the owner has not approved {slug}: `python -m sutradhar run {slug}` shows it to them first")
    if not led.control.channel_id:
        raise PublishError("no channel pinned: run `python -m sutradhar youtube check` once")
    ch = yt.my_channel()
    if ch["id"] != led.control.channel_id:
        raise PublishError(f"signed in to channel {ch['title']!r} ({ch['id']}), but the ledger publishes to {led.control.channel_id}")
    v = led.video(slug)
    rdir = release_dir(root, slug)
    meta = json.loads((rdir / "metadata.json").read_text(encoding="utf-8"))
    meta["status"]["publishAt"] = p["publish_at"]
    video = rdir / "video.mp4"
    size = video.stat().st_size

    vid = v.youtube.get("id", "")
    if not vid:
        vid = _upload(root, led, slug, yt, ch, meta, video, size, p, log)
        led = Ledger.load(root)
        v = led.video(slug)

    cfg = config(root)["publish"]
    item = _wait(yt, vid, cfg["processing_wait_minutes"] if wait_processing else 0, log)
    led = Ledger.load(root)
    v = led.video(slug)
    v.youtube["upload_status"] = item.get("status", {}).get("uploadStatus", "")
    if v.youtube["upload_status"] != "processed":
        led.save()
        raise PublishError(f"YouTube is still processing {vid}: run `python -m sutradhar youtube publish {slug}` again later (it does not upload again)")
    # A custom thumbnail holds only once processing is over; one set before can be dropped for a frame.
    if cfg["thumbnail"] and not v.youtube.get("thumbnail_at"):
        try:
            yt.set_thumbnail(vid, rdir / "cover.jpg")
            v.youtube["thumbnail"], v.youtube["thumbnail_at"] = "set", now()
        except YouTubeError as e:  # custom thumbnails need a verified channel
            v.youtube["thumbnail"] = f"not set: {e}"[:200]
            log(f"      thumbnail not set: {e}")
        led.save()
    if cfg["captions"] and (rdir / CAPTIONS_FILE).exists() and not v.youtube.get("captions_id"):
        _captions(root, yt, vid, rdir / CAPTIONS_FILE, v, log)
        led.save()
    _shelve(led, v, yt)

    problems = check_upload(root, slug, yt, item=item, meta=meta)
    if problems:
        led.save()
        raise PublishError("the upload does not read back as it was sent: " + "; ".join(problems))
    if v.status != "scheduled":
        led.progress(slug, "scheduled", f"private, public at {p['publish_at']}")
    led.save()
    return {"slug": slug, **v.youtube, "status": "scheduled"}


def place(root: Path, slug: str, yt: YouTube) -> dict:
    """Put a film already on the channel into the playlist the roadmap gives it, at its place."""
    led = Ledger.load(root)
    v = led.video(slug)
    if v is None or v.status not in OUT or not v.youtube.get("id"):
        raise PublishError(f"{slug} is not on the channel")
    _shelve(led, v, yt)
    return {"slug": slug, "playlist": v.youtube.get("playlist", ""), "problems": _misplaced(led, v, yt)}


def _shelve(led: Ledger, v, yt: YouTube) -> None:
    """Every step looks before it makes: a repeat after a dropped connection adds nothing twice."""
    vid, p = v.youtube["id"], led.roadmap.playlist_of(v.story_id)
    if p is None:
        raise PublishError(f"{v.slug} has no playlist: `python -m sutradhar roadmap place {v.story_id}` puts it in one")
    pid = led.control.playlists.get(p.id)
    if not pid:
        same = [x["id"] for x in yt.playlists() if x["snippet"]["title"].strip().lower() == p.title.strip().lower()]
        pid = same[0] if same else yt.make_playlist(p.title, p.about)
        led.control.playlists[p.id] = pid
        led.save()
    there = yt.playlist_videos(pid)
    if vid not in there:
        yt.add_to_playlist(pid, vid, led.roadmap.position(v.story_id, _stories(led, there)))
    v.youtube["playlist"] = p.id
    led.save()


def _stories(led: Ledger, videos: list[str]) -> list[str]:
    """The story each video tells, "" for one the ledger does not know."""
    known = {v.youtube["id"]: v.story_id for v in led.videos if v.youtube.get("id")}
    return [known.get(i, "") for i in videos]


def _misplaced(led: Ledger, v, yt: YouTube) -> list[str]:
    """What is wrong with a film's place in its playlist, read back from the channel."""
    p = led.roadmap.playlist_of(v.story_id)
    if p is None:
        return ["no playlist on the roadmap"]
    pid = led.control.playlists.get(p.id)
    there = yt.playlist_videos(pid) if pid else []
    if v.youtube["id"] not in there:
        return [f"not in playlist {p.title!r}"]
    return [] if led.roadmap.in_order(p.id, _stories(led, there)) else [f"playlist {p.title!r} is not in the story's order"]


def _captions(root: Path, yt: YouTube, vid: str, srt: Path, v, log) -> None:
    """Upload the release's captions once: a track already on the video in the audio language counts."""
    lang = config(root)["channel"]["audio_language"]
    try:
        have = [c for c in yt.captions(vid) if c.get("snippet", {}).get("language") == lang and c["snippet"].get("trackKind") != "asr"]
        v.youtube["captions_id"] = have[0]["id"] if have else yt.insert_caption(vid, srt, lang, config(root)["publish"]["captions_name"])
        v.youtube["captions"] = "uploaded"
    except YouTubeError as e:  # most often a sign-in made before captions needed youtube.force-ssl
        v.youtube["captions"] = f"not uploaded: {e}"[:200]
        log(f"      captions not uploaded: {e}")


def check_upload(root: Path, slug: str, yt: YouTube, *, item: dict | None = None, meta: dict | None = None) -> list[str]:
    """Check scheduled settings, text, caption language and playlist membership.
    Thumbnail confirmation uses the local upload receipt. Reads only."""
    led = Ledger.load(root)
    v = led.video(slug)
    vid = (v.youtube or {}).get("id", "") if v else ""
    if not vid:
        return [f"{slug} has no YouTube id in the ledger"]
    if meta is None:
        meta = json.loads((release_dir(root, slug) / "metadata.json").read_text(encoding="utf-8"))
        meta["status"]["publishAt"] = v.youtube.get("publish_at")
    if item is None:
        items = yt.videos([vid])
        if not items:
            return [f"video {vid} is not on the channel"]
        item = items[0]
    bad = check_scheduled(item, meta)
    cfg, rdir = config(root)["publish"], release_dir(root, slug)
    if cfg["thumbnail"] and not v.youtube.get("thumbnail_at"):
        bad.append(f"custom thumbnail {v.youtube.get('thumbnail') or 'never set'} after processing")
    if cfg["captions"] and (rdir / CAPTIONS_FILE).exists():
        lang = config(root)["channel"]["audio_language"]
        try:
            tracks = [c for c in yt.captions(vid) if c.get("snippet", {}).get("language") == lang and c["snippet"].get("trackKind") != "asr"]
            if not tracks:
                bad.append(f"no {lang} caption track ({v.youtube.get('captions') or 'never uploaded'})")
        except YouTubeError as e:
            bad.append(f"captions not checked: {e}")
    bad += _misplaced(led, v, yt)
    return bad


def _upload(root: Path, led: Ledger, slug: str, yt: YouTube, ch: dict, meta: dict, video: Path, size: int, p: dict, log) -> str:
    v = led.video(slug)
    sess_file = release_dir(root, slug) / SESSION_FILE
    found = yt.find_by_tag(ch["uploads"], p["marker"]) if v.status == "uploading" else None
    up = None
    if found is not None:
        log(f"      found the earlier upload {found['id']} by its marker; not uploading again")
        vid, pub = found["id"], found.get("status", {}).get("publishAt", p["publish_at"])
    else:
        if v.status != "uploading":
            v.youtube = {**v.youtube, "marker": p["marker"], "publish_at": p["publish_at"], "channel_id": ch["id"]}
            led.progress(slug, "uploading", f"upload started for {p['publish_at']}")
            led.save()
        sess = json.loads(sess_file.read_text(encoding="utf-8")) if sess_file.exists() else {}
        offset = None
        if sess.get("size") == size and sess.get("session"):
            where = yt.upload_offset(sess["session"], size)
            if isinstance(where, int):
                offset = where
                log(f"      resuming the upload at {offset} of {size} bytes")
            elif where is not None:
                up = where
        if up is None:
            if offset is None:
                session = yt.start_upload(meta, size)
                sess_file.write_text(json.dumps({"session": session, "size": size, "at": now()}), encoding="utf-8")
                offset, sess = 0, {"session": session}
            cfg = config(root)["publish"]
            chunk = int(cfg["chunk_mb"] * 1024 * 1024)
            up = yt.send(sess["session"], video, offset, chunk, progress=lambda o, n: log(f"      uploaded {o * 100 // n}%"), tries=cfg["max_retries"])
        vid, pub = up.id, p["publish_at"]
    sess_file.unlink(missing_ok=True)
    led = Ledger.load(root)
    v = led.video(slug)
    v.youtube = {**v.youtube, "id": vid, "url": f"https://youtu.be/{vid}", "privacy": "private", "publish_at": pub, "uploaded_at": now()}
    led.progress(slug, "uploaded", f"YouTube id {vid}")
    led.save()
    return vid


def _wait(yt: YouTube, vid: str, minutes: float, log) -> dict:
    """Read the video back, waiting (up to `minutes`) for YouTube to finish processing it."""
    deadline = time.monotonic() + minutes * 60
    while True:
        items = yt.videos([vid])
        if not items:
            raise PublishError(f"video {vid} is not on the channel")
        item = items[0]
        st = item.get("status", {}).get("uploadStatus", "")
        if st in ("rejected", "failed", "deleted"):
            why = item.get("status", {}).get("rejectionReason") or item.get("status", {}).get("failureReason") or st
            raise PublishError(f"YouTube {st} the upload: {why}")
        if st == "processed" or time.monotonic() >= deadline:
            return item
        log("      waiting for YouTube to process the video")
        yt.sleep(30)


def check_scheduled(item: dict, meta: dict) -> list[str]:
    """What the channel says must match what was sent: private, the slot, not for kids, the title."""
    st, sn = item.get("status", {}), item.get("snippet", {})
    bad = []
    if st.get("privacyStatus") != "private":
        bad.append(f"privacy is {st.get('privacyStatus')!r}, not private")
    want = meta["status"]["publishAt"]
    if not st.get("publishAt") or parse(st["publishAt"]) != parse(want):
        bad.append(f"publishAt is {st.get('publishAt')!r}, want {want}")
    if st.get("madeForKids") is True or st.get("selfDeclaredMadeForKids") is True:
        bad.append("marked made for kids")
    want_sn = meta["snippet"]
    if sn.get("title") and sn["title"] != want_sn["title"]:
        bad.append("the title differs from the release")
    if "description" in sn and sn["description"] != want_sn.get("description", ""):
        bad.append("the description differs from the release")
    if "tags" in want_sn and set(sn.get("tags") or []) != set(want_sn["tags"]):
        bad.append(f"the tags differ from the release (missing {sorted(set(want_sn['tags']) - set(sn.get('tags') or []))})")
    for k in ("categoryId", "defaultLanguage", "defaultAudioLanguage"):
        if k in want_sn and k in sn and sn[k] != want_sn[k]:
            bad.append(f"{k} is {sn[k]!r}, want {want_sn[k]!r}")
    return bad


def sync(root: Path, yt: YouTube, *, at: datetime | None = None) -> dict:
    """Bring the ledger in step with the channel, which is the truth of what is out; nothing on
    the channel is changed. Every film with a video is looked at, whatever the ledger calls it:

        public                        published, or verified once processed
        private with a date           scheduled, at the channel's own date
        private with no date, or gone withdrawn: its slot is free and its story can be made again

    A playlist deleted by hand, or a film taken out of one, is taken out of the records too.
    Reported, never settled here: a film missing from a playlist the roadmap gives it, or a playlist
    out of the story's order (`youtube place` mends the first), a date that passed with the film still private, an old upload
    that came back beside its remake, and uploads with a Sutradhar tag the ledger does not know.
    The public videos no film here made are kept in ledger/channel.yaml, for the duplicate check."""
    led = Ledger.load(root)
    ch = yt.my_channel()
    if led.control.channel_id and ch["id"] != led.control.channel_id:
        raise PublishError(f"signed in to {ch['id']}, but the ledger publishes to {led.control.channel_id}")
    on = {i["id"]: i for i in yt.videos(yt.uploads(ch["uploads"]), part="snippet,status")}
    tracked = [v for v in led.videos if v.youtube.get("id")]
    missing = [v.youtube["id"] for v in tracked if v.youtube["id"] not in on]
    on |= {i["id"]: i for i in yt.videos(missing, part="snippet,status")}  # a new upload can reach the uploads list late
    now_, changes, problems = at or datetime.now(UTC), [], []
    for v in tracked:
        _follow(led, v, on.get(v.youtube["id"]), now_, changes, problems)
    _follow_playlists(led, yt, changes, problems)
    problems += [f"roadmap: {p}" for p in led.roadmap.problems()]
    known = {v.youtube.get("marker") for v in led.videos}
    ours = {v.youtube["id"] for v in tracked} | {e.get("id") for v in led.videos for e in v.earlier}
    ours |= {j.other.removeprefix("youtube:") for j in led.judgments if j.kind == "removed"}
    markers = {i: [t for t in it.get("snippet", {}).get("tags") or [] if t.startswith("sutradhar-r")] for i, it in on.items() if i not in ours}
    untracked = [i for i, mk in markers.items() if mk and mk[0] not in known]
    public = [i for i, it in on.items() if i not in ours and it.get("status", {}).get("privacyStatus") == "public"]
    led.channel = [ChannelVideo(id=i, title=on[i]["snippet"].get("title", "")) for i in sorted(public)]
    try:
        led.save()
    except LedgerError as e:
        raise PublishError(str(e)) from e
    return {"channel": ch["title"], "changes": changes, "problems": problems, "untracked_uploads": untracked, "public_videos": len(public)}


def _follow(led: Ledger, v, item: dict | None, now_: datetime, changes: list[str], problems: list[str]) -> None:
    """Record what the channel says of one film."""
    st = (item or {}).get("status", {})
    privacy, date = st.get("privacyStatus", "") if item else "deleted", st.get("publishAt")
    if privacy == "public":
        want, why = ("verified" if st.get("uploadStatus") == "processed" else "published"), "public on the channel"
    elif privacy == "private" and date:
        want, why = "scheduled", f"private on the channel until {date}"
        if parse(date) < now_:
            problems.append(f"{v.slug}: past its publish time ({date}) but still private: check YouTube Studio")
        if v.status in ("uploading", "uploaded"):  # publishing has not finished checking it
            want = v.status
    else:
        want, why = "withdrawn", "deleted from the channel" if item is None else f"{privacy} on the channel, with no date"
    if want != "withdrawn" and v.status not in OUT:
        other = led.live_video_for(v.story_id)
        if other is not None and other is not v:
            problems.append(f"{v.slug}: its old upload is {privacy} again, but {other.slug} is the same story made again: make one of them private")
            return
    was = v.youtube.get("publish_at", "")
    if want == "withdrawn":
        v.youtube.pop("publish_at", None)
    elif date and (not was or parse(was) != parse(date)):
        v.youtube["publish_at"] = date
        if v.status == want:
            changes.append(f"{v.slug}: its date is {date}, not {was}")
    v.youtube["privacy"] = privacy
    if v.status != want:
        changes.append(f"{v.slug}: {v.status} -> {want} ({why})")
        led.progress(v.slug, want, why)


def _follow_playlists(led: Ledger, yt: YouTube, changes: list[str], problems: list[str]) -> None:
    """Record which playlists stand and which films are in them; say what is out of place."""
    out = [v for v in led.videos if v.status in OUT and v.youtube.get("id")]
    if not led.control.playlists and not out:
        return
    live = {p["id"] for p in yt.playlists()}
    for s, pid in list(led.control.playlists.items()):
        if pid not in live:
            del led.control.playlists[s]
            changes.append(f"playlist {s}: no longer on the channel")
    there = {s: yt.playlist_videos(pid) for s, pid in led.control.playlists.items()}
    titles = {p.id: p.title for p in led.roadmap.playlists}
    for v in out:
        mine, p = v.youtube.get("playlist", ""), led.roadmap.playlist_of(v.story_id)
        if mine and v.youtube["id"] not in there.get(mine, []):
            del v.youtube["playlist"]
            changes.append(f"{v.slug}: no longer in playlist {titles.get(mine, mine)!r}")
        if p is None:
            continue
        if v.youtube["id"] in there.get(p.id, []):
            v.youtube["playlist"] = p.id
        elif v.status not in ("uploading", "uploaded"):
            problems.append(f"{v.slug}: not in playlist {p.title!r}: `python -m sutradhar youtube place {v.slug}` puts it there")
    for s, videos in there.items():
        if not led.roadmap.in_order(s, _stories(led, videos)):
            problems.append(f"playlist {titles.get(s, s)!r} is not in the story's order")


def move(root: Path, slug: str, day: str, yt: YouTube | None, *, yes: bool = False, at: datetime | None = None) -> dict:
    """Give a film another day (YYYY-MM-DD) at the channel's slot: one waiting for its upload in the
    ledger, one already scheduled on YouTube too, read back. Without `yes`, only say what would change."""
    led = Ledger.load(root)
    v, c = led.video(slug), led.control
    if v is None:
        raise PublishError(f"no production {slug} in the ledger")
    if v.status not in ("packaged", "scheduled"):
        raise PublishError(f"{slug} is {v.status}: only a packaged or scheduled film is moved")
    to = slot_on(day, c.publish_slot, c.timezone)
    if not is_free(to, c.timezone, taken(led, slug), config(root)["publish"]["lead_minutes"], at):
        raise PublishError(f"{day} is not free: another film has it, or it is too close; nothing was changed")
    was = v.youtube.get("publish_at", "")
    rep = {"slug": slug, "was": was or "not set", "to": to, "moved": False, "problems": []}
    if not yes:
        return rep | {"next": "nothing changed yet: run it again with --yes"}
    if v.status == "scheduled":
        vid, ch = v.youtube["id"], yt.my_channel()
        if ch["id"] != c.channel_id:
            raise PublishError(f"signed in to {ch['id']}, but the ledger publishes to {c.channel_id}")
        found = yt.videos([vid])
        st = found[0]["status"] if found else {}
        if st.get("privacyStatus") != "private" or not st.get("publishAt"):
            raise PublishError(f"{vid} is not a private video with a date on the channel: run `python -m sutradhar youtube sync`; nothing was changed")
        yt.hide_video(found[0], to)
    v.youtube["publish_at"] = to
    v.history.append({"at": now(), "status": v.status, "why": f"moved from {was} to {to}" if was else f"given {to}"})
    led.save()
    rep["problems"] = check_upload(root, slug, yt) if v.status == "scheduled" else []
    return rep | {"moved": not rep["problems"]}


def hide(yt: YouTube, ids: list[str], *, yes: bool = False) -> dict:
    """Make the named videos and playlists private. Without `yes`, only say what would change.
    Nothing is deleted, and nothing changes unless every id is on this channel."""
    playlists = {p["id"]: p for p in yt.playlists()}
    videos = {v["id"]: v for v in yt.videos([i for i in ids if i not in playlists], part="snippet,status")}
    channel = yt.my_channel()["id"]
    unknown = [i for i in ids if i not in playlists and videos.get(i, {}).get("snippet", {}).get("channelId") != channel]
    if unknown:
        raise PublishError(f"not on this channel: {', '.join(unknown)}; nothing was changed")
    found = {**playlists, **videos}
    rows = [
        {"id": i, "kind": "playlist" if i in playlists else "video", "title": found[i]["snippet"]["title"], "was": found[i]["status"]["privacyStatus"]}
        for i in ids
    ]
    for r in rows:
        if yes and (r["was"] != "private" or found[r["id"]]["status"].get("publishAt")):
            (yt.hide_playlist if r["kind"] == "playlist" else yt.hide_video)(found[r["id"]])
    if yes:
        back = {p["id"]: p for p in yt.playlists()} | {v["id"]: v for v in yt.videos([r["id"] for r in rows if r["kind"] == "video"], part="snippet,status")}
        for r in rows:
            r["now"] = back.get(r["id"], {}).get("status", {}).get("privacyStatus", "not found")
    wrong = [r["title"] for r in rows if yes and r["now"] != "private"]
    nxt = "run `python -m sutradhar youtube sync`" if yes else "nothing changed yet: run it again with --yes"
    return {"hidden": yes and not wrong, "items": rows, "not_private": wrong, "next": nxt}
