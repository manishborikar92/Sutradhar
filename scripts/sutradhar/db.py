"""PostgreSQL production state, playlist tracking, and publishing records."""

from __future__ import annotations

import contextlib
import json
import os
import re
from pathlib import Path
from typing import Any, Iterator, Optional

import psycopg
import yaml
from dotenv import dotenv_values
from psycopg.rows import DictRow, dict_row
from pydantic import ValidationError

from sutradhar.config import (
    StateError,
    get_language_policy,
    load_json_file,
    resolve_build_paths,
    resolve_paths,
)
from sutradhar.models import (
    EpisodePlan,
    PlaylistSelection,
    PublishResult,
    count_billed_chars,
    emit_pacing_warnings,
    has_devanagari,
    normalize_playlist_title,
    validate_playlist_selection_against_rows,
)

SCHEMA_VERSION = 6

SCHEMA_SQL = (Path(__file__).resolve().parents[2] / "docs" / "schema.sql").read_text(encoding="utf-8")

STATE_TABLES = ("playlists", "videos", "publishing_history")
LEGACY_TABLES = (
    "audio_ledger",
    "youtube_observed_state",
    "youtube_sync_history",
    "budget",
    "attempts",
)
_LEGACY_ASSET_PREFIXES = (
    "canvas_prop:",
    "prop:",
    "environment:",
    "character:",
    "external:",
    "episode_svg:",
    "episode_canvas:",
)
ADVISORY_NAMESPACE = 0x53555452
STATE_WRITE_LOCK = 1
PUBLISH_LOCK = 2
Connection = psycopg.Connection[DictRow]
Cursor = psycopg.Cursor[DictRow]


def database_url(root: Path, *, required: bool = True) -> str | None:
    """Load the database connection string without printing credentials."""
    dsn = os.environ.get("DATABASE_URL") or dotenv_values(root / ".env.local", interpolate=False).get("DATABASE_URL")
    if not dsn and required:
        raise StateError("Set DATABASE_URL in .env.local or the environment.")
    return dsn


def connect_db(dsn: str, *, readonly: bool = False) -> Connection:
    try:
        conn = psycopg.connect(dsn, autocommit=True, row_factory=dict_row, connect_timeout=5)
    except (psycopg.OperationalError, psycopg.ProgrammingError):
        raise StateError("Could not connect to PostgreSQL. Check DATABASE_URL and the local server.") from None
    if readonly:
        try:
            conn.execute("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY")
        except Exception:
            conn.close()
            raise
    return conn


@contextlib.contextmanager
def write_transaction(conn: Connection) -> Iterator[Cursor]:
    """Serialize state changes that validate before writing across connections."""
    with conn.transaction(), conn.cursor() as cur:
        cur.execute("SET LOCAL lock_timeout TO '5s'")
        cur.execute("SELECT pg_advisory_xact_lock(%s, %s)", (ADVISORY_NAMESPACE, STATE_WRITE_LOCK))
        yield cur


def _table_columns(conn_or_cur: Any, table_name: str) -> set[str]:
    rows = conn_or_cur.execute(
        """
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = %s
        """,
        (table_name,),
    ).fetchall()
    return {str(row["column_name"]) for row in rows}


def ensure_db_initialized(conn: Connection) -> None:
    tables = {
        row["tablename"] for row in conn.execute(
            "SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname = current_schema()"
        ).fetchall()
    }
    if missing := set(STATE_TABLES) - tables:
        raise StateError(
            f"Missing PostgreSQL state tables ({', '.join(sorted(missing))}). "
            "Run scripts/db_manager.py --init first for a fresh database."
        )
    vid_cols = _table_columns(conn, "videos")
    if "topic_key" not in vid_cols or "bespoke_asset_path" in vid_cols:
        raise StateError(
            "PostgreSQL schema is outdated (expected Schema v6 with topic_key). "
            "Run scripts/db_manager.py --init to migrate."
        )


def check_database_integrity(conn: Connection) -> None:
    """Verify that the schema exists and state records reference existing rows."""
    ensure_db_initialized(conn)
    invalid = conn.execute(
        """
        SELECT EXISTS (
            SELECT 1 FROM videos AS v LEFT JOIN playlists AS p USING (playlist_id)
            WHERE p.playlist_id IS NULL
            UNION ALL
            SELECT 1 FROM publishing_history AS h LEFT JOIN videos AS v USING (video_id)
            WHERE v.video_id IS NULL
        ) AS invalid
        """
    ).fetchone()
    if invalid["invalid"]:
        raise StateError("PostgreSQL state contains records with missing references.")


