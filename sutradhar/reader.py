"""The fresh reader: someone who has never met the story, asked what a viewer would feel.

A writer who marks its own work always passes. So the tellings, the script and the choice between
topics are read by another mind with nothing in its context but the text itself: the first of
config.yaml `reader.with` that is on this machine, started in an empty folder, once per question.

Every question is a file, build/<slug>/reading/<question>.md, and so is its answer beside it
(<question>.json). A question already answered is never asked again, so a read that stops halfway
carries on. When no reader is on the machine, the questions wait there: give each one, alone, to a
helper that has seen nothing else, and save its answer in the file named.

What was read is kept in episodes/<slug>/01_story/reading.yaml, for the exact words it was read on.
"""

from __future__ import annotations

import hashlib
import json
import os
import random
import re
import shutil
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ValidationError

from .config import config
from .documents import Dossier, Story, Tellings, read_yaml, script_digest
from .paths import build_dir, episode_dir

FILE = "01_story/reading.yaml"
PROMPTS = Path(__file__).parent / "prompts"
HEAD = """# What a fresh reader made of the story, written by `run`. Yours to fill in: `answers`, the points you
# leave standing and why ({name of the point: why}). A changed script is read again.
"""


class NoReader(RuntimeError):
    """The questions no reader on this machine has answered."""

    def __init__(self, waiting: list[Path], tried: list[str]):
        self.waiting, self.tried = waiting, tried
        super().__init__("; ".join(tried) or "no reader is on this machine")


# ---------------------------------------------------------------- what is kept
class Point(BaseModel):
    line: str  # a moment's id
    why: str


class Shape(BaseModel):
    opening: Literal["question", "action", "image", "statement", "speech"]
    turn: Literal["reveal", "choice", "reversal", "rescue", "loss", "none"]
    ending: Literal["picture", "speech", "consequence", "reveal", "moral", "fact", "request", "question"]


class Stop(BaseModel):
    after: str  # the moment it had heard up to
    stay: bool
    why: str
    expect: str = ""


class Whole(BaseModel):
    retell: str
    chooser: str
    over_at: str  # the moment the story was over for it
    cut: list[Point] = []
    confusing: list[Point] = []
    out_of_place: list[Point] = []
    missing: list[str] = []
    shape: Shape
    verdict: Literal["tell", "rewrite"]
    why: str


class Choice(BaseModel):
    of: str  # digest of the tellings
    by: str
    keep: str
    why: str
    expects: dict[str, str] = {}


class Reading(BaseModel):
    tellings: Choice | None = None
    script: str = ""  # digest of the script it read
    round: int = 0  # how many scripts of this story it has read
    by: str = ""
    stops: list[Stop] = []
    whole: Whole | None = None
    invented: list[Point] = []
    answers: dict[str, str] = {}


# ---------------------------------------------------------------- what a reader replies
class _Point(BaseModel):
    line: int
    why: str


class _Stop(BaseModel):
    stay: bool
    why: str
    expect: str = ""


class _Whole(BaseModel):
    retell: str
    chooser: str
    over_at: int
    cut: list[_Point] = []
    confusing: list[_Point] = []
    out_of_place: list[_Point] = []
    missing: list[str] = []
    shape: Shape
    verdict: Literal["tell", "rewrite"]
    why: str


class _Facts(BaseModel):
    invented: list[_Point] = []


class _Choice(BaseModel):
    keep: str
    why: str
    expects: dict[str, str] = {}


class _Order(BaseModel):
    order: list[str]
    why: dict[str, str] = {}


@dataclass
class Question:
    name: str
    prompt: str
    reply: type[BaseModel]

    def file(self, folder: Path) -> Path:
        return folder / f"{self.name}-{hashlib.sha256(self.prompt.encode()).hexdigest()[:10]}.md"


# ---------------------------------------------------------------- asking
def _json_in(text: str) -> dict:
    """The JSON object in a reply, whatever a command line wraps around it."""
    text = text.strip()
    try:
        d = json.loads(text)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", text, re.S)
        if not m:
            raise ValueError(f"no JSON in the reply: {text[:120]!r}") from None
        d = json.loads(m.group(0))
    if not isinstance(d, dict):
        raise ValueError("the reply is not a JSON object")
    if d.get("is_error"):
        raise ValueError(str(d.get("result"))[:200])
    for k in ("response", "result", "text"):  # the envelope of a command's --output-format json
        if isinstance(d.get(k), str) and "{" in d[k]:
            return _json_in(d[k])
    return d


