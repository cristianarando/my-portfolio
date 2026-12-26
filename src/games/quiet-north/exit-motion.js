import { hallX, hallZ } from "./geography.js";
import { clamp, mix, ramp } from "./math.js";

// The flight is sampled independently by the live model and the audio
// panner. The film player can suspend WebGL completely during this shot.
export const disarmAt = 6.39,
  releaseAt = 6.94;
const airtime = 0.57;
export const landingAt = releaseAt + airtime;
const bounceTime = 0.147;
export const reboundAt = landingAt + bounceTime;
export const railDrop = 9.927;
export const gateShut = railDrop + Math.sqrt((2 * 3.22) / 9.81);

export function gunPath(t) {
  const flight = clamp((t - releaseAt) / airtime);
  const age = airtime * flight;
  const slide = ramp(t, landingAt, landingAt + 0.349);
  const bounce = Math.sin(Math.PI * clamp((t - landingAt) / bounceTime));
  return {
    x: hallX + mix(-0.716, -2.544 - 0.391 * slide, flight),
    y: mix(208.789, 207.586 - 0.138 * slide, flight),
    z:
      hallZ +
      mix(1.575, 0.882, flight) +
      4.905 * age * (airtime - age) +
      0.044 * bounce,
    tilt: 0.194 * (1 - flight) + 0.137 * bounce,
    bank: mix(-0.641, -Math.PI / 2, flight) + 0.32 * bounce,
    spin: 2.589 + flight * 7.789 + 0.515 * slide,
  };
}
