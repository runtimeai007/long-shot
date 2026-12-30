// The mood of a place: sky, sun and air. Each mission can have its own.
// Colors are red, green, blue. Numbers above 1 glow.

export const SUNRISE = {
  sun: [-0.62, 0.2, -0.72],             // direction toward the sun
  sunColor: [1.0, 0.66, 0.4], sunPower: 5.0,
  skyFill: [0.5, 0.62, 0.95], groundFill: [0.42, 0.3, 0.27], fillPower: 1.8,

  zenith: [0.012, 0.035, 0.115],        // straight up
  middle: [0.085, 0.16, 0.34],
  horizonSun: [1.0, 0.5, 0.25],         // along the horizon, near the sun
  horizonAway: [0.42, 0.25, 0.34],      // along the horizon, opposite the sun
  glow: [1.0, 0.5, 0.2],
  cloud: [0.95, 0.52, 0.42],

  air: 0.00034,                         // how quickly distance fades into the sky
  haze: 0.00022,                        // extra fade close to the ground
  hazeHeight: 28,

  planet: { direction: [0.9, 0.36, -0.38], size: 12, tilt: [0.34, 0.25] },   // size in degrees
  stars: 1,
  dirt: [1.08, 0.92, 0.86],             // color of the ground
  rock: [[0.72, 0.42, 0.34], [1.12, 0.82, 0.68]],   // dark and light stripes in the cliffs
  boulder: [1.15, 0.92, 0.84],
  dust: [1.5, 0.95, 0.65],
};

// Rust Canyon: a hot, golden afternoon with a green-blue sky
export const GOLDEN = {
  sun: [-0.66, 0.5, 0.44],
  sunColor: [1.0, 0.8, 0.52], sunPower: 5.6,
  skyFill: [0.5, 0.74, 0.82], groundFill: [0.62, 0.36, 0.22], fillPower: 1.9,

  zenith: [0.02, 0.15, 0.24],
  middle: [0.1, 0.33, 0.38],
  horizonSun: [1.0, 0.7, 0.34],
  horizonAway: [0.6, 0.5, 0.36],
  glow: [1.0, 0.68, 0.3],
  cloud: [1.0, 0.84, 0.6],

  air: 0.00042,
  haze: 0.0005,
  hazeHeight: 30,

  planet: { direction: [0.3, 0.4, -0.86], size: 15, tilt: [-0.5, 0.45] },
  stars: 0.12,
  dirt: [1.22, 0.78, 0.55],
  rock: [[0.72, 0.29, 0.17], [1.3, 0.76, 0.46]],
  boulder: [1.25, 0.72, 0.5],
  dust: [1.6, 1.15, 0.7],
  road: true,
};

// Needle Mountain: just after sunset. Violet air, a thin red line on the horizon and mist in the valley.
export const DUSK = {
  sun: [-0.8, 0.3, 0.36],
  sunColor: [1.0, 0.56, 0.46], sunPower: 3.3,
  skyFill: [0.46, 0.5, 0.98], groundFill: [0.32, 0.24, 0.36], fillPower: 2.1,

  zenith: [0.012, 0.014, 0.07],
  middle: [0.085, 0.075, 0.23],
  horizonSun: [0.95, 0.34, 0.26],
  horizonAway: [0.2, 0.17, 0.36],
  glow: [0.9, 0.34, 0.2],
  cloud: [0.85, 0.36, 0.42],

  air: 0.0005,
  haze: 0.0016,
  hazeHeight: 22,

  planet: { direction: [0.42, 0.33, -0.8], size: 17, tilt: [0.2, -0.35] },
  stars: 1,
  dirt: [0.86, 0.8, 0.9],
  rock: [[0.42, 0.36, 0.46], [0.86, 0.72, 0.8]],
  boulder: [0.86, 0.8, 0.92],
  dust: [0.9, 0.85, 1.2],
};

