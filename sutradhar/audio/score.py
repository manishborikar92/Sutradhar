"""The Score: a film's music and effects over the steady bed, rendered to a pre-master WAV.

An episode's ``score.py`` defines ``compose(s, cues)`` and says what is played and when, at the same
cue times the picture uses:

    def compose(s, cues):
        s.foley(s.timeline["events"])                         # the story's sounds, by name
        s.lead(0, 20, "calm", deg)                            # a line on the mood's own instrument
        s.mridangam_pattern(20, 40, ["thom", "-", "ta"], 0.3)
        s.effect("chime", cues["blessing"])

How loud anything lies, and that nothing ever stops, is not the film's to decide. ``render()`` lays the
steady bed (audio/bed.py) under the whole film, keeps the music at one level over it, dips the music for
the timeline's pauses, and sets each effect at the level the channel gives its name (config.yaml
`sound`). It writes three stems, `bed`, `music` and `effects`, whose sum is the pre-master.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import fftconvolve

from ..config import config
from . import instruments as I
from . import melody as M
from . import sfx as X
from .bed import colour_of, steady_bed
from .dsp import SR, convolve_stereo, db, hall_ir, hp, lp, ring_out, samples, seed, to_stereo, tt
from .theory import SCALES, chord, hz, scale_note

FADE_IN, FADE_OUT = 0.4, 2.5  # the film's own first and last breath
LEVEL_S, LEVEL_GLIDE_S = 1.6, 2.0  # the music's level is read over this long, and corrected this slowly
LEVEL_GAIN = (0.6, 1.9)  # and never turned down or up by more than this
TAIL_FLOOR_DB, TAIL_RELEASE_S = -60.0, 0.3  # a sound that would end while still heard is given a release


class Score:
    def __init__(self, duration: float, seed_value: int = 20261211, tonic: float = 146.832):
        self.duration = float(duration)
        self.n = samples(self.duration)
        self.ts = np.arange(self.n) / SR
        self.tonic = tonic
        self.mode = ""  # the film's scale, set by the pipeline from the bible: the bed keeps to it
        self.seed = seed_value
        seed(seed_value)
        I.PLAYED.clear()  # the report lists the instruments this score plays
        X.MADE.clear()  # and any effect it makes by hand instead of by name
        self.dry = np.zeros((self.n, 2))  # the music
        self.send = np.zeros((self.n, 2))  # and what it sends to the hall
        self.effects: list[dict] = []
        self.unheard: list[str] = []
        self.events: list[dict] = []
        self.bridges: list[dict] = []
        self.colours: dict[str, tuple[int, ...]] = {}
        self.timeline: dict | None = None  # set by the pipeline from 03_timeline.yaml
        self.shots: list[dict] = []  # set by the pipeline from the director's plan (film/plan.json)

    # -------------------------------------------------------------- pitch
    def hz(self, semi: float) -> float:
        """Frequency `semi` semitones from the tonic (Sa)."""
        return hz(semi, self.tonic)

    def chord(self, scale: str, degree: int, size: int = 3, octave: int = 0) -> list[float]:
        return [self.hz(s) for s in chord(scale, degree, size, octave)]

    def note(self, scale: str, degree: int, octave: int = 0) -> float:
        return self.hz(scale_note(scale, degree, octave))

    # -------------------------------------------------------------- placement
    def music(self, x: np.ndarray, t0: float, g: float = 1.0, p: float = 0.0, send: float = 0.3, label: str = "") -> None:
        """Place a sound of the music at t0 seconds, with gain g, pan p and a share for the hall."""
        x = ring_out(to_stereo(np.asarray(x, dtype=np.float64), p), TAIL_FLOOR_DB, TAIL_RELEASE_S)
        s = samples(t0)
        if s < 0:
            x, s = x[-s:], 0
        x = x[: max(0, self.n - s)] * g
        self.dry[s : s + len(x)] += x
        self.send[s : s + len(x)] += x * send
        if label:
            self.events.append({"t": round(t0, 3), "bus": "music", "what": label})

    def effect(self, name: str, t: float, g: float = 1.0, p: float = 0.0, *, story: bool = False, id: str = "", what: str = "") -> None:
        """Place an effect by its name (sfx.FOLEY). The channel decides how loud it lies: g only makes it
        softer. One it does not keep is not played, only noted. `story`: the moment turns on it."""
        keep = config()["sound"]["keep"]["effects"]
        if name not in keep["clear"] + keep["soft"]:
            if name not in X.FOLEY:
                raise ValueError(f"no foley sound for event type {name!r} (known: {sorted(X.FOLEY)})")
            self.unheard.append(f"{name}@{round(t, 3)}")
            return
        x = np.asarray(X.effect(name), dtype=np.float64)
        event = {"t": round(t - 0.004, 3), "bus": "effects", "what": what or f"effect:{name}", "id": id or f"{name}-{len(self.effects)}", "sound": name}
        self.events.append(event)
        self.effects.append(dict(event=event, x=x, start=samples(t - 0.004), g=min(1.0, g), p=p, soft=name in keep["soft"], story=story))

    # -------------------------------------------------------------- music moves
    def drone(self, t0: float, t1: float, notes=None, g: float = 0.75, period: float = 1.0, p: float = 0.0) -> None:
        """Tanpura drone (Pa Sa Sa Sa' by default) from t0 to t1."""
        notes = notes or [self.hz(-5), self.hz(0), self.hz(0), self.hz(-12)]
        k, t = 0, t0
        rng = np.random.default_rng(int(t0 * 1000) + 7)
        while t < t1:
            f = notes[k % len(notes)]
            self.music(I.tanpura_pluck(f), t + rng.uniform(-0.01, 0.01), g * (0.8 if k % 4 == 0 else 1.0), p + 0.25 * np.sin(k), send=0.35)
            t += period * (1.25 if k % 4 == 3 else 1.0)
            k += 1

    def pad(self, t0, t1, freqs, g=1.0, a=1.5, r=1.8, cutoff=1800, det=0.12, send=0.5, voices=5) -> None:
        """Sustained chord pad from t0 to t1 (attack a, release r)."""
        self.music(I.pad_tone(t1 - t0, freqs, a, r, cutoff, det, voices), t0, g, send=send)

    def melody(self, notes, instrument: str = "bansuri", g: float = 0.8, p: float = 0.0, send: float = 0.6) -> None:
        """notes: [(start, dur, freq, glide_from_freq_or_None), ...] on one of LEADS."""
        for st, du, f, gl in notes:
            self.music(LEADS[instrument](f, du, gl), st, g, p, send)

    def lead(
        self,
        t0: float,
        t1: float,
        mood: str,
        step_hz,
        instrument: str = "",
        g: float = 0.24,
        p: float = 0.0,
        seed: int = 0,
        beat: float = 0.9,
        start: int | None = None,
        n: int = 5,
        send: float = 0.6,
    ) -> int | None:
        """A through-composed melodic line from t0 to t1 in a mood (see melody.MOODS), on the mood's
        own instrument or another of LEADS. step_hz(k) gives the pitch of raag step k. The line breathes
        between phrases and lands on a resting note; it returns the step it ended on, so the next
        section's line can start from there and the melody carries across the cut."""
        instrument = instrument or M.MOODS[mood].lead
        notes = M.line((t1 - t0) / beat, mood, seed=seed, n=n, start=start)
        glides = M.ornaments(notes, mood, seed=seed)
        t, prev, last = t0, None, None
        for (k, b), gl in zip(notes, glides, strict=True):
            if k is not None:
                f = step_hz(k)
                du = b * beat * 0.98
                kan = step_hz(k + 1) if (not gl and b >= 2 and k % 2) else None
                x = LEADS[instrument](f, du, prev if gl and prev else None, kan)
                # each phrase swells and settles: louder on held notes, softer on passing ones
                self.music(x, t, g * (1.0 if b >= 2 else 0.85), p, send, label=instrument)
                prev, last = f, k
            else:
                prev = None
            t += b * beat
        return last

    def transitions(self, shots: list[dict] | None = None, g: float = 1.0) -> None:
        """The picture's changes of place, heard softly: air under a dissolve or a dip to black, a shimmer
        with a divine flash, wood and cloth with the doors, the cloth of the closing curtain. `shots` is
        the director's plan, [{t0, in: {kind, dur}}]; by default the film's own."""
        for sh in self.shots if shots is None else shots:
            tr = sh.get("in") or {}
            kind, dur, t = tr.get("kind"), float(tr.get("dur") or 0.0), float(sh["t0"])
            for name, at in TRANSITIONS.get(kind, ()):
                self.effect(name, max(0.0, t + at * dur), 0.6 * g, what=f"transition:{kind}")

    def arpeggio(self, t0: float, t1: float, freqs, step: float = 0.3, g: float = 0.5, instrument: str = "santoor", send: float = 0.45) -> None:
        """Repeating broken chord (santoor or sitar) with accents on each 4th note."""
        k, t = 0, t0
        while t < t1 - 0.01:
            f = freqs[k % len(freqs)]
            x = I.santoor(f) if instrument == "santoor" else I.sitar_pluck(f)
            self.music(x, t, g * (1.24 if k % 4 == 0 else 1.0), 0.35 * np.sin(k * 0.9), send)
            k += 1
            t += step

    def theka(self, t0: float, t1: float, step: float = 0.3, pattern=("ge", "na", "na", "na", "ge", "na", "na", "na"), g: float = 1.0) -> None:
        """Tabla groove: ge = bayan, na = dayan, tin = damped dayan, '-' = rest."""
        for k, bt in enumerate(np.arange(t0, t1, step)):
            kind = pattern[k % len(pattern)]
            if kind == "ge":
                self.music(I.tabla_ge(), bt, 0.42 * g, -0.25, 0.12)
            elif kind == "na":
                self.music(I.tabla_na(500 + 30 * (k % 3)), bt, 0.28 * g, 0.25, 0.12)
            elif kind == "tin":
                self.music(I.tabla_tin(), bt, 0.3 * g, 0.2, 0.1)

    def heartbeat_drum(self, t0: float, t1: float, every: float = 1.0, g: float = 0.35, grow: float = 0.05) -> None:
        """Slow low drum pulse (doubled like a heartbeat) that builds in level."""
        for k, bt in enumerate(np.arange(t0, t1, every)):
            self.music(I.drum_low(90, 45, 0.4, 0.2), bt, g + grow * k)
            self.music(I.drum_low(90, 45, 0.3, 0.2), bt + 0.28, (g + grow * k) * 0.57)

    def ostinato(self, t0: float, t1: float, freqs, step: float = 0.25, g: float = 0.22, bar: int = 8) -> None:
        """Driving low-string ostinato; cycles through freqs every `bar` steps."""
        for k, bt in enumerate(np.arange(t0, t1, step)):
            f = freqs[(k // bar) % len(freqs)]
            self.music(I.string_note(f, step * 0.96), bt, g * (1.1 if k % 4 == 0 else 0.7), send=0.15)

    def bell(self, t0, semi=24, g=0.45, p=0.0, dur=5.0) -> None:
        self.music(I.bell(self.hz(semi), dur), t0, g, p, send=0.75)

    def conch(self, t0, g=0.75) -> None:
        self.music(I.conch(3.4, self.hz(0)), t0, g, send=0.5, label="shankh")

    def brass(self, t0, freqs, dur, g=0.9, cut0=400, cut1=3200, a=0.25, send=0.4) -> None:
        self.music(I.brass(freqs, dur, 1.0, cut0, cut1, a), t0, g, send=send)

    # -------------------------------------------------------------- the story's moments
    def build_into(self, t_hit: float, dur: float = 1.8, damru: bool = True, g: float = 0.75) -> None:
        """What leads the ear into a big moment landing at t_hit: a rush of air and a damru roll."""
        self.effect("whoosh", t_hit - 0.48, g)
        if damru:
            self.music(I.damru_roll(dur * 0.97, 6, 26), t_hit - dur, g * 0.6, send=0.3)

    def hit(self, t: float, size: float = 1.0) -> None:
        """A big moment: a soft impact over the low drum."""
        self.effect("impact", t, size)
        self.music(I.drum_low(100, 48, 0.5, 0.12), t, size * 0.7, send=0.45)

    def thunder(self, t: float, g: float = 0.75, drum: bool = True) -> None:
        """The vajra strikes, over the low drum."""
        self.effect("vajra", t, g, story=True)
        if drum:
            self.music(I.drum_low(100, 48, 0.5, 0.12), t, g * 0.7, send=0.45)

    def colour(self, section: str, semitones) -> None:
        """Give a section its own chord in the bed, in semitones over Sa, instead of its mood's."""
        self.colours[section] = tuple(semitones)

    # -------------------------------------------------------------- South Indian instruments
    def veena(self, notes, g: float = 0.7, p: float = -0.2, send: float = 0.4) -> None:
        """notes: [(start, freq, gamaka_semitones), ...] plucked on the veena."""
        for st, f, gam in notes:
            self.music(I.veena_pluck(f, 2.8, 0.6, gam), st, g, p, send)

    def nadaswaram(self, notes, g: float = 0.7, p: float = 0.15, send: float = 0.5) -> None:
        """notes: [(start, dur, freq, glide_from_or_None), ...] on the nadaswaram."""
        for st, du, f, gl in notes:
            self.music(I.nadaswaram(f, du, 1.0, gl), st, g, p, send, label="nadaswaram")

    def mridangam_pattern(self, t0: float, t1: float, pattern, step: float, g: float = 1.0, f: float | None = None) -> None:
        """Lay a mridangam pattern ('thom', 'nam', 'dhin', 'ta', 'chapu', 'gumki', '-' = rest)
        from t0 to t1 on a grid of `step` seconds."""
        f = f or self.hz(12)
        k, t = 0, t0
        while t < t1 - 1e-6:
            st = pattern[k % len(pattern)]
            if st != "-":
                gain = {"thom": 0.55, "gumki": 0.5, "dhin": 0.5, "nam": 0.42, "chapu": 0.36, "ta": 0.34}[st]
                self.music(I.mridangam(st, f), t, gain * g * (1.15 if k % len(pattern) == 0 else 1.0), -0.12, 0.12)
            k += 1
            t += step

    def talam(self, times, g: float = 0.5, damp_every: int = 2) -> None:
        """Cymbal strokes at times; every `damp_every`-th is choked (the ta-ki pair)."""
        for k, t in enumerate(times):
            self.music(I.talam(1.4, damp=bool(damp_every) and k % damp_every == 1), t, g, 0.3, 0.3)

    def shruti(self, t0: float, t1: float, semis=(0, 7, 12), g: float = 1.0) -> None:
        """Reed drone box on Sa-Pa-Sa' (or any semitones) from t0 to t1."""
        self.music(I.shruti_box([self.hz(x) for x in semis], t1 - t0, 1.0), t0, g, send=0.3)

    # -------------------------------------------------------------- shape
    def bridge(self, t_cut: float, kind: str, x: np.ndarray, length: float = 1.0, g: float = 1.0, label: str = "") -> None:
        """A sound of the music across a cut. J: the next shot's sound x starts `length` s before the cut.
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
        self.music(x, t0, g, send=0.25, label=label or f"bridge:{kind}")
        k = samples(t_cut - t0)
        source = ring_out(np.asarray(x), TAIL_FLOOR_DB, TAIL_RELEASE_S) * g
        self.bridges.append(
            {
                "t": round(t_cut, 3),
                "kind": kind,
                "sound": label,
                "start": t0,
                "end": t0 + len(x) / SR,
                "before": rms_db(source[max(0, k - samples(0.18)) : k]),
                "after": rms_db(source[k : k + samples(0.18)]),
            }
        )

    def foley(self, events: list[dict]) -> None:
        """The sound of every timeline event ({t, type, material, gain, pan}) whose sound the channel keeps,
        so picture and sound come from one source of times. The rest are seen and not heard."""
        for i, e in enumerate(events):
            self.effect(
                e.get("material") or e["type"],
                float(e["t"]),
                float(e.get("gain", 1.0)),
                float(e.get("pan", 0.0)),
                story=e.get("priority") == "story",
                id=e.get("id") or f"{e['type']}-{i}",
                what=f"foley:{e['type']}",
            )

    def beat(self, n: float) -> float:
        """Time of beat n on the episode's tempo map (needs the timeline)."""
        if not self.timeline:
            raise ValueError("no tempo map: this episode has no 03_timeline.yaml")
        return float(self.timeline.get("offset", 0.0)) + n * 60.0 / float(self.timeline["bpm"])

    # -------------------------------------------------------------- render
    def _acts(self) -> tuple[list, list]:
        """When the bed changes colour and place: with the timeline's sections."""
        secs = (self.timeline or {}).get("sections") or [{"id": "", "t": 0.0}]
        colours, places = [], []
        for s in secs:
            chord_ = self.colours.get(s["id"]) or colour_of(s.get("mood", ""), self.mode)
            for acts, value in ((colours, chord_), (places, s.get("environment", ""))):
                if not acts or acts[-1][1] != value:
                    acts.append((float(s["t"]), value))
        return colours, places

    def _place_effects(self, voice: float, hall: np.ndarray) -> np.ndarray:
        """Every effect at its own level under where the voice will stand; the soft ones mostly from the hall."""
        out, send = np.zeros((self.n, 2)), np.zeros((self.n, 2))
        under = config()["sound"]["effects_under_voice_db"]
        for k in self.effects:
            down = max(under["clear"], under["soft" if k["soft"] else "clear"] - (6 if k["story"] else 0))
            x = ring_out(to_stereo(lp(k["x"], 6000, 2) if k["soft"] else k["x"], k["p"]), TAIL_FLOOR_DB, TAIL_RELEASE_S)
            x *= voice * db(-down) * k["g"] / max(1e-9, loudest(x))
            a = k["start"]
            if a < 0:
                x, a = x[-a:], 0
            x = x[: max(0, self.n - a)]
            dry, wet = (0.7, 0.6) if k["soft"] else (0.95, 0.25)
            out[a : a + len(x)] += x * dry
            send[a : a + len(x)] += x * wet
            k["placed"] = (a, x * dry)
        return out + convolve_stereo(send, hall) * 0.5

    def render(self, out_path: Path, stems_dir: Path | None = None) -> dict:
        mix = config()["sound"]
        played, by_hand = sorted(I.PLAYED), sorted(X.MADE)
        hall = hall_ir()
        colours, places = self._acts()
        bed, send = steady_bed(self.n, self.tonic, colours, places, self.seed)
        bed += convolve_stereo(send, hall) * 0.4
        music = self.dry + convolve_stereo(self.send, hall) * 0.5
        if np.any(music):
            music = levelled(music)
            music *= rms(bed) / rms(music)
        bed *= db(-mix["bed_under_music_db"])
        for p in (self.timeline or {}).get("pauses", []):
            w = np.clip(np.minimum((self.ts - p["start"] + 0.65) / 0.65, (p["end"] + 0.8 - self.ts) / 0.8), 0, 1)
            music *= db(-p["depth_db"] * (0.5 - 0.5 * np.cos(w * np.pi)))[:, None]
        effects = self._place_effects(rms(bed + music) * db(mix["voice_over_background_db"]), hall)
        breath = np.clip(np.minimum(self.ts / FADE_IN, (self.duration - self.ts) / FADE_OUT), 0, 1)
        fade = 0.5 - 0.5 * np.cos(np.pi * breath)
        parts = {k: hp(x, 28, 2) * fade[:, None] for k, x in (("bed", bed), ("music", music), ("effects", effects))}
        total = sum(parts.values())
        peak = float(np.abs(total).max()) or 1.0
        norm = 0.89 / peak
        for k in self.effects:
            a, x = k.pop("placed")
            source = x * norm
            rendered = source * fade[a : a + len(x), None]
            n = samples(0.02)  # a trace of this effect alone, even when several sound together
            k["event"].update(
                start=a / SR,
                end=(a + len(x)) / SR,
                source_db=rms_db(source),
                rendered_db=rms_db(rendered),
                trace_db=[rms_db(rendered[i : i + n]) for i in range(0, len(rendered), n)],
            )
        out_path.parent.mkdir(parents=True, exist_ok=True)
        sf.write(str(out_path), total * norm, SR, subtype="FLOAT")
        if stems_dir:
            stems_dir.mkdir(parents=True, exist_ok=True)
            for old in stems_dir.glob("*.wav"):
                old.unlink()  # a stem of an earlier render is no part of this one
            for name, x in parts.items():
                sf.write(str(stems_dir / f"{name}.wav"), x * norm, SR, subtype="FLOAT")
        return {
            "raw_peak": round(peak, 4),
            "duration_sec": self.duration,
            "events": self.events,
            "unheard": self.unheard,
            "bridges": self.bridges,
            "instruments": played,
            "made_by_hand": by_hand,
            "places": [{"t": t, "name": name} for t, name in places if name],
            "colours": [{"t": t, "semitones": list(c)} for t, c in colours],
            "pauses": (self.timeline or {}).get("pauses", []),
        }


def rms(x: np.ndarray) -> float:
    return float(np.sqrt((x * x).mean()) + 1e-12)


def loudest(x: np.ndarray, win: float = 0.05) -> float:
    """The level of a sound's loudest `win` seconds."""
    w = min(len(x), samples(win))
    p = np.cumsum(np.concatenate([[0.0], (x * x).mean(axis=1)]))
    return float(np.sqrt((p[w:] - p[:-w]).max() / w))


def levelled(x: np.ndarray) -> np.ndarray:
    """The music at one steady level: its quiet stretches lifted, its loud ones held, too slowly to hear."""

    def smooth(y, sec):
        k = np.hanning(samples(sec))
        return fftconvolve(y, k / k.sum(), "same")

    lv = np.sqrt(np.maximum(smooth((x * x).mean(axis=1), LEVEL_S), 1e-14))
    usual = float(np.median(lv[lv > lv.max() * 0.05]))
    gain = np.clip(usual / np.maximum(lv, usual * 0.05), *LEVEL_GAIN)
    edge = np.maximum(smooth(np.ones(len(x)), LEVEL_GLIDE_S), 1e-6)  # the first and last seconds have less to average
    return x * (smooth(gain, LEVEL_GLIDE_S) / edge)[:, None]


# the instruments that can carry a line: a note of `du` seconds at f, gliding in from `gl`
LEADS = {
    "bansuri": lambda f, du, gl=None, kan=None: lp(I.bansuri(f, du, glide_from=gl, kan=kan), 4200, 1),
    "ravanhatta": lambda f, du, gl=None, kan=None: lp(I.ravanhatta(f, du, glide_from=gl), 3200, 1),
    "santoor": lambda f, du, gl=None, kan=None: I.santoor(f, 3.2),
    "veena": lambda f, du, gl=None, kan=None: I.veena_pluck(f, max(2.4, du * 1.5)),
    "sitar": lambda f, du, gl=None, kan=None: I.sitar_pluck(f, max(2.4, du * 1.5)),
}

# what is heard as the picture changes place: (effect, when it starts, in lengths of the transition)
TRANSITIONS = {
    "dissolve": (("whoosh", -0.9),),
    "dip": (("whoosh", -1.0),),
    "flash": (("soul", 0.0),),
    "doors": (("wood", -0.2), ("cloth", 0.0)),
    "curtain": (("cloth", 0.0),),
}


def rms_db(x):
    return round(float(10 * np.log10(np.mean(x * x) + 1e-12)), 2) if x.size else -120.0


__all__ = ["Score", "I", "X", "SCALES", "hz", "tt", "SR"]
