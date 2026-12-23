"""Quality gates: pure checks that return a GateResult and never render or write.

    preproduction   the documents each role hands on (brief, story, bible, timeline)
    research        the dossier quotes its sources; every script line rests on a quoted fact
    sound           the rendered score and mix: one continuous whole, of the sounds the channel keeps
    continuity      the sound across bridges and transitions, and the delivered video's sync
    cast            the characters: each recognisable, unlike any other, the same in every film
    film            the picture: the director's plan, who is on screen when the story says, and the
                    rendered film measured against the reference films' motion and framing
    action          what the characters do, on every frame: arrows, hands, faces, sizes, shadows
    fresh           whether the film repeats the ones before it

A check is strict, or advice a film may go against with a written reason (common.ADVICE).

Thresholds live next to the checks that use them, each with its reason.
"""

from .action import gate_action  # noqa: F401
from .cast import gate_cast  # noqa: F401
from .common import ADVICE, FRAME, MIN_REASON, GateResult, report_text  # noqa: F401
from .film import gate_continuity, gate_plan, gate_render, measure  # noqa: F401
from .fresh import gate_fresh  # noqa: F401
from .preproduction import (  # noqa: F401
    aksharas,
    gate_bible,
    gate_brief,
    gate_story,
    gate_timeline,
    read_time_needed,
)
from .research import CLIFFHANGERS, gate_read_through, gate_research, gate_script  # noqa: F401
from .sound import (  # noqa: F401
    CUT_DROP_DB,
    CUT_WINDOW_S,
    DEAD_AIR_DB,
    abrupt_cuts,
    band_balance,
    breaks,
    dead_air,
    fast_falls,
    gate_mix,
    gate_sound,
    sinks,
    stops_while_ringing,
    window_db,
)
