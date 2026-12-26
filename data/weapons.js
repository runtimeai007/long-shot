// Weapon numbers. Change how a gun feels here, not in the game code.
// Distances are meters, speeds are meters per second, times are seconds.
// A "mil" is a tiny angle: 1 mil covers 10 cm at 100 m, or 1 m at 1,000 m.

export const WEAPONS = {
  surveyor: {
    name: 'Surveyor',
    magazine: 5,
    boltTime: 1.1,               // wait between shots
    reloadTime: 2.4,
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
