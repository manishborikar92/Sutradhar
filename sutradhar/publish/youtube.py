"""A small YouTube Data API v3 client on the standard library (through `sutradhar.net`).

Credentials come from .env.local (or the environment), never from git:

    YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET   the Google Cloud OAuth client ("Desktop app")
    YOUTUBE_REFRESH_TOKEN                      written by `python -m sutradhar youtube auth`

Only these calls are used: channels.list (mine), playlists.list/insert/update,
playlistItems.list/insert, videos.list/update, the resumable videos.insert upload, thumbnails.set
and captions.list/insert. The two updates only ever make something private. Nothing here deletes.
Captions need the youtube.force-ssl permission, so a sign-in made before it was asked for must be
made again (`python -m sutradhar youtube auth`).
"""

from __future__ import annotations

import json
import time
import urllib.parse
from dataclasses import dataclass
from pathlib import Path

from .. import net
from ..env import redact, secret

TOKEN_URL = "https://oauth2.googleapis.com/token"
API = "https://www.googleapis.com/youtube/v3"
UPLOAD = "https://www.googleapis.com/upload/youtube/v3"
SCOPES = (
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube",
    "https://www.googleapis.com/auth/youtube.force-ssl",  # captions.list and captions.insert
)
NEEDED = ("YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET", "YOUTUBE_REFRESH_TOKEN")
CHUNK_ALIGN = 256 * 1024  # resumable upload chunks are multiples of 256 KiB


class YouTubeError(RuntimeError):
    """A YouTube call failed; the message never holds a token or secret."""


class AuthError(YouTubeError):
    """Missing credentials, or Google refused them (run `python -m sutradhar youtube auth`)."""


class QuotaError(YouTubeError):
    """The project's daily API quota or the channel's upload limit is used up."""


@dataclass
class Uploaded:
    id: str
    body: dict


