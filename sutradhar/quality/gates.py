"""Gates on the story model and the film's own requirements.

Both gates check logic and structure only. They hold no condition about any story: whatever
the film is, a belief must come from something the character noticed, a reaction must come
after its cause, a secret must not be noticed by those it is kept from, and every requirement
must serve the story and be checkable. What a particular film must get right is written in its
own requirements, by agents, from its own story model.
"""

from __future__ import annotations

from collections import Counter

from ..gates.common import GateResult
from .checks import EVENT_SPAN, calls, parse, span, validate
from .defaults import names
from .model import AUDIENCE, StoryModel
from .requirements import Requirements, questions

TILE_TOL = 0.05  # seconds of slack where moments meet and at the film's ends
EPS = 1e-6


def _ids_unique(m: StoryModel) -> list[str]:
    every = [x.id for xs in (m.entities, m.places, m.propositions, m.events, m.moments) for x in xs]
    return [i for i, n in Counter(every).items() if n > 1]


def gate_model(m: StoryModel, duration: float) -> GateResult:
    g = GateResult("model")
    dup = _ids_unique(m)
    g.add("ids_unique", not dup, f"used twice: {dup}")

    ents = {e.id for e in m.entities}
    minded = {e.id for e in m.entities if e.minded}
    places = {p.id for p in m.places}
    props = {p.id for p in m.propositions}
    events = {e.id for e in m.events}

    bad = []
    for e in m.entities:
        bad += [f"{e.id} believes unknown {p!r}" for p in e.believes if p not in props]
    for p in m.places:
        bad += [f"place {p.id} contains unknown {x!r}" for x in p.contains if x not in ents]
        bad += [f"place {p.id} is near unknown {x!r}" for x in p.near if x not in places]
    for ev in m.events:
        bad += [f"{ev.id}: doer {x!r} unknown" for x in ev.who if x not in ents]
        bad += [f"{ev.id}: noticed by unknown {n.who!r}" for n in ev.noticed_by if n.who not in minded and n.who != AUDIENCE]
        bad += [f"{ev.id}: secret from unknown {x!r}" for x in ev.secret_from if x not in minded and x != AUDIENCE]
        bad += [f"{ev.id}: unknown proposition {p!r}" for d in (ev.makes, ev.shows, ev.because) for p in d if p not in props]
        bad += [f"{ev.id}: state of unknown {x!r}" for x in ev.state if x not in ents]
        bad += [f"{ev.id}: shown to unknown {x!r}" for x in ev.shown_to if x not in minded and x != AUDIENCE]
        if ev.reacts_to and ev.reacts_to not in events:
            bad.append(f"{ev.id}: reacts to unknown event {ev.reacts_to!r}")
        if ev.where and ev.where not in places:
            bad.append(f"{ev.id}: unknown place {ev.where!r}")
    for mo in m.moments:
        if mo.where not in places:
            bad.append(f"moment {mo.id}: unknown place {mo.where!r}")
        bad += [f"moment {mo.id}: mind of {x!r}, which is not a character" for x in mo.minds if x not in minded]
        bad += [f"moment {mo.id}: {x} believes unknown {p!r}" for x, mi in mo.minds.items() for p in mi.believes if p not in props]
    bad += [f"audience: unknown {p!r}" for d in (m.audience_believes, m.audience_must_end_believing) for p in d if p not in props]
    g.add("references_resolve", not bad, "; ".join(bad[:12]))

    ms = sorted(m.moments, key=lambda x: x.t)
    gaps = []
    if ms:
        if ms[0].t > TILE_TOL:
            gaps.append(f"nothing before {ms[0].t}")
        if abs(ms[-1].end - duration) > TILE_TOL:
            gaps.append(f"last moment ends at {ms[-1].end}, film at {duration}")
        for a, b in zip(ms, ms[1:], strict=False):
            if abs(b.t - a.end) > TILE_TOL:
                gaps.append(f"{a.id} ends {a.end}, {b.id} starts {b.t}")
    g.add("moments_cover_film", bool(ms) and not gaps, "; ".join(gaps) or "no moments")
    late = [e.id for e in m.events if e.t > duration + TILE_TOL]
    g.add("events_inside_film", not late, f"after the film ends: {late}")

    leaks = [f"{ev.id} is secret from {x} but {x} notices it" for ev in m.events for x in ev.secret_from if m.noticed(x, ev.id)]
    g.add("secrets_kept", not leaks, "; ".join(leaks))

    early = []
    for ev in m.events:
        if not ev.reacts_to or ev.reacts_to not in events:
            continue
        cause = m.event(ev.reacts_to)
        if cause.t > ev.t:
            early.append(f"{ev.id} at {ev.t}s reacts to {cause.id}, which happens later at {cause.t}s")
        early += [f"{who} reacts in {ev.id} to {cause.id} without noticing it" for who in ev.who if not m.noticed(who, cause.id)]
    g.add("reactions_follow_what_was_noticed", not early, "; ".join(early))

    unmotivated = []
    for ev in m.events:
        for who in ev.who:
            if who not in minded:
                continue
            for p, want in ev.because.items():
                have = m.belief(who, p, ev.t - EPS)
                if have != want:
                    why = "has no belief about it" if have is None else f"believes it is {have}"
                    unmotivated.append(f"{who} acts in {ev.id} because {p} is {want}, but {why} by then")
    g.add("actions_follow_beliefs", not unmotivated, "; ".join(unmotivated))

    wrong = []
    for mo in m.moments:
        for who, mind in mo.minds.items():
            for p, want in mind.believes.items():
                have = m.belief(who, p, mo.end - EPS)
                if have != want:
                    why = "nothing they noticed told them" if have is None else f"what they noticed says {have}"
                    wrong.append(f"{mo.id}: {who} is said to believe {p} is {want}, but {why}")
    g.add("beliefs_come_from_what_was_noticed", not wrong, "; ".join(wrong))

    end = max(duration, ms[-1].end if ms else 0)
    unclear = [
        f"{p} should end {v}, audience ends {m.belief(AUDIENCE, p, end)}" for p, v in m.audience_must_end_believing.items() if m.belief(AUDIENCE, p, end) != v
    ]
    g.add("audience_ends_understanding", not unclear, "; ".join(unclear))

    present = set()
    for ev in m.events:
        present |= set(ev.who) | {n.who for n in ev.noticed_by}
    for mo in m.moments:
        present |= set(mo.minds)
    absent = sorted(x for x in minded if x not in present)
    g.add("every_character_takes_part", not absent, f"never act, notice or feel: {absent}")

    mindless = []
    for ev in m.events:
        mo = m.moment_at(ev.t)
        if mo is None:
            continue
        mindless += [f"{who} acts in {ev.id} during {mo.id} with no mind there" for who in ev.who if who in minded and who not in mo.minds]
    g.add("those_who_act_have_minds", not mindless, "; ".join(mindless[:10]))
    return g


