"""High-level YouTube publishing, playlist sync, thumbnail update, and read-only audit workflows."""

from __future__ import annotations

import contextlib
import hashlib
import json
import os
import shutil
import tempfile
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

from sutradhar.config import BuildPaths, display_relpath, load_config, prepare_build_stage, resolve_build_paths
from sutradhar.db import (
    ADVISORY_NAMESPACE,
    PUBLISH_LOCK,
    _load_audio_ledger_ids,
    checkpoint_uploaded_video,
    check_database_integrity,
    connect_db,
    database_url,
    ensure_db_initialized,
    write_transaction,
    record_published_video,
    resolve_or_insert_local_playlist,
)
from sutradhar.models import (
    EpisodePlanV2,
    PublishResult,
    YOUTUBE_ID_RE,
    has_devanagari,
    normalize_playlist_title,
)
from sutradhar.publishing.metadata_policy import (
    MetadataPolicyError,
    PlaylistResolutionError,
    build_video_metadata,
    list_channel_playlists_paginated,
    list_playlist_video_ids_paginated,
    resolve_or_create_playlist,
    validate_english_playlist_description,
    validate_english_playlist_title,
)
from sutradhar.publishing.oauth_refresh import (
    TOKEN_ENDPOINT,
    YOUTUBE_WRITE_SCOPES,
    parse_env_content,
)
from sutradhar.publishing.thumbnail_verifier import (
    ThumbnailValidationError,
    ThumbnailVerificationError,
    upload_thumbnail_and_verify,
    validate_local_thumbnail,
    verify_live_sardefault_parity,
)

from sutradhar.release_artifacts import archive_release, release_fingerprints


class PublishPipelineError(RuntimeError):
    """Raised when YouTube publication, verification, or safety guardrails fail."""


def load_env_file(root: Path) -> dict[str, str]:
    """Parse .env.local if present without mutating parent process environment."""
    env_file = root / ".env.local"
    if not env_file.is_file():
        return {}
    return parse_env_content(env_file.read_text(encoding="utf-8-sig"))


def _resolve_oauth_credentials(root: Path) -> tuple[Optional[str], Optional[str], Optional[str]]:
    env_creds = load_env_file(root)
    client_id = os.environ.get("YOUTUBE_CLIENT_ID") or env_creds.get("YOUTUBE_CLIENT_ID")
    client_secret = os.environ.get("YOUTUBE_CLIENT_SECRET") or env_creds.get("YOUTUBE_CLIENT_SECRET")
    refresh_token = os.environ.get("YOUTUBE_REFRESH_TOKEN") or env_creds.get("YOUTUBE_REFRESH_TOKEN")
    return client_id, client_secret, refresh_token


def build_youtube_client(root: Path, *, readonly: bool = False) -> Any:
    """Construct an authenticated YouTube Data API v3 client from `.env.local` or env vars."""
    client_id, client_secret, refresh_token = _resolve_oauth_credentials(root)
    if not (client_id and client_secret and refresh_token):
        raise PublishPipelineError(
            "Missing YouTube OAuth credentials (YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN)."
        )

    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build

    # For readonly audits, omit explicit scopes so Google refreshes with whatever
    # YouTube scopes were granted to the refresh token (e.g. `youtube` or `youtube.readonly`).
    scopes = None if readonly else list(YOUTUBE_WRITE_SCOPES)
    creds = Credentials(
        token=None,
        refresh_token=refresh_token,
        token_uri=TOKEN_ENDPOINT,
        client_id=client_id,
        client_secret=client_secret,
        scopes=scopes,
    )
    return build("youtube", "v3", credentials=creds)


def compute_scheduled_publish_time(pub_cfg: dict[str, Any]) -> str:
    """Calculate next upcoming scheduled publication timestamp in UTC (ISO-8601 RFC 3339)."""
    now_utc = datetime.now(timezone.utc)
    sched_time_str = str(pub_cfg.get("scheduled_publish_time_utc") or "12:30")
    try:
        hh, mm = map(int, sched_time_str.split(":"))
    except ValueError:
        hh, mm = 12, 30

    target_dt = now_utc.replace(hour=hh, minute=mm, second=0, microsecond=0)
    if target_dt <= now_utc + timedelta(minutes=15):
        target_dt += timedelta(days=1)
    return target_dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def _normalize_explicit_publish_time(value: str) -> str:
    try:
        target = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise PublishPipelineError("--publish-at requires an ISO 8601 timestamp with a timezone.") from exc
    if target.tzinfo is None or target.utcoffset() is None:
        raise PublishPipelineError("--publish-at requires an explicit timezone.")
    if target <= datetime.now(timezone.utc):
        raise PublishPipelineError("--publish-at must be in the future.")
    return target.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _load_optional_json(path: Path) -> Optional[dict[str, Any]]:
    if not path.is_file():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def _extract_quality_metrics(
    root: Path,
    build_paths: BuildPaths,
    final_video_path: Path,
    thumbnail_path: Path,
    plan_data: dict[str, Any],
) -> dict[str, Any]:
    qa_report = _load_optional_json(build_paths.qa_report_json) or {}
    render_report = _load_optional_json(build_paths.render_report_json) or {}
    if not qa_report and isinstance(render_report.get("v2_quality_gate"), dict):
        qa_report = render_report["v2_quality_gate"]

    motion_gate = qa_report.get("motion_and_look_gate") or {}
    kc = motion_gate.get("kinocut") or {}
    mp4_gate = qa_report.get("mp4_gate") or {}

    return {
        "file_bytes": final_video_path.stat().st_size if final_video_path.is_file() else render_report.get("file_bytes"),
        "duration_sec": mp4_gate.get("duration_sec") or render_report.get("duration_sec") or plan_data.get("target_duration_sec"),
        "kinocut_score": kc.get("dark_score") if kc.get("dark_score") is not None else render_report.get("kinocut_dark_score"),
        "static_fraction": kc.get("static_fraction"),
        "thumbnail_asset_path": display_relpath(thumbnail_path, root) if thumbnail_path.is_file() else None,
        "video_asset_path": display_relpath(final_video_path, root) if final_video_path.is_file() else None,
        "visual_direction_version": (
            (plan_data.get("storyboard_ir") or {}).get("visual_direction_version")
            or render_report.get("runtime_version")
            or "v2_storycraft"
        ),
    }


