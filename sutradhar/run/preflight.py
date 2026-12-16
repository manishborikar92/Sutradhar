"""Pre-flight: everything a run needs, checked before it starts so it never stops halfway for
a missing tool, a full disk, a paused channel or a voice budget it cannot pay.

The voice check reads the ElevenLabs account live when ELEVENLABS_API_KEY is set (tier,
characters left; nothing is spent). Without a key it falls back to a usage record the agent
writes just before the run (`python -m sutradhar preflight --voice-left N`); a record older than
voice.usage_max_age_minutes no longer counts.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from datetime import UTC, datetime
from pathlib import Path

from ..config import config
from ..gates import GateResult
from ..ledger import Ledger, LedgerError, now
from ..ledger.store import parse_time

USAGE_FILE = "build/_voice_usage.json"  # machine-local, not in git


def record_voice_usage(root: Path, chars_left: int, note: str = "") -> dict:
    rec = {"at": now(), "chars_left": int(chars_left), "note": note}
    p = root / USAGE_FILE
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(rec, indent=2), encoding="utf-8")
    return rec


def voice_usage(root: Path) -> dict | None:
    p = root / USAGE_FILE
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def voice_budget(root: Path, needed_chars: int) -> tuple[bool, str]:
    """Can the voice account pay for `needed_chars` times the safety margin? With an API key the
    account is read live (nothing spent); without one, a fresh usage record written with
    `preflight --voice-left N` is used."""
    from ..env import secret
    from ..voice import KEY_NAME, status

    if secret(root, KEY_NAME):
        r = status(root, needed_chars=needed_chars)
        return r.ok, r.reason
    cfg = config(root)["voice"]
    rec = voice_usage(root)
    if not rec:
        return False, "no voice usage record: read the provider's usage and run `python -m sutradhar preflight --voice-left N`"
    age = (datetime.now(UTC) - parse_time(rec["at"])).total_seconds() / 60
    if age > cfg["usage_max_age_minutes"]:
        return False, f"the voice usage record is {age:.0f} min old (max {cfg['usage_max_age_minutes']}): read it again"
    want = int(needed_chars * cfg["margin"])
    if rec["chars_left"] < want:
        return False, f"{rec['chars_left']} voice characters left, this film needs about {want} with margin"
    return True, f"{rec['chars_left']} left, needs about {want}"


def _version(cmd: list[str]) -> str:
    try:
        return subprocess.run(cmd, capture_output=True, encoding="utf-8", errors="replace", timeout=20).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return ""


def _git(root: Path, *args: str) -> str:
    try:
        return subprocess.run(["git", "-C", str(root), *args], capture_output=True, encoding="utf-8", errors="replace", timeout=20).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return ""


def preflight(root: Path, *, mode: str = "offline", needs_render: bool = True, voice_chars: int = 0) -> GateResult:
    """Check run requirements. A positive voice_chars requests a budget check outside offline mode."""
    cfg = config(root)
    g = GateResult("preflight")
    g.add("python", sys.version_info >= (3, 11), f"python {sys.version.split()[0]}, want 3.11+")
    try:
        led = Ledger.load(root)
        g.add("ledger_valid", True)
        g.add("not_paused", not led.control.paused, f"the channel is paused: {led.control.paused_reason or 'see ledger/control.yaml'}")
        stale = [v.slug for v in led.videos if v.status == "claimed" and v.claim and _hours(v.claim.at) > cfg["claims"]["ttl_hours"]]
        g.add("no_stale_claims", not stale, f"claims older than {cfg['claims']['ttl_hours']} h: {stale} (python -m sutradhar ledger release --stale)")
    except (LedgerError, FileNotFoundError) as e:
        g.add("ledger_valid", False, str(e))
    free = shutil.disk_usage(root).free / 1e9
    g.add("disk_space", free >= cfg["run"]["min_free_gb"], f"{free:.1f} GB free, want {cfg['run']['min_free_gb']}+")
    if needs_render:
        node = _version(["node", "--version"])
        major = int(node.lstrip("v").split(".")[0]) if node.lstrip("v")[:1].isdigit() else 0
        g.add("node", major >= 22, f"node {node or 'not found'}, want 22+")
        g.add("ffmpeg", shutil.which("ffmpeg") is not None, "ffmpeg not on PATH")
        g.add("hyperframes", (root / "node_modules" / "hyperframes").exists(), "run `npm install` in the repository")
    want = cfg["git"]["branch"] or "main"
    in_repo = _git(root, "rev-parse", "--is-inside-work-tree") == "true"
    branch = (_git(root, "symbolic-ref", "--short", "HEAD") or _git(root, "rev-parse", "--abbrev-ref", "HEAD")) if in_repo else ""
    ok = (not in_repo) or (branch == want and branch != "master")
    g.add("on_branch", ok, f"on {branch or 'detached HEAD'}: runs write episodes and the ledger; switch to {want}")
    if voice_chars > 0 and mode != "offline":
        ok, why = voice_budget(root, voice_chars)
        g.add("voice_budget", ok, why)
    return g


def _hours(at: str) -> float:
    return (datetime.now(UTC) - parse_time(at)).total_seconds() / 3600
