"""Studio v2 stages: run the role gates, make the art and storyboard sheets, probe the
picture, and assemble the review pack. pipeline.make() calls these for v2 episodes.

    status(root, slug)        which documents exist and whether each gate passes
    check(root, slug)         every pre-production gate (brief .. timeline), as GateResults
    art(root, spec)           03_art/: color_script.png, model_sheet.png, style_frame_*.png
    storyboard(root, spec)    03_art/storyboard.png: one panel per shot with its grammar
    probe(root, spec, times)  run scripts/studio_probe.mjs on the mounted composition
    picture_gate(root, spec)  subject size, visibility, safe zone, pose pops, real-world scale,
                              feet on the ground, overlaps, contacts and camera smoothness
    review(root, spec, ...)   build/studio/<slug>/review/: contact sheet, 0.2 s strips, reports
"""

from __future__ import annotations

import json
import math
import shutil
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from . import gates as G
from .episode import EpisodeSpec, episode_dir
from .production import Bible, ShotList, Story, Timeline, is_v2, load_doc

LOOKS = Path("templates") / "studio" / "looks"
FRAME = 1 / 30


class StageError(RuntimeError):
    pass


def docs(root: Path, slug: str) -> dict:
    """Load every production document that exists; missing ones are None, broken ones raise."""
    edir = episode_dir(root, slug)
    out = {}
    for name in ("brief", "story", "bible", "shots", "timeline"):
        try:
            out[name] = load_doc(edir, name)
        except FileNotFoundError:
            out[name] = None
    return out


def check(root: Path, slug: str, duration: float) -> list[G.GateResult]:
    """Pre-production gates in order. A missing document is a failed gate."""
    d, edir = docs(root, slug), episode_dir(root, slug)
    reg = G.load_registry(root)
    res: list[G.GateResult] = []

    def missing(stage: str, f: str) -> G.GateResult:
        g = G.GateResult(stage)
        g.add("document_exists", False, f"{f} is missing")
        return g

    res.append(G.gate_brief(d["brief"], reg) if d["brief"] else missing("brief", "00_brief.yaml"))
    res.append(G.gate_story(d["story"], duration) if d["story"] else missing("story", "01_story/beats.yaml"))
    res.append(G.gate_bible(d["bible"], reg, slug, root / LOOKS) if d["bible"] else missing("bible", "02_bible.yaml"))
    res.append(G.gate_art(edir / "03_art", d["bible"]) if d["bible"] else missing("art", "02_bible.yaml"))
    res.append(G.gate_shots(d["shots"], duration, d["bible"]) if d["shots"] else missing("shots", "04_shots.yaml"))
    res.append(G.gate_timeline(d["timeline"], duration, d["shots"]) if d["timeline"] else missing("timeline", "05_timeline.yaml"))
    return res


def status(root: Path, slug: str, duration: float) -> dict:
    edir = episode_dir(root, slug)
    if not is_v2(edir):
        return {"slug": slug, "mode": "legacy", "note": "no 00_brief.yaml: made the Studio v1 way, without stage gates"}
    rs = check(root, slug, duration)
    return {"slug": slug, "mode": "v2", "stages": {r.stage: {"passed": r.passed, "failures": r.failures()} for r in rs}}


def report_text(results: list[G.GateResult]) -> str:
    lines = []
    for r in results:
        lines.append(f"{'PASS' if r.passed else 'FAIL'}  {r.stage}")
        for f in r.failures():
            lines.append(f"      - {f}")
    return "\n".join(lines)


# ------------------------------------------------------------------ art
def _font(size: int):
    for p in ("assets/fonts/TiroDevanagariHindi-Regular.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(p, size)
        except OSError:
            continue
    return ImageFont.load_default()


def _hex(c: str) -> tuple[int, int, int]:
    c = c.lstrip("#")
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def color_script(story: Story, duration: float, out: Path, w: int = 1800, h: int = 420) -> Path:
    """One band per beat, as wide as its share of the film, filled with its colours, with the
    intensity curve drawn on top: the film's emotional shape at a glance."""
    im = Image.new("RGB", (w, h), (12, 10, 10))
    d = ImageDraw.Draw(im)
    f = _font(18)
    for b in story.beats:
        x0, x1 = int(b.t / duration * w), int(b.end / duration * w)
        cols = [_hex(c) for c in (b.colors or ["#444444"])]
        for i, c in enumerate(cols):
            ya, yb = int(i * (h - 90) / len(cols)), int((i + 1) * (h - 90) / len(cols))
            d.rectangle([x0, ya, x1, yb], fill=c)
        d.line([x1, 0, x1, h], fill=(0, 0, 0), width=2)
        d.text((x0 + 6, h - 84), b.beat[:28], fill=(240, 230, 210), font=f)
        d.text((x0 + 6, h - 58), f"{b.t:.0f}-{b.end:.0f}s", fill=(170, 160, 150), font=f)
    pts = [((b.t + b.end) / 2 / duration * w, (h - 90) * (1 - b.intensity)) for b in story.beats]
    d.line(pts, fill=(255, 255, 255), width=4)
    for x, y in pts:
        d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=(255, 255, 255))
    tx = story.turn_at / duration * w
    d.line([tx, 0, tx, h - 90], fill=(255, 60, 60), width=3)
    d.text((tx + 6, 6), "turn", fill=(255, 90, 90), font=f)
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out)
    return out


