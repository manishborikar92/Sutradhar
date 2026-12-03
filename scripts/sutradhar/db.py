"""SQLite Schema v5 engine, lossless v4->v5 migrations, pillar rotation & state commands."""

from __future__ import annotations

import contextlib
import json
import shutil
import sqlite3
from pathlib import Path
from typing import Any, Iterator, Optional

import yaml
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

KNOWN_PLAYLIST_DESCRIPTIONS_BY_YT_ID: dict[str, str] = {
    "PLH-P2bxD4o-I": (
        "Self-contained Hindi Shorts exploring cosmic justice, karma, and Puranic legends of Shani Dev."
    ),
    "PLZpM1QZQbBWw": (
        "Self-contained Hindi Shorts uncovering ancient Indian archaeology, epigraphy, metallurgy, and lost centres of learning."
    ),
    "PLfT89QTc7oLs": (
        "Self-contained Hindi Shorts exploring Vedic astronomy, cosmic cycles, and ancient concepts of time."
    ),
    "PLJIN83b2XMNc": (
        "Self-contained Hindi Shorts exploring sacred Puranic legends of Lord Shiva, compassion, and cosmic protection."
    ),
}

KNOWN_PLAYLIST_DESCRIPTIONS_BY_NORM_TITLE: dict[str, str] = {
    "shani katha - cosmic justice": KNOWN_PLAYLIST_DESCRIPTIONS_BY_YT_ID["PLH-P2bxD4o-I"],
    "hidden history of ancient india": KNOWN_PLAYLIST_DESCRIPTIONS_BY_YT_ID["PLZpM1QZQbBWw"],
    "vedic cosmos & mysteries of time": KNOWN_PLAYLIST_DESCRIPTIONS_BY_YT_ID["PLfT89QTc7oLs"],
    "shiva katha - sacred legends": KNOWN_PLAYLIST_DESCRIPTIONS_BY_YT_ID["PLJIN83b2XMNc"],
}

_REQUIRED_PLAYLIST_COLS = {
    "playlist_id",
    "title",
    "description",
    "default_pillar",
    "youtube_playlist_id",
    "privacy_status",
    "status",
    "created_at",
    "updated_at",
}

_REQUIRED_VIDEO_COLS = {
    "video_id",
    "playlist_id",
    "pillar",
    "youtube_title",
    "summary",
    "bespoke_asset_path",
    "legacy_asset_path",
    "tts_voice",
    "bgm_track",
    "script_json",
    "research_sources_json",
    "youtube_video_id",
    "video_url",
    "scheduled_publish_at",
    "published_at",
    "duration_sec",
    "audio_language",
    "metadata_language",
    "thumbnail_asset_path",
    "video_asset_path",
    "file_bytes",
    "kinocut_score",
    "static_fraction",
    "tts_billed_chars",
    "visual_direction_version",
    "status",
    "created_at",
    "updated_at",
}

_REQUIRED_HISTORY_COLS = {
    "history_id",
    "video_id",
    "action",
    "youtube_video_id",
    "previous_video_id",
    "playlist_id",
    "status",
    "notes",
    "cdn_thumbnail_url",
    "cdn_mae",
    "cdn_dhash_distance",
    "checks_json",
    "details_json",
    "created_at",
}

_REQUIRED_LEDGER_COLS = {
    "ledger_id",
    "video_id",
    "scene_index",
    "sha256_key",
    "billed_chars",
    "model_id",
    "voice_id",
    "cache_hit",
    "created_at",
}


# ---------------------------------------------------------------------------
# Low-level Connection & Transactions
# ---------------------------------------------------------------------------

def _table_columns(conn: sqlite3.Connection, table_name: str) -> set[str]:
    return {r[1] for r in conn.execute(f"PRAGMA table_info({table_name})").fetchall()}


def connect_db(db_path: Path, *, readonly: bool = False) -> sqlite3.Connection:
    target = f"{db_path.resolve().as_uri()}?mode=ro" if readonly else str(db_path)
    conn = sqlite3.connect(target, isolation_level=None, uri=readonly)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    if not readonly:
        conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA busy_timeout = 5000;")
    return conn


@contextlib.contextmanager
def immediate_transaction(conn: sqlite3.Connection) -> Iterator[sqlite3.Cursor]:
    cur = conn.cursor()
    cur.execute("BEGIN IMMEDIATE;")
    try:
        yield cur
    except Exception:
        cur.execute("ROLLBACK;")
        raise
    else:
        cur.execute("COMMIT;")


def _default_english_playlist_description(title: str, pillar: str, yt_pl_id: Optional[str] = None) -> str:
    if yt_pl_id and yt_pl_id in KNOWN_PLAYLIST_DESCRIPTIONS_BY_YT_ID:
        return KNOWN_PLAYLIST_DESCRIPTIONS_BY_YT_ID[yt_pl_id]
    norm = normalize_playlist_title(title)
    if norm in KNOWN_PLAYLIST_DESCRIPTIONS_BY_NORM_TITLE:
        return KNOWN_PLAYLIST_DESCRIPTIONS_BY_NORM_TITLE[norm]
    topic = pillar.strip() if has_devanagari(title) else title.strip()
    return f"Self-contained Hindi Shorts exploring {topic}."