def _validate_pre_publish_artifacts(
    root: Path,
    cfg: dict[str, Any],
    build_paths: BuildPaths,
    final_video_path: Path,
    episode_plan_path: Path,
    thumbnail_path: Path,
) -> tuple[dict[str, Any], EpisodePlanV2, dict[str, Any], dict[str, Any]]:
    if not final_video_path.is_file():
        raise PublishPipelineError(f"Missing master video file at '{final_video_path}'. Run render_and_qa.py first.")
    if not episode_plan_path.is_file():
        raise PublishPipelineError(f"Missing episode plan at '{episode_plan_path}'.")

    try:
        plan_bytes = episode_plan_path.read_bytes()
        plan_data = json.loads(plan_bytes.decode("utf-8"))
    except json.JSONDecodeError as exc:
        raise PublishPipelineError(f"Invalid JSON in '{episode_plan_path}': {exc}") from exc

    try:
        ep_model = EpisodePlanV2.model_validate(plan_data, context={"config": cfg})
    except Exception as exc:
        raise PublishPipelineError(f"EpisodePlanV2 validation failed before publishing: {exc}") from exc

    max_file_bytes = int((cfg.get("video") or {}).get("max_file_bytes", 57_671_680))
    actual_bytes = final_video_path.stat().st_size
    if actual_bytes > max_file_bytes:
        raise PublishPipelineError(
            f"Master MP4 '{final_video_path.name}' ({actual_bytes:,} B) exceeds max_file_bytes ({max_file_bytes:,} B)."
        )

    if not thumbnail_path.is_file():
        raise PublishPipelineError("Missing required v2 English cover thumbnail at 'thumbnail.jpg'.")
    qa_report = _load_optional_json(build_paths.qa_report_json)
    if not qa_report or qa_report.get("passed") is not True:
        raise PublishPipelineError("A passing qa_report.json is required. Run render_and_qa.py first.")
    approved = release_fingerprints(build_paths.build_dir)
    if qa_report.get("artifact_sha256") != approved or hashlib.sha256(plan_bytes).hexdigest() != approved["episode_plan.json"]:
        raise PublishPipelineError("QA report does not match the plan, video and thumbnail. Run render_and_qa.py again.")

    metadata = build_video_metadata(plan_data, cfg, strict_v2=True)
    quality_metrics = _extract_quality_metrics(root, build_paths, final_video_path, thumbnail_path, plan_data)
    quality_metrics["artifact_sha256"] = approved
    return plan_data, ep_model, metadata, quality_metrics


def publish_episode(
    root: Path,
    *,
    youtube_client: Any = None,
    commit_db: Optional[bool] = None,
    publish_at: Optional[str] = None,
    resume_upload: bool = False,
) -> dict[str, Any]:
    """Serialize publish attempts for a workspace, then upload or resume its reviewed cut."""
    root = Path(root).resolve()
    cfg = load_config(root)
    client_id, client_secret, refresh_token = _resolve_oauth_credentials(root)
    offline = os.environ.get("SUTRADHAR_OFFLINE_STUB") == "1" or not (
        youtube_client is not None or (client_id and client_secret and refresh_token)
    )
    should_commit_db = commit_db if commit_db is not None else not offline
    dsn = database_url(root) if should_commit_db and not offline else None
    with _publish_lock(dsn):
        return _publish_episode(root, cfg, youtube_client, dsn, publish_at, resume_upload, offline)


@contextlib.contextmanager
def _publish_lock(dsn: str | None):
    if dsn is None:
        yield
        return
    with connect_db(dsn) as lock:
        ensure_db_initialized(lock)
        result = lock.execute(
            "SELECT pg_try_advisory_lock(%s, %s) AS acquired",
            (ADVISORY_NAMESPACE, PUBLISH_LOCK),
        ).fetchone()
        if not result["acquired"]:
            raise PublishPipelineError("Another Sutradhar publish is in progress.")
        yield



