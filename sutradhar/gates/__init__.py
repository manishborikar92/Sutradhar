"""Quality gates: pure checks that return a GateResult and never render or write.

    preproduction   the documents each role hands on (brief, story, bible, timeline)
    research        the dossier quotes its sources; every script line rests on a quoted fact
    sound           the rendered score and mix: every event heard, hushes that ring out, no dropouts
    continuity      the sound across bridges and transitions, and the delivered video's sync
    cast            the characters: each recognisable, unlike any other, the same in every film
    film            the picture: the director's plan, who is on screen when the story says, and the
                    rendered film measured against the reference films' motion and framing

Thresholds live next to the checks that use them, each with its reason.
"""

from .cast import gate_cast  # noqa: F401
from .common import FRAME, SAFE, GateResult, H, W, report_text  # noqa: F401
from .film import gate_continuity, gate_plan, gate_render, measure  # noqa: F401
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
    BED_GAP_DB,
    BED_GAP_S,
    CUT_DROP_DB,
    CUT_WINDOW_S,
    DEAD_AIR_DB,
    HUSH_RING_SHARE,
    abrupt_cuts,
    band_balance,
    dead_air,
    fast_falls,
    gate_mix,
    gate_sound,
    measure_silences,
    music_gaps,
    stops_while_ringing,
    window_db,
)
