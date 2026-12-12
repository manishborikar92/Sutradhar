"""`python -m sutradhar package <slug>` and `python -m sutradhar youtube ...`.

package <slug>               check 07_release.yaml and build build/<slug>/release (no network)
youtube auth                 sign in to the channel in the browser; saves the refresh token
youtube check [--enable]     who is signed in; pins the channel in ledger/control.yaml;
                             --enable turns publishing on for auto runs (reads only)
youtube plan <slug>          what publishing would send, and when (no network)
youtube publish <slug>       upload privately and schedule at the next free slot
youtube sync                 bring the ledger in step with the channel (reads only)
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


def youtube(root: Path, action: str, args: list[str], *, enable: bool = False) -> int:
    if action == "auth":
        from .auth import authorize

        authorize(root)
        return 0
    if action in ("plan", "publish") and len(args) != 1:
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
    if action == "sync":
        print(json.dumps(PB.sync(root, yt), indent=2, ensure_ascii=False))
        return 0
    raise ValueError(f"unknown youtube action {action!r}")
