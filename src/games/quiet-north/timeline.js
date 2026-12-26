// A fixed direction in the world. The live view and the pre-rendered shot
// both aim at the same point, independent of aspect ratio or field of view.
export const kilonova = Object.freeze({
  yaw: -0.117,
  pitch: 0.568,
  ignition: 3.48,
  sound: 0.16,
});

// Leave the collision itself clear. The last question ends as the sky fades.
export const summitLines = [
  [1.02, "recognise"],
  [3.97, "neutronStars"],
  [8.36, "whyHere"],
  [10.95, "whereTo"],
];

// Both the film and a free look at the summit use the simulation clock.
export function advanceSummit(w, t) {
  const previous = w.collapse;
  w.collapse = t;
  if (previous < kilonova.sound && t >= kilonova.sound) w.fx("kilonova");
  for (const [at, id] of summitLines) if (previous < at && t >= at) w.say(id);
}

// Full-frame art-directed fade independent of the direction of gaze, including at t=14.
export function visibilityAt(t) {
  const u = Math.min(1, Math.max(0, (t - 12.91) / (14 - 12.91)));
  return 1 - u * u * (3 - 2 * u);
}
