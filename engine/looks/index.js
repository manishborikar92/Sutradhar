/**
 * The looks the stage can draw in (engine/kit/stage.js). Each is a kit with the same contract;
 * a blocking names one (06_blocking.yaml `look`, the same as the bible's).
 *
 *   tholu   Andhra leather shadow puppets on a lamp-lit cloth (on ones)
 *   ink     a Kalighat pat: brush and wash on handmade paper (on twos, the line boils)
 *   paper   Sanjhi cut paper in a paper theatre: layered pieces throwing shadows (on ones)
 *   scroll  a Rajasthani phad: flat colour and black line on cloth, lit by the bhopa's lamp (on threes)
 */
import * as tholu from "./tholu/kit.js";
import * as ink from "./ink/kit.js";
import * as paper from "./paper/kit.js";
import * as scroll from "./scroll/kit.js";

export const LOOKS = { tholu, ink, paper, scroll };
