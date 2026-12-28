"""The review pack and sign-off. After QA, build/<slug>/review/ holds a frame of every shot the
director planned (shots.jpg), the middle of every story beat (beats.jpg), the film every 2 s
(timeline.jpg), the model sheet of the cast (cast.png), every gate's report, the film's
measurements against the reference films (measures.json) and REVIEW.md: the checklist a person
ticks after watching the film. `sign_off` refuses until every line is ticked, every gate passed and
the video is unchanged."""

from __future__ import annotations

import hashlib
import json
import shutil
import subprocess
from pathlib import Path

from . import timing
from .documents import load_all
from .episode import EpisodeSpec
from .gates import GateResult, report_text
from .paths import THEATRE, episode_dir, film_dir
from .qa import contact_sheet, grab_frame


class ReviewError(RuntimeError):
    pass


# The visual inspection the gates cannot do. Every line must be ticked ([x]) by whoever
# watched the film before `sign_off` passes it.
REVIEW_ITEMS = [
    (
        "Characters",
        "each character looks the same in every shot as on cast.png: face, hair, crown, costume and colours; heads and bodies keep their proportions",
    ),
    ("Costume", "clothes cover the body in every pose, sitting and kneeling included; no limb shows through a dress"),
    ("Acting", "faces and bodies play each beat's feeling: brows, eyes, mouth and posture change on the beats; nothing reads blank (beats.jpg)"),
    ("Camera", "shot sizes, angles and moves follow the story's intensity; the camera keeps the action in frame and no shot outstays its line (shots.jpg)"),
    ("Transitions", "cuts carry the film; dissolves, dips, flashes, doors and the curtain come only where a place or time changes"),
    ("Places", "each place reads as itself at a glance (a temple, a palace, a shore, the sky) and matches the story's time and place"),
    ("Continuity", "whoever the narration names is on screen while it is said; nobody changes, vanishes or swaps places between shots"),
    ("Picture", "the night stage lit warm with rich colour; no wall or drape boxes the frame outside the curtain call; nothing hazy or see-through"),
    (
        "Sound",
        "listen in stereo and mono at fixed volume: the music never drops out, the lead carries each section, "
        "every effect sits on its action, the voice stays clear",
    ),
    ("Sync", "strikes, steps, flashes and transitions land on their sounds and on the narration's words"),
    ("Captions", "the word-synced captions stay readable, bottom-centred, the spoken word lit, never over a face"),
    ("Story", "each scene reads on its own without explanation, what was kept back stays hidden until its moment, and the film stops when the story does"),
]


def review(root: Path, spec: EpisodeSpec, mp4: Path, gate_results: list[GateResult], measures: dict | None = None) -> Path:
    out = mp4.parent.parent / "review"
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    audit = out.parent / "audio" / "continuity.json"
    if audit.exists():
        shutil.copy2(audit, out / "continuity.json")
    d = load_all(episode_dir(root, spec.slug))
    tmp = out / "_f"
    tmp.mkdir()
    grab = lambda t, name: grab_frame(mp4, t, tmp / f"{name}.png")  # noqa: E731

    plan = film_dir(root, spec.slug) / "plan.json"
    if plan.exists():
        shots = json.loads(plan.read_text(encoding="utf-8"))["shots"]
        ims = [grab((s["t0"] + s["t1"]) / 2, f"shot_{i:03d}") for i, s in enumerate(shots)]
        contact_sheet(ims, [f"{s['t0']:.1f} {s['size'] or ''}" for s in shots], cols=8, w=200).save(out / "shots.jpg", quality=86)
    beats = timing.beats(episode_dir(root, spec.slug))
    if beats:
        ims = [grab((b.t + b.end) / 2, f"beat_{i:02d}") for i, b in enumerate(beats)]
        contact_sheet(ims, [b.beat[:10] for b in beats]).save(out / "beats.jpg", quality=88)
    ts = [t + 0.5 for t in range(0, int(spec.duration), 2)]
    ims = [grab(t, f"tl_{k:03d}") for k, t in enumerate(ts)]
    contact_sheet(ims, [f"{t:.1f}s" for t in ts], cols=8, w=200).save(out / "timeline.jpg", quality=86)
    shutil.rmtree(tmp)
    if d["bible"]:
        cast_sheet([c.identity for c in d["bible"].cast], out / "cast.png")
    if measures is not None:
        (out / "measures.json").write_text(json.dumps(measures, indent=2), encoding="utf-8")
    (out / "gates.json").write_text(json.dumps([r.as_dict() for r in gate_results], indent=2, ensure_ascii=False), encoding="utf-8")
    (out / "gates.txt").write_text(report_text(gate_results) + "\n", encoding="utf-8")
    (out / "REVIEW.md").write_text(review_checklist(spec.slug, mp4, gate_results), encoding="utf-8")
    return out


