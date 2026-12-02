import { BufferAttribute, BufferGeometry, Mesh } from "three";
import { assetUrl } from "./assetUrl.js";

const distances = [
  [200, 300],
  [122, 200],
  [72, 122],
];

export function decodeMountainRanges(bytes, material) {
  const data = new DataView(bytes);
  if (data.byteLength < 8 || data.getUint32(0) !== 0x4d4e5431) {
    throw new Error("Invalid terrain header");
  }
  const columns = data.getUint16(4, true);
  const rows = data.getUint16(6, true);
  const count = columns * rows;
  if (
    columns !== 641 ||
    ![11, 21].includes(rows) ||
    data.byteLength !== 8 + 7 * count * distances.length
  ) {
    throw new Error("Invalid terrain grid");
  }
  const indices = new Uint16Array((columns - 1) * (rows - 1) * 6);
  let index = 0;
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const i = row * columns + column;
      indices.set(
        [i, i + columns, i + 1, i + 1, i + columns, i + columns + 1],
        index,
      );
      index += 6;
    }
  }
  return distances.map(([near, far], range) => {
    const positions = new Float32Array(count * 3);
    const normals = new Int8Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let col = 0; col < columns; col++) {
      const angle = ((-82 + (164 * col) / (columns - 1)) * Math.PI) / 180;
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      for (let row = 0; row < rows; row++) {
        const i = row * columns + col;
        const offset = 8 + 7 * (range * count + i);
        const radius = near + ((far - near) * data.getUint8(offset)) / 120;
        positions[3 * i] = sin * radius;
        positions[3 * i + 1] = data.getInt16(offset + 1, true) / 256;
        positions[3 * i + 2] = 13 - cos * radius;
        for (let axis = 0; axis < 3; axis++) {
          normals[3 * i + axis] = data.getInt8(offset + 3 + axis);
        }
        colors.fill((data.getUint8(offset + 6) * 1.25) / 255, 3 * i, 3 * i + 3);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new BufferAttribute(normals, 3, true));
    geometry.setAttribute("color", new BufferAttribute(colors, 3));
    geometry.setIndex(new BufferAttribute(indices, 1));
    geometry.computeBoundingSphere();
    return new Mesh(geometry, material);
  });
}

export async function fetchMountainData(profile, signal) {
  if (!["balanced", "light"].includes(profile)) {
    throw new Error("Unknown mountain profile");
  }
  const response = await fetch(assetUrl(`/monolith/landscape/${profile}.bin`), {
    signal,
  });
  if (!response.ok) throw new Error("Could not load the mountain ranges");
  const bytes = await response.arrayBuffer();
  signal?.throwIfAborted();
  return bytes;
}
