"""`python -m sutradhar package <slug>` and `python -m sutradhar youtube ...`.

thumbnail <slug>             draw the thumbnail options from the built film; check them
metadata <slug>              check the release text; write episodes/<slug>/metadata.md and .json
package <slug>               check 04_release.yaml and build build/<slug>/release (no network)
youtube auth                 sign in to the channel in the browser; saves the refresh token
youtube check [--enable]     who is signed in; pins the channel in ledger/control.yaml;
                             --enable turns publishing on in the local ledger
youtube plan <slug>          what publishing would send, and when (no network)
youtube publish <slug>       upload privately and schedule at the next free slot
youtube verify <slug>        check scheduled settings, text, captions, playlist and the local thumbnail record
youtube sync                 compare the records and the roadmap with the channel; correct the records
youtube place <slug>         put a film on the channel into its playlist, at its place in the story
youtube move <slug> --to <day> [--yes]  give a film another day (YYYY-MM-DD); shows the change first
youtube hide <id>... [--yes] make the named videos and playlists private; shows them first
"""

from __future__ import annotations

import json
from pathlib import Path

from ..episode import load_episode
from ..ledger import Ledger
from . import publisher as PB
from . import release as R
from .youtube import YouTube


def package(root: Path, slug: str) -> int:
    man = R.build(root, slug, load_episode(root, slug).duration)
    print(json.dumps(man, indent=2))
    return 0


def thumbnail(root: Path, slug: str) -> int:
    from . import thumbnail as TH

    r = R.load_release(root, slug)
    if r is None or r.thumbnail is None:
        print(f"sutradhar: episodes/{slug}/{R.RELEASE_FILE} has no thumbnail to draw")
        return 2
    rep = TH.render(root, slug, r)
    g = TH.gate_thumbnail(root, slug, r, load_episode(root, slug).duration, rep)
    print(
        json.dumps(
            {"dir": str(TH.thumbs_dir(root, slug)), "pick": r.thumbnail.pick, "passed": g.passed, "failures": g.failures()}, indent=2, ensure_ascii=False
        )
    )
    return 0 if g.passed else 2


def metadata(root: Path, slug: str) -> int:
    from ..documents import load_all
    from ..paths import episode_dir

    r = R.load_release(root, slug)
    d = load_all(episode_dir(root, slug))
    if r is not None:  # written first: the reader reads this sheet before answering `read`
        print(R.write_metadata(root, slug, r, d))
        print(f"public text digest (read.digest): {R.copy_digest(r, d)}")
    g = R.gate_release(root, slug, r, d, load_episode(root, slug).duration, comments=R.other_comments(root, slug))
    if r is None or not g.passed:
        print("release gate failed:\n" + "\n".join("  - " + f for f in g.failures()))
        return 2
    return 0


def youtube(root: Path, action: str, args: list[str], *, enable: bool = False, yes: bool = False, to: str = "") -> int:
    if action == "auth":
        from .auth import authorize

        authorize(root)
        return 0
    if action in ("plan", "publish", "verify", "place", "move") and len(args) != 1:
        print(f"sutradhar: youtube {action} needs one episode slug")
        return 1
    if action == "plan":
        print(json.dumps(PB.plan(root, args[0]), indent=2, ensure_ascii=False))
        return 0
    if action == "publish":
        mode = PB.plan(root, args[0])["mode"]
        if mode != "on":
            print(f"sutradhar: publishing is {mode} in ledger/control.yaml: nothing uploaded (`youtube check --enable` turns it on)")
            return 2
    yt = YouTube.from_env(root)
    if action == "check":
        ch = yt.my_channel()
        led = Ledger.load(root)
        c = led.control
        if c.channel_id and c.channel_id != ch["id"]:
            print(f"sutradhar: signed in to {ch['title']!r} ({ch['id']}), but the ledger publishes to {c.channel_title!r} ({c.channel_id})")
            return 2
        c.channel_id, c.channel_title = ch["id"], ch["title"]
        if enable:
            c.publishing = "on"
        led.save()
        print(json.dumps({"channel": ch["title"], "channel_id": ch["id"], "publishing": c.publishing, "slot": f"{c.publish_slot} {c.timezone}"}, indent=2))
        return 0
    if action == "publish":
        print(json.dumps(PB.publish(root, args[0], yt), indent=2, ensure_ascii=False))
        return 0
    if action == "verify":
        problems = PB.check_upload(root, args[0], yt)
        print(json.dumps({"slug": args[0], "ok": not problems, "problems": problems}, indent=2, ensure_ascii=False))
        return 0 if not problems else 2
    if action == "place":
        rep = PB.place(root, args[0], yt)
        print(json.dumps(rep, indent=2, ensure_ascii=False))
        return 0 if not rep["problems"] else 2
    if action == "move":
        rep = PB.move(root, args[0], to, yt, yes=yes)
        print(json.dumps(rep, indent=2, ensure_ascii=False))
        return 0 if not rep["problems"] else 2
    if action == "hide":
        if not args:
            raise ValueError("usage: python -m sutradhar youtube hide <video or playlist id>... [--yes]")
        rep = PB.hide(yt, args, yes=yes)
        print(json.dumps(rep, indent=2, ensure_ascii=False))
        return 0 if not rep["not_private"] else 2
    if action == "sync":
        print(json.dumps(PB.sync(root, yt), indent=2, ensure_ascii=False))
        return 0
    raise ValueError(f"unknown youtube action {action!r}")