def _publish_episode(
    root: Path,
    cfg: dict[str, Any],
    youtube_client: Any,
    dsn: str | None,
    publish_at: Optional[str],
    resume_upload: bool,
    is_offline_dry_run: bool,
) -> dict[str, Any]:
    pub_cfg = cfg.get("publishing", {})
    if resume_upload and publish_at is not None:
        raise PublishPipelineError("An upload checkpoint already has its own schedule.")
    if publish_at is not None:
        pub_cfg = {**pub_cfg, "upload_mode": "scheduled"}
        cfg = {**cfg, "publishing": pub_cfg}
    playlists_cfg = cfg.get("playlists", {})

    upload_mode = pub_cfg.get("upload_mode", "public")
    if upload_mode not in ("public", "private_review", "scheduled"):
        raise PublishPipelineError(
            f"Invalid upload_mode '{upload_mode}' in config.yaml. Must be 'public', 'private_review', or 'scheduled'."
        )

    allow_pub = bool(pub_cfg.get("allow_public_or_scheduled", False))
    if upload_mode in ("public", "scheduled") and not allow_pub:
        raise PublishPipelineError(
            f"Safety Violation: config.yaml upload_mode='{upload_mode}' requires allow_public_or_scheduled=true."
        )

    scheduled_publish_at: Optional[str] = None
    if upload_mode == "public":
        target_privacy = "public"
        target_publish_status = "PUBLISHED"
    elif upload_mode == "scheduled":
        target_privacy = "private"
        target_publish_status = "PUBLISHED"
        scheduled_publish_at = (
            _normalize_explicit_publish_time(publish_at)
            if publish_at is not None
            else compute_scheduled_publish_time(pub_cfg)
        )
    else:
        target_privacy = "private"
        target_publish_status = "PRIVATE_REVIEW"

    build_paths = resolve_build_paths(root, cfg)
    build_dir = build_paths.build_dir
    prepare_build_stage(build_paths, "publish")
    final_video_path = build_paths.final_short_mp4
    episode_plan_path = build_paths.plan_json
    thumbnail_path = build_paths.thumbnail_jpg
    crop_path = build_paths.thumbnail_2x3_crop_jpg
    out_path = build_paths.publish_result_json
    verif_path = build_paths.publish_verification_json

    try:
        plan_data, ep_model, metadata, quality_metrics = _validate_pre_publish_artifacts(
            root, cfg, build_paths, final_video_path, episode_plan_path, thumbnail_path
        )
    except MetadataPolicyError as exc:
        raise PublishPipelineError(str(exc)) from exc

    if publish_at is not None and is_offline_dry_run:
        raise PublishPipelineError("An explicit YouTube schedule requires a live API connection.")

    should_commit_db = dsn is not None
    if resume_upload and (is_offline_dry_run or not should_commit_db):
        raise PublishPipelineError("Resuming an upload requires live credentials and the production database.")
    audio_ledger_ids = _load_audio_ledger_ids(build_paths.audio_manifest)

    title = metadata["title"]
    description = metadata["description"]
    tags = metadata["tags"]
    category_id = metadata["categoryId"]
    default_lang = metadata["defaultLanguage"]
    default_audio_lang = metadata["defaultAudioLanguage"]

    verification_audit: dict[str, Any] = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "mode": "offline_dry_run" if is_offline_dry_run else "live_youtube_api",
        "video_id": None,
        "playlist_id": None,
        "thumbnail_upload_status": None,
        "checks": {},
        "verification_verdict": "PENDING",
    }

    local_playlist_id: Optional[int] = ep_model.playlist.playlist_id
    db_sync_result: Optional[dict[str, Any]] = None

    if is_offline_dry_run:
        if thumbnail_path.is_file():
            validate_local_thumbnail(
                thumbnail_path,
                expected_size=(1080, 1920),
                allowed_formats=("JPEG",),
                validate_2x3=True,
                crop_path=crop_path if crop_path.is_file() else None,
            )

        pl_num = int(local_playlist_id or 1)
        simulated_video_id = f"dryrun_{pl_num:03d}_{int(time.time())}"
        simulated_playlist_id = f"PL_dryrun_{pl_num:03d}"

        result_dict = {
            "video_id": simulated_video_id,
            "playlist_id": simulated_playlist_id,
            "upload_status": target_publish_status,
            "scheduled_publish_at": scheduled_publish_at,
            "upload_mode": upload_mode,
            "privacy_status": target_privacy,
            "video_url": f"https://youtu.be/{simulated_video_id}",
            "error_message": None,
        }
        verification_audit.update(
            {
                "video_id": simulated_video_id,
                "playlist_id": simulated_playlist_id,
                "thumbnail_upload_status": "simulated_ok" if thumbnail_path.is_file() else "not_provided",
                "checks": {
                    "title": {"expected": title, "actual": title, "match": True},
                    "description": {"expected": description, "actual": description, "match": True},
                    "tags": {"expected": tags, "actual": tags, "match": True},
                    "categoryId": {"expected": category_id, "actual": category_id, "match": True},
                    "defaultAudioLanguage": {"expected": default_audio_lang, "actual": default_audio_lang, "match": True},
                    "defaultLanguage": {"expected": default_lang, "actual": default_lang, "match": True},
                    "privacyStatus": {"expected": target_privacy, "actual": target_privacy, "match": True},
                    "publishAt": {"expected": scheduled_publish_at, "actual": scheduled_publish_at, "match": True},
                    "selfDeclaredMadeForKids": {"expected": False, "actual": False, "match": True},
                    "containsSyntheticMedia": {"expected": True, "actual": True, "match": True},
                    "playlist_membership": {
                        "playlist_id": simulated_playlist_id,
                        "is_member": True,
                        "match": True,
                    },
                },
                "verification_verdict": "PASSED (OFFLINE SIMULATION)",
            }
        )
    else:
        uploaded_video_id: Optional[str] = None
        resolved_yt_playlist_id: Optional[str] = None
        staging = None
        release_dir = None
        try:
            from googleapiclient.http import MediaFileUpload

            youtube = youtube_client if youtube_client is not None else build_youtube_client(root, readonly=False)

            if thumbnail_path.is_file():
                validate_local_thumbnail(
                    thumbnail_path,
                    expected_size=(1080, 1920),
                    allowed_formats=("JPEG",),
                    validate_2x3=True,
                    crop_path=crop_path if crop_path.is_file() else None,
                )

            # Step 1: Resolve/insert local playlist row & guard bespoke_asset_path before consuming quota
            default_pl_privacy = "private" if (upload_mode == "private_review" and not allow_pub) else "public"
            playlist_title = ep_model.playlist.title or "Sutradhar Shorts"
            playlist_desc = ep_model.playlist.description or f"Self-contained Hindi Shorts exploring {playlist_title}."
            playlist_privacy = default_pl_privacy

            pending = None
            if should_commit_db:
                conn = connect_db(dsn)
                try:
                    with write_transaction(conn) as cur:
                        existing = cur.execute(
                            "SELECT * FROM videos WHERE bespoke_asset_path = %s AND status NOT IN ('FAILED', 'SUPERSEDED')",
                            (ep_model.bespoke_asset_path,),
                        ).fetchone()
                        if resume_upload:
                            if existing is None or existing["status"] != "UPLOADED" or not existing["youtube_video_id"]:
                                raise PublishPipelineError("No upload checkpoint matches the current episode.")
                            checkpoint_plan = EpisodePlanV2.model_validate_json(existing["script_json"], context={"config": cfg})
                            if checkpoint_plan != ep_model or (
                                existing["file_bytes"] != quality_metrics["file_bytes"]
                            ):
                                raise PublishPipelineError("The reviewed episode does not match the upload checkpoint.")
                            history = cur.execute(
                                "SELECT details_json FROM publishing_history WHERE video_id = %s AND action = 'VIDEO_UPLOADED'",
                                (existing["video_id"],),
                            ).fetchone()
                            pending = json.loads(history["details_json"] or "{}") if history else {}
                            if pending:
                                if pending["artifact_sha256"] != quality_metrics["artifact_sha256"]:
                                    raise PublishPipelineError("The artifact hashes differ from the checkpoint.")
                                upload_mode = pending["upload_mode"]
                                if upload_mode in ("public", "scheduled") and not allow_pub:
                                    raise PublishPipelineError("The checkpoint requires public or scheduled publishing permission.")
                                cfg = {**cfg, "publishing": {**pub_cfg, "upload_mode": upload_mode}}
                                target_privacy = "public" if upload_mode == "public" else "private"
                                target_publish_status = "PRIVATE_REVIEW" if upload_mode == "private_review" else "PUBLISHED"
                            scheduled_publish_at = existing["scheduled_publish_at"]
                            if bool(scheduled_publish_at) != (upload_mode == "scheduled"):
                                raise PublishPipelineError("The configured upload mode differs from the checkpoint schedule.")
                            uploaded_video_id = existing["youtube_video_id"]
                            pl_row = dict(cur.execute(
                                "SELECT * FROM playlists WHERE playlist_id = %s", (existing["playlist_id"],)
                            ).fetchone())
                        else:
                            if existing is not None:
                                detail = " Use --resume-upload for a reviewed pending upload." if existing["status"] == "UPLOADED" else ""
                                raise PublishPipelineError(
                                    f"bespoke_asset_path '{ep_model.bespoke_asset_path}' was already used by video_id={existing['video_id']}.{detail}"
                                )
                            pl_row = resolve_or_insert_local_playlist(
                                cur,
                                cfg,
                                ep_model.playlist,
                                allow_existing_pending_on_create=True,
                            )
                        local_playlist_id = int(pl_row["playlist_id"])
                        playlist_title = pl_row["title"]
                        playlist_desc = pl_row["description"]
                        resolved_yt_playlist_id = pl_row.get("youtube_playlist_id")
                        playlist_privacy = pl_row.get("privacy_status") or default_pl_privacy
                finally:
                    conn.close()

            staging = tempfile.TemporaryDirectory(prefix=".upload-", dir=build_paths.tmp_dir, ignore_cleanup_errors=True)
            snapshot = Path(staging.name) / "release"
            archive_release(build_dir, snapshot, quality_metrics["artifact_sha256"])

            if not resume_upload:
                # Step 2: Upload MP4 and immediately checkpoint status='UPLOADED'
                status_body: dict[str, Any] = {
                    "privacyStatus": target_privacy,
                    "selfDeclaredMadeForKids": False,
                    "containsSyntheticMedia": True,
                }
                if scheduled_publish_at:
                    status_body["publishAt"] = scheduled_publish_at

                body = {
                    "snippet": {
                        "title": title,
                        "description": description,
                        "tags": tags,
                        "categoryId": category_id,
                        "defaultLanguage": default_lang,
                        "defaultAudioLanguage": default_audio_lang,
                    },
                    "status": status_body,
                }

                media = MediaFileUpload(str(snapshot / "final_short.mp4"), chunksize=1 * 1024 * 1024, resumable=True)
                try:
                    request = youtube.videos().insert(part="snippet,status", body=body, media_body=media)
                    response = None
                    while response is None:
                        _, response = request.next_chunk()
                finally:
                    media.stream().close()
                video_id = (response or {}).get("id")
                if not video_id:
                    raise PublishPipelineError(f"YouTube videos.insert returned no video ID: {response}")
                uploaded_video_id = str(video_id)

            if not resume_upload and should_commit_db and local_playlist_id is not None:
                quality_metrics["upload_checkpoint"] = {
                    "artifact_sha256": quality_metrics["artifact_sha256"],
                    "upload_mode": upload_mode,
                }
                checkpoint_uploaded_video(
                    root,
                    cfg,
                    ep_plan=ep_model,
                    youtube_video_id=uploaded_video_id,
                    local_playlist_id=local_playlist_id,
                    scheduled_publish_at=scheduled_publish_at,
                    quality_metrics=quality_metrics,
                    audio_ledger_ids=audio_ledger_ids,
                )

            checkpoint_payload = PublishResult.model_validate(
                {
                    "video_id": uploaded_video_id,
                    "playlist_id": resolved_yt_playlist_id,
                    "upload_status": "UPLOADED",
                    "scheduled_publish_at": scheduled_publish_at,
                    "upload_mode": upload_mode,
                    "privacy_status": target_privacy,
                    "video_url": f"https://youtu.be/{uploaded_video_id}",
                    "error_message": None,
                },
                context={"config": cfg},
            ).model_dump()
            out_path.write_text(json.dumps(checkpoint_payload, indent=2, ensure_ascii=False), encoding="utf-8")

            if should_commit_db:
                if not YOUTUBE_ID_RE.fullmatch(uploaded_video_id):
                    raise PublishPipelineError("Invalid YouTube video ID for a local release archive.")
                release_dir = root / "archives" / "releases" / uploaded_video_id
                archive_release(snapshot, release_dir, quality_metrics["artifact_sha256"])
                quality_metrics["video_asset_path"] = (release_dir / "final_short.mp4").relative_to(root).as_posix()
                quality_metrics["thumbnail_asset_path"] = (release_dir / "thumbnail.jpg").relative_to(root).as_posix()

            # Step 3: Unconditionally resolve/create YouTube playlist & attach video
            auto_create = bool(playlists_cfg.get("auto_create", True))
            pl_resolved = resolve_or_create_playlist(
                youtube,
                title=playlist_title,
                description=playlist_desc,
                explicit_playlist_id=resolved_yt_playlist_id,
                playlist_privacy=playlist_privacy,
                auto_create=auto_create,
            )
            resolved_yt_playlist_id = pl_resolved["playlist_id"]

            if should_commit_db and local_playlist_id is not None and resolved_yt_playlist_id:
                conn = connect_db(dsn)
                try:
                    with write_transaction(conn) as cur:
                        cur.execute(
                            """
                            UPDATE playlists
                            SET youtube_playlist_id = COALESCE(youtube_playlist_id, %s),
                                privacy_status = %s,
                                updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
                            WHERE playlist_id = %s
                            """,
                            (
                                resolved_yt_playlist_id,
                                pl_resolved.get("privacy_status") or playlist_privacy,
                                local_playlist_id,
                            ),
                        )
                finally:
                    conn.close()

            try:
                already_in_playlist = resume_upload and uploaded_video_id in list_playlist_video_ids_paginated(
                    youtube, resolved_yt_playlist_id
                )
                if not already_in_playlist:
                    youtube.playlistItems().insert(
                        part="snippet",
                        body={
                            "snippet": {
                                "playlistId": resolved_yt_playlist_id,
                                "resourceId": {"kind": "youtube#video", "videoId": uploaded_video_id},
                            }
                        },
                    ).execute()
            except Exception as pl_exc:
                raise PlaylistResolutionError(
                    f"Failed assigning video {uploaded_video_id} to playlist '{resolved_yt_playlist_id}': {pl_exc}"
                ) from pl_exc

            # Step 4: Wait for processing, upload & verify thumbnail CDN parity, read-back verify
            thumbnail_status = "not_provided"
            thumbnail_verification: dict[str, Any] = {"upload_status": "not_provided", "match": True}
            if thumbnail_path.is_file():
                thumbnail_verification = upload_thumbnail_and_verify(
                    youtube,
                    uploaded_video_id,
                    snapshot / "thumbnail.jpg",
                    is_short=True,
                    expected_build_dir=snapshot,
                    media_upload_cls=MediaFileUpload,
                )
                thumbnail_status = thumbnail_verification["upload_status"]

            verification_audit.update(
                {
                    "video_id": uploaded_video_id,
                    "playlist_id": resolved_yt_playlist_id,
                    "thumbnail_upload_status": thumbnail_status,
                }
            )

            vid_read = youtube.videos().list(part="snippet,status", id=uploaded_video_id).execute() or {}
            items = vid_read.get("items") or []
            if items:
                stored = items[0]
                s_snip = stored.get("snippet") or {}
                s_stat = stored.get("status") or {}
                verification_audit["checks"] = {
                    "title": {"expected": title, "actual": s_snip.get("title"), "match": s_snip.get("title") == title},
                    "description": {
                        "expected": description,
                        "actual": s_snip.get("description"),
                        "match": s_snip.get("description") == description,
                    },
                    "categoryId": {
                        "expected": category_id,
                        "actual": s_snip.get("categoryId"),
                        "match": s_snip.get("categoryId") == category_id,
                    },
                    "defaultAudioLanguage": {
                        "expected": default_audio_lang,
                        "actual": s_snip.get("defaultAudioLanguage"),
                        "match": s_snip.get("defaultAudioLanguage") == default_audio_lang,
                    },
                    "defaultLanguage": {
                        "expected": default_lang,
                        "actual": s_snip.get("defaultLanguage"),
                        "match": s_snip.get("defaultLanguage") == default_lang,
                    },
                    "privacyStatus": {
                        "expected": target_privacy,
                        "actual": s_stat.get("privacyStatus"),
                        "match": s_stat.get("privacyStatus") == target_privacy,
                    },
                    "publishAt": {
                        "expected": scheduled_publish_at,
                        "actual": s_stat.get("publishAt"),
                        "match": s_stat.get("publishAt") == scheduled_publish_at,
                    },
                    "selfDeclaredMadeForKids": {
                        "expected": False,
                        "actual": s_stat.get("selfDeclaredMadeForKids"),
                        "match": s_stat.get("selfDeclaredMadeForKids") is False,
                    },
                    "containsSyntheticMedia": {
                        "expected": True,
                        "actual": s_stat.get("containsSyntheticMedia", True),
                        "match": s_stat.get("containsSyntheticMedia", True) is True,
                    },
                    "thumbnail": {
                        **thumbnail_verification,
                        "snippet_thumbnails": list((s_snip.get("thumbnails") or {}).keys()),
                    },
                }
            else:
                verification_audit["checks"]["video_read_back"] = {"error": "No items returned for video ID", "match": False}

            pl_vid_ids = list_playlist_video_ids_paginated(youtube, resolved_yt_playlist_id)
            is_member = uploaded_video_id in pl_vid_ids
            verification_audit["checks"]["playlist_membership"] = {
                "playlist_id": resolved_yt_playlist_id,
                "is_member": is_member,
                "playlist_items_count": len(pl_vid_ids),
                "match": is_member,
            }

            all_checks_passed = all(
                c.get("match", True)
                for c in verification_audit.get("checks", {}).values()
                if isinstance(c, dict) and "match" in c
            )
            verification_audit["verification_verdict"] = "PASSED" if all_checks_passed else "WARNING"

            result_dict = {
                "video_id": uploaded_video_id,
                "playlist_id": resolved_yt_playlist_id,
                "upload_status": target_publish_status,
                "scheduled_publish_at": scheduled_publish_at,
                "upload_mode": upload_mode,
                "privacy_status": target_privacy,
                "video_url": f"https://youtu.be/{uploaded_video_id}",
                "error_message": None,
            }
        except Exception as exc:
            verification_audit["video_id"] = uploaded_video_id
            verification_audit["playlist_id"] = resolved_yt_playlist_id
            verification_audit["verification_verdict"] = f"FAILED: {exc}"
            result_dict = {
                "video_id": uploaded_video_id,
                "playlist_id": resolved_yt_playlist_id,
                "upload_status": "FAILED",
                "scheduled_publish_at": scheduled_publish_at,
                "upload_mode": upload_mode,
                "privacy_status": target_privacy,
                "video_url": f"https://youtu.be/{uploaded_video_id}" if uploaded_video_id else None,
                "error_message": str(exc),
            }

        finally:
            if staging is not None:
                staging.cleanup()

    validated_res = PublishResult.model_validate(result_dict, context={"config": cfg})
    clean_dict = validated_res.model_dump()

    if should_commit_db and validated_res.upload_status in ("PUBLISHED", "PRIVATE_REVIEW"):
        db_sync_result = record_published_video(
            root,
            cfg,
            ep_plan=ep_model,
            pub_res=validated_res,
            verification_audit=verification_audit,
            quality_metrics=quality_metrics,
            local_playlist_id=local_playlist_id,
            audio_ledger_ids=audio_ledger_ids,
        )
        verification_audit["db_sync"] = db_sync_result

    verif_path.write_text(json.dumps(verification_audit, indent=2, ensure_ascii=False), encoding="utf-8")
    out_path.write_text(json.dumps(clean_dict, indent=2, ensure_ascii=False), encoding="utf-8")
    return clean_dict


