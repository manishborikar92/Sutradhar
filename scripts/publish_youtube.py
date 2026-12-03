#!/usr/bin/env python3
"""Sutradhar YouTube Publishing & Read-Only Verification CLI Facade (`sutradhar.publishing`).

Supported commands:
    python scripts/publish_youtube.py                     # Default: --publish (4-step crash-safe publish)
    python scripts/publish_youtube.py --publish           # Validate, upload + checkpoint, playlist, thumb CDN & commit DB
    python scripts/publish_youtube.py --sync-playlists    # Sync English playlist titles/descriptions/privacy
    python scripts/publish_youtube.py --update-thumbnail  # Thumbnail-only upload + sardefault.jpg CDN verify
    python scripts/publish_youtube.py --verify-only       # Strictly read-only live YouTube/CDN/DB audit
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Optional

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from sutradhar.config import StateError, get_project_root  # noqa: E402
from sutradhar.publishing.metadata_policy import (  # noqa: E402
    MetadataPolicyError,
    PlaylistResolutionError,
    format_description_with_citations,
)
from sutradhar.publishing.youtube_client import (  # noqa: E402
    PublishPipelineError,
    compute_scheduled_publish_time,
    load_env_file,
    publish_episode,
    sync_playlists,
    update_thumbnail_only,
    verify_live_channel_state,
)


def run_publish_pipeline(
    root: Path, *, commit_db: Optional[bool] = None, publish_at: Optional[str] = None, resume_upload: bool = False
) -> dict[str, Any]:
    """Compatibility entry point delegating to ``sutradhar.publishing.youtube_client.publish_episode``."""
    return publish_episode(root, commit_db=commit_db, publish_at=publish_at, resume_upload=resume_upload)


class _StrictParser(argparse.ArgumentParser):
    def error(self, message: str) -> None:
        raise ValueError(message)


def build_parser() -> argparse.ArgumentParser:
    parser = _StrictParser(
        prog="publish_youtube.py",
        description="Sutradhar YouTube publishing, playlist sync, thumbnail verification & read-only audit.",
    )
    mode = parser.add_mutually_exclusive_group(required=False)
    mode.add_argument("--publish", action="store_true", help="Publish build/output/final_short.mp4 and commit DB atomically")
    mode.add_argument("--resume-upload", action="store_true", help="Finish a reviewed UPLOADED checkpoint without uploading again")
    mode.add_argument("--sync-playlists", action="store_true", help="Synchronize English playlists & import untracked Studio playlists")
    mode.add_argument("--update-thumbnail", action="store_true", help="Upload & CDN-verify custom thumbnail only")
    mode.add_argument("--verify-only", action="store_true", help="Read-only live audit of playlists, videos & CDN parity")

    parser.add_argument("--video-id", default=None, help="Target video ID (for --update-thumbnail)")
    parser.add_argument("--thumbnail-path", default=None, help="Custom thumbnail path (for --update-thumbnail)")
    parser.add_argument("--playlist-id", type=int, default=None, help="Target playlist_id (for --sync-playlists)")
    parser.add_argument("--publish-at", default=None, help="Schedule the upload at an explicit ISO 8601 timestamp with timezone")
    return parser


def main(argv: Optional[list[str]] = None) -> int:
    raw_args = sys.argv[1:] if argv is None else argv
    parser = build_parser()
    try:
        args = parser.parse_args(raw_args)
        if args.publish_at is not None and (args.verify_only or args.sync_playlists or args.update_thumbnail or args.resume_upload):
            raise ValueError("--publish-at is only supported with --publish.")
    except ValueError as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1
    except SystemExit as exc:
        return int(exc.code) if isinstance(exc.code, int) else 1

    try:
        root = get_project_root()
        if args.verify_only:
            res = verify_live_channel_state(root)
            print(json.dumps(res, indent=2, ensure_ascii=False))
            return 0 if res.get("status") == "ok" else 1
        if args.sync_playlists:
            res = sync_playlists(root, playlist_id=args.playlist_id)
            print(json.dumps(res, indent=2, ensure_ascii=False))
            return 0
        if args.update_thumbnail:
            thumb_p = Path(args.thumbnail_path) if args.thumbnail_path else None
            res = update_thumbnail_only(root, video_id=args.video_id, thumbnail_path=thumb_p)
            print(json.dumps(res, indent=2, ensure_ascii=False))
            return 0

        res = run_publish_pipeline(root, publish_at=args.publish_at, resume_upload=args.resume_upload)
        print(json.dumps(res, indent=2, ensure_ascii=False))
        return 0 if res.get("upload_status") in ("PUBLISHED", "PRIVATE_REVIEW") else 1
    except (PublishPipelineError, MetadataPolicyError, PlaylistResolutionError, StateError) as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1
    except Exception as exc:  # pragma: no cover
        print(f"[FATAL] Unexpected error in publish_youtube.py: {exc}", file=sys.stderr)
        return 2


__all__ = [
    "MetadataPolicyError",
    "PlaylistResolutionError",
    "PublishPipelineError",
    "build_parser",
    "compute_scheduled_publish_time",
    "format_description_with_citations",
    "load_env_file",
    "main",
    "run_publish_pipeline",
    "sync_playlists",
]


if __name__ == "__main__":
    raise SystemExit(main())
