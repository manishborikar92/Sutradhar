"""Every gate check in one of three groups.

    hard     a technical limit or a channel choice that holds for every film the same way
             (rendering faults, sound levels, no words in a wordless film, sourced facts, no
             story made twice). No film departs from one.
    default  a good-practice habit (how often to cut, how long a take is, how many framings,
             where the turn falls ...). A film with its own requirements (01_story/requirements.yaml)
             may depart from one with a story reason that a second agent accepted, recorded under
             `departures` by the default's name.
    film     a check the film's own requirements now decide, because the story model knows when
             it matters (two figures overlapping on purpose, a subject small or hidden because the
             story wants it so). For a film with a story model these checks still run and are
             reported, but they do not stop the film: its requirements say what must hold.

A check that is neither a default nor a film check is hard. A film with no story model (a
narrated film) keeps every check as it was.
"""

from __future__ import annotations

from dataclasses import dataclass

from ..gates.common import GateResult


@dataclass(frozen=True)
class Default:
    name: str  # what a departure names
    stage: str  # the gate
    check: str  # the check in that gate
    habit: str  # the habit, in plain words


DEFAULTS: tuple[Default, ...] = (
    # the story's shape
    Default("hook-early", "story", "hook_by_3s", "the premise shows in the first 3 seconds"),
    Default("turn-in-middle", "story", "turn_in_middle", "the turn falls between a third and most of the way through"),
    Default("beat-count", "story", "beat_count_fits_length", "about one beat every 2.5 to 9 seconds"),
    Default("emotional-curve", "story", "emotional_curve_varies", "the beats' intensity rises and falls"),
    Default("peak-after-turn", "story", "peak_after_turn", "the strongest beat comes at or after the turn"),
    Default("ending-echo", "story", "ending_echoes_opening", "the ending echoes the opening"),
    # the look and the band
    Default("palette-size", "bible", "palette_size", "3 to 8 colours"),
    Default("camera-grammar", "bible", "camera_grammar", "4 or more kinds of camera move listed"),
    Default("ensemble-size", "bible", "ensemble_size", "3 or more instruments"),
    # the camera
    Default("cut-budget", "shots", "cut_budget", "a few cuts a minute at most; the camera moves inside a take"),
    Default("take-length", "shots", "take_lengths", "a take lasts 3 seconds or more"),
    Default("framing-range", "shots", "framing_range", "the camera travels through 3 or more framings"),
    Default("close-shot", "shots", "has_close_shot", "a close framing somewhere"),
    Default("key-shot", "shots", "key_shots", "at least one key take"),
    Default("signature-shot", "shots", "signature_shot_exists", "the bible's signature shot is in the shot list"),
    Default("camera-speed", "picture", "camera_moves_smoothly", "the camera's speed, zoom, roll and acceleration stay gentle"),
    # the score
    Default("pace-varies", "timeline", "pace_varies", "a slow breath and a fast stretch"),
    Default("instrument-changes", "timeline", "sections_change_instruments", "3 or more sections with different instruments"),
    Default("silence-count", "timeline", "two_silences", "two or more held silences of 0.3 to 3 seconds"),
    Default("sound-bridges", "timeline", "two_sound_bridges", "two or more sounds that carry across a cut"),
    Default("event-sound", "sound", "every_event_has_a_sound", "every timeline event has its own sound"),
)

FILM: dict[tuple[str, str], str] = {
    ("picture", "no_character_overlap"): "whether figures may overlap (with depth, an overlap can be meant)",
    ("picture", "subject_big_enough_at_key_beats"): "how large the subject must be, and when",
    ("picture", "subject_visible_at_key_beats"): "when the subject must be clear of what is around it",
}

_BY_CHECK = {(d.stage, d.check): d for d in DEFAULTS}
_BY_NAME = {d.name: d for d in DEFAULTS}


def names() -> list[str]:
    return [d.name for d in DEFAULTS]


def default(name: str) -> Default | None:
    return _BY_NAME.get(name)


def group(stage: str, check: str) -> str:
    """hard, default or film."""
    if (stage, check) in _BY_CHECK:
        return "default"
    if (stage, check) in FILM:
        return "film"
    return "hard"


def apply(results: list[GateResult], req=None, *, model: bool = False) -> list[GateResult]:
    """Sort a film's gate results into the three groups, in place, and return them.

    With no story model nothing changes. With one, a failed film check is reported as decided by
    the film's own requirements, and a failed default the film departs from (an accepted
    departure in 01_story/requirements.yaml) is reported as a departure, with its reason. Every
    hard check, and every default the film does not depart from, stays as it was."""
    if not model:
        return results
    accepted = {d.default: d for d in (req.departures if req else []) if d.review == "accepted"}
    for g in results:
        for check, (ok, why) in list(g.checks.items()):
            if ok:
                continue
            if (g.stage, check) in FILM:
                g.checks[check] = (True, f"decided by the film's own requirements ({FILM[(g.stage, check)]}); measured: {why}")
            elif (d := _BY_CHECK.get((g.stage, check))) and d.name in accepted:
                dep = accepted[d.name]
                g.checks[check] = (True, f"departs from {d.name} ({d.habit}): {dep.why} [accepted by {dep.reviewer or 'the challenger'}]; measured: {why}")
    return results