def sync_playlists(
    root: Path,
    *,
    youtube_client: Any = None,
    playlist_id: Optional[int] = None,
) -> dict[str, Any]:
    """Sync English playlist titles, descriptions & per-playlist privacy (never downgrading public playlists)."""
    root = Path(root).resolve()
    cfg = load_config(root)
    dsn = database_url(root)

    youtube = youtube_client if youtube_client is not None else build_youtube_client(root, readonly=False)
    playlists_cfg = cfg.get("playlists", {})
    auto_create = bool(playlists_cfg.get("auto_create", True))

    conn = connect_db(dsn)
    synced_rows: list[dict[str, Any]] = []
    adopted_rows: list[dict[str, Any]] = []
    try:
        ensure_db_initialized(conn)
        query = "SELECT * FROM playlists WHERE status = 'ACTIVE'"
        params: tuple[Any, ...] = ()
        if playlist_id is not None:
            query += " AND playlist_id = %s"
            params = (playlist_id,)
        query += " ORDER BY playlist_id ASC"
        db_rows = conn.execute(query, params).fetchall()

        yt_list = list_channel_playlists_paginated(youtube)
        yt_by_id = {p.get("id"): p for p in yt_list if p.get("id")}
        known_yt_ids: set[str] = set()
        known_norm_titles: set[str] = set()

        with write_transaction(conn) as cur:
            for row in db_rows:
                en_title = validate_english_playlist_title(row["title"])
                en_desc = validate_english_playlist_description(row["description"], fallback_title=en_title)
                stored_privacy = row["privacy_status"] or "public"
                pl_id = row["youtube_playlist_id"]

                if pl_id and pl_id in yt_by_id:
                    pl_item = yt_by_id[pl_id]
                    snip = pl_item.get("snippet") or {}
                    stat = pl_item.get("status") or {}
                    live_title = (snip.get("title") or "").strip()
                    live_desc = (snip.get("description") or "").strip()
                    live_lang = snip.get("defaultLanguage")
                    live_privacy = stat.get("privacyStatus") or stored_privacy

                    # Preserve public status: never downgrade an existing public playlist to private
                    target_privacy = (
                        "public"
                        if (live_privacy == "public" or stored_privacy == "public")
                        else stored_privacy
                    )
                    if target_privacy != stored_privacy:
                        cur.execute(
                            "UPDATE playlists SET privacy_status = %s, updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') WHERE playlist_id = %s",
                            (target_privacy, row["playlist_id"]),
                        )

                    if (
                        live_title != en_title
                        or live_desc != en_desc
                        or live_lang != "en"
                        or live_privacy != target_privacy
                    ):
                        youtube.playlists().update(
                            part="id,snippet,status",
                            body={
                                "id": pl_id,
                                "snippet": {
                                    "title": en_title,
                                    "description": en_desc,
                                    "defaultLanguage": "en",
                                },
                                "status": {"privacyStatus": target_privacy},
                            },
                        ).execute()
                    resolved_privacy = target_privacy
                else:
                    res = resolve_or_create_playlist(
                        youtube,
                        title=en_title,
                        description=en_desc,
                        explicit_playlist_id=pl_id,
                        playlist_privacy=stored_privacy,
                        auto_create=auto_create,
                    )
                    pl_id = res["playlist_id"]
                    resolved_privacy = res.get("privacy_status") or stored_privacy
                    cur.execute(
                        """
                        UPDATE playlists
                        SET youtube_playlist_id = %s, privacy_status = %s, updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
                        WHERE playlist_id = %s
                        """,
                        (pl_id, resolved_privacy, row["playlist_id"]),
                    )

                if pl_id:
                    known_yt_ids.add(pl_id)
                known_norm_titles.add(normalize_playlist_title(en_title))
                synced_rows.append(
                    {
                        "playlist_id": row["playlist_id"],
                        "title": en_title,
                        "youtube_playlist_id": pl_id,
                        "privacy_status": resolved_privacy,
                    }
                )

            # Import untracked pure-English playlists from YouTube Studio when syncing all playlists
            if playlist_id is None:
                all_db_pl = cur.execute("SELECT youtube_playlist_id, title FROM playlists").fetchall()
                for dbp in all_db_pl:
                    if dbp["youtube_playlist_id"]:
                        known_yt_ids.add(dbp["youtube_playlist_id"])
                    known_norm_titles.add(normalize_playlist_title(dbp["title"]))

                for yt_item in yt_list:
                    yt_id = yt_item.get("id")
                    if not yt_id or yt_id in known_yt_ids:
                        continue
                    snip = yt_item.get("snippet") or {}
                    stat = yt_item.get("status") or {}
                    yt_title = (snip.get("title") or "").strip()
                    if len(yt_title) < 3 or has_devanagari(yt_title):
                        continue
                    norm_t = normalize_playlist_title(yt_title)
                    if norm_t in known_norm_titles:
                        continue
                    yt_desc_raw = (snip.get("description") or "").strip()
                    if len(yt_desc_raw) < 15 or has_devanagari(yt_desc_raw):
                        yt_desc = f"Self-contained Hindi Shorts exploring {yt_title}."
                    else:
                        yt_desc = yt_desc_raw[:5000]
                    yt_privacy = stat.get("privacyStatus")
                    if yt_privacy not in ("public", "unlisted", "private"):
                        yt_privacy = "public"
                    cur.execute(
                        """
                        INSERT INTO playlists (
                            title, description, youtube_playlist_id, privacy_status, status
                        ) VALUES (%s, %s, %s, %s, 'ACTIVE')
                        RETURNING playlist_id
                        """,
                        (yt_title[:150], yt_desc, yt_id, yt_privacy),
                    )
                    new_local_id = int(cur.fetchone()["playlist_id"])
                    known_yt_ids.add(yt_id)
                    known_norm_titles.add(norm_t)
                    adopted_rows.append(
                        {
                            "playlist_id": new_local_id,
                            "title": yt_title[:150],
                            "youtube_playlist_id": yt_id,
                            "privacy_status": yt_privacy,
                        }
                    )
    finally:
        conn.close()

    return {
        "status": "ok",
        "action": "sync_playlists",
        "synced": synced_rows,
        "adopted": adopted_rows,
    }


