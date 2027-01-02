// Weapon numbers. Change how a gun feels here, not in the game code.
// Distances are meters, speeds are meters per second, times are seconds.
// A "mil" is a tiny angle: 1 mil covers 10 cm at 100 m, or 1 m at 1,000 m.

// The gun on the roof of Juno's buggy. It never runs out, but it gets hot.
export const ROOF_GUN = {
  name: 'Roof gun', round: 'pulse', magazine: 1, endless: true, auto: true, power: 0.6, looksThrough: false,
  moves: { vent: { time: 1.6, steps: {} } },
  heat: { shot: 0.034, cool: 0.55, wait: 0.35, spreadMils: 8 },
  fireGap: 0.1, muzzleSpeed: 260, drag: 0.0006, life: 1.1, steadyHits: true,
  zooms: [1.45], zero: { start: 50, min: 50, max: 50, step: 50 },
  scopeTime: 0.16, swayMils: 0, breathTime: 4.5,
  recoil: { scopedMils: 1.6, hipMils: 2, sideMils: 1.2 }, aimSpreadMils: 3, hipSpreadMils: 6,
  rumble: { strong: 0.25, weak: 0.4, ms: 60 }, glow: [0.7, 4.4, 2.9], scouts: null,
  aimHelp: { cone: 7, slow: 0.5, follow: 0.75, far: 95 },
};

