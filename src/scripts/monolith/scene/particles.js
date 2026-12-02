import { CanvasTexture, SRGBColorSpace } from "three";
import { createNoise3D, fractalNoise } from "./noise.js";

function cloudTexture(size = 256, seed = 3) {
  const noise = createNoise3D(seed);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ox = x / size - 0.5;
      const oy = y / size - 0.5;
      const r = Math.sqrt(ox * ox + oy * oy) * 2;
      const mask = Math.max(0, 1 - r);
      const n = fractalNoise(noise, ox * 3, oy * 3, 0.3, 5) * 0.5 + 0.5;
      const val = Math.pow(mask, 1.6) * Math.pow(n, 1.4) * 1.4;
      const idx = (y * size + x) * 4;
      img.data[idx] = img.data[idx + 1] = img.data[idx + 2] = 255;
      img.data[idx + 3] = Math.min(255, val * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export { cloudTexture };
