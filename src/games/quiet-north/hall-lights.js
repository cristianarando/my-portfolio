import { NightShift } from "./hotel.js";

// Project actual mesh depth from the lamp, only while the player is nearby.
// The light-space texture is never allocated by the GPU on the bedroom route.
export function hotelLights(T, root, uniforms, stageMat, clothMat) {
  const shadow = new T.WebGLRenderTarget(1, 1);
  shadow.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
  shadow.depthTexture.magFilter = shadow.depthTexture.minFilter =
    T.NearestFilter;
  const lens = new T.PerspectiveCamera(51, 1, 0.046, 29);
  lens.layers.set(6);
  const axis = new T.Vector3();
  const caster = new T.MeshDepthMaterial({
    side: T.FrontSide,
    depthPacking: T.BasicDepthPacking,
  });
  caster.colorWrite = false;
  const matrix = new T.Matrix4();
  const width = 384,
    height = 232,
    pixels = new Uint8Array(width * height).fill(255);
  for (const o of [...NightShift.walls, ...NightShift.props]) {
    const left = Math.max(0, Math.floor((o.x0 + 18.4) * 10)),
      right = Math.min(width, Math.ceil((o.x1 + 20) * 10));
    const low = Math.max(0, Math.floor((o.y0 - 0.2) * 10)),
      high = Math.min(height, Math.ceil((o.y1 + 1.4) * 10));
    for (let i = low; i < high; i++)
      for (let j = left; j < right; j++) {
        const x = j * 0.1 + 0.05 - 19.2,
          y = i * 0.1 + 0.05 - 0.6;
        const d = Math.hypot(
          Math.max(0, Math.abs(o.x - x) - o.w / 2),
          Math.max(0, Math.abs(o.y - y) - o.d / 2),
        );
        const amount = o.kind === "table" || o.kind === "bed" ? 0.56 : 0.85;
        pixels[i * width + j] *= 1 - amount * Math.exp(-4.9 * d);
      }
  }
  const ao = new T.DataTexture(pixels, width, height, T.RedFormat);
  ao.magFilter = ao.minFilter = T.LinearFilter;
  ao.needsUpdate = true;
  Object.assign(uniforms, {
    shadowOn: { value: 0 },
    shadowMode: { value: 1 },
    shadowTexel: { value: 1 / 512 },
    lampView: { value: matrix },
    lampDepth: { value: null },
    floorAO: { value: ao },
  });
  root.traverse((m) => {
    if (
      m.isMesh &&
      !m.userData.noShadow &&
      (m.material === stageMat || m.material === clothMat || m.userData.caster)
    )
      m.layers.enable(6);
  });
  const lastBo = new T.Vector3(NaN, NaN, NaN);
  const lastBd = new T.Vector3(NaN, NaN, NaN);
  let lastRes = 0,
    lastGate = -1,
    lastLeaves = -1,
    lastBreaker = -1,
    lastReturn = -1,
    lastMask = -1;
  return {
    project(r, w, south = 0, guardDirty = false, wingMask = 3) {
      const y = w.player.y;
      const mode = w.shadowMode ?? (w.economy || w.softPost ? 0 : 1);
      const res = mode >= 2 ? 768 : 512;
      const enabled =
        mode > 0 && w.light && w.torchOwned && y > 183 && y < 218 && !w.under;
      uniforms.shadowOn.value = +enabled;
      uniforms.shadowMode.value = mode;
      uniforms.shadowTexel.value = 1 / res;
      if (!enabled) {
        if (shadow.width > 1) {
          shadow.setSize(1, 1);
          uniforms.lampDepth.value = null;
          lastRes = 0;
        }
        return;
      }
      if (shadow.width !== res) {
        shadow.setSize(res, res);
        lastRes = 0;
      }
      const h = w.hall;
      const bo = uniforms.bo.value,
        bd = uniforms.bd.value;
      const same =
        !w.reel &&
        lastRes === res &&
        !guardDirty &&
        wingMask === lastMask &&
        Math.abs(bo.x - lastBo.x) < 1e-4 &&
        Math.abs(bo.y - lastBo.y) < 1e-4 &&
        Math.abs(bo.z - lastBo.z) < 1e-4 &&
        Math.abs(bd.x - lastBd.x) < 1e-4 &&
        Math.abs(bd.y - lastBd.y) < 1e-4 &&
        Math.abs(bd.z - lastBd.z) < 1e-4 &&
        h.gate === lastGate &&
        south === lastLeaves &&
        (h.breaker || 0) === lastBreaker &&
        (h.returnDoor || 0) === lastReturn;
      if (same) return;
      lastRes = res;
      lastMask = wingMask;
      lastBo.copy(bo);
      lastBd.copy(bd);
      lastGate = h.gate;
      lastLeaves = south;
      lastBreaker = h.breaker || 0;
      lastReturn = h.returnDoor || 0;
      lens.position.copy(bo);
      axis.copy(bo).add(bd);
      lens.up.set(0, 0, 1);
      lens.lookAt(axis);
      lens.updateMatrixWorld();
      matrix.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse);
      const prev = r.getRenderTarget();
      root.overrideMaterial = caster;
      r.setRenderTarget(shadow);
      r.render(root, lens);
      root.overrideMaterial = null;
      r.setRenderTarget(prev);
      uniforms.lampDepth.value = shadow.depthTexture;
    },
    dispose() {
      caster.dispose();
      shadow.dispose();
      ao.dispose();
    },
  };
}