def _served_events(m: StoryModel, req: Requirements) -> set[str]:
    out = set()
    for r in req.requirements:
        out |= set(r.serves)
    return out


def risky_events(m: StoryModel) -> dict[str, str]:
    """Events whose logic a film most easily gets wrong, each with why: kept secret from someone,
    showing someone something untrue, a reaction, or an action that rests on a belief."""
    out = {}
    for ev in m.events:
        why = []
        if ev.secret_from:
            why.append(f"kept from {', '.join(ev.secret_from)}")
        lies = [p for p, v in ev.shows.items() if v != m.truth(p, ev.t)]
        if lies:
            why.append(f"shows {', '.join(lies)} untrue")
        if ev.reacts_to:
            why.append(f"a reaction to {ev.reacts_to}")
        if ev.because:
            why.append("rests on a belief")
        if why:
            out[ev.id] = "; ".join(why)
    return out


# what each sense is measured with; a sense with no predicate (touch, smell) is left to the critics
SENSE_PREDICATES = {"sight": ("sees", "line_of_sight", "faces"), "sound": ("hears",)}
# kinds of failure the scene query layer can measure: when one applies, at least one requirement
# for it is measured, and the critics judge the rest
MEASURABLE = ("viewing", "perception", "readability", "continuity", "sound")


def depended_senses(m: StoryModel) -> list[tuple[str, str, str]]:
    """(event, who, sense) the story rests on: a character an event is kept from ("secret"), and a
    character who must take in an event by sight or sound, because it shows them something or
    they react to it."""
    minded = {e.id for e in m.entities if e.minded}
    reacted = {(e.reacts_to, w) for e in m.events if e.reacts_to for w in e.who}
    out = []
    for e in m.events:
        out += [(e.id, w, "secret") for w in e.secret_from if w in minded]
        for n in e.noticed_by:
            if n.who not in minded or n.by not in SENSE_PREDICATES:
                continue
            shown = bool(e.shows) and (not e.shown_to or n.who in e.shown_to)
            if shown or (e.id, n.who) in reacted:
                out.append((e.id, n.who, n.by))
    return out


