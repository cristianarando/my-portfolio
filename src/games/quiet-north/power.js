// All times are in scene seconds. Seeking, pausing, and going outdoors never resample a random sequence.
const NorthPower = (() => {
  const wake = 8.6;
  const panel = [
    [0.84, 0.076, 0.41],
    [1.47, 0.098, 1],
    [2.37, 0.108, 0.59],
    [2.71, 0.083, 0.21],
    [4.71, 0.091, 0.32],
    [7.86, 0.146, 0.19],
  ];
  const torch = [
    [5.13, 0.105, 0.53],
    [8.24, 0.088, 0.42],
  ];
  const screens = [
    [3.13, 0.147, 0.52],
    [3.51, 0.086, 0.3],
    [7.58, 0.18, 0.42],
    [8.26, 0.095, 0.19],
  ];
  const bell = (x) => Math.exp(-(x * x));
  const score = (t, cues) =>
    cues.reduce(
      (sum, [at, width, amp]) => sum + amp * bell((t - at) / width),
      0,
    );
  // A fresh, bounded surge every 2–3 seconds. Each device has its own delay, recovery and dropout.
  function sample(sec) {
    if (sec < wake) {
      const led = score(sec, panel),
        lcd = score(sec, screens);
      return [led, led + score(sec, torch), lcd, lcd];
    }
    const t = sec - wake;
    const n = Math.floor(t / 2.62);
    let lamp = 0,
      flash = 0,
      monitor = 0,
      notebook = 0;
    for (let i = Math.max(0, n - 1); i <= n; i++) {
      const u = t - (2.62 * i + 0.62 + 0.32 * Math.sin(i * 1.783));
      const level = 0.81 + 0.18 * Math.cos(i * 2.357);
      const width = 0.171 + 0.049 * Math.sin(1.97 * i);
      const echo = 0.49 + 0.117 * Math.cos(i * 3.71);
      const late = 1.26 + 0.182 * Math.sin(i * 1.377);
      lamp +=
        level * (0.49 * bell(u / width) + 0.21 * bell((u - echo) / 0.129));
      flash +=
        level *
        (0.54 * bell((u - 0.088) / 0.142) + 0.29 * bell((u - late) / 0.177));
      monitor +=
        level *
        (0.38 * bell((u - 0.14) / 0.19) +
          0.19 * bell((u - echo - 0.061) / 0.139));
      notebook +=
        level *
        (0.31 * bell((u - 0.235) / 0.202) +
          0.28 * bell((u - late + 0.085) / 0.156));
    }
    return [lamp, flash, monitor, notebook];
  }
  // A slowly wandering carrier, a missed contact and a return surge.
  // The hotel transformer and a battery-powered LED recover at different
  // speeds. Deterministic sampling keeps film, game and foley in phase.
  function circuit(sec, steady = false) {
    if (steady) return { beam: 0.95, grid: 0.82 };
    let grid =
      0.86 + 0.043 * Math.sin(0.7 * sec) + 0.031 * Math.sin(1.037 * sec);
    let beam = 0.98 + 0.017 * Math.sin(2.02 * sec);
    const k = Math.floor(sec / 5.88);
    for (let j = k - 1; j <= k; j++) {
      const u = sec - (j * 5.88 + 1.21 + 0.93 * Math.sin(2.31 * j + 0.72));
      const str = 0.76 + 0.22 * Math.cos(j * 2.47);
      const drag = 0.69 + 0.21 * Math.sin(j * 2.81);
      const surge = bell(u / 0.149) + 0.61 * bell((u - drag) / 0.173);
      grid -=
        str *
        (0.89 * surge +
          0.38 * bell((u - 2.597 - 0.62 * Math.sin(1.73 * j)) / 0.244));
      grid += 0.23 * bell((u - 0.341) / 0.122);
      beam -=
        str *
        (0.88 * bell((u - 0.127) / 0.121) +
          0.54 * bell((u - drag - 0.172) / 0.139));
      beam -= 0.43 * bell((u - 3.01 - 0.78 * Math.sin(j * 2.01)) / 0.154);
      beam += 0.09 * bell((u - 1.243) / 0.257);
    }
    return { beam: Math.max(0.086, beam), grid: Math.max(0.029, grid) };
  }
  // Picture and contact noise follow the same voltage, including film seeks.
  function beamPower(w, reading) {
    const voltage = (
      reading ?? circuit(w.time + (w.pictureOffset || 0), w.flashes)
    ).beam;
    if (w.flashes || w.reel?.id !== "threshold") return voltage;
    const curve = (a) => {
      a = Math.min(1, Math.max(0, a));
      return a * a * (3 - 2 * a);
    };
    const j = w.reel.t;
    return (
      voltage *
      (1 - 0.683 * curve((j - 1.43) / 0.114) * (1 - curve((j - 1.632) / 0.331)))
    );
  }
  return { wake, sample, circuit, beamPower };
})();

export { NorthPower };
