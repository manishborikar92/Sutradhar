"""PostgreSQL production state, pillar rotation, and publishing records."""

from __future__ import annotations

import contextlib
import json
import os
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

SCHEMA_VERSION = 5

SCHEMA_SQL = (Path(__file__).resolve().parents[2] / "docs" / "schema.sql").read_text(encoding="utf-8")

RETIRED_BGM_MAP: dict[str, str] = {
    "epic_history.mp3": "heroic_history.mp3",
    "wrath_confrontation.mp3": "tense_confrontation.mp3",
    "serene_blessing.mp3": "serene_devotional.mp3",
    "veena_devotional_serene.mp3": "serene_devotional.mp3",
    "veena_viriboni_royal.mp3": "heroic_history.mp3",
    "raga_kiravani_meditative.mp3": "meditative_ashram.mp3",
    "cosmic_synth_pad.mp3": "wonder_discovery.mp3",
    "orchestral_sarabande_strings.mp3": "dramatic_mythology.mp3",
}

PILLAR_DEFAULT_BGM: dict[str, str] = {
    "Ancient Epics & Lore": "dramatic_mythology.mp3",
    "Hidden History": "heroic_history.mp3",
    "Cosmic & Scientific Paradoxes": "cosmic_mystery.mp3",
}

STATE_TABLES = (
    "playlists", "videos", "publishing_history", "audio_ledger",
    "youtube_observed_state", "youtube_sync_history", "budget", "attempts",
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
            UNION ALL
            SELECT 1 FROM audio_ledger AS a LEFT JOIN videos AS v USING (video_id)
            WHERE a.video_id IS NOT NULL AND v.video_id IS NULL
        ) AS invalid
        """
    ).fetchone()
    if invalid["invalid"]:
        raise StateError("PostgreSQL state contains records with missing references.")


def read_playlists(dsn: str) -> list[dict[str, Any]]:
    """Load current playlist choices for plan validation."""
    with connect_db(dsn, readonly=True) as conn:
        ensure_db_initialized(conn)
        return conn.execute(
            "SELECT playlist_id, title, description, youtube_playlist_id, status FROM playlists"
        ).fetchall()


def _resolve_bgm_track(raw_bgm: Optional[str], pillar: str) -> str:
    cleaned = str(raw_bgm or "").strip()
    mapped = RETIRED_BGM_MAP.get(cleaned, cleaned)
    if mapped:
        return mapped
    return PILLAR_DEFAULT_BGM.get(pillar, "dramatic_mythology.mp3")


def repair_metadata(conn: Connection) -> dict[str, Any]:
    """Repair retired BGM tracks, preserve legacy SVG metadata, and backfill missing history playlist IDs."""
    bgm_repaired = 0
    assets_migrated = 0
    history_backfilled = 0

    with write_transaction(conn) as cur:
        for vrow in cur.execute("SELECT * FROM videos ORDER BY video_id ASC").fetchall():
            vid = int(vrow["video_id"])
            pillar = str(vrow["pillar"] or "Ancient Epics & Lore")
            raw_bgm = str(vrow["bgm_track"] or "").strip()
            new_bgm = RETIRED_BGM_MAP.get(raw_bgm, raw_bgm)
            sj_raw = vrow["script_json"] or "{}"
            sj_changed = False
            try:
                sj_obj = json.loads(sj_raw)
                if isinstance(sj_obj, dict):
                    sj_bgm = str(sj_obj.get("bgm_track") or "").strip()
                    if sj_bgm in RETIRED_BGM_MAP:
                        sj_obj["bgm_track"] = RETIRED_BGM_MAP[sj_bgm]
                        sj_raw = json.dumps(sj_obj, ensure_ascii=False)
                        sj_changed = True
            except json.JSONDecodeError:
                pass

            if new_bgm != raw_bgm or sj_changed:
                cur.execute(
                    "UPDATE videos SET bgm_track = %s, script_json = %s, updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') WHERE video_id = %s",
                    (new_bgm or _resolve_bgm_track(None, pillar), sj_raw, vid),
                )
                bgm_repaired += 1

            cur_asset = vrow["bespoke_asset_path"]
            legacy_asset = vrow["legacy_asset_path"]
            if cur_asset and cur_asset.startswith("assets/svg/") and not legacy_asset:
                stem = Path(cur_asset).stem
                cur.execute(
                    "UPDATE videos SET bespoke_asset_path = %s, legacy_asset_path = %s, updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') WHERE video_id = %s",
                    (f"canvas_prop:{stem}", cur_asset, vid),
                )
                assets_migrated += 1

            yt_vid = vrow["youtube_video_id"]
            if yt_vid and not vrow["video_url"]:
                cur.execute(
                    "UPDATE videos SET video_url = %s, updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') WHERE video_id = %s",
                    (f"https://youtu.be/{yt_vid}", vid),
                )

        # Backfill missing playlist_id in publishing_history from videos -> playlists
        missing_hist = cur.execute(
            """
            SELECT h.history_id, p.youtube_playlist_id
            FROM publishing_history h
            JOIN videos v ON h.video_id = v.video_id
            JOIN playlists p ON v.playlist_id = p.playlist_id
            WHERE (h.playlist_id IS NULL OR TRIM(h.playlist_id) = '')
              AND p.youtube_playlist_id IS NOT NULL
            """
        ).fetchall()
        for hrow in missing_hist:
            cur.execute(
                "UPDATE publishing_history SET playlist_id = %s WHERE history_id = %s",
                (hrow["youtube_playlist_id"], hrow["history_id"]),
            )
            history_backfilled += 1

    return {
        "bgm_repaired": bgm_repaired,
        "assets_migrated": assets_migrated,
        "history_backfilled": history_backfilled,
    }


def compute_pillar_rotation(conn: Connection, pillars: list[str]) -> tuple[Optional[str], Optional[str]]:
    """Compute (last_completed_pillar, next_pillar) across published/private_review videos."""
    latest_vid = conn.execute(
        """
        SELECT pillar
        FROM videos
        WHERE status IN ('PUBLISHED', 'PRIVATE_REVIEW')
        ORDER BY video_id DESC
        LIMIT 1
        """
    ).fetchone()
    last_pillar = str(latest_vid["pillar"]) if latest_vid is not None and latest_vid["pillar"] else None
    if not pillars:
        return last_pillar, None
    if last_pillar in pillars:
        idx = pillars.index(last_pillar)
        return last_pillar, pillars[(idx + 1) % len(pillars)]
    return last_pillar, pillars[0]


# ---------------------------------------------------------------------------
# Context & Rig Discovery Helpers
# ---------------------------------------------------------------------------

def _list_json_stems(directory: Path) -> list[str]:
    if not directory.is_dir():
        return []
    return sorted(p.stem for p in directory.iterdir() if p.is_file() and p.suffix.lower() == ".json")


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

    char_stems = _list_json_stems(assets_dir / "characters")
    char_cat = manifest.get("characters") or {}
    story_characters: list[str] = []
    optional_host: list[str] = []
    for stem in char_stems:
        meta = char_cat.get(stem) if isinstance(char_cat, dict) else {}
        is_host = (
            stem == "sutradhar_narrator"
            or (isinstance(meta, dict) and (meta.get("category") == "narrator" or meta.get("opt_in_host") is True))
        )
        if is_host:
            optional_host.append(stem)
        else:
            story_characters.append(stem)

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
        "story_characters": story_characters,
        "optional_host": optional_host,
        "environments": _list_json_stems(assets_dir / "environments"),
        "props": _list_json_stems(assets_dir / "props"),
        "bgm_tracks": _list_audio_files(assets_dir / "audio" / "bgm"),
        "sfx": sfx_groups,
    }


def _load_audio_ledger_ids(build_dir: Path) -> list[int]:
    manifest_path = build_dir / "audio" / "audio_manifest.json"
    if not manifest_path.is_file():
        return []
    try:
        data = json.loads(manifest_path.read_text(encoding="utf-8"))
    except Exception:
        return []
    raw_ids = data.get("audio_ledger_ids") or data.get("ledger_ids") or []
    result: list[int] = []
    for item in raw_ids:
        if isinstance(item, bool):
            continue
        if isinstance(item, int):
            result.append(item)
        elif isinstance(item, str) and item.isdigit():
            result.append(int(item))
    return result


# ---------------------------------------------------------------------------
# Playlist Local Resolution & Video Recording / Checkpointing
# ---------------------------------------------------------------------------

def resolve_or_insert_local_playlist(
    cur: Cursor,
    cfg: dict[str, Any],
    selection: PlaylistSelection,
    default_pillar: str,
    *,
    allow_existing_pending_on_create: bool = False,
) -> dict[str, Any]:
    """Resolve an existing ACTIVE playlist or insert a new local playlists row inside an open transaction."""
    rows = [
        dict(r)
        for r in cur.execute(
            "SELECT playlist_id, title, description, default_pillar, youtube_playlist_id, privacy_status, status FROM playlists"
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
            title, description, default_pillar, youtube_playlist_id, privacy_status, status
        ) VALUES (%s, %s, %s, NULL, %s, 'ACTIVE')
        RETURNING playlist_id, title, description, default_pillar, youtube_playlist_id, privacy_status, status
        """,
        (selection.title, selection.description, default_pillar, privacy),
    ).fetchone()


