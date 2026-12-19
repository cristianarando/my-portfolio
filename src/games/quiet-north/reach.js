// First-person curtain animation. Distances in metres, +Y points at the window.
function windowReach(THREE, material, scene, cloth) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const { sin, cos, PI, max, min, sqrt } = Math;
  const mix = (a, b, t) => a + (b - a) * t;
  function smooth(x) {
    x = max(0, min(1, x));
    return x * x * (3 - 2 * x);
  }
  function eye(w, base) {
    if (!w.reach) return base;
    const { t, yaw, pitch } = w.reach;
    const amount = smooth((t + 0.44) / 0.932) * (1 - smooth((t - 3.41) / 0.89));
    const side = smooth((t - 0.23) / 1.45) - 2 * smooth((t - 1.67) / 1.64);
    return {
      x: mix(base.x, 2 + 0.259 * side, amount),
      y: mix(base.y, 4.219, amount),
      z: mix(base.z, 1.728 + 0.014 * cos(t * 4), amount),
      yaw: base.yaw + amount * (0.211 * side - Math.atan2(sin(yaw), cos(yaw))),
      pitch: base.pitch + amount * (-0.086 - pitch + 0.018 * sin(t * 3.9)),
      lens: base.lens,
    };
  }
  function display(w) {
    if (!w?.reach || cloth.length < 2) return;
    // Sample the same interpolated frame as the curtains. Body04 uses both
    // points as grip targets so the reflected wrists follow the fabric too.
    const edges = (w.reach.edges ??= [V(), V()]);
    edges.forEach((v, i) => v.fromBufferAttribute(cloth[i].pos, 97 * 9));
  }
  return { eye, display };
}

export { windowReach };
