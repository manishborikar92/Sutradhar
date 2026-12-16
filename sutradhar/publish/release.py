"""Packaging (phase 6): everything the upload needs, checked before anything leaves the machine.

The author writes episodes/<slug>/07_release.yaml (title, description, tags, hashtags, the
cover frame). The sources block and the AI disclosure are generated from the dossier and the
brief, so they are never forgotten or invented. `build` checks it all (gate_release), cuts the
cover from the approved video, and writes build/<slug>/release/:

    video.mp4        the approved film (its sha256 must match the ledger's)
    cover.jpg        the thumbnail: the picked 9:16 design (thumbnail.py), or the frame at cover_t
    metadata.md      the metadata sheet, also kept in episodes/<slug>/ (metadata.md, metadata.json)
    captions.srt     the film's captions
    metadata.json    exactly what the upload will send (snippet and status, minus publishAt)
    manifest.json    sha256 of every file, the duplicate-guard marker and when it was built

The ledger entry moves to `packaged`.
"""

from __future__ import annotations

import hashlib
import json
import re
import shutil
import subprocess
from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, Field

from ..config import config
from ..documents import load_all
from ..gates.common import GateResult
from ..ledger import Ledger, now
from ..paths import build_dir, episode_dir
from ..review import file_sha256

RELEASE_FILE = "07_release.yaml"
ANGLE = re.compile(r"[<>]")
HASHTAG = re.compile(r"^#[\wऀ-ॿ]{2,40}$")
LOUD = ("shocking", "you won't believe", "must watch", "100%", "gone wrong", "!!!")


class ReleaseError(RuntimeError):
    pass


class ThumbOption(BaseModel):
    """One thumbnail to choose from: a frame of the film and its P1-R1 Hinglish framing/copy."""

    t: float = Field(ge=0)  # seconds into the film
    headline: str = ""  # default: the thumbnail's headline
    eyebrow: str = ""  # optional gold top pill override (e.g. story source tag)
    kicker: str = ""  # optional dark bottom sub-pill override
    place: Literal["auto", "top", "bottom"] = "auto"  # top by default (upper-sky lockup)
    zoom: float = Field(1.0, ge=1.0, le=3.0)  # crop in on the figures


class Thumbnail(BaseModel):
    """A 9:16 P1-R1 Hinglish upper-sky thumbnail drawn by the film itself with captions off."""

    headline: str  # 1-4 words in Hinglish, the story's hook (e.g. "Sab Kuch Thukraya!")
    eyebrow: str = ""  # optional short Hinglish story pill above the headline (e.g. "Kathopanishad")
    kicker: str = ""  # optional short Hinglish context pill below headline (e.g. "Nachiketa vs Yamraj")
    allow_devanagari: bool = False  # deliberate per-story override when Devanagari script is needed
    options: list[ThumbOption]  # three frames to choose from
    pick: int = Field(1, ge=1)  # which option becomes the cover, counted from 1


class Release(BaseModel):
    """07_release.yaml, written by the author in natural Hinglish (Roman-script Hindi)."""

    title: str
    title_options: list[str] = []  # the titles considered; `title` is the pick and one of them
    keywords: list[str] = []  # what a viewer would search: the story's names, first in the title
    description: str  # the story's hook and context; sources, disclosure and hashtags are appended
    pinned_comment: str = ""  # the channel's first comment: a question about the story
    tags: list[str] = []
    hashtags: list[str] = []  # shown above the title; 2-5, the first is usually #Shorts
    thumbnail: Thumbnail | None = None
    cover_t: float | None = Field(None, ge=0)  # without a thumbnail: the frame grabbed as the cover
    playlist: str = ""  # default: config channel.playlist


def load_release(root: Path, slug: str) -> Release | None:
    p = episode_dir(root, slug) / RELEASE_FILE
    if not p.exists():
        return None
    data = yaml.safe_load(p.read_text(encoding="utf-8")) or {}
    try:
        return Release(**data)
    except Exception as e:
        raise ValueError(f"{RELEASE_FILE}: {e}") from e


def marker(slug: str, video_sha: str) -> str:
    """A tag no one else would use: finds this upload on the channel after a crash."""
    return "sutradhar-r" + hashlib.sha256(f"{slug}:{video_sha}".encode()).hexdigest()[:12]


def _devanagari_share(s: str) -> float:
    letters = [c for c in s if c.isalpha()]
    return sum("ऀ" <= c <= "ॿ" for c in letters) / len(letters) if letters else 0.0