def _derive_topic_key(raw: Optional[str], video_id: int, used_active: set[str], is_active: bool) -> str:
    cleaned = str(raw or "").strip().lower()
    for prefix in _LEGACY_ASSET_PREFIXES:
        if cleaned.startswith(prefix):
            cleaned = cleaned[len(prefix) :]
            break
    slug = re.sub(r"[^a-z0-9]+", "-", cleaned).strip("-")
    if len(slug) < 3:
        slug = f"video-{video_id}"
    slug = slug[:120].strip("-") or f"video-{video_id}"
    if is_active:
        candidate = slug
        if candidate in used_active:
            suffix = f"-{video_id}"
            candidate = f"{slug[: max(1, 120 - len(suffix))].strip('-')}{suffix}"
        used_active.add(candidate)
        return candidate
    return slug


def migrate_v5_to_v6(cur: Cursor) -> bool:
    """Idempotently migrate an existing Schema v5 database to Schema v6."""
    tables = {
        row["tablename"] for row in cur.execute(
            "SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname = current_schema()"
        ).fetchall()
    }
    if "videos" not in tables:
        return False

    vid_cols = _table_columns(cur, "videos")
    hist_cols = _table_columns(cur, "publishing_history") if "publishing_history" in tables else set()
    needs_videos = "topic_key" not in vid_cols or "bespoke_asset_path" in vid_cols
    needs_hist = "checks_json" in hist_cols or "playlist_id" in hist_cols
    needs_legacy_drop = bool(tables & set(LEGACY_TABLES))
    if not (needs_videos or needs_hist or needs_legacy_drop):
        return False

    if "videos" in tables and needs_videos:
        if "topic_key" not in vid_cols:
            cur.execute("ALTER TABLE videos ADD COLUMN topic_key TEXT")
        if "cdn_thumbnail_exempt" not in vid_cols:
            cur.execute("ALTER TABLE videos ADD COLUMN cdn_thumbnail_exempt BOOLEAN NOT NULL DEFAULT FALSE")

        rows = cur.execute(
            "SELECT video_id, status, "
            + ("bespoke_asset_path" if "bespoke_asset_path" in vid_cols else "topic_key")
            + " AS source_key, "
            + ("visual_direction_version" if "visual_direction_version" in vid_cols else "NULL::text")
            + " AS vis_ver FROM videos ORDER BY video_id ASC"
        ).fetchall()
        used_active: set[str] = set()
        for row in rows:
            vid = int(row["video_id"])
            is_active = row["status"] not in ("FAILED", "SUPERSEDED")
            tkey = _derive_topic_key(row["source_key"], vid, used_active, is_active)
            exempt = row["vis_ver"] == "v1_legacy_svg"
            cur.execute(
                "UPDATE videos SET topic_key = %s, cdn_thumbnail_exempt = %s WHERE video_id = %s",
                (tkey, exempt, vid),
            )
        cur.execute("ALTER TABLE videos ALTER COLUMN topic_key SET NOT NULL")
        for col in (
            "bespoke_asset_path",
            "legacy_asset_path",
            "thumbnail_asset_path",
            "video_asset_path",
            "bgm_track",
            "tts_voice",
            "visual_direction_version",
            "script_json",
        ):
            cur.execute(f"ALTER TABLE videos DROP COLUMN IF EXISTS {col}")

    if "publishing_history" in tables and needs_hist:
        if "checks_json" in hist_cols:
            cur.execute(
                "UPDATE publishing_history SET details_json = checks_json "
                "WHERE details_json IS NULL AND checks_json IS NOT NULL"
            )
            cur.execute("ALTER TABLE publishing_history DROP COLUMN IF EXISTS checks_json")
        if "playlist_id" in hist_cols and "youtube_playlist_id" not in hist_cols:
            cur.execute("ALTER TABLE publishing_history RENAME COLUMN playlist_id TO youtube_playlist_id")

    for tbl in LEGACY_TABLES:
        cur.execute(f"DROP TABLE IF EXISTS {tbl} CASCADE")

    return True


def read_playlists(dsn: str) -> list[dict[str, Any]]:
    """Load current playlist choices for plan validation."""
    with connect_db(dsn, readonly=True) as conn:
        ensure_db_initialized(conn)
        return conn.execute(
            "SELECT playlist_id, title, description, youtube_playlist_id, status FROM playlists"
        ).fetchall()


