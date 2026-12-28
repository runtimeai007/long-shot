// Needle Mountain, the place of Mission 3. A path winds up from the camp to the radio tower. Distances are meters.

// The path, from bottom to top: [x, z, height, how far Wren can walk to each side]. Wide spots are the guarded places.
export const PATH = [
  [-172, 118, 0, 8], [-140, 110, 2, 5.5], [-98, 100, 6, 15], [-64, 104, 10, 5.5], [-22, 98, 15, 19], [20, 104, 20, 5.5], [50, 92, 24, 5.5],
  [88, 64, 30, 23], [101, 34, 33, 4.5], [100, 18, 36, 5], [88, -4, 41, 9], [56, -16, 47, 5], [22, -10, 53, 5], [-12, -22, 59, 5],
  [-58, -40, 64, 21], [-74, -66, 69, 5.5], [-78, -98, 75, 17],
];
// Tops of rocks across the valley, where the lookouts stand: [x, z, height]
export const POSTS = [[146, -224, 47], [46, -318, 56], [206, -372, 66]];

// The closest spot on the path: how far away it is (off), its height, how wide the path is there, and which piece it is on
export function nearest(x, z) {
  let best = null;
  for (let i = 0; i < PATH.length - 1; i++) {
    const [ax, az, ay, ar] = PATH[i], [bx, bz, by, br] = PATH[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const px = ax + dx * t, pz = az + dz * t, wide = ar + (br - ar) * t, off = Math.hypot(x - px, z - pz);
    if (!best || off - wide < best.off - best.wide) best = { x: px, z: pz, off, wide, y: ay + (by - ay) * t, piece: i + t };
  }
  return best;
}
export const onPath = (x, z, spare = 0) => { const n = nearest(x, z); return n.off < n.wide - spare; };

// Places in the mission
export const CAMP = { x: -170, z: 117 };
export const PANEL = { x: 98, z: 49 };               // opens the gate
export const GATE = { x: 101, z: 36 };
export const CASE = { x: 93.5, z: -4.5 };
export const LEDGE = { x: 86, z: -8 };
export const TOWER = { x: -82, z: -103 };
export const PLUG = { x: -78.6, z: -96.4 };           // the panel at the foot of the tower

// Big rocks to hide behind: [x, z, size, turn]. Size 1 is 3 meters wide.
export const ROCKS = [
  [-111, 106, 1, 0.4], [-109, 92, 0.9, 2], [-98, 104, 1, 1.2], [-91, 93, 0.95, 4], [-88, 109, 0.9, 3],                      // the bend
  [-37, 93, 1.05, 0.3], [-36, 107, 1, 2.2], [-24, 101, 1.15, 1], [-25, 86, 1, 5], [-13, 90, 0.9, 3.3], [-14, 108, 1.05, 0.7], [-6, 99, 1, 4.1],   // the boulders
  [66, 72, 1, 1.4], [74, 82, 0.95, 0.2], [80, 48, 1, 2.5], [108, 74, 0.9, 3],                                               // the relay
  [82, -10.6, 0.8, 0.5], [93, -11, 0.7, 2.2],                                                                                // the ledge
  [-40, -36, 1, 0.9], [-41, -25, 0.95, 2.4], [-52, -47, 1.05, 4.4], [-67, -31, 1, 1.8], [-72, -47, 0.95, 3.6], [-59, -57, 0.9, 0.3],                // the camp
  [-67, -90, 1, 1.1], [-91, -93, 1, 2.9], [-70, -107, 0.95, 5], [-92, -109, 0.9, 0.6],                                       // the top
];
