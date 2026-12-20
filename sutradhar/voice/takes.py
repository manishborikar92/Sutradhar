"""Narration takes: one audio file per spoken script line, kept in the episode so a re-run (or
another machine) never pays for the same line twice.

    episodes/<slug>/voice/
        manifest.json          what each take is, how it was made, how long it speaks
        <line>-<key12>.mp3     the take; key = hash of everything that shaped it

The takes are committed with the episode: they are the voice of a finished film, and a re-render
on any machine uses them as they are, spending nothing. The manifest also keeps how each take
was made (voice, model, settings, seed, neighbouring text) and the ElevenLabs request and history
ids, so `restore` can fetch a lost take back from the account's history without paying again.

A take is reused while its key is unchanged (same text, voice, model, settings, seed and
format); change any of those and only that line is made again. Takes made
elsewhere (the ElevenLabs app or a studio) come in with `import_take` and are
measured and checked the same way.
"""

from __future__ import annotations

import hashlib
import json
import shutil
import subprocess
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from ..config import config
from ..documents import Script
from ..gates import aksharas
from ..paths import episode_dir
from .eleven import ElevenLabs, VoiceError, VoiceQuotaError

SPOKEN = ("narration", "dialogue", "framing")  # captions are read on screen, never spoken
SR = 48000
SILENCE_DB = -45.0


@dataclass
class TakeInfo:
    id: str
    file: str
    key: str
    text: str
    chars: int
    duration: float  # whole file, seconds
    lead: float  # silence before the first sound
    tail: float  # silence after the last sound
    peak_dbfs: float
    rate: float  # aksharas per second of speech
    words: list[list] = field(default_factory=list)  # [[word, start, end], ...] in file time
    source: str = "elevenlabs"  # elevenlabs | import
    voice_id: str = ""
    model_id: str = ""
    seed: int | None = None
    request_id: str = ""
    history_item_id: str = ""  # ElevenLabs history: the audio can be fetched again for free
    settings: dict = field(default_factory=dict)
    output_format: str = ""
    language: str = ""
    previous_text: str = ""
    next_text: str = ""
    sha256: str = ""  # of the take file, so a restored or copied take is known to be the same
    note: str = ""  # how a take made elsewhere was made, in words
    direction: str = ""  # the performance tags it was voiced with
    tempo: float = 1.0  # played quicker (>1) or slower than recorded, by `voice retime`
    derived_from: str = ""  # the recorded take this file was stretched from (kept beside it)

    @property
    def speech(self) -> float:
        return max(0.0, self.duration - self.lead - self.tail)


def voice_dir(root: Path, slug: str) -> Path:
    return episode_dir(root, slug) / "voice"


def load_manifest(root: Path, slug: str) -> dict[str, TakeInfo]:
    p = voice_dir(root, slug) / "manifest.json"
    if not p.exists():
        return {}
    data = json.loads(p.read_text(encoding="utf-8"))
    return {k: TakeInfo(**v) for k, v in data.get("lines", {}).items()}


