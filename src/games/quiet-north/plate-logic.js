// Public IDs follow the keyboard, never the guard's or the player's solution.
export const plates = Object.freeze(["moon", "moose", "peak", "wolf", "pine"]);
const animals = new Set(["wolf", "moose"]);
export function fromOtherBank(slots) {
  if (!Array.isArray(slots) || slots.length !== 5)
    throw new Error("Expected a row of four and a brake");
  return [slots[3], slots[2], slots[1], slots[0], slots[4]];
}
export function guardClues(slots) {
  const row = slots.slice(0, 4);
  const m = row.indexOf("moose"),
    l = row.indexOf("moon"),
    p = row.indexOf("pine");
  return [
    animals.has(row[0]) && animals.has(row[3]) && row[0] !== row[3],
    m >= 0 && l >= 0 && Math.abs(m - l) === 2,
    p >= 0 && l === p + 1,
  ];
}
export function inspectWinch(slots) {
  if (!Array.isArray(slots) || slots.length !== 5) return "invalid";
  const filled = slots.filter((x) => x != null);
  if (
    !filled.every((x) => plates.includes(x)) ||
    new Set(filled).size !== filled.length
  )
    return "invalid";
  if (filled.length !== 5) return "incomplete";
  if (slots[4] !== "peak") return "brake";
  if (guardClues(fromOtherBank(slots)).every(Boolean)) return "open";
  return guardClues(slots).every(Boolean) ? "wrong-bank" : "order";
}
