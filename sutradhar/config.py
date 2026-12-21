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
    "topics": {
        "weights": {"hook": 3, "curiosity": 3, "originality": 2, "accuracy": 2, "visual": 2},
        "min_accuracy": 3,
        "recent_window": 6,
        "same_source": 0.5,
        "same_lead": 0.75,
    },
    "claims": {"ttl_hours": 48},
    "run": {"max_repairs": 3, "min_free_gb": 5},
    "voice": {"usage_max_age_minutes": 60, "margin": 1.2, "default_chars_per_video": 900},
    "story": {"max_hook_s": 3.0, "min_turn_share": 0.35, "max_turn_share": 0.85, "max_tail_s": 3.0},
    "script": {
        "max_segment_aksharas": 140,
        "min_devanagari_share": 0.85,
        "min_hooks": 3,
        "target_aksharas_per_second": 6.0,
        "max_speech_share": 0.92,
        "cliche_openings": [
            "एक बार की बात है",
            "बहुत समय पहले",
            "बहुत पुरानी बात है",
            "एक समय की बात है",
            "प्राचीन काल में",
            "आज हम बात करेंगे",
            "नमस्ते दोस्तों",
            "once upon a time",
            "long ago",
            "in ancient times",
            "in this video",
            "welcome back",
        ],
    },
    "research": {"min_sources": 2, "min_quote_chars": 40},
    "story_edit": {
        "min_note_chars": 20,
        "questions": {
            "hook": "Does the opening give this audience a reason to keep watching, through words, action or sound?",
            "curiosity_gap": "Does the opening make the viewer need to see what happens next?",
            "names": "Is every person, place and word a newcomer may not know made clear the first time it is heard?",
            "followable": "Can a newcomer follow the story, including what the picture or sound will convey?",
            "spoken_naturalness": "Do the Hindi words and dialogue sound effortless when spoken aloud?",
            "show_over_tell": "Are emotions, actions and turns shown in picture and sound rather than over-explained?",
            "turns": "Do the changes in action, feeling or understanding make sense to the viewer?",
            "one_incident": "Is it one incident told whole (beginning, middle, end) without rushing to fit the length?",
            "who_speaks": "Is it always clear who is speaking?",
            "ending": "Does the ending resolve the story through words, image or sound?",
            "earned_payoff": "Does the climax resolve the opening question and leave the viewer satisfied?",
        },
    },
    "elevenlabs": {
        "model_id": "eleven_v4",
        "voice_id": "uuyFQegRan8rpIQCGu9K",
        "voice_name": "Viraj",
        "credits_per_char": 0.4,
        "film_credit_budget": 1200,
        "output_format": "mp3_44100_128",
        "settings": {"stability": 0.55, "similarity_boost": 0.8, "style": 0.1, "use_speaker_boost": True},
        "seed": 20261211,
        "stitch": True,
        "commercial_tiers_only": True,
        "timeout_s": 120,
    },
    "voice_qa": {
        "max_lead_silence_s": 0.6,
        "max_tail_silence_s": 0.9,
        "max_peak_dbfs": -0.3,
        "fit_tolerance": 1.35,
        "retakes": 1,
    },
    "channel": {
        "made_for_kids": False,
        "category_id": "27",
        "audio_language": "hi",
        "metadata_language": "hi",
        "playlist": "Sutradhar: Kathayein",
        "playlist_description": "Hindi animated Shorts from the Indian epics, Puranas and Upanishads, every story told from its sources.",
        "create_playlist": True,
    },
    "release": {
        "title_max": 100,
        "title_min": 20,
        "description_max": 4800,
        "tags_max_chars": 450,
        "hashtags_min": 2,
        "hashtags_max": 5,
        "cover_max_bytes": 2_000_000,
        "max_devanagari_share_title": 0.5,
        "keyword_within": 40,
        "hook_max": 140,
        "title_options": 3,
        "pinned_comment_max": 500,
        "comment_max_likeness": 0.8,
        "read_min_note_chars": 20,
        "read_questions": {
            "for_the_viewer": (
                "Does every public word (title, description, tags, comment) speak to the viewer about the story, leaving out how the film "
                "was made, its tools and any note meant for us? (AI use is declared in YouTube's own setting, not in the text.)"
            ),
            "natural": "Does it read as someone who loves these stories would write it, in natural Hinglish, not as a template?",
            "honest": "Does it promise only what the film shows, and name its source as a viewer would trust it?",
            "found": "Would someone looking for this story find it from the words a viewer would actually search?",
            "comment": "Does the comment ask something only this story raises, that a viewer would want to answer?",
        },
    },
    "thumbnail": {
        "options": 3,
        "headline_max_words": 4,
        "headline_max_chars": 28,
        "eyebrow_max_chars": 28,
        "kicker_max_chars": 28,
        "max_devanagari_share": 0.25,
        "min_option_gap": 1.0,
        "min_text_share_portrait": 0.05,
        "min_contrast": 4.5,
        "min_subject_height": 0.33,
    },
    "caption_style": {
        "style": "backgroundless_word_sync",
        "max_phrase_aksharas": 21,
        "max_line_aksharas": 15,
        "bottom_y": 1506,
        "font": "Noto Sans Devanagari",
    },
    "publish": {
        "lead_minutes": 90,
        "processing_wait_minutes": 20,
        "chunk_mb": 8,
        "thumbnail": True,
        "captions": True,
        "captions_name": "Hindi",
        "max_retries": 5,
    },
    "film": {
        "shot_s": [1.8, 4.5],
        "max_shot_s": 9.0,
        "max_transition_share": 0.45,
        "storyboard_at": 0.6,
        "cast": {"likeness": 0.75, "head": 0.84, "same": 0.97},
        "reference": {
            "motion_median": [1.6, 2.57],
            "motion_tolerance": 0.8,
            "still_share": [0.149, 0.294],
            "still_tolerance": 1.3,
            "max_walled_share": 0.08,
        },
    },
    "sound": {"max_fall_db_per_s": 90.0, "min_voice_over_bed_db": 3.0, "buried_share": 0.4, "rooms": {}},
    "git": {"branch": "main"},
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
