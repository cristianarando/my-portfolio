// The title page and both live and pre-rendered scenes start with the same mix.
export const mixDefaults = Object.freeze({
  music: 0.6,
  ambience: 0.52,
  fx: 0.68,
  voice: 0.9,
});

// Raise playback by a third (+2.50 dB) even at the top of a slider.
// Leave the sliders linear, with the same headroom above their defaults.
export const playbackBoost = 4 / 3;
