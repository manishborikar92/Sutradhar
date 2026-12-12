# Held-back stories

Made-up scenes kept out of development. Nothing in the pipeline, its checks or its agent
instructions may be written, tuned or tested against them while it is being built. They are run
only to see whether the system works on stories it has not seen:

    python -m sutradhar quality selftest --held-back

or, under pytest, with `SUTRADHAR_HELD_BACK=1`.

When a held-back scene shows a gap, the gap is fixed in the system in general terms, never by
editing the scene. Once a scene has been used to find and fix a gap it counts as seen: move it
to `tests/fixtures/scenes/` and write a new held-back scene of a different kind in its place.

| Scene | Kind of story |
| --- | --- |
| lantern-prank | a prank quietly undone, with a silent witness |
| brass-pot | an animal fable: a monkey fooled by its own reflection |