def sources_block(d: dict) -> str:
    """'Sources' lines from the dossier: each source with the references the film used."""
    dos, sc = d.get("research"), d.get("script")
    sc = sc if sc and sc.lines else None  # the untouched starter script cites nothing
    if not dos:
        return ""
    used = {f for ln in sc.lines for f in ln.facts} if sc else {f.id for f in dos.facts}
    refs: dict[str, list[str]] = {}
    for f in dos.facts:
        if f.id in used or not sc:
            refs.setdefault(f.source, [])
            if f.ref and f.ref not in refs[f.source]:
                refs[f.source].append(f.ref)
    lines = ["Sources:"]
    for s in dos.sources:
        if s.id not in refs:
            continue
        where = "; ".join(refs[s.id][:4])
        lines.append(f"- {s.title}" + (f" ({s.edition})" if s.edition else "") + (f": {where}" if where else ""))
    return "\n".join(lines) if len(lines) > 1 else ""


def narrated(d: dict) -> bool:
    b = d.get("brief")
    return bool(b and b.voice)


def disclosure(d: dict) -> str:
    made = "Animation, music and sound effects are made in code by Sutradhar; no AI images or video."
    return ("Narration: AI voice (ElevenLabs). " + made) if narrated(d) else made


def full_description(r: Release, d: dict) -> str:
    parts = [r.description.strip(), sources_block(d), disclosure(d), " ".join(r.hashtags)]
    return "\n\n".join(p for p in parts if p)


def metadata(root: Path, slug: str, r: Release, d: dict, video_sha: str) -> dict:
    """The videos.insert body, minus status.publishAt (set when the slot is chosen)."""
    ch = config(root)["channel"]
    tags = [t.strip() for t in r.tags if t.strip()] + [marker(slug, video_sha)]
    return {
        "snippet": {
            "title": r.title.strip(),
            "description": full_description(r, d),
            "tags": tags,
            "categoryId": str(ch["category_id"]),
            "defaultLanguage": ch["metadata_language"],
            "defaultAudioLanguage": ch["audio_language"],
        },
        "status": {
            "privacyStatus": "private",
            "selfDeclaredMadeForKids": bool(ch["made_for_kids"]),
            "containsSyntheticMedia": narrated(d),
            "license": "youtube",
            "embeddable": True,
        },
    }


def gate_release(root: Path, slug: str, r: Release | None, d: dict, duration: float, others: list[str] = ()) -> GateResult:
    """YouTube's limits and the channel's decisions: Hinglish title, sources, disclosure, not for
    kids, hashtags that work, nothing that reads as clickbait, no title used before."""
    c = config(root)["release"]
    g = GateResult("release")
    if r is None:
        g.add("release_written", False, f"write episodes/{slug}/{RELEASE_FILE}")
        return g
    t = r.title.strip()
    g.add("title_length", c["title_min"] <= len(t) <= c["title_max"], f"{len(t)} characters, want {c['title_min']}..{c['title_max']}")
    g.add("title_hinglish", _devanagari_share(t) <= c["max_devanagari_share_title"], "write the title in Hinglish (Roman script)")
    g.add("title_not_shouting", not (t.isupper() and len(t) > 8) and not any(w in t.lower() for w in LOUD), "no all-caps titles or clickbait phrases")
    g.add("title_unique", t.lower() not in {o.lower() for o in others}, "another film already has this title")
    want = c["title_options"]
    opts = list(dict.fromkeys(o.strip() for o in r.title_options if o.strip()))
    g.add("title_options", len(opts) >= want and t in opts, f"write {want} different titles in title_options; `title` is the one chosen")
    weak = [o for o in opts if not (c["title_min"] <= len(o) <= c["title_max"]) or _devanagari_share(o) > c["max_devanagari_share_title"]]
    g.add("title_options_fit", not weak, f"every title option fits the title rules: {weak}")
    keys = [k.strip().lower() for k in r.keywords if k.strip()]
    g.add("keywords_given", bool(keys), "name the words a viewer would search for (the story's names) in keywords")
    n = c["keyword_within"]
    g.add("keyword_up_front", any(k in t.lower()[:n] for k in keys), f"put a keyword in the title's first {n} characters, where a phone shows it")
    hook = next((ln.strip() for ln in r.description.strip().splitlines() if ln.strip()), "")
    g.add(
        "hook_first",
        len(hook) <= c["hook_max"] and any(k in hook.lower() for k in keys),
        f"the description's first line is the hook: under {c['hook_max']} characters, with a keyword",
    )
    g.add("description_hinglish", _devanagari_share(r.description) <= c["max_devanagari_share_title"], "write the description in Hinglish (Roman script)")
    pc = r.pinned_comment.strip()
    g.add(
        "pinned_comment",
        20 <= len(pc) <= c["pinned_comment_max"] and not ANGLE.search(pc),
        "write a pinned comment: one question about the story that invites an answer",
    )
    full = full_description(r, d)
    g.add("no_angle_brackets", not ANGLE.search(t + full + "".join(r.tags)), "YouTube refuses < and > in titles, descriptions and tags")
    g.add("description_written", len(r.description.strip()) >= 80, "write two or three sentences that tell the viewer what the story is")
    g.add("description_length", len(full) <= c["description_max"], f"{len(full)} characters with sources, want <= {c['description_max']}")
    g.add("sources_cited", bool(sources_block(d)), "the dossier's sources are missing, so the description cannot cite them")
    bad = [h for h in r.hashtags if not HASHTAG.match(h)]
    g.add("hashtags_valid", not bad, f"hashtags are # and one word: {bad}")
    lo, hi = c["hashtags_min"], c["hashtags_max"]
    g.add("hashtags_count", lo <= len(r.hashtags) <= hi, f"{len(r.hashtags)} hashtags, want {lo}..{hi}")
    tag_chars = sum(len(x) + (2 if " " in x else 0) for x in r.tags) + max(0, len(r.tags) - 1) + 25  # + the marker tag
    g.add("tags_length", tag_chars <= c["tags_max_chars"], f"tags take {tag_chars} characters, want <= {c['tags_max_chars']}")
    if r.thumbnail is None:
        g.add("thumbnail_planned", False, "plan a thumbnail: a Devanagari headline and three frames to choose from (`thumbnail`)")
        if r.cover_t is not None:
            g.add("cover_inside_film", 0 <= r.cover_t < duration - 0.2, f"cover_t {r.cover_t} is outside the {duration:.1f} s film")
    return g