def repair_metadata(conn: Connection) -> dict[str, Any]:
    """Backfill missing video_url and publishing_history YouTube playlist IDs."""
    urls_backfilled = 0
    history_backfilled = 0

    with write_transaction(conn) as cur:
        for vrow in cur.execute(
            "SELECT video_id, youtube_video_id, video_url FROM videos ORDER BY video_id ASC"
        ).fetchall():
            yt_vid = vrow["youtube_video_id"]
            if yt_vid and not vrow["video_url"]:
                cur.execute(
                    "UPDATE videos SET video_url = %s, updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') WHERE video_id = %s",
                    (f"https://youtu.be/{yt_vid}", int(vrow["video_id"])),
                )
                urls_backfilled += 1

        missing_hist = cur.execute(
            """
            SELECT h.history_id, p.youtube_playlist_id
            FROM publishing_history h
            JOIN videos v ON h.video_id = v.video_id
            JOIN playlists p ON v.playlist_id = p.playlist_id
            WHERE (h.youtube_playlist_id IS NULL OR TRIM(h.youtube_playlist_id) = '')
              AND p.youtube_playlist_id IS NOT NULL
            """
        ).fetchall()
        for hrow in missing_hist:
            cur.execute(
                "UPDATE publishing_history SET youtube_playlist_id = %s WHERE history_id = %s",
                (hrow["youtube_playlist_id"], hrow["history_id"]),
            )
            history_backfilled += 1

    return {
        "urls_backfilled": urls_backfilled,
        "history_backfilled": history_backfilled,
    }


# ---------------------------------------------------------------------------
# Context & Rig Discovery Helpers
# ---------------------------------------------------------------------------

def _list_prop_assets(directory: Path) -> list[str]:
    if not directory.is_dir():
        return []
    valid_ext = {".svg", ".js"}
    return sorted(p.name for p in directory.iterdir() if p.is_file() and p.suffix.lower() in valid_ext)


def _list_audio_files(directory: Path) -> list[str]:
    if not directory.is_dir():
        return []
    valid_ext = {".mp3", ".wav", ".ogg", ".flac"}
    return sorted(p.name for p in directory.iterdir() if p.is_file() and p.suffix.lower() in valid_ext)


def _truncate_summary(text: str, max_len: int = 140) -> str:
    cleaned = " ".join((text or "").split())
    if len(cleaned) <= max_len:
        return cleaned
    return cleaned[: max_len - 3].rstrip() + "..."


