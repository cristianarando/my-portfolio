import { clamp } from "./noise.js";

export function createTelemetryDisplay(element, labels) {
  const grav = element.querySelector("[data-monolith-grav]");
  const note = element.querySelector("[data-monolith-grav-note]");
  const mag = element.querySelector("[data-monolith-mag]");
  const aloft = element.querySelector("[data-monolith-aloft]");
  const sig = element.querySelector("[data-monolith-sig]");
  let nextUpdateTime = 0;

  return {
    setSuspended(suspended) {
      if (note) {
        note.textContent = suspended
          ? labels.gravSuspended
          : labels.gravNominal;
      }
    },
    update({ time, rockFields, rocks, rockCount, weightlessness }) {
      if (time < nextUpdateTime) return;
      nextUpdateTime = time + 0.12;

      let objectsAloft = 0;
      for (const field of rockFields) {
        for (const rock of field.rocks) {
          if (rock.y > 0.04) objectsAloft++;
        }
      }
      const levitation = rocks.levitation;
      if (grav) {
        grav.textContent = (
          3.71 *
          (1 - clamp(Math.max(levitation, weightlessness * 0.97), 0, 1))
        ).toFixed(2);
      }
      if (aloft) {
        aloft.textContent = `${String(objectsAloft).padStart(3, "0")} / ${rockCount}`;
      }
      if (mag) {
        mag.textContent = `${(
          1.2 +
          weightlessness * 41.8 +
          Math.sin(time * 5) * weightlessness * 1.5
        ).toFixed(1)} µT`;
      }
      if (sig) {
        sig.textContent =
          weightlessness > 0.5 ? labels.signalActive : labels.signalIdle;
      }
    },
  };
}