def cut_cover(mp4: Path, t: float, out: Path, max_bytes: int) -> Path:
    for q in (2, 4, 6, 9, 12):
        p = subprocess.run(
            ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss", f"{t:.3f}", "-i", str(mp4), "-frames:v", "1", "-q:v", str(q), str(out)],
            capture_output=True,
            encoding="utf-8",
            errors="replace",
        )
        if p.returncode != 0 or not out.exists():
            raise ReleaseError("cover frame could not be cut: " + p.stderr[-300:])
        if out.stat().st_size <= max_bytes:
            return out
    raise ReleaseError(f"cover is over {max_bytes} bytes even at low quality")


METADATA_MD, METADATA_JSON = "metadata.md", "metadata.json"


def sheet(r: Release, d: dict, playlist: str) -> dict:
    """Everything a person types into YouTube Studio, in the order it asks for it."""
    th = r.thumbnail
    return {
        "title": r.title.strip(),
        "title_options": [o.strip() for o in r.title_options if o.strip()],
        "description": full_description(r, d),
        "tags": [t.strip() for t in r.tags if t.strip()],
        "hashtags": list(r.hashtags),
        "keywords": [k.strip() for k in r.keywords if k.strip()],
        "pinned_comment": r.pinned_comment.strip(),
        "playlist": playlist,
        "altered_or_synthetic_content": narrated(d),
        "made_for_kids": False,
        "thumbnail": None if th is None else {
            "eyebrow": th.eyebrow, "headline": th.headline, "kicker": th.kicker, "pick": th.pick,
            "options": [
                {"option": i, "t": o.t, "headline": o.headline or th.headline, "eyebrow": o.eyebrow or th.eyebrow, "kicker": o.kicker or th.kicker}
                for i, o in enumerate(th.options, 1)
            ],
            "files": [f"option-{th.pick}-9x16.jpg"],
        },
    }  # fmt: skip


def copy_block(text: str) -> list[str]:
    """One field as its own fenced block, so a reader copies it whole in one tap. The fence is
    longer than any run of backticks inside the text, so nothing in the text can close it."""
    run, longest = 0, 0
    for ch in text:
        run = run + 1 if ch == "`" else 0
        longest = max(longest, run)
    fence = "`" * max(3, longest + 1)
    return [fence + "text", text, fence, ""]


def sheet_markdown(slug: str, s: dict) -> str:
    """The metadata sheet as Markdown. Every field a person pastes into YouTube Studio (the
    title, each other title, the description, tags, hashtags, the pinned comment and the
    thumbnail headline) sits in its own fenced block, so each copies whole and alone; notes
    and settings stay plain text. Show metadata the same way wherever it is shared."""
    out = [f"# {s['title']}", "", f"Metadata for `{slug}`, written by `python -m sutradhar metadata {slug}` from 07_release.yaml.", ""]
    out += ["## Title", "", *copy_block(s["title"])]
    others = [o for o in s["title_options"] if o != s["title"]]
    if others:
        out += ["Other titles considered:", ""]
        for o in others:
            out += copy_block(o)
    out += ["## Description", "", *copy_block(s["description"])]
    out += ["## Tags", "", *copy_block(", ".join(s["tags"])), "## Hashtags", "", *copy_block(" ".join(s["hashtags"]))]
    out += ["## Pinned comment", "", *copy_block(s["pinned_comment"])]
    if s["thumbnail"]:
        th = s["thumbnail"]
        out += ["## Thumbnail", ""]
        if th.get("eyebrow"):
            out += ["Eyebrow:", "", *copy_block(th["eyebrow"])]
        out += ["Headline:", "", *copy_block(th["headline"])]
        if th["kicker"]:
            out += ["Kicker:", "", *copy_block(th["kicker"])]
        out += [f"- Option {o['option']}: frame at {o['t']:.1f} s" + (" (picked)" if o["option"] == th["pick"] else "") for o in th["options"]]
        out += ["", f"File: build/{slug}/thumbnails/{th['files'][0]} (Shorts 9:16, 1080x1920).", ""]
    out += ["## Settings", "", f"- Playlist: {s['playlist']}", "- Made for kids: no",
            f"- Altered or synthetic content: {'yes (AI narration)' if s['altered_or_synthetic_content'] else 'no'}", ""]  # fmt: skip
    return "\n".join(out)


