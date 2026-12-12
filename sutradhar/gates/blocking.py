"""The blocking gate (06_blocking.yaml): the look is the bible's and the stage can draw it, the
cast and the set come from that look's libraries, every move is
in the action vocabulary, every time resolves on the timeline, every heard footstep is a seen
footfall, and the camera's takes are the shot list's."""

from __future__ import annotations

from ..blocking import Blocking, Times
from ..documents import ShotList, Timeline
from .common import GateResult
from .engine_data import archetypes, emotion_faces, look_names, pose_fields, pose_names, set_kinds


def gate_blocking(b: Blocking, tl: Timeline, shots: ShotList | None, duration: float, cues: dict | None = None, bible_look: str | None = None) -> GateResult:
    g = GateResult("blocking")
    T = Times(tl, shots, duration, cues)
    looks = look_names()
    g.add("look_on_stage", b.look in looks, f"the stage has no kit for {b.look!r} (engine/looks/index.js: {sorted(looks)})")
    if bible_look is not None:
        g.add("look_is_the_bibles", b.look == bible_look, f"blocking look {b.look!r} but the bible's is {bible_look!r}")
    if b.look not in looks:
        return g
    known, kinds = archetypes(b.look), set_kinds(b.look)
    poses, fields, feelings = pose_names(), pose_fields(), set(emotion_faces())
    bad_cast = [f"{n}: {m.archetype}" for n, m in b.cast.items() if m.archetype not in known]
    g.add("cast_from_library", not bad_cast, f"not in the cast library: {bad_cast} (one of {sorted(known)})")
    strangers = [n for n in b.actors if n not in b.cast]
    g.add("actors_are_cast", not strangers, f"actors not in cast: {strangers}")

    bad_times, outside = [], []

    def when(v, where):
        try:
            t = T(v)
        except ValueError as e:
            bad_times.append(f"{where}: {e}")
            return None
        if not -0.01 <= t <= duration + 0.01:
            outside.append(f"{where}@{t:g}")
        return t

    bad_moves, bad_feel, empty_walks, unseen, blind = [], [], [], [], []
    for name, a in b.actors.items():
        for i, k in enumerate(a.acts):
            when(k.t, f"{name}.acts[{i}]")
            if k.pose not in poses:
                bad_moves.append(f"{name}: pose {k.pose!r}")
            extra = set(k.model_extra or {}) - fields
            if extra:
                bad_moves.append(f"{name}: fields {sorted(extra)}")
        for i, f in enumerate(a.feel):
            when(f[0], f"{name}.feel[{i}]")
            if len(f) < 2 or f[1] not in feelings:
                bad_feel.append(f"{name}: {f}")
        for i, x in enumerate(a.turns):
            when(x.t, f"{name}.turns[{i}]")
        for i, h in enumerate(a.hits):
            when(h.t, f"{name}.hits[{i}]")
        for i, (t, what) in enumerate(a.looks):
            when(t, f"{name}.looks[{i}]")
            if what and (what == name or (what not in b.actors and not any(p.id == what for p in b.set))):
                blind.append(f"{name} at {what!r}")
        if a.on:
            when(a.on[0], f"{name}.on"), when(a.on[1], f"{name}.on")
        if a.enter is not None:
            when(a.enter, f"{name}.enter")
        used = set()
        for i, w in enumerate(a.walks):
            if isinstance(w.steps, list):
                ts = [when(x, f"{name}.walks[{i}]") for x in w.steps]
            else:
                typ, _, who = (w.steps or f"step:{name}").partition(":")
                win = None
                if w.between:
                    w0, w1 = when(w.between[0], f"{name}.walks[{i}]"), when(w.between[1], f"{name}.walks[{i}]")
                    win = (w0, w1) if w0 is not None and w1 is not None else None
                ts = T.select(typ, who, win)
            if not ts:
                empty_walks.append(f"{name}.walks[{i}]")
            used |= {round(t, 4) for t in ts if t is not None}
        heard = {round(t, 4) for t in T.select("step", name)}
        if heard - used:
            unseen.append(f"{name}: {sorted(heard - used)[:4]}")
    g.add("times_resolve", not bad_times, "; ".join(bad_times[:4]))
    g.add("times_inside_film", not outside, f"outside 0..{duration}: {outside[:6]}")
    g.add("moves_in_vocabulary", not bad_moves, f"{bad_moves[:6]} (poses: {sorted(poses)})")
    g.add("feelings_known", not bad_feel, f"{bad_feel[:4]} (feelings: {sorted(feelings)})")
    g.add("walks_have_steps", not empty_walks, f"no heel strikes for {empty_walks}: add step events by the walker on the timeline")
    g.add("footsteps_are_seen", not unseen, f"step events no walk lands on: {unseen}")
    g.add("looks_at_someone", not blind, f"a look names no other actor or set piece id: {blind[:4]}")

    takes = {s.id: s for s in (shots.shots if shots else [])}
    bad_takes = [tid for tid in b.camera.takes if tid not in takes]
    g.add("camera_takes_in_shot_list", not bad_takes, f"not in 04_shots.yaml: {bad_takes}")
    stray, lost = [], []
    for tid, keys in b.camera.takes.items():
        s = takes.get(tid)
        for k in keys:
            t = when(k.t, f"camera.{tid}")
            if s and t is not None and not s.start - 0.01 <= t <= s.end + 0.01:
                stray.append(f"{tid}@{t:g}")
            on = k.on
            names = [on] if isinstance(on, str) else (list(on.get("mid", [])) + ([on["actor"]] if "actor" in on else [])) if isinstance(on, dict) else []
            lost += [f"{tid}: {n}" for n in names if n not in b.actors]
            if k.framing is None and k.metres is None:
                lost.append(f"{tid}@{k.t}: give framing or metres")
    g.add("camera_keys_inside_takes", not stray, f"keys outside their take: {stray[:6]}")
    g.add("camera_holds_the_cast", not lost, f"{lost[:6]}")
    strange = [f"set[{i}]: {p.kind}" for i, p in enumerate(b.set) if p.kind not in kinds]
    g.add("set_from_library", not strange, f"not in the {b.look} set library: {strange} (one of {sorted(kinds)})")
    loose = []
    for i, p in enumerate(b.set):
        if p.on:
            when(p.on[0], f"set[{i}]"), when(p.on[1], f"set[{i}]")
        for a, z, who in p.carried:
            when(a, f"set[{i}].carried"), when(z, f"set[{i}].carried")
            loose += [f"set[{i}]: {w}" for w in who if w not in b.actors] + ([f"set[{i}]: nobody"] if not who else [])
        for a, z, who in p.pulled:
            when(a, f"set[{i}].pulled"), when(z, f"set[{i}].pulled")
            loose += [] if who in b.actors else [f"set[{i}] pulled by {who!r}"]
    g.add("held_by_actors", not loose, f"a carried or pulled piece names no actor: {loose[:4]}")
    return g