def cast_sheet(identities: list[str], out: Path) -> Path | None:
    """The model sheet of the cast (theatre/tools/castsheet.mjs): every humanoid figure full length
    with its head close beneath."""
    if not identities:
        return None
    p = subprocess.run(["node", str(THEATRE / "tools" / "castsheet.mjs"), ",".join(identities), str(out)], capture_output=True, encoding="utf-8")
    return out if p.returncode == 0 else None


def file_sha256(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def review_checklist(slug: str, mp4: Path, gate_results: list[GateResult]) -> str:
    lines = [f"# Review: {slug}", "", f"video: {mp4.name}", f"sha256: {file_sha256(mp4)}", "", "## Automated gates", ""]
    lines += [f"- {'PASS' if r.passed else 'FAIL'} {r.stage}" for r in gate_results]
    lines += [
        "",
        "## Visual inspection",
        "",
        "Watch the whole MP4 with sound, then the strips and sheets in this folder. Tick a line",
        "only when it holds for the whole film; write what you fixed under Notes.",
        "",
    ]
    lines += [f"- [ ] **{k}:** {v}" for k, v in REVIEW_ITEMS]
    lines += ["", "## Notes", "", ""]
    return "\n".join(lines)


def sign_off(review_dir: Path, mp4: Path) -> dict:
    """Sign off a reviewed film: every gate passed, every checklist line ticked, QA passed and
    the video is the one that was reviewed. Writes review/approved.json."""
    md = review_dir / "REVIEW.md"
    if not md.exists():
        raise ReviewError("no review/REVIEW.md: run `python -m sutradhar make` first")
    text = md.read_text(encoding="utf-8")
    problems = []
    open_items = [ln.strip() for ln in text.splitlines() if ln.strip().startswith("- [ ]")]
    if open_items:
        problems.append(f"{len(open_items)} checklist lines not ticked: {open_items[0][:70]}")
    missing = [k for k, _ in REVIEW_ITEMS if f"**{k}:**" not in text]
    if missing:
        problems.append(f"checklist lines removed: {missing}")
    gates = json.loads((review_dir / "gates.json").read_text(encoding="utf-8")) if (review_dir / "gates.json").exists() else []
    failed = [g["stage"] for g in gates if not g.get("passed")]
    if not gates or failed:
        problems.append(f"gates not all passed: {failed or 'no gates.json'}")
    qa = mp4.parent / "qa_report.json"
    if not qa.exists() or not json.loads(qa.read_text(encoding="utf-8")).get("passed"):
        problems.append("QA report missing or failed")
    sha = file_sha256(mp4) if mp4.exists() else ""
    if f"sha256: {sha}" not in text:
        problems.append("the video changed after the review: review the new render")
    if problems:
        raise ReviewError("not approved: " + "; ".join(problems))
    rec = {"video": mp4.name, "sha256": sha, "checked": [k for k, _ in REVIEW_ITEMS]}
    (review_dir / "approved.json").write_text(json.dumps(rec, indent=2), encoding="utf-8")
    return rec


def record_review(root: Path, slug: str, rec: dict) -> dict:
    """Write a reviewed film into the ledger: its production moves to produced, with the video's
    hash and the toolchain it was made with. The owner's yes comes later (`approved_at`), and only
    ever stands for the video they saw. Returns the ledger entry, or {} for a tree with no ledger."""
    from .ledger import Ledger, now

    if not (root / "ledger" / "videos.yaml").exists():
        return {}
    d = load_all(episode_dir(root, slug))
    led = Ledger.load(root)
    v = led.video(slug)
    if v is None:
        sid = d["brief"].story_id if d["brief"] else ""
        if not sid or sid not in led.stories:
            raise ReviewError("this film has no claimed story, so the ledger cannot record it: claim it from topic research first")
        v = led.claim(led.stories[sid], slug, by="review")
    if v.sha256 != rec["sha256"]:
        v.sha256, v.approved_at = rec["sha256"], ""
    from .repro import toolchain

    tools = toolchain(root)
    v.made_with = {k: val for k, val in tools.items() if k != "commit"}
    v.source_commit = tools.get("commit", "")
    if d["brief"]:
        v.topic = d["brief"].topic
    if v.status in ("claimed", "in_production", "failed"):
        led.progress(slug, "produced", "watched and passed its review")
    else:
        v.history.append({"at": now(), "status": v.status, "why": "watched again and passed its review"})
    led.save()
    return v.model_dump(include={"slug", "story_id", "status", "sha256"})
