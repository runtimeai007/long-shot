// Everything Wren does in The Leap. js/wren-moves.js plays it, wren.html shows it.
//
// A move is a list of keys: at second t she has this pose, and the time between the keys is filled in smoothly.
//   pose   bones and how far each is turned: [forward or back, twist, sideways], in degrees, away from standing with
//          her arms straight out. A name without _l or _r means both sides,
//          mirrored. Written out for the right side, the last two numbers turn the other way: arm down is [0, 0, 74]. Arms down is upperarm [0, 0, -74].
//          Knees: calf, plus bends them. Elbows: lowerarm [0, minus, 0] bends them. Legs: thigh, minus lifts them forward.
//   turn   her whole body: [forward, left, sideways, around her own long line]
//   at     how far her hips are from where they are when she stands: [left, up, ahead], in meters
//   l, r   a foot that stands on the ground: [left, up, ahead, heel up (or toes up with minus), turned out]
//          Without it, the leg just follows the pose.
// clip     a ready-made move from the free library instead of keys. add: turned on top of it
// loop     starts again. late: how much hands and feet lag behind, in seconds
// wind, pull, drag: what her scarf feels. life: how much she trembles in the wind, and how deep she breathes

// ---------- Poses that are used more than once ----------
const STAND = { spine_01: [3], spine_02: [2], neck_01: [4], Head: [2], clavicle: [0, 0, -3], upperarm: [4, 0, -68], lowerarm: [-8, -22, 0], hand: [0, -6, -4], fingers: [24] };
const LOOK_DOWN = { ...STAND, spine_01: [9], spine_02: [8], spine_03: [5], neck_01: [16], Head: [20], upperarm: [10, 0, -60], lowerarm: [-8, -28, 0] };
// In the air after the jump, one knee up
const OFF = { spine_01: [-8], spine_02: [-10], spine_03: [-6], neck_01: [-4], Head: [2], clavicle: [0, 4, 12], upperarm_l: [-52, 0, 22], lowerarm_l: [0, -14, 8], upperarm_r: [22, 0, -26], lowerarm_r: [0, 14, -8], hand: [0, 0, 12], thigh_r: [-60, 0, -10], calf_r: [62], foot_r: [30], thigh_l: [32, 0, 8], calf_l: [48], foot_l: [50], fingers: [4] };
// Belly down in the wind, like a skydiver, but not the same left and right
const SPREAD = { spine_01: [-7], spine_02: [-9], spine_03: [-6], neck_01: [-16], Head: [-20], clavicle: [0, 5, 4],
  upperarm_l: [0, 16, 4], lowerarm_l: [0, -8, 44], hand_l: [0, 10, 8], upperarm_r: [0, -20, 8], lowerarm_r: [0, 10, -30], hand_r: [0, -12, 4],
  thigh_l: [10, 0, 15], calf_l: [44], foot_l: [30], thigh_r: [-4, 0, -17], calf_r: [58], foot_r: [26], fingers: [8] };
// On her back, everything is blown up in front of her
const SKY = { spine_01: [12], spine_02: [8], neck_01: [6], Head: [4, 14, 0], clavicle: [0, -8, 0],
  upperarm_l: [0, -44, 16], lowerarm_l: [0, -26, 8], upperarm_r: [0, 30, -4], lowerarm_r: [0, 34, 0], hand: [0, -10, 0],
  thigh_l: [-46, 0, 12], calf_l: [62], thigh_r: [-24, 0, -10], calf_r: [34], foot: [24], fingers: [20] };
const ARROW = { spine_01: [-2], spine_02: [-3], spine_03: [-3], neck_01: [6], Head: [8], clavicle: [0, 0, 24], upperarm: [-10, 0, 62], lowerarm: [0, -8, 14], hand: [0, 0, 2], thigh: [3, 0, -2], calf: [3], foot: [52], fingers: [2] };
// Under water, without any strength
const LIMP = { spine_01: [16], spine_02: [14], spine_03: [8], neck_01: [14], Head: [18, 6, 4], clavicle: [0, -6, 6], upperarm_l: [-42, 0, -20], lowerarm_l: [0, -46, 0], upperarm_r: [-24, 0, 6], lowerarm_r: [0, 34, 0], hand: [0, -4, -16],
  thigh_l: [-58, 0, 6], calf_l: [70], thigh_r: [-26, 0, -8], calf_r: [44], foot: [30], fingers: [30] };
