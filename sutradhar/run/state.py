"""A run's memory: episodes/<slug>/state.json says which stage is done, on which inputs, after
how many tries and at what cost, so a run that is stopped or killed carries on where it was.

A stage counts as done only for the inputs it ran on. When an input file changes (a fixed
dossier, an edited film.mjs), that stage and every stage after it run again; a done stage
whose inputs are unchanged is never repeated, so paid work (voice, renders) is not paid twice.
"""

from __future__ import annotations

import hashlib
import json
import os
import tempfile
from pathlib import Path
from typing import Literal

from pydantic import BaseModel

from ..ledger import now

STAGES = ("start", "research", "tell", "go_ahead", "voice", "plan", "film", "look", "make", "review", "release")
StageStatus = Literal["pending", "done", "skipped", "needs_author", "ask_owner", "blocked", "failed"]
STATE_FILE = "state.json"
LOCK_FILE = ".run.lock"


class StageState(BaseModel):
    status: StageStatus = "pending"
    attempts: int = 0  # fixes of the fault it last failed on
    tries: int = 0  # how many times the run has worked on it
    minutes: float = 0  # how long it took, the owner's answers and long breaks aside
    inputs: str = ""  # hash of the input files when the stage was done
    at: str = ""
    detail: str = ""
    outputs: dict = {}


class RunState(BaseModel):
    slug: str
    story_id: str = ""
    run_id: str = ""
    started_at: str = ""
    updated_at: str = ""
    stages: dict[str, StageState] = {}
    costs: dict[str, float] = {}  # voice_chars, renders, render_seconds, ...
    asked: dict[str, str] = {}  # {stage: digest of what the owner was last shown there}, until they say yes
    seen_at: str = ""  # when a call last ended
    log: list[dict] = []  # {at, stage, status, detail}

    def stage(self, name: str) -> StageState:
        return self.stages.setdefault(name, StageState())

    def add_cost(self, key: str, amount: float) -> None:
        self.costs[key] = round(self.costs.get(key, 0) + amount, 3)

    def reset_after(self, name: str) -> list[str]:
        """Mark every stage after `name` pending again; returns the ones that were done."""
        out = []
        for later in STAGES[STAGES.index(name) + 1 :]:
            st = self.stages.get(later)
            if st and st.status in ("done", "skipped"):
                out.append(later)
                st.status, st.inputs = "pending", ""
        return out

    def effort(self) -> dict[str, dict]:
        """What each stage took: how many tries, how many minutes."""
        return {k: {"tries": s.tries, "minutes": round(s.minutes, 1)} for k in STAGES if (s := self.stages.get(k)) and s.tries}

    def note(self, stage: str, status: str, detail: str) -> None:
        self.log.append({"at": now(), "stage": stage, "status": status, "detail": detail[:300]})
        self.log = self.log[-200:]


def state_path(edir: Path) -> Path:
    return edir / STATE_FILE


def load_state(edir: Path, slug: str) -> RunState:
    p = state_path(edir)
    if p.exists():
        return RunState(**json.loads(p.read_text(encoding="utf-8")))
    return RunState(slug=slug)


def save_state(edir: Path, st: RunState) -> None:
    """Write atomically: a run killed mid-write leaves the old state, never half a file."""
    st.updated_at = now()
    edir.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=edir, prefix=".state.", suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(json.dumps(st.model_dump(), indent=2, ensure_ascii=False) + "\n")
    os.replace(tmp, state_path(edir))


def hash_inputs(paths: list[Path]) -> str:
    """One hash over the files (and every file under the folders) named, missing ones included,
    so creating, changing or deleting any of them changes it."""
    h = hashlib.sha256()
    for p in paths:
        files = sorted(x for x in p.rglob("*") if x.is_file() and "__pycache__" not in x.parts) if p.is_dir() else [p]
        for f in files:
            h.update(str(f.name if f == p else f.relative_to(p)).encode())
            h.update(f.read_bytes() if f.exists() else b"<missing>")
    return h.hexdigest()[:16]


class Lock:
    """episodes/<slug>/.run.lock: one run per episode at a time. A lock whose process has gone
    is taken over."""

    def __init__(self, edir: Path):
        self.path = edir / LOCK_FILE

    def __enter__(self) -> Lock:
        if self.path.exists():
            try:
                pid = int(json.loads(self.path.read_text(encoding="utf-8")).get("pid", 0))
            except (ValueError, OSError):
                pid = 0
            if pid and pid != os.getpid() and _alive(pid):
                raise RuntimeError(f"another run (pid {pid}) is working on this episode; wait for it or delete {self.path}")
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(json.dumps({"pid": os.getpid(), "at": now()}), encoding="utf-8")
        return self

    def __exit__(self, *exc) -> None:
        self.path.unlink(missing_ok=True)


def _alive(pid: int) -> bool:
    """Is process `pid` still running? Never signals it: on Windows os.kill(pid, 0) would
    terminate the process, so Windows asks the kernel for its exit code instead."""
    if pid <= 0:
        return False
    if os.name == "nt":
        import ctypes

        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)  # type: ignore[attr-defined]
        handle = kernel32.OpenProcess(0x1000, False, pid)  # PROCESS_QUERY_LIMITED_INFORMATION
        if not handle:
            return ctypes.get_last_error() == 5  # access denied: it exists, owned by someone else
        try:
            code = ctypes.c_ulong()
            if not kernel32.GetExitCodeProcess(handle, ctypes.byref(code)):
                return True
            return code.value == 259  # STILL_ACTIVE
        finally:
            kernel32.CloseHandle(handle)
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    return True
