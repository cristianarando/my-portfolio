import { AdditiveBlending, Sprite, SpriteMaterial } from "three";
import { smoothstep } from "./noise.js";

/** Interpolate the light's old position even at irregular frame rates. */
export function createLightHistory(delay = 0.48) {
  const trail = [];
  return (time, x) => {
    const target = time - delay;
    trail.push({ time, x });
    while (trail.length > 1 && trail[1].time <= target) trail.shift();
    const [a, b] = trail;
    if (!b || target <= a.time) return a.x;
    return a.x + ((b.x - a.x) * (target - a.time)) / (b.time - a.time);
  };
}

// The terrain shader projects the shadow. Only the star needs a sprite.
export function createSurfaceSignals(scene, sand, haloTexture) {
  const star = new Sprite(
    new SpriteMaterial({
      map: haloTexture,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      color: 0xffd3a4,
    }),
  );
  star.visible = false;
  star.scale.setScalar(1.24);
  scene.add(star);
  const history = createLightHistory();
  const lifetime = 6;
  let start = null;
  return (time, suspended, progress, pointerX) => {
    if (start === null && suspended && progress < 0.1) start = time;
    if (start === null || (time - start > lifetime && !star.visible)) return;
    const t = time - start;
    const strength =
      smoothstep(0, 0.36, t) *
      (1 - smoothstep(lifetime - 1, lifetime, t)) *
      (1 - smoothstep(0.075, 0.165, progress));
    // Leave the illuminated sky visible while the delayed shadow catches up.
    const x = Math.max(-1, Math.min(1, pointerX * 1.24));
    const delayed = history(time, x);
    star.visible = strength > 0;
    star.position.set(x * 6.4, 6.22, -6);
    star.material.opacity = strength * 3.6;
    sand.uAnomaly.value.set(strength, x, delayed);
  };
}
