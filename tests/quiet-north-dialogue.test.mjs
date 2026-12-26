import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import cues from "../src/games/quiet-north/data/dialogue.json" with { type: "json" };

const hook = registerHooks({
  resolve(specifier, context, next) {
    if (specifier.endsWith(".m4a?url")) {
      const name = specifier.split("voice-").at(-1).split(".")[0];
      return {
        url: "data:text/javascript,export default " + JSON.stringify(name),
        shortCircuit: true,
      };
    }
    return next(specifier, context);
  },
});
const { dialogue } = await import("../src/games/quiet-north/dialogue.js");
hook.deregister();

function recording() {
  const clock = { currentTime: 0 };
  const requests = [];
  const sources = [];
  const w = { player: { y: 1 }, hall: {} };
  function play(buffer, output, gain, offset, duration, rate) {
    const src = new EventTarget();
    Object.assign(src, { buffer, output, gain, offset, duration, rate });
    src.stop = (at) => (src.stopped = at);
    sources.push(src);
    return src;
  }
  const voice = dialogue(
    clock,
    { voice: "voice" },
    play,
    (bank, ready, signal) => {
      requests.push({ bank, ready, signal });
    },
  );
  function resolve(bank, duration = 90) {
    requests.findLast((r) => r.bank === bank).ready({ bank, duration });
  }
  return { voice, clock, requests, sources, w, resolve };
}

test("The voice banks load on approach and release the previous zone", () => {
  const { voice, requests, w, resolve, sources } = recording();
  const names = () =>
    requests.filter((r) => !r.signal.aborted).map((r) => r.bank);
  assert.deepEqual(names(), ["room"]);
  w.doorStarted = true;
  voice.update(w);
  assert.deepEqual(names(), ["room", "trail"]);
  for (const y of [145, 140, 146, 191]) {
    w.player.y = y;
    voice.update(w);
  }
  assert.equal(requests.length, 3);
  w.hall.sealed = true;
  voice.update(w);
  assert.deepEqual(names(), ["room", "hotel"]);
  resolve("hotel");
  w.hall.kills = 3;
  voice.update(w);
  assert.deepEqual(names(), ["room", "hotel", "ridge"]);
  voice.say("disarmed");
  w.hall.departed = true;
  w.player.y = 213;
  voice.update(w);
  assert.deepEqual(names(), ["room", "ridge"]);
  assert.equal(sources[0].stopped, undefined);
  assert.equal(sources[0].buffer.bank, "hotel");
  voice.dispose();
  assert.deepEqual(names(), []);
  assert.ok(sources[0].stopped > 0);
});

test("A late download cannot start a stale line or dip the score on its own", () => {
  const { voice, w, clock, resolve, sources } = recording();
  voice.say("wake");
  assert.equal(voice.update(w), false);
  clock.currentTime = 0.55;
  resolve("room");
  assert.equal(voice.update(w), false);
  assert.equal(sources.length, 0);
  w.player.y = 26;
  voice.update(w);
  voice.say("tracks");
  voice.clear();
  resolve("trail");
  assert.equal(voice.update(w), false);
  assert.equal(sources.length, 0);
  w.player.y = 153;
  voice.update(w);
  voice.say("reception");
  clock.currentTime += 0.12;
  resolve("hotel");
  assert.equal(voice.update(w), true);
  assert.equal(sources.length, 1);
  assert.equal(sources[0].output, "voice");
  voice.dispose();
});

test("Speech replaces a gasp with a fade and uses the entire take, even with captions off", () => {
  const { voice, clock, sources, w, resolve } = recording();
  w.subtitles = false;
  resolve("room");
  assert.ok(voice.react("startle", 0.7));
  assert.equal(voice.update(w), false);
  voice.say("skyline");
  assert.equal(voice.update(w), true);
  assert.equal(voice.react("startle", 0.8), false);
  assert.equal(sources.length, 2);
  assert.ok(sources[0].stopped > 0 && sources[0].stopped < 0.06);
  assert.equal(sources[1].offset, cues.room.skyline[0] / 1000);
  assert.equal(sources[1].duration, cues.room.skyline[1] / 1000);
  sources[0].dispatchEvent(new Event("ended"));
  clock.currentTime = 1.25;
  voice.say("whoThere");
  assert.ok(sources[1].stopped > 1.25);
  assert.equal(sources[2].output, "voice");
  clock.currentTime += sources[2].duration + 0.02;
  assert.equal(voice.update(w), false);
  assert.ok(voice.react("panting", 0.9));
  voice.clear();
  assert.ok(sources[3].stopped > clock.currentTime);
  voice.dispose();
});

test("A truncated bank stays silent instead of playing half a sentence", () => {
  const { voice, w, resolve, sources } = recording();
  resolve("room", 1);
  voice.say("wake");
  assert.equal(voice.update(w), false);
  assert.equal(sources.length, 0);
  voice.dispose();
});