def _resolve_bgm_track(raw_bgm: Optional[str], pillar: str) -> str:
    cleaned = str(raw_bgm or "").strip()
    mapped = RETIRED_BGM_MAP.get(cleaned, cleaned)
    if mapped:
        return mapped
    return PILLAR_DEFAULT_BGM.get(pillar, "dramatic_mythology.mp3")


def _needs_v5_migration(conn: sqlite3.Connection) -> bool:
    tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()}
    if not tables:
        return False

    user_ver = int(conn.execute("PRAGMA user_version").fetchone()[0])
    if user_ver < SCHEMA_VERSION:
        return True
    if "series" in tables or "episodes" in tables:
        return True
    if not {"playlists", "videos", "publishing_history", "audio_ledger"}.issubset(tables):
        return True
    if not _REQUIRED_PLAYLIST_COLS.issubset(_table_columns(conn, "playlists")):
        return True
    if not _REQUIRED_VIDEO_COLS.issubset(_table_columns(conn, "videos")):
        return True
    if not _REQUIRED_HISTORY_COLS.issubset(_table_columns(conn, "publishing_history")):
        return True
    if not _REQUIRED_LEDGER_COLS.issubset(_table_columns(conn, "audio_ledger")):
        return True
    return False


def _backup_v4_database_if_needed(conn: sqlite3.Connection) -> Optional[Path]:
    """Copy file-backed pre-v5 database to `<stem>.v4.backup<suffix>` before modifying tables."""
    db_rows = conn.execute("PRAGMA database_list").fetchall()
    main_file: Optional[str] = None
    for row in db_rows:
        if row[1] == "main":
            main_file = row[2]
            break
    if not main_file or main_file == ":memory:":
        return None
    src_path = Path(main_file)
    if not src_path.is_file():
        return None
    backup_path = src_path.with_name(f"{src_path.stem}.v4.backup{src_path.suffix}")
    if not backup_path.exists():
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE);")
        shutil.copy2(src_path, backup_path)
    return backup_path


def _transform_legacy_publishing_history_row(row: sqlite3.Row) -> tuple[Any, ...]:
    """Map v3/v4 publishing_history row into Schema v5 columns (renaming episode_id -> video_id)."""
    r = dict(row)
    video_id = r.get("video_id") if r.get("video_id") is not None else r.get("episode_id")
    action = r.get("action") or r.get("event_type") or "PUBLISHED"
    created_at = r.get("created_at") or r.get("recorded_at")
    previous_video_id = r.get("previous_video_id")

    raw_ver = r.get("verification_json")
    ver_obj: dict[str, Any] = {}
    if isinstance(raw_ver, str) and raw_ver.strip():
        try:
            ver_obj = json.loads(raw_ver)
        except json.JSONDecodeError:
            ver_obj = {"raw": raw_ver}

    if previous_video_id is None and action == "REPLACEMENT_PUBLISHED":
        previous_video_id = "Y63AyoTo-Jo"

    cdn_url = r.get("cdn_thumbnail_url") or ver_obj.get("cdn_url")
    cdn_mae = r.get("cdn_mae")
    cdn_dhash = r.get("cdn_dhash_distance")
    sim = ver_obj.get("similarity") or {}
    if cdn_mae is None and isinstance(sim, dict):
        cdn_mae = sim.get("mae")
    if cdn_dhash is None and isinstance(sim, dict):
        cdn_dhash = sim.get("dhash_distance")

    checks_json = r.get("checks_json")
    if checks_json is None and isinstance(ver_obj.get("checks"), dict):
        checks_json = json.dumps(ver_obj["checks"], ensure_ascii=False)

    details_json = r.get("details_json")
    if details_json is None:
        details = {
            k: v
            for k, v in {
                "global_episode_number": r.get("global_episode_number"),
                "series_id": r.get("series_id"),
                "youtube_title": r.get("youtube_title"),
                "metadata_language": r.get("metadata_language"),
                "audio_language": r.get("audio_language"),
                "video_url": r.get("video_url"),
                "video_asset_path": r.get("video_asset_path"),
                "thumbnail_asset_path": r.get("thumbnail_asset_path"),
                "deleted_at": r.get("deleted_at"),
                "replaced_by_video_id": r.get("replaced_by_video_id"),
                "verification": ver_obj if ver_obj else None,
            }.items()
            if v is not None
        }
        details_json = json.dumps(details, ensure_ascii=False) if details else None

    notes = r.get("notes")
    if notes is None and r.get("youtube_title"):
        notes = f"{action}: {r.get('youtube_title')}"

    return (
        r.get("history_id"),
        video_id,
        action,
        r["youtube_video_id"],
        previous_video_id,
        r.get("playlist_id"),
        r["status"],
        notes,
        cdn_url,
        cdn_mae,
        cdn_dhash,
        checks_json,
        details_json,
        created_at,
    )


