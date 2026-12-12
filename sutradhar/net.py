"""A small HTTPS client on the standard library, shared by the voice and YouTube clients.

Every non-2xx answer comes back as a Response (never an exception), so callers decide what a
status means; network failures raise NetError. Redirects are not followed, because YouTube's
resumable upload answers 308 to mean "send the rest". Tests replace `transport`.
"""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field


class NetError(RuntimeError):
    """The request never got an HTTP answer (DNS, TLS, timeout, connection reset)."""


@dataclass
class Response:
    status: int
    body: bytes = b""
    headers: dict[str, str] = field(default_factory=dict)  # lower-case names

    @property
    def ok(self) -> bool:
        return 200 <= self.status < 300

    def json(self) -> dict:
        return json.loads(self.body.decode("utf-8")) if self.body else {}

    def text(self, limit: int = 600) -> str:
        return self.body.decode("utf-8", "replace")[:limit]


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):  # noqa: D401 - urllib hook
        return None


_OPENER = urllib.request.build_opener(_NoRedirect)


def _urllib(method: str, url: str, headers: dict[str, str], data: bytes | None, timeout: float) -> Response:
    req = urllib.request.Request(url, data=data, method=method, headers=headers)
    try:
        with _OPENER.open(req, timeout=timeout) as r:
            return Response(r.status, r.read(), {k.lower(): v for k, v in r.headers.items()})
    except urllib.error.HTTPError as e:
        return Response(e.code, e.read() or b"", {k.lower(): v for k, v in (e.headers or {}).items()})
    except (urllib.error.URLError, TimeoutError, ConnectionError, OSError) as e:
        raise NetError(f"{method} {url.split('?')[0]}: {e}") from e


transport = _urllib  # replaced in tests


def request(method: str, url: str, *, headers: dict | None = None, data: bytes | None = None, json_body=None, timeout: float = 60) -> Response:
    h = dict(headers or {})
    if json_body is not None:
        data = json.dumps(json_body, ensure_ascii=False).encode("utf-8")
        h.setdefault("Content-Type", "application/json; charset=utf-8")
    return transport(method, url, h, data, timeout)


RETRY_STATUS = (429, 500, 502, 503, 504)


def with_retries(fn, *, tries: int = 5, base: float = 2.0, sleep=time.sleep):
    """Call fn() until it returns a Response that is not a retryable status, backing off
    exponentially on 429/5xx and on network errors. Returns the last Response."""
    last: Exception | None = None
    for k in range(tries):
        try:
            r = fn()
            if r.status not in RETRY_STATUS:
                return r
            last = None
        except NetError as e:
            last, r = e, None
        if k < tries - 1:
            sleep(min(60.0, base * (2**k)))
    if last is not None:
        raise last
    return r
