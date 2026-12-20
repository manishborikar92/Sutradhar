"""The Score: a timeline of music, effects and ambience, rendered to a pre-master WAV.

An episode's ``score.py`` defines ``compose(s, cues)`` and places sounds on four
buses at exact times (the same cue times the picture uses, from episode.yaml and the
timeline's events):

    def compose(s, cues):
        s.drone(0, s.duration)                           # tanpura bed (Pa Sa Sa Sa)
        s.pad(0, 6, s.chord("yaman", 0, 4, octave=1), cutoff=4000, send=0.8)
        s.build_into(cues["impact"], 1.8)                 # riser + damru + swell
        s.hit(cues["impact"], size=1.0)                   # impact + drum + brass + duck
        s.ambience("wind", [(0, 0), (6, 0.2), (12, 0.5)])

Buses: music, sfx, ambience, plus a reverb send shared by all. ``render()`` adds
the hall reverb, mixes the buses with ducking, trims rumble, fades the ends and
peak-normalizes; mastering to -14 LUFS happens afterwards in ``master.py``.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import soundfile as sf

from . import instruments as I
from . import melody as M
from . import sfx as X
from .dsp import SR, convolve_stereo, curve, db, hall_ir, hp, lp, ring_out, samples, seed, to_stereo, tt
from .theory import SCALES, chord, hz, scale_note

BUSES = ("music", "sfx", "ambience")


class Score:
    def __init__(self, duration: float, seed_value: int = 20261211, tonic: float = 146.832):
        self.duration = float(duration)
        self.n = samples(self.duration)
        self.ts = np.arange(self.n) / SR
        self.tonic = tonic
        seed(seed_value)
        I.PLAYED.clear()  # the report lists the instruments this score actually plays
        self.bus = {b: np.zeros((self.n, 2)) for b in BUSES}
        self.rev = np.zeros((self.n, 2))
        self.ducks: list[tuple[float, float, float]] = []
        self.levels = {"music": 0.0, "sfx": -1.0, "ambience": -3.0, "reverb": -6.0}
        self.fade_in = 0.3
        self.fade_out = 1.8
        # the film is never digital silence: a quiet room tone (the hiss of the hall and the
        # lamp) sits under everything, this many dB below the loud parts. None turns it off.
        self.room_tone_db: float | None = -48.0
        # how a silence is shaped. Everything dies away the way sound dies in a room: an even
        # fall in dB that takes `room_time` s to drop 60 dB (a hall's RT60), shortened only as
        # much as a short hush needs to be quiet by its middle. Music and beds start
        # `hush_lead` s before the hush; effects and reverb ring on into it. After it, beds
        # breathe back in over `hush_music_in` s and effects come back crisp for the next sound.
        self.room_time = 1.6
        self.hush_lead = 0.25
        self.hush_music_in, self.hush_fx_in = 0.45, 0.03
        # a sound whose own buffer ends while it is still audible (its last 10 ms within
        # `tail_floor_db` of its peak) is given a release over its last `tail_release` s,
        # so nothing placed on a bus ever switches off mid-ring (see dsp.ring_out)
        self.tail_floor_db, self.tail_release = -60.0, 0.3
        self.events: list[dict] = []
        self.silences: list[tuple[float, float]] = []
        self.hush_shapes: list[dict] = []
        self.bridges: list[dict] = []
        self.timeline: dict | None = None  # set by the pipeline from 03_timeline.yaml
        self.shots: list[dict] = []  # set by the pipeline from the director's plan (film/plan.json)
        self.music_send = None
        self.spots = []
        self.environments = []

    # -------------------------------------------------------------- pitch
    def hz(self, semi: float) -> float:
        """Frequency `semi` semitones from the tonic (Sa)."""
        return hz(semi, self.tonic)

    def chord(self, scale: str, degree: int, size: int = 3, octave: int = 0) -> list[float]:
        return [self.hz(s) for s in chord(scale, degree, size, octave)]

    def note(self, scale: str, degree: int, octave: int = 0) -> float:
        return self.hz(scale_note(scale, degree, octave))

    # -------------------------------------------------------------- placement
    def put(self, bus: str, x: np.ndarray, t0: float, g: float = 1.0, p: float = 0.0, send: float = 0.0, label: str = "") -> None:
        """Place audio x on a bus at t0 seconds, with gain g, pan p and reverb send."""
        x = ring_out(to_stereo(np.asarray(x, dtype=np.float64), p), self.tail_floor_db, self.tail_release)
        s = samples(t0)
        if s < 0:
            x = x[-s:]
            s = 0
        e = min(self.n, s + len(x))
        if e <= s:
            return
        if bus == "story" and bus not in self.bus:
            self.bus[bus] = np.zeros_like(self.rev)
        self.bus[bus][s:e] += x[: e - s] * g
        if send:
            if bus == "music":
                if self.music_send is None:
                    self.music_send = np.zeros_like(self.rev)
                self.music_send[s:e] += x[: e - s] * g * send
            else:
                self.rev[s:e] += x[: e - s] * g * send
        if label:
            self.events.append({"t": round(t0, 3), "bus": bus, "what": label})

    def music(self, x, t0, g=1.0, p=0.0, send=0.3, label=""):
        self.put("music", x, t0, g, p, send, label)

    def sfx(self, x, t0, g=1.0, p=0.0, send=0.2, label=""):
        self.put("sfx", x, t0, g, p, send, label)

    # -------------------------------------------------------------- music moves
    def drone(self, t0: float, t1: float, notes=None, g: float = 0.75, period: float = 1.0, p: float = 0.0) -> None:
        """Tanpura drone (Pa Sa Sa Sa' by default) from t0 to t1."""
        notes = notes or [self.hz(-5), self.hz(0), self.hz(0), self.hz(-12)]
        k, t = 0, t0
        rng = np.random.default_rng(int(t0 * 1000) + 7)
        while t < t1:
            f = notes[k % len(notes)]
            self.put("music", I.tanpura_pluck(f), t + rng.uniform(-0.01, 0.01), g * (0.8 if k % 4 == 0 else 1.0), p + 0.25 * np.sin(k), send=0.35)
            t += period * (1.25 if k % 4 == 3 else 1.0)
            k += 1

    def pad(self, t0, t1, freqs, g=1.0, a=1.5, r=1.8, cutoff=1800, det=0.12, send=0.5, voices=5) -> None:
        """Sustained chord pad from t0 to t1 (attack a, release r)."""
        self.put("music", I.pad_tone(t1 - t0, freqs, a, r, cutoff, det, voices), t0, g, send=send)

    def melody(self, notes, instrument: str = "bansuri", g: float = 0.8, p: float = 0.0, send: float = 0.6) -> None:
        """notes: [(start, dur, freq, glide_from_freq_or_None), ...] on bansuri/sitar/santoor."""
        for st, du, f, gl in notes:
            if instrument == "bansuri":
                x = I.bansuri(f, du, glide_from=gl)
            elif instrument == "sitar":
                x = I.sitar_pluck(f, max(du, 1.5))
            else:
                x = I.santoor(f)
            self.put("music", x, st, g, p, send)

    def lead(
        self,
        t0: float,
        t1: float,
        mood: str,
        step_hz,
        instrument: str = "bansuri",
        g: float = 0.24,
        p: float = 0.0,
        seed: int = 0,
        beat: float = 0.9,
        start: int | None = None,
        n: int = 5,
        send: float = 0.6,
    ) -> int | None:
        """A through-composed melodic line from t0 to t1 in a mood (see melody.MOODS), on the
        bansuri, ravanhatta or santoor. step_hz(k) gives the pitch of raag step k. The line breathes
        between phrases and lands on a resting note; it returns the step it ended on, so the next
        section's line can start from there and the melody carries across the cut."""
        notes = M.line((t1 - t0) / beat, mood, seed=seed, n=n, start=start)
        glides = M.ornaments(notes, mood, seed=seed)
        t, prev, last = t0, None, None
        for (k, b), gl in zip(notes, glides, strict=True):
            if k is not None:
                f = step_hz(k)
                du = b * beat * 0.98
                if instrument == "bansuri":
                    x = I.bansuri(f, du, glide_from=prev if gl and prev else None, kan=step_hz(k + 1) if (not gl and b >= 2 and k % 2) else None)
                elif instrument == "ravanhatta":
                    x = I.ravanhatta(f, du, glide_from=prev if gl and prev else None)
                else:
                    x = I.santoor(f)
                # each phrase swells and settles: louder on held notes, softer on passing ones
                self.put("music", x, t, g * (1.0 if b >= 2 else 0.85), p, send, label=instrument)
                prev, last = f, k
            else:
                prev = None
            t += b * beat
        return last

    def transitions(self, shots: list[dict] | None = None, g: float = 1.0) -> None:
        """A sound for each picture transition the director chose, so a change of place is heard as
        well as seen: a soft air swell under a dissolve, a breath in and a low touch through a dip to
        black, a shimmer with a divine flash, the creak and swish of the doors, and the cloth of the
        closing curtain. `shots` is the director's plan, [{t0, in: {kind, dur}}]; by default the film's own."""
        for sh in self.shots if shots is None else shots:
            tr = sh.get("in") or {}
            kind, dur, t = tr.get("kind"), float(tr.get("dur") or 0.0), float(sh["t0"])
            if kind == "dissolve":
                self.put("sfx", X.whoosh(max(0.9, dur * 1.6), 180, 1600, 0.55), t - dur * 0.9, 0.14 * g, send=0.5, label="transition:dissolve")
            elif kind == "dip":
                self.put("sfx", X.reverse_swell(max(0.8, dur)), t - dur, 0.16 * g, send=0.4, label="transition:dip")
                self.put("sfx", X.thud(0.5), t + 0.05, 0.12 * g, send=0.5, label="transition:dip")
            elif kind == "flash":
                self.put("sfx", X.reverse_swell(0.9), t - 0.85, 0.2 * g, send=0.5, label="transition:flash")
                self.put("sfx", X.sparkle(18, 1.8, 2200), t, 0.14 * g, send=0.7, label="transition:flash")
            elif kind == "doors":
                self.put("sfx", X.wood_creak(0.7, 0.9), t - 0.2, 0.18 * g, send=0.3, label="transition:doors")
                self.put("sfx", X.rope_swish(0.8, 0.6), t, 0.2 * g, send=0.3, label="transition:doors")
            elif kind == "curtain":
                self.put("sfx", X.cloth_unroll(1.2, 0.8), t, 0.22 * g, send=0.3, label="transition:curtain")

    def arpeggio(self, t0: float, t1: float, freqs, step: float = 0.3, g: float = 0.5, instrument: str = "santoor", send: float = 0.45) -> None:
        """Repeating broken chord (santoor or sitar) with accents on each 4th note."""
        k, t = 0, t0
        while t < t1 - 0.01:
            f = freqs[k % len(freqs)]
            x = I.santoor(f) if instrument == "santoor" else I.sitar_pluck(f)
            self.put("music", x, t, g * (1.24 if k % 4 == 0 else 1.0), 0.35 * np.sin(k * 0.9), send)
            k += 1
            t += step

    def theka(self, t0: float, t1: float, step: float = 0.3, pattern=("ge", "na", "na", "na", "ge", "na", "na", "na"), g: float = 1.0) -> None:
        """Tabla groove: ge = bayan, na = dayan, tin = damped dayan, '-' = rest."""
        for k, bt in enumerate(np.arange(t0, t1, step)):
            kind = pattern[k % len(pattern)]
            if kind == "ge":
                self.put("music", I.tabla_ge(), bt, 0.42 * g, -0.25, 0.12)
            elif kind == "na":
                self.put("music", I.tabla_na(500 + 30 * (k % 3)), bt, 0.28 * g, 0.25, 0.12)
            elif kind == "tin":
                self.put("music", I.tabla_tin(), bt, 0.3 * g, 0.2, 0.1)

    def heartbeat_drum(self, t0: float, t1: float, every: float = 1.0, g: float = 0.35, grow: float = 0.05) -> None:
        """Slow low drum pulse (doubled like a heartbeat) that builds in level."""
        for k, bt in enumerate(np.arange(t0, t1, every)):
            self.put("music", I.drum_low(90, 45, 0.4, 0.2), bt, g + grow * k)
            self.put("music", I.drum_low(90, 45, 0.3, 0.2), bt + 0.28, (g + grow * k) * 0.57)

    def ostinato(self, t0: float, t1: float, freqs, step: float = 0.25, g: float = 0.22, bar: int = 8) -> None:
        """Driving low-string ostinato; cycles through freqs every `bar` steps."""
        for k, bt in enumerate(np.arange(t0, t1, step)):
            f = freqs[(k // bar) % len(freqs)]
            self.put("music", I.string_note(f, step * 0.96), bt, g * (1.1 if k % 4 == 0 else 0.7), send=0.15)

    def bell(self, t0, semi=24, g=0.45, p=0.0, dur=5.0) -> None:
        self.put("music", I.bell(self.hz(semi), dur), t0, g, p, send=0.75)

    def conch(self, t0, g=0.75) -> None:
        self.put("music", I.conch(3.4, self.hz(0)), t0, g, send=0.5, label="conch")

    def brass(self, t0, freqs, dur, g=0.9, cut0=400, cut1=3200, a=0.25, send=0.4) -> None:
        self.put("music", I.brass(freqs, dur, 1.0, cut0, cut1, a), t0, g, send=send)

    # -------------------------------------------------------------- cinematic moves
    def build_into(self, t_hit: float, dur: float = 1.8, damru: bool = True, g: float = 0.75) -> None:
        """Everything that leads the ear into a big moment landing at t_hit."""
        self.put("sfx", X.riser(dur, 120, 2600), t_hit - dur, g, label="riser")
        self.put("sfx", X.reverse_swell(min(1.0, dur)), t_hit - min(1.0, dur), g * 0.93)
        if damru:
            self.put("music", I.damru_roll(dur * 0.97, 6, 26), t_hit - dur, g * 0.6, send=0.3)

    def hit(self, t: float, size: float = 1.0, brass_chord=None, duck: bool = True) -> None:
        """A big hit: impact + low drum (+ optional brass blast), ducking the rest under it."""
        self.put("sfx", X.impact(1.0), t - 0.005, size, send=0.35, label="impact")
        self.put("music", I.drum_low(150, 38, 1.2, 1.0), t, size, send=0.3)
        if brass_chord:
            self.put("music", I.brass(brass_chord, 4.2, 1.0, 600, 4200, a=0.04), t, 0.95 * size, send=0.45)
        if duck:
            self.duck(t, 0.45, 0.9)

    def thunder(self, t: float, g: float = 0.75, drum: bool = True, crack: float = 1.0) -> None:
        """Lightning strike: thunder crack with a low drum hit, briefly ducking the bed."""
        self.put("sfx", X.thunder(4.5, crack, 0.0), t - 0.02, g, send=0.25, label="thunder")
        if drum:
            self.put("music", I.drum_low(120, 40, 0.7, 0.6), t, g, send=0.2)
        self.duck(t, 0.75, 0.5)

    def whoosh(self, t: float, dur: float = 1.0, g: float = 0.5, f0=300, f1=4000, peak=0.7) -> None:
        """Whoosh whose loudest point lands at t + dur*peak (put cut points there)."""
        self.put("sfx", X.whoosh(dur, f0, f1, peak), t, g, label="whoosh")

    def sparkle(self, t: float, g: float = 0.35, count: int = 16, dur: float = 1.6) -> None:
        self.put("sfx", X.sparkle(count, dur, 1800), t, g, send=0.6, label="sparkle")

    def birds(self, times, g: float = 1.0) -> None:
        rng = np.random.default_rng(31)
        for bt in times:
            for k in range(int(rng.integers(2, 4))):
                self.put("ambience", X.chirp(), bt + k * 0.12, g, float(rng.uniform(-0.7, 0.7)), send=0.3)

    def ambience(self, bed: str, points, g: float = 1.0) -> None:
        """Full-length ambience bed (wind, rain, roar, babble, fire, drone) shaped by points."""
        x = X.BEDS[bed](self.n, self.ts)
        weights = curve(self.ts, points) * g
        self.bus["ambience"] += x * weights[:, None]
        self.environments.append({"name": bed, "points": points, "gain": g})

    def duck(self, t0: float, depth: float = 0.5, release: float = 0.8) -> None:
        """Pull music and ambience down to `depth` at t0, recovering over `release` s."""
        self.ducks.append((t0, depth, release))

    # -------------------------------------------------------------- South Indian instruments
    def veena(self, notes, g: float = 0.7, p: float = -0.2, send: float = 0.4) -> None:
        """notes: [(start, freq, gamaka_semitones), ...] plucked on the veena."""
        for st, f, gam in notes:
            self.put("music", I.veena_pluck(f, 2.8, 0.6, gam), st, g, p, send)

    def nadaswaram(self, notes, g: float = 0.7, p: float = 0.15, send: float = 0.5) -> None:
        """notes: [(start, dur, freq, glide_from_or_None), ...] on the nadaswaram."""
        for st, du, f, gl in notes:
            self.put("music", I.nadaswaram(f, du, 1.0, gl), st, g, p, send, label="nadaswaram")

    def mridangam_pattern(self, t0: float, t1: float, pattern, step: float, g: float = 1.0, f: float | None = None) -> None:
        """Lay a mridangam pattern ('thom', 'nam', 'dhin', 'ta', 'chapu', 'gumki', '-' = rest)
        from t0 to t1 on a grid of `step` seconds."""
        f = f or self.hz(12)
        k, t = 0, t0
        while t < t1 - 1e-6:
            st = pattern[k % len(pattern)]
            if st != "-":
                gain = {"thom": 0.55, "gumki": 0.5, "dhin": 0.5, "nam": 0.42, "chapu": 0.36, "ta": 0.34}[st]
                self.put("music", I.mridangam(st, f), t, gain * g * (1.15 if k % len(pattern) == 0 else 1.0), -0.12, 0.12)
            k += 1
            t += step

    def talam(self, times, g: float = 0.5, damp_every: int = 2) -> None:
        """Cymbal strokes at times; every `damp_every`-th is choked (the ta-ki pair)."""
        for k, t in enumerate(times):
            self.put("music", I.talam(1.4, damp=bool(damp_every) and k % damp_every == 1), t, g, 0.3, 0.3)

    def shruti(self, t0: float, t1: float, semis=(0, 7, 12), g: float = 1.0) -> None:
        """Reed drone box on Sa-Pa-Sa' (or any semitones) from t0 to t1."""
        self.put("music", I.shruti_box([self.hz(x) for x in semis], t1 - t0, 1.0), t0, g, send=0.3)

    # -------------------------------------------------------------- shape: hushes and bridges
    def silence(self, t0: float, t1: float, ring: float | None = None, cut: bool = False) -> None:
        """A deliberate hush from t0 to t1. Silences make the next sound land; the sound gate
        checks they are real. A hush is never a hole of digital zero: the room tone stays
        under it, and what was sounding dies away as it would in a hall (see `room_time`).
        `ring` sets this hush's own room time in seconds (longer for a vast space or an awed
        pause, shorter for a dry one); `cut=True` is a deliberate smash to quiet, a
        stylistic hard stop the sound gate then accepts at this hush. Keep the music
        playing up to the hush; the hush itself is what stops it."""
        self.silences.append((float(t0), float(t1)))
        self.hush_shapes.append({"span": [float(t0), float(t1)], "ring": ring, "cut": bool(cut)})

    def bridge(self, t_cut: float, kind: str, x: np.ndarray, length: float = 1.0, g: float = 1.0, bus: str = "sfx", label: str = "") -> None:
        """Sound across a cut. J: the next shot's sound x starts `length` s before the cut.
        L: the previous shot's sound x carries on `length` s past the cut (it starts just before)."""
        if kind not in ("J", "L"):
            raise ValueError("bridge kind must be J or L")
        t0 = t_cut - length if kind == "J" else t_cut - 0.25
        if not 0 < length < len(x) / SR:
            raise ValueError("bridge must sound on both sides of the cut")
        if kind == "L":
            t0 = t_cut + length - len(x) / SR
        if t0 < 0 or t_cut >= self.duration:
            raise ValueError("bridge outside film")
        self.put(bus, x, t0, g, send=0.25, label=label or f"bridge:{kind}")
        k = samples(t_cut - t0)
        source = ring_out(np.asarray(x), self.tail_floor_db, self.tail_release) * g
        self.bridges.append(
            {
                "t": round(t_cut, 3),
                "kind": kind,
                "sound": label,
                "start": t0,
                "end": t0 + len(x) / SR,
                "bus": bus,
                "before": rms_db(source[max(0, k - samples(0.18)) : k]),
                "after": rms_db(source[k : k + samples(0.18)]),
            }
        )

    def foley(self, events: list[dict]) -> None:
        """Place a sound for every timeline event ({t, type, gain, pan}) so picture and sound
        come from one source of times. Each one is labelled foley:<type> for the sound gate."""
        for i, e in enumerate(events):
            sound = e.get("material") or e["type"]
            make = X.FOLEY.get(sound)
            if make is None:
                raise ValueError(f"no foley sound for event type {sound!r} (known: {sorted(X.FOLEY)})")
            x = make(1.0)
            gain = float(e.get("gain", 1.0))
            pan = float(e.get("pan", 0.0))
            start = float(e["t"]) - 0.004
            bus = "story" if e.get("priority") == "story" else "sfx"
            self.put(bus, x, start, gain, pan, 0.18, label=f"foley:{e['type']}")
            self.spots.append(
                (
                    self.events[-1],
                    e.get("id") or f"{e['type']}-{i}",
                    sound,
                    samples(start),
                    ring_out(to_stereo(x, pan), self.tail_floor_db, self.tail_release) * gain,
                )
            )

    def beat(self, n: float) -> float:
        """Time of beat n on the episode's tempo map (needs the timeline)."""
        if not self.timeline:
            raise ValueError("no tempo map: this episode has no 03_timeline.yaml")
        return float(self.timeline.get("offset", 0.0)) + n * 60.0 / float(self.timeline["bpm"])

    # -------------------------------------------------------------- render
    def render(self, out_path: Path, stems_dir: Path | None = None) -> dict:
        ir = hall_ir()
        wet = convolve_stereo(self.rev, ir)
        duck = np.ones(self.n)
        for t0, depth, rel in self.ducks:
            k = (self.ts >= t0) & (self.ts < t0 + 4 * rel)
            duck[k] *= 1 - (1 - depth) * np.exp(-(self.ts[k] - t0) / rel)
        L = self.levels
        parts = {
            "music": self.bus["music"] * duck[:, None] * db(L["music"]),
            "ambience": self.bus["ambience"] * duck[:, None] * db(L["ambience"]),
            "sfx": self.bus["sfx"] * db(L["sfx"]),
            "reverb": wet * db(L["reverb"]),
            "story": self.bus.get("story", np.zeros_like(self.rev)) * db(L["sfx"]),
            "music_room": convolve_stereo(self.music_send, ir) * db(L["reverb"]) if self.music_send is not None else np.zeros_like(self.rev),
        }
        for p in (self.timeline or {}).get("pauses", []):
            a, b = p["start"], p["end"]
            w = np.clip(np.minimum((self.ts - a + 0.65) / 0.65, (b + 0.8 - self.ts) / 0.8), 0, 1)
            parts["music"] *= db(-p["depth_db"] * (0.5 - 0.5 * np.cos(w * np.pi)))[:, None]
        fx = None
        if self.silences:
            bed, fx = np.ones(self.n), np.ones(self.n)
            for h in self.hush_shapes:
                t0, t1 = h["span"]
                rb, rf = hush_room_times(t1 - t0, h["ring"] or self.room_time, self.hush_lead, h["cut"])
                bed *= _hush(self.ts, t0 - (0.0 if h["cut"] else self.hush_lead), t1, rb, self.hush_music_in)
                fx *= _hush(self.ts, t0, t1, rf, self.hush_fx_in)
                h["room_time"] = {"beds": round(rb, 3), "effects": round(rf, 3)}
            for k in ("music", "ambience"):
                parts[k] = parts[k] * bed[:, None]
            for k in parts.keys() - {"music", "ambience"}:
                parts[k] = parts[k] * fx[:, None]
        if self.room_tone_db is not None:
            parts["ambience"] = parts["ambience"] + room_tone(self.n, sum(parts.values()), self.room_tone_db)
        mix = hp(sum(parts.values()), 28, 2)
        fade = curve(self.ts, [(0, 0), (self.fade_in, 1), (self.duration - self.fade_out, 1), (self.duration, 0)])
        mix *= fade[:, None]
        peak = float(np.abs(mix).max()) or 1.0
        # Keep authored bus trims relative to dialogue. A quiet score must stay quiet.
        norm = min(0.89 / peak, 1.4)
        for event, ident, sound, start, x in self.spots:
            lo = max(start, 0)
            hi = min(start + len(x), self.n)
            source = x[lo - start : hi - start] * db(L["sfx"]) * norm
            rendered = source * fade[lo:hi, None]
            if fx is not None:
                rendered *= fx[lo:hi, None]
            # Preserve a cue-specific energy trace, even when several events coincide.
            n = samples(0.02)
            trace = [rms_db(rendered[k : k + n]) for k in range(0, len(rendered), n)]
            event.update(id=ident, sound=sound, start=lo / SR, end=hi / SR, source_db=rms_db(source), rendered_db=rms_db(rendered), trace_db=trace)
        for bridge in self.bridges:
            for side in ("before", "after"):
                bridge[side] += 20 * np.log10(norm)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        sf.write(str(out_path), mix * norm, SR, subtype="FLOAT")
        if stems_dir:
            stems_dir.mkdir(parents=True, exist_ok=True)
            for name, x in parts.items():
                sf.write(str(stems_dir / f"{name}.wav"), x * fade[:, None] * norm, SR, subtype="FLOAT")
        return {
            "raw_peak": round(peak, 4),
            "duration_sec": self.duration,
            "events": self.events,
            "ducks": len(self.ducks),
            "silences": self.silences,
            "hushes": self.hush_shapes,
            "bridges": self.bridges,
            "instruments": sorted(I.PLAYED),
            "environments": self.environments,
            "pauses": (self.timeline or {}).get("pauses", []),
        }


def rms_db(x):
    return round(float(10 * np.log10(np.mean(x * x) + 1e-12)), 2) if x.size else -120.0


HUSH_DEPTH_DB = 40.0  # how far a hush's sound has died by the hush's middle
CUT_ROOM_TIME = 0.08  # a deliberate smash to quiet still takes a breath, never a click
MIN_ROOM_TIME = 0.35  # however short the hush, a fall no faster than this never reads as a switch


def hush_room_times(length: float, room_time: float, lead: float, cut: bool = False) -> tuple[float, float]:
    """Room times (s to fall 60 dB) for beds and effects in a hush `length` s long. They are
    the room's own unless the hush is too short for that, then only as short as it takes to
    be HUSH_DEPTH_DB down by the hush's middle (beds start `lead` s early, effects at t0)."""
    if cut:
        return CUT_ROOM_TIME, CUT_ROOM_TIME
    k = 60.0 / HUSH_DEPTH_DB
    beds, effects = min(room_time, (lead + 0.5 * length) * k), min(room_time, 0.5 * length * k)
    return max(MIN_ROOM_TIME, beds), max(MIN_ROOM_TIME, effects)


def _hush(ts: np.ndarray, t0: float, t1: float, room_time: float, back: float) -> np.ndarray:
    """Gain for a hush: from t0 it falls at an even rate in dB, 60 dB every `room_time` s, the
    way sound dies in a room (a fade linear in amplitude plunges at its end and is heard as a
    switch), until 90 dB down; it stays down until t1 and rises over `back` s on a raised
    cosine."""
    g = np.ones_like(ts)
    a = (ts >= t0) & (ts <= t1)
    g[a] = 10.0 ** (np.maximum(-90.0, -60.0 * (ts[a] - t0) / room_time) / 20.0)
    b = (ts > t1) & (ts < t1 + back)
    floor = float(g[a][-1]) if a.any() else 0.0
    g[b] = floor + (1 - floor) * (0.5 - 0.5 * np.cos(np.pi * (ts[b] - t1) / back))
    return g


def room_tone(n: int, mix: np.ndarray, rel_db: float = -48.0) -> np.ndarray:
    """Seeded, gently filtered air (80 Hz to 3.5 kHz, slowly breathing), `rel_db` below the
    95th-percentile level of the mix in 50 ms windows. It keeps a film from ever dropping to
    digital silence, which a viewer hears as a fault, not as quiet."""
    rng = np.random.default_rng(4242)
    x = lp(hp(rng.standard_normal((n, 2)), 80, 2), 3500, 2)
    x[:, 1] = 0.6 * x[:, 1] + 0.4 * x[:, 0]  # a wide but coherent hall
    x *= (1 + 0.15 * np.sin(2 * np.pi * 0.07 * np.arange(n) / SR))[:, None]
    mono = mix.mean(axis=1)
    win = int(SR * 0.05)
    k = max(1, len(mono) // win)
    rms = np.sqrt((mono[: k * win].reshape(k, win) ** 2).mean(axis=1) + 1e-12)
    ref = float(np.percentile(rms, 95)) or 1e-3
    return x / (float(np.sqrt((x**2).mean())) + 1e-12) * ref * db(rel_db)


__all__ = ["Score", "I", "X", "SCALES", "hz", "tt", "SR"]
