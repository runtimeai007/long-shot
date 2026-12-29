// THE LEAP, the end of Mission 5: the look of the night, the size of the factory, and the four test pictures.
// Meters. The sea is at height 0. The factory is toward -z, the open sea toward +z.

export const ROOF = 180;                                  // how high Wren jumps from
export const LEDGE = { x: 0, wide: 15, out: 24 };         // the tower she runs out on: it sticks out of the big wall
export const LEVEL = 30, BAY = 24;                        // a walkway every 30 m up, a lamp every 24 m along the wall

export const NIGHT = {
  sun: [0.62, 0.42, 0.66],                                // toward the moon that lights everything
  sunColor: [0.5, 0.68, 1.0], sunPower: 1.5,
  skyFill: [0.16, 0.26, 0.5], groundFill: [0.3, 0.15, 0.07], fillPower: 0.85,

  zenith: [0.0016, 0.004, 0.0135],
  middle: [0.006, 0.0155, 0.041],
  horizonSun: [0.022, 0.048, 0.092],
  horizonAway: [0.024, 0.03, 0.052],
  glow: [0.03, 0.05, 0.085],
  cloud: [0.05, 0.07, 0.115],
  halo: [0.2, 0.3, 0.45], disc: [3.4, 3.8, 4.4],

  air: 0.00042, haze: 0.0022, hazeHeight: 30,

  planet: { direction: [-0.42, 0.44, -0.86], size: 15, tilt: [0.42, -0.5], light: 0.42 },
  moon: [-0.75, 0.62, 0.3],
  stars: 1.1,
};

// Under water: brightest straight up, black at the bottom
export const DEEP = {
  sun: [0.1, 0.94, -0.32],
  sunColor: [0.42, 0.78, 1.0], sunPower: 2.6,
  skyFill: [0.1, 0.42, 0.72], groundFill: [0.0, 0.03, 0.08], fillPower: 1.0,
  zenith: [0.016, 0.125, 0.235], middle: [0.004, 0.044, 0.105], horizonSun: [0.0015, 0.017, 0.048], horizonAway: [0.0008, 0.010, 0.032],
  below: [0.0002, 0.003, 0.012],
  glow: [0.0, 0.06, 0.09], cloud: [0, 0, 0],
  air: 0.028, haze: 0, hazeHeight: 1000,
};

