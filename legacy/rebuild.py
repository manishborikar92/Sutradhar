#!/usr/bin/env python3
"""Make one of the early films again with the tools it was made with.

These films came before today's pipeline. Each one is rebuilt from its sources in this
folder and a checkout of the commit whose engine drew it, in build/legacy/<film>/:

    python legacy/rebuild.py dhruva [--workers 4]
    python legacy/rebuild.py --list

The checkout is a git worktree, so the repository needs its full history (a normal clone has
it). Run from the repository root with the project's virtual environment, after `npm ci`
and `npm run browser`. Nothing here spends money or touches the network.
"""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent

# film: (how it was made, the commit whose engine and tools made it)
FILMS = {
    "dhruva": ("studio-v1", "08ea537"),
    "neelkanth": ("studio-v1", "08ea537"),
    "kakudmi": ("studio-v1", "08ea537"),
    "gangavataran": ("gangavataran-v4", "60780d0"),
}


def sh(cmd: list[str], cwd: Path, **kw) -> subprocess.CompletedProcess:
    print("  $ " + " ".join(str(c) for c in cmd), flush=True)
    return subprocess.run([str(c) for c in cmd], cwd=cwd, check=True, **kw)


def checkout(commit: str, tree: Path) -> Path:
    """A worktree of `commit` with this repository's node_modules linked in."""
    if not (tree / ".git").exists():
        tree.parent.mkdir(parents=True, exist_ok=True)
        sh(["git", "worktree", "add", "--force", "--detach", tree, commit], ROOT)
    nm = tree / "node_modules"
    if not nm.exists():
        src = ROOT / "node_modules"
        if not src.exists():
            raise SystemExit("node_modules is missing: run `npm ci` and `npm run browser` first")
        if os.name == "nt":  # a junction needs no special rights on Windows
            subprocess.run(["cmd", "/c", "mklink", "/J", str(nm), str(src)], check=True, capture_output=True)
        else:
            nm.symlink_to(src, target_is_directory=True)
    return tree


def studio_v1(film: str, commit: str, out: Path, workers: int) -> Path:
    tree = checkout(commit, out / "tree")
    ep = tree / "episodes" / film
    ep.mkdir(parents=True, exist_ok=True)
    for f in (HERE / "studio-v1" / film).iterdir():
        shutil.copy2(f, ep / f.name)
    sh([sys.executable, "scripts/studio.py", "make", film, "--workers", str(workers)], tree)
    return tree / "build" / "studio" / film / "output" / f"{film}.mp4"


def _loudness(wav: Path, chain: str) -> float:
    cmd = ["ffmpeg", "-hide_banner", "-nostats", "-i", str(wav), "-af", f"{chain},ebur128", "-f", "null", "-"]
    err = subprocess.run(cmd, capture_output=True, text=True).stderr
    lines = [ln for ln in err.splitlines() if ln.strip().startswith("I:")]
    return float(lines[-1].split()[1])


def gangavataran_v4(film: str, commit: str, out: Path, workers: int) -> Path:
    """The pre-Studio film: its own episode.js and characters on the old canvas runtime
    (source/mount.sh), a score made in code (audio/score.py) mastered by audio/master.sh."""
    tree = checkout(commit, out / "tree")
    src = HERE / "gangavataran-v4"
    comp = out / "composition"
    if comp.exists():
        shutil.rmtree(comp)
    for d in ("fonts", "lib", "runtime", "props", "audio"):
        (comp / d).mkdir(parents=True)
    # source/mount.sh, in Python so it runs on Windows too
    shutil.copytree(tree / "assets" / "fonts", comp / "fonts", dirs_exist_ok=True)
    shutil.copy2(tree / "assets" / "js" / "gsap.min.js", comp / "lib")
    for f in ("seek_runtime.js", "canvas_primitives.js", "character_primitives.js"):
        shutil.copy2(tree / "templates" / "core" / f, comp / "runtime")
    for f in (tree / "assets" / "props").iterdir():
        if f.suffix in (".svg", ".js"):
            shutil.copy2(f, comp / "props")
    shutil.copy2(tree / "templates" / "core" / "styles.css", comp / "styles.css")
    for f in ("episode.js", "characters2.js", "index.html"):
        shutil.copy2(src / "source" / f, comp / f)
    # the score, then audio/master.sh: three passes to -14 LUFS, then the limiter
    pre = out / "score_pre.wav"
    sh([sys.executable, src / "audio" / "score.py", pre], out)
    comp_f = "acompressor=threshold=-18dB:ratio=1.6:attack=30:release=350:makeup=2"
    lim = "aresample=192000,alimiter=limit=0.8:attack=2:release=80:level=disabled,aresample=48000"
    gain = 0.0
    for _ in range(3):
        gain = round(gain + (-14.0 - _loudness(pre, f"{comp_f},volume={gain}dB,{lim}")), 2)
    master = comp / "audio" / "master_mix.wav"
    sh(["ffmpeg", "-v", "error", "-y", "-i", pre, "-af", f"{comp_f},volume={gain}dB,{lim}", "-ar", "48000", "-c:a", "pcm_s16le", master], out)
    mp4 = out / "output" / f"{film}.mp4"
    mp4.parent.mkdir(parents=True, exist_ok=True)
    hf = [shutil.which("node") or "node", tree / "node_modules" / "hyperframes" / "bin" / "hyperframes.mjs"]
    sh([*hf, "render", comp, "-o", mp4, "--fps", "30", "--quality", "high", "--workers", str(workers), "--no-browser-gpu", "--quiet"], tree)
    return mp4


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("film", nargs="?", choices=sorted(FILMS))
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args(argv)
    if a.list or not a.film:
        for name, (kind, commit) in sorted(FILMS.items()):
            print(f"{name:14} {kind:16} engine at {commit}")
        return 0
    kind, commit = FILMS[a.film]
    out = ROOT / "build" / "legacy" / a.film
    make = studio_v1 if kind == "studio-v1" else gangavataran_v4
    mp4 = make(a.film, commit, out, a.workers)
    print(f"\n{a.film}: {mp4}\ncompare with the original: python -m sutradhar repro compare <original.mp4> {mp4}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