def _run(command: list[str], prompt: str, timeout: float) -> str:
    """One question to one reader, in an empty folder, so nothing of this project reaches it."""
    exe = shutil.which(command[0])
    given = any("{prompt}" in a for a in command)
    argv = [exe, *(a.replace("{prompt}", prompt) for a in command[1:])]
    with tempfile.TemporaryDirectory() as empty:
        p = subprocess.run(
            argv,
            input="" if given else prompt,
            cwd=empty,
            capture_output=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
            env=os.environ | {"PWD": empty},
        )
    if p.returncode and "{" not in p.stdout:
        raise ValueError((p.stderr or p.stdout).strip()[-200:] or f"exit code {p.returncode}")
    return p.stdout


def _answer(root: Path, folder: Path, q: Question) -> tuple[BaseModel, str] | list[str]:
    """The reply and who gave it, or why nobody did."""
    f = q.file(folder)
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(q.prompt, encoding="utf-8")
    kept = f.with_suffix(".json")
    if kept.exists():
        try:
            d = _json_in(kept.read_text(encoding="utf-8"))
            by = d.pop("by", "a clean helper")
            return q.reply(**d), by
        except (ValueError, ValidationError) as e:
            return [f"{kept.name} does not answer the question: {str(e)[:200]}"]
    cfg, tried = config(root)["reader"], []
    for r in cfg["with"]:
        if not shutil.which(r["command"][0]):
            tried.append(f"{r['name']}: `{r['command'][0]}` is not on this machine")
            continue
        try:
            got = q.reply(**_json_in(_run(r["command"], q.prompt, cfg["timeout_s"])))
        except (ValueError, ValidationError, OSError, subprocess.TimeoutExpired) as e:
            tried.append(f"{r['name']}: {str(e)[:200]}")
            continue
        kept.write_text(json.dumps({"by": r["name"], **got.model_dump()}, ensure_ascii=False, indent=1), encoding="utf-8")
        return got, r["name"]
    return tried


def ask(root: Path, folder: Path, questions: list[Question]) -> tuple[list, str]:
    """Every answer, in order, and who gave them. Raises NoReader with the questions still open."""
    with ThreadPoolExecutor(max_workers=len(questions)) as pool:
        got = list(pool.map(lambda q: _answer(root, folder, q), questions))
    waiting = [q.file(folder) for q, a in zip(questions, got, strict=True) if isinstance(a, list)]
    if waiting:
        raise NoReader(waiting, sorted({t for a in got if isinstance(a, list) for t in a}))
    return [a for a, _ in got], ", ".join(sorted({by for _, by in got}))


def _prompt(name: str, **parts: str) -> str:
    text = (PROMPTS / f"{name}.md").read_text(encoding="utf-8")
    for k, v in parts.items():
        text = text.replace("{{" + k + "}}", v)
    return text


def _digest(*parts: str) -> str:
    return hashlib.sha256("|".join(parts).encode("utf-8")).hexdigest()[:12]


def _letters(ids: list[str], seed: str) -> dict[str, str]:
    """{letter: id}, in an order that says nothing of the writer's (the same for the same text)."""
    mixed = sorted(ids)
    random.Random(seed).shuffle(mixed)
    return {chr(65 + i): x for i, x in enumerate(mixed)}


# ---------------------------------------------------------------- the reading of a film
def load(root: Path, slug: str) -> Reading | None:
    p = episode_dir(root, slug) / FILE
    return Reading(**(read_yaml(p.read_text(encoding="utf-8")) or {})) if p.exists() else None


def _save(root: Path, slug: str, r: Reading) -> Reading:
    body = yaml.safe_dump(r.model_dump(exclude_none=True), allow_unicode=True, sort_keys=False, width=110)
    (episode_dir(root, slug) / FILE).write_text(HEAD + body, encoding="utf-8")
    return r


def folder(root: Path, slug: str) -> Path:
    return build_dir(root, slug) / "reading"


def read_tellings(root: Path, slug: str, t: Tellings) -> Choice:
    """Which telling a stranger would keep watching, shown unlabelled and out of order."""
    r = load(root, slug) or Reading()
    told = {x.id: f"First words: {x.starts.strip()}\n{x.pitch.strip()}" for x in t.tellings}
    of = _digest(*told.values())
    if r.tellings and r.tellings.of == of:
        return r.tellings
    names = _letters(list(told), of)
    shown = "\n\n".join(f"{a}.\n{told[i]}" for a, i in names.items())
    (c,), by = ask(root, folder(root, slug), [Question("tellings", _prompt("tellings", count=str(len(names)), tellings=shown), _Choice)])
    keep = names.get(c.keep.strip().strip(".")[:1].upper(), "")
    if not keep:
        raise ValueError(f"the reader chose {c.keep!r}, which is none of {sorted(names)}")
    r.tellings = Choice(of=of, by=by, keep=keep, why=c.why, expects={names[k]: v for k, v in c.expects.items() if k in names})
    return _save(root, slug, r).tellings