def _create_v5_temp_tables(conn: sqlite3.Connection) -> None:
    conn.execute(
        """
        CREATE TABLE _v5_playlists (
            playlist_id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL UNIQUE COLLATE NOCASE,
            description TEXT NOT NULL,
            default_pillar TEXT NOT NULL,
            youtube_playlist_id TEXT UNIQUE,
            privacy_status TEXT NOT NULL DEFAULT 'public' CHECK (privacy_status IN ('public', 'unlisted', 'private')),
            status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED')),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """
    )
    conn.execute(
        """
        CREATE TABLE _v5_videos (
            video_id INTEGER PRIMARY KEY AUTOINCREMENT,
            playlist_id INTEGER NOT NULL,
            pillar TEXT NOT NULL,
            youtube_title TEXT NOT NULL,
            summary TEXT NOT NULL,
            bespoke_asset_path TEXT NOT NULL,
            legacy_asset_path TEXT,
            tts_voice TEXT NOT NULL DEFAULT 'uuyFQegRan8rpIQCGu9K',
            bgm_track TEXT NOT NULL,
            script_json TEXT NOT NULL,
            research_sources_json TEXT,
            youtube_video_id TEXT UNIQUE,
            video_url TEXT,
            scheduled_publish_at TEXT,
            published_at TEXT,
            duration_sec REAL,
            audio_language TEXT NOT NULL DEFAULT 'hi',
            metadata_language TEXT NOT NULL DEFAULT 'en',
            thumbnail_asset_path TEXT,
            video_asset_path TEXT,
            file_bytes INTEGER,
            kinocut_score REAL,
            static_fraction REAL,
            tts_billed_chars INTEGER,
            visual_direction_version TEXT DEFAULT 'v2_storycraft',
            status TEXT NOT NULL CHECK (status IN ('PLANNED', 'UPLOADED', 'PUBLISHED', 'PRIVATE_REVIEW', 'FAILED', 'SUPERSEDED')),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (playlist_id) REFERENCES playlists(playlist_id) ON DELETE RESTRICT
        );
        """
    )
    conn.execute(
        """
        CREATE TABLE _v5_publishing_history (
            history_id INTEGER PRIMARY KEY AUTOINCREMENT,
            video_id INTEGER NOT NULL,
            action TEXT NOT NULL,
            youtube_video_id TEXT NOT NULL,
            previous_video_id TEXT,
            playlist_id TEXT,
            status TEXT NOT NULL,
            notes TEXT,
            cdn_thumbnail_url TEXT,
            cdn_mae REAL,
            cdn_dhash_distance INTEGER,
            checks_json TEXT,
            details_json TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (video_id) REFERENCES videos(video_id) ON DELETE RESTRICT
        );
        """
    )
    conn.execute(
        """
        CREATE TABLE _v5_audio_ledger (
            ledger_id INTEGER PRIMARY KEY AUTOINCREMENT,
            video_id INTEGER,
            scene_index INTEGER NOT NULL CHECK (scene_index >= 1),
            sha256_key TEXT NOT NULL,
            billed_chars INTEGER NOT NULL CHECK (billed_chars >= 0),
            model_id TEXT NOT NULL DEFAULT 'eleven_v4',
            voice_id TEXT NOT NULL DEFAULT 'uuyFQegRan8rpIQCGu9K',
            cache_hit INTEGER NOT NULL DEFAULT 0 CHECK (cache_hit IN (0, 1)),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (video_id) REFERENCES videos(video_id) ON DELETE SET NULL
        );
        """
    )


