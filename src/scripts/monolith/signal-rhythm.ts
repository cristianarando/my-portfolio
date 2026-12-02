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