def save_manifest(root: Path, slug: str, takes: dict[str, TakeInfo]) -> Path:
    vdir = voice_dir(root, slug)
    vdir.mkdir(parents=True, exist_ok=True)
    p = vdir / "manifest.json"
    body = {"version": 1, "lines": {k: vars(t) for k, t in takes.items()}}
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(body, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    tmp.replace(p)
    return p


# ---------------------------------------------------------------- what to say
@dataclass
class Request:
    id: str
    text: str
    voice_id: str
    model_id: str
    settings: dict
    seed: int
    output_format: str
    language: str
    previous_text: str = ""
    next_text: str = ""
    direction: str = ""  # performance tags, voiced ahead of the words

    @property
    def prompt(self) -> str:
        """What the voice model is given: the line's direction as v4 audio tags, then its words."""
        return tags(self.direction) + self.text

    @property
    def key(self) -> str:
        """What the take is: the words and how they are voiced. The neighbouring lines only
        guide the joins, so changing one line never pays again for the lines around it."""
        body = vars(self) | {"id": None, "previous_text": None, "next_text": None}
        blob = json.dumps(body, sort_keys=True, ensure_ascii=False)
        return hashlib.sha256(blob.encode("utf-8")).hexdigest()

    @property
    def file(self) -> str:
        return f"{self.id}-{self.key[:12]}.mp3"


def tags(direction: str) -> str:
    """ "warmly, slowly" -> "[warmly] [slowly] "; empty stays empty."""
    parts = [d.strip().strip("[]") for d in (direction or "").split(",")]
    return "".join(f"[{d}] " for d in parts if d)


def spoken_text(text: str) -> str:
    """The words a line speaks: a leading "Name:" speaker tag marks the speaker, not spoken aloud."""
    head, sep, rest = text.partition(":")
    return rest.strip() if sep and len(head) <= 24 and " " not in head.strip() else text.strip()


def requests(script: Script, root: Path) -> list[Request]:
    """One request per spoken line, in order, each with its neighbours for natural joins."""
    cfg = config(root)["elevenlabs"]
    lines = [ln for ln in script.lines if ln.kind in SPOKEN]
    voices = getattr(script, "voices", {}) or {}
    out = []
    vids = [voices.get(ln.who) or voices.get("narrator") or cfg["voice_id"] for ln in lines]
    for i, ln in enumerate(lines):
        vid = vids[i]

        def same(j: int, vid: str = vid) -> bool:
            return 0 <= j < len(lines) and vids[j] == vid

        out.append(
            Request(
                id=ln.id,
                text=spoken_text(ln.text),
                voice_id=vid,
                model_id=cfg["model_id"],
                settings=dict(cfg["settings"]),
                seed=int(cfg["seed"]),
                output_format=cfg["output_format"],
                language=script.language or "hi",
                previous_text=spoken_text(lines[i - 1].text) if cfg["stitch"] and same(i - 1) else "",
                next_text=spoken_text(lines[i + 1].text) if cfg["stitch"] and same(i + 1) else "",
                direction=getattr(ln, "direction", "") or "",
            )
        )
    return out


@dataclass
class Plan:
    reuse: list[Request]
    make: list[Request]

    @property
    def chars(self) -> int:
        return sum(len(r.prompt) for r in self.make)


def credits(chars: int, root: Path) -> int:
    """What `chars` characters of speech cost in credits, at config elevenlabs.credits_per_char."""
    return int(round(chars * float(config(root)["elevenlabs"].get("credits_per_char", 1.0))))


def plan(root: Path, slug: str, script: Script) -> Plan:
    have = load_manifest(root, slug)
    vdir = voice_dir(root, slug)
    reuse, make = [], []
    for r in requests(script, root):
        t = have.get(r.id)
        (reuse if t and t.key == r.key and (vdir / t.file).exists() else make).append(r)
    return Plan(reuse, make)


# ---------------------------------------------------------------- measuring
def decode(path: Path) -> np.ndarray:
    """Mono float samples at 48 kHz, through FFmpeg (any format FFmpeg reads)."""
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True)
    if p.returncode != 0 or not p.stdout:
        raise VoiceError(f"cannot decode {path.name}: " + p.stderr.decode("utf-8", "replace")[-300:])
    return np.frombuffer(p.stdout, dtype=np.float32)


def measure(samples: np.ndarray) -> dict:
    n = len(samples)
    peak = float(np.max(np.abs(samples))) if n else 0.0
    win = int(SR * 0.02)
    if n < win:
        return {"duration": n / SR, "lead": n / SR, "tail": 0.0, "peak_dbfs": -120.0}
    frames = samples[: n - n % win].reshape(-1, win)
    rms_db = 20 * np.log10(np.sqrt(np.mean(frames.astype(np.float64) ** 2, axis=1)) + 1e-9)
    loud = np.nonzero(rms_db > SILENCE_DB)[0]
    if not len(loud):
        return {"duration": n / SR, "lead": n / SR, "tail": 0.0, "peak_dbfs": round(20 * np.log10(peak + 1e-9), 2)}
    return {
        "duration": round(n / SR, 3),
        "lead": round(loud[0] * win / SR, 3),
        "tail": round(max(0.0, n / SR - (loud[-1] + 1) * win / SR), 3),
        "peak_dbfs": round(20 * np.log10(peak + 1e-9), 2),
    }


def words_from_alignment(al: dict) -> list[list]:
    """[[word, start, end], ...] from per-character times; punctuation joins its word."""
    chars = al.get("characters") or []
    s = al.get("character_start_times_seconds") or []
    e = al.get("character_end_times_seconds") or []
    out, cur, t0, t1 = [], "", None, None
    for ch, a, b in zip(chars, s, e, strict=False):
        if ch.isspace():
            if cur.strip():
                out.append([cur, round(t0, 3), round(t1, 3)])
            cur, t0 = "", None
            continue
        if t0 is None:
            t0 = a
        cur, t1 = cur + ch, b
    if cur.strip() and t0 is not None:
        out.append([cur, round(t0, 3), round(t1, 3)])
    strip = "।॥,.!?;:\"'()-–—"
    return [[w.strip(strip), a, b] for w, a, b in out if w.strip(strip)]