def migrate_database_schema(conn: sqlite3.Connection) -> bool:
    """Idempotently migrate any v0-v4 Sutradhar database losslessly to Schema v5."""
    if not _needs_v5_migration(conn):
        return False

    _backup_v4_database_if_needed(conn)

    tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()}
    existing_history: list[sqlite3.Row] = []
    if "publishing_history" in tables:
        existing_history = conn.execute("SELECT * FROM publishing_history ORDER BY history_id ASC").fetchall()
    existing_ledger: list[sqlite3.Row] = []
    if "audio_ledger" in tables:
        existing_ledger = conn.execute("SELECT * FROM audio_ledger ORDER BY ledger_id ASC").fetchall()

    conn.execute("PRAGMA foreign_keys = OFF;")
    conn.execute("BEGIN IMMEDIATE TRANSACTION;")
    try:
        for tmp_name in ("_v5_audio_ledger", "_v5_publishing_history", "_v5_videos", "_v5_playlists"):
            conn.execute(f"DROP TABLE IF EXISTS {tmp_name};")
        _create_v5_temp_tables(conn)

        series_by_id: dict[int, dict[str, Any]] = {}
        playlist_yt_by_id: dict[int, Optional[str]] = {}
        fallback_general_pl_id: Optional[int] = None

        if "series" in tables:
            for srow in conn.execute("SELECT * FROM series ORDER BY series_id ASC").fetchall():
                sr = dict(srow)
                sid = int(sr["series_id"])
                en_title = (sr.get("series_title_en") or "").strip()
                title = en_title if en_title else str(sr["series_title"]).strip()
                yt_pl_id = str(sr.get("youtube_playlist_id") or "").strip() or None
                pillar = str(sr.get("pillar") or "Ancient Epics & Lore").strip()
                desc = _default_english_playlist_description(title, pillar, yt_pl_id)
                status = "ARCHIVED" if sr.get("status") == "ARCHIVED" else "ACTIVE"
                created_at = sr.get("created_at")
                updated_at = sr.get("updated_at") or created_at
                conn.execute(
                    """
                    INSERT INTO _v5_playlists (
                        playlist_id, title, description, default_pillar, youtube_playlist_id,
                        privacy_status, status, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, 'public', ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP))
                    """,
                    (sid, title, desc, pillar, yt_pl_id, status, created_at, updated_at),
                )
                series_by_id[sid] = sr
                playlist_yt_by_id[sid] = yt_pl_id
        elif "playlists" in tables:
            for prow in conn.execute("SELECT * FROM playlists ORDER BY playlist_id ASC").fetchall():
                pr = dict(prow)
                pid = int(pr["playlist_id"])
                title = str(pr["title"]).strip()
                yt_pl_id = str(pr.get("youtube_playlist_id") or "").strip() or None
                pillar = str(pr.get("default_pillar") or "Ancient Epics & Lore").strip()
                desc = (pr.get("description") or "").strip() or _default_english_playlist_description(title, pillar, yt_pl_id)
                privacy = pr.get("privacy_status") if pr.get("privacy_status") in ("public", "unlisted", "private") else "public"
                status = "ARCHIVED" if pr.get("status") == "ARCHIVED" else "ACTIVE"
                conn.execute(
                    """
                    INSERT INTO _v5_playlists (
                        playlist_id, title, description, default_pillar, youtube_playlist_id,
                        privacy_status, status, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP))
                    """,
                    (pid, title, desc, pillar, yt_pl_id, privacy, status, pr.get("created_at"), pr.get("updated_at")),
                )
                playlist_yt_by_id[pid] = yt_pl_id

        def _get_or_create_general_playlist(default_pillar: str) -> int:
            nonlocal fallback_general_pl_id
            if fallback_general_pl_id is not None:
                return fallback_general_pl_id
            existing = conn.execute(
                "SELECT playlist_id, youtube_playlist_id FROM _v5_playlists WHERE LOWER(title) = LOWER('General Stories')"
            ).fetchone()
            if existing is not None:
                fallback_general_pl_id = int(existing[0])
                return fallback_general_pl_id
            cur = conn.execute(
                """
                INSERT INTO _v5_playlists (
                    title, description, default_pillar, youtube_playlist_id, privacy_status, status
                ) VALUES (
                    'General Stories',
                    'Self-contained Hindi Shorts exploring timeless Indian stories, history, and cosmic lore.',
                    ?,
                    NULL,
                    'public',
                    'ACTIVE'
                )
                """,
                (default_pillar,),
            )
            fallback_general_pl_id = int(cur.lastrowid)
            playlist_yt_by_id[fallback_general_pl_id] = None
            return fallback_general_pl_id

        playlist_yt_by_video_id: dict[int, Optional[str]] = {}
        source_video_table = "episodes" if "episodes" in tables else ("videos" if "videos" in tables else None)
        if source_video_table is not None:
            id_col = "episode_id" if source_video_table == "episodes" else "video_id"
            for vrow in conn.execute(f"SELECT * FROM {source_video_table} ORDER BY {id_col} ASC").fetchall():
                vr = dict(vrow)
                vid_pk = int(vr[id_col])
                raw_sj = vr.get("script_json") or "{}"
                sj: dict[str, Any] = {}
                try:
                    parsed_sj = json.loads(raw_sj)
                    if isinstance(parsed_sj, dict):
                        sj = parsed_sj
                except json.JSONDecodeError:
                    sj = {}

                if source_video_table == "episodes":
                    sid = vr.get("series_id")
                    if sid is not None and int(sid) in series_by_id:
                        target_pl_id = int(sid)
                        s_info = series_by_id[target_pl_id]
                    else:
                        guess_pillar = str(sj.get("pillar") or "Ancient Epics & Lore").strip()
                        target_pl_id = _get_or_create_general_playlist(guess_pillar)
                        s_info = {}
                else:
                    target_pl_id = int(vr["playlist_id"])
                    s_info = {}

                pillar = str(vr.get("pillar") or s_info.get("pillar") or sj.get("pillar") or "Ancient Epics & Lore").strip()
                tts_voice = str(vr.get("tts_voice") or sj.get("tts_voice") or s_info.get("tts_voice") or "uuyFQegRan8rpIQCGu9K").strip()
                raw_bgm = vr.get("bgm_track") or sj.get("bgm_track") or s_info.get("bgm_track")
                bgm_track = _resolve_bgm_track(raw_bgm, pillar)
                if sj and str(sj.get("bgm_track") or "").strip() in RETIRED_BGM_MAP:
                    sj["bgm_track"] = RETIRED_BGM_MAP[str(sj["bgm_track"]).strip()]
                    raw_sj = json.dumps(sj, ensure_ascii=False)

                yt_vid = str(vr.get("youtube_video_id") or "").strip() or None
                video_url = vr.get("video_url") or (f"https://youtu.be/{yt_vid}" if yt_vid else None)
                vis_ver = vr.get("visual_direction_version")
                if not vis_ver:
                    if yt_vid in ("cd1cc1mhfwg", "hcKmhzjQkz4") or str(vr.get("bespoke_asset_path") or "").startswith("assets/svg/"):
                        vis_ver = "v1_legacy_svg"
                    else:
                        vis_ver = "v2_storycraft"
                status = "PLANNED" if vr.get("status") == "PREVIEW_APPROVED" else vr["status"]
                created_at = vr.get("created_at")
                updated_at = vr.get("updated_at") or vr.get("published_at") or created_at

                conn.execute(
                    """
                    INSERT INTO _v5_videos (
                        video_id, playlist_id, pillar, youtube_title, summary,
                        bespoke_asset_path, legacy_asset_path, tts_voice, bgm_track,
                        script_json, research_sources_json, youtube_video_id, video_url,
                        scheduled_publish_at, published_at, duration_sec, audio_language,
                        metadata_language, thumbnail_asset_path, video_asset_path,
                        file_bytes, kinocut_score, static_fraction, tts_billed_chars,
                        visual_direction_version, status, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP))
                    """,
                    (
                        vid_pk,
                        target_pl_id,
                        pillar,
                        vr["youtube_title"],
                        vr["summary"],
                        vr["bespoke_asset_path"],
                        vr.get("legacy_asset_path"),
                        tts_voice,
                        bgm_track,
                        raw_sj,
                        vr.get("research_sources_json"),
                        yt_vid,
                        video_url,
                        vr.get("scheduled_publish_at"),
                        vr.get("published_at"),
                        vr.get("duration_sec"),
                        vr.get("audio_language") or "hi",
                        vr.get("metadata_language") or "en",
                        vr.get("thumbnail_asset_path"),
                        vr.get("video_asset_path"),
                        vr.get("file_bytes"),
                        vr.get("kinocut_score"),
                        vr.get("static_fraction"),
                        vr.get("tts_billed_chars"),
                        vis_ver,
                        status,
                        created_at,
                        updated_at,
                    ),
                )
                playlist_yt_by_video_id[vid_pk] = playlist_yt_by_id.get(target_pl_id)

        for hrow in existing_history:
            tup = list(_transform_legacy_publishing_history_row(hrow))
            vid_fk = int(tup[1])
            if not tup[5] and vid_fk in playlist_yt_by_video_id:
                tup[5] = playlist_yt_by_video_id[vid_fk]
            conn.execute(
                """
                INSERT INTO _v5_publishing_history (
                    history_id, video_id, action, youtube_video_id, previous_video_id,
                    playlist_id, status, notes, cdn_thumbnail_url, cdn_mae,
                    cdn_dhash_distance, checks_json, details_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))
                """,
                tuple(tup),
            )

        for lrow in existing_ledger:
            lr = dict(lrow)
            vid_ref = lr.get("video_id") if "video_id" in lr else lr.get("episode_id")
            conn.execute(
                """
                INSERT INTO _v5_audio_ledger (
                    ledger_id, video_id, scene_index, sha256_key, billed_chars,
                    model_id, voice_id, cache_hit, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))
                """,
                (
                    lr.get("ledger_id"),
                    vid_ref,
                    lr["scene_index"],
                    lr["sha256_key"],
                    lr["billed_chars"],
                    lr.get("model_id") or "eleven_v4",
                    lr.get("voice_id") or "uuyFQegRan8rpIQCGu9K",
                    lr.get("cache_hit") or 0,
                    lr.get("created_at"),
                ),
            )

        for old_idx in (
            "idx_single_active_series",
            "idx_unique_non_failed_episode_slot",
            "idx_episodes_series_id",
            "idx_episodes_global_number",
            "idx_publishing_history_episode_id",
            "idx_publishing_history_video_id",
            "idx_audio_ledger_sha256",
            "idx_audio_ledger_episode_id",
            "idx_videos_playlist_id",
            "idx_videos_status_id",
            "idx_publishing_history_yt_id",
            "idx_audio_ledger_video_id",
        ):
            conn.execute(f"DROP INDEX IF EXISTS {old_idx};")

        for old_tbl in ("audio_ledger", "publishing_history", "episodes", "videos", "series", "playlists"):
            conn.execute(f"DROP TABLE IF EXISTS {old_tbl};")

        conn.execute("ALTER TABLE _v5_playlists RENAME TO playlists;")
        conn.execute("ALTER TABLE _v5_videos RENAME TO videos;")
        conn.execute("ALTER TABLE _v5_publishing_history RENAME TO publishing_history;")
        conn.execute("ALTER TABLE _v5_audio_ledger RENAME TO audio_ledger;")

        conn.execute("CREATE INDEX IF NOT EXISTS idx_videos_playlist_id ON videos (playlist_id);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_videos_status_id ON videos (status, video_id DESC);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_publishing_history_video_id ON publishing_history (video_id, created_at);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_publishing_history_yt_id ON publishing_history (youtube_video_id);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_audio_ledger_video_id ON audio_ledger (video_id, scene_index);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_audio_ledger_sha256 ON audio_ledger (sha256_key);")

        conn.execute(f"PRAGMA user_version = {SCHEMA_VERSION};")

        fk_violations = conn.execute("PRAGMA foreign_key_check").fetchall()
        integrity = conn.execute("PRAGMA integrity_check").fetchone()[0]
        if fk_violations or integrity != "ok":
            raise StateError(
                f"Schema v5 migration verification failed: integrity={integrity}, fk={len(fk_violations)}"
            )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.execute("PRAGMA foreign_keys = ON;")

    return True