def _load_categorized_rigs(assets_dir: Path) -> dict[str, Any]:
    manifest_path = assets_dir / "manifest.yaml"
    manifest: dict[str, Any] = {}
    if manifest_path.is_file():
        try:
            loaded = yaml.safe_load(manifest_path.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                manifest = loaded
        except Exception:
            manifest = {}

    sfx_groups: dict[str, list[str]] = {
        "mythology_action": [],
        "transition_reveal": [],
        "modern_ui_only": [],
    }
    sfx_cat = ((manifest.get("audio") or {}).get("sfx") or {}) if isinstance(manifest, dict) else {}
    categorized_files: set[str] = set()
    for bucket in ("pixabay", "repo"):
        entries = sfx_cat.get(bucket) or {}
        if not isinstance(entries, dict):
            continue
        for entry in entries.values():
            if not isinstance(entry, dict) or not entry.get("file"):
                continue
            fname = Path(str(entry["file"])).name
            categorized_files.add(fname)
            if entry.get("deprecated"):
                continue
            cat = str(entry.get("category") or "transition_reveal")
            target_key = "modern_ui_only" if cat == "ui_modern_only" else cat
            sfx_groups.setdefault(target_key, []).append(fname)

    for disk_name in _list_audio_files(assets_dir / "audio" / "sfx"):
        if disk_name not in categorized_files:
            sfx_groups["transition_reveal"].append(disk_name)

    for key in list(sfx_groups.keys()):
        sfx_groups[key] = sorted(set(sfx_groups[key]))
        if key not in ("mythology_action", "transition_reveal", "modern_ui_only") and not sfx_groups[key]:
            del sfx_groups[key]

    return {
        "props": _list_prop_assets(assets_dir / "props"),
        "bgm_tracks": _list_audio_files(assets_dir / "audio" / "bgm"),
        "sfx": sfx_groups,
    }


# ---------------------------------------------------------------------------
# Playlist Local Resolution & Video Recording / Checkpointing
# ---------------------------------------------------------------------------

def resolve_or_insert_local_playlist(
    cur: Cursor,
    cfg: dict[str, Any],
    selection: PlaylistSelection,
    *,
    allow_existing_pending_on_create: bool = False,
) -> dict[str, Any]:
    """Resolve an existing ACTIVE playlist or insert a new local playlists row inside an open transaction."""
    rows = [
        dict(r)
        for r in cur.execute(
            "SELECT playlist_id, title, description, youtube_playlist_id, privacy_status, status FROM playlists"
        ).fetchall()
    ]

    if not selection.create_new:
        validate_playlist_selection_against_rows(selection, rows)
        return next(r for r in rows if int(r["playlist_id"]) == int(selection.playlist_id or 0))

    target_norm = normalize_playlist_title(selection.title)
    colliding = next((r for r in rows if normalize_playlist_title(r["title"]) == target_norm), None)
    if colliding is not None:
        if allow_existing_pending_on_create:
            return colliding
        raise StateError(
            f"Playlist '{selection.title}' collides with existing playlist_id={colliding['playlist_id']} "
            f"('{colliding['title']}'). Reuse create_new=False with playlist_id={colliding['playlist_id']}."
        )

    pub_cfg = cfg.get("publishing") or {}
    private_lock = (pub_cfg.get("upload_mode") == "private_review") and (not bool(pub_cfg.get("allow_public_or_scheduled")))
    privacy = "private" if private_lock else "public"

    return cur.execute(
        """
        INSERT INTO playlists (
            title, description, youtube_playlist_id, privacy_status, status
        ) VALUES (%s, %s, NULL, %s, 'ACTIVE')
        RETURNING playlist_id, title, description, youtube_playlist_id, privacy_status, status
        """,
        (selection.title, selection.description, privacy),
    ).fetchone()


def _extract_history_telemetry(
    verification_audit: Optional[dict[str, Any]],
) -> tuple[Optional[str], Optional[float], Optional[int], Optional[str], Optional[str]]:
    if not isinstance(verification_audit, dict):
        return None, None, None, None, None
    checks = verification_audit.get("checks") or {}
    thumb_chk = checks.get("thumbnail") if isinstance(checks, dict) else None
    sim = thumb_chk.get("similarity") if isinstance(thumb_chk, dict) else None
    cdn_url = thumb_chk.get("cdn_url") if isinstance(thumb_chk, dict) else None
    cdn_mae = sim.get("mae") if isinstance(sim, dict) else None
    cdn_dhash = sim.get("dhash_distance") if isinstance(sim, dict) else None
    details_json = json.dumps(verification_audit, ensure_ascii=False)
    published_at = verification_audit.get("timestamp")
    return cdn_url, cdn_mae, cdn_dhash, details_json, published_at


def checkpoint_uploaded_video(
    root: Path,
    cfg: dict[str, Any],
    *,
    ep_plan: EpisodePlan,
    youtube_video_id: str,
    local_playlist_id: int,
    scheduled_publish_at: Optional[str] = None,
    quality_metrics: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """Immediately checkpoint a newly uploaded YouTube video with status='UPLOADED' and VIDEO_UPLOADED history."""
    metrics = quality_metrics or {}
    billed_chars = count_billed_chars(ep_plan.scenes)
    meta_lang = ep_plan.metadata_language or ("en" if not has_devanagari(ep_plan.youtube_title) else "hi")
    aud_lang = ep_plan.audio_language or ep_plan.language or "hi"
    duration_sec = metrics.get("duration_sec") or ep_plan.target_duration_sec
    cdn_exempt = bool(metrics.get("cdn_thumbnail_exempt", False))
    research_json_str = (
        json.dumps(ep_plan.story_research.model_dump(exclude_none=True), ensure_ascii=False)
        if ep_plan.story_research
        else None
    )

    conn = connect_db(database_url(root))
    try:
        ensure_db_initialized(conn)
        with write_transaction(conn) as cur:
            pl_row = cur.execute(
                "SELECT playlist_id, youtube_playlist_id FROM playlists WHERE playlist_id = %s",
                (local_playlist_id,),
            ).fetchone()
            if pl_row is None:
                raise StateError(f"Cannot checkpoint upload: playlist_id={local_playlist_id} does not exist.")

            existing = cur.execute(
                "SELECT video_id FROM videos WHERE youtube_video_id = %s",
                (youtube_video_id,),
            ).fetchone()
            if existing is not None:
                video_id = int(existing["video_id"])
                cur.execute(
                    """
                    UPDATE videos
                    SET playlist_id = %s, topic_key = %s, youtube_title = %s, summary = %s,
                        research_sources_json = %s, video_url = %s,
                        scheduled_publish_at = %s, duration_sec = %s,
                        file_bytes = %s, kinocut_score = %s, static_fraction = %s,
                        tts_billed_chars = COALESCE(tts_billed_chars, %s),
                        audio_language = %s, metadata_language = %s,
                        cdn_thumbnail_exempt = %s,
                        status = 'UPLOADED', updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
                    WHERE video_id = %s
                    """,
                    (
                        local_playlist_id,
                        ep_plan.topic_key,
                        ep_plan.youtube_title,
                        ep_plan.summary,
                        research_json_str,
                        f"https://youtu.be/{youtube_video_id}",
                        scheduled_publish_at,
                        duration_sec,
                        metrics.get("file_bytes"),
                        metrics.get("kinocut_score"),
                        metrics.get("static_fraction"),
                        billed_chars,
                        aud_lang,
                        meta_lang,
                        cdn_exempt,
                        video_id,
                    ),
                )
            else:
                cur.execute(
                    """
                    INSERT INTO videos (
                        playlist_id, topic_key, youtube_title, summary,
                        research_sources_json, youtube_video_id, video_url,
                        scheduled_publish_at, duration_sec, file_bytes,
                        kinocut_score, static_fraction, tts_billed_chars,
                        audio_language, metadata_language, cdn_thumbnail_exempt, status
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'UPLOADED')
                    RETURNING video_id
                    """,
                    (
                        local_playlist_id,
                        ep_plan.topic_key,
                        ep_plan.youtube_title,
                        ep_plan.summary,
                        research_json_str,
                        youtube_video_id,
                        f"https://youtu.be/{youtube_video_id}",
                        scheduled_publish_at,
                        duration_sec,
                        metrics.get("file_bytes"),
                        metrics.get("kinocut_score"),
                        metrics.get("static_fraction"),
                        billed_chars,
                        aud_lang,
                        meta_lang,
                        cdn_exempt,
                    ),
                )
                video_id = int(cur.fetchone()["video_id"])

            hist_exists = cur.execute(
                "SELECT 1 FROM publishing_history WHERE video_id = %s AND action = 'VIDEO_UPLOADED' AND youtube_video_id = %s",
                (video_id, youtube_video_id),
            ).fetchone()
            if hist_exists is None:
                cur.execute(
                    """
                    INSERT INTO publishing_history (
                        video_id, action, youtube_video_id, youtube_playlist_id, status, notes, details_json
                    ) VALUES (%s, 'VIDEO_UPLOADED', %s, %s, 'UPLOADED', %s, %s)
                    """,
                    (
                        video_id,
                        youtube_video_id,
                        pl_row["youtube_playlist_id"],
                        ep_plan.youtube_title,
                        json.dumps(metrics["upload_checkpoint"]) if metrics.get("upload_checkpoint") else None,
                    ),
                )
    except psycopg.IntegrityError as exc:
        raise StateError(f"PostgreSQL integrity error while checkpointing upload: {exc}") from exc
    finally:
        conn.close()

    return {
        "status": "ok",
        "action": "checkpoint_uploaded",
        "video_id": video_id,
        "playlist_id": local_playlist_id,
        "youtube_video_id": youtube_video_id,
        "video_status": "UPLOADED",
    }


def record_published_video(
    root: Path,
    cfg: dict[str, Any],
    *,
    ep_plan: Optional[EpisodePlan] = None,
    pub_res: Optional[PublishResult] = None,
    verification_audit: Optional[dict[str, Any]] = None,
    quality_metrics: Optional[dict[str, Any]] = None,
    local_playlist_id: Optional[int] = None,
) -> dict[str, Any]:
    """Idempotently record or promote a video (keyed on youtube_video_id) and publishing_history."""
    build_paths = resolve_build_paths(root, cfg)

    if ep_plan is None:
        raw_ep = load_json_file(build_paths.plan_json, "episode_plan.json")
        try:
            ep_plan = EpisodePlan.model_validate(raw_ep, context={"config": cfg})
        except ValidationError as exc:
            raise StateError(f"episode_plan.json validation failed:\n{exc}") from exc

    if pub_res is None:
        raw_pub = load_json_file(build_paths.publish_result_json, "publish_result.json")
        try:
            pub_res = PublishResult.model_validate(raw_pub, context={"config": cfg})
        except ValidationError as exc:
            raise StateError(f"publish_result.json validation failed:\n{exc}") from exc

    if verification_audit is None:
        ver_path = build_paths.publish_verification_json
        if ver_path.is_file():
            try:
                verification_audit = json.loads(ver_path.read_text(encoding="utf-8"))
            except Exception:
                verification_audit = None

    metrics = quality_metrics or {}
    if not metrics:
        qa_path = build_paths.qa_report_json
        render_path = build_paths.render_report_json
        qa_data = json.loads(qa_path.read_text(encoding="utf-8")) if qa_path.is_file() else {}
        render_data = json.loads(render_path.read_text(encoding="utf-8")) if render_path.is_file() else {}
        kc = (qa_data.get("motion_and_look_gate") or {}).get("kinocut") or {}
        mp4_gate = qa_data.get("mp4_gate") or {}
        final_mp4 = build_paths.final_short_mp4
        metrics = {
            "file_bytes": final_mp4.stat().st_size if final_mp4.is_file() else render_data.get("file_bytes"),
            "duration_sec": mp4_gate.get("duration_sec") or render_data.get("duration_sec") or ep_plan.target_duration_sec,
            "kinocut_score": kc.get("dark_score") if kc.get("dark_score") is not None else render_data.get("kinocut_dark_score"),
            "static_fraction": kc.get("static_fraction"),
        }

    emit_pacing_warnings(ep_plan, cfg)
    billed_chars = count_billed_chars(ep_plan.scenes)
    meta_lang = ep_plan.metadata_language or ("en" if not has_devanagari(ep_plan.youtube_title) else "hi")
    aud_lang = ep_plan.audio_language or ep_plan.language or "hi"
    cdn_url, cdn_mae, cdn_dhash, details_json, published_at = _extract_history_telemetry(verification_audit)
    duration_sec = metrics.get("duration_sec") or ep_plan.target_duration_sec
    cdn_exempt_opt = metrics.get("cdn_thumbnail_exempt")

    conn = connect_db(database_url(root))
    try:
        ensure_db_initialized(conn)
        with write_transaction(conn) as cur:
            existing_video = (
                cur.execute("SELECT * FROM videos WHERE youtube_video_id = %s", (pub_res.video_id,)).fetchone()
                if pub_res.video_id
                else None
            )

            if local_playlist_id is not None:
                pl_row = cur.execute(
                    "SELECT * FROM playlists WHERE playlist_id = %s", (local_playlist_id,)
                ).fetchone()
                if pl_row is None:
                    raise StateError(f"Playlist #{local_playlist_id} does not exist in playlists.")
                pl_dict = dict(pl_row)
            elif existing_video is not None:
                pl_dict = dict(
                    cur.execute(
                        "SELECT * FROM playlists WHERE playlist_id = %s", (existing_video["playlist_id"],)
                    ).fetchone()
                )
            else:
                pl_dict = resolve_or_insert_local_playlist(
                    cur,
                    cfg,
                    ep_plan.playlist,
                    allow_existing_pending_on_create=True,
                )

            resolved_local_pl_id = int(pl_dict["playlist_id"])
            stored_yt_pl_id = pl_dict.get("youtube_playlist_id")
            final_yt_pl_id = stored_yt_pl_id

            if pub_res.playlist_id:
                if stored_yt_pl_id is None:
                    owner = cur.execute(
                        "SELECT playlist_id FROM playlists WHERE youtube_playlist_id = %s AND playlist_id != %s",
                        (pub_res.playlist_id, resolved_local_pl_id),
                    ).fetchone()
                    if owner is not None:
                        raise StateError(
                            f"YouTube playlist '{pub_res.playlist_id}' is already linked to playlist_id={owner['playlist_id']}."
                        )
                    cur.execute(
                        "UPDATE playlists SET youtube_playlist_id = %s, updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') WHERE playlist_id = %s",
                        (pub_res.playlist_id, resolved_local_pl_id),
                    )
                    final_yt_pl_id = pub_res.playlist_id
                elif stored_yt_pl_id != pub_res.playlist_id:
                    raise StateError(
                        f"Playlist mismatch for playlist #{resolved_local_pl_id}: "
                        f"stored='{stored_yt_pl_id}', publish_result='{pub_res.playlist_id}'."
                    )

            # Enforce topic_key uniqueness against other non-failed/non-superseded videos
            dup_topic = cur.execute(
                """
                SELECT video_id FROM videos
                WHERE topic_key = %s
                  AND status NOT IN ('FAILED', 'SUPERSEDED')
                  AND (%s::text IS NULL OR youtube_video_id IS DISTINCT FROM %s)
                """,
                (ep_plan.topic_key, pub_res.video_id, pub_res.video_id),
            ).fetchone()
            if dup_topic is not None:
                raise StateError(
                    f"topic_key '{ep_plan.topic_key}' was already used "
                    f"by video_id={dup_topic['video_id']}."
                )

            research_json_str = (
                json.dumps(ep_plan.story_research.model_dump(exclude_none=True), ensure_ascii=False)
                if ep_plan.story_research
                else None
            )
            video_url = pub_res.video_url or (f"https://youtu.be/{pub_res.video_id}" if pub_res.video_id else None)

            if existing_video is not None:
                video_id = int(existing_video["video_id"])
                cur.execute(
                    """
                    UPDATE videos
                    SET playlist_id = %s, topic_key = %s, youtube_title = %s, summary = %s,
                        research_sources_json = %s, video_url = %s,
                        scheduled_publish_at = %s, published_at = COALESCE(%s, published_at),
                        duration_sec = %s,
                        file_bytes = COALESCE(%s, file_bytes),
                        kinocut_score = COALESCE(%s, kinocut_score),
                        static_fraction = COALESCE(%s, static_fraction),
                        tts_billed_chars = COALESCE(tts_billed_chars, %s),
                        audio_language = %s, metadata_language = %s,
                        cdn_thumbnail_exempt = COALESCE(%s, cdn_thumbnail_exempt),
                        status = %s, updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
                    WHERE video_id = %s
                    """,
                    (
                        resolved_local_pl_id,
                        ep_plan.topic_key,
                        ep_plan.youtube_title,
                        ep_plan.summary,
                        research_json_str,
                        video_url,
                        pub_res.scheduled_publish_at,
                        published_at,
                        duration_sec,
                        metrics.get("file_bytes"),
                        metrics.get("kinocut_score"),
                        metrics.get("static_fraction"),
                        billed_chars,
                        aud_lang,
                        meta_lang,
                        bool(cdn_exempt_opt) if cdn_exempt_opt is not None else None,
                        pub_res.upload_status,
                        video_id,
                    ),
                )
            else:
                if pub_res.upload_status != "FAILED":
                    cur.execute(
                        "DELETE FROM videos WHERE playlist_id = %s AND youtube_title = %s AND status = 'FAILED' AND youtube_video_id IS NULL",
                        (resolved_local_pl_id, ep_plan.youtube_title),
                    )
                cur.execute(
                    """
                    INSERT INTO videos (
                        playlist_id, topic_key, youtube_title, summary,
                        research_sources_json, youtube_video_id, video_url,
                        scheduled_publish_at, published_at, duration_sec, file_bytes,
                        kinocut_score, static_fraction, tts_billed_chars,
                        audio_language, metadata_language, cdn_thumbnail_exempt, status
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    RETURNING video_id
                    """,
                    (
                        resolved_local_pl_id,
                        ep_plan.topic_key,
                        ep_plan.youtube_title,
                        ep_plan.summary,
                        research_json_str,
                        pub_res.video_id,
                        video_url,
                        pub_res.scheduled_publish_at,
                        published_at,
                        duration_sec,
                        metrics.get("file_bytes"),
                        metrics.get("kinocut_score"),
                        metrics.get("static_fraction"),
                        billed_chars,
                        aud_lang,
                        meta_lang,
                        bool(cdn_exempt_opt) if cdn_exempt_opt is not None else False,
                        pub_res.upload_status,
                    ),
                )
                video_id = int(cur.fetchone()["video_id"])

            if pub_res.video_id:
                dup_hist = cur.execute(
                    "SELECT 1 FROM publishing_history WHERE video_id = %s AND action = %s AND youtube_video_id = %s",
                    (video_id, pub_res.upload_status, pub_res.video_id),
                ).fetchone()
                if dup_hist is None:
                    cur.execute(
                        """
                        INSERT INTO publishing_history (
                            video_id, action, youtube_video_id, youtube_playlist_id, status, notes,
                            cdn_thumbnail_url, cdn_mae, cdn_dhash_distance, details_json
                        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                        """,
                        (
                            video_id,
                            pub_res.upload_status,
                            pub_res.video_id,
                            final_yt_pl_id,
                            pub_res.upload_status,
                            ep_plan.youtube_title,
                            cdn_url,
                            cdn_mae,
                            cdn_dhash,
                            details_json,
                        ),
                    )
    except psycopg.IntegrityError as exc:
        raise StateError(f"PostgreSQL integrity error while recording video: {exc}") from exc
    finally:
        conn.close()

    return {
        "status": "ok",
        "action": "record_published",
        "video_id": video_id,
        "playlist_id": resolved_local_pl_id,
        "playlist_title": pl_dict["title"],
        "video_status": pub_res.upload_status,
        "youtube_video_id": pub_res.video_id,
        "youtube_playlist_id": final_yt_pl_id,
    }


# ---------------------------------------------------------------------------
# CLI Commands
# ---------------------------------------------------------------------------

def cmd_init(root: Path, cfg: dict[str, Any]) -> dict[str, Any]:
    resolve_paths(root, cfg)["build_dir"].mkdir(parents=True, exist_ok=True)
    with connect_db(database_url(root)) as conn:
        with write_transaction(conn) as cur:
            migrated = migrate_v5_to_v6(cur)
            cur.execute(SCHEMA_SQL)
            check_database_integrity(conn)

    return {
        "status": "ok",
        "action": "init",
        "schema_version": SCHEMA_VERSION,
        "migrated_from_v5": migrated,
        "tables": list(STATE_TABLES),
    }


def cmd_context(root: Path, cfg: dict[str, Any]) -> dict[str, Any]:
    paths = resolve_paths(root, cfg)
    history_limit = min(int((cfg.get("playlists") or {}).get("history_window", 40)), 40)
    assets_dir = paths["assets_dir"]
    policy = get_language_policy(cfg)

    conn = connect_db(database_url(root), readonly=True)
    try:
        ensure_db_initialized(conn)

        pl_rows = conn.execute(
            """
            SELECT playlist_id, title, description, youtube_playlist_id
            FROM playlists
            WHERE status = 'ACTIVE'
            ORDER BY playlist_id ASC
            """
        ).fetchall()
        playlists_out: list[dict[str, Any]] = []
        for prow in pl_rows:
            pid = int(prow["playlist_id"])
            vid_count = int(
                conn.execute(
                    "SELECT COUNT(*) AS video_count FROM videos WHERE playlist_id = %s AND status NOT IN ('FAILED', 'SUPERSEDED')",
                    (pid,),
                ).fetchone()["video_count"]
            )
            recent_rows = conn.execute(
                """
                SELECT youtube_title
                FROM videos
                WHERE playlist_id = %s AND status NOT IN ('FAILED', 'SUPERSEDED')
                ORDER BY video_id DESC
                LIMIT 5
                """,
                (pid,),
            ).fetchall()
            playlists_out.append(
                {
                    "playlist_id": pid,
                    "title": prow["title"],
                    "description": prow["description"],
                    "youtube_playlist_id": prow["youtube_playlist_id"],
                    "video_count": vid_count,
                    "recent_titles": [r["youtube_title"] for r in recent_rows],
                }
            )

        topic_rows = conn.execute(
            """
            SELECT video_id, playlist_id, topic_key, youtube_title, summary, youtube_video_id
            FROM videos
            WHERE status NOT IN ('FAILED', 'SUPERSEDED')
            ORDER BY video_id DESC
            LIMIT %s
            """,
            (history_limit,),
        ).fetchall()
        covered_topics = [
            {
                "video_id": int(r["video_id"]),
                "playlist_id": int(r["playlist_id"]),
                "topic_key": r["topic_key"],
                "youtube_title": r["youtube_title"],
                "brief_summary": _truncate_summary(r["summary"], 140),
                "youtube_video_id": r["youtube_video_id"],
            }
            for r in topic_rows
        ]
    finally:
        conn.close()

    return {
        "schema_version": SCHEMA_VERSION,
        "language_policy": policy.model_dump(),
        "playlists": playlists_out,
        "covered_topics": covered_topics,
        "available_rigs": _load_categorized_rigs(assets_dir),
    }


def cmd_create_playlist(
    root: Path,
    cfg: dict[str, Any],
    *,
    title: Optional[str] = None,
    description: Optional[str] = None,
) -> dict[str, Any]:
    """Insert a pure-English active playlist."""
    with connect_db(database_url(root)) as conn:
        ensure_db_initialized(conn)
        build_paths = resolve_build_paths(root, cfg)

        if title is None and description is None:
            pl_path = build_paths.new_playlist_json
            raw = load_json_file(pl_path, "new_playlist.json")
            if not isinstance(raw, dict):
                raise StateError("new_playlist.json must be a JSON object.")
            title = raw.get("title")
            description = raw.get("description")

        try:
            selection = PlaylistSelection.model_validate(
                {"create_new": True, "title": title, "description": description},
                context={"config": cfg},
            )
        except ValidationError as exc:
            raise StateError(f"Playlist validation failed:\n{exc}") from exc

        try:
            with write_transaction(conn) as cur:
                pl_row = resolve_or_insert_local_playlist(
                    cur,
                    cfg,
                    selection,
                    allow_existing_pending_on_create=False,
                )
        except psycopg.IntegrityError as exc:
            raise StateError(f"PostgreSQL integrity error while creating playlist: {exc}") from exc

    return {
        "status": "ok",
        "action": "create_playlist",
        "playlist_id": pl_row["playlist_id"],
        "title": pl_row["title"],
        "description": pl_row["description"],
        "privacy_status": pl_row["privacy_status"],
        "playlist_status": pl_row["status"],
    }


def cmd_record_published(root: Path, cfg: dict[str, Any]) -> dict[str, Any]:
    with connect_db(database_url(root), readonly=True) as conn:
        ensure_db_initialized(conn)
    return record_published_video(root, cfg)


def cmd_repair(root: Path, cfg: dict[str, Any]) -> dict[str, Any]:
    """Repair historical episode metadata and check state references."""
    with connect_db(database_url(root)) as conn:
        with write_transaction(conn):
            check_database_integrity(conn)
            stats = repair_metadata(conn)
            check_database_integrity(conn)
    return {
        "status": "ok",
        "action": "repair",
        "schema_version": SCHEMA_VERSION,
        "integrity": "ok",
        **stats,
    }
