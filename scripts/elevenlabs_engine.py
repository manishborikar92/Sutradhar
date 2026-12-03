#!/usr/bin/env python3
"""Sutradhar — ElevenLabs v4 TTS Engine CLI & Facade (delegates to sutradhar.audio)."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

_SCRIPT_DIR = Path(__file__).resolve().parent
if str(_SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPT_DIR))

from sutradhar.audio.elevenlabs_tts import ElevenLabsEngine  # noqa: E402
from sutradhar.config import get_project_root, load_config  # noqa: E402


def main() -> None:
    """CLI subscription diagnostics for ElevenLabs engine."""
    parser = argparse.ArgumentParser(
        description="Sutradhar ElevenLabs v4 Engine Diagnostic Tool"
    )
    parser.add_argument(
        "--check-subscription",
        action="store_true",
        help="Check current ElevenLabs character credit balance and subscription status.",
    )
    args = parser.parse_args()
    if not args.check_subscription:
        parser.print_help()
        return

    root = get_project_root()
    engine = ElevenLabsEngine(config=load_config(root), project_root=root)
    try:
        sub = engine.get_subscription_info()
        print("ElevenLabs Subscription Information:")
        print(f"  Tier:             {sub.tier}")
        print(f"  Status:           {sub.status}")
        print(f"  Used Characters:  {sub.character_count:,}")
        print(f"  Character Limit:  {sub.character_limit:,}")
        print(f"  Remaining:        {sub.remaining_characters:,}")
        print(f"  Usage:            {sub.percent_used:.1f}%")

    finally:
        engine.close()


if __name__ == "__main__":
    main()
