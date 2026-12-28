// The canyon of Mission 2. Everything runs along x: the convoy drives from high x to low x,
// and Wren walks the same way along a ledge on the south side. Distances are meters.

// Points along a line, with straight pieces between them
const along = (points) => (x) => {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    if (x <= x1) return y0 + (y1 - y0) * ((x - x0) / (x1 - x0));
  }
  return points.at(-1)[1];
};

// The middle of the road. js/terrain.js paints it with the same formula, see ROAD_CODE.
export const roadZ = (x) => -18 + 15 * Math.sin(x / 110) + 5 * Math.sin(x / 47 + 1);
export const ROAD_CODE = 'float roadZ(float x) { return -18.0 + 15.0 * sin(x / 110.0) + 5.0 * sin(x / 47.0 + 1.0); } float roadHere(float x) { return step(-134.0, x) + step(x, -166.0); }';

// The ledge: how high it is, and the front and back edge of where Wren can walk
export const LEDGE = 50;                              // z of the cliff edge
export const ledgeHeight = along([[-124, 0], [-102, 7], [-66, 22], [-30, 24], [30, 31], [80, 34], [200, 36]]);
export const frontEdge = along([[-103.1, -30], [-103, LEDGE + 1.2], [200, LEDGE + 1.2]]);
export const backEdge = along([[-128, 58], [-104, 60], [-70, 62], [-52, 66], [-36, 62], [20, 62], [34, 67], [52, 67], [66, 62], [130, 61], [148, 67], [200, 67]]);
export const WALK = { from: -127, to: 166 };          // how far along x

export const CHASM = { x: -150, half: 11 };           // the deep gap that the bridge crosses
export const BRIDGE = { near: -135, long: 30, wide: 9, z: -36.6 };
export const LAST_STOP = -113;                        // where the first hauler waits for the bridge

// Places in the mission
export const CRATE = { x: 152, z: 63 };
export const START = { x: 163, z: 57 };
export const CLIFF = { x: 42, z: 52.2 };                // the best view of the road
export const BRIDGE_VIEW = { x: -46, z: 52.2 };
export const WINCH = { x: -121, z: -26 };

// The bridge locks, as seen from the middle of the bridge: which side, how high and how far out.
// swing: how far a hanging one swings to each side, and how many seconds it takes to come back
export const LOCKS = [
  { side: 1, y: 7, out: 6.8 },
  { side: -1, y: 12, out: 6.8 },
  { side: 1, y: 13, out: 14, swing: [3.4, 5.4] },
  { side: -1, y: 13, out: 14, swing: [4.6, 4.2] },
];
