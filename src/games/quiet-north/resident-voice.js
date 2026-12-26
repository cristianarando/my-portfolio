import { ramp } from "./math.js";
import { hallX, hallY, hallZ } from "./geography.js";

// Each resident has one moving voice. Physical sounds (the plates, the
// hands on the floor and the shell) stay where they hit.
const names = ["lens", "ivory", "well"];
const gains = {
  Wake: 0.76,
  Breath: 0.51,
  Prime: 0.68,
  Strike: 0.81,
  Rush: 0.83,
  Pain: 0.68,
  Rage: 0.86,
  Death: 0.81,
};
const fallback = {
  Breath: "linen",
  Prime: "windup",
  Strike: "bellow",
  Rush: "breach",
  Pain: "burn",
  Rage: "bellow",
  Death: "unravel",
};
export const voiceCues = new Map();
names.forEach((name, index) => {
  for (const [phrase, gain] of Object.entries(gains))
    voiceCues.set(name + phrase, {
      index,
      gain,
      fallback: fallback[phrase] ?? ["unfold", "organ", "ward"][index],
    });
});

export function mouth(g) {
  if (g.exitTime != null) {
    const down = ramp(g.exitTime, 10.436, 10.744);
    return [
      hallX + g.x,
      hallY + g.y + 0.32 + 0.654 * down,
      hallZ + 1.85 - 1.672 * down,
    ];
  }
  const [x, y, z] = g.focus ?? [g.x, g.y, [1.83, 0.59, 1.55][g.i]];
  return [hallX + x, hallY + y, hallZ + z];
}

export function voice(w, g, phrase) {
  // Use the simulation clock. A reaction must not chatter under rapid fire,
  // nor can a background breath interrupt a charge or a dying cry.
  if (phrase === "Pain" && w.time < g.nextPain) return;
  // Keep the mechanical warning, but let a recent injury ring out over
  // the intake of breath. Launch and death always take priority.
  if (phrase === "Prime" && w.time < g.nextPrime) return;
  w.fx(names[g.i] + phrase, mouth(g));
  const cadence = [3.49, 2.94, 4.15][g.i];
  g.nextBreath =
    w.time + cadence * (g.enraged ? 0.8 : 1) + 0.31 * Math.sin(g.clock);
  if (phrase === "Rage" || phrase === "Pain") {
    g.nextPain = w.time + (phrase === "Rage" ? 1.64 : 0.93);
    g.nextPrime = w.time + (phrase === "Rage" ? 1.21 : 0.5);
  }
}
