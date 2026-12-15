/**
 * Starter scene, built on the scene kit. `python -m sutradhar new <slug>` copies it.
 *
 * The film is written as data in 06_blocking.yaml: the cast (archetypes from the house look's
 * cast library, engine/look/cast.js, dressed), the set, each actor's walks, turns, actions and feelings, the light, the
 * sky and the camera in each take. engine/kit/stage.js draws it, keeping the house rules:
 * every frame a pure function of t, every time from the documents (cues.js), the world in
 * metres, feet planted on the step events, one continuous world filmed in long takes.
 *
 * Write code here only for a signature moment no library move can play, as the second
 * argument of stage() (see engine/kit/stage.js):
 *
 *   stage(CUES, {
 *     actors: { hero: (t, s) => ({ ...s, pose: { ...s.pose, head: s.pose.head + 0.1 } }) },
 *     front(c, t, cam, rig) {},   // draw in front of the cast (world space)
 *   }).mount();
 */
import * as CUES from "./cues.js";
import { stage } from "./engine/kit/stage.js";

stage(CUES).mount();
