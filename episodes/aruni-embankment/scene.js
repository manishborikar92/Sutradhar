/**
 * आरुणि: the boy who lay down in a broken field bank. Built on the scene kit in the ink look;
 * the film is data in 06_blocking.yaml. Code here only for what the blocking cannot say.
 */
import * as CUES from "./cues.js";
import { stage } from "./engine/kit/stage.js";
import { m } from "./engine/world.js";

const { lie: LIE, rise: RISE } = CUES.TIMELINE.cues;
const ramp = (v) => Math.min(1, Math.max(0, v));

stage(CUES, {
  actors: {
    // lying in the gap, his body rests on the wet floor of the breach, not under it: the lie
    // pose turns him about the hip, so lift him by about his head's radius while he lies
    aruni: (t, s) => {
      // eased in over the lie (06_blocking.yaml: kneels at lie+0.1, then lies, reached at lie+1.46 over 1.3 s), and out
      // before the stand that ends on the rise begins, so his feet meet the ground
      const k = ramp((t - (LIE + 0.157)) / 1.3) * ramp((RISE - 0.15 - t) / 0.3);
      return k > 0 ? { ...s, y: (s.y ?? 0) + m(0.11) * k } : s;
    },
  },
}).mount();
