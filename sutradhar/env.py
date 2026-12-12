"""Secrets: read from the process environment first, then from `.env.local` at the repository
root (gitignored). Values are never logged, printed or written anywhere else; errors name the
variable, never its value.

    ELEVENLABS_API_KEY       voice (phase 4)
    YOUTUBE_CLIENT_ID        Google Cloud OAuth desktop client (phase 7)
    YOUTUBE_CLIENT_SECRET
    YOUTUBE_REFRESH_TOKEN    written by `python -m sutradhar youtube auth`
"""

from __future__ import annotations

import os
import secrets
from pathlib import Path

ENV_FILE = ".env.local"


def parse_env(text: str) -> dict[str, str]:
    """KEY=value lines; quotes, `export ` and trailing comments are handled; nothing is evaluated."""
    out: dict[str, str] = {}
    for line in text.splitlines():
        s = line.strip()
        if not s or s.startswith("#") or "=" not in s:
            continue
        if s.startswith("export "):
            s = s[7:].lstrip()
        key, raw = s.split("=", 1)
        key, raw = key.strip(), raw.strip()
        if raw[:1] in ("'", '"') and raw.find(raw[0], 1) != -1:
            val = raw[1 : raw.find(raw[0], 1)]
        else:
            val = raw.split(" #", 1)[0].strip()
        out[key] = val
    return out


def env_file(root: Path) -> Path:
    return Path(root) / ENV_FILE


def load_env(root: Path) -> dict[str, str]:
    p = env_file(root)
    return parse_env(p.read_text(encoding="utf-8-sig")) if p.is_file() else {}


def secret(root: Path, name: str) -> str:
    """The value of `name`, or "" when it is not set anywhere."""
    return (os.environ.get(name) or load_env(root).get(name) or "").strip()


def has(root: Path, *names: str) -> bool:
    return all(secret(root, n) for n in names)


def set_secret(root: Path, name: str, value: str) -> None:
    """Write or replace one KEY="value" line in .env.local, atomically, keeping every other line."""
    value = value.strip()
    if not value or any(c in value for c in '\r\n"'):
        raise ValueError(f"refusing to write an empty or malformed {name}")
    p = env_file(root)
    lines = p.read_text(encoding="utf-8-sig").splitlines(keepends=True) if p.exists() else []
    new, done = f'{name}="{value}"\n', False
    for i, line in enumerate(lines):
        s = line.strip()
        s = s[7:].lstrip() if s.startswith("export ") else s
        if not s.startswith("#") and "=" in s and s.split("=", 1)[0].strip() == name:
            lines[i], done = new, True
    if not done:
        if lines and not lines[-1].endswith("\n"):
            lines[-1] += "\n"
        lines.append(new)
    tmp = p.with_name(f".{p.name}.{secrets.token_hex(4)}.tmp")
    tmp.write_text("".join(lines), encoding="utf-8", newline="")
    os.replace(tmp, p)


def redact(text: str, root: Path) -> str:
    """Replace any secret value that appears in `text` (an error body, a log line) with ***."""
    for k, v in {**load_env(root), **{k: v for k, v in os.environ.items() if k.startswith(("YOUTUBE_", "ELEVENLABS_"))}}.items():
        if v and len(v) >= 8 and (k.startswith(("YOUTUBE_", "ELEVENLABS_"))):
            text = text.replace(v, "***")
    return text
