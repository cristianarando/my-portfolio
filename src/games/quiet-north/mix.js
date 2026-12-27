// The title page and both live and pre-rendered scenes start with the same mix.
export const mixDefaults = Object.freeze({
  music: 0.51,
  ambience: 0.52,
  fx: 0.68,
  voice: 0.67,
});

// Raise playback by a third (+2.50 dB) even at the top of a slider.
// Leave the sliders linear, with the same headroom above their defaults.
export const playbackBoost = 4 / 3;

// Integrated level trims in dB, measured with each score stem and its
// effects in isolation. Keep authored crescendos and distance falloff.
const gain = (db) => 10 ** (db / 20);
export const encounters = [
  [-4.9, -2.4], // Photographer
  [-3.8, -2.8], // Pianist
  [-4.1, -2.4], // Well
  [-1.2, -1.0], // Passenger
  [-2.5, -3.3], // Grille
].map(([music, fx]) => ({ music: gain(music), fx: gain(fx) }));

// Peaks alone vary by less than 0.2 dB across the snow takes, but their
// crunch varies by nearly 6 dB. Trim each foot separately before panning.
const surface = {
  floor: [-0.3, -1.6, -1.7, 1.18],
  board: [0.88, -2.38],
  snow: [0, 2.11, -2.23, 0],
};
export const stepGain = Object.fromEntries(
  Object.entries(surface).flatMap(([name, levels]) =>
    levels.map((db, i) => [name + i, gain(db)]),
  ),
);
export const bootGain = gain(-2.71);
