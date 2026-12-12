/**
 * The looks the stage can draw in (engine/kit/stage.js). Each is a kit with the same contract;
 * a blocking names one (06_blocking.yaml `look`, the same as the bible's).
 *
 *   tholu   Andhra leather shadow puppets on a lamp-lit cloth (on ones)
 *   ink     a Kalighat pat: brush and wash on handmade paper (on twos, the line boils)
 */
import * as tholu from "./tholu/kit.js";
import * as ink from "./ink/kit.js";

export const LOOKS = { tholu, ink };
