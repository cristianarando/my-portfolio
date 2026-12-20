import { QN } from "./world.js";

// Meridian • original score and environmental voices. All scheduled times use the audio clock.
// Original timbres retained from the private study. No imported score or simulated speech.
class NorthMusic {
  constructor(ctx, channels) {
    this.c = ctx;
    this.played = new Set();
    let seed = 30519;
    this.rnd = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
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
    switch (name) {
      case "handShock":
      case "unhook":
      case "snatch": {
        // Palm on oak, a stressed suspension bolt, then the same steel slipping.
        // Keep the impact in FX and the answering chord on the music slider.
        const hand = name === "handShock",
          trap = name === "snatch";
        const root = hand ? 54.3 : trap ? 46.25 : 49;
        air(0, 0.214, 0.336, 2807, 154, 0.64, pan, 0.002);
        air(0.029, 0.73, 0.164, 249, 64, 0.48, 0.03, 0.009);
        tone(
          0,
          0.806,
          [
            [0, 191],
            [0.082, root],
            [0.6, root * 0.68],
          ],
          0.265,
          "bow",
        );
        for (const [i, m] of [3, 4.29, 6.042, 6.39, 11.983].entries()) {
          const start = root * m,
            side = i % 2 ? 0.49 : -0.48;
          this.tone(
            t + i * 0.008,
            hand ? 2.24 : 2.73,
            [
              [0, start * 1.19],
              [0.054, start],
              [0.42, start * (i % 2 ? 0.93 : 1.085)],
              [1.9, start * 0.73],
            ],
            0.093 / (1 + i * 0.64),
            side,
            "bow",
            0.013,
            0.32,
            this.out,
          );
        }
        this.rush(
          t + 0.043,
          1.56,
          0.11,
          [
            [0, -0.42],
            [0.48, 0.57],
            [1.44, 0.13],
          ],
          1749,
          255,
          0.93,
          0.087,
          0.47,
          this.out,
        );
        break;
      }
      case "bodyDrop":
      case "limbDrop":
      case "vaultDrop":
      case "passengerLand": {
        const size =
          name === "passengerLand"
            ? 1.44
            : name === "vaultDrop"
              ? 1.22
              : name === "limbDrop"
                ? 0.89
                : 1;
        const f = 63 / size;
        tone(
          0,
          0.87,
          [
            [0, f * 2.44],
            [0.053, f],
            [0.57, f * 0.81],
          ],
          0.184 * size,
          "felt",
        );
        air(0, 0.382, 0.379, 563 / size, 78, 0.72);
        air(0.033, 0.13, 0.159, 2691, 503, 1.09, pan, 0.001);
        air(0.049, 0.55, 0.168, 986, 147, 0.79);
        if (name === "passengerLand") {
          air(0.064, 1.71, 0.227, 1864, 792, 0.56, -0.4, 0.087);
          tone(
            0.082,
            1.35,
            [
              [0, 76],
              [0.367, 43],
              [1.31, 31],
            ],
            0.109,
            "bow",
          );
        } else {
          for (const [j, dt] of [0.072, 0.153, 0.288].entries()) {
            air(
              dt,
              0.129,
              0.124 / (1 + j * 0.46),
              1371 + this.rnd() * 323,
              320,
              0.73,
            );
            tone(dt, 0.26, f * (j + 2), 0.049 / (1 + j), "felt");
          }
        }
        break;
      }
      case "lampOff":
      case "lampOn":
      case "short":
      case "currentBack": {
        const off = name === "lampOff" || name === "short",
          mechanical = name === "lampOff" || name === "lampOn";
        const v = mechanical ? 0.81 : 0.41,
          side = -0.24;
        if (mechanical) {
          tone(0, 0.075, off ? 247 : 367, 0.068, "felt", side, 0.001);
          air(0.014, 0.055, 0.113, 3091, 749, 0.67, side, 0.002);
        }
        air(0, 0.069, v * 0.137, 3796, 967, 0.77, side, 0.001);
        tone(
          0.017,
          off ? 0.255 : 0.152,
          off
            ? [
                [0, 1020],
                [0.049, 548],
                [0.228, 117],
              ]
            : [
                [0, 226],
                [0.08, 901],
                [0.145, 958],
              ],
          0.039 * v,
          "glass",
          side,
          0.005,
        );
        if (off) {
          air(0.028, 0.189, v * 0.083, 1259, 222, 1.153, side, 0.019);
          tone(
            0,
            0.27,
            [
              [0, 138],
              [0.221, 59],
            ],
            0.046 * v,
            "bow",
            side,
          );
        }
        break;
      }
      case "lineBreath":
      case "airIntake":
      case "passengerCry": {
        // The telephone cuts out the fundamental. Later the double intake and
        // descending fifth are heard intact under the apparently empty car.
        const thin = name === "lineBreath",
          full = name === "passengerCry";
        const amp = thin ? 0.78 : full ? 1.47 : 1;
        for (const [d, h] of [
          [0, 0.82],
          [0.262, 0.91],
          [0.549, 1.013],
        ]) {
          const dur = d > 0.5 ? 0.981 : 0.237;
          air(
            d,
            dur,
            amp * 0.213,
            thin ? 1983 : 1327,
            thin ? 579 : 174,
            1.09,
            thin ? 0.61 : pan,
            dur * 0.206,
          );
          const base = thin ? 395 : 79;
          const x = base * h;
          this.tone(
            t + d,
            dur,
            [
              [0, x * 0.61],
              [dur * 0.27, x],
              [dur * 0.8, x * 0.67],
            ],
            (thin ? 0.034 : 0.107) * amp,
            thin ? 0.56 : pan,
            "bow",
            0.036,
            dur * 0.47,
            this.effects,
          );
          if (!thin)
            tone(
              d + 0.024,
              dur * 0.91,
              [
                [0, 358 * h],
                [0.129, 433 * h],
                [dur * 0.89, 216 * h],
              ],
              0.026 * amp,
              "glass",
              pan,
              0.033,
            );
        }
        if (full) {
          air(0.039, 1.242, 0.29, 942, 177, 0.54, pan, 0.055);
          tone(
            0.028,
            1.441,
            [
              [0, 131],
              [0.13, 191],
              [0.42, 78],
              [1.41, 48],
            ],
            0.161,
            "bow",
            pan,
            0.039,
          );
        }
        break;
      }
      case "talon": {
        const h = 0.74 + this.rnd() * 0.46;
        air(0, 0.237, 0.235, 1601 * h, 227, 0.58, pan, 0.004);
        tone(
          0,
          0.37,
          [
            [0, 146 * h],
            [0.072, 57 * h],
            [0.29, 43],
          ],
          0.138,
          "felt",
        );
        air(0.064, 0.134, 0.168, 2563, 998, 1.27, pan, 0.01);
        break;
      }
      case "cornice": {
        this.rush(
          t,
          2.63,
          0.486,
          [
            [0, 0.72],
            [0.41, -0.39],
            [1.63, -0.73],
          ],
          429,
          61,
          0.459,
          0.068,
          1.074,
        );
        this.rush(t + 0.031, 2.89, 0.27, -0.06, 2624, 135, 0.73, 0.11, 0.85);
        this.tone(
          t,
          1.36,
          [
            [0, 198],
            [0.254, 303],
            [0.341, 272],
            [0.61, 46],
            [1.34, 25],
          ],
          0.14,
          [
            [0, 0.31],
            [0.7, -0.81],
          ],
          "bow",
          0.025,
          0.359,
          this.effects,
        );
        tone(
          0.039,
          1.91,
          [
            [0, 112],
            [0.137, 51],
            [1.729, 27],
          ],
          0.167,
          "felt",
        );
        break;
      }
      // Physical motifs share intervals and materials with the on-screen action.
      case "plateWind":
      case "shutter": {
        // A spring winds, then catches. Neither click needs a camera flash.
        const catchUp = name === "shutter";
        const f = catchUp ? 668 : 427;
        air(0, 0.048, 0.122, 3560, 498, 1.27);
        tone(0, 0.147, f, 0.043, "felt");
        if (catchUp) {
          air(0.039, 0.078, 0.09, 912, 411);
          tone(0.046, 0.386, f * 1.503, 0.034, "bell");
        } else air(0.021, 0.271, 0.056, 201, 1982, 1.92);
        break;
      }
      case "expose":
        air(0, 0.205, 0.137, 3146, 227);
        tone(0.016, 0.42, 83, 0.107, "felt");
        tone(0.033, 0.37, 357, 0.034, "bell");
        break;
      case "plateDrop":
        air(0, 0.216, 0.104, 433, 99);
        tone(0.014, 0.573, 384, 0.048, "bell");
        tone(0.096, 0.43, 817, 0.023, "glass");
        break;
      case "palmStep":
      case "palmTap":
      case "palmSlide": {
        const slide = name === "palmSlide";
        const step = name === "palmStep";
        air(
          0,
          slide ? 0.396 : 0.097,
          step ? 0.066 : 0.128,
          slide ? 2213 : 832,
          111,
          0.7,
        );
        tone(
          0.008,
          slide ? 0.413 : 0.163,
          slide ? 67 : 125,
          step ? 0.04 : 0.083,
          "felt",
        );
        if (step || slide) {
          air(0.042, 0.178, 0.029, 1498, 618, 2.5);
          tone(0.062, 0.21, 1327, 0.016, "bell");
        }
        break;
      }
      case "keyStop":
        tone(0, 0.079, 963, 0.039, "bell");
        air(0, 0.061, 0.062, 1934, 416);
        break;
      case "shellSlam":
        for (const delay of [0, 0.056]) {
          tone(delay, 0.478, delay ? 93 : 57, 0.134, "felt");
          air(delay, 0.211, 0.142, 1467, 86);
        }
        air(0.085, 0.89, 0.066, 598, 143, 0.91);
        tone(0.11, 0.922, 159, 0.039, "bell");
        break;
      case "relayHum": {
        tone(0, 0.23, 331, 0.052, "felt");
        for (const [freq, amp] of [
          [99.91, 0.091],
          [151.3, 0.034],
          [201.1, 0.067],
          [403.3, 0.024],
        ]) {
          tone(
            0.035,
            2.61,
            [
              [0, freq * 0.73],
              [0.145, freq],
              [1.93, freq * 1.02],
              [2.59, freq * 0.83],
            ],
            amp,
            "sine",
            pan,
            0.069,
          );
        }
        air(0.14, 2.24, 0.037, 517, 431, 1.6, pan, 0.078);
        break;
      }
      case "panelRap":
      case "phoneTap":
      case "palm": {
        const pane = name === "palm",
          line = name === "phoneTap";
        const k = line ? 2.184 : pane ? 0.917 : 1;
        const g = pane ? 1.36 : line ? 0.73 : 1;
        air(
          0,
          0.097,
          0.133 * g,
          line ? 2260 : 1354,
          line ? 698 : 333,
          0.85,
          -0.09,
          0.002,
        );
        tone(
          0,
          0.266,
          [
            [0, 241 * k],
            [0.039, 111 * k],
            [0.214, 78 * k],
          ],
          0.105 * g,
        );
        tone(0.018, 0.36, 317 * k, 0.032 * g, "felt", 0.084);
        if (pane) {
          air(0.02, 0.32, 0.117, 4633, 776, 1.5, 0.143);
          for (let j = 0; j < 6; j++)
            tone(
              j * 0.023,
              0.384,
              1251 + 321 * j,
              0.025 / (j + 1),
              "bell",
              0.14,
            );
        }
        break;
      }
      case "lockSlide":
      case "lever":
      case "switchgear":
      case "receiverUp":
      case "receiverDown": {
        const metal = name === "lockSlide" || name === "switchgear";
        const k = metal ? 1 : name === "receiverDown" ? 0.76 : 1.43;
        const len = metal ? 0.276 : 0.088;
        air(0, len, 0.119, 754 * k, 2411 * k, 0.966, 0.057, 0.008);
        tone(0.005, 0.28, 227 * k, 0.042);
        air(len, 0.097, 0.192, 1210 * k, 216 * k, 0.73);
        tone(
          len,
          0.361,
          [
            [0, (275 + this.rnd() * 32) * k],
            [0.056, 104 * k],
            [0.257, 82 * k],
          ],
          metal ? 0.113 : 0.049,
        );
        tone(len + 0.012, 0.578, 612 * k, 0.026, "glass");
        if (name === "switchgear") {
          air(0.021, 0.117, 0.162, 7800, 2591, 1.48, 0.057, 0.002);
          tone(0.07, 2.324, 50, 0.047, "bow");
          tone(0.125, 2.065, 100.4, 0.018);
        }
        break;
      }
      case "jamb": {
        // Knuckles, then four shorter nail drags over sealed hardwood.
        air(0, 0.103, 0.183, 1441, 169, 0.76, pan, 0.002);
        for (const o of [0, 0.135]) {
          tone(
            o,
            0.292,
            [
              [0, 156],
              [0.045, 88],
              [0.252, 72],
            ],
            0.118,
          );
          air(o, 0.142, 0.127, 1913, 457, 1.38, pan, 0.002);
        }
        for (const q of [1, 1.354, 1.637, 1.78]) {
          const at = 0.358 + 0.048 * q;
          tone(
            at,
            0.332,
            [
              [0, 301 * q],
              [0.102, 686 * q],
              [0.181, 593 * q],
              [0.306, 811 * q],
            ],
            0.021 / q,
            "bow",
            pan,
            0.043,
          );
          air(at, 0.298, 0.041, 2331, 1192, 2.8, pan, 0.028);
        }
        air(0.723, 0.24, 0.076, 739, 111, 1.24, pan);
        break;
      }
      case "gustDoor":
        this.rush(
          t,
          1.767,
          0.179,
          [
            [0, -0.7],
            [0.59, 0.35],
            [1.58, 0.56],
          ],
          412,
          1153,
          1.17,
          0.32,
          0.86,
        );
        this.rush(t + 0.064, 2.09, 0.127, 0.2, 862, 113, 0.817, 0.179, 0.394);
        break;
      case "swingShort":
        air(0, 0.613, 0.122, 610, 117, 0.83);
        tone(
          0,
          0.62,
          [
            [0, 184],
            [0.329, 244],
            [0.571, 301],
          ],
          0.049,
          "bow",
          pan,
          0.057,
        );
        break;
      case "slamOak": {
        air(0, 0.128, 0.36, 1488, 157, 1.4);
        air(0.036, 0.76, 0.28, 268, 69, 0.72);
        for (const q of [1, 1.68, 2.98])
          tone(
            0.011,
            1.32,
            [
              [0, 112 * q],
              [0.094, 58 * q],
              [0.818, 47 * q],
            ],
            0.218 / q,
          );
        air(0.087, 0.18, 0.176, 1251, 209, 1.27);
        for (const p of [-0.4, 0.61])
          air(0.32 + p * 0.127, 0.671, 0.035, 3476, 1661, 2, p);
        break;
      }
      case "keyRing":
        for (const n of [0, 1, 2]) {
          air(n * 0.048, 0.096, 0.068, 4480, 824, 2.2);
          tone(
            n * 0.048,
            0.223,
            [
              [0, 1738 + n * 612],
              [0.223, 1675 + n * 606],
            ],
            0.019,
            "felt",
          );
        }
        break;
      case "swingOak": {
        air(0.047, 2.45, 0.158, 571, 99, 0.697, 0.14, 0.171);
        for (const q of [1, 1.017, 2.083])
          tone(
            0,
            2.72,
            [
              [0, 124 * q],
              [0.794, 182 * q],
              [1.481, 157 * q],
              [2.517, 192 * q],
            ],
            0.041 / q,
            "bow",
            q > 2 ? -0.51 : 0.36,
            0.437,
          );
        tone(
          1.996,
          0.712,
          [
            [0, 166],
            [0.38, 56],
          ],
          0.103,
        );
        air(2.012, 0.341, 0.14, 851, 87);
        break;
      }
      case "powder":
      case "swingPine":
        this.rush(
          t,
          1.71,
          0.116,
          [
            [0, -0.97],
            [0.574, 0.86],
            [1.485, 0.11],
          ],
          1662,
          739,
          0.741,
          0.237,
          0.419,
        );
        this.rush(t, 0.974, 0.14, 0.244, 251, 114, 0.634, 0.248, 0.436);
        break;
      case "splinter":
        for (let j = 0; j < 9; j++) {
          const d = 0.007 * j + 0.411 * (j / 9) ** 2;
          air(
            d,
            0.115 + this.rnd() * 0.102,
            0.079 + this.rnd() * 0.071,
            642 + this.rnd() * 1127,
            308,
            0.63,
          );
          tone(
            d,
            0.228,
            119 + this.rnd() * 321,
            0.041 / (1 + j * 0.108),
            "felt",
            -0.35,
            0.001,
          );
        }
        break;
      case "ivory":
      case "ivoryHigh": {
        const f = name === "ivory" ? 123.471 : 243.96;
        // Mistuned unison, inharmonic steel overtones and the damper falling back.
        for (const [n, dt, v] of [
          [1, 0, 0.128],
          [1.006, 0.012, 0.065],
          [2.003, 0.002, 0.045],
          [3.015, 0.008, 0.02],
          [4.067, 0, 0.015],
          [6.134, 0.002, 0.012],
        ])
          tone(dt, 1.946 / Math.sqrt(n), f * n, v, "felt", -0.29, 0.004);
        air(0.006, 0.13, 0.085, 926, 287, 0.71, -0.2);
        air(0.353, 0.231, 0.058, 217, 103, 0.79, -0.1);
        break;
      }
      case "lineRings":
        for (const d of [
          0, 0.068, 0.136, 0.204, 0.272, 0.392, 0.46, 0.528, 0.596,
        ]) {
          const hz = ((d * 1000) | 0) % 136 === 0 ? 1134.2 : 1376.1;
          tone(d, 0.509, hz, 0.041, "bell", 0.06, 0.002);
          tone(d + 0.001, 0.618, hz * 1.005, 0.021, "sine", -0.02, 0.002);
          air(d, 0.067, 0.036, 2051, 742, 1.32, 0.067, 0.001);
        }
        break;
      case "dialTone":
        this.rush(t, 2.719, 0.032, 0.74, 1861, 1317, 0.72, 0.021, 2.217);
        tone(0, 1.49, 421, 0.013, "felt", 0.71, 0.036);
        tone(0.048, 1.51, 424.8, 0.014, "glass", 0.77, 0.017);
        break;
      case "phoneBrake":
      case "whine": {
        const k = name === "phoneBrake" ? 0.46 : 1;
        for (const f of [478, 482.59, 957.2, 1396]) {
          tone(
            0,
            k * 1.77,
            [
              [0, f * 0.62],
              [0.416 * k, f],
              [1.456 * k, 0.67 * f],
            ],
            0.037 * k,
            "glass",
            0.67,
            k * 0.331,
          );
        }
        air(0, 1.41 * k, 0.092 * k, 1971, 1451, 3.148, 0.54, 0.19);
        break;
      }
      case "trolley": {
        const pass = [
          [0, 0.885],
          [0.87, 0.52],
          [1.941, -0.048],
          [2.517, -0.46],
        ];
        this.rush(t, 3.12, 0.227, pass, 324, 148, 0.72, 0.57, 2.29);
        for (const n of [1, 1.41, 2]) {
          this.tone(
            t,
            3.246,
            [
              [0, 63 * n],
              [1.776, 88 * n],
              [2.8, 49 * n],
            ],
            0.073 / n,
            pass,
            "bow",
            0.786,
            2.074,
            this.effects,
          );
        }
        for (let k = 0; k < 13; k++)
          air(
            0.085 + k * 0.163,
            0.229,
            0.049,
            1349,
            324,
            1.43,
            0.416 - k * 0.056,
            0.021,
          );
        break;
      }
      case "tension":
      case "swingCar":
        for (const f of [1, 2.441, 3.64]) {
          this.tone(
            t,
            2.73,
            [
              [0, 78 * f],
              [0.681, 119 * f],
              [1.811, 86 * f],
              [2.53, 111 * f],
            ],
            0.061 / f,
            0.052,
            "bow",
            0.044,
            0.706,
            this.effects,
          );
        }
        air(0, 0.131, 0.178, 1318, 154, 0.866);
        break;
      case "fault":
        tone(
          0,
          1.722,
          [
            [0, 140],
            [0.382, 42],
            [1.641, 31],
          ],
          0.153,
          "bow",
        );
        air(0.031, 0.346, 0.192, 2127, 188, 0.914, 0.38, 0.005);
        air(0.187, 1.841, 0.175, 121, 67, 0.442, 0.66, 0.233);
        for (let j = 0; j < 6; j++)
          air(
            this.rnd() * 0.786,
            0.218,
            0.085,
            1593,
            446,
            1.18,
            0.17 + 0.066 * j,
          );
        break;
      case "avalanche": {
        const pass = [
          [0, 0.91],
          [1.26, 0.51],
          [1.875, -0.111],
          [3.164, -0.69],
        ];
        this.rush(t, 4.366, 0.525, pass, 234, 77, 0.57, 1.237, 2.41);
        this.rush(t + 0.208, 3.979, 0.364, pass, 599, 1358, 0.643, 1.331, 2.13);
        this.rush(t + 0.436, 3.13, 0.141, pass, 2231, 4351, 0.713, 1.44, 1.96);
        this.tone(
          t,
          4.16,
          [
            [0, 62],
            [1.471, 41.58],
            [3.901, 33],
          ],
          0.116,
          0.14,
          "felt",
          1.32,
          2.81,
          this.effects,
        );
        for (let i = 0; i < 14; i++) {
          const d = 0.28 + this.rnd() * 2.72;
          tone(
            d,
            0.371,
            [
              [0, 125 + this.rnd() * 94],
              [0.171, 42 + this.rnd() * 48],
            ],
            0.065,
            "felt",
            0.94 - 0.53 * d,
          );
          air(
            d,
            0.32,
            0.174,
            538 + this.rnd() * 1293,
            182,
            0.764,
            0.94 - 0.49 * d,
          );
        }
        break;
      }
      case "canopy":
      case "impactIce":
      case "burial":
        tone(
          0,
          0.886,
          [
            [0, 226],
            [0.048, 98],
            [0.676, 37],
          ],
          0.141,
        );
        air(0, 0.385, 0.213, 1824, 178, 0.811);
        for (let j = 0; j < 6; j++) {
          const d = 0.013 + 0.648 * this.rnd();
          air(
            d,
            0.188,
            0.073,
            989 + 0.6 * 1412 * this.rnd(),
            137,
            0.63,
            2 * this.rnd() - 1,
          );
        }
        if (name === "burial")
          this.rush(t, 1.37, 0.67, -0.09, 3561, 66, 0.47, 0.082, 0.361);
        break;
      case "empty":
      case "magazine":
      case "slide": {
        const rack = name === "slide",
          dry = name === "empty";
        air(0, dry ? 0.058 : 0.138, dry ? 0.092 : 0.148, 3788, 903, 1.79);
        tone(0.002, 0.094, rack ? 708 : 989, 0.038, "bell");
        if (!dry) {
          air(rack ? 0.086 : 0.037, 0.142, 0.137, 1281, 3281, 1.2);
          tone(0.083, 0.167, 311, 0.057);
        }
        break;
      }
      case "bell0":
      case "bell1":
      case "bell2": {
        const p = [196, 155.56, 233.08][+name.at(-1)];
        for (const [i, n] of [1, 2.03, 2.47, 3.86, 4.11].entries())
          tone(0.012 * i, 4.71 - i * 0.53, p * n, 0.101 / (i + 1), "bell");
        air(0.48, 0.53, 0.18, 924, 171, 1.33);
        tone(0.63, 0.49, 108, 0.051);
        break;
      }
      case "chord":
      case "organ": {
        const loud = name === "organ";
        // A sympathetic vibration at the doorway becomes a sustained bass
        // chord in the organ pipes. The detuning follows the tower clock.
        for (const [i, hz] of [49, 74.32, 98.42, 196.47, 294.9].entries()) {
          const k = loud ? 0.069 : 0.035;
          tone(
            i * 0.042,
            loud ? 3.57 : 2.5,
            [
              [0, hz],
              [1.51, hz * 0.984],
              [2.44, hz * 0.97],
            ],
            k / (1 + 0.73 * i),
            "bow",
            pan,
            0.23,
          );
          tone(
            0.072 * i,
            1.36,
            hz * 3.96,
            0.021 / (1 + 0.54 * i),
            "felt",
            pan,
            0.007,
          );
        }
        if (loud) air(0.2, 1.61, 0.118, 263, 2082, 1.82, pan, 0.41);
        break;
      }
      case "linen":
      case "ward":
        air(0.04, 0.87, 0.108, 2846, 1004, 1.73, pan, 0.25);
        air(0.63, 0.93, 0.084, 1324, 3794, 2.11, pan, 0.26);
        for (let k = 0; k < 3; k++)
          tone(0.28 * k, 0.48, 641 + this.rnd() * 284, 0.036, "bell");
        if (name === "ward") {
          tone(
            0.18,
            2.2,
            [
              [0, 171],
              [0.31, 341],
              [1.83, 79],
            ],
            0.058,
            "bow",
            pan,
            0.19,
          );
          this.crack(t + 0.53, pan, 0.27);
        }
        break;
      case "bellow":
        tone(
          0,
          1.44,
          [
            [0, 197],
            [0.46, 98],
            [1.19, 63],
          ],
          0.107,
          "bow",
          pan,
          0.053,
        );
        tone(
          0,
          1.38,
          [
            [0, 391],
            [0.61, 197],
            [1.28, 67],
          ],
          0.041,
          "bow",
          pan,
          0.21,
        );
        air(0.19, 0.88, 0.21, 187, 867, 1.12, pan, 0.11);
        break;
      case "stride":
        air(0, 0.64, 0.179, 134, 881, 1.39, pan, 0.23);
        break;
      case "slam":
        air(0, 0.61, 0.27, 761, 84, 1.43);
        tone(
          0.012,
          0.78,
          [
            [0, 159],
            [0.106, 67],
            [0.73, 44],
          ],
          0.138,
        );
        for (const [i, hz] of [1187, 1064, 886, 559].entries())
          tone(0.084 * i, 0.641, hz, 0.023, "bell");
        break;
      case "unfold":
        this.rush(t, 1.8, 0.143, pan, 136, 1324, 1.33, 0.68, 0.84);
        tone(
          0.14,
          2.78,
          [
            [0, 71],
            [1.48, 118],
            [2.7, 59],
          ],
          0.088,
          "bow",
          pan,
          0.3,
        );
        for (let j = 0; j < 5; j++)
          tone(0.19 + j * 0.213, 0.47, 703 + this.rnd() * 136, 0.028, "bell");
        break;
      case "unravel":
      case "burn":
        air(0, 1.34, 0.26, 2567, 128, 0.91, pan, 0.049);
        tone(
          0.033,
          1.14,
          [
            [0, 321],
            [0.41, 166],
            [1.1, 51],
          ],
          0.062,
          "bow",
        );
        if (name === "unravel") this.crack(t, 0.03, 0.37);
        break;
      case "pursuit":
        air(0, 0.331, 0.184, 417, 93, 0.8);
        tone(0.018, 0.38, 79 + this.rnd() * 27, 0.064);
        if (this.rnd() < 0.61)
          tone(0.087, 0.517, 1481 + this.rnd() * 276, 0.019, "bell");
        break;
      case "dragHeel":
        air(0, 0.203, 0.119, 421, 94, 0.91);
        tone(0.009, 0.241, 102 + this.rnd() * 18, 0.039);
        air(
          0.067,
          0.261 + this.rnd() * 0.09,
          0.067,
          1368,
          430,
          1.07,
          pan,
          0.036,
        );
        break;
      case "breach":
        air(0, 0.154, 0.181, 279, 1428, 1.4);
        air(0.047, 0.588, 0.144, 3620, 541, 0.89, pan, 0.051);
        tone(
          0.017,
          0.411,
          [
            [0, 218],
            [0.081, 94],
            [0.403, 67],
          ],
          0.062,
          "bow",
        );
        break;
      case "scrabble":
        for (let k = 0; k < 3; k++) {
          const dt = 0.052 * k + 0.016 * this.rnd();
          air(
            dt,
            0.108,
            0.098 / (k * 0.4 + 1),
            1710 + 810 * this.rnd(),
            244,
            1.17,
          );
          tone(dt + 0.009, 0.126, 132 + 53 * this.rnd(), 0.032 / (k * 0.4 + 1));
        }
        break;
      case "steel":
        air(0, 0.31, 0.049, 621, 1340, 1.38, pan, 0.14);
        tone(0.083, 0.619, 1375 + this.rnd() * 52, 0.009, "bell", pan, 0.032);
        tone(0.145, 0.419, 1824 + this.rnd() * 31, 0.006, "bell");
        break;
      case "hinge":
        air(0, 0.477, 0.128, 439, 2231, 1.77, pan, 0.109);
        tone(
          0.026,
          0.481,
          [
            [0, 319],
            [0.246, 432],
            [0.458, 720],
          ],
          0.044,
          "bow",
          pan,
          0.091,
        );
        tone(0.332, 0.323, 1327, 0.012, "bell");
        break;
      case "shear":
        air(0, 0.21, 0.22, 2904, 203, 0.88, pan, 0.022);
        air(0.077, 0.175, 0.153, 1248, 93, 0.67);
        tone(
          0.063,
          0.494,
          [
            [0, 885],
            [0.197, 488],
            [0.478, 341],
          ],
          0.029,
          "bell",
        );
        break;
      case "windup":
        this.rush(t, 0.77, 0.194, pan, 251, 1735, 1.36, 0.127, 0.36);
        tone(
          0.04,
          0.94,
          [
            [0, 133],
            [0.48, 187],
            [0.84, 114],
          ],
          0.083,
          "bow",
          pan,
          0.13,
        );
        break;
      case "slash":
        air(0, 0.34, 0.24, 1776, 269, 0.67, pan, 0.054);
        break;
      case "wound":
        air(0, 0.57, 0.41, 574, 97, 0.68);
        tone(
          0.006,
          0.84,
          [
            [0, 141],
            [0.056, 55],
            [0.81, 47],
          ],
          0.22,
          "felt",
        );
        break;
      case "coat":
        air(0.019, 0.26, 0.23, 684, 171, 0.624);
        tone(0.031, 0.31, 114, 0.053);
        break;
      case "brassHit":
      case "ricochet":
        air(0.01, 0.178, 0.11, 3242, 1305, 1.4);
        tone(
          0.053,
          0.663,
          [
            [0, 1741],
            [0.23, 1030],
            [0.59, 491],
          ],
          0.033,
          "bell",
        );
        if (name === "brassHit") tone(0.026, 1.37, 399, 0.067, "glass");
        break;
      case "comet":
        this.rush(
          t,
          2.46,
          0.194,
          [
            [0, -0.82],
            [1.51, -0.34],
            [2.34, 0.17],
          ],
          201,
          3907,
          0.99,
          1.52,
          1.97,
        );
        this.tone(
          t,
          2.2,
          [
            [0, 286],
            [1.6, 992],
            [2.17, 53],
          ],
          0.024,
          [
            [0, -0.71],
            [1.98, 0.05],
          ],
          "glass",
          1.3,
          1.81,
          this.effects,
        );
        break;
      case "tidal":
        tone(
          0,
          3.1,
          [
            [0, 103],
            [0.46, 59],
            [3.09, 29],
          ],
          0.127,
          "bow",
        );
        air(0.054, 2.13, 0.211, 431, 61, 0.759, pan, 0.021);
        break;
      case "rockslide":
        this.rush(
          t,
          2.13,
          0.28,
          [
            [0, -0.91],
            [1.13, -0.48],
            [2.12, 0.24],
          ],
          178,
          712,
          0.71,
          0.31,
          1.01,
        );
        for (let i = 0; i < 8; i++)
          air(0.084 * i, 0.29, 0.095, 1370 + this.rnd() * 611, 284, 0.81);
        break;
      case "watch":
        this.rush(t, 1.3, 0.071, pan, 1921, 138, 1.17, 0.22, 0.34);
        tone(0.14, 1.72, 586, 0.024, "glass", pan, 0.07);
        break;
      case "ice":
        air(0, 0.25, 0.055, 2011, 528, 1.12);
        tone(
          0,
          0.38,
          [
            [0, 285],
            [0.38, 126],
          ],
          0.019,
        );
        break;
      case "knock":
      case "echo": {
        const deep = name === "echo";
        tone(0, 0.22, deep ? 113 : 224, 0.063);
        tone(0, 0.87, deep ? 159 : 313, 0.027, "bell");
        air(0, 0.21, 0.11, deep ? 609 : 1740, 149);
        if (deep) air(0.08, 1.3, 0.088, 222, 69, 0.76);
        break;
      }
      case "stone":
      case "bounce":
        for (const d of [0, 0.191, 0.322]) {
          tone(
            d,
            0.19,
            name === "stone" ? 401 : 645,
            0.039 * (1 - d * 2),
            "bell",
          );
          air(d, 0.18, 0.162 * (1 - d * 2), 1254, 559, 1.1);
        }
        break;
      case "wind":
        this.rush(
          t,
          3.62,
          0.21,
          [
            [0, -0.77],
            [1.74, 0.45],
            [3.48, 0.21],
          ],
          167,
          671,
          0.9,
          0.84,
          1.92,
        );
        break;
      case "branch":
      case "plank":
      case "rip":
        for (let i = 0; i < 8; i++) {
          const delay = i * i * 0.006 + this.rnd() * 0.01;
          air(delay, 0.153, 0.107, name === "rip" ? 4231 : 1631, 552, 0.87);
          if (name !== "rip") tone(delay, 0.19, 291 - 21 * i, 0.025);
        }
        if (name === "plank") air(0.16, 1.2, 0.29, 478, 103, 0.89);
        break;
      case "rumble":
      case "cliff":
        this.rush(t, 2.28, 0.33, pan, 173, 47, 0.76, 0.11, 0.45);
        tone(
          0,
          2.61,
          [
            [0, 69],
            [0.37, 57],
            [2.61, 34],
          ],
          0.089,
          "bow",
          pan,
          0.09,
        );
        for (let i = 0; i < 7; i++)
          air(
            0.058 + i * 0.184,
            0.23,
            0.069,
            464 + this.rnd() * 302,
            115,
            0.79,
          );
        break;
      case "shatterLip":
        for (let j = 0; j < 14; j++) {
          const k = this.rnd(),
            p = (k - 0.5) * 1.57;
          air(0.026 * j, 0.16, 0.065, 3160 * k + 372, 671, 2.04, p);
          if (j % 2 === 0)
            tone(0.031 * j, 0.256, 628 + 1911 * k, 0.026, "felt", p);
        }
        air(0.051, 0.86, 0.149, 361, 79, 1.48);
        break;
      case "surface":
        this.rush(
          t,
          1.021,
          0.196,
          [
            [0, 0.18],
            [0.45, -0.196],
            [0.86, 0.284],
          ],
          464,
          2341,
          0.833,
          0.034,
          0.61,
        );
        air(0.106, 0.871, 0.105, 1029, 1958, 2.047);
        for (let j = 0; j < 18; j++)
          air(
            0.26 + j * 0.083,
            0.137,
            0.029,
            2675,
            788 + 712 * this.rnd(),
            2.46,
            this.rnd() - 0.5,
          );
        break;
      case "skidWet":
        air(0.01, 0.381, 0.144, 1592, 326, 1.42);
        air(0.26, 0.469, 0.097, 2987, 262, 1.32);
        tone(
          0.061,
          0.307,
          [
            [0, 121],
            [0.256, 47],
          ],
          0.063,
        );
        break;
      case "coughLow":
        air(0, 0.219, 0.121, 616, 2160, 1.06);
        air(0.071, 0.318, 0.144, 698, 221, 2.77);
        air(0.358, 0.425, 0.061, 1106, 1812, 1.54, 0, 0.104);
        break;
      case "breath":
      case "cough":
        // Unvoiced air only. No actor or spoken line is synthesised.
        this.rush(t, 0.84, 0.078, pan, 622, 1490, 1.38, 0.24, 0.38);
        if (name === "cough")
          for (const d of [0.078, 0.375]) {
            air(d, 0.195, 0.172, 728, 1968, 0.92);
            air(d + 0.072, 0.25, 0.155, 579, 179, 2.02);
          }
        break;
      case "boltShear": {
        const strike = 0.76 + this.rnd() * 0.32;
        air(0, 0.167, 0.254, 3541, 486, 0.73);
        for (const h of [1, 2.467, 4.017])
          tone(
            0.005,
            1.25 / h,
            [
              [0, 427 * h * strike],
              [0.067, 251 * h * strike],
              [0.78, 137 * h],
            ],
            0.107 / h,
            "bow",
          );
        air(0.112, 0.296, 0.164, 716, 151, 0.78);
        break;
      }
      case "dropWood":
        for (const t of [0, 0.081, 0.231]) {
          const q = 0.63 + this.rnd() * 0.71;
          air(t, 0.119, 0.132, 1822, 491, 0.78);
          tone(
            t,
            0.412,
            [
              [0, 166 * q],
              [0.18, 73 * q],
            ],
            0.106,
            "felt",
          );
        }
        air(0.201, 1.328, 0.163, 515, 74, 0.612);
        air(1.369, 0.69, 0.063, 1664, 82, 0.98);
        break;
      case "catchLine":
        air(0, 0.24, 0.194, 1672, 184, 1.22);
        tone(
          0.015,
          0.512,
          [
            [0, 167],
            [0.17, 76],
            [0.421, 43],
          ],
          0.181,
          "felt",
        );
        tone(
          0.061,
          1.28,
          [
            [0, 439],
            [0.166, 178],
            [0.98, 237],
          ],
          0.058,
          "bow",
        );
        break;
      case "railStep":
        air(0, 0.248, 0.094, 1926, 399, 0.763);
        tone(
          0,
          0.742,
          [
            [0, 117],
            [0.218, 74],
            [0.69, 91],
          ],
          0.045,
          "bow",
        );
        break;
      case "cable":
        tone(
          0,
          1.47,
          [
            [0, 346],
            [0.14, 314],
            [0.73, 223],
            [1.47, 189],
          ],
          0.033,
          "bow",
        );
        air(0, 0.32, 0.071, 2700, 864, 1.41);
        break;
      case "winch":
        for (let i = 0; i < 19; i++) {
          const d =
            0.05 + 2.25 * (0.5 - 0.5 * Math.cos((Math.PI * (i + 1)) / 20));
          tone(d, 0.122, 258 + i, 0.034);
          air(d, 0.13, 0.098, 1694, 370);
        }
        this.rush(t, 2.4, 0.078, pan, 132, 457, 2.83, 0.34, 1.94);
        break;
      case "brake":
      case "latch":
      case "catch":
      case "switch":
      case "plate":
        tone(0, 0.113, 259, 0.041);
        tone(0.017, 0.27, name === "plate" ? 844 : 501, 0.023, "bell");
        air(0, 0.138, 0.074, 2583, 425);
        if (name === "brake") tone(0.041, 0.38, 114, 0.066);
        break;
      case "crack":
        this.crack(t, pan, 0.94);
        break;
      case "splash":
        this.fallen = false;
        this.splash(t);
        break;
      case "water":
        this.rush(t, 2.33, 0.25, pan, 315, 75, 0.87, 0.15, 0.47);
        break;
      case "ignite":
        air(0, 0.2, 0.21, 4169, 1499);
        this.rush(t + 0.09, 1.26, 0.24, pan, 316, 2101, 0.83, 0.13, 0.33);
        break;
      case "hiss":
        this.rush(t, 5.1, 0.076, pan, 1848, 2512, 0.8, 0.11, 3.67);
        break;
      case "gravel":
      case "snow":
      case "grab":
      case "paper":
      case "cloth":
      case "wood":
      case "door":
        air(0, 0.24, 0.061, 2001, 488, 0.84);
        break;
    }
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
