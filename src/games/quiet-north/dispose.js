const TEXTURE_KEYS = [
  "map",
  "alphaMap",
  "emissiveMap",
  "roughnessMap",
  "metalnessMap",
  "normalMap",
];

export function disposeTree(roots, options = {}) {
  const {
    scene = null,
    skipMaterials = null,
    extraGeometries = [],
    extraMaterials = [],
    extraTextures = [],
    disposeTextures = false,
    callObjectDispose = false,
    skipDispose = null,
  } = options;
  const list = Array.isArray(roots) ? roots : [roots];
  const geos = new Set(extraGeometries);
  const mats = new Set(extraMaterials);
  const texs = new Set(extraTextures);
  for (const root of list) {
    if (!root) continue;
    root.traverse((obj) => {
      if (obj.geometry) geos.add(obj.geometry);
      if (obj.material) {
        const materials = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        for (const m of materials) {
          if (!m || skipMaterials?.has(m)) continue;
          mats.add(m);
          if (disposeTextures) {
            for (const key of TEXTURE_KEYS) {
              if (m[key]?.isTexture) texs.add(m[key]);
            }
            if (m.uniforms) {
              for (const u of Object.values(m.uniforms)) {
                if (u?.value?.isTexture) texs.add(u.value);
                else if (Array.isArray(u?.value)) {
                  for (const item of u.value) {
                    if (item?.isTexture) texs.add(item);
                  }
                }
              }
            }
          }
        }
      }
      if (obj.isInstancedMesh) obj.dispose();
      else if (callObjectDispose && obj !== skipDispose) obj.dispose?.();
    });
    if (scene) scene.remove(root);
  }
  for (const t of texs) t?.dispose?.();
  for (const m of mats) m?.dispose?.();
  for (const g of geos) g?.dispose?.();
}

export function releaseCanvases(...canvases) {
  for (const canvas of canvases) {
    if (canvas) canvas.width = canvas.height = 0;
  }
}

export function uploadAndReleaseCanvas(renderer, entries) {
  for (const [texture, canvas] of entries) {
    if (renderer && texture) renderer.initTexture(texture);
    if (canvas) canvas.width = canvas.height = 0;
  }
}
