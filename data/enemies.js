// Robot numbers. Change how tough or fast an enemy is here, not in the game code.
// Distances are meters, speeds are meters per second, times are seconds.

export const ENEMIES = {
  scout: {
    name: 'Scout',
    bodyHits: 3,                 // hits anywhere on the body to break it. One hit on the sensor is enough.
    bodyRadius: 0.8,
    sensorRadius: 0.34,          // the glowing eye
    speed: 8,                    // flying between stops
    rushSpeed: 32,               // flying in from far away
    hover: [2.6, 4.2],           // how long it stops to scan: shortest, longest
    aimTime: 1.1,                // the eye brightens this long before it fires
    bolts: 2, boltGap: 0.35,     // bolts in one burst
    boltSpeed: 42,               // slow enough to dodge
    boltDamage: 20,              // to Wren, who has 100 shield and 100 health
    objectDamage: 3,             // to things Wren protects, which have 100 health
    aimErrorMils: 9,             // how far off its bolts can go
  },
};

export const WREN = {
  shield: 100, health: 100,
  shieldWait: 3.5,               // seconds without a hit before the shield comes back
  shieldRate: 45,                // shield points per second
};
