// THE LEAP, the last part: into the sea, down, up again, and the first breath. js/dive.js plays it.
// Meters and seconds. The sea is at height 0. The moves are in data/wren-moves.js.

export const UNDER_AT = 0.42;                             // seconds after the splash until the camera is under water too
// Which move, for how many seconds, and how long it melts into the one before
export const UNDER = [['sink', 4.7, 0], ['swim', 4.7, 0.9]];
export const UP = [['surface', 2.6, 0], ['tread', 4.2, 0.5]];
const sum = (list) => list.reduce((all, [, long]) => all + long, 0);
export const UNDER_TIME = sum(UNDER), UP_TIME = sum(UP);
export const SEA_TIME = UNDER_AT + UNDER_TIME + UP_TIME;

// Where her hips are under water: [second, up, ahead]. The water stops her, she hangs there, and then she swims.
export const PATH = [[0, -2.6, 0], [0.35, -5.4, 0.1], [1.0, -8.0, 0.3], [2.2, -9.4, 0.5], [4.4, -9.8, 0.7], [5.4, -9.1, 1.1], [7.4, -5.2, 2.9], [9.4, -1.31, 4.6], [10.2, 0.4, 5.2]];
export const DOWN_AT = [-0.4, 58.6];                      // x and z where she goes down in the picture of the deep
export const UP_AT = [0.1, 300];                          // and where she comes up: far enough out to see the whole factory
export const HEAD = 1.31;                                 // how far her head is above her feet when she treads water

// The camera, all in one move. at: meters from her hips, look: what it looks at, from her hips
export const UNDER_VIEWS = [
  { t: 0, at: [-0.9, 2.2, -0.7], look: [0.2, -2, 0.2], up: [0.8, 0.2, -0.6], fov: 68 },
  { t: 0.9, at: [0.2, 4.2, 0.6], look: [0, -1, 0.1], up: [0.6, 0.5, -0.6], fov: 64 },
  { t: 2.2, at: [2.7, 1.5, 2.4], look: [0, 0, 0], up: [0.2, 1, -0.2], fov: 56 },
  { t: 3.6, at: [2.3, -1.5, 3.9], look: [-0.2, 0.7, -0.5], up: [0.06, 1, 0], fov: 56 },
  { t: 5.2, at: [0.9, -2.3, 4.3], look: [-0.4, 1.2, -0.8], up: [0, 1, 0], fov: 58 },
  { t: 7.0, at: [3.3, -1.2, 2.9], look: [0, 0.35, -0.1], up: [-0.06, 1, 0], fov: 56 },
  { t: 8.4, at: [3.0, 0.0, 2.8], look: [0, 0.6, -0.2], up: [0, 1, 0], fov: 55 },
  { t: 9.4, at: [0.9, 1.15, 2.0], look: [0.2, 1.0, -1], up: [0, 1, 0], fov: 54 },
];
// Above water the numbers count from UP_AT and the surface, because she goes up and down with the waves
export const UP_VIEWS = [
  { t: 0, at: [0.95, 0.07, 2.0], look: [0.3, 0.75, -2], up: [0.03, 1, 0], fov: 54 },
  { t: 1.1, at: [0.95, 0.36, 2.05], look: [0.25, 0.5, -2], up: [0, 1, 0], fov: 54 },
  { t: 6.8, at: [1.05, 0.46, 2.3], look: [0.35, 0.72, -2], up: [0, 1, 0], fov: 54 },
];
