import { pulse, smoothRange } from "./math.js";

// A quarter-second of matching audio wraps each splice so AAC priming and
// resampling stay outside the loops. The wind and bow have different periods.
export function valleyAmbience(ctx, channels, buffer) {
  if (buffer.duration < 40.75) return null;
  function layer(output, start, seconds) {
    const source = ctx.createBufferSource();
    const level = ctx.createGain();
    level.gain.value = 0;
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = start;
    source.loopEnd = start + seconds;
    source.connect(level).connect(output);
    source.start(ctx.currentTime, start);
    return {
      mix(gain, time) {
        level.gain.setTargetAtTime(gain, ctx.currentTime, time);
      },
      dispose() {
        source.stop();
        source.disconnect();
        level.disconnect();
      },
    };
  }
  const wind = layer(channels.ambience, 0.25, 16);
  const bow = layer(channels.music, 16.75, 24);
  let next = -1;
  return {
    update(w) {
      if (ctx.currentTime < next) return;
      next = ctx.currentTime + 0.13;
      const { x, y } = w.player;
      const room = y < 5 && x > 0;
      const inside = pulse(y, 186, 191, 211, 216);
      const hush = Math.max(
        pulse(y, 148, 154, 156, 162),
        pulse(y, 349, 359, 378, 389),
      );
      const snow = (1 - inside) * (0.29 + 0.21 * (w.storm || 0));
      const air = room
        ? 0.033 +
          0.086 * (w.door || 0) +
          0.014 * smoothRange(0, 3.6, w.curtain || 0)
        : snow + 0.027 * inside;
      const still = w.under || w.fall || w.collapse >= 0;
      wind.mix(
        still ? 0 : air * (1 - 0.98 * hush) * (w.double?.gap ? 0.25 : 1),
        0.38,
      );

      // Give the first knocks, the musicians in the west wing and the
      // climb's pursuit rhythm room. Keep the bow under the missing steps.
      const tension = room
        ? (w.pumaTurned ? 0.28 : 0.132) * smoothRange(2.9, 5.4, w.intro)
        : 0.16 * pulse(y, 8, 22, 33, 48) +
          0.36 * pulse(y, 64, 82, 100, 115) +
          0.22 * pulse(y, 109, 116, 137, 149) +
          0.29 * pulse(y, 157, 171, 185, 193) +
          0.18 * pulse(y, 215, 228, 243, 254);
      bow.mix(still ? 0 : tension * (w.double?.gap ? 0.38 : 1), 0.55);
    },
    dispose() {
      wind.dispose();
      bow.dispose();
    },
  };
}