def kept_hidden(m: StoryModel) -> list[tuple[str, str, str]]:
    """(event, watcher, hider): someone takes in an event at a hiding place, and a character
    hiding there from them must stay out of their sight while they do.

    A character hides when an event kept from someone (`secret_from`) puts them in a place
    (`state: {who: {place: p}}`); they stay hidden there until an event moves them elsewhere. Any
    later event at that place that one of those watchers notices (by any sense) draws the
    watcher's attention to it: the watcher may see only the hiders the event says they saw (its
    doers, if the watcher noticed it by sight), never the others hiding beside them."""
    minded = {e.id for e in m.entities if e.minded}
    evs = m.ordered_events()
    out = []
    for h in evs:
        watchers = [w for w in h.secret_from if w in minded]
        hiders = [w for w, st in h.state.items() if w in minded and "place" in st]
        for w in hiders:
            place = h.state[w]["place"]
            later = [e for e in evs if e.t > h.t]
            end = next((e.t for e in later if w in e.state and e.state[w].get("place", place) != place), float("inf"))
            for e in later:
                if e.t >= end or (e.where or "") != place:
                    continue
                for n in e.noticed_by:
                    if n.who in watchers and not (w in e.who and n.by == "sight"):
                        out.append((e.id, n.who, w))
    return sorted(set(out), key=lambda x: (m.event(x[0]).t, x[1], x[2]))


def _unmeasured_senses(req: Requirements, m: StoryModel, duration: float) -> list[str]:
    measured, measured2 = [], []
    for r in req.requirements:
        if r.kind != "measure":
            continue
        a, b = span(r.check.when, m, duration)
        cs = list(calls(parse(r.check.test)))
        measured.append((a, b, [(c.pred, c.args[0]) for c in cs if c.args]))
        measured2.append((a, b, [(c.pred, c.args[0], c.args[1]) for c in cs if len(c.args) > 1]))
    out = []
    for ev, who, sense in depended_senses(m):
        e = m.event(ev)
        t0, t1 = e.t, e.t + EVENT_SPAN
        preds = {p for ps in SENSE_PREDICATES.values() for p in ps} if sense == "secret" else set(SENSE_PREDICATES[sense])
        if not any((t0 <= a < t1 if a == b else a < t1 and b > t0) and any(p in preds and x == who for p, x in cs) for a, b, cs in measured):
            out.append(f"{ev}: {who} ({'kept from' if sense == 'secret' else 'takes it in by ' + sense})")
    for ev, who, hider in kept_hidden(m):
        e = m.event(ev)
        t0, t1 = e.t, e.t + EVENT_SPAN
        if not any(
            (t0 <= a < t1 if a == b else a < t1 and b > t0) and any(p in ("sees", "line_of_sight") and x == who and h == hider for p, x, h in cs)
            for a, b, cs in measured2
        ):
            out.append(f"{ev}: {hider} stays hidden from {who}")
    return out


