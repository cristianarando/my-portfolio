import { passageHash, type Passage } from "./corpus.ts";
import type { Vector } from "./retrieve.ts";

export interface QuantizedEntry {
  s: number;
  q: string;
}

export interface VectorSnapshot {
  model: string;
  dimensions: number;
  entries: Record<string, QuantizedEntry>;
}

export function quantizeVector(vector: readonly number[]): QuantizedEntry {
  let maxAbs = 0;
  for (const value of vector) {
    const abs = Math.abs(value);
    if (abs > maxAbs) maxAbs = abs;
  }
  const scale = maxAbs > 0 ? Number((maxAbs / 127).toPrecision(7)) : 1;
  const bytes = new Int8Array(vector.length);
  for (let i = 0; i < vector.length; i++) {
    bytes[i] = Math.max(-127, Math.min(127, Math.round(vector[i] / scale)));
  }
  return {
    s: scale,
    q: Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString(
      "base64",
    ),
  };
}

export function dequantizeVector(
  entry: QuantizedEntry,
  dimensions: number,
): number[] | null {
  if (
    !entry ||
    typeof entry.s !== "number" ||
    !Number.isFinite(entry.s) ||
    entry.s <= 0 ||
    typeof entry.q !== "string" ||
    !Number.isInteger(dimensions) ||
    dimensions < 8
  ) {
    return null;
  }
  const raw = Buffer.from(entry.q, "base64");
  if (raw.byteLength !== dimensions) return null;
  const quantized = new Int8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  const out = new Array<number>(dimensions);
  let nonZero = false;
  for (let i = 0; i < dimensions; i++) {
    const value = quantized[i] * entry.s;
    if (value !== 0) nonZero = true;
    out[i] = value;
  }
  return nonZero ? out : null;
}

export function resolveCorpusVectors(
  corpus: readonly Passage[],
  snapshot: VectorSnapshot | undefined,
  modelId: string,
): { vectors: (Vector | undefined)[]; missingIndices: number[] } {
  const vectors = new Array<Vector | undefined>(corpus.length);
  const missingIndices: number[] = [];
  if (
    !snapshot ||
    snapshot.model !== modelId ||
    !Number.isInteger(snapshot.dimensions) ||
    snapshot.dimensions < 8 ||
    !snapshot.entries ||
    typeof snapshot.entries !== "object"
  ) {
    for (let i = 0; i < corpus.length; i++) missingIndices.push(i);
    return { vectors, missingIndices };
  }

  for (let i = 0; i < corpus.length; i++) {
    const entry = snapshot.entries[passageHash(corpus[i])];
    const decoded = entry ? dequantizeVector(entry, snapshot.dimensions) : null;
    if (decoded) vectors[i] = decoded;
    else missingIndices.push(i);
  }
  return { vectors, missingIndices };
}
