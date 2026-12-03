#!/usr/bin/env python3
"""Sutradhar SQLite state machine and Pydantic schema validator CLI facade.

CLI commands:
    python scripts/db_manager.py --init
    python scripts/db_manager.py --context
    python scripts/db_manager.py --create-playlist [--title "..." --description "..." [--pillar "..."]]
    python scripts/db_manager.py --record-published
    python scripts/db_manager.py --repair
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Optional

from pydantic import ValidationError

_SCRIPTS_DIR = Path(__file__).resolve().parent
if str(_SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS_DIR))

from sutradhar.config import (  # noqa: E402
    LanguagePolicy,
    StateError,
    get_language_policy,
    get_project_root,
    load_config,
    load_json_file,
    resolve_paths,
    validate_config,
)
from sutradhar.db import (  # noqa: E402
    SCHEMA_SQL,
    SCHEMA_VERSION,
    checkpoint_uploaded_video,
    cmd_context,
    cmd_create_playlist,
    cmd_init,
    cmd_record_published,
    cmd_relocate_artifacts,
    cmd_repair,
    compute_pillar_rotation,
    connect_db,
    ensure_db_initialized,
    heal_and_backfill_v5_db,
    immediate_transaction,
    migrate_database_schema,
    record_published_video,
    resolve_or_insert_local_playlist,
)
from sutradhar.models import (  # noqa: E402
    BESPOKE_ASSET_DIRS,
    CANONICAL_ASSET_PREFIXES,
    NARRATIVE_TEMPLATES,
    AudioScriptPlan,
    BgmCue,
    CharacterPlacement,
    ContextualPill,
    EpisodePlan,
    EpisodePlanV2,
    NarrationSegment,
    PlaylistSelection,
    PropPlacement,
    PublishResult,
    ScenePlan,
    SfxEvent,
    StoryboardIR,
    StoryArc,
    StoryPhase,
    StoryResearch,
    ThumbnailSpec,
    VisualShot,
    WordCueRef,
    _validate_audio_filename,
    _validate_bespoke_asset_path,
    _validate_configured_bgm,
    _validate_rig_slug,
    _validate_tts_voice,
    count_billed_chars,
    devanagari_token_ratio,
    emit_pacing_warnings,
    has_devanagari,
    normalize_playlist_title,
    validate_playlist_selection_against_db,
    validate_playlist_selection_against_rows,
)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="db_manager.py",
        description="Sutradhar SQLite playlist & video state manager (Schema v5).",
    )
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--init", action="store_true", help="Initialize or migrate episodes.db to Schema v5")
    group.add_argument("--context", action="store_true", help="Print compact Schema v5 playlists, topics & rig context JSON")
    group.add_argument("--create-playlist", action="store_true", help="Optional: insert ACTIVE playlist from --title/--description or build/new_playlist.json")
    group.add_argument("--record-published", action="store_true", help="Idempotently record video from build/episode_plan.json & build/publish_result.json")
    group.add_argument("--repair", action="store_true", help="Repair Schema v5 consistency, backfill history & verify integrity")
    group.add_argument("--relocate-artifacts", type=Path, metavar="JSON", help="Apply verified archive paths to published videos")

    parser.add_argument("--title", default=None, help="Pure-English playlist title (with --create-playlist)")
    parser.add_argument("--description", default=None, help="Pure-English playlist description (with --create-playlist)")
    parser.add_argument("--pillar", default=None, help="Optional default pillar (with --create-playlist)")
    return parser


def main(argv: Optional[list[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        if not args.create_playlist and any(v is not None for v in (args.title, args.description, args.pillar)):
            raise StateError("--title, --description, and --pillar may only be used with --create-playlist.")

        root = get_project_root()
        cfg = load_config(root)

        if args.init:
            result = cmd_init(root, cfg)
        elif args.context:
            result = cmd_context(root, cfg)
        elif args.create_playlist:
            result = cmd_create_playlist(
                root,
                cfg,
                title=args.title,
                description=args.description,
                default_pillar=args.pillar,
            )
        elif args.record_published:
            result = cmd_record_published(root, cfg)
        elif args.relocate_artifacts is not None:
            result = cmd_relocate_artifacts(root, cfg, args.relocate_artifacts)
        elif args.repair:
            result = cmd_repair(root, cfg)
        else:
            raise StateError("No valid command flag provided.")

        if args.context:
            print(json.dumps(result, separators=(",", ":"), ensure_ascii=False))
        else:
            print(json.dumps(result, indent=2, ensure_ascii=False))
        return 0
    except StateError as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1
    except Exception as exc:  # pragma: no cover - defensive catch-all
        print(f"[FATAL] Unexpected error: {exc}", file=sys.stderr)
        return 2


__all__ = [
    "BESPOKE_ASSET_DIRS",
    "CANONICAL_ASSET_PREFIXES",
    "NARRATIVE_TEMPLATES",
    "SCHEMA_SQL",
    "SCHEMA_VERSION",
    "AudioScriptPlan",
    "BgmCue",
    "CharacterPlacement",
    "ContextualPill",
    "EpisodePlan",
    "EpisodePlanV2",
    "LanguagePolicy",
    "NarrationSegment",
    "PlaylistSelection",
    "PropPlacement",
    "PublishResult",
    "ScenePlan",
    "SfxEvent",
    "StateError",
    "StoryboardIR",
    "StoryArc",
    "StoryPhase",
    "StoryResearch",
    "ThumbnailSpec",
    "VisualShot",
    "WordCueRef",
    "ValidationError",
    "_validate_audio_filename",
    "_validate_bespoke_asset_path",
    "_validate_configured_bgm",
    "_validate_rig_slug",
    "_validate_tts_voice",
    "build_parser",
    "checkpoint_uploaded_video",
    "cmd_context",
    "cmd_create_playlist",
    "cmd_init",
    "cmd_record_published",
    "cmd_repair",
    "compute_pillar_rotation",
    "connect_db",
    "count_billed_chars",
    "devanagari_token_ratio",
    "emit_pacing_warnings",
    "ensure_db_initialized",
    "get_language_policy",
    "get_project_root",
    "has_devanagari",
    "heal_and_backfill_v5_db",
    "immediate_transaction",
    "load_config",
    "load_json_file",
    "main",
    "migrate_database_schema",
    "normalize_playlist_title",
    "record_published_video",
    "resolve_or_insert_local_playlist",
    "resolve_paths",
    "validate_config",
    "validate_playlist_selection_against_db",
    "validate_playlist_selection_against_rows",
]


if __name__ == "__main__":
    raise SystemExit(main())