def gate_requirements(req: Requirements, m: StoryModel, duration: float) -> GateResult:
    g = GateResult("requirements")
    qs = {q.id for q in questions()}
    missing = sorted(qs - set(req.questions))
    thin = sorted(k for k, a in req.questions.items() if len(a.why.strip()) < 10)
    unknown = sorted(set(req.questions) - qs)
    g.add("every_question_answered", not missing and not thin and not unknown, f"unanswered {missing}; no reason {thin}; not a question {unknown}")

    for_kind = Counter(k for r in req.requirements for k in r.kinds)
    bad_kinds = sorted({k for r in req.requirements for k in r.kinds} - qs)
    uncovered = sorted(k for k, a in req.questions.items() if a.applies and k in qs and not for_kind[k])
    g.add("applicable_questions_have_requirements", not uncovered and not bad_kinds, f"no requirement for {uncovered}; unknown kinds {bad_kinds}")

    dup = [i for i, n in Counter(r.id for r in req.requirements).items() if n > 1]
    g.add("requirement_ids_unique", not dup, f"used twice: {dup}")

    ids = {mo.id for mo in m.moments} | {e.id for e in m.events}
    loose = [f"{r.id} serves {x!r}, not a moment or event" for r in req.requirements for x in r.serves if x not in ids]
    unreasoned = [r.id for r in req.requirements if not r.serves]
    g.add("every_requirement_serves_the_story", not loose and not unreasoned, "; ".join(loose + [f"{i} serves nothing" for i in unreasoned]))

    broken = []
    for r in req.requirements:
        if r.kind == "measure":
            broken += [f"{r.id}: {p}" for p in validate(r.check.model_dump(), m)]
    g.add("checks_are_measurable", not broken, "; ".join(broken[:10]))

    served = _served_events(m, req)
    unchecked = []
    for mo in m.moments:
        inside = {e.id for e in m.events if mo.t - EPS <= e.t < mo.end}
        if mo.id not in served and not (inside & served):
            unchecked.append(mo.id)
    g.add("every_moment_checked", not unchecked, f"nothing checks {unchecked}")

    measured_kinds = {k for r in req.requirements if r.kind == "measure" for k in r.kinds}
    judged_only = sorted(k for k, a in req.questions.items() if a.applies and k in MEASURABLE and k not in measured_kinds)
    g.add("measurable_kinds_measured", not judged_only, f"applies but nothing measures it: {judged_only} (measure what can; the critics judge the rest)")
    try:
        blind = _unmeasured_senses(req, m, duration)
    except Exception:  # a check that does not parse is reported by checks_are_measurable
        blind = []
    g.add("senses_measured", not blind, "no measured requirement checks the sense the story rests on: " + "; ".join(blind))

    risky = risky_events(m)
    open_risks = [f"{e} ({why})" for e, why in risky.items() if e not in served]
    g.add("risky_events_checked", not open_risks, "; ".join(open_risks))

    ch = req.challenge
    if ch is None:
        g.add("challenged", False, "no challenge: a second agent must review the list")
    else:
        pending = [f"{n.about}: {n.says[:40]}" for n in ch.notes if n.outcome == "pending" or len(n.why.strip()) < 5]
        ok = ch.done and bool(ch.by.strip()) and bool(ch.notes) and not pending
        g.add("challenged", ok, f"done={ch.done}, by={ch.by!r}, {len(ch.notes)} notes, unresolved {pending}")

    dep = [f"{d.default}: {d.review}" for d in req.departures if d.review != "accepted" or len(d.why.strip()) < 10]
    g.add("departures_reviewed", not dep, f"not accepted or no reason: {dep}")
    odd = [d.default for d in req.departures if d.default not in names()]
    g.add("departures_name_defaults", not odd, f"not a default: {odd} (one of {names()})")

    ch_bad = [f"{c.requirement} {c.change}: {c.review}" for c in req.changes if c.review != "accepted" or len(c.why.strip()) < 10]
    g.add("changes_reviewed", not ch_bad, f"not accepted or no reason: {ch_bad}")
    return g


STAGE_STATE = ("act", "feel")  # what the stage reports of every actor (space.py)


def gate_binding(req: Requirements, m: StoryModel, blocking) -> GateResult:
    """Every name a measured requirement uses is on the stage: an actor, a set piece's id, or a
    model id the blocking binds to one or names as a group. A keyed state names a field the piece
    keys over time (or an actor's act or feel)."""
    from .checks import calls, parse
    from .model import AUDIENCE

    g = GateResult("binding")
    actors = set(blocking.actors)
    pieces = {p.id: p for p in blocking.set if p.id}
    stage = actors | set(pieces) | set(blocking.binds) | set(blocking.groups)
    loose = [f"bind {k!r} to {v!r}, which is not on the stage" for k, v in blocking.binds.items() if v not in actors | set(pieces)]
    loose += [f"group {k!r} names {x!r}, which is not an actor" for k, xs in blocking.groups.items() for x in xs if x not in actors]
    g.add("binds_resolve", not loose, "; ".join(loose))

    missing, keys = [], []
    for r in req.requirements:
        if r.kind != "measure":
            continue
        for c in calls(parse(r.check.test)):
            for a in c.args[: (1 if c.pred == "state" else 2)]:
                if isinstance(a, str) and a != AUDIENCE and a not in stage:
                    missing.append(f"{r.id}: {a!r}")
            if c.pred == "state" and isinstance(c.args[1], str):
                name = blocking.binds.get(c.args[0], c.args[0])
                p = pieces.get(name)
                keyed = p is not None and isinstance((p.model_extra or {}).get(c.args[1]), list)
                own = name in actors and (c.args[1] in STAGE_STATE or c.args[1] in blocking.actors[name].state)
                if not (keyed or own):
                    keys.append(f"{r.id}: {c.args[0]} has no keyed {c.args[1]!r}")
    g.add("measured_names_on_stage", not missing, "not on the stage: " + "; ".join(sorted(set(missing))[:12]))
    g.add("measured_states_keyed", not keys, "; ".join(keys[:10]))
    return g