def _node() -> str:
    n = shutil.which("node")
    if not n:
        raise StageError("node is not on PATH")
    return n


def probe(root: Path, comp: Path, times: list[float] | None = None, every: float = 0.0, shots_dir: Path | None = None, extra: list[str] | None = None) -> dict:
    """Render frames in headless Chrome and return what the film registered at each one."""
    out = comp.parent / "probe.json"
    cmd = [_node(), str(root / "scripts" / "studio_probe.mjs"), str(comp), "--out", str(out)]
    if every:
        cmd += ["--every", f"{every}"]
    else:
        cmd += ["--times", ",".join(f"{t:.4f}" for t in (times or []))]
    if shots_dir:
        cmd += ["--shots", str(shots_dir)]
    cmd += extra or []
    p = subprocess.run(cmd, cwd=root, capture_output=True, text=True, timeout=3600)
    if p.returncode not in (0, 2) or not out.exists():
        raise StageError("probe failed: " + (p.stderr or p.stdout)[-800:])
    data = json.loads(out.read_text(encoding="utf-8"))
    if data.get("errors"):
        raise StageError("the scene threw errors in the browser: " + " | ".join(data["errors"][:4]))
    return data


def art(root: Path, spec: EpisodeSpec, comp: Path) -> dict:
    """03_art: colour script from the beat sheet, model sheet from the scene's modelSheet()
    hook, and style frames rendered at the bible's style-frame times."""
    edir = episode_dir(root, spec.slug)
    d = docs(root, spec.slug)
    if not (d["story"] and d["bible"]):
        raise StageError("art needs 01_story/beats.yaml and 02_bible.yaml")
    adir = edir / "03_art"
    adir.mkdir(exist_ok=True)
    color_script(d["story"], spec.duration, adir / "color_script.png")
    tmp = comp.parent / "_art"
    if tmp.exists():
        shutil.rmtree(tmp)
    times = d["bible"].style_frames or [spec.duration * k for k in (0.2, 0.5, 0.8)]
    data = probe(root, comp, times=times, shots_dir=tmp, extra=["--sheet", str(adir / "model_sheet.png")])
    shots = sorted(tmp.glob("f_*.png"))
    for old in adir.glob("style_frame_*.png"):
        old.unlink()
    for i, (t, f) in enumerate(zip(times, shots)):
        Image.open(f).convert("RGB").save(adir / f"style_frame_{i + 1}_{t:.1f}s.png")
    shutil.rmtree(tmp)
    if not (adir / "model_sheet.png").exists():
        raise StageError("the scene has no model sheet: pass modelSheet(ctx) to createFilm")
    return {"color_script": str(adir / "color_script.png"), "model_sheet": str(adir / "model_sheet.png"), "style_frames": len(shots), "frames": len(data["frames"])}


