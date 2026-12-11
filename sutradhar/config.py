"""Settings from config.yaml at the repository root, merged over the defaults below.

Every threshold the ledger, the orchestrator and the research and script gates use is read
from here, so one value lives in one place. Keys are documented in config.yaml.
"""

from __future__ import annotations

import copy
from functools import lru_cache
from pathlib import Path

import yaml

from .paths import ROOT

DEFAULTS: dict = {
    "dedupe": {"fingerprint_block": 0.60, "fingerprint_review": 0.35, "synopsis_block": 0.55, "synopsis_review": 0.35, "text_block": 0.70, "text_review": 0.40},
    "ideate": {"candidates": 5, "recent_window": 6},
    "claims": {"ttl_hours": 48},
    "run": {"max_repairs": 3, "min_free_gb": 5},
    "voice": {"usage_max_age_minutes": 60, "margin": 1.2, "default_chars_per_video": 900},
    "script": {
        "aksharas_per_second": 5.5,
        "min_speech_share": 0.40,
        "max_speech_share": 0.85,
        "max_segment_aksharas": 140,
        "min_devanagari_share": 0.85,
    },
    "research": {"min_sources": 2, "min_quote_chars": 40},
}


def _merge(base: dict, over: dict) -> dict:
    out = copy.deepcopy(base)
    for k, v in (over or {}).items():
        out[k] = _merge(out[k], v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out


@lru_cache(maxsize=8)
def _load(path: str) -> dict:
    p = Path(path)
    data = yaml.safe_load(p.read_text(encoding="utf-8")) if p.exists() else {}
    return _merge(DEFAULTS, data or {})


def config(root: Path = ROOT) -> dict:
    """The merged settings for the repository at `root` (cached; tests pass a temp root)."""
    return _load(str(Path(root) / "config.yaml"))
