// The roof at the end of Mission 5: the run to the edge, and the jump. Meters and seconds. The sea is at height 0.
// Plus z is south, out to sea. The factory itself is built by js/factory.js.
import { ROOF } from './leap.js';

export const DECK = ROOF - 0.05;                          // the big roof
export const TOWER = { half: 8.7, from: -31.2, to: 25.2, high: ROOF + 0.25 };   // the part that sticks out over the sea
// The way to the edge: from the lift, around one corner, and straight out. half: how far she can go to each side
export const WAY = { spots: [[-74, -82], [-14, -82], [0, -62], [0, 25.2]], half: 6.4, tower: 7.7 };
export const LIFT = { x: -74, z: -82, half: 2.7, high: 3.3, door: 1.5 };        // the lift house. Its door looks along +x
export const FROM_LIFT = { x: -74.8, y: DECK, z: -82, turn: -Math.PI / 2 };
export const CORNER = { x: 0, y: DECK, z: -62, turn: Math.PI };                 // the last corner, halfway
export const FROM_EDGE = { x: 0, y: TOWER.high, z: -22, turn: Math.PI };
export const TAKE_OFF = { x: 0, z: 24.72 };               // where she stops

// How far along the way something is. Everything below is placed by these meters and by meters to the right (minus: left).
export const LEGS = WAY.spots.slice(1).map((b, i) => { const a = WAY.spots[i], long = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, long, x: (b[0] - a[0]) / long, z: (b[1] - a[1]) / long }; });
export const LONG = LEGS.reduce((sum, leg) => sum + leg.long, 0);
export function spotAt(along, side = 0) {
  let i = 0; while (i < LEGS.length - 1 && along > LEGS[i].long) along -= LEGS[i++].long;
  const { a, x, z } = LEGS[i];
  return { x: a[0] + x * along - z * side, z: a[1] + z * along + x * side, turn: Math.atan2(-x, -z), ahead: [x, z] };
}
export function whereOn(px, pz) {
  let best = null, start = 0;
  for (const { a, long, x, z } of LEGS) {
    const t = Math.max(0, Math.min(long, (px - a[0]) * x + (pz - a[1]) * z)), nx = a[0] + x * t, nz = a[1] + z * t, off = Math.hypot(px - nx, pz - nz);
    if (!best || off < best.off) best = { along: start + t, off, x: nx, z: nz };
    start += long;
  }
  return best;
}

// In her way. pipe: jump over it. duct: duck under it. wall: go around it.
export const HOPS = [
  { kind: 'pipe', at: 17 }, { kind: 'duct', at: 36 }, { kind: 'pipe', at: 52 }, { kind: 'pipe', at: 55.5 },
  { kind: 'wall', at: 27, from: -7, to: -1.5 }, { kind: 'wall', at: 44.5, from: 1.2, to: 7 }, { kind: 'duct', at: 97 }, { kind: 'wall', at: 105, from: -7, to: -2.2 },
];
export const PIPE = 0.52, DUCT = 1.38;                    // the top of a pipe, and the bottom of a duct
// Fire shoots out of the roof. on: seconds, off: seconds, own: when it starts
export const JETS = [[23, 2.6], [23, -2.6, 1.3], [31.5, 0], [48.5, -3], [48.5, 0.4, 1.2], [70, -2.4], [73, 2.2, 1.1], [91, 3], [91, -0.4, 1.3], [101.5, 3.4], [101.5, 0.2, 1.4]].map(([at, side, own = 0]) => ({ at, side, own }));
export const JET = { on: 1.0, off: 1.8, warn: 0.75, wide: 0.92, high: 5, damage: { easy: 8, normal: 13, hard: 18 } };

// The Foreman blows up his roof behind her. behind: how many meters behind her it starts. speed: meters per second for each level. It hurries when she is far ahead.
export const FIRE = { behind: 26, end: 113, from: 6, speed: { easy: 2.6, normal: 3.6, hard: 4.7 }, damage: { easy: 8, normal: 13, hard: 20 }, every: 0.42 };

// She runs and cannot shoot back much, so the robots on the roof are not as dangerous as the ones in the hall.
export const ROOF_ROBOTS = {
  easy: { walker: { atOnce: 1, boltDamage: 7 }, scout: { boltDamage: 6 } },
  normal: { walker: { atOnce: 1, boltDamage: 9, rest: 2.2 }, scout: { boltDamage: 8 } },
  hard: { walker: { atOnce: 1, boltDamage: 12, rest: 1.6 }, scout: { boltDamage: 11 } },
};