def storyboard(root: Path, spec: EpisodeSpec, comp: Path) -> Path:
    """One panel per shot (its middle frame) labelled with framing, angle, move and why."""
    d = docs(root, spec.slug)
    sl: ShotList = d["shots"]
    if not sl:
        raise StageError("storyboard needs 04_shots.yaml")
    tmp = comp.parent / "_board"
    if tmp.exists():
        shutil.rmtree(tmp)
    mids = [round((s.start + s.end) / 2, 3) for s in sl.shots]
    probe(root, comp, times=mids, shots_dir=tmp)
    frames = sorted(tmp.glob("f_*.png"))
    cols, w = 4, 300
    h = int(w * 16 / 9)
    cap = 120
    rows = math.ceil(len(frames) / cols)
    sheet = Image.new("RGB", (cols * w, rows * (h + cap)), (14, 12, 12))
    dr = ImageDraw.Draw(sheet)
    f1, f2 = _font(18), _font(14)
    for i, (s, fr) in enumerate(zip(sl.shots, frames)):
        x, y = (i % cols) * w, (i // cols) * (h + cap)
        sheet.paste(Image.open(fr).convert("RGB").resize((w, h)), (x, y))
        dr.text((x + 6, y + h + 4), f"{s.id}  {s.start:.1f}-{s.end:.1f}s{'  KEY' if s.key else ''}", fill=(255, 220, 160), font=f1)
        dr.text((x + 6, y + h + 28), f"{s.framing} / {s.angle} / {s.move} / {s.transition}", fill=(220, 220, 220), font=f2)
        words, line, ly = s.why.split(), "", y + h + 50
        for wd in words:
            if len(line) + len(wd) > 38:
                dr.text((x + 6, ly), line, fill=(170, 170, 170), font=f2)
                ly, line = ly + 18, ""
            line += wd + " "
        dr.text((x + 6, ly), line, fill=(170, 170, 170), font=f2)
    out = episode_dir(root, spec.slug) / "03_art" / "storyboard.png"
    out.parent.mkdir(exist_ok=True)
    sheet.save(out)
    shutil.rmtree(tmp)
    return out


# ------------------------------------------------------------------ picture gate
def picture_gate(root: Path, spec: EpisodeSpec, comp: Path, step: float = 0.2) -> tuple[G.GateResult, dict]:
    """Probe every `step` s (with frames, for visibility) plus every frame through each key
    action (for pose pops), then run the picture gate."""
    d = docs(root, spec.slug)
    sl: ShotList = d["shots"]
    tl: Timeline = d["timeline"]
    tmp = comp.parent / "_probe"
    if tmp.exists():
        shutil.rmtree(tmp)
    coarse = [round(k * step, 4) for k in range(int(spec.duration / step))]
    key_ids = {s.id for s in sl.shots if s.key}
    key_times = [t for t in coarse if any(s.id in key_ids and s.start <= t < s.end for s in sl.shots)]
    data_k = probe(root, comp, times=key_times, shots_dir=tmp)
    fine = {round(a.t0 + i * FRAME, 4) for a in tl.key_actions for i in range(int((a.t1 - a.t0) / FRAME) + 1)} | set(coarse)
    # the exact frame of every contact with a target, so the tool-meets-target check sees it
    fine = sorted(fine | {round(e.t, 4) for e in tl.events if e.target})
    data_f = probe(root, comp, times=fine)
    pr = {f"{fr['t']:.4f}": fr for fr in data_f["frames"]}
    frames = {}
    for fr, png in zip(data_k["frames"], sorted(tmp.glob("f_*.png"))):
        frames[f"{fr['t']:.4f}"] = Image.open(png).convert("RGB")
        pr.setdefault(f"{fr['t']:.4f}", fr)
    g = G.gate_probe(pr, frames, sl, tl, camera_track=data_f.get("cameraTrack") or [], story=d.get("story"))
    shutil.rmtree(tmp)
    # where every visible face is, so the review pack can show the acting up close
    faces = {k: [{"id": s["id"], "head": s["headC"], "r": s["headR"]} for s in fr.get("subjects", []) if G._visible(s) and s.get("face", 1)]
             for k, fr in pr.items()}
    (comp.parent / "faces.json").write_text(json.dumps(faces), encoding="utf-8")
    return g, {"probed_frames": len(pr), "visibility_frames": len(frames)}


# ------------------------------------------------------------------ review pack
def review(root: Path, spec: EpisodeSpec, mp4: Path, gate_results: list[G.GateResult]) -> Path:
    """review/: contact sheet of every shot, a 0.2 s strip through each key action, every
    gate's report (JSON and text). This is what a director looks at before saying yes."""
    from .pipeline import contact_sheet

    out = mp4.parent.parent / "review"
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    d = docs(root, spec.slug)
    tmp = out / "_f"
    tmp.mkdir()

    def grab(t: float, name: str) -> Image.Image:
        p = tmp / f"{name}.png"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", str(mp4), "-frames:v", "1", str(p)], check=True)
        return Image.open(p)

    if d["shots"]:
        shots = d["shots"].shots
        ims = [grab((s.start + s.end) / 2, f"shot_{i:02d}") for i, s in enumerate(shots)]
        contact_sheet(ims, [s.id[:9] for s in shots]).save(out / "shots.jpg", quality=88)
    if d["timeline"]:
        for a in d["timeline"].key_actions:
            ts = [a.t0 + k * 0.2 for k in range(int((a.t1 - a.t0) / 0.2) + 1)]
            ims = [grab(t, f"{a.name}_{k:02d}") for k, t in enumerate(ts)]
            contact_sheet(ims, [f"{t:.1f}s" for t in ts], cols=min(6, len(ims))).save(out / f"strip_{a.name}.jpg", quality=88)
    faces_sheet(out, comp_faces=mp4.parent.parent / "faces.json", story=d.get("story"), grab=grab)
    # the whole film at a glance: a frame every 2 s, cuts and all
    ts = [t + 0.5 for t in range(0, int(spec.duration), 2)]
    ims = [grab(t, f"tl_{k:03d}") for k, t in enumerate(ts)]
    contact_sheet(ims, [f"{t:.1f}s" for t in ts], cols=7).save(out / "timeline.jpg", quality=86)
    shutil.rmtree(tmp)
    (out / "gates.json").write_text(json.dumps([r.as_dict() for r in gate_results], indent=2, ensure_ascii=False), encoding="utf-8")
    (out / "gates.txt").write_text(report_text(gate_results) + "\n", encoding="utf-8")
    (out / "REVIEW.md").write_text(review_checklist(spec.slug, mp4, gate_results), encoding="utf-8")
    return out


def faces_sheet(out: Path, comp_faces: Path, story, grab) -> None:
    """review/faces.jpg: every visible face, close up, three times in each story beat, labelled
    with the beat's declared feeling, so a reviewer can judge the acting at a glance."""
    if not comp_faces.exists() or not story or not story.beats:
        return
    faces = {round(float(k), 4): v for k, v in json.loads(comp_faces.read_text(encoding="utf-8")).items()}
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


# The visual inspection the gates cannot do. Every line must be ticked ([x]) by whoever
# watched the film before `studio.py approve` signs it off.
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
    ("Motion", "no pops, snaps or frozen poses; turns, falls and rising read as one movement"),
    ("Camera", "the camera moves smoothly, keeps the action in frame, and every cut earns its place"),
    ("Sound", "the music never cuts out or drops away for no reason; silences are hushes that sounds ring out into, never a dead dropout (watch with sound on)"),
    ("Picture", "deep shadows and bright lit cloth, rich colour; nothing looks hazy, faint, washed out or see-through"),
    ("Sync", "steps, chops, stamps and lips land on their sounds (watch with sound on)"),
    ("Text", "every line is readable, inside the safe zone and not covering the action"),
    ("Story", "each beat reads on its own without explanation"),
]