// The desert mine: a white-hot day under a dusty yellow sky, until the storm comes
export const DUST = {
  sun: [0.52, 0.42, 0.66],
  sunColor: [1.0, 0.82, 0.58], sunPower: 4.6,
  skyFill: [0.62, 0.72, 0.8], groundFill: [0.66, 0.46, 0.28], fillPower: 1.5,

  zenith: [0.05, 0.16, 0.3],
  middle: [0.24, 0.36, 0.42],
  horizonSun: [1.0, 0.8, 0.52],
  horizonAway: [0.72, 0.58, 0.42],
  glow: [1.0, 0.82, 0.5],
  cloud: [1.0, 0.9, 0.74],

  air: 0.00036,
  haze: 0.00042,
  hazeHeight: 34,

  planet: { direction: [-0.5, 0.3, -0.82], size: 13, tilt: [0.3, 0.5] },
  stars: 0,
  dirt: [0.98, 0.7, 0.47],
  rock: [[0.52, 0.25, 0.15], [1.02, 0.64, 0.4]],
  boulder: [0.95, 0.62, 0.42],
  dust: [1.5, 1.15, 0.75],
  road: 'mine',
  storm: [0.5, 0.24, 0.09],            // color of the flying sand
};

// The factory: a cold, dark night. The lamps bring the light, and js/lamps.js knows where they shine.
export const NIGHTSHIFT = {
  sun: [0.55, 0.5, 0.67],                // toward the moon
  sunColor: [0.5, 0.68, 1.0], sunPower: 0.62,
  skyFill: [0.2, 0.3, 0.55], groundFill: [0.16, 0.14, 0.16], fillPower: 0.62,

  zenith: [0.0016, 0.004, 0.0135],
  middle: [0.006, 0.0155, 0.041],
  horizonSun: [0.022, 0.048, 0.092],
  horizonAway: [0.03, 0.03, 0.05],
  glow: [0.03, 0.05, 0.085],
  cloud: [0.05, 0.07, 0.115],
  halo: [0.2, 0.3, 0.45], disc: [3.4, 3.8, 4.4],

  air: 0.0006,
  haze: 0.0016,
  hazeHeight: 26,

  planet: { direction: [-0.52, 0.42, -0.74], size: 15, tilt: [0.42, -0.5], light: 0.42 },
  moon: [-0.75, 0.62, 0.3],
  stars: 1.1,
  dirt: [0.7, 0.66, 0.68],
  rock: [[0.36, 0.32, 0.36], [0.7, 0.62, 0.64]],
  boulder: [0.72, 0.68, 0.72],
  dust: [0.3, 0.34, 0.42],
  lamps: true,                           // its light comes from the map in js/lamps.js
};

// Cold Valley: a clear winter night. The snow is bright, and green and purple northern lights hang over it.
export const AURORA = {
  sun: [0.62, 0.55, 0.56],               // toward the moon, behind Wren's right shoulder
  sunColor: [0.62, 0.8, 1.0], sunPower: 1.9,
  skyFill: [0.26, 0.5, 0.62], groundFill: [0.2, 0.22, 0.36], fillPower: 0.8,

  zenith: [0.003, 0.008, 0.03],
  middle: [0.009, 0.034, 0.075],
  horizonSun: [0.05, 0.1, 0.17],
  horizonAway: [0.032, 0.085, 0.13],
  glow: [0.03, 0.05, 0.08],
  cloud: [0.03, 0.05, 0.09],
  halo: [0.2, 0.3, 0.45], disc: [3.4, 3.8, 4.4],

  air: 0.00028,
  haze: 0.0006,
  hazeHeight: 40,

  planet: { direction: [0.62, 0.3, -0.72], size: 10, tilt: [0.3, 0.55], light: 0.5 },
  moon: [-0.8, 0.5, 0.1],
  stars: 1.2,
  aurora: [[0.08, 0.9, 0.42], [0.5, 0.16, 0.85]],   // its color at the bottom and at the top
  ground: ['assets/mission6/snow.jpg', 'assets/mission6/snow_normal.jpg'],
  dirt: [3.2, 3.3, 3.5],                 // the picture is gray on purpose
  rock: [[0.3, 0.34, 0.42], [0.62, 0.68, 0.8]],
  path: [0.78, 0.83, 0.93],               // trodden snow
  boulder: [1.5, 1.65, 1.9],
  dust: [0.75, 0.85, 1.0],
  snow: true,                            // snowflakes fall
};
