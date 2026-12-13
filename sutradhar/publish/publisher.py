"""Publishing (phase 7): upload a packaged film as a private video scheduled to go public at the
next free daily slot, and keep the ledger in step with the channel.

Never a duplicate: before uploading, the ledger is set to `uploading` and the release's marker
tag goes on the video. A run that dies anywhere after that finds the upload again (by the
ledger's id, by resuming its saved upload session, or by the marker among the channel's recent
uploads) instead of uploading twice. Nothing is ever made public directly: YouTube turns the
private video public at publishAt, so a film can still be cancelled in YouTube Studio until then.

    packaged -> uploading -> uploaded (id known) -> scheduled (read back and verified)
    scheduled -> published (public on the channel, checked by sync)
"""

from __future__ import annotations

import json
import time
from datetime import UTC, datetime
from pathlib import Path

from ..config import config
from ..ledger import Ledger, LedgerError, now
from .release import release_dir, verify
from .schedule import next_slot, parse
from .youtube import YouTube, YouTubeError

CAPTIONS_FILE = "captions.srt"
SESSION_FILE = "upload_session.json"  # machine-local (build/ is gitignored): the session URL uploads to the channel


class PublishError(RuntimeError):
    pass


def publishing_mode(led: Ledger) -> str:
    return getattr(led.control, "publishing", "dry_run")


def _taken(led: Ledger, slug: str) -> list[str]:
    busy = ("uploading", "uploaded", "scheduled", "published", "verified")
    return [v.youtube.get("publish_at", "") for v in led.videos if v.slug != slug and v.status in busy]


def plan(root: Path, slug: str, *, at: datetime | None = None) -> dict:
    """What publishing would do, without calling YouTube: the checks that need no network."""
    led = Ledger.load(root)
    v = led.video(slug)
    if v is None:
        raise PublishError(f"no production {slug} in the ledger")
    if v.status not in ("packaged", "uploading", "uploaded", "scheduled"):
        raise PublishError(f"{slug} is {v.status}: only a packaged film is published")
    man = verify(root, slug)
    if man["video_sha256"] != v.sha256:
        raise PublishError("the packaged video is not the approved one: package it again")
    meta = json.loads((release_dir(root, slug) / "metadata.json").read_text(encoding="utf-8"))
    c = led.control
    cfg = config(root)["publish"]
    slot = v.youtube.get("publish_at") or next_slot(c.publish_slot, c.timezone, _taken(led, slug), cfg["lead_minutes"], at)
    return {
        "slug": slug,
        "status": v.status,
        "title": meta["snippet"]["title"],
        "publish_at": slot,
        "privacy": "private until publish_at",
        "made_for_kids": meta["status"]["selfDeclaredMadeForKids"],
        "synthetic_media": meta["status"]["containsSyntheticMedia"],
        "playlist": meta.get("playlist", ""),
        "marker": man["marker"],
        "channel_id": c.channel_id,
        "bytes": (release_dir(root, slug) / "video.mp4").stat().st_size,
        "mode": publishing_mode(led),
    }


