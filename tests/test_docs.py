"""The docs stay true: every command they show parses, every file they name exists, every
config key and stage anchor they point at is real."""

from __future__ import annotations

import re
import shlex

import pytest
import yaml

from sutradhar.cli import build_parser
from sutradhar.config import config
from sutradhar.paths import ROOT
from sutradhar.run.state import STAGES

DOCS = [ROOT / "README.md", ROOT / "AGENTS.md", ROOT / ".claude" / "commands" / "next-video.md", *sorted((ROOT / "docs").glob("*.md"))]
CMD = re.compile(r"python -m sutradhar ([^`\n#]*)")
PLACEHOLDER = {"<slug>": "x", "<story>": "x", "<id>": "x", "<other>": "y", "<N>": "1", "<line>": "l1", "<file>": "f.mp3", "<idea or id>": "x"}
PATH = re.compile(r"`((?:docs|sutradhar|engine|ledger|tests|\.claude)/[\w./-]+|[\w-]+\.(?:md|yaml|toml))`")


def snippets(text: str):
    """Inline code (joined across a wrapped line) and code-block lines (cut before a comment
    column of two or more spaces)."""
    blocks = re.findall(r"```[a-z]*\n(.*?)```", text, re.S)
    for b in blocks:
        for line in b.splitlines():
            yield re.split(r"\s{2,}", line.strip())[0]
    for span in re.findall(r"`([^`]+)`", re.sub(r"```.*?```", "", text, flags=re.S)):
        yield " ".join(span.split())


def commands():
    for doc in DOCS:
        for line in snippets(doc.read_text(encoding="utf-8")):
            for m in CMD.finditer(line):
                cmd = m.group(1).strip()
                if not cmd or "|" in cmd or "[" in cmd or "..." in cmd.replace('"..."', ""):
                    continue  # synopsis lines (alternatives, optional parts) are checked by --help
                for k, v in PLACEHOLDER.items():
                    cmd = cmd.replace(k, v)
                if "<" in cmd:
                    continue
                yield pytest.param(doc.name, cmd, id=f"{doc.name}:{cmd[:40]}")


@pytest.mark.parametrize("doc, cmd", list(commands()))
def test_every_documented_command_parses(doc, cmd):
    try:
        build_parser().parse_args(shlex.split(cmd))
    except SystemExit as e:
        pytest.fail(f"{doc}: `python -m sutradhar {cmd}` does not parse ({e})")


def test_every_documented_path_exists():
    missing = []
    for doc in DOCS:
        for p in PATH.findall(doc.read_text(encoding="utf-8")):
            if "<" in p:
                continue
            where = [ROOT / p.split("#")[0], ROOT / "sutradhar" / "starter" / p]
            if p == "REVIEW.md" or any(w.exists() for w in where):  # REVIEW.md is written into each review pack
                continue
            missing.append(f"{doc.name}: {p}")
    assert not missing, missing


def test_every_documented_config_key_exists():
    cfg = config()
    control = yaml.safe_load((ROOT / "ledger" / "control.yaml").read_text(encoding="utf-8"))
    bad = []
    for doc in DOCS:
        for sec, key in re.findall(r"`([a-z_]+)\.([a-z_]+)`", doc.read_text(encoding="utf-8")):
            if sec in cfg and isinstance(cfg[sec], dict) and key not in cfg[sec]:
                bad.append(f"{doc.name}: {sec}.{key}")
    for key in ("publish_slot", "timezone", "publishing", "channel_id", "playlist_id", "paused"):
        assert key in control, f"ledger/control.yaml lacks {key}"
    assert not bad, bad


def test_local_markdown_links_and_headings():
    for doc in DOCS:
        for href in re.findall(r"\]\(([^)]+)\)", doc.read_text(encoding="utf-8")):
            if "://" in href:
                continue
            path, _, anchor = href.partition("#")
            dest = doc.parent / path if path else doc
            assert dest.exists(), f"{doc.name}: {href}"
            if anchor:
                headings = re.findall(r"^#{1,6} +(.+)$", dest.read_text(encoding="utf-8"), re.M)
                assert anchor in {re.sub(r"[^\w -]", "", h.lower()).replace(" ", "-") for h in headings}, f"{doc.name}: {href}"


def test_every_stage_has_a_runbook_section_and_integrations_anchors_exist():
    runbook = (ROOT / "docs" / "RUNBOOK.md").read_text(encoding="utf-8")
    heads = set(re.findall(r"^## (\w+)$", runbook, re.M))
    assert set(STAGES) <= heads, set(STAGES) - heads
    integ = (ROOT / "docs" / "INTEGRATIONS.md").read_text(encoding="utf-8")
    assert re.search(r"^## ElevenLabs$", integ, re.M) and re.search(r"^## YouTube$", integ, re.M)


def test_the_docs_match_the_approved_decisions():
    """Section 7 of the plan: 6:30 PM IST, not for kids, studio-pipeline only, no schedule for production."""
    assert yaml.safe_load((ROOT / "ledger" / "control.yaml").read_text(encoding="utf-8"))["publish_slot"] == "18:30"
    cfg = config()
    assert cfg["channel"]["made_for_kids"] is False and cfg["git"]["branch"] == "studio-pipeline"
    text = "\n".join(d.read_text(encoding="utf-8") for d in DOCS)
    assert "6:30 PM IST" in text and "never touch `main`" in text
    assert "Task Scheduler" not in text and "cron" not in text.lower()