def _extract_history_telemetry(
    verification_audit: Optional[dict[str, Any]],
) -> tuple[Optional[str], Optional[float], Optional[int], Optional[str], Optional[str], Optional[str]]:
    if not isinstance(verification_audit, dict):
        return None, None, None, None, None, None
    checks = verification_audit.get("checks") or {}
    thumb_chk = checks.get("thumbnail") if isinstance(checks, dict) else None
    sim = thumb_chk.get("similarity") if isinstance(thumb_chk, dict) else None
    cdn_url = thumb_chk.get("cdn_url") if isinstance(thumb_chk, dict) else None
    cdn_mae = sim.get("mae") if isinstance(sim, dict) else None
    cdn_dhash = sim.get("dhash_distance") if isinstance(sim, dict) else None
    checks_json = json.dumps(checks, ensure_ascii=False) if checks else None
    details_json = json.dumps(verification_audit, ensure_ascii=False)
    published_at = verification_audit.get("timestamp")
    return cdn_url, cdn_mae, cdn_dhash, checks_json, details_json, published_at


def _link_audio_ledger(cur: Cursor, video_id: int, audio_ledger_ids: list[int]) -> int:
    if not audio_ledger_ids:
        return 0
    cur.execute(
        "UPDATE audio_ledger SET video_id = %s WHERE ledger_id = ANY(%s) AND (video_id IS NULL OR video_id = %s)",
        (video_id, audio_ledger_ids, video_id),
    )
    return cur.rowcount


