export const qualityPresets = Object.freeze({
  balanced: Object.freeze({
    terrainSegments: 280,
    bloomLevels: 5,
    maxDpr: 1.5,
    mountainProfile: "balanced",
    surfaceDustCount: 1500,
    windDustCount: 2400,
  }),
  light: Object.freeze({
    terrainSegments: 144,
    bloomLevels: 3,
    maxDpr: 1.15,
    mountainProfile: "light",
    surfaceDustCount: 900,
    windDustCount: 1400,
  }),
});

export function createAdaptiveResolution(targetFps) {
  const budget = 1 / targetFps;
  let scale = 1;
  let elapsed = 0;
  let frames = 0;
  let longestFrame = 0;
  let slowSeconds = 0;
  let steadySeconds = 0;
  let retryDelay = 0;

  return {
    get scale() {
      return scale;
    },
    sample(delta) {
      if (delta <= 0) return false;
      elapsed += delta;
      frames++;
      longestFrame = Math.max(longestFrame, delta);
      if (elapsed < 1 || frames < 2) return false;

      // Ignore one stall per window (texture uploads, tab switching, GC).
      const mean = (elapsed - longestFrame) / (frames - 1);
      const windowTime = Math.min(elapsed, 1.25);
      elapsed = longestFrame = frames = 0;
      slowSeconds = mean > budget * 1.2 ? slowSeconds + windowTime : 0;
      steadySeconds = mean <= budget * 1.08 ? steadySeconds + windowTime : 0;
      retryDelay = Math.max(0, retryDelay - windowTime);
      if (slowSeconds >= 2 && scale > 0.55) {
        scale = Math.max(0.55, scale - 0.15);
        slowSeconds = 0;
        retryDelay = 8;
        return true;
      }
      if (steadySeconds >= 5 && retryDelay === 0 && scale < 1) {
        scale = Math.min(1, scale + 0.1);
        steadySeconds = 0;
        return true;
      }
      return false;
    },
  };
}
