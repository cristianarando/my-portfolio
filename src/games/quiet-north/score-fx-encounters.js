export function playEncounterEffect(score, name, pan, t, tone, air) {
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
        score.tone(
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
          score.out,
        );
      }
      score.rush(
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
        score.out,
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
            1371 + score.rnd() * 323,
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
        score.tone(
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
          score.effects,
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
      const h = 0.74 + score.rnd() * 0.46;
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
      score.rush(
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
      score.rush(t + 0.031, 2.89, 0.27, -0.06, 2624, 135, 0.73, 0.11, 0.85);
      score.tone(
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
        score.effects,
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
          tone(j * 0.023, 0.384, 1251 + 321 * j, 0.025 / (j + 1), "bell", 0.14);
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
          [0, (275 + score.rnd() * 32) * k],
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
      score.rush(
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
      score.rush(t + 0.064, 2.09, 0.127, 0.2, 862, 113, 0.817, 0.179, 0.394);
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
      score.rush(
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
      score.rush(t, 0.974, 0.14, 0.244, 251, 114, 0.634, 0.248, 0.436);
      break;
    case "splinter":
      for (let j = 0; j < 9; j++) {
        const d = 0.007 * j + 0.411 * (j / 9) ** 2;
        air(
          d,
          0.115 + score.rnd() * 0.102,
          0.079 + score.rnd() * 0.071,
          642 + score.rnd() * 1127,
          308,
          0.63,
        );
        tone(
          d,
          0.228,
          119 + score.rnd() * 321,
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
      score.rush(t, 2.719, 0.032, 0.74, 1861, 1317, 0.72, 0.021, 2.217);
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
      score.rush(t, 3.12, 0.227, pass, 324, 148, 0.72, 0.57, 2.29);
      for (const n of [1, 1.41, 2]) {
        score.tone(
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
          score.effects,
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
        score.tone(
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
          score.effects,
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
          score.rnd() * 0.786,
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
      score.rush(t, 4.366, 0.525, pass, 234, 77, 0.57, 1.237, 2.41);
      score.rush(t + 0.208, 3.979, 0.364, pass, 599, 1358, 0.643, 1.331, 2.13);
      score.rush(t + 0.436, 3.13, 0.141, pass, 2231, 4351, 0.713, 1.44, 1.96);
      score.tone(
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
        score.effects,
      );
      for (let i = 0; i < 14; i++) {
        const d = 0.28 + score.rnd() * 2.72;
        tone(
          d,
          0.371,
          [
            [0, 125 + score.rnd() * 94],
            [0.171, 42 + score.rnd() * 48],
          ],
          0.065,
          "felt",
          0.94 - 0.53 * d,
        );
        air(
          d,
          0.32,
          0.174,
          538 + score.rnd() * 1293,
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
        const d = 0.013 + 0.648 * score.rnd();
        air(
          d,
          0.188,
          0.073,
          989 + 0.6 * 1412 * score.rnd(),
          137,
          0.63,
          2 * score.rnd() - 1,
        );
      }
      if (name === "burial")
        score.rush(t, 1.37, 0.67, -0.09, 3561, 66, 0.47, 0.082, 0.361);
      break;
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
        tone(0.28 * k, 0.48, 641 + score.rnd() * 284, 0.036, "bell");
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
        score.crack(t + 0.53, pan, 0.27);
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
      score.rush(t, 1.8, 0.143, pan, 136, 1324, 1.33, 0.68, 0.84);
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
        tone(0.19 + j * 0.213, 0.47, 703 + score.rnd() * 136, 0.028, "bell");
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
      if (name === "unravel") score.crack(t, 0.03, 0.37);
      break;
    case "pursuit":
      air(0, 0.331, 0.184, 417, 93, 0.8);
      tone(0.018, 0.38, 79 + score.rnd() * 27, 0.064);
      if (score.rnd() < 0.61)
        tone(0.087, 0.517, 1481 + score.rnd() * 276, 0.019, "bell");
      break;
    case "dragHeel":
      air(0, 0.203, 0.119, 421, 94, 0.91);
      tone(0.009, 0.241, 102 + score.rnd() * 18, 0.039);
      air(
        0.067,
        0.261 + score.rnd() * 0.09,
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
        const dt = 0.052 * k + 0.016 * score.rnd();
        air(
          dt,
          0.108,
          0.098 / (k * 0.4 + 1),
          1710 + 810 * score.rnd(),
          244,
          1.17,
        );
        tone(dt + 0.009, 0.126, 132 + 53 * score.rnd(), 0.032 / (k * 0.4 + 1));
      }
      break;
    case "steel":
      air(0, 0.31, 0.049, 621, 1340, 1.38, pan, 0.14);
      tone(0.083, 0.619, 1375 + score.rnd() * 52, 0.009, "bell", pan, 0.032);
      tone(0.145, 0.419, 1824 + score.rnd() * 31, 0.006, "bell");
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
      score.rush(t, 0.77, 0.194, pan, 251, 1735, 1.36, 0.127, 0.36);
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
    default:
      return false;
  }
  return true;
}
