import cues from "./data/dialogue.json" with { type: "json" };
import room from "./assets/voice-room.m4a?url";
import trail from "./assets/voice-trail.m4a?url";
import hotel from "./assets/voice-hotel.m4a?url";
import ridge from "./assets/voice-ridge.m4a?url";

const urls = { room, trail, hotel, ridge };
const index = new Map();
for (const [bank, entries] of Object.entries(cues))
  for (const [id, [start, duration]] of Object.entries(entries))
    index.set(id, { bank, offset: start / 1000, duration: duration / 1000 });

// The first bank also holds the physical reactions used throughout the walk.
// Fetch the next stretch before the player reaches it and release old zones.
export function dialogue(ctx, channels, play, load) {
  const banks = new Map();
  let current = null,
    pending = null,
    until = 0;

  function retain(name, needed) {
    const bank = banks.get(name);
    if (bank && !needed) {
      bank.request.abort();
      banks.delete(name);
    } else if (!bank && needed) {
      const entry = { request: new AbortController(), buffer: null };
      banks.set(name, entry);
      load(
        urls[name],
        (buffer) => {
          entry.buffer = buffer;
        },
        entry.request.signal,
      );
    }
  }
  retain("room", true);

  function start(id, dest, gain, rate = 1) {
    const cue = index.get(id);
    const buffer = cue && banks.get(cue.bank)?.buffer;
    if (!buffer || cue.offset + cue.duration > buffer.duration) return;
    return play(buffer, dest, gain, cue.offset, cue.duration, rate);
  }
  function clear() {
    current?.stop(ctx.currentTime + 0.046);
    current = pending = null;
    until = 0;
  }
  function perform(id, gain, rate) {
    const source = start(id, channels.voice, gain, rate);
    if (!source) return false;
    current?.stop(ctx.currentTime + 0.032);
    current = source;
    source.addEventListener("ended", () => {
      if (source === current) current = null;
    });
    return true;
  }
  function speak(id) {
    const level = id === "outsideSeen" ? 0.77 : id === "whoThere" ? 0.82 : 0.89;
    if (!perform(id, level, 1)) return false;
    until = ctx.currentTime + index.get(id).duration;
    return true;
  }
  function say(id) {
    clear();
    if (!speak(id)) pending = { id, expires: ctx.currentTime + 0.32 };
  }
  function react(id, gain, rate = 1) {
    // A breath can lead into a line, never speak over it.
    if (pending || ctx.currentTime < until) return false;
    return perform(id, gain, rate);
  }
  function update(w) {
    const y = w.player.y;
    retain("trail", (w.doorStarted || y >= 5) && !w.hall?.sealed && y < 194);
    retain(
      "hotel",
      (y >= 144 || banks.has("hotel")) && !w.hall?.departed && y < 215,
    );
    retain("ridge", w.hall?.kills === 3 || w.hall?.departed || y >= 212);
    if (pending && (ctx.currentTime > pending.expires || speak(pending.id)))
      pending = null;
    return ctx.currentTime < until;
  }
  function dispose() {
    clear();
    for (const bank of banks.values()) bank.request.abort();
    banks.clear();
  }
  return { say, react, start, update, clear, dispose };
}