def update_thumbnail_only(
    root: Path,
    *,
    video_id: Optional[str] = None,
    thumbnail_path: Optional[Path] = None,
    youtube_client: Any = None,
) -> dict[str, Any]:
    """Upload & CDN-verify a custom 1080x1920 JPEG thumbnail for an existing Short without touching video."""
    root = Path(root).resolve()
    cfg = load_config(root)
    build_paths = resolve_build_paths(root, cfg)

    resolved_thumb = Path(thumbnail_path).resolve() if thumbnail_path else build_paths.thumbnail_jpg
    validate_local_thumbnail(resolved_thumb, expected_size=(1080, 1920), allowed_formats=("JPEG",), validate_2x3=True)

    resolved_vid = video_id
    if not resolved_vid:
        pub_res = _load_optional_json(build_paths.publish_result_json)
        if pub_res and pub_res.get("video_id"):
            resolved_vid = pub_res["video_id"]
    dsn = database_url(root, required=False)
    if dsn:
        with connect_db(dsn, readonly=True) as conn:
            ensure_db_initialized(conn)
    if not resolved_vid and dsn:
        conn = connect_db(dsn, readonly=True)
        try:
            row = conn.execute(
                "SELECT youtube_video_id FROM videos WHERE youtube_video_id IS NOT NULL ORDER BY video_id DESC LIMIT 1"
            ).fetchone()
            if row:
                resolved_vid = row["youtube_video_id"]
        finally:
            conn.close()
    if not resolved_vid:
        raise PublishPipelineError("Cannot determine target video_id for --update-thumbnail.")
    if not YOUTUBE_ID_RE.fullmatch(resolved_vid):
        raise PublishPipelineError("Invalid YouTube video ID for the thumbnail update.")

    from googleapiclient.http import MediaFileUpload

    youtube = youtube_client if youtube_client is not None else build_youtube_client(root, readonly=False)
    thumb_verif = upload_thumbnail_and_verify(
        youtube,
        resolved_vid,
        resolved_thumb,
        is_short=True,
        media_upload_cls=MediaFileUpload,
    )

    if dsn:
        conn = connect_db(dsn)
        try:
            vid_row = conn.execute(
                "SELECT video_id, playlist_id FROM videos WHERE youtube_video_id = %s",
                (resolved_vid,),
            ).fetchone()
            if vid_row is not None:
                pl_row = conn.execute(
                    "SELECT youtube_playlist_id FROM playlists WHERE playlist_id = %s",
                    (vid_row["playlist_id"],),
                ).fetchone()
                pl_id = pl_row["youtube_playlist_id"] if pl_row else None
                sim = thumb_verif.get("similarity") or {}
                with write_transaction(conn) as cur:
                    if thumb_verif.get("upload_status") == "uploaded" and thumb_verif.get("match"):
                        with resolved_thumb.open("rb") as cover:
                            cover_sha = hashlib.file_digest(cover, "sha256").hexdigest()
                        cover_path = root / "archives" / "releases" / resolved_vid / "covers" / f"{cover_sha}.jpg"
                        cover_path.parent.mkdir(parents=True, exist_ok=True)
                        if not cover_path.is_file():
                            shutil.copy2(resolved_thumb, cover_path)
                        cur.execute(
                            "UPDATE videos SET thumbnail_asset_path = %s WHERE video_id = %s",
                            (cover_path.relative_to(root).as_posix(), vid_row["video_id"]),
                        )
                    cur.execute(
                        """
                        INSERT INTO publishing_history (
                            video_id, action, youtube_video_id, playlist_id, status, notes,
                            cdn_thumbnail_url, cdn_mae, cdn_dhash_distance, details_json
                        ) VALUES (%s, 'THUMBNAIL_UPDATED', %s, %s, 'PUBLISHED', %s, %s, %s, %s, %s)
                        """,
                        (
                            vid_row["video_id"],
                            resolved_vid,
                            pl_id,
                            f"Thumbnail updated & CDN verified for {resolved_vid}",
                            thumb_verif.get("cdn_url"),
                            sim.get("mae"),
                            sim.get("dhash_distance"),
                            json.dumps(thumb_verif, ensure_ascii=False),
                        ),
                    )
        finally:
            conn.close()

    return {
        "status": "ok",
        "action": "update_thumbnail",
        "video_id": resolved_vid,
        "thumbnail_verification": thumb_verif,
    }


