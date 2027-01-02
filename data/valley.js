// Cold Valley, the place of Mission 6. Wren stands on a ridge in the south and looks north over the snow. Distances are meters.
import { nearestOn } from './path.js';

// The path up to the camp: [x, z, height, how far Wren can walk to each side]. The last spot is the camp.
export const PATH = [[62, 92, 19, 5.5], [46, 66, 24, 5], [22, 46, 29, 5.5], [10, 24, 33, 7], [0, 0, 36, 16]];

export const nearest = (x, z) => nearestOn(PATH, x, z);

export const START = { x: 60, z: 89, turn: 0.55 };
export const CAMP = { x: 0, z: 2 };
// Things of the camp. They appear one after the other while Wren sets it up.
export const TENT = { x: -7.5, z: 4.5, turn: 0.9 };
export const HEATER = { x: -3.6, z: 2.4 };
// Where the rail cannon lands. It comes down on a parachute from this high, this many meters each second.
export const CANNON = { x: 6.5, z: 1.5, turn: -0.5, size: 0.62, from: 62, falls: 8.5 };
// The crates at the edge. Behind them the rifle can rest: hardly any sway.
export const REST = { x: 0, z: -13.4, wide: 3.7 };
export const REST_REACH = 2.3;                        // how close Wren has to be
export const REST_SWAY = 0.22;                        // share of the sway that is left

// The three antennas: [x, z, height of the ground, which way it falls, how big its weak spots are]. steel: plates lie over them. From the crates they are about 500, 850 and 1,200 meters away.
export const TOWER_SIZE = 2.5;                        // the model is 14 meters high, which is too small to see from here
export const TOWERS = [
  { x: -82, z: -500, y: 9, falls: 1.25, size: 0.85 },
  { x: 214, z: -826, y: 26, falls: -1.4, size: 1, steel: true },
  { x: -58, z: -1210, y: 52, falls: 1.2, size: 1.25 },
];
// size is how far from its middle a bullet still counts, in meters.
// The weak spots of an antenna, in meters of the model. The last one sits on the dish and swings with it.
export const WEAK = [{ at: [0, 2.2, 1.55] }, { at: [-1.35, 6.4, 0.75] }, { at: [0, 0.1, 2.35], dish: true }];

// Frozen lakes: [x, z, half as wide, half as deep]. The ice lies at height 0.
export const LAKES = [[74, -318, 92, 54], [-170, -330, 60, 78], [40, -668, 120, 70], [-210, -860, 90, 110], [110, -1030, 80, 60]];

// Ice rocks on the slope and down in the valley: [x, z, size, turn]. Walkers go around them.
export const ROCKS = [
  [-11, -7, 0.62, 0.6], [11.5, -5, 0.6, 2.2], [13, 7, 0.65, 4], [-13.5, 10.5, 0.6, 1.1],                                    // the camp, to hide behind
  [-44, -64, 1.6, 0.4], [30, -58, 1.5, 2], [66, -92, 1.9, 1.2], [-88, -110, 2.1, 4], [-8, -124, 1.7, 3], [40, -160, 2.2, 0.3], [-60, -190, 2.4, 2.2],
  [104, -190, 2.3, 1], [-24, -262, 2, 5], [-128, -236, 2.6, 3.3], [168, -262, 2.5, 0.7], [-18, -388, 2.4, 4.1], [-150, -470, 2.8, 1.4], [20, -455, 2.6, 0.2],
];