export const WEAPONS = {
  surveyor: {
    name: 'Surveyor',
    note: 'Your old rifle. Every scratch, I can name.',
    round: 'shell',              // the drawing used for ammo on screen
    magazine: 5,
    power: 1,                    // damage. Scouts need 3, and a hit on the eye counts three times.
    looksThrough: true,          // has a scope. Without one, Wren uses the sights on top.
    // What Wren's hands do, and when. The animation, sounds and rumble all follow these times,
    // so changing a number here keeps them together. Steps must stay in order.
    // full: the step that fills the magazine.
    moves: {
      bolt:        { time: 1.15, steps: { boltUp: 0.3, boltBack: 0.46, boltForward: 0.74, boltDown: 0.88 } },
      reload:      { time: 3.0, full: 'magIn', steps: { magOut: 0.6, pouch: 1.22, magIn: 1.95, magTap: 2.28 } },
      reloadEmpty: { time: 4.3, full: 'boltDown', steps: { boltUp: 0.4, boltBack: 0.58, magOut: 1.4, pouch: 1.98, magIn: 2.65, magTap: 2.95, boltForward: 3.62, boltDown: 3.8 } },
    },
    muzzleSpeed: 700,
    drag: 0.0005,                // how quickly air slows the bullet; more drag also means more wind drift
    zooms: [4, 8, 12, 18],
    zero: { start: 100, min: 100, max: 800, step: 50 },   // distance where the bullet meets the crosshair
    scopeTime: 0.2,              // time to raise the scope
    swayMils: 1.7,               // how far the aim wanders while standing still
    breathTime: 4.5,             // how long Wren can hold a breath
    recoil: { scopedMils: 13, hipMils: 45, sideMils: 4 },
    hipSpreadMils: 14,           // firing without the scope is much less accurate
    rumble: { strong: 1, weak: 0.7, ms: 230 },
  },
  spark: {
    name: 'Spark',
    note: 'Built it from a kettle and a welder. Good for close trouble.',
    round: 'cell',
    magazine: 10,
    power: 0.5,
    looksThrough: false,
    moves: { reload: { time: 1.6, full: 'magIn', steps: { magOut: 0.36, pouch: 0.72, magIn: 1.1, magTap: 1.26 } } },
    fireGap: 0.16,               // shortest time between two shots
    muzzleSpeed: 260,
    drag: 0.0012,
    zooms: [1.35],
    zero: { start: 50, min: 50, max: 50, step: 50 },
    scopeTime: 0.13,
    swayMils: 1.2,
    breathTime: 4.5,
    recoil: { scopedMils: 11, hipMils: 16, sideMils: 5 },
    aimSpreadMils: 1.5, hipSpreadMils: 11,
    rumble: { strong: 0.35, weak: 0.6, ms: 90 },
    glow: [0.5, 2.2, 5],         // color of the flying spark
  },
  carbine: {
    name: 'Pulse carbine',
    note: 'Hold the trigger down. Let go before it boils.',
    round: 'pulse',
    magazine: 30,
    power: 0.6,
    steadyHits: true,            // its hits shake a scout and hold it in place, so it does not dart away
    looksThrough: false,
    auto: true,                  // keeps firing while the trigger is held
    moves: {
      reload:      { time: 2.2, full: 'magIn', steps: { magOut: 0.42, pouch: 0.88, magIn: 1.5, magTap: 1.7 } },
      reloadEmpty: { time: 2.95, full: 'chargeFront', steps: { magOut: 0.42, pouch: 0.88, magIn: 1.5, magTap: 1.7, chargeBack: 2.22, chargeFront: 2.42 } },
      vent:        { time: 1.4, steps: { ventOpen: 0.24, ventShut: 1.1 } },
    },
    fireGap: 0.095,
    heat: { shot: 0.036, cool: 0.8, wait: 0.2, spreadMils: 2 },   // added by each shot; lost each second, after a short wait
    muzzleSpeed: 900,
    drag: 0.0005,
    zooms: [1.6],
    zero: { start: 100, min: 100, max: 100, step: 50 },
    scopeTime: 0.16,
    swayMils: 0.5,
    breathTime: 4.5,
    recoil: { scopedMils: 1.1, hipMils: 2.4, sideMils: 1.2 },
    aimSpreadMils: 0.8, hipSpreadMils: 5,
    // For the controller, see js/aim-help.js. slow: how much slower the view turns on a robot. follow: how much it
    // moves along with it. cone: how far around the robot it still works, in degrees. far: meters
    aimHelp: { slow: 0.5, follow: 0.65, cone: 2.5, far: 130 },
    rumble: { strong: 0.28, weak: 0.5, ms: 60 },
    glow: [0.35, 3.6, 2.4],
    scouts: { count: 3, away: [35, 70] },   // on the practice range: how many scouts to shoot at, and how far away
  },
  longbow: {
    name: 'Longbow',
    note: 'It took two of us to carry it. Use both shoulders.',
    round: 'lance',
    magazine: 3,
    power: 20,                   // one hit is enough for almost anything
    looksThrough: true,
    moves: {
      bolt:        { time: 1.7, steps: { boltUp: 0.42, boltBack: 0.68, boltForward: 1.12, boltDown: 1.32 } },
      reload:      { time: 3.8, full: 'magIn', steps: { magOut: 0.74, pouch: 1.55, magIn: 2.45, magTap: 2.9 } },
      reloadEmpty: { time: 5.2, full: 'boltDown', steps: { boltUp: 0.45, boltBack: 0.68, magOut: 1.62, pouch: 2.35, magIn: 3.2, magTap: 3.55, boltForward: 4.36, boltDown: 4.58 } },
    },
    muzzleSpeed: 1000,
    drag: 0.00025,
    zooms: [6, 12, 20, 30],
    zero: { start: 200, min: 100, max: 1200, step: 50 },
    scopeTime: 0.36,
    swayMils: 1.9,
    breathTime: 5.5,
    recoil: { scopedMils: 24, hipMils: 80, sideMils: 7 },
    hipSpreadMils: 26,
    rumble: { strong: 1, weak: 1, ms: 380 },
  },
  scatter: {
    name: 'Scatter blaster',
    note: 'If you can smell the robot, use this one.',
    round: 'scatter',
    magazine: 6,
    power: 0.5,                  // for each pellet
    pellets: 8,
    looksThrough: false,
    // Shells go in one at a time. Firing stops the loading.
    moves: {
      pump:       { time: 0.66, steps: { pumpBack: 0.26, pumpFront: 0.46 } },
      open:       { time: 0.42, steps: {} },
      load:       { time: 0.5, steps: { shellIn: 0.33 } },
      close:      { time: 0.42, steps: {} },
      closeEmpty: { time: 0.98, steps: { pumpBack: 0.52, pumpFront: 0.72 } },
    },
    muzzleSpeed: 230,
    drag: 0.004,
    life: 0.42,                  // seconds until a pellet burns out
    fades: { from: 22, to: 60, least: 0.3 },   // meters where the damage starts to drop and stops dropping, and what is left
    zooms: [1.2],
    zero: { start: 50, min: 50, max: 50, step: 50 },
    scopeTime: 0.15,
    swayMils: 1.2,
    breathTime: 4.5,
    recoil: { scopedMils: 34, hipMils: 42, sideMils: 10 },
    aimSpreadMils: 0, hipSpreadMils: 4,
    pelletMils: 30,              // how far the pellets spread out
    rumble: { strong: 1, weak: 1, ms: 200 },
    glow: [5, 1.9, 0.3],
    scouts: { count: 3, away: [12, 30] },
  },
  arc: {
    name: 'Arc launcher',
    note: 'Lightning in a box. Shields hate it.',
    round: 'arc',
    magazine: 3,
    charge: 9,                   // seconds until one more shot is ready. It loads itself.
    power: 1,
    arc: { reach: 7.5, stun: 5.5 },   // meters around the hit, and seconds that robots stand still
    looksThrough: false,
    moves: {},
    fireGap: 0.9,
    muzzleSpeed: 95,
    drag: 0.001,
    life: 2.4,
    zooms: [1.4],
    zero: { start: 25, min: 25, max: 25, step: 25 },
    scopeTime: 0.16,
    swayMils: 1.2,
    breathTime: 4.5,
    recoil: { scopedMils: 22, hipMils: 28, sideMils: 8 },
    aimSpreadMils: 0, hipSpreadMils: 3,
    rumble: { strong: 0.7, weak: 1, ms: 240 },
    glow: [2.2, 4.8, 11],
    scouts: { count: 3, away: [14, 36] },
  },
  rail: {
    name: 'Rail cannon',
    note: 'It throws steel with magnets. Steel, shields, robots: it goes through all of them.',
    round: 'pulse',
    magazine: 1,
    endless: true,               // it never runs out. Its price is the time it needs
    hold: 1.25,                  // seconds with the trigger held until it is full. Letting go fires it
    through: true,               // goes through robots, their shields and steel plates
    power: 20,
    looksThrough: true,
    moves: {},
    fireGap: 0.9,
    muzzleSpeed: 1500,
    drag: 0.0003,
    life: 0.72,                  // burns out after about 930 meters, so the Longbow stays the best for the very far shots
    zooms: [4, 8, 14, 22],
    zero: { start: 200, min: 100, max: 900, step: 50 },
    scopeTime: 0.34,
    swayMils: 1.7,
    breathTime: 5,
    recoil: { scopedMils: 30, hipMils: 70, sideMils: 6 },
    hipSpreadMils: 12,
    rumble: { strong: 1, weak: 1, ms: 420 },
    glow: [0.5, 3.4, 5.2],
  },
};