def verify_live_channel_state(
    root: Path,
    *,
    youtube_client: Any = None,
    fetch_url_fn: Any = None,
) -> dict[str, Any]:
    """Strictly read-only live audit of DB integrity, English playlists, published videos & CDN parity."""
    root = Path(root).resolve()
    dsn = database_url(root)

    youtube = youtube_client if youtube_client is not None else build_youtube_client(root, readonly=True)

    conn = connect_db(dsn, readonly=True)
    try:
        check_database_integrity(conn)
        integrity = "ok"
        playlist_rows = [dict(r) for r in conn.execute("SELECT * FROM playlists ORDER BY playlist_id ASC").fetchall()]
        video_rows = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM videos WHERE status = 'PUBLISHED' AND youtube_video_id IS NOT NULL ORDER BY video_id ASC"
            ).fetchall()
        ]
        history_counts = {
            r["video_id"]: int(r["cnt"])
            for r in conn.execute(
                "SELECT video_id, COUNT(*) AS cnt FROM publishing_history GROUP BY video_id"
            ).fetchall()
        }
    finally:
        conn.close()

    failures: list[str] = []

    # 1. Verify Playlists (Paginated read-only)
    try:
        channel_playlists = {p.get("id"): p for p in list_channel_playlists_paginated(youtube) if p.get("id")}
    except Exception as exc:
        raise PublishPipelineError(
            f"YouTube API read-only audit failed during OAuth/playlists.list ({exc}). "
            "If YOUTUBE_REFRESH_TOKEN expired, was revoked ('invalid_grant'), or lacks scope ('invalid_scope'), "
            "regenerate it with '.\\.venv\\Scripts\\python.exe scripts\\refresh_youtube_token.py' "
            "(see docs/SETUP_AND_OPERATIONS.md)."
        ) from exc

    playlist_results: list[dict[str, Any]] = []
    playlist_video_cache: dict[str, set[str]] = {}

    for prow in playlist_rows:
        pl_id = prow.get("youtube_playlist_id")
        if not pl_id:
            continue
        pl_item = channel_playlists.get(pl_id)
        expected_en = prow.get("title") or ""
        pl_failures: list[str] = []
        if pl_item is None:
            pl_failures.append(f"Playlist {prow['playlist_id']} ('{pl_id}') not found on channel.")
            live_title = None
            live_lang = None
        else:
            snip = pl_item.get("snippet") or {}
            live_title = (snip.get("title") or "").strip()
            live_lang = snip.get("defaultLanguage")
            if has_devanagari(live_title):
                pl_failures.append(f"Playlist '{pl_id}' title contains Devanagari: {live_title!r}")
            if expected_en and live_title != expected_en:
                pl_failures.append(f"Playlist '{pl_id}' title mismatch: live={live_title!r} != db={expected_en!r}")
            if live_lang is not None and live_lang != "en":
                pl_failures.append(f"Playlist '{pl_id}' defaultLanguage={live_lang!r} != 'en'")
            playlist_video_cache[pl_id] = set(list_playlist_video_ids_paginated(youtube, pl_id))

        failures.extend(pl_failures)
        playlist_results.append(
            {
                "playlist_id": prow["playlist_id"],
                "youtube_playlist_id": pl_id,
                "expected_title": expected_en,
                "live_title": live_title,
                "default_language": live_lang,
                "passed": len(pl_failures) == 0,
                "failures": pl_failures,
            }
        )

    # 2. Verify Published Videos + CDN sardefault.jpg parity (enforced for all non-v1_legacy_svg videos)
    video_ids = [v["youtube_video_id"] for v in video_rows]
    live_videos: dict[str, dict[str, Any]] = {}
    for start in range(0, len(video_ids), 50):
        batch = video_ids[start : start + 50]
        if not batch:
            continue
        resp = (
            youtube.videos()
            .list(part="snippet,status,contentDetails,processingDetails", id=",".join(batch))
            .execute()
            or {}
        )
        for item in resp.get("items") or []:
            if item.get("id"):
                live_videos[item["id"]] = item

    playlists_by_id = {p["playlist_id"]: p for p in playlist_rows}
    video_results: list[dict[str, Any]] = []

    for vrow in video_rows:
        vid = vrow["youtube_video_id"]
        db_vid_id = int(vrow["video_id"])
        vis_ver = vrow.get("visual_direction_version") or "v2_storycraft"
        vid_failures: list[str] = []
        v_item = live_videos.get(vid)

        if history_counts.get(db_vid_id, 0) < 1:
            vid_failures.append(f"Video {db_vid_id} ({vid}) missing publishing_history audit row in PostgreSQL.")

        if v_item is None:
            vid_failures.append(f"Video {db_vid_id} ({vid}) not returned by YouTube videos.list.")
            thumb_audit: dict[str, Any] = {"passed": False}
        else:
            sn = v_item.get("snippet") or {}
            st = v_item.get("status") or {}
            pd = v_item.get("processingDetails") or {}

            if st.get("uploadStatus") != "processed":
                vid_failures.append(f"Video {db_vid_id} ({vid}) uploadStatus={st.get('uploadStatus')!r} != 'processed'")
            if pd.get("processingStatus") not in ("succeeded", None):
                vid_failures.append(
                    f"Video {db_vid_id} ({vid}) processingStatus={pd.get('processingStatus')!r} != 'succeeded'"
                )

            if vis_ver != "v1_legacy_svg":
                live_title = sn.get("title") or ""
                live_desc = sn.get("description") or ""
                live_tags = sn.get("tags") or []
                if has_devanagari(live_title) or has_devanagari(live_desc) or any(has_devanagari(t) for t in live_tags):
                    vid_failures.append(f"Video {db_vid_id} ({vid}) contains Devanagari leak in YouTube metadata.")
                if live_title != vrow["youtube_title"]:
                    vid_failures.append(f"Video {db_vid_id} ({vid}) title mismatch: live={live_title!r} != db={vrow['youtube_title']!r}")
                if sn.get("defaultLanguage") != "en":
                    vid_failures.append(f"Video {db_vid_id} ({vid}) defaultLanguage={sn.get('defaultLanguage')!r} != 'en'")
                if sn.get("defaultAudioLanguage") != "hi":
                    vid_failures.append(f"Video {db_vid_id} ({vid}) defaultAudioLanguage={sn.get('defaultAudioLanguage')!r} != 'hi'")
                pl_id = (playlists_by_id.get(vrow["playlist_id"]) or {}).get("youtube_playlist_id")
                if not pl_id or vid not in playlist_video_cache.get(pl_id, set()):
                    vid_failures.append(f"Video {db_vid_id} ({vid}) missing from playlist '{pl_id}'.")

            local_thumb = (root / vrow["thumbnail_asset_path"]).resolve() if vrow.get("thumbnail_asset_path") else None
            thumb_audit = verify_live_sardefault_parity(
                v_item,
                local_thumb if (local_thumb is not None and local_thumb.is_file()) else None,
                visual_direction_version=vis_ver,
                is_short=True,
                fetch_url_fn=fetch_url_fn,
            )
            if not thumb_audit["passed"]:
                vid_failures.extend(thumb_audit.get("failures") or [])

        failures.extend(vid_failures)
        video_results.append(
            {
                "video_id": db_vid_id,
                "playlist_id": vrow["playlist_id"],
                "youtube_video_id": vid,
                "visual_direction_version": vis_ver,
                "history_rows": history_counts.get(db_vid_id, 0),
                "thumbnail_cdn": thumb_audit,
                "passed": len(vid_failures) == 0,
                "failures": vid_failures,
            }
        )

    passed = len(failures) == 0
    return {
        "status": "ok" if passed else "failed",
        "action": "verify_only",
        "read_only": True,
        "db_integrity": integrity,
        "playlists": playlist_results,
        "videos": video_results,
        "failures": failures,
    }
