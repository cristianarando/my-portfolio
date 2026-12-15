// One pair per band, shared by the Chladni pattern and its chord.
export const SAND_MODES = [
  [2, 3],
  [4, 5],
  [6, 9],
] as const;

// Each nodal mode is an integer harmonic of the same fundamental.
export const SAND_CHORDS = SAND_MODES.map((modes) =>
  modes.map((harmonic) => 68 * harmonic),
);

/** All timestamps are in seconds. A pause longer than 8s starts a new 4-change phrase. */
export function recordSignalChange(phrase: number[], timestamp: number): void {
  if (phrase.length > 0 && timestamp - phrase[phrase.length - 1] > 8) {
    phrase.length = 0;
  }
  phrase.push(timestamp);
  if (phrase.length > 4) {
    phrase.shift();
  }
}

export function echoBeats(phrase: readonly number[]): number[] {
  if (phrase.length === 0) return [];
  const start = phrase[0];
  return phrase.map((time) => 0.55 + (time - start));
}
