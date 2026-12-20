import { playEncounterEffect } from "./score-fx-encounters.js";
import { playWorldEffect } from "./score-fx-world.js";
import { QN } from "./world.js";
import { lcg32 } from "./math.js";

// Meridian • original score and environmental voices. All scheduled times use the audio clock.
// Original timbres retained from the private study. No imported score or simulated speech.
class NorthMusic {
  constructor(ctx, channels) {
    this.c = ctx;
    this.played = new Set();
    this.rnd = lcg32(30519);
    const noise = (seconds, channels, ir = false) => {
      const b = ctx.createBuffer(
        channels,
        Math.round(seconds * ctx.sampleRate),
        ctx.sampleRate,
      );
      for (let n = 0; n < channels; n++) {
        const d = b.getChannelData(n);
        for (let j = 0; j < d.length; j++) {
          const t = j / ctx.sampleRate;
          d[j] =
            (2 * this.rnd() - 1) *
            (ir ? Math.min(1, 48 * t) * Math.exp(-t * 2.19) : 1);
        }
      }
      return b;
    };
    this.air = noise(5.9, 1);
    const mix = (this.mix = ctx.createGain());
    mix.gain.value = 0.85;
    mix.connect(channels.music);
    const hall = ctx.createConvolver();
    hall.buffer = noise(3.76, 2, true);
    const wet = ctx.createGain();
    wet.gain.value = 0.64;
    hall.connect(wet).connect(mix);
    this.out = ctx.createGain();
    this.out.connect(mix);
    this.out.connect(hall);
    this.strings = ctx.createGain();
    this.strings.connect(this.out);
    this.bed = ctx.createGain();
    this.bed.connect(this.out);
    // A single, band-limited reflection opposite each pluck. No feedback loop.
    const slap = ctx.createDelay(0.6),
      damp = ctx.createBiquadFilter(),
      send = ctx.createGain();
    slap.delayTime.value = 0.388;
    damp.frequency.value = 1800;
    send.gain.value = 0.245;
    this.reflection = ctx.createGain();
    this.reflection.connect(slap).connect(damp).connect(send).connect(this.bed);
    this.picks = new Map();
    this.waves = {};
    for (const [voice, harmonics] of Object.entries({
      felt: [1, 0.39, 0.16, 0.035, 0.014],
      bow: [1, 0.53, 0.22, 0.14, 0.08, 0.061, 0.045, 0.031, 0.012],
      bell: [1, 0.09, 0.008, 0.069, 0.027, 0.055],
      glass: [1, 0.46, 0.14, 0.011, 0.093],
    })) {
      this.waves[voice] = ctx.createPeriodicWave(
        new Float32Array(harmonics.length + 1),
        new Float32Array([0, ...harmonics]),
      );
    }
    // The dry effects bus is also used to recover direction through the fog.
    this.effects = ctx.createGain();
    this.effects.connect(channels.fx);
    const canyon = ctx.createDelay(0.4),
      muted = ctx.createBiquadFilter(),
      returnLevel = ctx.createGain();
    canyon.delayTime.value = 0.164;
    muted.frequency.value = 2130;
    returnLevel.gain.value = 0.142;
    this.effects
      .connect(canyon)
      .connect(muted)
      .connect(returnLevel)
      .connect(channels.fx);
    this.wind = [
      [-0.42, 0.83, 138, 0.67],
      [0.51, 1.17, 449, 1.9],
      [-0.03, 0.713, 1788, 0.72],
    ].map(([pan, speed, f, q]) => {
      const src = ctx.createBufferSource(),
        g = ctx.createGain(),
        b = ctx.createBiquadFilter(),
        p = ctx.createStereoPanner();
      src.buffer = this.air;
      src.loop = true;
      src.playbackRate.value = speed;
      b.type = "bandpass";
      b.frequency.value = f;
      b.Q.value = q;
      g.gain.value = 0;
      p.pan.value = pan;
      src.connect(b).connect(g).connect(p).connect(channels.ambience);
      src.start(0, 3 * this.rnd());
      return { b, g, p, src };
    });
    this.voices = new Set();
    this.reset();
  }
  reset() {
    for (const src of this.voices) {
      try {
        src.stop();
      } catch {}
      try {
        src.disconnect();
      } catch {}
    }
    this.voices.clear();
    const t = this.c.currentTime;
    this.bed.gain.cancelScheduledValues(t);
    this.bed.gain.setValueAtTime(1, t);
    this.fallen = false;
    this.nextWeather = 0;
    this.heartbeat = 0;
    this.threat = -1;
    this.accent = 0;
    this.strings.gain.cancelScheduledValues(t);
    this.strings.gain.setValueAtTime(0, t);
    this.bellSong = 0;
    this.spark = 0;
    this.bubble = 0;
    this.clockGain = this.out;
    for (const { g } of this.wind) {
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(0, t, 0.045);
    }
  }
  play(node, t, len, offset) {
    this.voices.add(node);
    node.onended = () => {
      this.voices.delete(node);
      node.disconnect();
    };
    if (offset === undefined) node.start(t);
    else node.start(t, offset);
    node.stop(t + len + 0.015);
  }
  envelope(t, len, rise, vol, pan, dest, hold = 0) {
    const g = this.c.createGain(),
      p = this.c.createStereoPanner();
    if (Array.isArray(pan)) {
      for (const [dt, x] of pan) {
        if (dt === 0) p.pan.setValueAtTime(x, t);
        else p.pan.linearRampToValueAtTime(x, t + dt);
      }
    } else p.pan.value = Math.max(-1, Math.min(1, pan));
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + rise);
    if (hold) g.gain.linearRampToValueAtTime(vol * 0.8, t + hold);
    g.gain.exponentialRampToValueAtTime(0.000001, t + len);
    g.connect(p).connect(dest);
    return g;
  }
  // Given a pitch in Hz or a sequence of [seconds, Hz] control points, play a contour.
  tone(
    t,
    len,
    hz,
    level,
    pan,
    wave = "sine",
    rise = 0.02,
    hold = 0,
    dest = this.clockGain,
  ) {
    const tone = this.c.createOscillator();
    if (this.waves[wave]) tone.setPeriodicWave(this.waves[wave]);
    else tone.type = wave;
    if (typeof hz === "number") tone.frequency.value = hz;
    else
      for (const [dt, f] of hz) {
        if (dt === 0) tone.frequency.setValueAtTime(f, t);
        else tone.frequency.exponentialRampToValueAtTime(f, t + dt);
      }
    tone.connect(this.envelope(t, len, rise, level, pan, dest, hold));
    this.play(tone, t, len);
    return tone;
  }
  rush(
    t,
    len,
    vol,
    pan,
    from,
    to,
    q,
    rise = 0.006,
    hold = 0,
    dest = this.effects,
  ) {
    const src = this.c.createBufferSource(),
      f = this.c.createBiquadFilter();
    src.buffer = this.air;
    f.type = "bandpass";
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + len);
    src.connect(f).connect(this.envelope(t, len, rise, vol, pan, dest, hold));
    // Wind can last longer than the noise sample during the summit.
    const spare = this.air.duration - len - 0.03;
    src.loop = spare < 0;
    this.play(src, t, len, this.rnd() * (src.loop ? this.air.duration : spare));
  }
  hz(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  // A fractional-delay Karplus–Strong string. Pick position controls the initial
  // spectrum, and bridge loss shortens the upper partials over the decay.
  string(midi) {
    if (this.picks.has(midi)) return this.picks.get(midi);
    const rate = this.c.sampleRate,
      period = rate / this.hz(midi),
      lag = Math.floor(period - 0.5);
    const fraction = period - 0.5 - lag;
    const b = this.c.createBuffer(1, Math.ceil(rate * 3.43), rate),
      a = b.getChannelData(0);
    const pos = Math.round(lag * (0.19 + 0.1 * this.rnd())),
      grain = new Float32Array(lag);
    for (let i = 0; i < lag; i++) grain[i] = this.rnd() - 0.5;
    const decay = Math.pow(0.037, 1 / this.hz(midi));
    for (let i = 0; i < lag; i++) a[i] = grain[i] - grain[(i + pos) % lag];
    for (let i = lag; i < a.length; i++) {
      const j = i - lag;
      a[i] =
        0.5 *
        decay *
        ((1 - fraction) * a[j] +
          (j ? a[j - 1] : 0) +
          fraction * (j > 1 ? a[j - 2] : 0));
    }
    if (this.picks.size >= 32)
      this.picks.delete(this.picks.keys().next().value);
    this.picks.set(midi, b);
    return b;
  }
  pluck(midi, t, vol, pan) {
    const src = this.c.createBufferSource(),
      g = this.envelope(t, 3.31, 0.008, vol * 1.45, pan, this.clockGain, 0.52);
    src.buffer = this.string(midi);
    src.detune.value = 4 * (this.rnd() - 0.5);
    const cabinet = this.c.createBiquadFilter();
    cabinet.type = "lowpass";
    cabinet.frequency.value = 2720;
    cabinet.Q.value = 0.5;
    src.connect(cabinet).connect(g);
    const side = this.c.createStereoPanner();
    side.pan.value = -pan;
    g.connect(side).connect(this.reflection);
    this.play(src, t, 3.31);
    // The hollow body still rings as the string's bright transient dies away.
    this.tone(t, 2.71, this.hz(midi), vol * 0.39, pan, "felt", 0.029);
  }
  voice(midi, t, len, vol, pan, soft = false) {
    const hz = this.hz(midi);
    if (soft) {
      this.tone(
        t,
        len,
        [
          [0, hz * 0.992],
          [0.3, hz],
          [len, hz * 1.003],
        ],
        vol,
        pan,
        "bow",
        0.24 * len,
        0.65 * len,
      );
      this.tone(
        t + 0.041,
        len,
        hz * 1.0028,
        vol * 0.43,
        -pan,
        "felt",
        0.3 * len,
        0.61 * len,
      );
    } else {
      this.tone(t, len, hz, vol * 0.86, pan, "felt", 0.018);
      this.tone(t, len * 0.63, hz * 2.009, vol * 0.155, -pan, "bell", 0.01);
      this.tone(t, len * 0.26, hz * 3.022, vol * 0.074, pan);
      this.rush(
        t,
        0.076,
        vol * 0.37,
        pan,
        1960,
        510,
        1.29,
        0.002,
        0,
        this.clockGain,
      );
    }
  }
  phrase(which, t, bar) {
    // Six uneven beats in the forest, a seven-beat ascent,
    // and an open major sixth resolving the minor inflection at the summit.
    const i = bar % 4,
      second = (bar >> 2) % 2,
      turn = (bar >> 3) % 2;
    const chords = [
      [
        [40, 47, 55, 62, 66],
        [36, 43, 52, 59, 64],
        [33, 45, 52, 60, 71],
        [35, 47, 54, 57, 63],
      ],
      [
        [40, 47, 55, 59, 66],
        [36, 43, 52, 59, 67],
        [31, 43, 50, 59, 62],
        [38, 45, 52, 57, 66],
      ],
      [
        [33, 45, 52, 60, 71],
        [41, 48, 57, 64, 69],
        [40, 47, 53, 55, 64],
        [35, 42, 50, 59, 65],
      ],
      [
        [40, 47, 56, 59, 66],
        [37, 44, 52, 59, 68],
        [33, 40, 52, 61, 71],
        [40, 47, 56, 61, 64],
      ],
      [
        [28, 40, 47, 51, 53],
        [29, 41, 48, 52, 59],
        [28, 40, 46, 53, 59],
        [35, 42, 47, 54, 60],
      ],
      [
        [33, 45, 52, 55, 60],
        [36, 43, 52, 59, 64],
        [40, 47, 54, 55, 62],
        [35, 42, 51, 59, 66],
      ],
    ][which][i];
    const [bass, fifth, third, top, air] = chords;
    const beat = [1.12, 0.874, 1.16, 0.819, 0.76, 0.703][which],
      len = beat * [6, 6, 6, 6, 6, 7][which];
    const play = (n, k, v, pan) =>
      this.pluck(n, t + k * beat + this.rnd() * 0.014, v, pan);
    const keys = (n, k, v, pan) => this.voice(n, t + k * beat, 4.8, v, pan);
    if (which === 0) {
      this.voice(bass, t, len * 1.18, 0.024, -0.46, true);
      this.voice(top, t + 0.67, len, 0.011, 0.5, true);
      if (i !== 3 || second) keys([71, 67, 64, 63][i], 0, 0.041, -0.15);
      keys(air, 1.42, 0.024, 0.31);
      if (!turn && i % 2 === 0) keys(third, 3.79, 0.02, 0.14);
    } else if (which === 2) {
      this.voice(bass, t, len * 1.28, 0.031, -0.21, true);
      this.voice(fifth, t + 0.5, len * 0.99, 0.019, 0.22, true);
      for (const [k, n] of [
        [0.38, air],
        [1.97, third + 12],
        [4.4, top],
      ]) {
        const f = this.hz(n);
        this.tone(
          t + k * beat,
          4.17,
          f,
          0.021,
          0.55 * Math.cos(k),
          "glass",
          0.14,
        );
        this.tone(t + k * beat, 2.31, 2.31 * f, 0.004, -0.52 * Math.cos(k));
      }
      if (second) play(fifth, 2.61, 0.064, 0.37);
    } else if (which === 4) {
      this.voice(bass, t, len * 1.3, 0.048, 0.06, true);
      this.tone(
        t,
        len,
        [
          [0, this.hz(top)],
          [len, this.hz(air)],
        ],
        0.018,
        -0.67,
        "bow",
        1.2,
        2.31,
      );
      this.tone(
        t + 0.55,
        len,
        this.hz(top) * 0.987,
        0.013,
        0.52,
        "glass",
        1.63,
        2.74,
      );
      for (const k of [0, 2.5, 4])
        this.tone(
          t + k * beat,
          0.71,
          [
            [0, 106],
            [0.13, 51],
            [0.6, 38],
          ],
          0.047,
          0.12,
          "sine",
          0.011,
        );
      this.rush(
        t,
        3.42,
        0.024,
        -0.29,
        201,
        3871,
        5.1,
        1.66,
        2.76,
        this.clockGain,
      );
    } else {
      const summit = which === 3,
        climb = which === 5;
      this.voice(bass, t, len * 1.26, summit ? 0.061 : 0.044, -0.13, true);
      this.voice(
        third,
        t + 0.157,
        len * 1.07,
        summit ? 0.029 : 0.018,
        0.28,
        true,
      );
      if (summit || second) this.voice(top, t + 0.41, len, 0.021, -0.34, true);
      const line = [fifth, third, top, air, third, top, fifth];
      const rhythm = climb
        ? [0, 0.65, 1.5, 2.6, 3.36, 4.5, 5.89]
        : [0, 0.63, 1.37, 2.5, 3.42, 4.3, 5.12];
      if (second) {
        line[1] = top;
        line[4] = air;
        line[6] = third;
      }
      for (let j = 0; j < line.length; j++) {
        if ((turn && j === 3) || (!summit && i === 3 && j > 3)) continue;
        play(
          line[j],
          rhythm[j],
          j === 0 ? 0.132 : j === 3 ? 0.104 : 0.078,
          -0.44 + 0.075 * j,
        );
        if (summit && j % 2 === 0)
          play(line[j] + 12, rhythm[j] + 0.029, 0.043, 0.53);
      }
      const melody = (
        summit
          ? [
              [71, 68, 73, 66],
              [68, 64, 63, 59],
              [64, 68, 71, 73],
              [76, 71, 68, 64],
            ]
          : [
              [71, 66, 67, 62],
              [64, 59, 62, 67],
              [71, 69, 66, 62],
              [64, 66, 69, 64],
            ]
      )[i];
      if (!climb || second) {
        for (let j = 0; j < 4; j++) {
          if (second && j === 2) continue;
          keys(
            melody[j] + (turn && j === 3 ? -12 : 0),
            [0.02, 1.44, 2.77, 4.59][j],
            summit ? 0.071 : 0.046,
            0.21,
          );
        }
      }
      if (climb || summit) {
        for (const k of climb ? [0, 2.5, 4.5] : [0, 3]) {
          this.tone(
            t + k * beat,
            0.89,
            [
              [0, 126],
              [0.09, 63],
              [0.48, 45],
            ],
            0.058,
            0.04,
            "sine",
            0.008,
          );
          this.rush(
            t + k * beat,
            0.52,
            0.046,
            0.1,
            821,
            102,
            1.7,
            0.005,
            0,
            this.clockGain,
          );
        }
      }
    }
    return len;
  }
  weather(t, air, storm, change, hush) {
    const soft = 1 - hush * 0.994;
    const force = air * soft * (0.65 + 0.48 * change + 0.47 * storm);
    this.wind.forEach(({ g, b, p }, i) => {
      const speed =
        1 + Math.sin(0.63 * t + i * 4) * 0.12 + Math.cos(t * 0.247 + i) * 0.17;
      g.gain.setTargetAtTime(
        force *
          [0.067, 0.016 + 0.008 * storm, 0.003 + 0.012 * storm][i] *
          speed,
        t,
        hush ? 0.06 : 0.31,
      );
      b.frequency.setTargetAtTime(
        [139, 395, 1410][i] * speed * (1 + 0.58 * storm),
        t,
        0.34,
      );
      p.pan.setTargetAtTime(
        Math.sin(t * (0.13 + 0.08 * i) + i * 1.7) * 0.64,
        t,
        0.5,
      );
    });
  }
  crack(t, pan, power = 0.75) {
    // Each advancing fracture has a different spacing and a short, brittle tail.
    const c = this.c,
      rate = c.sampleRate;
    const b = c.createBuffer(1, Math.round(0.71 * rate), rate),
      d = b.getChannelData(0);
    let peak = 0.002;
    for (let j = 0; j < 95; j++) {
      const x = j < 2 ? j * 0.011 : 0.54 * this.rnd() ** 2.2;
      const f = 226 + this.rnd() ** 2 * 3390,
        amp = (j < 2 ? 1 : 0.11 + 0.61 * this.rnd()) * (1 - x * 1.63);
      const len = 0.007 + 0.051 * this.rnd();
      let prev = 0;
      for (let k = 0; k < len * rate; k++) {
        const time = k / rate,
          ix = Math.floor(x * rate) + k;
        prev = 0.56 * prev + this.rnd() - 0.5;
        d[ix] +=
          amp *
          Math.exp((-6.31 * time) / len) *
          (0.78 * prev + 0.36 * Math.sin(time * f * 6.283));
        peak = Math.max(peak, Math.abs(d[ix]));
      }
    }
    const src = c.createBufferSource(),
      g = c.createGain(),
      p = c.createStereoPanner();
    src.buffer = b;
    g.gain.value = (0.218 * power) / peak;
    p.pan.value = pan;
    src.connect(g).connect(p).connect(this.effects);
    this.play(src, t, 0.7);
    this.rush(t + 0.03, 0.62, 0.21 * power, pan, 219, 137, 0.88, 0.027, 0.113);
    this.rush(
      t + 0.082,
      1.09,
      0.213 * power,
      -pan,
      923,
      735,
      1.47,
      0.035,
      0.144,
    );
    this.tone(
      t + 0.051,
      1.21,
      [
        [0, 88],
        [1.21, 71],
      ],
      0.038 * power,
      -pan * 0.29,
      "felt",
      0.045,
      0.16,
      this.effects,
    );
    this.tone(
      t + 0.26,
      0.96,
      [
        [0, 621],
        [0.95, 339],
      ],
      0.004 * power,
      -pan,
      "glass",
      0.031,
      0,
      this.effects,
    );
  }
  splash(t) {
    if (this.fallen) return;
    this.fallen = true;
    this.crack(t, 0.18, 1.23);
    this.rush(t + 0.06, 1.39, 0.33, 0.34, 3100, 130, 0.82, 0.023, 0.204);
    this.rush(t + 0.09, 1.85, 0.284, -0.51, 1110, 79, 0.71, 0.097, 0.35);
    this.tone(
      t + 0.23,
      1.55,
      [
        [0, 117],
        [0.38, 57],
        [1.51, 35],
      ],
      0.061,
      0,
      "bow",
      0.066,
      0.42,
      this.effects,
    );
    for (let i = 0; i < 19; i++) {
      const hz = 142 + this.rnd() * 371;
      this.tone(
        t + 0.29 + 1.28 * this.rnd(),
        0.108,
        [
          [0, hz],
          [0.105, hz * 1.7],
        ],
        0.022,
        this.rnd() - 0.5,
        "sine",
        0.011,
        0,
        this.effects,
      );
    }
  }

  // Use crossing marks, never a looping soundtrack. Waiting anywhere in the
  // world cannot trigger a new narrative cue. An entire stretch can be silent.
  // One shared figure for the whole climb. The shutter drops its last beat,
  // the piano answers in semitones, and the Well pulls the downbeat early.
  // Write only the next stroke so a finish, a retreat or a retry is audible.
  pursuit(w, t, y) {
    const run = w.line?.hunt;
    const guest =
      y > 189 && y < 213 && !w.reel
        ? w.hall?.guards.find((g) => g.active && !g.death && g.alert > 0.06)
        : null;
    const live = !w.fall && !w.ending && w.collapse < 0;
    const part = !live ? -1 : run && !w.reel ? 3 : (guest?.i ?? -1);
    if (part !== this.threat) {
      this.threat = part;
      this.beat = 0;
      this.accent = t;
      this.strings.gain.cancelScheduledValues(t);
      this.strings.gain.setTargetAtTime(
        part < 0 ? 0 : 1,
        t,
        part < 0 ? 0.074 : 0.043,
      );
    }
    if (part < 0 || t < this.accent) return;
    const player = w.player;
    const gap =
      part === 3
        ? y - run.y
        : Math.hypot(guest.x + QN.hallX - player.x, guest.y + QN.hallY - y);
    const tension = Math.max(0, Math.min(1, (14 - gap) / 11));
    const step =
      [0.346, 0.241, 0.313, 0.205][part] *
      (1 - 0.159 * tension) *
      (guest?.enraged ? 0.9 : 1);
    const score = [
      [0, null, 0, 1, null, -5, 0, null, null, 6, 1, null, 0, null],
      [0, 12, 1, null, 7, 6, 0, 1, null, -5, 1, 7],
      [0, null, -1, 0, null, 6, null, 0, 1, null, 0, -6, 1, null, null],
      [0, -1, 0, 7, 0, 1, -5, 0, 6, 0, -1, 7, 0, 1, -5, 1],
    ][part];
    const k = this.beat++ % score.length;
    // Reset the deadline after a background tab suspension. Do not backfill.
    const at = Math.max(t, this.accent);
    this.accent = at + step;
    const f = [49, 58.27, 43.654, 46.25][part];
    const stress = 0.68 + 0.31 * tension + (guest?.attack > 0 ? 0.08 : 0);
    const punch = k === 0 || (part === 3 ? k % 3 === 1 : k === 6 || k === 10);
    const out = this.strings;
    if (punch) {
      this.tone(
        at,
        0.54,
        [
          [0, 138],
          [0.061, 62],
          [0.42, 39],
        ],
        0.147 * stress,
        -0.09,
        "felt",
        0.004,
        0,
        out,
      );
      this.rush(
        at + 0.018,
        0.37,
        0.093 * stress,
        0.19,
        740,
        107,
        0.74,
        0.002,
        0,
        out,
      );
      this.tone(
        at,
        step * 4.9,
        [
          [0, f * 1.009],
          [step * 4, f * 0.94],
        ],
        0.059 * stress,
        0.07,
        "bow",
        0.034,
        step * 1.53,
        out,
      );
    }
    const offset = score[k];
    if (offset !== null) {
      const pitch = f * (part === 1 ? 4 : 2) * 2 ** (offset / 12);
      const pan = (k % 2 === 1 ? -0.37 : 0.36) * (0.5 + this.rnd() * 0.4);
      const lead = part === 1;
      this.tone(
        at,
        step * (lead ? 4.2 : 2.06),
        [
          [0, pitch * 1.036],
          [0.029, pitch],
          [step * 1.68, pitch * 0.976],
        ],
        (lead ? 0.06 : 0.075) * stress,
        pan,
        lead ? "felt" : "bow",
        lead ? 0.004 : 0.024,
        step * 0.56,
        out,
      );
      if (lead || part === 3 || punch)
        this.tone(
          at + 0.013,
          step * 1.72,
          pitch * 2.019,
          0.021 * stress,
          -pan,
          "glass",
          0.007,
          step * 0.23,
          out,
        );
    }
    if (k === 0 || k === 7) {
      const from = f * (part === 2 ? 3 : 6),
        to = from * (k === 0 ? 1.062 : 0.92);
      for (const side of [-0.51, 0.51])
        this.tone(
          at,
          step * 8,
          [
            [0, from],
            [step * 3, to + side * 3],
            [step * 7, to * 0.97],
          ],
          0.017 * stress,
          side,
          "bow",
          step * 1.78,
          step * 4.22,
          out,
        );
      this.rush(
        at,
        step * 5,
        0.064 * stress,
        [
          [0, -0.6],
          [step * 4, 0.73],
        ],
        1687,
        379,
        1.61,
        step * 1.99,
        step * 3,
        out,
      );
    }
  }
  travel(w) {
    const p = w.player,
      y = p.y,
      t = this.c.currentTime,
      fall = w.collapse;
    const once = (key, test, fn) => {
      if (!test || this.played.has(key)) return;
      this.played.add(key);
      fn();
    };
    if (
      t >= this.nextWeather ||
      w.under !== this.submerged ||
      this.shelter !== w.calm
    ) {
      const exterior = y >= 5 || p.x < 0;
      const distance = Math.hypot(p.x, 4.5 - y);
      const aperture = Math.max(0.018, (0.64 * w.door) / (1 + 0.54 * distance));
      const quietWater = y > 84 && y < 172;
      const hush = Math.min(
        1,
        Math.max(0, (y - 351) * 0.125),
        Math.max(0, (385 - y) * 0.111),
      );
      const air = exterior
        ? (quietWater ? 0.44 : y < 43 ? 0.66 : y > 360 ? 1.36 : 0.93) *
          (1 - 0.931 * hush)
        : aperture;
      const gust =
        0.47 +
        0.27 * Math.sin(0.424 * w.time) +
        0.24 * Math.cos(w.time * 0.263 + Math.sin(w.time * 0.57));
      this.weather(
        t,
        air,
        w.storm || 0,
        gust,
        w.under || w.calm ? 1 : fall >= 0 ? 0.91 : 0,
      );
      this.nextWeather = t + 0.124;
      this.submerged = w.under;
      this.shelter = w.calm;
    }
    if (w.under) {
      if (t > (this.bubble || 0)) {
        const hz = 152 + this.rnd() * 372;
        this.tone(
          t,
          0.16,
          [
            [0, hz],
            [0.15, hz * 1.83],
          ],
          0.017,
          this.rnd() - 0.5,
          "sine",
          0.009,
          0,
          this.effects,
        );
        this.rush(t, 1.27, 0.11, 0.31, 102, 196, 0.62, 0.16, 0.48);
        this.bubble = t + 0.092 + 0.44 * this.rnd() ** 2;
      }
      return;
    }
    this.pursuit(w, t, y);
    if (w.fall || w.ending) return;
    if (fall >= 0) {
      // The delay between seeing the lake shear and hearing it is intentional.
      const hit = (k, trigger, fn) =>
        once("break" + k, fall >= trigger && fall < trigger + 0.51, fn);
      hit(0, 0.05, () => {
        this.voice(35, t, 7.26, 0.034, -0.2, true);
        this.voice(36, t + 0.05, 6.3, 0.019, 0.31, true);
      });
      hit(1, 0.93, () => {
        for (const [f, pan] of [
          [293, -0.71],
          [293.79, 0.71],
          [584, 0.21],
        ]) {
          this.tone(
            t,
            4.81,
            [
              [0, f],
              [3.9, f * 0.968],
              [4.78, f * 0.918],
            ],
            0.013,
            pan,
            "glass",
            1.94,
            2.96,
          );
        }
      });
      hit(2, 5.82, () => {
        this.crack(t, 0.21, 0.56);
        this.effect("rumble", 0.16);
      });
      hit(3, 6.41, () => {
        this.effect("cliff", -0.86);
        this.rush(t, 2.87, 0.29, -0.5, 141, 68, 0.59, 0.33, 1.24);
      });
      hit(4, 8.61, () => {
        this.effect("cliff", 0.74);
        this.crack(t + 0.37, -0.46, 0.93);
      });
      hit(5, 9.41, () =>
        this.rush(t, 0.94, 0.159, 0.13, 2023, 837, 1.2, 0.1, 0.48),
      );
      hit(6, 10.57, () =>
        this.rush(
          t,
          3.54,
          0.22,
          [
            [0, 0.02],
            [1.21, 0.77],
            [2.6, -0.69],
          ],
          135,
          3170,
          0.82,
          2.4,
          3.24,
        ),
      );
      hit(7, 12.67, () =>
        this.rush(t, 2.18, 0.155, -0.08, 434, 1287, 1.93, 0.41, 1.67),
      );
      return;
    }
    if (y < 5 && p.x > 0) {
      // Pull a single, slowly separating interval out of the first pane
      // rattle. Leave space for the voice once the hand has let go.
      once("drape", w.drapeStarted && w.curtain > 1.43, () => {
        this.tone(
          t,
          3.47,
          [
            [0, 121],
            [2.72, 115],
          ],
          0.017,
          -0.24,
          "bow",
          0.74,
          1.49,
        );
        this.tone(
          t + 0.23,
          3.14,
          [
            [0, 367],
            [2.47, 361],
          ],
          0.007,
          0.31,
          "glass",
          0.69,
          1.22,
        );
        this.tone(
          t + 0.33,
          2.84,
          [
            [0, 365.8],
            [2.16, 368.5],
          ],
          0.005,
          -0.37,
          "felt",
          0.95,
          1.29,
        );
      });
    } else if (y >= 32 && y < 41)
      once("pass", true, () => this.phrase(0, t, 2));
    else if (y > 108 && y < 122) once("bank", true, () => this.phrase(2, t, 1));
    else if (y > 189 && y < 213) {
      // Derive a pulse from actual danger. The clock breathes between chases.
      const h = w.hall,
        near = h.guards.filter((g) => g.active && !g.death);
      const length = Math.min(
        19,
        ...near.map((g) =>
          Math.hypot(g.x + QN.hallX - p.x, g.y + QN.hallY - y),
        ),
      );
      const pulse = 1 - length / 19;
      if (t > (this.heartbeat || 0) && pulse > 0.08) {
        this.heartbeat = t + 0.93 - 0.44 * pulse + 0.06 * this.rnd();
        this.tone(
          t,
          0.49,
          [
            [0, 77],
            [0.19, 43],
            [0.48, 38],
          ],
          0.061 + 0.041 * pulse,
          0,
          "felt",
          0.017,
        );
        this.tone(t + 0.159, 0.32, 53, 0.062 * pulse, 0.04, "sine", 0.01);
      }
      if (t > (this.bellSong || 0) && h.gate < 1) {
        this.bellSong = t + 2.26 + this.rnd() * 1.91 - pulse;
        const root =
          p.x < QN.hallX - 3.7 ? 48.999 : p.x > QN.hallX + 3.7 ? 55 : 51.91;
        this.tone(
          t,
          5.11,
          [
            [0, root],
            [4.81, root * 0.97],
          ],
          0.041,
          -0.14,
          "bow",
          1.07,
          1.78,
        );
        this.tone(
          t + 0.23,
          4.18,
          [
            [0, root * 2.03],
            [3.74, root * 1.951],
          ],
          0.021,
          0.27,
          "bow",
          0.97,
          2.44,
        );
        this.tone(
          t + 0.12,
          3.39,
          root * 5.91,
          0.019,
          -0.37,
          "bell",
          0.17,
          0.37,
        );
        this.rush(
          t,
          2.3,
          0.029,
          [
            [0, -0.82],
            [2, 0.72],
          ],
          731,
          92,
          2,
          0.4,
          0.97,
          this.clockGain,
        );
      }
    } else if (y > 224 && y < 238)
      once("ascent", w.hall.gate > 0.9, () => this.phrase(5, t, 0));
    else if (w.reel?.id === "tram")
      once("carriage", true, () => {
        this.tone(
          t,
          5.534,
          [
            [0, 46.18],
            [2.318, 50.47],
            [5.39, 45.82],
          ],
          0.067,
          -0.24,
          "bow",
          1.081,
          3.74,
        );
        this.tone(
          t + 1.178,
          4.302,
          [
            [0, 199],
            [2.061, 187.4],
            [3.76, 181],
          ],
          0.035,
          0.44,
          "glass",
          0.983,
          2.855,
        );
        this.tone(
          t + 2.849,
          3.621,
          [
            [0, 702],
            [1.34, 693],
            [3.49, 399],
          ],
          0.014,
          0.02,
          "glass",
          1.197,
          1.314,
        );
      });
    else if (w.line?.swept && y > 351 && y < 360)
      once("aftermath", true, () =>
        this.voice(42, t, 6.09, 0.023, -0.13, true),
      );
    else if (y > 362 && y < 389)
      once("crest", true, () => this.phrase(3, t, 0));
    if (w.raised && t > (this.spark || 0)) {
      this.rush(t, 0.76, 0.052, 0.44, 2010, 3250, 0.84, 0.076, 0.31);
      this.spark = t + 0.21 + 0.17 * this.rnd();
    }
  }
  effect(name, pan = 0) {
    const t = this.c.currentTime;
    const tone = (
      delay,
      duration,
      hz,
      amp,
      wave = "felt",
      side = pan,
      attack = 0.004,
    ) =>
      this.tone(
        t + delay,
        duration,
        hz,
        amp,
        side,
        wave,
        attack,
        0,
        this.effects,
      );
    const air = (
      delay,
      duration,
      amp,
      from,
      to,
      q = 1,
      side = pan,
      attack = 0.007,
    ) => this.rush(t + delay, duration, amp, side, from, to, q, attack);
    if (playEncounterEffect(this, name, pan, t, tone, air)) return;
    playWorldEffect(this, name, pan, t, tone, air);
  }
  dispose() {
    this.reset();
    for (const { src } of this.wind) {
      try {
        src.stop();
      } catch {}
      try {
        src.disconnect();
      } catch {}
    }
    this.air = null;
    this.picks.clear();
    for (const node of [this.strings, this.bed, this.out]) {
      try {
        node.disconnect();
      } catch {}
    }
  }
}
export { NorthMusic };
