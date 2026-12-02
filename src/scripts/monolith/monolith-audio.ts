const VOLUME_STORAGE_KEY = "monolith-volume";
const MUTED_STORAGE_KEY = "monolith-muted";
export const DEFAULT_MONOLITH_VOLUME = 60;

const midiFrequency = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

const easeUnit = (value: number) => {
  const clamped = Math.min(1, Math.max(0, value));
  return clamped * clamped * (3 - 2 * clamped);
};

interface VoiceNode {
  osc: OscillatorNode;
  gain: GainNode;
  level: number;
  next: number;
}

export interface SoundSnapshot {
  enabled: boolean;
  displayedVolume: number;
}

export interface SoundController {
  getSnapshot: () => SoundSnapshot;
  subscribe: (listener: () => void) => () => void;
  setEnabled: (enabled: boolean, fade?: number) => void;
  setVolume: (value: number) => void;
  startFromGesture: () => boolean;
}

/**
 * Procedural Web Audio synthesizer for the Quasar Warp + Basalt Plain + Monolith.
 * Pure Web Audio API synthesis (0 KB external audio assets), with no creature calls.
 */
export class MonolithAudio {
  ctx: AudioContext | null = null;
  on = false;
  volume = DEFAULT_MONOLITH_VOLUME / 100;
  disposed = false;

  private master!: GainNode;
  private out!: GainNode;
  private fx!: GainNode;
  private reverb!: ConvolverNode;
  private bendLow!: ConstantSourceNode;
  private bendHigh!: ConstantSourceNode;
  private lowFilter!: BiquadFilterNode;
  private lowBus!: GainNode;
  private highBus!: GainNode;
  private subBus!: GainNode;
  private breath!: BiquadFilterNode;
  private breathBus!: GainNode;
  private pureBus!: GainNode;

  private voices: VoiceNode[] = [];
  private nextBell = 0;
  private atEnd = false;
  private lastParam = 0;
  private quietUntil = 0;
  private activeHits = 0;
  private gritBuf: AudioBuffer | null = null;

  private outGain(): number {
    return 1.8 * this.volume * this.volume;
  }

  setVolume(normalized: number): void {
    this.volume = Math.min(1, Math.max(0, normalized));
    if (this.ctx && this.out) {
      this.out.gain.setTargetAtTime(this.outGain(), this.ctx.currentTime, 0.04);
    }
  }

