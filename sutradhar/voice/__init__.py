"""Narration (phase 4): ElevenLabs takes per script line, cached in the episode, checked,
laid on the timeline and mixed under the score.

    status(root)            can this machine make narration now, and is it licensed for the channel
    takes.synthesize(...)   make the missing takes (spends characters)
    takes.import_take(...)  bring in a take made elsewhere
    assemble.*              place takes on the timeline, check the fit, render the track
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from ..config import config
from ..env import secret
from .eleven import KEY_NAME, ElevenLabs, Usage, VoiceAuthError, VoiceError, VoiceQuotaError

__all__ = ["ElevenLabs", "Readiness", "Usage", "VoiceAuthError", "VoiceError", "VoiceQuotaError", "status"]


@dataclass
class Readiness:
    ok: bool  # narration can be made now and published
    reason: str
    usage: Usage | None = None

    def as_dict(self) -> dict:
        u = self.usage
        return {
            "ok": self.ok,
            "reason": self.reason,
            "tier": u.tier if u else None,
            "chars_left": u.left if u else None,
            "commercial": u.commercial if u else None,
        }


def status(root: Path, client: ElevenLabs | None = None, needed_chars: int = 0) -> Readiness:
    """Read the account (no characters spent) and say whether a narrated film can be made."""
    cfg = config(root)
    if client is None:
        if not secret(root, KEY_NAME):
            return Readiness(False, f"{KEY_NAME} is not set")
        client = ElevenLabs.from_env(root, cfg["elevenlabs"]["timeout_s"])
    try:
        u = client.usage()
    except VoiceError as e:
        return Readiness(False, str(e))
    if cfg["elevenlabs"]["commercial_tiers_only"] and not u.commercial:
        return Readiness(False, f"the {u.tier} plan has no commercial licence: upgrade to a paid plan to publish narration", u)
    want = int(needed_chars * cfg["voice"]["margin"])
    if want and u.left < want:
        return Readiness(False, f"{u.left} characters left, this film needs about {want} with margin", u)
    return Readiness(True, f"{u.tier} plan, {u.left} characters left", u)
