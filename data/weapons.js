// Weapon numbers. Change how a gun feels here, not in the game code.
// Distances are meters, speeds are meters per second, times are seconds.
// A "mil" is a tiny angle: 1 mil covers 10 cm at 100 m, or 1 m at 1,000 m.

export const WEAPONS = {
  surveyor: {
    name: 'Surveyor',
    magazine: 5,
    // What Wren's hands do, and when. The animation, sounds and rumble all follow these times,
    // so changing a number here keeps them together. Steps must stay in order.
    moves: {
      bolt:        { time: 1.15, steps: { boltUp: 0.3, boltBack: 0.46, boltForward: 0.74, boltDown: 0.88 } },
      reload:      { time: 3.0, steps: { magOut: 0.6, magIn: 1.9, magTap: 2.25 } },
      reloadEmpty: { time: 4.3, steps: { boltUp: 0.4, boltBack: 0.58, magOut: 1.4, magIn: 2.6, magTap: 2.92, boltForward: 3.62, boltDown: 3.8 } },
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
};
