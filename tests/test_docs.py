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

DOCS = [
    ROOT / "README.md",
    ROOT / "AGENTS.md",
    ROOT / ".claude" / "commands" / "new-video.md",
    *sorted((ROOT / "docs").rglob("*.md")),
    *sorted((ROOT / ".claude" / "skills").rglob("*.md")),
]
CMD = re.compile(r"python -m sutradhar ([^`\n#]*)")
PLACEHOLDER = {"<slug>": "x", "<story>": "x", "<id>": "x", "<other>": "y", "<N>": "1", "<line>": "l1", "<file>": "f.mp3", "<idea or id>": "x"}
PATH = re.compile(r"`((?:docs|sutradhar|theatre|episodes|ledger|research|tests|\.claude)/[\w./-]+|[\w-]+\.(?:md|yaml|toml|mjs|py))`")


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
        if e.code == 0:  # --help
            return
        pytest.fail(f"{doc}: `python -m sutradhar {cmd}` does not parse ({e})")


def test_every_documented_path_exists():
    missing = []
    for doc in DOCS:
        for p in PATH.findall(doc.read_text(encoding="utf-8")):
            if "<" in p:
                continue
            where = [ROOT / p.split("#")[0], ROOT / "sutradhar" / "starter" / p, ROOT / "sutradhar" / p]
            if p == "REVIEW.md" or any(w.exists() for w in where):  # REVIEW.md is written into each review pack
                continue
            missing.append(f"{doc.name}: {p}")
    assert not missing, missing


def test_every_episode_file_the_code_and_the_starter_name_exists():
    """A comment that sends someone to a file nobody writes any more costs them the search."""
    made = {"01_research/topic.yaml", "01_research/quotes.yaml", "01_story/reading.yaml"}  # written by the run, not copied from the starter
    files = [
        ROOT / "config.yaml",
        *DOCS,
        *(p for d in ("sutradhar", "theatre") for x in ("*.py", "*.yaml", "*.mjs") for p in (ROOT / d).rglob(x) if "node_modules" not in p.parts),
    ]
    starter = ROOT / "sutradhar" / "starter"
    gone = [
        f"{f.relative_to(ROOT)}: {n}"
        for f in files
        for n in re.findall(r"\b(0\d_[a-z]+(?:/\w+)?\.yaml)\b", f.read_text(encoding="utf-8"))
        if n not in made and not (starter / n).exists()
    ]
    assert not gone, gone


def test_every_documented_config_key_exists():
    cfg = config()
    control = yaml.safe_load((ROOT / "ledger" / "control.yaml").read_text(encoding="utf-8"))
    bad = []
    for doc in DOCS:
        for sec, key in re.findall(r"`([a-z_]+)\.([a-z_]+)`", doc.read_text(encoding="utf-8")):
            if key in ("mjs", "py", "yaml", "md", "json"):
                continue  # a file name, not a key
            if sec in cfg and isinstance(cfg[sec], dict) and key not in cfg[sec]:
                bad.append(f"{doc.name}: {sec}.{key}")
    for key in ("publish_slot", "timezone", "publishing", "channel_id", "playlists", "paused"):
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


def test_the_run_names_skills_that_exist_and_every_one_is_named():
    from sutradhar.run.orchestrator import skills

    named = {k for stage in STAGES for k in skills(stage)}
    assert named == {str(p.relative_to(ROOT)) for p in (ROOT / ".claude" / "skills").glob("*/SKILL.md")}


def test_little_is_read_before_the_first_word_of_a_story():
    """The rules, the command, the story skill and the format's guide, at about four letters a token."""
    first = ["AGENTS.md", ".claude/commands/new-video.md", ".claude/skills/story/SKILL.md", config()["formats"]["short"]["guide"]]
    assert sum(len((ROOT / f).read_text(encoding="utf-8")) for f in first) / 4 < 5000


def test_the_docs_match_the_approved_decisions():
    """Section 7 of the plan: 6:30 PM IST, not for kids, main branch only, no schedule for production."""
    assert yaml.safe_load((ROOT / "ledger" / "control.yaml").read_text(encoding="utf-8"))["publish_slot"] == "18:30"
    cfg = config()
    assert cfg["channel"]["made_for_kids"] is False and cfg["git"]["branch"] == "main"
    text = "\n".join(d.read_text(encoding="utf-8") for d in DOCS)
    assert "6:30 PM IST" in text and "never switch off `main`" in text
    assert "Task Scheduler" not in text and "cron" not in text.lower()


def test_one_finished_system_with_no_transitional_names():
    """The repository is one finished system: no phases, numbered versions, legacy layers or
    experiments in its docs, code or instructions."""
    gone = r"hyperframes|animatic|scene\.js|06_blocking|05_timeline|07_release"
    pat = re.compile(rf"\b(phases? \d|legacy|backward[- ]compat|experiment(al)?|{gone})\b", re.I)
    files = [*DOCS, ROOT / "config.yaml", *(ROOT / "sutradhar").rglob("*.py"), *(ROOT / "sutradhar").rglob("*.yaml")]
    files += [p for p in (ROOT / "theatre").rglob("*.mjs") if "node_modules" not in p.parts]
    found = [f"{p.relative_to(ROOT)}: {m.group(0)}" for p in files for m in pat.finditer(p.read_text(encoding="utf-8"))]
    assert not found, found
