// The robot factory of Mission 5: where everything stands. Meters.
// Plus z is south, toward the hill where Wren starts. Minus z is north, deeper into the factory.
// The hall is at height 0. The control room and the walkways are 5 m higher.

export const HILL = { x: 2, z: 116, high: 13 };
export const YARD = { left: -58, right: 58, top: 1.5, bottom: 88 };
export const DOOR = { x: -36, z: 0, wide: 4, high: 3.4 };                    // the side door that Pip opens
export const HALL = { left: -48, right: 48, top: -86, bottom: -4, high: 18 };
export const UP = 5;                                                         // how high the walkways and the control room are
export const ROOM = { left: -12, right: 12, top: -86, bottom: -74, high: 3.4 };
export const DESK = { x: 0, y: UP, z: -81.5 };
// The way up to the control room for robots. s: -1 for the west stairs, 1 for the east ones
export const UPSTAIRS = (s) => [[s * 4, -67.4], [s * 14, -68.6], [s * 14, -79.6], [s * 13.6, -81], [s * 9.4, -80.4]];
export const CASE = { x: 22, z: -58.2 };

// Lamps. Shoot one out and it is dark below it. group: 'path' is the dark way to the side door
// [x, z, how wide the light is, group, height]
export const LAMPS = [
  [-6, 72, 11, 'path', 7], [-22, 52, 11, 'path', 7], [-38, 31, 11, 'path', 7], [-36, 7, 10, 'path', 6],
  [24, 66, 11, 'yard', 7], [36, 42, 11, 'yard', 7], [14, 38, 10, 'yard', 7], [24, 14, 11, 'yard', 7], [48, 18, 10, 'yard', 7], [-2, 10, 10, 'yard', 6],
  ...[-36, -12, 12, 36].flatMap((x) => (x === -36 ? [-32, -52, -72] : [-12, -32, -52, -72]).map((z) => [x, z, 11.5, z < -60 || (x > -20 && x < 20 && z < -40) ? 'north' : x < 0 ? 'west' : 'east', 13])),
  // The way out: these never go out
  ...[-98, -114, -130, -148, -164, -182].flatMap((z) => [[-6, z, 11, 'ride', 10], [6, z, 11, 'ride', 10]]), [-7, -207, 13, 'ride', 0], [7, -217, 13, 'ride', 0],
];
// The three boxes that give the hall its power, and which lamps each one feeds. facing: where its front looks
export const BOX_SIZE = 1.25;                                                 // the coil on top is then 2.7 meters high
export const BOXES = [
  { x: -47.4, z: -40, facing: Math.PI / 2, feeds: 'west' },
  { x: 47.4, z: -27, facing: -Math.PI / 2, feeds: 'east' },
  { x: 0, z: -73.4, facing: 0, feeds: 'north' },
];
// Cameras turn back and forth. They only see what is in the light, or very close.
// look: the middle of the swing, swing: how far to each side, time: seconds for one round
export const CAMERAS = [
  { x: -23, y: 6.5, z: 1.2, look: -0.35, swing: 0.75, time: 11, group: 'cameras' },
  { x: 4, y: 6.5, z: 52, look: -1.9, swing: 0.7, time: 13, group: 'cameras' },
  { x: -52, y: 6.5, z: 46, look: 1.7, swing: 0.65, time: 12, group: 'cameras' },
  { x: -4.4, y: 6.2, z: -21, look: 0, swing: 1.1, time: 12, group: 'hall' },
  { x: 40, y: 6.2, z: -47, look: 2.6, swing: 0.8, time: 10, group: 'hall' },
];
export const CAMERA = { reach: 34, wide: 21, close: 7, notice: 1.5, blind: 14, slow: { easy: 1.8, normal: 1.15, hard: 0.8 } };   // meters, degrees to each side, seconds until it is sure