const FLOAT = { spine_01: [-4], spine_02: [-6], spine_03: [-4], neck_01: [-12], Head: [-26], clavicle: [0, 0, 4], upperarm_l: [-34, 0, -34], lowerarm_l: [0, -34, 0], upperarm_r: [-20, 0, 14], lowerarm_r: [0, 40, -8], hand: [0, -4, -14], thigh_l: [-20, 0, 4], calf_l: [30], thigh_r: [8, 0, -4], calf_r: [24], foot: [40], fingers: [16] };

const AIR = { wind: [0, 38, -3], pull: 9.8, drag: 5.5 }, SEA = { wind: [0, -0.4, -0.2], pull: -0.3, drag: 7, wet: 1, water: true };

export const MOVES = {
  run: {
    title: 'Run', time: 0.6667, loop: true, clip: 'Sprint', add: { spine_01: [4], neck_01: [-3], Head: [-5] }, ground: true,
    wind: [0.6, 0.8, -8], pull: 9.8, drag: 5.5, life: { breath: 0.6 },
  },
  // Feet forward, weight back, arms swinging for balance. She tips over the edge a little, and catches herself.
  stop: {
    title: 'Stop at the edge', time: 1.75, ground: true, wind: [0.8, 1, -4], late: 1.2, life: { breath: 0.8 },
    keys: [
      { t: 0, turn: [6], at: [0, -0.07, 0], l: [0, 0.03, 0.42, -16], pose: { spine_01: [8], spine_02: [6], Head: [-4], upperarm_l: [38, 0, -62], lowerarm_l: [0, -78, 0], upperarm_r: [-46, 0, 62], lowerarm_r: [0, 82, 0], thigh_r: [22, 0, 0], calf_r: [56], foot_r: [30], fingers: [50] } },
      { t: 0.16, turn: [-8], at: [0, -0.15, -0.06], l: [0.02, 0, 0.44, -14], r: [-0.03, 0.03, -0.12, 38], pose: { spine_01: [14], spine_02: [10], Head: [4], upperarm_l: [10, 0, -34], lowerarm_l: [0, -52, 0], upperarm_r: [-34, 0, 30], lowerarm_r: [0, 48, 0], fingers: [28] } },
      { t: 0.42, turn: [-17], at: [0.01, -0.28, -0.15], l: [0.05, 0, 0.36, -6, 6], r: [-0.07, 0, -0.02, 24, -14], pose: { spine_01: [22], spine_02: [16], neck_01: [6], Head: [10], clavicle: [0, 0, 8], upperarm_l: [-46, 0, 14], lowerarm_l: [0, -30, 0], upperarm_r: [-24, 0, -8], lowerarm_r: [0, 26, 0], hand: [0, 0, 14], fingers: [6] } },
      { t: 0.78, turn: [11], at: [0.01, -0.09, 0.15], l: [0.04, 0, 0.2, 14, 6], r: [-0.07, 0, -0.06, 26, -14], pose: { spine_01: [2], spine_02: [-4], neck_01: [14], Head: [20], clavicle: [0, 8, 8], upperarm_l: [18, 0, 24], lowerarm_l: [0, -12, 14], upperarm_r: [34, 0, -8], lowerarm_r: [0, 14, -8], hand: [0, 0, 16], fingers: [2] } },
      { t: 1.15, turn: [-3], at: [0.0, -0.11, -0.03], l: [0.035, 0, 0.17, 0, 6], r: [-0.06, 0, -0.12, 6, -18], pose: { ...LOOK_DOWN, spine_01: [16], upperarm_l: [0, 0, -30], upperarm_r: [14, 0, 36] } },
      { t: 1.75, at: [0, -0.03, 0.01], l: [0.03, 0, 0.16, 0, 6], r: [-0.06, 0, -0.14, 0, -18], pose: LOOK_DOWN },
    ],
  },
  // She looks down, back over her shoulder at the robots, and down again
  edge: {
    title: 'Look down', time: 6, loop: true, ground: true, wind: [5, 1.6, -3], late: 1.5, life: { breath: 1.6 },
    keys: [
      { t: 0, at: [0, -0.03, 0.01], l: [0.03, 0, 0.16, 0, 6], r: [-0.06, 0, -0.14, 0, -18], pose: LOOK_DOWN },
      { t: 1.8, at: [0.012, -0.055, 0.03], l: [0.03, 0, 0.16, 0, 6], r: [-0.06, 0, -0.14, 0, -18], pose: { ...LOOK_DOWN, spine_01: [13], Head: [24, 6, 0], upperarm: [12, 0, -57] } },
      { t: 2.7, at: [-0.02, -0.05, -0.03], turn: [0, -12], l: [0.03, 0, 0.16, 0, 6], r: [-0.06, 0, -0.14, 0, -18], pose: { ...STAND, spine_01: [2, -12, 0], spine_02: [0, -14, 0], spine_03: [0, -12, 0], neck_01: [2, -22, 0], Head: [4, -34, 0], upperarm_l: [-12, 0, -58], lowerarm_l: [0, -40, 0], upperarm_r: [24, 0, 54], lowerarm_r: [0, 26, 0], fingers: [40] } },
      { t: 3.7, at: [-0.02, -0.052, -0.03], turn: [0, -13], l: [0.03, 0, 0.16, 0, 6], r: [-0.06, 0, -0.14, 0, -18], pose: { ...STAND, spine_01: [3, -13, 0], spine_02: [1, -15, 0], spine_03: [0, -12, 0], neck_01: [3, -23, 0], Head: [6, -36, 0], upperarm_l: [-13, 0, -57], lowerarm_l: [0, -42, 0], upperarm_r: [25, 0, 54], lowerarm_r: [0, 28, 0], fingers: [44] } },
      { t: 4.7, at: [0.006, -0.05, 0.02], l: [0.03, 0, 0.16, 0, 6], r: [-0.06, 0, -0.14, 0, -18], pose: LOOK_DOWN },
      { t: 6, at: [0, -0.03, 0.01], l: [0.03, 0, 0.16, 0, 6], r: [-0.06, 0, -0.14, 0, -18], pose: LOOK_DOWN },
    ],
  },
  // Down, arms back, and off: the left foot pushes, the right knee flies up
  leap: {
    title: 'Jump', time: 1.5, ground: true, wind: [1, 2, -7], late: 1, life: {},
    keys: [
      { t: 0, at: [0, -0.03, 0.01], l: [0.03, 0, 0.16, 0, 6], r: [-0.06, 0, -0.14, 0, -18], pose: LOOK_DOWN },
      { t: 0.42, turn: [14], at: [0, -0.33, 0.0], l: [0.03, 0, 0.16, 4, 6], r: [-0.06, 0, -0.14, 30, -14], pose: { spine_01: [20], spine_02: [14], spine_03: [6], neck_01: [-10], Head: [-14], clavicle: [0, 8, 0], upperarm: [52, 0, -56], lowerarm: [0, -20, 0], hand: [0, 6, 0], fingers: [34] } },
      { t: 0.56, turn: [20], at: [0, -0.27, 0.14], l: [0.03, 0, 0.16, 18, 4], pose: { spine_01: [14], spine_02: [8], neck_01: [-12], Head: [-14], upperarm_l: [10, 0, -60], upperarm_r: [2, 0, 60], lowerarm: [0, -40, 0], thigh_r: [-34, 0, -4], calf_r: [82], foot_r: [20], thigh_l: [-30, 0, 2], calf_l: [40], fingers: [30] } },
      { t: 0.74, turn: [18], at: [0, 0.02, 0.44], l: [0.03, 0, 0.16, 58, 2], pose: { spine_01: [-2], spine_02: [-6], neck_01: [-10], Head: [-12], clavicle: [0, 0, 10], upperarm_l: [-112, 0, -62], lowerarm_l: [0, -34, 0], upperarm_r: [30, 0, 44], lowerarm_r: [0, 40, 0], thigh_r: [-84, 0, -4], calf_r: [88], foot_r: [10], thigh_l: [26, 0, 2], calf_l: [6], foot_l: [46], fingers: [14] } },
      { t: 1.0, turn: [14], at: [0, 0.34, 0.8], pose: { spine_01: [-8], spine_02: [-10], spine_03: [-6], neck_01: [-8], Head: [-8], clavicle: [0, 0, 12], upperarm_l: [-120, 0, -44], lowerarm_l: [0, -16, 0], upperarm_r: [36, 0, 16], lowerarm_r: [0, 20, 0], hand: [0, 0, 10], thigh_r: [-82, 0, -6], calf_r: [74], foot_r: [24], thigh_l: [34, 0, 4], calf_l: [30], foot_l: [50], fingers: [6] } },
      { t: 1.5, turn: [20], at: [0, 0.4, 1.1], pose: OFF },
    ],
  },
  // A backflip: she throws her arms up, pulls her knees in, goes all the way over, and opens up again
  flip: {
    title: 'Backflip', time: 1.5, late: 0.7, ...AIR, wind: [0, 26, -5], life: { shake: 0.3 },
    keys: [
      { t: 0, turn: [20], at: [0, 0.4, 1.1], pose: OFF },
      { t: 0.26, turn: [2], at: [0, 0.52, 1.0], pose: { spine_01: [-12], spine_02: [-14], spine_03: [-8], neck_01: [-14], Head: [-22], clavicle: [0, 0, 18], upperarm: [-20, 0, 54], lowerarm: [0, -14, 10], hand: [0, 0, 10], thigh_l: [22, 0, 4], calf_l: [40], thigh_r: [-6, 0, -4], calf_r: [44], foot: [44], fingers: [4] } },
      { t: 0.5, turn: [-72], at: [0, 0.58, 0.85], pose: { spine_01: [6], spine_02: [6], neck_01: [-8], Head: [-18], clavicle: [0, 6, 4], upperarm: [-50, 0, -20], lowerarm: [0, -44, 0], thigh: [-74, 0, 5], calf: [96], foot: [36], fingers: [24] } },
      { t: 0.74, turn: [-186], at: [0, 0.5, 0.6], pose: { spine_01: [20], spine_02: [18], spine_03: [8], neck_01: [4], Head: [-4], clavicle: [0, 10, 0], upperarm: [-42, 0, -52], lowerarm: [0, -58, 0], hand: [0, 0, -8], thigh: [-108, 0, 7], calf: [122], foot: [30], fingers: [40] } },
      { t: 0.98, turn: [-280], at: [0, 0.32, 0.36], pose: { spine_01: [8], spine_02: [6], neck_01: [-6], Head: [-12], clavicle: [0, 0, 6], upperarm: [-34, 0, -16], lowerarm: [0, -34, 6], thigh_l: [-40, 0, 7], calf_l: [70], thigh_r: [-70, 0, -8], calf_r: [84], foot: [34], fingers: [14] } },
      { t: 1.5, turn: [-340], pose: OFF },
    ],
  },
  // The first moment of the fall: arms and legs look for something to hold, then the wind takes her
  drop: {
    title: 'Drop', time: 2.2, late: 1.4, ...AIR, life: { shake: 0.7 },
    keys: [
      { t: 0, turn: [20], pose: OFF },
      { t: 0.5, turn: [26, 0, 5], pose: { spine_01: [-2, 8, 0], spine_02: [-4, 8, 0], neck_01: [6], Head: [12], clavicle: [0, 0, 14], upperarm_l: [16, 0, 50], lowerarm_l: [0, -24, 10], upperarm_r: [-54, 0, 28], lowerarm_r: [0, 26, 0], hand: [0, 0, 14], thigh_l: [-32, 0, 10], calf_l: [74], thigh_r: [6, 0, -10], calf_r: [40], foot: [34], fingers: [4] } },
      { t: 1.05, turn: [44, 0, -6], pose: { spine_01: [-4, -8, 0], spine_02: [-6, -6, 0], neck_01: [2], Head: [2], clavicle: [0, 2, 10], upperarm_l: [-32, 0, 8], lowerarm_l: [0, -20, 12], upperarm_r: [6, 0, -50], lowerarm_r: [0, 30, -14], thigh_l: [8, 0, 12], calf_l: [36], thigh_r: [-36, 0, -12], calf_r: [72], foot: [34], fingers: [4] } },
      { t: 1.6, turn: [68, 0, 3], pose: { ...SPREAD, Head: [-10], upperarm_l: [-10, 0, 20], thigh_l: [-14, 0, 14], calf_l: [58] } },
      { t: 2.2, turn: [82], pose: SPREAD },
    ],
  },
  fall: {
    title: 'Fall', time: 4, loop: true, late: 1.6, ...AIR, life: { shake: 1 },
    keys: [
      { t: 0, turn: [82], pose: SPREAD },
      { t: 1.3, turn: [78, 0, 5], pose: { ...SPREAD, spine_01: [-9, 3, 0], upperarm_l: [0, 20, 10], lowerarm_l: [0, -8, 36], upperarm_r: [0, -14, 14], calf_l: [54], calf_r: [46], thigh_r: [2, 0, -20] } },
      { t: 2.7, turn: [86, 0, -5], pose: { ...SPREAD, spine_01: [-5, -4, 0], Head: [-26, 6, 0], upperarm_l: [0, 12, -4], upperarm_r: [0, -24, 0], lowerarm_r: [0, 12, -42], calf_l: [36], calf_r: [64], thigh_l: [4, 0, 18] } },
      { t: 4, turn: [82], pose: SPREAD },
    ],
  },
  // Slowly all the way around: for a moment she sees the roof, the planet and the red eyes above her
  turn: {
    title: 'Turn', time: 4, late: 1.8, ...AIR, life: { shake: 0.7 },
    keys: [
      { t: 0, turn: [82, 0, 0, 0], pose: SPREAD },
      { t: 0.55, turn: [82, 0, 0, 18], pose: { ...SPREAD, spine_02: [-4, 14, 0], neck_01: [-8, 16, 0], Head: [-10, 26, 0], upperarm_l: [0, 34, 0], upperarm_r: [0, 46, -20], lowerarm_r: [0, 40, 0] } },
      { t: 1.6, turn: [84, 0, 0, 158], pose: SKY },
      { t: 2.5, turn: [80, 0, 0, 202], pose: { ...SKY, Head: [4, -14, 0], upperarm_l: [0, -34, 26], upperarm_r: [0, 40, -10], thigh_l: [-30, 0, 12], calf_l: [44], thigh_r: [-42, 0, -10], calf_r: [58] } },
      { t: 3.4, turn: [84, 0, 0, 335], pose: { ...SPREAD, spine_02: [-4, 10, 0], neck_01: [-8, 12, 0], Head: [-12, 16, 0], upperarm_r: [0, 24, -10], lowerarm_r: [0, 30, 0] } },
      { t: 4, turn: [82, 0, 0, 360], pose: SPREAD },
    ],
  },
  // She folds, and opens into a straight line, hands first
  dive: {
    title: 'Dive', time: 2.6, late: 1, ...AIR, wind: [0, 46, 0], life: { shake: 0.45 },
    keys: [
      { t: 0, turn: [82], pose: SPREAD },
      { t: 0.45, turn: [96], pose: { spine_01: [14], spine_02: [12], spine_03: [6], neck_01: [2], Head: [4], upperarm: [0, -30, 6], lowerarm: [0, -40, 10], thigh: [-52, 0, 3], calf: [48], foot: [36], fingers: [14] } },
      { t: 0.85, turn: [132], pose: { spine_01: [16], spine_02: [12], spine_03: [6], neck_01: [6], Head: [8], clavicle: [0, 0, 14], upperarm: [-34, 0, 34], lowerarm: [0, -24, 12], thigh: [-46, 0, 0], calf: [18], foot: [46], fingers: [6] } },
      { t: 1.45, turn: [172], pose: { ...ARROW, thigh: [-4, 0, -2], spine_01: [2] } },
      { t: 2.6, turn: [177], pose: ARROW },
    ],
  },
  // After the splash: nothing moves but the water. Then she lifts her head and sees the light.
  sink: {
    title: 'Silence', time: 5, late: 2.5, ...SEA, life: { float: 1 }, cut: true,
    keys: [
      { t: 0, turn: [150, 0, 0], pose: { ...ARROW, upperarm: [-20, 0, 30], thigh: [-20, 0, 0], calf: [30] } },
      { t: 1.1, turn: [104, 14, 8], pose: LIMP },
      { t: 2.6, turn: [42, 24, 6], pose: { ...LIMP, upperarm_l: [-52, 0, -8], upperarm_r: [-34, 0, 18], thigh_l: [-50, 0, 6], calf_l: [58], Head: [14, -4, -4] } },
      { t: 3.8, turn: [2, 10, 0], pose: { ...FLOAT, Head: [-10], neck_01: [-4], thigh_l: [-36, 0, 4], calf_l: [50] } },
      { t: 5, turn: [-14, 0, 0], pose: FLOAT },
    ],
  },
  swim: {
    title: 'Swim up', time: 1.3333, loop: true, clip: 'Swim', turn: [-58], add: { Head: [-8] }, ...SEA, wind: [0, -1.5, -0.4], life: {},
  },
  // One hand first, then up to the ribs, a deep breath, and down into treading water
  surface: {
    title: 'First breath', time: 2.6, late: 1.2, ...SEA, wind: [0.3, 0, -0.3], pull: 6, life: { breath: 2.4 }, sea: true,
    keys: [
      { t: 0, turn: [-22], at: [0, -0.95, -0.1], pose: { spine_01: [-4], spine_02: [-4], neck_01: [-12], Head: [-24], clavicle_l: [0, 0, 24], upperarm_l: [-16, 0, 70], lowerarm_l: [0, -10, 6], clavicle_r: [0, 0, 4], upperarm_r: [-10, 0, 46], lowerarm_r: [0, 30, 0], thigh_l: [-10, 0, 4], calf_l: [24], thigh_r: [12, 0, -4], calf_r: [30], foot: [44], fingers: [6] } },
      { t: 0.55, turn: [-16], at: [0, 0.12, 0], pose: { spine_01: [-8], spine_02: [-10], spine_03: [-8], neck_01: [-12], Head: [-26], clavicle: [0, 0, 6], upperarm_l: [-30, 0, 16], lowerarm_l: [0, -24, 0], upperarm_r: [-24, 0, 4], lowerarm_r: [0, 30, 0], hand: [0, 0, 10], thigh: [10, 0, 6], calf: [14], foot: [46], fingers: [8] } },
      { t: 1.05, turn: [2], at: [0, -0.16, 0.02], pose: { spine_01: [8], spine_02: [6], neck_01: [2], Head: [2], upperarm: [-42, 0, -34], lowerarm: [0, -40, 0], hand: [0, 0, 8], thigh_l: [-34, 0, 14], calf_l: [58], thigh_r: [-14, 0, -14], calf_r: [44], foot: [30], fingers: [14] } },
      { t: 1.7, turn: [-4], at: [0, 0.0, 0], pose: { spine_01: [-2], spine_02: [-2], neck_01: [-4], Head: [-10, 8, 0], upperarm: [-38, 0, -26], lowerarm: [0, -38, 0], hand: [0, 0, 12], thigh_l: [-12, 0, 14], calf_l: [40], thigh_r: [-34, 0, -14], calf_r: [62], foot: [30], fingers: [12] } },
      { t: 2.6, at: [0, -0.05, 0], pose: { spine_01: [4], spine_02: [2], neck_01: [2], Head: [-2], upperarm: [-42, 0, -30], lowerarm: [0, -40, 0], hand: [0, 0, 8], thigh_l: [-30, 0, 12], calf_l: [56], thigh_r: [-16, 0, -12], calf_r: [46], foot: [30], fingers: [16] } },
    ],
  },
  tread: {
    title: 'Tread water', time: 3.3333, loop: true, clip: 'Tread', ...SEA, wind: [0.3, 0, -0.2], pull: 6, life: { breath: 1.2 }, sea: true,
  },
};

// All of it in a row: which move, for how many seconds, and how long it melts into the one before
export const ROUTINE = [
  ['run', 2.6, 0], ['stop', 1.75, 0.12], ['edge', 5, 0.3], ['leap', 1.5, 0.3], ['flip', 1.5, 0.2], ['drop', 2.2, 0.2], ['fall', 3, 0.2], ['turn', 4, 0.4], ['dive', 2.6, 0.4],
  ['sink', 4.8, 0], ['swim', 4, 0.8], ['surface', 2.6, 0], ['tread', 4, 0.5],
];