// ---------- The four test pictures ----------
// eye: where the camera is and what it looks at. wren: her hips, how she is turned, her pose, and the wind.
// A pose lists bones and how far each is turned: [forward or back, twist, sideways], in degrees.
const FALLING = { spine_02: [-14], neck_01: [-14], Head: [-10], upperarm: [-20, 10, 22], lowerarm: [-20, -14, 0], thigh_l: [-34, 0, 14], calf_l: [66], thigh_r: [14, 0, -12], calf_r: [40], fingers: [10] };
export const SHOTS = {
  edge: {
    title: 'The edge', time: 4,
    eye: { at: [0.1, 183.2, 27.8], look: [-9, 171.8, 22], fov: 80, roll: -8, drift: [0.12, 0.08, 0] },
    light: { at: [0, 180, 20], wide: 18 },
    wren: { at: [-3.4, 181.2, 24.35], turn: [0, 8, 0], wind: [8, 1.5, -5], glow: 0.3,
      pose: { spine_01: [12], spine_02: [8], neck_01: [14], Head: [18, -8, 0], upperarm: [6, 0, -62], lowerarm: [-14, -10, -6], thigh_l: [-24, 0, 3], calf_l: [26], thigh_r: [16, 0, -4], calf_r: [14], foot_r: [-12], fingers: [22] } },
    rim: { at: [-6.4, 182.6, 23.2], power: 22, reach: 9 }, cool: { at: [-1.2, 184.2, 26.4], power: 13, reach: 9 },
  },
  // Level with her: from the roof down to the sea in one picture, and Wren in front of the fire
  fall: {
    title: 'The fall, from the sea', time: 9, watched: true,
    eye: { at: [-72, 106, 150], look: [14, 97, 0], fov: 64, roll: -5, drift: [1.5, 0.5, 0] },
    light: { at: [0, 110, 0], wide: 330 },
    wren: { at: [-3.5, 112, 79], turn: [24, 70, 0], wind: [4, 42, -4], far: true, glow: 0.35, pose: FALLING },
    beams: [{ from: [-6, 183, 25], to: [-52, 20, 96], start: 0.5, end: 9, color: [0.8, 0.9, 1.0], power: 0.4 }],
  },
  // The one he picked. From above: the wall runs all the way down to the water, and she is close enough to see well.
  // past: the beam goes on behind her
  fall2: {
    title: 'The fall, from above', time: 9, watched: true,
    eye: { at: [-15, 177, 62], look: [10, 40, 66], fov: 68, roll: 14, drift: [0.6, 0.5, 0] },
    light: { at: [0, 110, 0], wide: 330 },
    wren: { at: [-14.06, 169.54, 64.74], turn: [74, 24, 0], wind: [-5, 40, -12], glow: 0.32, pose: FALLING },
    cool: { at: [-13.22, 171.61, 64.95], power: 15, reach: 12 }, rim: { at: [-14.31, 168.43, 62.19], power: 20, reach: 9 },
    beams: [{ from: [3, 183, 25], past: 3.4, start: 0.35, end: 6, color: [0.8, 0.9, 1.0], power: 0.16 }],
  },
  // From the water, straight up the tower
  fall3: {
    title: 'The fall, from below', time: 9, watched: true,
    eye: { at: [-34, 4, 98], look: [0, 112, 34], fov: 72, roll: -8, drift: [0.6, 0.3, 0] },
    light: { at: [0, 110, 0], wide: 330 },
    wren: { at: [-18, 84, 76], turn: [35, 120, 0], wind: [0, 42, -8], far: true, glow: 0.8, pose: FALLING },
    cool: { at: [-22, 80, 82], power: 900, reach: 30 }, rim: { at: [-14, 81, 72], power: 300, reach: 22 },
    beams: [{ from: [-6, 183, 25], past: 1.9, start: 0.5, end: 9, color: [0.8, 0.9, 1.0], power: 0.45 }, { from: [30, 183, -2], to: [70, 330, 150], start: 0.6, end: 16, color: [0.8, 0.9, 1.0], power: 0.9 }, { from: [-70, 183, -2], to: [-10, 330, 190], start: 0.6, end: 16, color: [0.8, 0.9, 1.0], power: 0.7 }],
  },
  // Under water: she swims up to the light
  deep: {
    title: 'Under water', time: 11, deep: true,
    eye: { at: [2.3, -10.8, 66.0], look: [-1.0, -6.0, 59.5], fov: 56, drift: [0.4, 0.2, 0] },
    wren: { at: [-0.4, -7.2, 61.6], turn: [-52, 158, 0], wind: [0.5, -1.5, 0.7], pull: -0.5, drag: 6, wet: 1, glow: 0.4, clip: ['Swim', 0.35] },
  },
  surface: {
    title: 'She made it', time: 14, choppy: 0.6, ring: [0.2, 300, 0.12, 5],
    eye: { at: [1.0, 0.42, 301.9], look: [0.35, 0.95, 298], fov: 54, drift: [0.15, 0.05, 0] },
    light: { at: [0, 60, 100], wide: 260 },
    wren: { at: [0.1, -0.42, 300], turn: [0, 24, 0], wind: [0.5, 0, 0], wet: 1, clip: ['Tread', 0.6], mirror: true },
    rim: { at: [-1.6, 1.4, 298.4], power: 9, reach: 8 }, cool: { at: [2.2, 2.2, 301], power: 5, reach: 9 },
  },
};
