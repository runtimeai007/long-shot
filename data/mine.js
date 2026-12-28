// The desert road and the old mine of Mission 4. The road runs along x: the chase comes from high x down to
// the mine at x = 0, and the escape goes back up. Distances are meters.
const ease = (from, to, v) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t); };

// The middle of the road. js/terrain.js paints it with the same formula, see ROAD_CODE.
export const roadZ = (x) => (70 * Math.sin(x / 230) + 20 * Math.sin(x / 79 + 1) + 6 * Math.sin(x / 37)) * ease(200, 480, x);
export const ROAD_CODE = `float roadZ(float x) { return (70.0 * sin(x / 230.0) + 20.0 * sin(x / 79.0 + 1.0) + 6.0 * sin(x / 37.0)) * smoothstep(200.0, 480.0, x); }
  float roadHere(float x) { return step(-90.0, x) * (1.0 - step(121.0, x) * step(x, 153.0)); }`;
export const roadTurn = (x) => Math.atan((roadZ(x + 1) - roadZ(x - 1)) / 2);     // how far it leans away from the x direction

export const RACE = { from: 2990, home: 1400 };       // where the chase starts, and where the escape ends
export const EDGE = 26;                               // the buggy cannot get farther from the road than this
export const GAP = { from: 122, to: 152, high: 5.6, ramp: 27 };   // the broken bridge, with a ramp on both sides
export const JUMPS = [{ x: 2560, high: 2.3 }, { x: 1900, high: 2.7 }, { x: 1560, high: 2.4 }];

// How high the road is
export function roadY(x) {
  let y = (4.5 * Math.sin(x / 170) + 2 * Math.sin(x / 61)) * ease(220, 460, x);
  for (const { x: at, high } of JUMPS) if (x > at - 6 && x < at + 26) y += x > at ? high * ((at + 26 - x) / 26) ** 1.4 : high * ease(at - 6, at, x);
  const { from, to, high, ramp } = GAP, away = Math.max(from - x, x - to, 0);
  if (away < ramp) y += high * ((ramp - away) / ramp) ** 1.3;
  return y;
}
// How much the rocks close in: 0 is open desert, 1 is a narrow pass
export const pass = (x) => Math.max(ease(2150, 2240, x) * (1 - ease(2400, 2480, x)), ease(900, 980, x) * (1 - ease(1150, 1230, x)));

// Things in the way: [x, meters to the side, kind, size]. A boulder hurts, barrels just fly.
export const OBSTACLES = [
  [2860, 5, 'barrels'], [2790, -6, 'rock', 1.5], [2720, 3, 'rock', 1.3], [2650, -4, 'barrels'], [2590, 7, 'rock', 1.8],
  [2500, -5, 'rock', 1.6], [2450, 2, 'barrels'], [2380, 4, 'rock', 1.7], [2330, -5, 'cart'], [2270, 5, 'rock', 1.5], [2215, -3, 'barrels'],
  [2120, 0, 'rock', 1.7], [2060, -7, 'rock', 1.5], [2010, 6, 'cart'], [1950, -3, 'barrels'], [1840, 4, 'rock', 1.8], [1790, -5, 'rock', 1.5], [1735, 1, 'barrels'],
  [1680, -6, 'rock', 1.6], [1625, 5, 'cart'], [1500, -2, 'rock', 1.6], [1440, 6, 'rock', 1.5], [1385, -5, 'barrels'], [1320, 3, 'rock', 1.8], [1260, -6, 'cart'],
  [1190, 1, 'barrels'], [1130, 5, 'rock', 1.5], [1080, -4, 'rock', 1.6], [1020, 3, 'cart'], [950, -4, 'barrels'], [880, 5, 'rock', 1.8], [820, -5, 'rock', 1.6],
  [760, -4, 'rock', 1.5], [700, -6, 'barrels'], [640, 5, 'rock', 1.7], [580, -3, 'cart'], [520, 5, 'barrels'], [460, -5, 'rock', 1.6], [400, 3, 'rock', 1.5], [340, -6, 'barrels'], [280, 5, 'rock', 1.6],
];

// ---------- The mine ----------
export const YARD = { left: -112, right: 88, top: -62, bottom: 62 };       // where Wren can walk
export const PARK = { x: 30, z: 0 };                  // where the buggy stops
export const STEP_OUT = { x: 27.4, z: 2.6, turn: 1.45 };
export const TUNNEL = { x: -112, z: 4 };
export const PUMPS = [{ x: -44, z: -46, turn: 0 }, { x: -62, z: 45, turn: Math.PI }];
// Three valves on the pipe across the valley, far enough for the wind to push a bullet aside: [x, z, meters above the ground]
export const VALVES = [[-86, -372, 11], [-30, -412, 11], [30, -385, 11]];
export const CASE = { x: 4, z: -27 };                 // the crate with the Scatter blaster
// Where Pip and the others hide, and what color they are. Without a color it is Pip's own yellow.
export const FRIENDS = [
  { name: 'Pip', x: -14, z: 33, turn: 2.2 },
  { name: 'Dot', x: -58, z: -12, turn: 0.4, body: [0.08, 0.36, 0.62], scarf: [0.8, 0.45, 0.06], eye: [0.3, 4, 1.2] },
  { name: 'Tuck', x: -88, z: 38, turn: 1.2, body: [0.16, 0.42, 0.2], scarf: [0.55, 0.12, 0.42], eye: [4, 2.2, 0.4] },
  { name: 'Bean', x: -114, z: 4, turn: Math.PI / 2, body: [0.62, 0.13, 0.08], scarf: [0.12, 0.4, 0.55], eye: [0.5, 2, 4.4] },
];
export const AMMO = [[20, -16], [-34, 18], [-82, -30], [-92, 20]];         // boxes with spare rounds

// How the buggy drives. Speeds are meters per second.
export const BUGGY = {
  cruise: 26, slow: 10, top: 39,                      // by itself, with the brake, and with boost
  soft: 0.72,                                         // share of that beside the road
  gas: 11, brake: 20, boostGas: 20,                   // how quickly the speed changes
  turn: 1.25, tight: 0.13,                            // radians per second at most, and per meter when slow
  grip: 5.2, softGrip: 3.2,                           // how quickly it stops sliding sideways
  boostTime: 3.2, boostBack: 9,                       // seconds that a full tank lasts, and that it takes to fill up
  boostGift: 0.34,                                    // for every bike she gets rid of
  gravity: 15,
  crash: 1.5, worst: 30,                              // damage for each meter per second into something hard, and the most for one crash
  size: 1.25,                                         // half as wide, for bumping into things
};
