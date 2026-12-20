"""The review pack and sign-off. After QA, build/<slug>/review/ holds a sheet of every shot,
a 0.2 s strip through each key action, the faces in every beat, the film every 2 s, the motion
pack (each shot at half speed, an onion skin through each key action), every gate's report and
REVIEW.md: the checklist a person ticks after watching the film.
`approve` refuses until every line is ticked, every gate passed and the video is unchanged."""

from __future__ import annotations

import hashlib
import json
import shutil
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from .documents import load_all
from .episode import EpisodeSpec
from .gates import GateResult, report_text
from .paths import build_dir, episode_dir
from .qa import contact_sheet, grab_frame


class ReviewError(RuntimeError):
    pass


# The visual inspection the gates cannot do. Every line must be ticked ([x]) by whoever
# watched the film before `approve` signs it off.
REVIEW_ITEMS = [
    ("Proportions", "people, trees, buildings and props keep real sizes against each other in every take (model_sheet.png, shots.jpg, timeline.jpg)"),
    ("No rods", "no control rods or sticks are visible anywhere"),
    ("Contact", "every tool meets what it hits on the contact frame, nothing strikes the air (the strips)"),
    ("Feet", "feet do not slide, float or sink; kneeling and lying bodies rest on the ground"),
    ("Clipping", "no limb or body passes through another character or a prop by accident"),
    ("Acting", "faces and bodies play each beat's feeling: brows, eyes, mouth and posture change on the beats, eyes blink, nothing reads blank (faces.jpg)"),
    ("Costume", "clothes cover the legs and body in every pose, kneeling, striding and running included; no head sits inside another character's clothes"),
    ("Sky", "the sun and moon rise and set behind the hills or scenery, or leave the frame; they never fade, pop, jump or sit on a figure or a title"),
    ("Sharpness", "key characters stay crisp on the cloth while they act; blur, swelling or see-through only as they enter or leave"),
    (
        "Motion",
        "no pops, snaps or frozen poses; turns, falls and rising read as one movement; "
        "a figure in the air flies with its body along its way and swings upright as it slows; "
        "tails, ribbons and hems trail a move and settle after it (motion/: the half-speed shots and onion skins)",
    ),
    ("Camera", "the camera moves smoothly, keeps the action in frame, and every cut earns its place"),
    (
        "Sound",
        "Listen at fixed volume in stereo and mono. Check each speaker, every transition, action cues, ambience and the final decay. "
        "Review any silence reasons and masking warnings.",
    ),
    ("Picture", "a dark night stage with the figures lit warm and opaque, rich colour; nothing looks hazy, faint, washed out or see-through"),
    ("Sync", "steps, chops, stamps and lips land on their sounds (watch with sound on)"),
    ("Text", "every line is readable, inside the safe zone and not covering the action"),
    ("Story", "each beat reads on its own without explanation"),
]


def review(root: Path, spec: EpisodeSpec, mp4: Path, gate_results: list[GateResult]) -> Path:
    out = mp4.parent.parent / "review"
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    audit = out.parent / "audio" / "continuity.json"
    if audit.exists() and any("post_mix_effects" in result.checks for result in gate_results):
        shutil.copy2(audit, out / "continuity.json")
    d = load_all(episode_dir(root, spec.slug))
    tmp = out / "_f"
    tmp.mkdir()
    grab = lambda t, name: grab_frame(mp4, t, tmp / f"{name}.png")  # noqa: E731

    if d["shots"]:
        shots = d["shots"].shots
        ims = [grab((s.start + s.end) / 2, f"shot_{i:02d}") for i, s in enumerate(shots)]
        contact_sheet(ims, [s.id[:9] for s in shots]).save(out / "shots.jpg", quality=88)
    if d["timeline"]:
        for a in d["timeline"].key_actions:
            ts = [a.t0 + k * 0.2 for k in range(int((a.t1 - a.t0) / 0.2) + 1)]
            ims = [grab(t, f"{a.name}_{k:02d}") for k, t in enumerate(ts)]
            contact_sheet(ims, [f"{t:.1f}s" for t in ts], cols=6).save(out / f"strip_{a.name}.jpg", quality=88)
    faces_sheet(out, mp4.parent.parent / "faces.json", d.get("story"), grab)
    motion_pack(out / "motion", mp4, d["shots"].shots if d["shots"] else [], d["timeline"].key_actions if d["timeline"] else [])
    ts = [t + 0.5 for t in range(0, int(spec.duration), 2)]
    ims = [grab(t, f"tl_{k:03d}") for k, t in enumerate(ts)]
    contact_sheet(ims, [f"{t:.1f}s" for t in ts], cols=7).save(out / "timeline.jpg", quality=86)
    shutil.rmtree(tmp)
    (out / "gates.json").write_text(json.dumps([r.as_dict() for r in gate_results], indent=2, ensure_ascii=False), encoding="utf-8")
    (out / "gates.txt").write_text(report_text(gate_results) + "\n", encoding="utf-8")
    (out / "REVIEW.md").write_text(review_checklist(spec.slug, mp4, gate_results), encoding="utf-8")
    return out


HALF_SPEED_W = 540  # the half-speed shots are made at half size: they are for judging motion, not detail
ONION_MAX = 12  # ghosts in one onion skin; more blur into a smear
ONION_MOVED = 36  # summed RGB difference from the still background at which a pixel counts as moving


