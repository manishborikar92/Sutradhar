"""`python -m sutradhar voice ...`: the narration commands.

voice status                      the account: tier, characters left, licensed to publish (spends nothing)
voice plan <slug>                 which lines need a take, and the characters and credits that costs
voice requests <slug>             what to voice for each missing line (voice, model, prompt with its
                                  direction tags), for making takes with an external voice tool
voice make <slug>                 make the missing takes (spends characters, within what is left)
voice import <slug> <line> <file> use a take made elsewhere for one line (--made made.json: how;
                                  --words words.json: the provider's word timings)
voice times <slug>                when each moment starts, its words end and its silence ends, and when
                                  every word is said
voice restore <slug>              check every committed take; fetch a lost one from the ElevenLabs
                                  history (free), never generate
voice retime <slug> --tempo T     set the narration's pace without voicing it again: stretch every
                                  take from its original (pitch kept)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from ..config import film_config
from ..documents import load_doc
from ..env import secret
from ..film import words as film_words_of
from ..paths import episode_dir
from ..run import approval as A
from ..run.state import load_state, save_state, state_path
from ..timing import story_slots
from . import KEY_NAME, ElevenLabs, VoiceError, status
from . import takes as T


def _not_allowed(root: Path, slug: str, chars: int) -> str:
    """Credits are spent only on the script the owner said yes to, up to what they were shown."""
    left = A.chars_left(root, slug)
    return "" if chars <= left else f"these takes need {chars} characters and the owner has allowed {left}: `python -m sutradhar run {slug}` asks them"


def main(root: Path, action: str, args: list[str], *, made: str | None = None, words: str | None = None, tempo: float = 1.0) -> int:
    def script(slug: str):
        return load_doc(episode_dir(root, slug), "story").script

    def need(n: int, usage: str) -> None:
        if len(args) < n:
            raise ValueError(f"usage: python -m sutradhar voice {usage}")

    if action == "status":
        print(json.dumps(status(root).as_dict(), indent=2))
        return 0
    if action == "plan":
        need(1, "plan <slug>")
        p = T.plan(root, args[0], script(args[0]))
        cfg_el = film_config(root, args[0])["elevenlabs"]
        cost, cap = T.credits(p.chars, root), int(cfg_el.get("film_credit_budget", 0))
        provider = "rest_api" if secret(root, KEY_NAME) else "connector_import"
        print(
            json.dumps(
                {
                    "reuse": [r.id for r in p.reuse],
                    "make": [r.id for r in p.make],
                    "chars": p.chars,
                    "credits": cost,
                    "list_credits": p.chars,
                    "model_id": cfg_el["model_id"],
                    "provider": provider,
                    "film_credit_budget": cap,
                    "within_budget": not cap or cost <= cap,
                },
                indent=2,
                ensure_ascii=False,
            )
        )
        return 0 if not cap or cost <= cap else 2
    if action == "requests":
        need(1, "requests <slug>")
        p = T.plan(root, args[0], script(args[0]))
        cfg_el = film_config(root, args[0])["elevenlabs"]
        no = _not_allowed(root, args[0], p.chars)
        if no:
            print(f"sutradhar: {no}", file=sys.stderr)
            return 2
        out = [{"line": r.id, "voice_id": r.voice_id, "model_id": r.model_id, "language": r.language, "prompt": r.prompt} for r in p.make]
        print(
            json.dumps(
                {"model_id": cfg_el["model_id"], "credits": T.credits(p.chars, root), "list_credits": p.chars, "lines": out},
                indent=2,
                ensure_ascii=False,
            )
        )
        return 0
    if action == "make":
        need(1, "make <slug>")
        sc = script(args[0])
        p = T.plan(root, args[0], sc)
        if not p.make:
            print(json.dumps({"made": [], "chars_spent": 0, "note": "every take is current"}))
            return 0
        cap = int(film_config(root, args[0])["elevenlabs"].get("film_credit_budget", 0))
        cost = T.credits(p.chars, root)
        if cap and cost > cap:
            print(
                f"sutradhar: {len(p.make)} lines would cost about {cost} credits, over film_credit_budget {cap}: "
                "narrow the story to one incident and cut lines, never speed them up",
                file=sys.stderr,
            )
            return 2
        no = _not_allowed(root, args[0], p.chars)
        if no:
            print(f"sutradhar: {no}", file=sys.stderr)
            return 2
        r = status(root, needed_chars=p.chars)
        if not r.ok:
            print(f"sutradhar: narration cannot be made: {r.reason}", file=sys.stderr)
            return 2
        res = T.synthesize(root, args[0], sc, ElevenLabs.from_env(root), budget=r.usage.left)
        A.spend(root, args[0], res.chars_spent)
        edir = episode_dir(root, args[0])
        if res.chars_spent and state_path(edir).exists():
            st = load_state(edir, args[0])
            st.add_cost("voice_chars", res.chars_spent)
            save_state(edir, st)
        print(json.dumps({"made": res.made, "reused": res.reused, "chars_spent": res.chars_spent, "problems": res.problems}, indent=2, ensure_ascii=False))
        return 2 if res.problems else 0
    if action == "import":
        need(3, "import <slug> <line id> <audio file>")
        how = json.loads(Path(made).read_text(encoding="utf-8")) if made else None
        wt = json.loads(Path(words).read_text(encoding="utf-8")) if words else None
        chars = next((len(r.prompt) for r in T.plan(root, args[0], script(args[0])).make if r.id == args[1]), 0)
        info = T.import_take(root, args[0], script(args[0]), args[1], Path(args[2]), made=how, words=wt)
        A.spend(root, args[0], chars)
        bad = T.check(info, root)
        print(
            json.dumps(
                {"line": info.id, "file": info.file, "speech_s": round(info.speech, 2), "words": len(info.words), "problems": bad}, indent=2, ensure_ascii=False
            )
        )
        return 2 if bad else 0
    if action == "times":
        need(1, "times <slug>")
        said = film_words_of(root, args[0])
        for x in story_slots(episode_dir(root, args[0])):
            words = " ".join(f"{i}:{w}@{a:.2f}" for i, (w, a, _) in enumerate(said.get(x.id, [])))
            print(f"{x.id:14} {x.start:7.2f} {x.spoken:7.2f} {x.end:7.2f}  {words or x.moment.show}")
        return 0
    if action == "restore":
        need(1, "restore <slug>")
        client = ElevenLabs.from_env(root) if secret(root, KEY_NAME) else None
        r = T.restore(root, args[0], client)
        print(json.dumps(vars(r), indent=2, ensure_ascii=False))
        return 2 if r.missing else 0
    if action == "retime":
        need(1, "retime <slug> --tempo T")
        from .retime import retime

        print(json.dumps(retime(root, args[0], tempo), indent=2))
        return 0
    raise ValueError(f"unknown voice action {action!r}")


__all__ = ["main", "VoiceError"]
