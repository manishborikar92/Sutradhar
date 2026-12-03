"""Lean composition runtime mounter, caption builder, and audio-mix binder for Sutradhar."""

from __future__ import annotations

import json
import re
import shutil
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional

import yaml

from sutradhar.audio.caption_builder import build_caption_cues, write_captions_data_js
from sutradhar.audio.sound_mixer import DEFAULT_CUT_CREST_OFFSET_SEC, mix_episode_audio
from sutradhar.audio.whisper_aligner import norm_indic_token, write_text_atomic
from sutradhar.config import load_config, resolve_build_paths
from sutradhar.models import AUDIO_MANIFEST_VERSION, EpisodePlan, EpisodePlanV2

CANVAS_WIDTH = 1080
CANVAS_HEIGHT = 1920
GROUND_TOLERANCE_PX = 6.0
CAPTION_SAFE_BOTTOM_MAX = 1395
CAPTION_SAFE_RIGHT_MAX = 888
CAPTION_CENTER_TOLERANCE_PX = 2.0
SHORTS_PILL_MIN_X = 48
SHORTS_PILL_MAX_X = 888
SHORTS_PILL_MIN_Y = 288
SHORTS_PILL_MAX_Y = 1248

GENERATED_SHELL_MARKER = '<meta name="sutradhar-shell" content="generated">'
_SPLIT_COMPOUND_RE = re.compile(r"[—–\-/]+")


class CompositionError(RuntimeError):
    """Raised when episode composition inputs, runtime bundle, or audio parity fail validation."""


@dataclass
class CompiledComposition:
    """Result returned after mounting a HyperFrames composition + audio/caption bundle."""

    output_dir: Path
    index_html: Path
    captions_html: Path
    captions_data_js: Path
    master_wav: Optional[Path]
    compiled_metadata_json: Path
    duration_sec: float
    scene_count: int
    episode_runtime: dict[str, Any]
    audio_mix_report: dict[str, Any] = field(default_factory=dict)


