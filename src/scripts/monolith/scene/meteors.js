import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  LineBasicMaterial,
  LineSegments,
} from "three";

/**
 * Lightweight atmospheric micrometeoroid streaks above the distant mountain horizon.
 * Uses a single LineSegments draw call (6 slots) for pure astrophysical ambiance.
 */
export function createMeteors({
  reducedMotion = false,
  color = "#e8dcca",
} = {}) {
  const count = 4;
  const positions = new Float32Array(count * 6);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));

  const material = new LineBasicMaterial({
    color: new Color(color),
    transparent: true,
    opacity: 0.55,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  });

  const lines = new LineSegments(geometry, material);
  lines.frustumCulled = false;
  lines.visible = !reducedMotion;

  const slots = Array.from({ length: count }, (_, idx) => ({
    active: false,
    wait: 4 + idx * 3.8 + Math.random() * 5,
    age: 0,
    duration: 0.7,
    x0: 0,
    y0: 0,
    z0: 0,
    vx: 0,
    vy: 0,
    len: 0,
  }));

  function spawn(slot) {
    slot.active = true;
    slot.age = 0;
    slot.duration = 0.55 + Math.random() * 0.45;
    slot.x0 = (Math.random() - 0.5) * 260;
    slot.y0 = 42 + Math.random() * 48;
    slot.z0 = -240 - Math.random() * 60;
    const dir = Math.random() < 0.5 ? -1 : 1;
    slot.vx = dir * (48 + Math.random() * 42);
    slot.vy = -(18 + Math.random() * 16);
    slot.len = 0.22 + Math.random() * 0.16;
  }

  lines.update = (dt) => {
    if (reducedMotion) return;
    let dirty = false;
    for (let i = 0; i < count; i++) {
      const slot = slots[i];
      const base = i * 6;
      if (!slot.active) {
        slot.wait -= dt;
        if (slot.wait <= 0) {
          spawn(slot);
          dirty = true;
        }
        continue;
      }
      dirty = true;
      slot.age += dt;
      const t = slot.age / slot.duration;
      if (t >= 1) {
        slot.active = false;
        slot.wait = 6 + Math.random() * 9;
        positions.fill(0, base, base + 6);
        continue;
      }
      const headX = slot.x0 + slot.vx * slot.age;
      const headY = slot.y0 + slot.vy * slot.age;
      const tailScale = slot.len * Math.sin(Math.PI * t);
      positions[base] = headX;
      positions[base + 1] = headY;
      positions[base + 2] = slot.z0;
      positions[base + 3] = headX - slot.vx * tailScale;
      positions[base + 4] = headY - slot.vy * tailScale;
      positions[base + 5] = slot.z0;
    }
    if (dirty) {
      geometry.attributes.position.needsUpdate = true;
    }
  };

  return lines;
}