class YouTube:
    def __init__(self, client_id: str, client_secret: str, refresh_token: str, *, root: Path | None = None, sleep=time.sleep):
        missing = [n for n, v in zip(NEEDED, (client_id, client_secret, refresh_token), strict=True) if not v]
        if missing:
            raise AuthError(f"{', '.join(missing)} not set: see docs/INTEGRATIONS.md#youtube")
        self._id, self._secret, self._refresh = client_id, client_secret, refresh_token
        self._token, self._expires = "", 0.0
        self._root, self.sleep = root, sleep

    @classmethod
    def from_env(cls, root: Path) -> YouTube:
        return cls(*(secret(root, n) for n in NEEDED), root=root)

    # ------------------------------------------------------------ auth
    def token(self) -> str:
        if self._token and time.time() < self._expires - 60:
            return self._token
        body = urllib.parse.urlencode(
            {"client_id": self._id, "client_secret": self._secret, "refresh_token": self._refresh, "grant_type": "refresh_token"}
        ).encode()
        form = {"Content-Type": "application/x-www-form-urlencoded"}
        r = net.with_retries(lambda: net.request("POST", TOKEN_URL, headers=form, data=body), sleep=self.sleep)
        if not r.ok:
            err = _json(r).get("error", "")
            if err in ("invalid_grant", "invalid_client", "unauthorized_client"):
                raise AuthError(f"Google refused the saved sign-in ({err}): run `python -m sutradhar youtube auth` again")
            raise AuthError(f"token refresh failed ({r.status}): {self._clean(r.text(200))}")
        d = r.json()
        self._token, self._expires = d["access_token"], time.time() + float(d.get("expires_in", 3600))
        return self._token

    # ------------------------------------------------------------ calls
    def call(self, method: str, path: str, *, params: dict | None = None, body: dict | None = None, base: str = API) -> dict:
        url = base + path + ("?" + urllib.parse.urlencode(params, doseq=True) if params else "")
        r = net.with_retries(lambda: net.request(method, url, headers={"Authorization": f"Bearer {self.token()}"}, json_body=body), sleep=self.sleep)
        self._raise(r, f"{method} {path}")
        return _json(r)

    def my_channel(self) -> dict:
        items = self.call("GET", "/channels", params={"part": "snippet,contentDetails,status", "mine": "true"}).get("items", [])
        if not items:
            raise YouTubeError("this Google account has no YouTube channel")
        c = items[0]
        return {
            "id": c["id"],
            "title": c["snippet"].get("title", ""),
            "uploads": c.get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads", ""),
            "long_uploads": c.get("status", {}).get("longUploadsStatus", ""),
        }

    def videos(self, ids: list[str], part: str = "snippet,status,processingDetails") -> list[dict]:
        """The videos named, in batches of 50 (what one call takes)."""
        out: list[dict] = []
        for i in range(0, len(ids), 50):
            out += self.call("GET", "/videos", params={"part": part, "id": ",".join(ids[i : i + 50])}).get("items", [])
        return out

    def pages(self, path: str, params: dict) -> list[dict]:
        """Every item of a list, page after page."""
        out, token = [], None
        while True:
            d = self.call("GET", path, params={**params, "maxResults": 50, **({"pageToken": token} if token else {})})
            out += d.get("items", [])
            token = d.get("nextPageToken")
            if not token:
                return out

    def uploads(self, uploads_playlist: str) -> list[str]:
        """The id of every video on the channel, newest first, private ones included."""
        return [i["contentDetails"]["videoId"] for i in self.pages("/playlistItems", {"part": "contentDetails", "playlistId": uploads_playlist})]

    def find_by_tag(self, uploads_playlist: str, tag: str) -> dict | None:
        """The channel's upload carrying `tag` (the duplicate-guard marker), if any."""
        for v in self.videos(self.uploads(uploads_playlist), part="snippet,status"):
            if tag in (v.get("snippet", {}).get("tags") or []):
                return v
        return None

    def playlists(self) -> list[dict]:
        """Every playlist on the channel, private ones included (snippet, status, contentDetails)."""
        return self.pages("/playlists", {"part": "snippet,status,contentDetails", "mine": "true"})

    def make_playlist(self, title: str, description: str) -> str:
        body = {"snippet": {"title": title, "description": description}, "status": {"privacyStatus": "public"}}
        return self.call("POST", "/playlists", params={"part": "snippet,status"}, body=body)["id"]

    def playlist_videos(self, playlist_id: str, tries: int = 5) -> list[str]:
        """The playlist's videos in order. A playlist made seconds ago can still read as not
        found, so that is asked again a few times before it counts as an error."""
        for n in range(tries):
            try:
                return [i["contentDetails"]["videoId"] for i in self.pages("/playlistItems", {"part": "contentDetails", "playlistId": playlist_id})]
            except YouTubeError as e:
                if "playlistNotFound" not in str(e) or n == tries - 1:
                    raise
                self.sleep(min(30, 2 ** (n + 1)))
        return []

    def add_to_playlist(self, playlist_id: str, video_id: str, position: int | None = None) -> None:
        """Add at `position` (counted from 0), or at the end."""
        snippet: dict = {"playlistId": playlist_id, "resourceId": {"kind": "youtube#video", "videoId": video_id}}
        if position is not None:
            snippet["position"] = position
        self.call("POST", "/playlistItems", params={"part": "snippet"}, body={"snippet": snippet})

    def hide_video(self, item: dict, publish_at: str = "") -> None:
        """Make a video private, and take any publish date off it, or give it `publish_at`. An
        update replaces the whole status, so what it says now is sent back with it."""
        keep = ("embeddable", "license", "publicStatsViewable", "selfDeclaredMadeForKids", "containsSyntheticMedia")
        status = {k: item["status"][k] for k in keep if k in item["status"]} | {"privacyStatus": "private"}
        if publish_at:
            status["publishAt"] = publish_at
        self.call("PUT", "/videos", params={"part": "status"}, body={"id": item["id"], "status": status})

    def hide_playlist(self, item: dict) -> None:
        """Make a playlist private; its title, description and language are sent back unchanged."""
        snippet = {k: item["snippet"][k] for k in ("title", "description", "defaultLanguage") if k in item["snippet"]}
        self.call("PUT", "/playlists", params={"part": "snippet,status"}, body={"id": item["id"], "snippet": snippet, "status": {"privacyStatus": "private"}})

    def set_thumbnail(self, video_id: str, jpg: Path) -> None:
        data = jpg.read_bytes()
        url = f"{UPLOAD}/thumbnails/set?videoId={video_id}&uploadType=media"
        r = net.with_retries(
            lambda: net.request("POST", url, headers={"Authorization": f"Bearer {self.token()}", "Content-Type": "image/jpeg"}, data=data),
            sleep=self.sleep,
        )
        self._raise(r, "thumbnails.set")

    def captions(self, video_id: str) -> list[dict]:
        """The video's caption tracks (snippet: language, name, trackKind)."""
        return self.call("GET", "/captions", params={"part": "snippet", "videoId": video_id}).get("items", [])

    def insert_caption(self, video_id: str, srt: Path, language: str, name: str) -> str:
        """Upload a caption file as a published (not draft) track; returns the track id."""
        boundary = "sutradhar-caption-boundary"
        snippet = {"snippet": {"videoId": video_id, "language": language, "name": name, "isDraft": False}}
        body = (
            (
                f"--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{dump(snippet)}\r\n"
                f"--{boundary}\r\nContent-Type: application/octet-stream\r\n\r\n"
            ).encode()
            + srt.read_bytes()
            + f"\r\n--{boundary}--\r\n".encode()
        )
        url = f"{UPLOAD}/captions?uploadType=multipart&part=snippet"
        headers = {"Authorization": f"Bearer {self.token()}", "Content-Type": f"multipart/related; boundary={boundary}"}
        r = net.with_retries(lambda: net.request("POST", url, headers=headers, data=body), sleep=self.sleep)
        self._raise(r, "captions.insert")
        return _json(r).get("id", "")

    # ------------------------------------------------------------ resumable upload
    def start_upload(self, meta: dict, size: int, mime: str = "video/mp4") -> str:
        """Open a resumable session; returns its URL (keep it private: it uploads to the channel)."""
        url = f"{UPLOAD}/videos?uploadType=resumable&part=snippet,status"
        headers = {
            "Authorization": f"Bearer {self.token()}",
            "X-Upload-Content-Type": mime,
            "X-Upload-Content-Length": str(size),
        }
        r = net.with_retries(lambda: net.request("POST", url, headers=headers, json_body=meta), sleep=self.sleep)
        self._raise(r, "videos.insert (start)")
        loc = r.headers.get("location", "")
        if not loc.startswith("https://"):
            raise YouTubeError("the upload session has no address")
        return loc

    def upload_offset(self, session: str, size: int) -> int | Uploaded | None:
        """How much of the file the session holds (resume point), the finished video, or None
        when the session has expired and the upload must start again."""
        r = net.request("PUT", session, headers={"Authorization": f"Bearer {self.token()}", "Content-Range": f"bytes */{size}"}, data=b"")
        if r.status in (200, 201):
            d = _json(r)
            return Uploaded(d["id"], d)
        if r.status == 308:
            rng = r.headers.get("range", "")
            return int(rng.rsplit("-", 1)[1]) + 1 if rng else 0
        if r.status in (404, 410):
            return None
        self._raise(r, "videos.insert (resume)")
        return None

    def send(self, session: str, path: Path, offset: int, chunk: int, progress=None, *, tries: int) -> Uploaded:
        """Send the file from `offset` in chunks; after a dropped connection or a 5xx, ask the
        session where it stands and carry on from there."""
        size = path.stat().st_size
        chunk = max(CHUNK_ALIGN, chunk // CHUNK_ALIGN * CHUNK_ALIGN)
        failures = 0
        with path.open("rb") as f:
            while True:
                f.seek(offset)
                data = f.read(chunk)
                end = offset + len(data) - 1
                headers = {"Authorization": f"Bearer {self.token()}", "Content-Range": f"bytes {offset}-{end}/{size}"}
                try:
                    r = net.request("PUT", session, headers=headers, data=data, timeout=300)
                except net.NetError:
                    r = None
                if r is not None and r.status in (200, 201):
                    d = _json(r)
                    return Uploaded(d["id"], d)
                if r is not None and r.status == 308:
                    rng = r.headers.get("range", "")
                    offset = int(rng.rsplit("-", 1)[1]) + 1 if rng else 0
                    failures = 0
                    if progress:
                        progress(offset, size)
                    continue
                if r is not None and r.status not in net.RETRY_STATUS:
                    self._raise(r, "videos.insert (upload)")
                failures += 1
                if failures >= tries:
                    raise YouTubeError("the upload kept failing; the session is kept so the next run resumes it")
                self.sleep(min(60, 2**failures))
                where = self.upload_offset(session, size)
                if isinstance(where, Uploaded):
                    return where
                if where is None:
                    raise YouTubeError("the upload session expired; the next run starts a new one")
                offset = where

    # ------------------------------------------------------------ errors
    def _raise(self, r: net.Response, what: str) -> None:
        if r.ok:
            return
        d = _json(r).get("error", {})
        reasons = {e.get("reason", "") for e in d.get("errors", [])} if isinstance(d, dict) else set()
        msg = self._clean((d.get("message") if isinstance(d, dict) else "") or r.text(300))
        if r.status == 401:
            raise AuthError(f"{what}: Google refused the sign-in (401): run `python -m sutradhar youtube auth` again")
        if reasons & {"quotaExceeded", "uploadLimitExceeded", "dailyLimitExceeded", "rateLimitExceeded"}:
            raise QuotaError(f"{what}: {', '.join(sorted(reasons))}: {msg}")
        if r.status == 403 and reasons & {"insufficientPermissions", "forbidden"}:
            raise AuthError(f"{what}: the sign-in lacks a permission ({', '.join(sorted(reasons))}); run `youtube auth` again")
        raise YouTubeError(f"{what} failed ({r.status}{': ' + ', '.join(sorted(reasons)) if reasons else ''}): {msg}")

    def _clean(self, text: str) -> str:
        for v in (self._token, self._refresh, self._secret):
            if v:
                text = text.replace(v, "***")
        return redact(text, self._root) if self._root else text


def _json(r: net.Response) -> dict:
    try:
        d = r.json()
    except (ValueError, UnicodeDecodeError):
        return {}
    return d if isinstance(d, dict) else {}


def dump(meta: dict) -> str:
    return json.dumps(meta, ensure_ascii=False)