def write_metadata(root: Path, slug: str, r: Release, d: dict) -> Path:
    """episodes/<slug>/metadata.md and metadata.json: the film's metadata, kept with its sources."""
    s = sheet(r, d, r.playlist or config(root)["channel"]["playlist"])
    e = episode_dir(root, slug)
    (e / METADATA_JSON).write_text(json.dumps(s, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (e / METADATA_MD).write_text(sheet_markdown(slug, s), encoding="utf-8")
    return e / METADATA_MD


def release_dir(root: Path, slug: str) -> Path:
    return build_dir(root, slug) / "release"


def build(root: Path, slug: str, duration: float) -> dict:
    """Check and package an approved film; returns the manifest. Raises ReleaseError."""
    led = Ledger.load(root)
    v = led.video(slug)
    if v is None or not v.sha256:
        raise ReleaseError(f"{slug} is not an approved film in the ledger: run review and approve first")
    mp4 = build_dir(root, slug) / "output" / f"{slug}.mp4"
    if not mp4.exists():
        raise ReleaseError(f"{mp4.relative_to(root)} is missing: run make")
    sha = file_sha256(mp4)
    if sha != v.sha256:
        raise ReleaseError("the video changed since it was approved: review and approve it again")
    d = load_all(episode_dir(root, slug))
    r = load_release(root, slug)
    others = [x.youtube.get("title", "") for x in led.videos if x.slug != slug and x.youtube.get("title")]
    g = gate_release(root, slug, r, d, duration, others)
    if not g.passed:
        raise ReleaseError("release gate failed:\n" + "\n".join("  - " + f for f in g.failures()))
    if r.thumbnail is not None:
        from . import thumbnail as TH

        tg = TH.gate_thumbnail(root, slug, r, duration)
        if not tg.passed:
            raise ReleaseError("thumbnail gate failed:\n" + "\n".join("  - " + f for f in tg.failures()))
    out = release_dir(root, slug)
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    shutil.copyfile(mp4, out / "video.mp4")
    if r.thumbnail is not None:
        shutil.copyfile(TH.picked(root, slug, r), out / "cover.jpg")
    else:
        cut_cover(mp4, r.cover_t or 0.0, out / "cover.jpg", config(root)["release"]["cover_max_bytes"])
    srt = build_dir(root, slug) / "output" / "captions.srt"
    if srt.exists():
        shutil.copyfile(srt, out / "captions.srt")
    meta = metadata(root, slug, r, d, sha)
    meta["playlist"] = r.playlist or config(root)["channel"]["playlist"]
    (out / "metadata.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    sheet = write_metadata(root, slug, r, d)
    shutil.copyfile(sheet, out / "metadata.md")
    files = {f.name: file_sha256(f) for f in sorted(out.iterdir()) if f.is_file()}
    man = {"slug": slug, "video_sha256": sha, "marker": marker(slug, sha), "built_at": now(), "files": files}
    (out / "manifest.json").write_text(json.dumps(man, indent=2), encoding="utf-8")
    if v.status in ("produced", "packaged"):
        if v.status == "produced":
            led.progress(slug, "packaged", "release folder built")
        v.youtube = {**v.youtube, "title": meta["snippet"]["title"]}
        led.save()
    return man


def verify(root: Path, slug: str) -> dict:
    """Re-read a release folder: every file still matches its manifest hash. Returns the manifest."""
    out = release_dir(root, slug)
    p = out / "manifest.json"
    if not p.exists():
        raise ReleaseError(f"no release folder for {slug}: run package first")
    man = json.loads(p.read_text(encoding="utf-8"))
    for name, sha in man["files"].items():
        f = out / name
        if not f.exists() or file_sha256(f) != sha:
            raise ReleaseError(f"release file {name} is missing or changed since packaging")
    return man