def normalize_words(raw) -> list[list]:
    """[[word, start, end], ...] from the shapes providers give: [[w, s, e]], [{"word"|"text",
    "start", "end"}], or {"words": [...]}. Audio tags ("[warmly]") and bare punctuation are
    dropped: they are performance, not words on screen."""
    if isinstance(raw, dict):
        raw = raw.get("words") or raw.get("alignment") or []
    strip = "।॥,.!?;:\"'()-–—"
    out = []
    for w in raw or []:
        if isinstance(w, dict):
            word, a, b = w.get("word") or w.get("text") or "", w.get("start"), w.get("end")
            if w.get("type") not in (None, "word"):
                continue
        else:
            word, a, b = w[0], w[1], w[2]
        word = str(word).strip()
        if not word or word.startswith("[") or a is None or b is None:
            continue
        word = word.strip(strip)
        if word:
            out.append([word, round(float(a), 3), round(float(b), 3)])
    return out


def check(t: TakeInfo, root: Path) -> list[str]:
    """Problems with one take, by config voice_qa; empty when it is fine to use."""
    q = config(root)["voice_qa"]
    bad = []
    if t.lead > q["max_lead_silence_s"]:
        bad.append(f"{t.id}: {t.lead:.2f} s of silence before the words")
    if t.tail > q["max_tail_silence_s"]:
        bad.append(f"{t.id}: {t.tail:.2f} s of silence after the words")
    if t.peak_dbfs > q["max_peak_dbfs"]:
        bad.append(f"{t.id}: peaks at {t.peak_dbfs:.1f} dBFS (clipped)")
    if t.speech <= 0.05:
        bad.append(f"{t.id}: no speech in the take")
    return bad


def file_sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _info(r_id: str, text: str, file: Path, *, key: str, source: str, words=None, **kw) -> TakeInfo:
    m = measure(decode(file))
    speech = max(1e-3, m["duration"] - m["lead"] - m["tail"])
    return TakeInfo(
        id=r_id,
        file=file.name,
        key=key,
        text=text,
        chars=len(text),
        rate=round(aksharas(text) / speech, 2),
        words=words or [],
        source=source,
        sha256=file_sha256(file),
        **m,
        **kw,
    )


# ---------------------------------------------------------------- making
@dataclass
class Result:
    takes: dict[str, TakeInfo]
    made: list[str]
    reused: list[str]
    chars_spent: int
    problems: list[str]


def synthesize(root: Path, slug: str, script: Script, client: ElevenLabs | None, *, budget: int | None = None, log=print) -> Result:
    """Make every take that is missing or stale, check each, retake a failing one with the next
    seed (config voice_qa.retakes times), and write the manifest. `budget` caps the characters
    this call may spend; with no client, only reuse is possible and missing lines are problems."""
    p = plan(root, slug, script)
    have = load_manifest(root, slug)
    vdir = voice_dir(root, slug)
    vdir.mkdir(parents=True, exist_ok=True)
    takes = {r.id: have[r.id] for r in p.reuse}
    made, spent, problems = [], 0, []
    retakes = int(config(root)["voice_qa"]["retakes"])
    if p.make and client is None:
        return Result(takes, [], [r.id for r in p.reuse], 0, [f"{r.id}: no take yet" for r in p.make])
    if budget is not None and p.chars > budget:
        raise VoiceQuotaError(f"{p.chars} characters to make, {budget} allowed")
    for r in p.make:
        info, issues = None, []
        for k in range(retakes + 1):
            seed = r.seed + k
            if budget is not None and spent + len(r.prompt) > budget:
                issues.append(f"{r.id}: no budget left for a retake")
                break
            log(f"      voice {r.id}: {len(r.prompt)} chars" + (f" (retake {k})" if k else ""))
            take = client.speak(
                r.prompt,
                voice_id=r.voice_id,
                model_id=r.model_id,
                settings=r.settings,
                seed=seed,
                output_format=r.output_format,
                language_code=r.language,
                previous_text=r.previous_text,
                next_text=r.next_text,
            )
            spent += take.chars
            f = vdir / r.file
            f.write_bytes(take.audio)
            info = _info(
                r.id,
                r.text,
                f,
                key=r.key,
                source="elevenlabs",
                words=words_from_alignment(take.alignment),
                voice_id=r.voice_id,
                model_id=r.model_id,
                seed=seed,
                request_id=take.request_id,
                history_item_id=take.history_item_id,
                settings=dict(r.settings),
                output_format=r.output_format,
                language=r.language,
                previous_text=r.previous_text,
                next_text=r.next_text,
                direction=r.direction,
            )
            issues = check(info, root)
            if not issues:
                break
        if info is not None:
            takes[r.id] = info
            made.append(r.id)
            save_manifest(root, slug, {**have, **takes})  # never lose a paid take to a later failure
        problems += issues
    keep = {r.id for r in requests(script, root)}
    takes = {k: v for k, v in takes.items() if k in keep}
    save_manifest(root, slug, takes)
    _prune(vdir, takes)
    return Result(takes, made, [r.id for r in p.reuse], spent, problems)