def ensure_db_initialized(db_path: Path) -> None:
    if not db_path.is_file():
        raise StateError(
            f"Database file not found at {db_path}. Run 'python scripts/db_manager.py --init' first."
        )
    conn = connect_db(db_path)
    try:
        migrate_database_schema(conn)
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Healing, Backfill & Pillar Rotation
# ---------------------------------------------------------------------------

def heal_and_backfill_v5_db(conn: sqlite3.Connection, root: Optional[Path] = None) -> dict[str, Any]:
    """Repair retired BGM tracks, preserve legacy SVG metadata, and backfill missing history playlist IDs."""
    bgm_repaired = 0
    assets_migrated = 0
    history_backfilled = 0

    with immediate_transaction(conn) as cur:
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
                    "UPDATE videos SET bgm_track = ?, script_json = ?, updated_at = CURRENT_TIMESTAMP WHERE video_id = ?",
                    (new_bgm or _resolve_bgm_track(None, pillar), sj_raw, vid),
                )
                bgm_repaired += 1

            cur_asset = vrow["bespoke_asset_path"]
            legacy_asset = vrow["legacy_asset_path"]
            if cur_asset and cur_asset.startswith("assets/svg/") and not legacy_asset:
                stem = Path(cur_asset).stem
                cur.execute(
                    "UPDATE videos SET bespoke_asset_path = ?, legacy_asset_path = ?, updated_at = CURRENT_TIMESTAMP WHERE video_id = ?",
                    (f"canvas_prop:{stem}", cur_asset, vid),
                )
                assets_migrated += 1

            yt_vid = vrow["youtube_video_id"]
            if yt_vid and not vrow["video_url"]:
                cur.execute(
                    "UPDATE videos SET video_url = ?, updated_at = CURRENT_TIMESTAMP WHERE video_id = ?",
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
                "UPDATE publishing_history SET playlist_id = ? WHERE history_id = ?",
                (hrow["youtube_playlist_id"], hrow["history_id"]),
            )
            history_backfilled += 1

    return {
        "bgm_repaired": bgm_repaired,
        "assets_migrated": assets_migrated,
        "history_backfilled": history_backfilled,
    }


