"""Quality gates: pure checks that return a GateResult and never render or write.

    preproduction   the documents each role hands on (brief .. timeline), before anything is made
    research        the dossier quotes its sources; every script line rests on a quoted fact
    sound           the rendered pre-mix: every event heard, hushes that ring out, no dropouts
    picture         probed frames: size, visibility, scale, feet, contacts, acting, sky, camera

Thresholds live next to the checks that use them, each with its reason.
"""

from .blocking import gate_blocking  # noqa: F401, E402
from .common import (  # noqa: F401
    FRAME,
    SAFE,
    GateResult,
    H,
    W,
    report_text,
)
from .engine_data import (  # noqa: F401
    PUPPET_JS,
    WORLD_JS,
    emotion_faces,
    world_kinds,
)
from .picture import (  # noqa: F401
    BLINK_MAX_S,
    CAM_ACCEL,
    CAM_ROT,
    CAM_SPEED,
    CAM_ZOOM,
    CLOSE_ENOUGH_M,
    CONTACT_M,
    CONTACT_TYPES,
    FACE_FIELDS,
    FACE_WEIGHT,
    FEEL_SHARE,
    FEEL_TOL,
    FLIGHT_ANGLE,
    FLIGHT_HOLD_S,
    FLIGHT_SPEED,
    GROUND_DOWN_M,
    GROUND_UP_M,
    NOT_PHYSICAL,
    SCALE_TOL,
    SKY_SHOWN,
    SKY_SPEED,
    SOFT_ALPHA,
    SOFT_DEPTH,
    bare_legs,
    camera_problems,
    cloth_overlaps,
    contact_problems,
    face_distance,
    feeling_problems,
    flight_problems,
    frozen_faces,
    gate_picture,
    ground_problems,
    head_collisions,
    joint_pops,
    luma,
    on_screen_fraction,
    scale_problems,
    sharpness_problems,
    sky_motion_problems,
    sky_problems,
    subject_visibility,
    text_cover_problems,
    visible,
)
from .preproduction import (  # noqa: F401
    CLOSE,
    MAX_CUTS_PER_MIN,
    MIN_TAKE,
    aksharas,
    contrast_ratio,
    gate_art,
    gate_bible,
    gate_brief,
    gate_shots,
    gate_story,
    gate_timeline,
    read_time_needed,
)
from .research import CLIFFHANGERS, gate_read_through, gate_research, gate_script  # noqa: F401, E402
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
