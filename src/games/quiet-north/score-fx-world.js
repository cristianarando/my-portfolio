export function playWorldEffect(score, name, pan, t, tone, air) {
  switch (name) {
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
    case "comet":
      score.rush(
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
      score.tone(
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
        score.effects,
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
      score.rush(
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
        air(0.084 * i, 0.29, 0.095, 1370 + score.rnd() * 611, 284, 0.81);
      break;
    case "watch":
      score.rush(t, 1.3, 0.071, pan, 1921, 138, 1.17, 0.22, 0.34);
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
      score.rush(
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
        const delay = i * i * 0.006 + score.rnd() * 0.01;
        air(delay, 0.153, 0.107, name === "rip" ? 4231 : 1631, 552, 0.87);
        if (name !== "rip") tone(delay, 0.19, 291 - 21 * i, 0.025);
      }
      if (name === "plank") air(0.16, 1.2, 0.29, 478, 103, 0.89);
      break;
    case "rumble":
    case "cliff":
      score.rush(t, 2.28, 0.33, pan, 173, 47, 0.76, 0.11, 0.45);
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
        air(0.058 + i * 0.184, 0.23, 0.069, 464 + score.rnd() * 302, 115, 0.79);
      break;
    case "shatterLip":
      for (let j = 0; j < 14; j++) {
        const k = score.rnd(),
          p = (k - 0.5) * 1.57;
        air(0.026 * j, 0.16, 0.065, 3160 * k + 372, 671, 2.04, p);
        if (j % 2 === 0)
          tone(0.031 * j, 0.256, 628 + 1911 * k, 0.026, "felt", p);
      }
      air(0.051, 0.86, 0.149, 361, 79, 1.48);
      break;
    case "surface":
      score.rush(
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
          788 + 712 * score.rnd(),
          2.46,
          score.rnd() - 0.5,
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
      score.rush(t, 0.84, 0.078, pan, 622, 1490, 1.38, 0.24, 0.38);
      if (name === "cough")
        for (const d of [0.078, 0.375]) {
          air(d, 0.195, 0.172, 728, 1968, 0.92);
          air(d + 0.072, 0.25, 0.155, 579, 179, 2.02);
        }
      break;
    case "boltShear": {
      const strike = 0.76 + score.rnd() * 0.32;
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
        const q = 0.63 + score.rnd() * 0.71;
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
      score.rush(t, 2.4, 0.078, pan, 132, 457, 2.83, 0.34, 1.94);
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
      score.crack(t, pan, 0.94);
      break;
    case "splash":
      score.fallen = false;
      score.splash(t);
      break;
    case "water":
      score.rush(t, 2.33, 0.25, pan, 315, 75, 0.87, 0.15, 0.47);
      break;
    case "ignite":
      air(0, 0.2, 0.21, 4169, 1499);
      score.rush(t + 0.09, 1.26, 0.24, pan, 316, 2101, 0.83, 0.13, 0.33);
      break;
    case "hiss":
      score.rush(t, 5.1, 0.076, pan, 1848, 2512, 0.8, 0.11, 3.67);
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
    default:
      return false;
  }
  return true;
}