  private createImpulse(durationSec: number): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    let filteredLeft = 0;
    let filteredRight = 0;
    for (let i = 0; i < length; i++) {
      const tail = 1 - i / length;
      const tailSquared = tail * tail;
      const coeff = 0.42 * tailSquared + 0.015;
      const amplitude = tailSquared * tail * Math.min(1, i / 600);
      filteredLeft += (Math.random() * 2 - 1 - filteredLeft) * coeff;
      filteredRight += (Math.random() * 2 - 1 - filteredRight) * coeff;
      left[i] = filteredLeft * amplitude;
      right[i] = filteredRight * amplitude;
    }
    return buffer;
  }

  private createChoirWave(freq: number): PeriodicWave {
    const ctx = this.ctx!;
    const real = new Float32Array(48);
    const imag = new Float32Array(48);
    const formants: ReadonlyArray<readonly [number, number, number]> = [
      [360, 110, 1],
      [740, 150, 0.45],
      [2400, 260, 0.08],
    ];
    for (let h = 1; h < 48 && h * freq < 5000; h++) {
      const f = h * freq;
      let amp = 0.015;
      for (const [center, width, weight] of formants) {
        amp += weight * Math.exp(-((f - center) ** 2) / (2 * width * width));
      }
      imag[h] = amp / Math.sqrt(h);
    }
    return ctx.createPeriodicWave(real, imag);
  }

  private build(): void {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = (this.ctx = new AudioCtx());
    const now = ctx.currentTime;

    this.master = ctx.createGain();
    this.master.gain.value = 0;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.ratio.value = 3;
    comp.attack.value = 0.05;
    comp.release.value = 0.8;

    this.out = ctx.createGain();
    this.out.gain.value = this.outGain();

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -2;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.2;

    this.master.connect(comp).connect(this.out);
    this.out.connect(limiter).connect(ctx.destination);

    this.fx = ctx.createGain();
    this.fx.gain.value = 0;
    this.fx.connect(this.out);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.createImpulse(9);
    const revReturn = ctx.createGain();
    revReturn.gain.value = 0.85;
    this.reverb.connect(revReturn).connect(this.master);

    const routeBus = (node: AudioNode, dry: number, wet: number) => {
      const dryGain = ctx.createGain();
      dryGain.gain.value = dry;
      node.connect(dryGain).connect(this.master);
      const wetGain = ctx.createGain();
      wetGain.gain.value = wet;
      node.connect(wetGain).connect(this.reverb);
    };

    this.bendLow = ctx.createConstantSource();
    this.bendHigh = ctx.createConstantSource();
    this.bendLow.offset.value = 0;
    this.bendHigh.offset.value = 0;
    this.bendLow.start();
    this.bendHigh.start();

    this.lowFilter = ctx.createBiquadFilter();
    this.lowFilter.type = "lowpass";
    this.lowFilter.frequency.value = 420;
    this.lowFilter.Q.value = 0.6;

    this.lowBus = ctx.createGain();
    this.lowBus.gain.value = 0.16;
    this.lowFilter.connect(this.lowBus);
    routeBus(this.lowBus, 0.55, 0.75);

    [38, 39, 44.5, 45, 46, 48, 49, 49.5, 50, 51, 53, 55.5, 56, 57].forEach(
      (midi) =>
        this.addVoice(
          midiFrequency(midi),
          this.lowFilter,
          this.bendLow,
          0.05 + Math.random() * 0.03,
        ),
    );

    this.highBus = ctx.createGain();
    this.highBus.gain.value = 0;
    const highFilter = ctx.createBiquadFilter();
    highFilter.type = "lowpass";
    highFilter.frequency.value = 2400;
    highFilter.connect(this.highBus);
    routeBus(this.highBus, 0.25, 1);

    [74, 74.5, 75, 76, 77, 77.5, 79].forEach((midi) =>
      this.addVoice(
        midiFrequency(midi),
        highFilter,
        this.bendHigh,
        0.03,
        "sine",
      ),
    );

    this.subBus = ctx.createGain();
    this.subBus.gain.value = 0;
    routeBus(this.subBus, 0.9, 0.25);

    const subNotes: ReadonlyArray<readonly [number, number]> = [
      [midiFrequency(26), 0.6],
      [midiFrequency(26) * 1.0028, 0.5],
      [midiFrequency(38), 0.16],
    ];
    for (const [freq, level] of subNotes) {
      const osc = ctx.createOscillator();
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.value = level;
      osc.connect(gain).connect(this.subBus);
      osc.start(now);
    }

    // Wind / atmospheric breath noise loop
    const windLen = ctx.sampleRate * 4;
    const windBuf = ctx.createBuffer(1, windLen, ctx.sampleRate);
    const windSamples = windBuf.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < windLen; i++) {
      brown = (brown + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      windSamples[i] = brown * 3.5;
    }
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = windBuf;
    windSrc.loop = true;

    this.breath = ctx.createBiquadFilter();
    this.breath.type = "bandpass";
    this.breath.frequency.value = 260;
    this.breath.Q.value = 0.9;

    this.breathBus = ctx.createGain();
    this.breathBus.gain.value = 0.05;
    windSrc.connect(this.breath).connect(this.breathBus);
    routeBus(this.breathBus, 0.5, 0.6);
    windSrc.start(now);

    this.pureBus = ctx.createGain();
    this.pureBus.gain.value = 0;
    routeBus(this.pureBus, 0.5, 0.9);
    const pureNotes: ReadonlyArray<readonly [number, number]> = [
      [midiFrequency(62), 0.5],
      [midiFrequency(74), 0.2],
      [midiFrequency(69), 0.12],
    ];
    for (const [freq, level] of pureNotes) {
      const osc = ctx.createOscillator();
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.value = level;
      osc.connect(gain).connect(this.pureBus);
      osc.start(now);
    }

    this.nextBell = now + 6;
  }

  private addVoice(
    freq: number,
    target: AudioNode,
    bend: ConstantSourceNode,
    level: number,
    type?: OscillatorType,
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    if (type) {
      osc.type = type;
    } else {
      osc.setPeriodicWave(this.createChoirWave(freq));
    }
    osc.frequency.value = freq;
    osc.detune.value = (Math.random() - 0.5) * 16;
    bend.connect(osc.detune);

    const gain = ctx.createGain();
    gain.gain.value = level * Math.random();
    const pan = ctx.createStereoPanner();
    pan.pan.value = (Math.random() - 0.5) * 1.4;

    osc.connect(gain).connect(pan).connect(target);
    osc.start();
    this.voices.push({
      osc,
      gain,
      level,
      next: ctx.currentTime + Math.random() * 4,
    });
  }

  private strikeBell(when: number): void {
    const ctx = this.ctx!;
    const baseFreq = [midiFrequency(38), midiFrequency(33), midiFrequency(41)][
      (Math.random() * 3) | 0
    ];
    const env = ctx.createGain();
    env.gain.setValueAtTime(1e-4, when);
    env.gain.exponentialRampToValueAtTime(0.05, when + 1.8);
    env.gain.exponentialRampToValueAtTime(1e-4, when + 12);

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1400;
    env.connect(lp);
    lp.connect(this.reverb);

    const dry = ctx.createGain();
    dry.gain.value = 0.25;
    lp.connect(dry).connect(this.master);

    const partials: ReadonlyArray<readonly [number, number]> = [
      [1, 1],
      [2.76, 0.45],
      [5.4, 0.22],
      [8.93, 0.1],
      [13.34, 0.05],
    ];
    for (const [ratio, weight] of partials) {
      const osc = ctx.createOscillator();
      osc.frequency.value = baseFreq * ratio;
      osc.detune.value = (Math.random() - 0.5) * 8;
      const g = ctx.createGain();
      g.gain.value = weight;
      osc.connect(g).connect(env);
      osc.start(when);
      osc.stop(when + 12.5);
    }
  }

  toggle(fadeSeconds = 1.6): boolean {
    if (this.disposed) return false;
    if (!this.ctx) this.build();
    this.on = !this.on;
    this.ctx!.resume().catch(() => {});
    const now = this.ctx!.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(
      this.on ? 0.7 : 0,
      now,
      this.on ? fadeSeconds : 0.4,
    );
    this.fx.gain.cancelScheduledValues(now);
    this.fx.gain.setTargetAtTime(this.on ? 0.7 : 0, now, 0.2);
    return this.on;
  }

  /**
   * 2.4s synthesized relativistic jump sequence triggered directly on the click gesture:
   * quasar radio pulse -> filtered accretion sweep -> sub-bass Doppler drop -> spatial chord into reverb.
   */
  playWarpSequence(): void {
    if (this.disposed || !this.on || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1. Initial quasar radio lock pulse (0.0s - 0.5s)
    const lockOsc = ctx.createOscillator();
    lockOsc.type = "sine";
    lockOsc.frequency.setValueAtTime(528, now);
    lockOsc.frequency.exponentialRampToValueAtTime(880, now + 0.35);
    const lockGain = ctx.createGain();
    lockGain.gain.setValueAtTime(1e-4, now);
    lockGain.gain.exponentialRampToValueAtTime(0.11, now + 0.04);
    lockGain.gain.exponentialRampToValueAtTime(1e-4, now + 0.6);
    lockOsc.connect(lockGain).connect(this.reverb);
    lockGain.connect(this.master);
    lockOsc.start(now);
    lockOsc.stop(now + 0.65);

    // 2. Relativistic sub-bass Doppler drop (0.2s - 2.3s): 90 Hz -> 28 Hz
    const sub = ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.setValueAtTime(90, now + 0.15);
    sub.frequency.exponentialRampToValueAtTime(28, now + 2.25);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(1e-4, now);
    subGain.gain.exponentialRampToValueAtTime(0.28, now + 0.65);
    subGain.gain.setTargetAtTime(1e-4, now + 1.8, 0.28);
    sub.connect(subGain).connect(this.master);
    subGain.connect(this.reverb);
    sub.start(now);
    sub.stop(now + 2.6);

    // 3. Filtered accretion wind sweep (0.1s - 2.4s)
    const noiseLen = Math.floor(ctx.sampleRate * 2.5);
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    const sweepFilter = ctx.createBiquadFilter();
    sweepFilter.type = "bandpass";
    sweepFilter.Q.value = 1.6;
    sweepFilter.frequency.setValueAtTime(160, now);
    sweepFilter.frequency.exponentialRampToValueAtTime(1450, now + 1.55);
    sweepFilter.frequency.exponentialRampToValueAtTime(220, now + 2.4);
    const sweepGain = ctx.createGain();
    sweepGain.gain.setValueAtTime(1e-4, now);
    sweepGain.gain.exponentialRampToValueAtTime(0.14, now + 1.1);
    sweepGain.gain.exponentialRampToValueAtTime(1e-4, now + 2.45);
    noiseSrc.connect(sweepFilter).connect(sweepGain).connect(this.reverb);
    sweepGain.connect(this.master);
    noiseSrc.start(now);
    noiseSrc.stop(now + 2.5);

    // 4. Spatial harmonic chord blooming into the 9s reverb (0.7s - 3.6s)
    const chordMidi = [50, 57, 64, 66, 69]; // D3 A3 E4 F#4 A4
    chordMidi.forEach((midi, idx) => {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(
        midiFrequency(midi),
        now + 0.65 + idx * 0.08,
      );
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(1e-4, now + 0.6);
      g.gain.exponentialRampToValueAtTime(0.032, now + 1.75);
      g.gain.exponentialRampToValueAtTime(1e-4, now + 3.8);
      osc.connect(lp).connect(g).connect(this.reverb);
      osc.start(now + 0.6);
      osc.stop(now + 3.9);
    });
  }

  update({ weightless = 0, dive = 0, takeover = 0 } = {}): void {
    if (!this.on || !this.ctx) return;
    const now = this.ctx.currentTime;
    for (const v of this.voices) {
      if (now < v.next) continue;
      v.osc.detune.setTargetAtTime(
        (Math.random() - 0.5) * 40,
        now,
        3 + Math.random() * 5,
      );
      v.gain.gain.setTargetAtTime(
        v.level * (0.15 + Math.random() * 0.85),
        now,
        2 + Math.random() * 4,
      );
      v.next = now + 3 + Math.random() * 7;
    }

    if (takeover > 0.5) {
      this.atEnd = true;
    } else if (this.atEnd && takeover <= 0.01) {
      this.atEnd = false;
      this.quietUntil = now + 9;
    }

    const canBell = now > this.quietUntil;
    if (now > this.nextBell) {
      if (takeover < 0.2 && canBell) this.strikeBell(now + 0.05);
      this.nextBell = now + 11 + Math.random() * 14;
    }

    if (now - this.lastParam < 0.1) return;
    this.lastParam = now;

    const diveEase = easeUnit(dive);
    const tau = 1.2;
    this.lowFilter.frequency.setTargetAtTime(420 + weightless * 700, now, 0.6);
    this.lowBus.gain.setTargetAtTime(
      (0.16 + weightless * 0.08) * (1 - 0.85 * diveEase) * (1 - takeover),
      now,
      tau,
    );
    this.highBus.gain.setTargetAtTime(
      weightless * 0.55 * (1 - diveEase),
      now,
      tau,
    );
    this.bendLow.offset.setTargetAtTime(weightless * 30, now, 2.5);
    this.bendHigh.offset.setTargetAtTime(weightless * 60, now, 2.5);
    this.subBus.gain.setTargetAtTime(0.42 * diveEase * diveEase, now, 1.6);
    this.breathBus.gain.setTargetAtTime(0.035 * (1 - takeover), now, 2);
    this.pureBus.gain.setTargetAtTime(takeover * 0.2, now, 1.6);
  }

  awaken(): void {
    if (!this.on || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.lowFilter.frequency.cancelScheduledValues(now);
    this.lowFilter.frequency.setValueAtTime(160, now);
    this.lowFilter.frequency.setTargetAtTime(420, now + 0.5, 2.5);
    this.lastParam = now + 3;
  }

  singularity(): void {
    if (this.on && this.ctx) {
      this.strikeBell(this.ctx.currentTime + 0.3);
    }
  }

  whoosh(): void {
    if (!this.on || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 2;
    lp.frequency.setValueAtTime(110, now);
    lp.frequency.exponentialRampToValueAtTime(700, now + 1.3);
    lp.frequency.exponentialRampToValueAtTime(160, now + 2);

    const env = ctx.createGain();
    env.gain.setValueAtTime(1e-4, now);
    env.gain.exponentialRampToValueAtTime(0.16, now + 1.1);
    env.gain.exponentialRampToValueAtTime(1e-4, now + 2);

    src.connect(lp).connect(env);
    env.connect(this.master);
    env.connect(this.reverb);
    src.start(now);

    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(64, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 2.4);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(1e-4, now);
    oscGain.gain.exponentialRampToValueAtTime(0.22, now + 0.5);
    oscGain.gain.exponentialRampToValueAtTime(1e-4, now + 2.6);
    osc.connect(oscGain);
    oscGain.connect(this.master);
    oscGain.connect(this.reverb);
    osc.start(now);
    osc.stop(now + 2.7);
  }

  thud(strength = 0.5, pan = 0, distance = 0, size = 0.45): void {
    if (!this.on || !this.ctx || this.activeHits >= 4) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const amplitude = Math.min(0.65, strength / (1 + distance * 0.075));
    if (amplitude < 0.012) return;

    if (!this.gritBuf) {
      this.gritBuf = ctx.createBuffer(
        1,
        Math.ceil(ctx.sampleRate * 0.2),
        ctx.sampleRate,
      );
      const samples = this.gritBuf.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        samples[i] = Math.random() * 2 - 1;
      }
    }

    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(this.fx);

    const contact = ctx.createBufferSource();
    contact.buffer = this.gritBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 850 + 2100 / (0.7 + size);
    const tap = ctx.createGain();
    tap.gain.setValueAtTime(amplitude * 0.55, now);
    tap.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    contact.connect(filter).connect(tap).connect(panner);
    contact.start(now);
    contact.stop(now + 0.07);

    const reflection = now + Math.min(0.52, 0.055 + (2 * distance) / 180);
    const duration = 0.24 + Math.min(1.1, size) * 0.18;
    const rumble = ctx.createOscillator();
    rumble.frequency.setValueAtTime(80 / (0.75 + size * 0.3), reflection);
    rumble.frequency.exponentialRampToValueAtTime(34, reflection + duration);
    const tail = ctx.createGain();
    tail.gain.setValueAtTime(0.0001, now);
    tail.gain.setValueAtTime(0.0001, reflection);
    tail.gain.exponentialRampToValueAtTime(
      amplitude * 0.45,
      reflection + 0.028,
    );
    tail.gain.exponentialRampToValueAtTime(0.0001, reflection + duration);
    rumble.connect(tail).connect(panner);
    tail.connect(this.reverb);

    this.activeHits++;
    rumble.onended = () => {
      this.activeHits--;
      for (const node of [contact, filter, tap, rumble, tail, panner]) {
        node.disconnect();
      }
    };
    rumble.start(reflection);
    rumble.stop(reflection + duration + 0.01);
  }

  signalPulse(mode: number): void {
    if (!this.on || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const echo = mode === 2;
    const duration = echo ? 0.26 : 0.9;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(echo ? 330 : 138.6, now);
    osc.frequency.exponentialRampToValueAtTime(
      echo ? 247 : 207.7,
      now + duration,
    );
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(echo ? 0.11 : 0.15, now + 0.025);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(echo ? 0 : -0.65, now);
    pan.pan.linearRampToValueAtTime(echo ? 0 : 0.65, now + duration);
    osc.connect(envelope).connect(pan).connect(this.master);
    pan.connect(this.reverb);
    osc.onended = () => {
      osc.disconnect();
      envelope.disconnect();
      pan.disconnect();
    };
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  blip(freqHint = 1000): void {
    if (!this.on || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const base = freqHint > 1200 ? 196 : 147;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.5, now + 0.35);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(1e-4, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(1e-4, now + 0.6);
    osc.connect(gain);
    gain.connect(this.master);
    gain.connect(this.reverb);
    osc.start(now);
    osc.stop(now + 0.65);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.on = false;
    const ctx = this.ctx;
    this.ctx = null;
    if (this.reverb) this.reverb.buffer = null;
    const nodes: Array<AudioNode | null | undefined> = [
      this.out,
      this.master,
      this.fx,
      this.reverb,
      this.lowFilter,
      this.lowBus,
      this.highBus,
      this.subBus,
      this.breath,
      this.breathBus,
      this.pureBus,
      this.bendLow,
      this.bendHigh,
    ];
    for (const node of nodes) {
      node?.disconnect();
    }
    this.voices.length = 0;
    this.gritBuf = null;
    if (ctx && ctx.state !== "closed") {
      void ctx.close().catch(() => {});
    }
  }
}

function readStoredVolume(): number {
  try {
    const raw = Number(localStorage.getItem(VOLUME_STORAGE_KEY));
    if (Number.isFinite(raw) && raw > 0) {
      return Math.round(Math.min(100, Math.max(1, raw)));
    }
  } catch {
    /* Storage optional */
  }
  return DEFAULT_MONOLITH_VOLUME;
}

function readStoredMuted(): boolean {
  try {
    return localStorage.getItem(MUTED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function createSoundController(audio: MonolithAudio): SoundController {
  let volume = readStoredVolume();
  let snapshot: SoundSnapshot = {
    enabled: false,
    displayedVolume: 0,
  };
  const listeners = new Set<() => void>();
  audio.setVolume(volume / 100);

  const sync = () => {
    snapshot = {
      enabled: audio.on,
      displayedVolume: audio.on ? volume : 0,
    };
    listeners.forEach((fn) => fn());
  };

  const setEnabled = (enabled: boolean, fade = 0.35) => {
    try {
      if (audio.on !== enabled) audio.toggle(fade);
    } catch {
      audio.dispose();
    }
    try {
      if (audio.on === enabled)
        localStorage.setItem(MUTED_STORAGE_KEY, enabled ? "0" : "1");
    } catch {
      /* Storage optional */
    }
    sync();
  };

  const setVolume = (value: number) => {
    const clamped = Math.round(Math.min(100, Math.max(0, value)));
    if (clamped > 0) {
      volume = clamped;
      audio.setVolume(clamped / 100);
      try {
        localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
      } catch {
        /* Storage optional */
      }
    }
    setEnabled(clamped > 0);
  };

  const startFromGesture = (): boolean => {
    if (!readStoredMuted()) {
      // Audio devices and Web Audio are optional for the visual experience.
      try {
        if (!audio.on) audio.toggle(0.32);
        if (audio.on) audio.playWarpSequence();
      } catch {
        audio.dispose();
      }
    }
    sync();
    return audio.on;
  };

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setEnabled,
    setVolume,
    startFromGesture,
  };
}

export function bindMonolithSound(
  container: HTMLElement,
  sound: SoundController,
  signal: AbortSignal,
): void {
  const d = container.dataset;
  const soundBtn = container.querySelector<HTMLButtonElement>(
    "[data-monolith-sound]",
  );
  const soundLabelEl = container.querySelector<HTMLElement>(
    "[data-monolith-sound-label]",
  );
  const soundIconOn = container.querySelector<SVGElement>(
    "[data-monolith-sound-on]",
  );
  const soundIconOff = container.querySelector<SVGElement>(
    "[data-monolith-sound-off]",
  );
  const volInput = container.querySelector<HTMLInputElement>(
    "[data-monolith-vol]",
  );

  const syncSoundUI = () => {
    const snap = sound.getSnapshot();
    if (soundBtn) {
      soundBtn.setAttribute("aria-pressed", String(snap.enabled));
      soundBtn.setAttribute(
        "aria-label",
        snap.enabled
          ? d.muteAria || "Mute audio"
          : d.unmuteAria || "Enable audio",
      );
    }
    if (soundLabelEl) {
      soundLabelEl.textContent = snap.enabled
        ? d.soundOn || "Audio"
        : d.soundOff || "Muted";
    }
    if (soundIconOn) soundIconOn.classList.toggle("hidden", !snap.enabled);
    if (soundIconOff) soundIconOff.classList.toggle("hidden", snap.enabled);
    if (volInput) volInput.value = String(snap.displayedVolume);
  };

  const unsubSound = sound.subscribe(syncSoundUI);
  signal.addEventListener("abort", unsubSound, { once: true });
  syncSoundUI();

  soundBtn?.addEventListener(
    "click",
    () => {
      sound.setEnabled(!sound.getSnapshot().enabled);
    },
    { signal },
  );

  volInput?.addEventListener(
    "input",
    () => {
      sound.setVolume(volInput.valueAsNumber);
    },
    { signal },
  );

  volInput?.addEventListener(
    "keydown",
    (event) => {
      if (
        [
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          "Home",
          "End",
          "PageUp",
          "PageDown",
        ].includes(event.key)
      ) {
        event.stopPropagation();
      }
    },
    { signal },
  );
}
