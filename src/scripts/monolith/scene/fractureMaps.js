import { Texture, ClampToEdgeWrapping } from "three";
import { assetUrl } from "./assetUrl.js";

async function readMap(name, signal) {
  const url = assetUrl(`/monolith/monolith/${name}.webp`);
  let image;
  if (typeof createImageBitmap === "function") {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error("Could not load " + name);
    const blob = await response.blob();
    signal.throwIfAborted();
    image = await createImageBitmap(blob, {
      imageOrientation: "flipY",
      colorSpaceConversion: "none",
      premultiplyAlpha: "none",
    });
  } else {
    image = new Image();
    image.src = url;
    await image.decode();
  }
  if (signal.aborted) {
    image.close?.();
    signal.throwIfAborted();
  }
  const texture = new Texture(image);
  texture.flipY = typeof image.close !== "function";
  texture.anisotropy = 16;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

function release(textures) {
  for (const texture of textures) {
    texture.dispose();
    texture.image?.close?.();
  }
}

async function readPair(suffix, signal) {
  const pair = await Promise.allSettled(
    ["front_a", "front_b"].map((name) => readMap(name + suffix, signal)),
  );
  const textures = pair
    .filter((result) => result.status === "fulfilled")
    .map((result) => result.value);
  const failure = pair.find((result) => result.status === "rejected");
  if (failure || signal.aborted) {
    release(textures);
    signal.throwIfAborted();
    throw failure.reason;
  }
  return textures;
}

export async function createFractureMaps(
  signal,
  { light = false, maxTextureSize = Infinity } = {},
) {
  const lifetime = new AbortController();
  const suffix = !light && maxTextureSize >= 4608 ? "" : "_light";
  let maps = [];
  let requested = false;
  let pending;

  function dispose() {
    signal?.removeEventListener("abort", dispose);
    lifetime.abort();
    release(maps);
    maps = [];
  }

  signal?.throwIfAborted();
  signal?.addEventListener("abort", dispose, { once: true });

  try {
    maps = await readPair("_preview", lifetime.signal);
    lifetime.signal.throwIfAborted();
  } catch (error) {
    dispose();
    throw error;
  }

  return {
    initial: maps,
    dispose,
    requestDetail(onSwap) {
      if (requested || lifetime.signal.aborted || maxTextureSize < 2304)
        return pending;
      requested = true;
      pending = readPair(suffix, lifetime.signal)
        .then((high) => {
          if (lifetime.signal.aborted) {
            release(high);
            return;
          }
          const previous = maps;
          maps = high;
          try {
            onSwap(...high);
          } finally {
            release(previous);
          }
        })
        .catch((error) => {
          if (!lifetime.signal.aborted) {
            console.warn("Keeping fracture previews", error);
          }
        });
      return pending;
    },
  };
}