def motion_pack(out: Path, mp4: Path, shots, actions) -> None:
    """review/motion/: every shot at half speed (shot_NN_<id>.mp4, no sound), where a pop, a
    dead start or a slide that passes unseen at speed shows; and an onion skin through each key
    action (onion_<name>.jpg): its drawings laid over one another, older ones fainter, so the
    arcs, the spacing and the follow-through of tails and cloth read in one picture."""
    out.mkdir(parents=True, exist_ok=True)
    for i, s in enumerate(shots):
        cmd = ["ffmpeg", "-v", "error", "-y", "-ss", f"{s.start:.3f}", "-t", f"{s.end - s.start:.3f}", "-i", str(mp4), "-an"]
        cmd += ["-vf", f"setpts=2*PTS,scale={HALF_SPEED_W}:-2", "-c:v", "libx264", "-crf", "26", "-preset", "veryfast", "-pix_fmt", "yuv420p"]
        subprocess.run([*cmd, str(out / f"shot_{i:02d}_{s.id}.mp4")], check=True)
    for a in actions:
        frames = _frames(mp4, a.t0, a.t1)
        if len(frames) >= 2:
            pick = frames[:: max(1, -(-len(frames) // ONION_MAX))]
            Image.fromarray(onion_skin(pick)).save(out / f"onion_{a.name}.jpg", quality=88)


def _frames(mp4: Path, t0: float, t1: float, w: int = HALF_SPEED_W, h: int = 960) -> list[np.ndarray]:
    p = subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-ss",
            f"{t0:.3f}",
            "-t",
            f"{t1 - t0:.3f}",
            "-i",
            str(mp4),
            "-vf",
            f"scale={w}:{h}",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-",
        ],
        capture_output=True,
        check=True,
    )
    raw = np.frombuffer(p.stdout, np.uint8)
    n = raw.size // (w * h * 3)
    return [raw[k * w * h * 3 : (k + 1) * w * h * 3].reshape(h, w, 3) for k in range(n)]


def onion_skin(frames: list[np.ndarray], moved: int = ONION_MOVED) -> np.ndarray:
    """The drawings of an action over one another: what stays still is the median of them all;
    what moves is painted in from each drawing in turn, the oldest faintest and the last whole.
    Under a moving camera the background smears too, and the sheet says less."""
    st = np.stack([f.astype(np.int16) for f in frames])
    still = np.median(st, axis=0)
    canvas = still * 0.85 + 255 * 0.15  # the still world a little faded, so the ghosts stand out
    n = len(frames)
    for k, f in enumerate(st):
        mask = np.abs(f - still).sum(axis=2) > moved
        alpha = 0.3 + 0.7 * (k / (n - 1)) if n > 1 else 1.0
        canvas[mask] = canvas[mask] * (1 - alpha) + f[mask] * alpha
    return np.clip(canvas, 0, 255).astype(np.uint8)


def faces_sheet(out: Path, faces_json: Path, story, grab) -> None:
    """review/faces.jpg: every visible face, close up, three times in each story beat, labelled
    with the beat's declared feeling, so a reviewer can judge the acting at a glance."""
    if not faces_json.exists() or not story or not story.beats:
        return
    faces = {round(float(k), 4): v for k, v in json.loads(faces_json.read_text(encoding="utf-8")).items()}
    if not faces:
        return
    keys = sorted(faces)
    tiles = []
    for bi, b in enumerate(story.beats):
        for k, f in enumerate((0.25, 0.55, 0.85)):
            want = b.t + (b.end - b.t) * f
            t = min(keys, key=lambda x: abs(x - want))
            if not faces[t]:
                continue
            im = grab(t, f"face_{bi:02d}_{k}")
            for sub in faces[t]:
                (x, y), r = sub["head"], sub["r"] * 1.55
                if r < 6:
                    continue
                crop = im.crop((int(x - r), int(y - r), int(x + r), int(y + r))).convert("RGB").resize((200, 200))
                feel = b.feel.get(sub["id"], "")
                feel = "/".join(feel) if isinstance(feel, list) else feel
                tiles.append((crop, f"{t:.1f}s {sub['id']} {feel}"[:34]))
    if not tiles:
        return
    cols, w, h = 8, 200, 222
    rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * w, rows * h), (10, 10, 14))
    dr = ImageDraw.Draw(sheet)
    for i, (crop, lab) in enumerate(tiles):
        x, y = (i % cols) * w, (i // cols) * h
        sheet.paste(crop, (x, y))
        dr.text((x + 4, y + 205), lab, fill=(255, 255, 255))
    sheet.save(out / "faces.jpg", quality=88)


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


def approve(review_dir: Path, mp4: Path) -> dict:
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


def record_approval(root: Path, slug: str, rec: dict) -> dict:
    """Write an approved film into the ledger: its production moves to produced, with the
    video's hash, the time, the bible's declared identity and the film's measured fingerprint
    (output/fingerprint.json, written by `make`), which every later film is compared with.
    Returns the ledger entry, or {} for a tree with no ledger."""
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
        v = led.claim(led.stories[sid], slug, by="approve")
    v.sha256, v.approved_at = rec["sha256"], now()
    from .repro import toolchain

    v.made_with = {k: val for k, val in toolchain(root).items() if k != "commit"}
    if d["brief"]:
        v.topic = d["brief"].topic
    fp = build_dir(root, slug) / "output" / "fingerprint.json"
    if not fp.exists():
        raise ReviewError("no output/fingerprint.json: run `python -m sutradhar make` again so the film is measured")
    v.fingerprint = json.loads(fp.read_text(encoding="utf-8"))
    if d["bible"]:
        v.identity = d["bible"].declared(d["shots"].shots if d["shots"] else None)
    if v.status in ("claimed", "in_production", "failed"):
        led.progress(slug, "produced", "approved after review")
    else:
        v.history.append({"at": v.approved_at, "status": v.status, "why": "approved again after review"})
    led.save()
    return v.model_dump(include={"slug", "story_id", "status", "approved_at", "sha256"})