// Belts: [from x, to x, z]. The last two bring new robots into the hall at the end.
export const BELT = { high: 1.1, wide: 2.4, speed: 1.3, fast: 2.9 };                 // fast: while the alarm is on
export const BELTS = [[-32, -6, -20], [6, 32, -20], [-32, -6, -45], [6, 32, -45], [-47.5, -6, -64], [47.5, 6, -64]];
export const ARMS = [-26, -13, 13, 26].flatMap((x) => [[x, -22.6], [x + 2, -47.6]]);
export const SWITCHES = [{ x: -13.5, y: 4.2, z: -64.4 }, { x: 13.5, y: 4.2, z: -64.4 }];   // one for each of the last two belts
export const HATCH_REST = 13;                                                 // seconds that a belt stands still after a hit on its switch

// Machines and other things to hide behind: [x, z, wide, deep, high]
export const MACHINES = [
  [-23, -32, 7, 3.4, 4.2], [-13, -36, 4, 3, 3], [15, -30.5, 6, 3.4, 3.6], [27, -36.5, 7, 3, 4.4], [-28, -54.5, 7, 3, 4.2], [-15, -55, 4.4, 3.4, 3.4], [12, -54.5, 4.4, 3, 3.2], [30, -55, 6, 3.4, 4.4],
  [-36, -75, 6, 3.4, 4], [27, -74, 5, 3.4, 3.4], [38, -80, 6, 3.4, 4.2],
];
export const CRATES = [
  // in the yard
  [-13, 79, 1.35], [-11.6, 80, 1.3], [-14, 62, 1.35], [-31, 45, 1.35], [-32.3, 44, 1.3], [-29, 27, 1.35], [-44, 22, 1.35], [-31, 12, 1.35], [4, 60, 1.35], [20, 50, 1.35], [6, 24, 1.35],
  // in the hall
  [-33, -9, 1.35], [-31.7, -10, 1.3], [-8, -13, 1.35], [9, -12, 1.35], [38, -20, 1.35], [6.6, -38, 1.35], [-6.6, -51, 1.35], [40, -39, 1.35], [-41, -31, 1.35], [17, -70, 1.35], [-19, -70, 1.35], [6, -70, 1.3],
];
// Long boxes in the yard: [x, z, turned]
export const CONTAINERS = [[-20, 68, 0], [-2, 47, 1], [-46, 38, 1], [-24, 35, 0], [-44, 9, 0], [-20, 14, 1], [30, 54, 0], [16, 26, 1], [44, 30, 0], [38, 8, 1]];

// ---------- The way out ----------
export const RIDE = {
  size: 2.6,                                                                  // half as wide as the platform
  // Each: [x, y, z, meters per second on the way there]
  path: [[0, UP, -90.6, 0], [0, UP, -206, 4.6], [0, UP, -212, 3.4], [0, 172, -212, 3.7]],
  tunnel: { half: 9.5, high: 12.5, from: -87, to: -198 },
  shaft: { half: 13, z: -212, high: 176 },
  // Steel doors in the way. Each opens when its red switch is shot. at: meters from the start
  doors: [{ at: 58, switch: [2.6, 4.7] }, { at: 175.4, switch: [-7, 5] }, { at: 219.4, switch: [7.5, 5] }],
  bars: [32, 41, 83, 92],                                                     // low bars that she has to duck under
  presses: [22, 36.5, 68, 87.5],                                              // big hammers beside the belt
};
// Ledges for robots along the way: [x, y, z]
export const POSTS = {
  tunnel: [[-7.2, UP, -128], [7.2, UP, -136], [-7.2, UP, -168], [7.2, UP, -176], [7.2, UP, -190]],
  shaft: [[-10.6, 30, -212], [10.6, 52, -212], [0, 52, -222.6], [-10.6, 74, -212], [10.6, 96, -212], [0, 96, -222.6], [-10.6, 118, -212], [10.6, 118, -212], [0, 140, -222.6]],
};
// How far the platform has come when it is at the bottom of the shaft, and the whole way
export const BOTTOM = 206 - 90.6 + 6;
export const WHOLE = BOTTOM + 172 - UP;

// What the map of the light covers
export const LIT = { left: -75, top: -230, wide: 150, deep: 345 };
