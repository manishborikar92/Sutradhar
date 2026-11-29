-- Sutradhar Production Database Schema
-- Version: 5.0.0 (Playlist-First Video Model, Crash-Safe Upload Checkpoints & Audio Ledger Linkage)

PRAGMA foreign_keys = ON;
PRAGMA user_version = 5;

CREATE TABLE IF NOT EXISTS playlists (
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

CREATE TABLE IF NOT EXISTS videos (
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

CREATE TABLE IF NOT EXISTS publishing_history (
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

CREATE TABLE IF NOT EXISTS audio_ledger (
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

CREATE INDEX IF NOT EXISTS idx_videos_playlist_id
    ON videos (playlist_id);

CREATE INDEX IF NOT EXISTS idx_videos_status_id
    ON videos (status, video_id DESC);

CREATE INDEX IF NOT EXISTS idx_publishing_history_video_id
    ON publishing_history (video_id, created_at);

CREATE INDEX IF NOT EXISTS idx_publishing_history_yt_id
    ON publishing_history (youtube_video_id);

CREATE INDEX IF NOT EXISTS idx_audio_ledger_video_id
    ON audio_ledger (video_id, scene_index);

CREATE INDEX IF NOT EXISTS idx_audio_ledger_sha256
    ON audio_ledger (sha256_key);
