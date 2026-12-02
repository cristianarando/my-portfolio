export function createSceneSession(signal) {
  const disposers = [];
  function release() {
    for (const dispose of disposers.splice(0).reverse()) {
      try {
        dispose();
      } catch (error) {
        console.error("Scene cleanup", error);
      }
    }
  }
  signal.addEventListener("abort", release, { once: true });
  return {
    own(dispose) {
      if (signal.aborted) dispose();
      else disposers.push(dispose);
    },
    check() {
      signal.throwIfAborted();
    },
  };
}

export async function prepareScenePrograms(renderer, scene, camera, signal) {
  signal.throwIfAborted();
  renderer.compile(scene, camera);

  // Three r169's compileAsync keeps polling material properties after dispose().
  // Use its program readiness check, but let closing the portal cancel the wait.
  let timer;
  let wake;
  const stop = () => {
    clearTimeout(timer);
    wake();
  };
  signal.addEventListener("abort", stop, { once: true });
  try {
    do {
      await new Promise((resolve) => {
        wake = resolve;
        timer = setTimeout(resolve, 10);
      });
      signal.throwIfAborted();
    } while (renderer.info.programs.some((program) => !program.isReady()));
  } finally {
    signal.removeEventListener("abort", stop);
  }
}

export function releaseObjects(root) {
  const materials = new Set();
  const resources = new Set();
  const images = new Set();
  root.traverse((object) => {
    if (object.geometry) resources.add(object.geometry);
    if (object.isInstancedMesh) object.dispose();
    if (object.shadow) object.shadow.dispose();
    for (const material of [object.material].flat()) {
      if (material) materials.add(material);
    }
  });
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value?.isTexture) resources.add(value);
    }
    for (const uniform of Object.values(material.uniforms ?? {})) {
      if (uniform.value?.isTexture) resources.add(uniform.value);
    }
    material.dispose();
  }
  for (const resource of resources) {
    resource.dispose();
    if (resource.isTexture && resource.source?.data?.close) {
      images.add(resource.source.data);
    }
  }
  for (const image of images) image.close();
  root.clear();
}