def compute_pillar_rotation(conn: sqlite3.Connection, pillars: list[str]) -> tuple[Optional[str], Optional[str]]:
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
    cur: sqlite3.Cursor,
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

    cur.execute(
        """
        INSERT INTO playlists (
            title, description, default_pillar, youtube_playlist_id, privacy_status, status
        ) VALUES (?, ?, ?, NULL, ?, 'ACTIVE')
        """,
        (selection.title, selection.description, default_pillar, privacy),
    )
    new_id = int(cur.lastrowid)
    return dict(
        cur.execute(
            "SELECT playlist_id, title, description, default_pillar, youtube_playlist_id, privacy_status, status FROM playlists WHERE playlist_id = ?",
            (new_id,),
        ).fetchone()
    )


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


def _link_audio_ledger(cur: sqlite3.Cursor, video_id: int, audio_ledger_ids: list[int]) -> int:
    if not audio_ledger_ids:
        return 0
    placeholders = ",".join("?" for _ in audio_ledger_ids)
    cur.execute(
        f"UPDATE audio_ledger SET video_id = ? WHERE ledger_id IN ({placeholders}) AND (video_id IS NULL OR video_id = ?)",
        [video_id, *audio_ledger_ids, video_id],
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
    db_path = paths["db_file"]
    ensure_db_initialized(db_path)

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

    conn = connect_db(db_path)
    try:
        with immediate_transaction(conn) as cur:
            pl_row = cur.execute(
                "SELECT playlist_id, youtube_playlist_id FROM playlists WHERE playlist_id = ?",
                (local_playlist_id,),
            ).fetchone()
            if pl_row is None:
                raise StateError(f"Cannot checkpoint upload: playlist_id={local_playlist_id} does not exist.")

            existing = cur.execute(
                "SELECT video_id FROM videos WHERE youtube_video_id = ?",
                (youtube_video_id,),
            ).fetchone()
            if existing is not None:
                video_id = int(existing["video_id"])
                cur.execute(
                    """
                    UPDATE videos
                    SET playlist_id = ?, pillar = ?, youtube_title = ?, summary = ?,
                        bespoke_asset_path = ?, tts_voice = ?, bgm_track = ?,
                        script_json = ?, research_sources_json = ?, video_url = ?,
                        scheduled_publish_at = ?, duration_sec = ?, audio_language = ?,
                        metadata_language = ?, thumbnail_asset_path = ?, video_asset_path = ?,
                        file_bytes = ?, kinocut_score = ?, static_fraction = ?,
                        tts_billed_chars = COALESCE(tts_billed_chars, ?), visual_direction_version = ?,
                        status = 'UPLOADED', updated_at = CURRENT_TIMESTAMP
                    WHERE video_id = ?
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
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'UPLOADED')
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
                video_id = int(cur.lastrowid)

            hist_exists = cur.execute(
                "SELECT 1 FROM publishing_history WHERE video_id = ? AND action = 'VIDEO_UPLOADED' AND youtube_video_id = ?",
                (video_id, youtube_video_id),
            ).fetchone()
            if hist_exists is None:
                cur.execute(
                    """
                    INSERT INTO publishing_history (
                        video_id, action, youtube_video_id, playlist_id, status, notes, details_json
                    ) VALUES (?, 'VIDEO_UPLOADED', ?, ?, 'UPLOADED', ?, ?)
                    """,
                    (
                        video_id, youtube_video_id, pl_row["youtube_playlist_id"], ep_plan.youtube_title,
                        json.dumps(metrics["upload_checkpoint"]) if metrics.get("upload_checkpoint") else None,
                    ),
                )
            linked = _link_audio_ledger(cur, video_id, ledger_ids)
    except sqlite3.IntegrityError as exc:
        raise StateError(f"SQLite integrity error while checkpointing upload: {exc}") from exc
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
    db_path = paths["db_file"]
    ensure_db_initialized(db_path)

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

    conn = connect_db(db_path)
    try:
        with immediate_transaction(conn) as cur:
            existing_video = (
                cur.execute("SELECT * FROM videos WHERE youtube_video_id = ?", (pub_res.video_id,)).fetchone()
                if pub_res.video_id
                else None
            )

            if local_playlist_id is not None:
                pl_row = cur.execute(
                    "SELECT * FROM playlists WHERE playlist_id = ?", (local_playlist_id,)
                ).fetchone()
                if pl_row is None:
                    raise StateError(f"Playlist #{local_playlist_id} does not exist in playlists.")
                pl_dict = dict(pl_row)
            elif existing_video is not None:
                pl_dict = dict(
                    cur.execute(
                        "SELECT * FROM playlists WHERE playlist_id = ?", (existing_video["playlist_id"],)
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
                        "SELECT playlist_id FROM playlists WHERE youtube_playlist_id = ? AND playlist_id != ?",
                        (pub_res.playlist_id, resolved_local_pl_id),
                    ).fetchone()
                    if owner is not None:
                        raise StateError(
                            f"YouTube playlist '{pub_res.playlist_id}' is already linked to playlist_id={owner['playlist_id']}."
                        )
                    cur.execute(
                        "UPDATE playlists SET youtube_playlist_id = ?, updated_at = CURRENT_TIMESTAMP WHERE playlist_id = ?",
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
                WHERE bespoke_asset_path = ?
                  AND status NOT IN ('FAILED', 'SUPERSEDED')
                  AND (? IS NULL OR youtube_video_id IS NULL OR youtube_video_id != ?)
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
                    SET playlist_id = ?, pillar = ?, youtube_title = ?, summary = ?,
                        bespoke_asset_path = ?, tts_voice = ?, bgm_track = ?,
                        script_json = ?, research_sources_json = ?, video_url = ?,
                        scheduled_publish_at = ?, published_at = COALESCE(?, published_at),
                        duration_sec = ?, audio_language = ?, metadata_language = ?,
                        thumbnail_asset_path = COALESCE(?, thumbnail_asset_path),
                        video_asset_path = COALESCE(?, video_asset_path),
                        file_bytes = COALESCE(?, file_bytes),
                        kinocut_score = COALESCE(?, kinocut_score),
                        static_fraction = COALESCE(?, static_fraction),
                        tts_billed_chars = COALESCE(tts_billed_chars, ?), visual_direction_version = ?,
                        status = ?, updated_at = CURRENT_TIMESTAMP
                    WHERE video_id = ?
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
                        "DELETE FROM videos WHERE playlist_id = ? AND youtube_title = ? AND status = 'FAILED' AND youtube_video_id IS NULL",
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
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
                video_id = int(cur.lastrowid)

            if pub_res.video_id:
                dup_hist = cur.execute(
                    "SELECT 1 FROM publishing_history WHERE video_id = ? AND action = ? AND youtube_video_id = ?",
                    (video_id, pub_res.upload_status, pub_res.video_id),
                ).fetchone()
                if dup_hist is None:
                    cur.execute(
                        """
                        INSERT INTO publishing_history (
                            video_id, action, youtube_video_id, playlist_id, status, notes,
                            cdn_thumbnail_url, cdn_mae, cdn_dhash_distance, checks_json, details_json
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
    except sqlite3.IntegrityError as exc:
        raise StateError(f"SQLite integrity error while recording video: {exc}") from exc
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
    paths = resolve_paths(root, cfg)
    db_path = paths["db_file"]
    db_path.parent.mkdir(parents=True, exist_ok=True)
    paths["build_dir"].mkdir(parents=True, exist_ok=True)

    conn = connect_db(db_path)
    try:
        migrated = migrate_database_schema(conn)
        with immediate_transaction(conn) as cur:
            for statement in SCHEMA_SQL.strip().split(";"):
                stmt = statement.strip()
                if stmt:
                    cur.execute(stmt)
        user_version = int(conn.execute("PRAGMA user_version").fetchone()[0])
    finally:
        conn.close()

    return {
        "status": "ok",
        "action": "init",
        "db_file": str(db_path),
        "schema_version": user_version,
        "migrated": migrated,
        "tables": ["playlists", "videos", "publishing_history", "audio_ledger"],
    }


def cmd_context(root: Path, cfg: dict[str, Any]) -> dict[str, Any]:
    paths = resolve_paths(root, cfg)
    db_path = paths["db_file"]
    if not db_path.is_file():
        raise StateError(f"Database not found at {db_path}. Run scripts/db_manager.py --init first.")

    history_limit = min(int((cfg.get("playlists") or {}).get("history_window", 40)), 40)
    assets_dir = paths["assets_dir"]
    pillars = cfg["channel"]["pillars"]
    policy = get_language_policy(cfg)

    conn = connect_db(db_path, readonly=True)
    try:
        if conn.execute("PRAGMA user_version").fetchone()[0] != SCHEMA_VERSION or _needs_v5_migration(conn):
            raise StateError("Channel context requires Schema v5. Run scripts/db_manager.py --init first.")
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
                    "SELECT COUNT(*) FROM videos WHERE playlist_id = ? AND status NOT IN ('FAILED', 'SUPERSEDED')",
                    (pid,),
                ).fetchone()[0]
            )
            recent_rows = conn.execute(
                """
                SELECT youtube_title
                FROM videos
                WHERE playlist_id = ? AND status NOT IN ('FAILED', 'SUPERSEDED')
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
            LIMIT ?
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
    """Optional helper to insert a pure-English ACTIVE playlist into SQLite."""
    paths = resolve_paths(root, cfg)
    db_path = paths["db_file"]
    ensure_db_initialized(db_path)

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

    conn = connect_db(db_path)
    try:
        with immediate_transaction(conn) as cur:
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
    except sqlite3.IntegrityError as exc:
        raise StateError(f"SQLite integrity error while creating playlist: {exc}") from exc
    finally:
        conn.close()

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
    return record_published_video(root, cfg)


def cmd_relocate_artifacts(root: Path, cfg: dict[str, Any], manifest_path: Path) -> dict[str, Any]:
    """Apply verified local archive paths to published records in one transaction."""
    root = root.resolve()
    archive = (root / "archives").resolve()
    manifest = load_json_file(manifest_path, "artifact relocations")
    if not isinstance(manifest, dict) or not manifest:
        raise StateError("Artifact relocations must be a non-empty object keyed by YouTube video ID.")
    db_path = resolve_paths(root, cfg)["db_file"]
    ensure_db_initialized(db_path)
    conn = connect_db(db_path)
    changed = 0
    try:
        with immediate_transaction(conn) as cur:
            for youtube_id, entry in manifest.items():
                row = cur.execute(
                    "SELECT * FROM videos WHERE youtube_video_id = ? AND status IN ('PUBLISHED', 'PRIVATE_REVIEW')",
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
                        "UPDATE videos SET video_asset_path = ?, thumbnail_asset_path = ? WHERE video_id = ?",
                        (video, thumb, row["video_id"]),
                    )
                    changed += 1
    finally:
        conn.close()
    return {"status": "ok", "action": "relocate_artifacts", "records_checked": len(manifest), "records_changed": changed}


def cmd_repair(root: Path, cfg: dict[str, Any]) -> dict[str, Any]:
    """Migrate if needed, repair Schema v5 consistency, and verify FK + SQLite integrity."""
    paths = resolve_paths(root, cfg)
    db_path = paths["db_file"]
    if not db_path.is_file():
        raise StateError(
            f"Database file not found at {db_path}. Run 'python scripts/db_manager.py --init' first."
        )

    conn = connect_db(db_path)
    try:
        migrated = migrate_database_schema(conn)
        heal_stats = heal_and_backfill_v5_db(conn, root=root)
        fk_violations = conn.execute("PRAGMA foreign_key_check").fetchall()
        integrity = conn.execute("PRAGMA integrity_check").fetchone()[0]
        user_version = int(conn.execute("PRAGMA user_version").fetchone()[0])
    finally:
        conn.close()

    if integrity != "ok" or fk_violations:
        raise StateError(f"Database integrity check failed after repair: integrity={integrity}, fk={len(fk_violations)}")

    return {
        "status": "ok",
        "action": "repair",
        "schema_version": user_version,
        "migrated": migrated,
        "integrity": integrity,
        **heal_stats,
    }