def resolve_v2_episode_inputs(root: Path, cfg: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
    """Load EpisodePlanV2 dict and build/audio/audio_manifest.json via BuildPaths."""
    build_paths = resolve_build_paths(root, cfg)
    plan_path = build_paths.plan_json
    if not plan_path.is_file():
        raise CompositionError(f"Missing v2 episode_plan.json at '{plan_path}'.")
    plan_data = json.loads(plan_path.read_text(encoding="utf-8"))

    audio_manifest_path = build_paths.audio_manifest
    if not audio_manifest_path.is_file():
        raise CompositionError(
            f"Missing audio_manifest.json at '{audio_manifest_path}'. Run scripts/build_audio.py first."
        )
    audio_manifest = json.loads(audio_manifest_path.read_text(encoding="utf-8"))
    return plan_data, audio_manifest


def load_core_assets(root: Path) -> dict[str, Any]:
    """Verify assets/manifest.yaml, templates/core/*, and standalone SVG/JS props."""
    manifest_path = root / "assets" / "manifest.yaml"
    if not manifest_path.is_file():
        raise CompositionError(f"Asset manifest not found: {manifest_path}")
    manifest = yaml.safe_load(manifest_path.read_text(encoding="utf-8"))
    if not isinstance(manifest, dict):
        raise CompositionError("assets/manifest.yaml must be a mapping")
    schema_version = str(manifest.get("schema_version", ""))
    if not schema_version.startswith("2."):
        raise CompositionError(
            f"Unsupported assets/manifest.yaml schema_version={schema_version!r} (expected 2.x)"
        )

    runtime_cfg = manifest.get("runtime") or {}
    for key in ("shell_template", "stylesheet", "captions_template", "thumbnail_template"):
        rel = runtime_cfg.get(key)
        if not rel or not (root / rel).is_file():
            raise CompositionError(f"Missing required runtime asset for {key}: {rel!r}")
    for mod in runtime_cfg.get("modules") or []:
        if not (root / mod).is_file():
            raise CompositionError(f"Missing required runtime JS module: {mod}")

    props_dir = root / str(manifest.get("props_dir") or "assets/props")
    prop_files = (
        sorted(p.name for p in props_dir.iterdir() if p.is_file() and p.suffix.lower() in {".svg", ".js"})
        if props_dir.is_dir()
        else []
    )
    return {
        "manifest": manifest,
        "runtime": runtime_cfg,
        "props_dir": props_dir,
        "props": prop_files,
    }


def _coerce_episode_plan(plan: EpisodePlanV2 | EpisodePlan | dict[str, Any]) -> EpisodePlanV2:
    if isinstance(plan, (EpisodePlanV2, EpisodePlan)):
        data = plan.model_dump()
    elif isinstance(plan, dict):
        data = dict(plan)
    else:
        raise CompositionError(f"Unsupported episode_plan type: {type(plan).__name__}")
    try:
        return EpisodePlanV2.model_validate(data)
    except Exception as exc:
        raise CompositionError(f"EpisodePlan validation failed: {exc}") from exc


def _load_audio_manifest(audio_manifest: dict[str, Any] | Path) -> dict[str, Any]:
    if isinstance(audio_manifest, Path):
        if not audio_manifest.is_file():
            raise CompositionError(f"Audio manifest file not found: {audio_manifest}")
        try:
            data = json.loads(audio_manifest.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            raise CompositionError(f"Invalid audio manifest JSON {audio_manifest}: {exc}") from exc
    elif isinstance(audio_manifest, dict):
        data = dict(audio_manifest)
    else:
        raise CompositionError(f"Unsupported audio_manifest type: {type(audio_manifest).__name__}")
    if not isinstance(data.get("scenes"), list) or not data["scenes"]:
        raise CompositionError("audio_manifest must contain a non-empty 'scenes' list")
    return data


def _load_or_build_captions(
    captions: list[dict[str, Any]] | Path | None,
    audio_manifest: dict[str, Any],
    plan: EpisodePlanV2,
    total_duration: float,
    *,
    chunk_max_words: int = 4,
) -> list[dict[str, Any]]:
    if isinstance(captions, Path):
        if not captions.is_file():
            raise CompositionError(f"Captions file not found: {captions}")
        raw = captions.read_text(encoding="utf-8").strip()
        raw = re.sub(r"^(?:window\.)?CAPTIONS_DATA\s*=\s*", "", raw, count=1)
        if raw.endswith(";"):
            raw = raw[:-1].strip()
        parsed = json.loads(raw)
        if not isinstance(parsed, list):
            raise CompositionError(f"Captions data must be a JSON list: {captions}")
        cues = parsed
    elif isinstance(captions, list):
        cues = list(captions)
    elif captions is None:
        story_kws = [sc.emphasis_word for sc in plan.scenes if sc.emphasis_word]
        cues = build_caption_cues(
            audio_manifest["scenes"],
            total_duration,
            story_keywords=story_kws,
            chunk_max_words=chunk_max_words,
        )
    else:
        raise CompositionError(f"Unsupported captions type: {type(captions).__name__}")

    if not cues:
        raise CompositionError("Compiled composition requires non-empty caption cues")

    normalized: list[dict[str, Any]] = []
    for cue in cues:
        words_norm = []
        for w in cue.get("words") or []:
            tok = str(w.get("word") if w.get("word") is not None else w.get("text", "")).strip()
            if not tok:
                continue
            words_norm.append(
                {
                    "text": tok,
                    "word": tok,
                    "start": float(w.get("start", cue.get("start", 0.0))),
                    "end": float(w.get("end", cue.get("end", 0.0))),
                    "kw": bool(w.get("kw", False)),
                }
            )
        if words_norm:
            normalized.append(
                {
                    "start": float(cue.get("start", words_norm[0]["start"])),
                    "end": float(cue.get("end", words_norm[-1]["end"])),
                    "words": words_norm,
                }
            )
    if not normalized:
        raise CompositionError("No valid caption words remain after normalization")
    return normalized


def _word_matches_cue(word_text: str, cue_norm: str) -> bool:
    if not cue_norm:
        return False
    w_norm = norm_indic_token(word_text)
    if not w_norm:
        return False
    if w_norm == cue_norm:
        return True
    parts = [norm_indic_token(p) for p in _SPLIT_COMPOUND_RE.split(word_text)]
    if cue_norm in parts:
        return True
    return len(cue_norm) >= 3 and cue_norm in w_norm


def resolve_word_cue_time(
    audio_scenes: list[dict[str, Any]],
    word: str,
    *,
    segment_index: Optional[int] = None,
    occurrence: int = 1,
    offset_sec: float = 0.0,
    window: Optional[tuple[float, float]] = None,
    total_duration: Optional[float] = None,
) -> float:
    """Resolve a spoken word cue (with optional segment_index & 1-based occurrence) to global seconds."""
    cue_norm = norm_indic_token(word)
    if not cue_norm:
        raise CompositionError(f"Empty or punctuation-only cue_word={word!r} cannot be resolved.")

    candidates: list[dict[str, Any]] = []
    for idx, asc in enumerate(audio_scenes):
        sc_idx = int(asc.get("scene_index", idx + 1))
        if segment_index is not None and sc_idx != int(segment_index):
            continue
        seg_start = float(asc.get("start_sec", 0.0))
        for w in asc.get("words") or []:
            w_text = str(w.get("word") or w.get("text") or "")
            g_start = float(w.get("global_start", seg_start + float(w.get("start", 0.0))))
            if _word_matches_cue(w_text, cue_norm):
                candidates.append({"time": g_start, "word": w_text, "segment_index": sc_idx})

    if window is not None and segment_index is None:
        w0, w1 = window
        in_win = [c for c in candidates if (w0 - 0.15) <= c["time"] <= (w1 + 0.15)]
        if len(in_win) >= occurrence:
            chosen = in_win[occurrence - 1]
            t = max(0.0, chosen["time"] + float(offset_sec))
            return round(min(total_duration, t) if total_duration is not None else t, 4)

    if len(candidates) >= occurrence:
        chosen = candidates[occurrence - 1]
        t = max(0.0, chosen["time"] + float(offset_sec))
        return round(min(total_duration, t) if total_duration is not None else t, 4)

    seg_hint = f" in segment {segment_index}" if segment_index is not None else ""
    raise CompositionError(
        f"Word cue {word!r} (occurrence={occurrence}{seg_hint}) did not match any aligned word "
        f"in audio_manifest (found {len(candidates)} match(es))."
    )


def verify_plan_audio_parity(
    plan: EpisodePlanV2,
    audio_manifest: dict[str, Any],
) -> tuple[EpisodePlanV2, float]:
    """Fail closed on any mismatch between EpisodePlan segments and audio manifest."""
    audio_scenes = audio_manifest["scenes"]
    if len(plan.scenes) != len(audio_scenes):
        raise CompositionError(
            f"NarrationSegment count mismatch: episode_plan has {len(plan.scenes)}, "
            f"audio_manifest has {len(audio_scenes)}"
        )

    strict_prompt_check = str(audio_manifest.get("schema_version") or "") == AUDIO_MANIFEST_VERSION
    sum_dur = 0.0
    for idx, (psc, asc) in enumerate(zip(plan.scenes, audio_scenes), start=1):
        asc_idx = asc.get("scene_index")
        if asc_idx is not None and int(asc_idx) != psc.scene_index:
            raise CompositionError(
                f"NarrationSegment index mismatch at position {idx}: plan={psc.scene_index}, audio={asc_idx}"
            )
        if strict_prompt_check:
            recorded_prompt = asc.get("tts_text_applied")
            if recorded_prompt is not None and recorded_prompt != psc.narration_text:
                raise CompositionError(
                    f"Segment {psc.scene_index} authored TTS prompt mismatch between "
                    "episode_plan.json and audio_manifest.json."
                )
            recorded_chars = asc.get("billed_chars")
            if recorded_chars is not None and int(recorded_chars) != len(psc.narration_text):
                raise CompositionError(
                    f"Segment {psc.scene_index} billed char count mismatch: "
                    f"episode_plan={len(psc.narration_text)}, audio_manifest={recorded_chars}"
                )
        seg_dur = float(asc.get("duration_sec") or (float(asc.get("end_sec", 0.0)) - float(asc.get("start_sec", 0.0))))
        if seg_dur <= 0.0:
            raise CompositionError(f"Audio segment {idx} has non-positive duration ({seg_dur})")
        sum_dur += seg_dur

    total_duration = float(
        audio_manifest.get("total_duration_sec")
        or (audio_manifest.get("audio") or {}).get("total_duration_sec")
        or sum_dur
    )
    if total_duration <= 0.0:
        raise CompositionError(f"Total audio duration must be > 0, got {total_duration}")
    if abs(total_duration - sum_dur) > 0.15:
        raise CompositionError(
            f"Audio total_duration_sec ({total_duration:.3f}s) diverges from segment sum ({sum_dur:.3f}s)"
        )
    return plan, total_duration


def _build_episode_mixer_cues(
    plan: EpisodePlanV2,
    audio_scenes: list[dict[str, Any]],
    total_duration: float,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    bgm_cues: list[dict[str, Any]] = []
    if plan.bgm_cues:
        for bc in plan.bgm_cues:
            st = float(bc.start_sec) if bc.start_sec is not None else 0.0
            if bc.start_cue is not None:
                st = resolve_word_cue_time(
                    audio_scenes,
                    bc.start_cue.word,
                    segment_index=bc.start_cue.segment_index,
                    occurrence=bc.start_cue.occurrence,
                    offset_sec=bc.start_cue.offset_sec,
                    total_duration=total_duration,
                )
            bgm_cues.append(
                {
                    "track": bc.track or plan.bgm_track,
                    "mood": bc.mood,
                    "start_sec": round(max(0.0, st), 4),
                    "end_sec": bc.end_sec,
                    "gain_offset_db": bc.gain_offset_db,
                }
            )
    else:
        bgm_cues = [
            {
                "track": plan.bgm_track,
                "start_sec": 0.0,
                "end_sec": round(total_duration, 4),
                "gain_offset_db": 0.0,
            }
        ]

    sfx_events: list[dict[str, Any]] = []
    for evt in plan.sfx_events:
        if evt.cue_word:
            ts = resolve_word_cue_time(
                audio_scenes,
                evt.cue_word,
                segment_index=evt.segment_index,
                occurrence=evt.occurrence,
                offset_sec=evt.offset_sec,
                total_duration=total_duration,
            )
        elif evt.timestamp is not None:
            ts = float(evt.timestamp)
        elif evt.segment_index is not None and 1 <= evt.segment_index <= len(audio_scenes):
            ts = float(audio_scenes[evt.segment_index - 1].get("start_sec", 0.0)) + float(evt.offset_sec)
        else:
            ts = float(evt.offset_sec)
        sfx_events.append(
            {
                "sfx": evt.sfx,
                "timestamp": round(max(0.0, ts), 4),
                "gain_db": float(evt.gain_db),
                "source": "plan_sfx",
            }
        )

    for idx, (psc, asc) in enumerate(zip(plan.scenes, audio_scenes)):
        st = float(asc.get("start_sec", 0.0))
        dur = float(asc.get("end_sec", st)) - st
        seg_trans = getattr(psc, "transition_sfx", None)
        if seg_trans:
            sfx_events.append(
                {
                    "sfx": str(seg_trans),
                    "timestamp": round(st + (DEFAULT_CUT_CREST_OFFSET_SEC if idx > 0 else 0.05), 4),
                    "gain_db": -2.0,
                    "source": "transition",
                }
            )
        seg_cue = getattr(psc, "sfx_cue", None)
        if seg_cue:
            cue_word = getattr(psc, "sfx_cue_word", None)
            if cue_word:
                t_cue = resolve_word_cue_time(
                    audio_scenes,
                    str(cue_word),
                    segment_index=psc.scene_index,
                    total_duration=total_duration,
                )
            else:
                t_cue = st + min(0.45, max(0.20, dur * 0.25)) if seg_trans else (
                    st + (DEFAULT_CUT_CREST_OFFSET_SEC if idx > 0 else 0.05)
                )
            sfx_events.append(
                {
                    "sfx": str(seg_cue),
                    "timestamp": round(t_cue, 4),
                    "gain_db": -2.0,
                    "source": f"segment_cue:{psc.scene_index}",
                }
            )

    return bgm_cues, sfx_events


def mount_composition_runtime(root: Path, output_dir: Path, core_assets: dict[str, Any]) -> None:
    """Mount shared core runtime, fonts, gsap, and props without overwriting custom episode files."""
    for stale_name in ("engine.js", "gsap.min.js", "world.js"):
        stale_file = output_dir / stale_name
        if stale_file.is_file():
            stale_file.unlink(missing_ok=True)
    for reset_sub in ("runtime", "captions"):
        sub_path = output_dir / reset_sub
        if sub_path.is_dir():
            shutil.rmtree(sub_path)

    for sub in ("fonts", "lib", "runtime", "captions", "audio", "props"):
        (output_dir / sub).mkdir(parents=True, exist_ok=True)

    shutil.copytree(root / "assets" / "fonts", output_dir / "fonts", dirs_exist_ok=True)
    gsap_src = root / "assets" / "js" / "gsap.min.js"
    if not gsap_src.is_file():
        raise CompositionError(f"Missing gsap.min.js runtime dependency: {gsap_src}")
    shutil.copy2(gsap_src, output_dir / "lib" / "gsap.min.js")

    for mod_rel in core_assets["runtime"].get("modules") or []:
        mod_src = root / mod_rel
        shutil.copy2(mod_src, output_dir / "runtime" / mod_src.name)

    for unwanted in output_dir.rglob("three.module.min.js"):
        unwanted.unlink(missing_ok=True)

    props_dir = core_assets.get("props_dir")
    if isinstance(props_dir, Path) and props_dir.is_dir():
        for prop_file in props_dir.iterdir():
            if prop_file.is_file() and prop_file.suffix.lower() in {".svg", ".js"}:
                shutil.copy2(prop_file, output_dir / "props" / prop_file.name)

    styles_target = output_dir / "styles.css"
    if not styles_target.is_file():
        shutil.copy2(root / core_assets["runtime"]["stylesheet"], styles_target)


def _starter_episode_js(duration_sec: float) -> str:
    dur = round(max(1.0, float(duration_sec)), 4)
    return f"""import {{ createAtmosphericPools, drawCosmicGrid, drawMotes, drawSky, drawStars }} from "./runtime/canvas_primitives.js";
import {{ CANVAS_HEIGHT, CANVAS_WIDTH, clamp01, mountDeterministicRuntime, parseHexColor }} from "./runtime/seek_runtime.js";

const DURATION = {dur};
const canvas = document.getElementById("world-canvas");
const ctx = canvas.getContext("2d");
const pools = createAtmosphericPools(701);

function renderAt(t) {{
  const progress = clamp01(t / DURATION);
  drawSky(ctx, parseHexColor("#060A1E"), parseHexColor("#13244D"), parseHexColor("#1B365D"), CANVAS_WIDTH, CANVAS_HEIGHT);
  drawStars(ctx, pools.stars, t, 0.85, () => 0, () => 0);
  drawCosmicGrid(ctx, t, "#7AE6FF", 0.16, 1142);

  const cx = CANVAS_WIDTH * 0.5 + Math.sin(progress * Math.PI * 2) * 28;
  const cy = 760 + Math.cos(progress * Math.PI * 2) * 18;
  const pulse = 1.0 + 0.08 * Math.sin(t * 2.4);
  const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 240 * pulse);
  grad.addColorStop(0, "rgba(255, 224, 130, 0.92)");
  grad.addColorStop(0.5, "rgba(246, 178, 70, 0.34)");
  grad.addColorStop(1, "rgba(246, 178, 70, 0.0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 240 * pulse, 0, Math.PI * 2);
  ctx.fill();

  drawMotes(ctx, pools.motes, t, "#FFE4A3", 0.35, () => 0, () => 0);
}}

mountDeterministicRuntime({{ compositionId: "main", duration: DURATION, renderWorld: renderAt }});
"""


def compose_storyboard(
    root: Path,
    episode_plan: EpisodePlanV2 | EpisodePlan | dict[str, Any],
    *,
    audio_manifest: dict[str, Any] | Path,
    output_dir: Path | None = None,
    captions: list[dict[str, Any]] | Path | None = None,
    mix_audio: bool = True,
    master_wav_path: Path | None = None,
    cfg: dict[str, Any] | None = None,
) -> CompiledComposition:
    """Mount core HyperFrames runtime, captions, audio mix, and starter shell if absent."""
    from jinja2 import Environment, FileSystemLoader

    root = Path(root).resolve()
    resolved_cfg = cfg if cfg is not None else (load_config(root) if (root / "config.yaml").is_file() else {})
    captions_cfg = (resolved_cfg or {}).get("captions") or {}
    max_window_words = int(captions_cfg.get("window_words", 4))

    core_assets = load_core_assets(root)
    plan = _coerce_episode_plan(episode_plan)
    a_manifest = _load_audio_manifest(audio_manifest)
    plan, total_duration = verify_plan_audio_parity(plan, a_manifest)
    audio_scenes = a_manifest["scenes"]

    build_paths = resolve_build_paths(root, resolved_cfg)
    target_dir = (output_dir or build_paths.composition_dir).resolve()
    target_dir.mkdir(parents=True, exist_ok=True)

    cues = _load_or_build_captions(
        captions,
        a_manifest,
        plan,
        total_duration,
        chunk_max_words=max_window_words,
    )

    mount_composition_runtime(root, target_dir, core_assets)
    captions_js_path = target_dir / "captions" / "captions_data.js"
    write_captions_data_js(cues, captions_js_path)

    cap_tpl = root / core_assets["runtime"]["captions_template"]
    cap_env = Environment(loader=FileSystemLoader(str(cap_tpl.parent)))
    captions_html_path = target_dir / "captions" / "captions.html"
    captions_rendered = cap_env.get_template(cap_tpl.name).render(
        fonts_css="../fonts/fonts.css",
        gsap_src="../lib/gsap.min.js",
        captions_data_js="captions_data.js",
        duration_sec=round(total_duration, 4),
        max_window_words=max_window_words,
    )
    write_text_atomic(captions_html_path, captions_rendered)

    flat_bgm_cues, flat_sfx_events = _build_episode_mixer_cues(plan, audio_scenes, total_duration)

    audio_out_path: Optional[Path] = target_dir / "audio" / "master_mix.wav"
    audio_mix_report: dict[str, Any] = {}
    if master_wav_path is not None:
        src_wav = Path(master_wav_path)
        if not src_wav.is_file():
            raise CompositionError(f"Provided master_wav_path not found: {src_wav}")
        if src_wav.resolve() != audio_out_path.resolve():
            shutil.copy2(src_wav, audio_out_path)
    elif mix_audio:
        narration_ref = (
            (a_manifest.get("audio") or {}).get("narration_wav_path")
            or (a_manifest.get("audio") or {}).get("narration_full_path")
            or a_manifest.get("narration_wav_path")
            or a_manifest.get("narration_full_path")
        )
        narration_path = Path(narration_ref) if narration_ref else None
        if narration_path is not None and not narration_path.is_absolute():
            narration_path = root / narration_path
        if narration_path is None or not narration_path.is_file():
            raise CompositionError(f"Cannot mix episode audio: narration WAV not found ({narration_ref!r})")
        mixer_manifest = {
            "bgm_track": plan.bgm_track,
            "audio": {
                "total_duration_sec": total_duration,
                "narration_wav_path": str(narration_path),
            },
            "bgm_cues": flat_bgm_cues,
            "sfx_events": flat_sfx_events,
            "scenes": audio_scenes,
        }
        audio_mix_report = mix_episode_audio(
            root,
            mixer_manifest,
            resolved_cfg,
            narration_path=narration_path,
            output_wav_path=audio_out_path,
            use_cache=True,
        )
    else:
        audio_out_path = None

    episode_js_path = target_dir / "episode.js"
    if not episode_js_path.is_file():
        write_text_atomic(episode_js_path, _starter_episode_js(total_duration))

    index_html_path = target_dir / "index.html"
    should_render_shell = (not index_html_path.is_file()) or (GENERATED_SHELL_MARKER in index_html_path.read_text(encoding="utf-8")[:600])
    if should_render_shell:
        shell_tpl = root / core_assets["runtime"]["shell_template"]
        rt_env = Environment(loader=FileSystemLoader(str(shell_tpl.parent)))
        index_rendered = rt_env.get_template(shell_tpl.name).render(
            generated_shell=True,
            title=plan.youtube_title,
            fonts_css="fonts/fonts.css",
            styles_css="styles.css",
            gsap_src="lib/gsap.min.js",
            captions_data_js="captions/captions_data.js",
            captions_src="captions/captions.html",
            audio_src="audio/master_mix.wav" if audio_out_path is not None else "",
            include_captions=True,
            duration_sec=round(total_duration, 4),
            episode_script="./episode.js",
        )
        write_text_atomic(index_html_path, index_rendered)

    runtime_scenes = [
        {
            "scene_index": int(asc.get("scene_index", idx)),
            "s0": round(float(asc.get("start_sec", 0.0)), 4),
            "s1": round(float(asc.get("end_sec", 0.0)), 4),
            "speaker_role": getattr(psc, "speaker_role", asc.get("speaker_role", "narrator")),
        }
        for idx, (psc, asc) in enumerate(zip(plan.scenes, audio_scenes), start=1)
    ]

    episode_runtime = {
        "visual_direction_version": plan.visual_direction_version,
        "duration_sec": round(total_duration, 4),
        "enable_contextual_pills": False,
        "scenes": runtime_scenes,
    }

    audio_alignment_scenes: list[dict[str, Any]] = []
    ratios: list[float] = []
    for asc in audio_scenes:
        ratio_raw = asc.get("alignment_match_ratio")
        ratio_val = round(float(ratio_raw), 4) if ratio_raw is not None else None
        if ratio_val is not None:
            ratios.append(ratio_val)
        audio_alignment_scenes.append(
            {
                "scene_index": asc.get("scene_index"),
                "alignment_match_ratio": ratio_val,
            }
        )
    audio_alignment = {
        "available": len(ratios) > 0,
        "scene_count": len(audio_alignment_scenes),
        "avg_match_ratio": round(sum(ratios) / len(ratios), 4) if ratios else None,
        "min_match_ratio": round(min(ratios), 4) if ratios else None,
        "whisper_model_loaded": a_manifest.get("whisper_model_loaded")
        or (a_manifest.get("audio") or {}).get("whisper_model_loaded"),
        "per_scene": audio_alignment_scenes,
    }

    compiled_meta = {
        "schema_version": "3.0.0",
        "runtime_version": plan.visual_direction_version,
        "episode_title": plan.youtube_title,
        "playlist_id": plan.playlist.playlist_id,
        "duration_sec": round(total_duration, 4),
        "narration_segment_count": len(plan.scenes),
        "scene_count": len(runtime_scenes),
        "captions_count": len(cues),
        "audio_mix_report": audio_mix_report,
        "audio_alignment": audio_alignment,
        "mixer_schedule": {
            "bgm_cues": flat_bgm_cues,
            "sfx_events": flat_sfx_events,
        },
        "episode_runtime": episode_runtime,
    }
    compiled_meta_path = target_dir / "storyboard_compiled.json"
    write_text_atomic(compiled_meta_path, json.dumps(compiled_meta, indent=2, ensure_ascii=False))

    return CompiledComposition(
        output_dir=target_dir,
        index_html=index_html_path,
        captions_html=captions_html_path,
        captions_data_js=captions_js_path,
        master_wav=audio_out_path,
        compiled_metadata_json=compiled_meta_path,
        duration_sec=round(total_duration, 4),
        scene_count=len(runtime_scenes),
        episode_runtime=episode_runtime,
        audio_mix_report=audio_mix_report,
    )