def import_take(root: Path, slug: str, script: Script, line_id: str, src: Path, *, made: dict | None = None, words=None) -> TakeInfo:
    """Bring in a take made elsewhere for one spoken line; it is measured and checked like any
    other, keyed to the current request so a later text change marks it stale. `made` records
    how it was made (voice_id, model_id, settings, seed, history_item_id, request_id, note), so
    the take can be fetched again or remade the same way. `words` are the provider's word
    timings for the take (any shape `normalize_words` reads); they drive subtitles and lip-sync."""
    req = next((r for r in requests(script, root) if r.id == line_id), None)
    if req is None:
        raise VoiceError(f"{line_id!r} is not a spoken line of the script")
    vdir = voice_dir(root, slug)
    vdir.mkdir(parents=True, exist_ok=True)
    dst = vdir / f"{line_id}-{req.key[:12]}{src.suffix.lower() or '.mp3'}"
    shutil.copyfile(src, dst)
    allowed = {"voice_id", "model_id", "settings", "seed", "history_item_id", "request_id", "output_format", "language", "note"}
    extra = {k: v for k, v in (made or {}).items() if k in allowed and v not in (None, "")}
    info = _info(line_id, req.text, dst, key=req.key, source="import", words=normalize_words(words), direction=req.direction, **extra)
    takes = load_manifest(root, slug)
    takes[line_id] = info
    save_manifest(root, slug, takes)
    _prune(vdir, takes)
    return info


# ---------------------------------------------------------------- getting a take back
@dataclass
class Restore:
    present: list[str]
    restored: list[str]
    missing: list[str]  # with why


def restore(root: Path, slug: str, client: ElevenLabs | None, *, log=print) -> Restore:
    """Make sure every take in the manifest is on disk and is the very file that was approved.
    A missing or changed take is fetched again from the ElevenLabs history (free) by its history
    id, or found there by its request id or exact text. Nothing is ever generated here."""
    vdir = voice_dir(root, slug)
    present, restored, missing = [], [], []
    for line, t in sorted(load_manifest(root, slug).items()):
        f = vdir / t.file
        if f.exists() and (not t.sha256 or file_sha256(f) == t.sha256):
            present.append(line)
            continue
        if t.derived_from and (vdir / t.derived_from).exists():
            # a stretched take is made again from its recorded original (free, and exact in time)
            from .retime import stretch

            stretch(vdir / t.derived_from, f, t.tempo)
            log(f"      voice {line}: stretched again from {t.derived_from}")
            restored.append(line)
            continue
        if client is None:
            missing.append(f"{line}: {t.file} is {'changed' if f.exists() else 'missing'} and no ElevenLabs key is set to fetch it")
            continue
        hid = t.history_item_id or client.find_history(request_id=t.request_id, text=t.text, voice_id=t.voice_id)
        if not hid:
            missing.append(f"{line}: {t.file} is not in the ElevenLabs history any more")
            continue
        try:
            audio = client.history_audio(hid)
        except VoiceError as e:
            missing.append(f"{line}: {t.file} could not be fetched from the history ({e})")
            continue
        vdir.mkdir(parents=True, exist_ok=True)
        if t.sha256 and hashlib.sha256(audio).hexdigest() != t.sha256:
            # keep it beside the take for a person to listen to; it does not replace the approved file
            aside = f.with_name(f"{f.stem}.history{f.suffix}")
            aside.write_bytes(audio)
            missing.append(f"{line}: the history audio for {hid} differs from the approved take; saved as {aside.name} to compare")
            continue
        f.write_bytes(audio)
        log(f"      voice {line}: fetched from history {hid}")
        restored.append(line)
    return Restore(present, restored, missing)


def _prune(vdir: Path, takes: dict[str, TakeInfo]) -> None:
    """Remove take files no line uses any more (paid audio stays until replaced)."""
    used = {t.file for t in takes.values()} | {t.derived_from for t in takes.values() if t.derived_from} | {"manifest.json"}
    for f in vdir.iterdir():
        if f.is_file() and f.name not in used and f.suffix.lower() in (".mp3", ".wav", ".m4a", ".ogg", ".flac"):
            f.unlink()