def file_sha256(p: Path) -> str:
    import hashlib

    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def review_checklist(slug: str, mp4: Path, gate_results: list[G.GateResult]) -> str:
    lines = [f"# Review: {slug}", "", f"video: {mp4.name}", f"sha256: {file_sha256(mp4)}", "",
             "## Automated gates", ""]
    lines += [f"- {'PASS' if r.passed else 'FAIL'} {r.stage}" for r in gate_results]
    lines += ["", "## Visual inspection", "",
              "Watch the whole MP4 with sound, then the strips and sheets in this folder. Tick a line",
              "only when it holds for the whole film; write what you fixed under Notes.", ""]
    lines += [f"- [ ] **{k}:** {v}" for k, v in REVIEW_ITEMS]
    lines += ["", "## Notes", "", ""]
    return "\n".join(lines)


def approve(review_dir: Path, mp4: Path) -> dict:
    """Sign off a reviewed film: every gate passed, every checklist line ticked, and the video
    is the one that was reviewed. Writes review/approved.json; raises StageError otherwise."""
    md = review_dir / "REVIEW.md"
    if not md.exists():
        raise StageError("no review/REVIEW.md: run `studio.py make` first")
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
        raise StageError("not approved: " + "; ".join(problems))
    rec = {"video": mp4.name, "sha256": sha, "checked": [k for k, _ in REVIEW_ITEMS]}
    (review_dir / "approved.json").write_text(json.dumps(rec, indent=2), encoding="utf-8")
    return rec


def registry_entry(root: Path, slug: str) -> dict:
    """The line to add to episodes/_registry.yaml once the episode is approved."""
    b: Bible = docs(root, slug)["bible"]
    return {"slug": slug, "topic": docs(root, slug)["brief"].topic, "distinct": b.distinct.model_dump()}