def _shown(slots: list, *, numbered: bool = True, own: bool = False) -> list[str]:
    out = []
    for n, x in enumerate(slots, 1):
        m, parts = x.moment, []
        if m.show.strip():
            parts.append(f"[picture: {m.show.strip()}]")
        if m.say.strip():
            parts.append(m.say.strip())
        quiet = x.end - x.spoken
        if quiet >= 0.8:
            parts.append(f"[silence, {quiet:.1f} s]")
        mark = "* " if own and m.kind == "telling" and m.say.strip() else ""
        out.append((f"{n}. ({x.start:.0f} s) " if numbered else "") + mark + " ".join(parts))
    return out


def _stops(slots: list, cfg: dict) -> list[int]:
    """How many moments the reader has met at each stop: the opening alone, where most viewers leave,
    then spread over the film and never its end."""
    n, stops = len(slots), cfg["stops"]
    opening = sum(x.start < cfg["opening_s"] for x in slots)
    return sorted({max(1, opening), *(max(1, round(n * k / stops)) for k in range(1, stops))} - {n})


def script_questions(root: Path, story: Story, dossier: Dossier | None, slots: list) -> list[Question]:
    so_far = _shown(slots, numbered=False)
    qs = [Question(f"stop-{k}", _prompt("stop", so_far="\n".join(so_far[:k])), _Stop) for k in _stops(slots, config(root)["reader"])]
    qs.append(Question("script", _prompt("script", script="\n".join(_shown(slots)), length=f"{slots[-1].end:.0f}"), _Whole))
    if dossier and any(m.kind == "telling" and m.say.strip() for m in story.moments):
        facts = "\n".join(f'- {f.claim} ({f.ref}: "{f.quote.strip()}")' for f in dossier.facts)
        qs.append(Question("facts", _prompt("facts", facts=facts, script="\n".join(_shown(slots, own=True))), _Facts))
    return qs


def read_script(root: Path, slug: str, story: Story, dossier: Dossier | None, slots: list) -> Reading:
    """The script read by a stranger: a few lines at a time, then whole, then against its sources."""
    r, digest = load(root, slug) or Reading(), script_digest(story.script)
    if r.script == digest and r.whole is not None:
        return r
    ids = [x.id for x in slots]

    def at(n: int) -> str:
        return ids[min(max(n, 1), len(ids)) - 1]

    def named(ps) -> list[Point]:
        return [Point(line=at(p.line), why=p.why) for p in ps]

    questions = script_questions(root, story, dossier, slots)
    got, by = ask(root, folder(root, slug), questions)
    replies = {q.name: a for q, a in zip(questions, got, strict=True)}
    w = replies["script"]
    r.script, r.round, r.by, r.answers = digest, r.round + 1, by, {}
    r.stops = [Stop(after=at(int(k[5:])), **a.model_dump()) for k, a in replies.items() if k.startswith("stop-")]
    lists = {k: named(getattr(w, k)) for k in ("cut", "confusing", "out_of_place")}
    r.whole = Whole(**w.model_dump(exclude={"over_at", *lists}), over_at=at(w.over_at), **lists)
    r.invented = named(replies["facts"].invented) if "facts" in replies else []
    return _save(root, slug, r)


# ---------------------------------------------------------------- the choice between topics
def order_topics(root: Path, path: Path, proposals: list) -> list[str]:
    """The proposals' story ids, the one to make first. Kept beside the research as <name>.reading.json."""
    if len(proposals) < 2:
        return [p.story.id for p in proposals]
    told = {
        p.story.id: f"{p.story.synopsis.strip()}\nWho chooses, and what it costs: {p.choice.strip() or 'not said'}\nIts first moment: {p.hook.strip()}"
        for p in proposals
    }
    of, kept = _digest(*(told[k] for k in sorted(told))), path.with_suffix(".reading.json")
    if kept.exists():
        d = json.loads(kept.read_text(encoding="utf-8"))
        if d["of"] == of:
            return d["order"]
    names = _letters(list(told), of)
    q = Question("topics", _prompt("topics", stories="\n\n".join(f"{a}. {told[i]}" for a, i in names.items())), _Order)
    (o,), by = ask(root, build_dir(root, "_topics") / path.stem, [q])
    order = [names[x] for x in dict.fromkeys(k.strip()[:1].upper() for k in o.order) if x in names]
    order += [i for i in told if i not in order]
    why = {names[k]: v for k, v in o.why.items() if k in names}
    kept.write_text(json.dumps({"of": of, "by": by, "order": order, "why": why}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return order