// ---------- The jump ----------
// Which move, and for how many seconds. She hits the sea at the end. The moves are in data/wren-moves.js
export const AIR = [['leap', 1.5, 0.3], ['flip', 1.5, 0.2], ['drop', 2.2, 0.2], ['fall', 2.6, 0.2], ['turn', 4, 0.4], ['dive', 2.6, 0.4]];
export const AIR_TIME = AIR.reduce((sum, [, long]) => sum + long, 0);
export const OFF_AT = 0.72;                               // her foot leaves the roof
export const SAID_AT = 3.1;                               // what is said in the air: after the big hit of the music
export const SILENT_AT = 1.5 + 16 * 60 / 84;              // the music stops here (tools/make-leap-music.py), and all is silent until the water
// How fast she goes: [second, down, out to sea, to the side]. The way down is stretched a little so she ends in the water.
export const SPEED = [[OFF_AT, 0, 2.4, 0], [1.5, 2.0, 2.6, 0], [3, 7, 3.4, -0.2], [5.2, 14, 3, -1], [9, 16, 2.4, -1.4], [12, 17, 2, -1], [14.4, 26, 1.4, 0]];

// Where the camera is, all in one move. at: meters from her hips, look: what it looks at, from her hips, up: what is up in the picture
export const EDGE_VIEW = { at: [2.35, 1.95, -3.1], look: [-1.0, -2.9, 3.6], up: [0, 1, 0], fov: 66 };
export const VIEWS = [
  { t: 0, ...EDGE_VIEW },
  { t: 0.8, at: [3.4, 1.0, -1.2], look: [-0.4, -0.6, 1.0], up: [0, 1, 0], fov: 60 },
  { t: 1.6, at: [4.5, -0.1, 1.7], look: [0, 0.15, 0], up: [0, 1, 0], fov: 54 },
  { t: 2.5, at: [3.7, -0.9, 4.0], look: [-0.1, 0.2, -0.3], up: [0.03, 1, 0], fov: 56 },
  { t: 3.5, at: [2.4, 1.6, 4.6], look: [0, 0, 0], up: [0.12, 1, -0.05], fov: 60 },
  { t: 4.6, at: [0.6, 5.4, 2.6], look: [0.3, -1, 0], up: [0.35, 0.5, -0.75], fov: 66 },
  { t: 6.4, at: [-0.9, 5.6, -0.6], look: [0.9, -4, 0.5], up: [0.75, 0.2, -0.6], fov: 68 },
  { t: 8.0, at: [-3.4, 2.6, 1.4], look: [0.4, -0.3, 0], up: [0.5, 0.8, -0.35], fov: 62 },
  { t: 9.6, at: [-4.2, 0.2, 2.6], look: [0.3, 0, -0.2], up: [0.1, 1, 0], fov: 54 },
  { t: 11.0, at: [-3.6, 0.5, 2.4], look: [0.2, 0, -0.1], up: [0.1, 1, 0], fov: 56 },
  { t: 12.4, at: [-2.0, 3.5, 0.9], look: [0.3, -0.9, 0], up: [0.55, 0.55, -0.6], fov: 60 },
  { t: 14.4, at: [-0.9, 3.9, -0.7], look: [0.3, -2, 0.2], up: [0.8, 0.2, -0.6], fov: 68 },
];
// The two lamps that follow her: orange from the factory, blue from the moon. [x, y, z, power], from her hips
export const LAMPS = [
  { t: 0, warm: [-2.2, 1.0, -1.6, 12], cold: [1.6, 2.4, 0.6, 9] },
  { t: 1.6, warm: [-1.6, 0.4, -2.2, 18], cold: [2.4, 1.6, 2.4, 14] },
  { t: 5, warm: [-0.3, -1.1, -2.5, 20], cold: [0.8, 2.1, 0.2, 14] },
  { t: 8, warm: [1.7, 0.2, -2.1, 24], cold: [-1.6, 1.9, 1.2, 12] },
  { t: 12, warm: [1.7, 0.6, -1.9, 26], cold: [-1.5, 2.1, 1.0, 20] },
  { t: 14.4, warm: [1.2, 1.2, -1.5, 26], cold: [-1.0, 2.3, 0.8, 26] },
];