def publish(root: Path, slug: str, yt: YouTube, *, at: datetime | None = None, log=print, wait_processing: bool = True, sleep=time.sleep) -> dict:
    """Upload (or find again) and schedule one packaged film; returns its YouTube record."""
    p = plan(root, slug, at=at)
    led = Ledger.load(root)
    if led.control.paused:
        raise PublishError(f"the channel is paused: {led.control.paused_reason}")
    if p["mode"] != "on":
        raise PublishError(f"publishing is {p['mode']} in ledger/control.yaml: nothing is uploaded")
    if not led.control.channel_id:
        raise PublishError("no channel pinned: run `python -m sutradhar youtube check` once")
    ch = yt.my_channel()
    if ch["id"] != led.control.channel_id:
        raise PublishError(f"signed in to channel {ch['title']!r} ({ch['id']}), but the ledger publishes to {led.control.channel_id}")
    v = led.video(slug)
    rdir = release_dir(root, slug)
    meta = json.loads((rdir / "metadata.json").read_text(encoding="utf-8"))
    playlist = meta.pop("playlist", "") or config(root)["channel"]["playlist"]
    meta["status"]["publishAt"] = p["publish_at"]
    video = rdir / "video.mp4"
    size = video.stat().st_size

    vid = v.youtube.get("id", "")
    if not vid:
        vid = _upload(root, led, slug, yt, ch, meta, video, size, p, log)
        led = Ledger.load(root)
        v = led.video(slug)

    cfg = config(root)["publish"]
    item = _wait(yt, vid, cfg["processing_wait_minutes"] if wait_processing else 0, sleep, log)
    led = Ledger.load(root)
    v = led.video(slug)
    v.youtube["upload_status"] = item.get("status", {}).get("uploadStatus", "")
    if v.youtube["upload_status"] != "processed":
        led.save()
        raise PublishError(f"YouTube is still processing {vid}: run `python -m sutradhar youtube publish {slug}` again later (it does not upload again)")
    # Shorts take a custom thumbnail only once processing is over; one set before is dropped for a frame.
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
    if playlist and not str(v.youtube.get("playlist_id", "")).startswith("PL"):
        ch_cfg = config(root)["channel"]
        pid = led.control.playlist_id or yt.playlist_id(playlist, ch_cfg["playlist_description"], create=ch_cfg["create_playlist"])
        if pid:
            led.control.playlist_id = pid  # kept before adding, so a failed add never makes a second playlist
            led.save()
            yt.add_to_playlist(pid, vid)
            v.youtube["playlist_id"] = pid
        else:  # the channel has no playlist by that title, and making one is switched off
            v.youtube["playlist_id"] = f"none: no playlist titled {playlist!r}"
            log(f"      no playlist titled {playlist!r} on the channel; not added to one")
        led.save()

    problems = check_upload(root, slug, yt, item=item, meta=meta)
    if problems:
        led.save()
        raise PublishError("the upload does not read back as it was sent: " + "; ".join(problems))
    if v.status != "scheduled":
        led.progress(slug, "scheduled", f"private, public at {p['publish_at']}")
    led.save()
    return {"slug": slug, **v.youtube, "status": "scheduled"}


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
    """Read the video back from the channel and say everything that differs from the release:
    the settings, the text, the custom thumbnail, the captions and the playlist. Reads only."""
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
    pid = str(v.youtube.get("playlist_id", ""))
    if meta.get("playlist", config(root)["channel"]["playlist"]):
        if not pid.startswith("PL"):
            bad.append(f"not in a playlist ({pid or 'never added'})")
        elif not yt.in_playlist(pid, vid):
            bad.append(f"not in playlist {pid}")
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
            chunk = int(config(root)["publish"]["chunk_mb"] * 1024 * 1024)
            up = yt.send(sess["session"], video, offset, chunk, progress=lambda o, n: log(f"      uploaded {o * 100 // n}%"))
        vid, pub = up.id, p["publish_at"]
    sess_file.unlink(missing_ok=True)
    led = Ledger.load(root)
    v = led.video(slug)
    v.youtube = {**v.youtube, "id": vid, "url": f"https://youtu.be/{vid}", "privacy": "private", "publish_at": pub, "uploaded_at": now()}
    led.progress(slug, "uploaded", f"YouTube id {vid}")
    led.save()
    return vid


def _wait(yt: YouTube, vid: str, minutes: float, sleep, log) -> dict:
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
        sleep(30)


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
    """Bring the ledger in step with the channel: scheduled films that went public become
    published (verified once processed), deleted ones withdrawn; unknown Sutradhar uploads are
    reported, never touched."""
    led = Ledger.load(root)
    ch = yt.my_channel()
    if led.control.channel_id and ch["id"] != led.control.channel_id:
        raise PublishError(f"signed in to {ch['id']}, but the ledger publishes to {led.control.channel_id}")
    tracked = [v for v in led.videos if v.youtube.get("id") and v.status in ("uploaded", "scheduled", "published", "verified")]
    found = {i["id"]: i for i in yt.videos([v.youtube["id"] for v in tracked], part="snippet,status,processingDetails")}
    now_ = at or datetime.now(UTC)
    changes = []
    for v in tracked:
        item = found.get(v.youtube["id"])
        if item is None:
            led.progress(v.slug, "withdrawn", "no longer on the channel")
            changes.append(f"{v.slug}: withdrawn (not on the channel)")
            continue
        st = item.get("status", {})
        if st.get("privacyStatus") == "public":
            v.youtube["privacy"] = "public"
            done = st.get("uploadStatus") == "processed"
            want = "verified" if done else "published"
            if v.status != want:
                led.progress(v.slug, want, "public on the channel" + (" and processed" if done else ""))
                changes.append(f"{v.slug}: {want}")
        elif v.status == "scheduled" and st.get("publishAt") and parse(st["publishAt"]) < now_ and st.get("privacyStatus") == "private":
            changes.append(f"{v.slug}: past its publish time but still private (check YouTube Studio)")
    known = {v.youtube.get("marker") for v in led.videos if v.youtube.get("marker")}
    untracked = []
    for item in yt.videos(yt.recent_uploads(ch["uploads"]), part="snippet"):
        tags = item.get("snippet", {}).get("tags") or []
        mk = [t for t in tags if t.startswith("sutradhar-r")]
        if mk and mk[0] not in known:
            untracked.append(item["id"])
    try:
        led.save()
    except LedgerError as e:
        raise PublishError(str(e)) from e
    return {"channel": ch["title"], "changes": changes, "untracked_uploads": untracked}
