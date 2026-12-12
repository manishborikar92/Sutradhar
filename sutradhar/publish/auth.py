"""`python -m sutradhar youtube auth`: sign in to the channel once, on this computer.

The browser opens Google's consent page (the OAuth "Desktop app" client in .env.local); Google
sends the code back to a one-time listener on 127.0.0.1, protected by PKCE and a random state,
and the refresh token it trades for is written to .env.local. Nothing else is stored, and the
token is never printed.
"""

from __future__ import annotations

import base64
import hashlib
import http.server
import secrets
import threading
import urllib.parse
import webbrowser
from pathlib import Path

from .. import net
from ..env import secret, set_secret
from .youtube import SCOPES, TOKEN_URL, AuthError

AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"


def pkce() -> tuple[str, str]:
    verifier = secrets.token_urlsafe(64)[:96]
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    return verifier, challenge


def consent_url(client_id: str, redirect: str, state: str, challenge: str) -> str:
    q = {
        "client_id": client_id,
        "redirect_uri": redirect,
        "response_type": "code",
        "scope": " ".join(SCOPES),
        "access_type": "offline",
        "prompt": "consent",
        "include_granted_scopes": "true",
        "state": state,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
    }
    return AUTH_URL + "?" + urllib.parse.urlencode(q)


def exchange(client_id: str, client_secret: str, code: str, verifier: str, redirect: str) -> str:
    form = {"client_id": client_id, "client_secret": client_secret, "code": code, "code_verifier": verifier}
    body = urllib.parse.urlencode({**form, "grant_type": "authorization_code", "redirect_uri": redirect}).encode()
    r = net.request("POST", TOKEN_URL, headers={"Content-Type": "application/x-www-form-urlencoded"}, data=body)
    d = r.json() if r.body else {}
    if not r.ok or "refresh_token" not in d:
        raise AuthError(f"Google did not return a refresh token ({r.status}: {d.get('error', 'no refresh_token')})")
    granted = set(d.get("scope", "").split())
    missing = [s for s in SCOPES if granted and s not in granted]
    if missing:
        raise AuthError(f"the sign-in did not grant {missing}: run it again and allow every permission")
    return d["refresh_token"]


def authorize(root: Path, *, open_browser: bool = True, timeout: float = 300, log=print) -> None:
    cid, csec = secret(root, "YOUTUBE_CLIENT_ID"), secret(root, "YOUTUBE_CLIENT_SECRET")
    if not (cid and csec):
        raise AuthError("YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET must be in .env.local first (docs/INTEGRATIONS.md#youtube)")
    verifier, challenge = pkce()
    state = secrets.token_urlsafe(24)
    got: dict = {}

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802 - http.server hook
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            if q.get("state", [""])[0] == state:
                got["code"], got["error"] = q.get("code", [""])[0], q.get("error", [""])[0]
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            msg = "Sutradhar is signed in. You can close this tab." if got.get("code") else "Sign-in did not finish. Go back to the terminal."
            self.wfile.write(f"<p>{msg}</p>".encode())

        def log_message(self, *a):
            pass

    srv = http.server.HTTPServer(("127.0.0.1", 0), Handler)
    redirect = f"http://127.0.0.1:{srv.server_port}/"
    url = consent_url(cid, redirect, state, challenge)
    t = threading.Thread(target=srv.handle_request, daemon=True)
    srv.timeout = timeout
    t.start()
    log("Sign in with the Google account that owns the channel, and allow every permission:")
    log(url)
    if open_browser:
        webbrowser.open(url)
    t.join(timeout + 5)
    srv.server_close()
    if not got.get("code"):
        raise AuthError(f"no sign-in came back ({got.get('error') or 'timed out'})")
    set_secret(root, "YOUTUBE_REFRESH_TOKEN", exchange(cid, csec, got["code"], verifier, redirect))
    log("Signed in; the refresh token is saved in .env.local.")
