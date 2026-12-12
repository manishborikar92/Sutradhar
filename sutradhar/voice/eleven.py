"""ElevenLabs text to speech over its REST API (standard library only, through `sutradhar.net`).

Only three calls are used, and only `speak` spends characters:

    GET  /v1/user/subscription                    tier, characters used and allowed
    GET  /v1/voices/{voice_id}                    the voice exists and this key can use it
    POST /v1/text-to-speech/{voice_id}/with-timestamps
         audio (base64) and per-character timings for the text

The key comes from ELEVENLABS_API_KEY (environment or .env.local); it is sent only as the
`xi-api-key` header and never appears in an error, a log or a file.
"""

from __future__ import annotations

import base64
from dataclasses import dataclass, field
from pathlib import Path

from .. import net
from ..env import redact, secret

API = "https://api.elevenlabs.io"
KEY_NAME = "ELEVENLABS_API_KEY"
FREE_TIERS = ("free",)  # the free plan has no commercial licence; every paid tier has one
NO_LANGUAGE_CODE = ("eleven_multilingual_v2", "eleven_monolingual_v1", "eleven_multilingual_v1")


class VoiceError(RuntimeError):
    """A voice request failed; the message is safe to show (no key, no audio)."""


class VoiceAuthError(VoiceError):
    """No key, or the key was refused."""


class VoiceQuotaError(VoiceError):
    """The account has too few characters left for the request."""


@dataclass
class Usage:
    tier: str
    used: int
    limit: int
    resets_at: int = 0  # unix seconds

    @property
    def left(self) -> int:
        return max(0, self.limit - self.used)

    @property
    def commercial(self) -> bool:
        return self.tier.lower() not in FREE_TIERS


@dataclass
class Take:
    audio: bytes
    alignment: dict  # {"characters": [...], "character_start_times_seconds": [...], "character_end_times_seconds": [...]}
    request_id: str = ""
    chars: int = 0
    meta: dict = field(default_factory=dict)
    history_item_id: str = ""


class ElevenLabs:
    def __init__(self, key: str, *, timeout: float = 120, root: Path | None = None):
        if not key:
            raise VoiceAuthError(f"{KEY_NAME} is not set: add it to .env.local (see docs/INTEGRATIONS.md#elevenlabs)")
        self._key, self.timeout, self._root = key, timeout, root

    @classmethod
    def from_env(cls, root: Path, timeout: float = 120) -> ElevenLabs:
        return cls(secret(root, KEY_NAME), timeout=timeout, root=root)

    # -------------------------------------------------------------- calls
    def usage(self) -> Usage:
        r = self._call("GET", "/v1/user/subscription")
        d = r.json()
        return Usage(
            tier=str(d.get("tier", "")),
            used=int(d.get("character_count", 0)),
            limit=int(d.get("character_limit", 0)),
            resets_at=int(d.get("next_character_count_reset_unix") or 0),
        )

    def voice(self, voice_id: str) -> dict:
        d = self._call("GET", f"/v1/voices/{voice_id}").json()
        return {"voice_id": d.get("voice_id", voice_id), "name": d.get("name", ""), "category": d.get("category", "")}

    def speak(
        self,
        text: str,
        *,
        voice_id: str,
        model_id: str,
        settings: dict | None = None,
        seed: int | None = None,
        output_format: str = "mp3_44100_128",
        language_code: str = "",
        previous_text: str = "",
        next_text: str = "",
    ) -> Take:
        body: dict = {"text": text, "model_id": model_id}
        if settings:
            body["voice_settings"] = settings
        if seed is not None:
            body["seed"] = int(seed) % 4_294_967_296
        if language_code and model_id not in NO_LANGUAGE_CODE:
            body["language_code"] = language_code
        if previous_text:
            body["previous_text"] = previous_text
        if next_text:
            body["next_text"] = next_text
        r = self._call("POST", f"/v1/text-to-speech/{voice_id}/with-timestamps?output_format={output_format}", json_body=body)
        d = r.json()
        if not d.get("audio_base64"):
            raise VoiceError("the voice service answered without audio")
        return Take(
            audio=base64.b64decode(d["audio_base64"]),
            alignment=d.get("alignment") or d.get("normalized_alignment") or {},
            request_id=r.headers.get("request-id", ""),
            chars=len(text),
            history_item_id=r.headers.get("history-item-id", ""),
        )

    def history_audio(self, history_item_id: str) -> bytes:
        """The audio of an earlier generation, from the account's history. Spends nothing."""
        r = self._call("GET", f"/v1/history/{history_item_id}/audio", accept="audio/mpeg")
        if not r.body:
            raise VoiceError(f"history item {history_item_id} has no audio")
        return r.body

    def find_history(self, *, request_id: str = "", text: str = "", voice_id: str = "", pages: int = 10) -> str:
        """The history item id of an earlier generation, found by its request id or, failing
        that, by its exact text and voice (the newest such item). Returns "" when the history
        no longer has it."""
        after, by_text = "", ""
        for _ in range(pages):
            q = "page_size=1000" + (f"&voice_id={voice_id}" if voice_id else "") + (f"&start_after_history_item_id={after}" if after else "")
            d = self._call("GET", f"/v1/history?{q}").json()
            for h in d.get("history") or []:
                if request_id and h.get("request_id") == request_id:
                    return str(h.get("history_item_id", ""))
                if not by_text and text and h.get("text") == text and (not voice_id or h.get("voice_id") == voice_id):
                    by_text = str(h.get("history_item_id", ""))
            if not d.get("has_more"):
                break
            after = d.get("last_history_item_id") or ""
        return by_text

    # -------------------------------------------------------------- plumbing
    def _call(self, method: str, path: str, json_body=None, accept: str = "application/json") -> net.Response:
        headers = {"xi-api-key": self._key, "Accept": accept}
        try:
            r = net.with_retries(lambda: net.request(method, API + path, headers=headers, json_body=json_body, timeout=self.timeout), tries=4)
        except net.NetError as e:
            raise VoiceError(f"cannot reach the voice service: {self._clean(str(e))}") from None
        if r.ok:
            return r
        detail = _detail(r)
        # quota first: ElevenLabs answers an empty account with 401 and status quota_exceeded
        if r.status in (402, 429) or detail.get("status") in ("quota_exceeded", "payment_required", "insufficient_credits"):
            raise VoiceQuotaError(f"the voice account cannot pay for this ({r.status}): {self._clean(detail.get('message', ''))}")
        if r.status in (401, 403) or detail.get("status") in ("invalid_api_key", "missing_permissions"):
            raise VoiceAuthError(f"the voice service refused the key ({r.status}): {self._clean(detail.get('message', ''))}")
        raise VoiceError(f"{method} {path.split('?')[0]} failed ({r.status}): {self._clean(detail.get('message', '') or r.text(300))}")

    def _clean(self, text: str) -> str:
        text = text.replace(self._key, "***") if self._key else text
        return redact(text, self._root) if self._root else text


def _detail(r: net.Response) -> dict:
    try:
        d = r.json().get("detail", {})
    except ValueError:
        return {}
    if isinstance(d, str):
        return {"message": d}
    if isinstance(d, list):  # validation errors
        return {"message": "; ".join(str(x.get("msg", x)) if isinstance(x, dict) else str(x) for x in d)}
    return d if isinstance(d, dict) else {}