def checkpoint_uploaded_video(
    root: Path,
    cfg: dict[str, Any],
    *,
    ep_plan: EpisodePlan,
    youtube_video_id: str,
    local_playlist_id: int,
    scheduled_publish_at: Optional[str] = None,
    quality_metrics: Optional[dict[str, Any]] = None,
    audio_ledger_ids: Optional[list[int]] = None,
) -> dict[str, Any]:
    """Immediately checkpoint a newly uploaded YouTube video with status='UPLOADED' and VIDEO_UPLOADED history."""
    paths = resolve_paths(root, cfg)

    metrics = quality_metrics or {}
    billed_chars = count_billed_chars(ep_plan.scenes)
    meta_lang = ep_plan.metadata_language or ("en" if not has_devanagari(ep_plan.youtube_title) else "hi")
    aud_lang = ep_plan.audio_language or ep_plan.language or "hi"
    duration_sec = metrics.get("duration_sec") or ep_plan.target_duration_sec
    vis_ver = metrics.get("visual_direction_version") or (
        ep_plan.storyboard_ir.visual_direction_version if ep_plan.storyboard_ir is not None else "v2_storycraft"
    )
    script_json_str = json.dumps(ep_plan.model_dump(), ensure_ascii=False)
    research_json_str = (
        json.dumps(ep_plan.story_research.model_dump(exclude_none=True), ensure_ascii=False)
        if ep_plan.story_research
        else None
    )
    ledger_ids = audio_ledger_ids if audio_ledger_ids is not None else _load_audio_ledger_ids(paths["build_dir"])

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
                    SET playlist_id = %s, pillar = %s, youtube_title = %s, summary = %s,
                        bespoke_asset_path = %s, tts_voice = %s, bgm_track = %s,
                        script_json = %s, research_sources_json = %s, video_url = %s,
                        scheduled_publish_at = %s, duration_sec = %s, audio_language = %s,
                        metadata_language = %s, thumbnail_asset_path = %s, video_asset_path = %s,
                        file_bytes = %s, kinocut_score = %s, static_fraction = %s,
                        tts_billed_chars = COALESCE(tts_billed_chars, %s), visual_direction_version = %s,
                        status = 'UPLOADED', updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
                    WHERE video_id = %s
                    """,
                    (
                        local_playlist_id,
                        ep_plan.pillar,
                        ep_plan.youtube_title,
                        ep_plan.summary,
                        ep_plan.bespoke_asset_path,
                        ep_plan.tts_voice,
                        ep_plan.bgm_track,
                        script_json_str,
                        research_json_str,
                        f"https://youtu.be/{youtube_video_id}",
                        scheduled_publish_at,
                        duration_sec,
                        aud_lang,
                        meta_lang,
                        metrics.get("thumbnail_asset_path"),
                        metrics.get("video_asset_path"),
                        metrics.get("file_bytes"),
                        metrics.get("kinocut_score"),
                        metrics.get("static_fraction"),
                        billed_chars,
                        vis_ver,
                        video_id,
                    ),
                )
            else:
                cur.execute(
                    """
                    INSERT INTO videos (
                        playlist_id, pillar, youtube_title, summary, bespoke_asset_path,
                        tts_voice, bgm_track, script_json, research_sources_json,
                        youtube_video_id, video_url, scheduled_publish_at, duration_sec,
                        audio_language, metadata_language, thumbnail_asset_path, video_asset_path,
                        file_bytes, kinocut_score, static_fraction, tts_billed_chars,
                        visual_direction_version, status
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'UPLOADED')
                    RETURNING video_id
                    """,
                    (
                        local_playlist_id,
                        ep_plan.pillar,
                        ep_plan.youtube_title,
                        ep_plan.summary,
                        ep_plan.bespoke_asset_path,
                        ep_plan.tts_voice,
                        ep_plan.bgm_track,
                        script_json_str,
                        research_json_str,
                        youtube_video_id,
                        f"https://youtu.be/{youtube_video_id}",
                        scheduled_publish_at,
                        duration_sec,
                        aud_lang,
                        meta_lang,
                        metrics.get("thumbnail_asset_path"),
                        metrics.get("video_asset_path"),
                        metrics.get("file_bytes"),
                        metrics.get("kinocut_score"),
                        metrics.get("static_fraction"),
                        billed_chars,
                        vis_ver,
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
                        video_id, action, youtube_video_id, playlist_id, status, notes, details_json
                    ) VALUES (%s, 'VIDEO_UPLOADED', %s, %s, 'UPLOADED', %s, %s)
                    """,
                    (
                        video_id, youtube_video_id, pl_row["youtube_playlist_id"], ep_plan.youtube_title,
                        json.dumps(metrics["upload_checkpoint"]) if metrics.get("upload_checkpoint") else None,
                    ),
                )
            linked = _link_audio_ledger(cur, video_id, ledger_ids)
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
        "audio_ledger_linked": linked,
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
    audio_ledger_ids: Optional[list[int]] = None,
) -> dict[str, Any]:
    """Idempotently record/promote a video (keyed on youtube_video_id), history, and audio_ledger linkage."""
    paths = resolve_paths(root, cfg)

    if ep_plan is None:
        raw_ep = load_json_file(paths["build_dir"] / "episode_plan.json", "episode_plan.json")
        try:
            ep_plan = EpisodePlan.model_validate(raw_ep, context={"config": cfg})
        except ValidationError as exc:
            raise StateError(f"episode_plan.json validation failed:\n{exc}") from exc

    if pub_res is None:
        raw_pub = load_json_file(paths["build_dir"] / "publish_result.json", "publish_result.json")
        try:
            pub_res = PublishResult.model_validate(raw_pub, context={"config": cfg})
        except ValidationError as exc:
            raise StateError(f"publish_result.json validation failed:\n{exc}") from exc

    if verification_audit is None:
        ver_path = paths["build_dir"] / "publish_verification.json"
        if ver_path.is_file():
            try:
                verification_audit = json.loads(ver_path.read_text(encoding="utf-8"))
            except Exception:
                verification_audit = None

    metrics = quality_metrics or {}
    if not metrics:
        qa_path = paths["build_dir"] / "qa_report.json"
        render_path = paths["build_dir"] / "render_report.json"
        qa_data = json.loads(qa_path.read_text(encoding="utf-8")) if qa_path.is_file() else {}
        render_data = json.loads(render_path.read_text(encoding="utf-8")) if render_path.is_file() else {}
        kc = (qa_data.get("motion_and_look_gate") or {}).get("kinocut") or {}
        mp4_gate = qa_data.get("mp4_gate") or {}
        final_mp4 = paths["build_dir"] / "final_short.mp4"
        metrics = {
            "file_bytes": final_mp4.stat().st_size if final_mp4.is_file() else render_data.get("file_bytes"),
            "duration_sec": mp4_gate.get("duration_sec") or render_data.get("duration_sec") or ep_plan.target_duration_sec,
            "kinocut_score": kc.get("dark_score") if kc.get("dark_score") is not None else render_data.get("kinocut_dark_score"),
            "static_fraction": kc.get("static_fraction"),
            "thumbnail_asset_path": "build/thumbnail.jpg" if (paths["build_dir"] / "thumbnail.jpg").is_file() else None,
            "video_asset_path": "build/final_short.mp4" if final_mp4.is_file() else None,
            "visual_direction_version": (
                ep_plan.storyboard_ir.visual_direction_version
                if ep_plan.storyboard_ir is not None
                else render_data.get("runtime_version") or "v2_storycraft"
            ),
        }

    emit_pacing_warnings(ep_plan, cfg)
    billed_chars = count_billed_chars(ep_plan.scenes)
    meta_lang = ep_plan.metadata_language or ("en" if not has_devanagari(ep_plan.youtube_title) else "hi")
    aud_lang = ep_plan.audio_language or ep_plan.language or "hi"
    cdn_url, cdn_mae, cdn_dhash, checks_json, details_json, published_at = _extract_history_telemetry(verification_audit)
    duration_sec = metrics.get("duration_sec") or ep_plan.target_duration_sec
    vis_ver = metrics.get("visual_direction_version") or (
        ep_plan.storyboard_ir.visual_direction_version if ep_plan.storyboard_ir is not None else "v2_storycraft"
    )
    ledger_ids = audio_ledger_ids if audio_ledger_ids is not None else _load_audio_ledger_ids(paths["build_dir"])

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
                    ep_plan.pillar,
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

            # Enforce bespoke_asset_path uniqueness against other non-failed/non-superseded videos
            dup_bespoke = cur.execute(
                """
                SELECT video_id FROM videos
                WHERE bespoke_asset_path = %s
                  AND status NOT IN ('FAILED', 'SUPERSEDED')
                  AND (%s::text IS NULL OR youtube_video_id IS DISTINCT FROM %s)
                """,
                (ep_plan.bespoke_asset_path, pub_res.video_id, pub_res.video_id),
            ).fetchone()
            if dup_bespoke is not None:
                raise StateError(
                    f"bespoke_asset_path '{ep_plan.bespoke_asset_path}' was already used "
                    f"by video_id={dup_bespoke['video_id']}."
                )

            script_json_str = json.dumps(ep_plan.model_dump(), ensure_ascii=False)
            research_json_str = (
                json.dumps(ep_plan.story_research.model_dump(exclude_none=True), ensure_ascii=False)
                if ep_plan.story_research
                else None
            )
            video_url = pub_res.video_url or (f"https://youtu.be/{pub_res.video_id}" if pub_res.video_id else None)

            if existing_video is not None:
                video_id = int(existing_video["video_id"])
                if quality_metrics is None:
                    for key in ("thumbnail_asset_path", "video_asset_path"):
                        metrics[key] = existing_video[key] or metrics.get(key)
                cur.execute(
                    """
                    UPDATE videos
                    SET playlist_id = %s, pillar = %s, youtube_title = %s, summary = %s,
                        bespoke_asset_path = %s, tts_voice = %s, bgm_track = %s,
                        script_json = %s, research_sources_json = %s, video_url = %s,
                        scheduled_publish_at = %s, published_at = COALESCE(%s, published_at),
                        duration_sec = %s, audio_language = %s, metadata_language = %s,
                        thumbnail_asset_path = COALESCE(%s, thumbnail_asset_path),
                        video_asset_path = COALESCE(%s, video_asset_path),
                        file_bytes = COALESCE(%s, file_bytes),
                        kinocut_score = COALESCE(%s, kinocut_score),
                        static_fraction = COALESCE(%s, static_fraction),
                        tts_billed_chars = COALESCE(tts_billed_chars, %s), visual_direction_version = %s,
                        status = %s, updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
                    WHERE video_id = %s
                    """,
                    (
                        resolved_local_pl_id,
                        ep_plan.pillar,
                        ep_plan.youtube_title,
                        ep_plan.summary,
                        ep_plan.bespoke_asset_path,
                        ep_plan.tts_voice,
                        ep_plan.bgm_track,
                        script_json_str,
                        research_json_str,
                        video_url,
                        pub_res.scheduled_publish_at,
                        published_at,
                        duration_sec,
                        aud_lang,
                        meta_lang,
                        metrics.get("thumbnail_asset_path"),
                        metrics.get("video_asset_path"),
                        metrics.get("file_bytes"),
                        metrics.get("kinocut_score"),
                        metrics.get("static_fraction"),
                        billed_chars,
                        vis_ver,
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
                        playlist_id, pillar, youtube_title, summary, bespoke_asset_path,
                        tts_voice, bgm_track, script_json, research_sources_json,
                        youtube_video_id, video_url, scheduled_publish_at, published_at,
                        duration_sec, audio_language, metadata_language,
                        thumbnail_asset_path, video_asset_path, file_bytes,
                        kinocut_score, static_fraction, tts_billed_chars,
                        visual_direction_version, status
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    RETURNING video_id
                    """,
                    (
                        resolved_local_pl_id,
                        ep_plan.pillar,
                        ep_plan.youtube_title,
                        ep_plan.summary,
                        ep_plan.bespoke_asset_path,
                        ep_plan.tts_voice,
                        ep_plan.bgm_track,
                        script_json_str,
                        research_json_str,
                        pub_res.video_id,
                        video_url,
                        pub_res.scheduled_publish_at,
                        published_at,
                        duration_sec,
                        aud_lang,
                        meta_lang,
                        metrics.get("thumbnail_asset_path"),
                        metrics.get("video_asset_path"),
                        metrics.get("file_bytes"),
                        metrics.get("kinocut_score"),
                        metrics.get("static_fraction"),
                        billed_chars,
                        vis_ver,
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
                            video_id, action, youtube_video_id, playlist_id, status, notes,
                            cdn_thumbnail_url, cdn_mae, cdn_dhash_distance, checks_json, details_json
                        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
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
                            checks_json,
                            details_json,
                        ),
                    )

            linked_ledger = _link_audio_ledger(cur, video_id, ledger_ids)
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
        "audio_ledger_linked": linked_ledger,
    }


# ---------------------------------------------------------------------------
# CLI Commands
# ---------------------------------------------------------------------------

def cmd_init(root: Path, cfg: dict[str, Any]) -> dict[str, Any]:
    resolve_paths(root, cfg)["build_dir"].mkdir(parents=True, exist_ok=True)
    with connect_db(database_url(root)) as conn:
        with write_transaction(conn) as cur:
            cur.execute(SCHEMA_SQL)
            check_database_integrity(conn)

    return {
        "status": "ok",
        "action": "init",
        "schema_version": SCHEMA_VERSION,
        "tables": list(STATE_TABLES),
    }


def cmd_context(root: Path, cfg: dict[str, Any]) -> dict[str, Any]:
    paths = resolve_paths(root, cfg)
    history_limit = min(int((cfg.get("playlists") or {}).get("history_window", 40)), 40)
    assets_dir = paths["assets_dir"]
    pillars = cfg["channel"]["pillars"]
    policy = get_language_policy(cfg)

    conn = connect_db(database_url(root), readonly=True)
    try:
        ensure_db_initialized(conn)
        last_completed_pillar, next_pillar = compute_pillar_rotation(conn, pillars)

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
            SELECT video_id, playlist_id, pillar, youtube_title, summary, youtube_video_id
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
                "pillar": r["pillar"],
                "youtube_title": r["youtube_title"],
                "brief_summary": _truncate_summary(r["summary"], 140),
                "youtube_video_id": r["youtube_video_id"],
            }
            for r in topic_rows
        ]

        bespoke_rows = conn.execute(
            "SELECT bespoke_asset_path FROM videos WHERE status NOT IN ('FAILED', 'SUPERSEDED') ORDER BY video_id ASC"
        ).fetchall()
        previous_bespoke_assets = [r["bespoke_asset_path"] for r in bespoke_rows]
    finally:
        conn.close()

    return {
        "schema_version": SCHEMA_VERSION,
        "language_policy": policy.model_dump(),
        "pillars": pillars,
        "last_completed_pillar": last_completed_pillar,
        "next_pillar": next_pillar,
        "playlists": playlists_out,
        "covered_topics": covered_topics,
        "previous_bespoke_assets": previous_bespoke_assets,
        "available_rigs": _load_categorized_rigs(assets_dir),
    }


def cmd_create_playlist(
    root: Path,
    cfg: dict[str, Any],
    *,
    title: Optional[str] = None,
    description: Optional[str] = None,
    default_pillar: Optional[str] = None,
) -> dict[str, Any]:
    """Insert a pure-English active playlist."""
    with connect_db(database_url(root)) as conn:
        ensure_db_initialized(conn)
        paths = resolve_paths(root, cfg)

        if title is None and description is None:
            pl_path = paths["build_dir"] / "new_playlist.json"
            raw = load_json_file(pl_path, "new_playlist.json")
            if not isinstance(raw, dict):
                raise StateError("new_playlist.json must be a JSON object.")
            title = raw.get("title")
            description = raw.get("description")
            default_pillar = default_pillar or raw.get("default_pillar")

        pillars = cfg["channel"]["pillars"]
        if default_pillar is not None and default_pillar not in pillars:
            raise StateError(f"default_pillar '{default_pillar}' is not in configured pillars: {pillars}")

        try:
            selection = PlaylistSelection.model_validate(
                {"create_new": True, "title": title, "description": description},
                context={"config": cfg},
            )
        except ValidationError as exc:
            raise StateError(f"Playlist validation failed:\n{exc}") from exc

        try:
            with write_transaction(conn) as cur:
                if default_pillar is None:
                    _, next_p = compute_pillar_rotation(conn, pillars)
                    chosen_pillar = next_p or pillars[0]
                else:
                    chosen_pillar = default_pillar
                pl_row = resolve_or_insert_local_playlist(
                    cur,
                    cfg,
                    selection,
                    chosen_pillar,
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
        "default_pillar": pl_row["default_pillar"],
        "privacy_status": pl_row["privacy_status"],
        "playlist_status": pl_row["status"],
    }


def cmd_record_published(root: Path, cfg: dict[str, Any]) -> dict[str, Any]:
    with connect_db(database_url(root), readonly=True) as conn:
        ensure_db_initialized(conn)
    return record_published_video(root, cfg)


def cmd_relocate_artifacts(root: Path, cfg: dict[str, Any], manifest_path: Path) -> dict[str, Any]:
    """Apply verified local archive paths to published records in one transaction."""
    root = root.resolve()
    archive = (root / "archives").resolve()
    manifest = load_json_file(manifest_path, "artifact relocations")
    if not isinstance(manifest, dict) or not manifest:
        raise StateError("Artifact relocations must be a non-empty object keyed by YouTube video ID.")
    conn = connect_db(database_url(root))
    changed = 0
    try:
        ensure_db_initialized(conn)
        with write_transaction(conn) as cur:
            for youtube_id, entry in manifest.items():
                row = cur.execute(
                    "SELECT * FROM videos WHERE youtube_video_id = %s AND status IN ('PUBLISHED', 'PRIVATE_REVIEW')",
                    (youtube_id,),
                ).fetchone()
                if row is None or not isinstance(entry, dict):
                    raise StateError(f"No published record or valid relocation for {youtube_id!r}.")
                old, new = entry.get("previous"), entry.get("paths")
                if not isinstance(old, dict) or not isinstance(new, dict) or not new or old.keys() != new.keys():
                    raise StateError(f"Relocation for {youtube_id!r} needs matching previous and new path fields.")
                video, thumb = row["video_asset_path"], row["thumbnail_asset_path"]
                for field, value in new.items():
                    if field not in ("video_asset_path", "thumbnail_asset_path") or row[field] not in (old[field], value):
                        raise StateError(f"Unexpected current {field!r} for {youtube_id!r}.")
                    if value is not None:
                        if not isinstance(value, str) or Path(value).is_absolute():
                            raise StateError(f"Use a repository-relative archive path for {youtube_id!r}.")
                        path = (root / value).resolve()
                        valid_suffixes = {".mp4"} if field == "video_asset_path" else {".jpg", ".jpeg"}
                        if not path.is_relative_to(archive) or not path.is_file() or path.suffix.lower() not in valid_suffixes:
                            raise StateError(f"Archive artifact is missing or invalid at {value!r}.")
                        if field == "video_asset_path" and row["file_bytes"] and path.stat().st_size != row["file_bytes"]:
                            raise StateError(f"Archive video size does not match the published record for {youtube_id!r}.")
                        value = path.relative_to(root).as_posix()
                    if field == "video_asset_path":
                        video = value
                    else:
                        thumb = value
                if (video, thumb) != (row["video_asset_path"], row["thumbnail_asset_path"]):
                    cur.execute(
                        "UPDATE videos SET video_asset_path = %s, thumbnail_asset_path = %s WHERE video_id = %s",
                        (video, thumb, row["video_id"]),
                    )
                    changed += 1
    finally:
        conn.close()
    return {"status": "ok", "action": "relocate_artifacts", "records_checked": len(manifest), "records_changed": changed}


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
