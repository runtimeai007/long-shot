// Robot numbers. Change how tough or fast an enemy is here, not in the game code.
// Distances are meters, speeds are meters per second, times are seconds.

export const ENEMIES = {
  scout: {
    name: 'Scout',
    bodyHits: 3,                 // hits anywhere on the body to break it. One hit on the sensor is enough.
    bodyRadius: 0.8,
    sensorRadius: 0.34,          // the glowing eye
    speed: 11,                   // flying between stops
    rushSpeed: 32,               // flying in from far away
    hover: [2.2, 3.6],           // how long it stops to scan: shortest, longest
    aimTime: 1.0,                // the eye brightens this long before it fires
    bolts: 3, boltGap: 0.28,     // bolts in one burst
    boltSpeed: 48,               // slow enough to dodge
    boltDamage: 12,              // to Wren, who has 100 shield and 100 health
    objectDamage: 1.5,           // to things Wren protects, which have 100 health
    aimErrorMils: 9,             // how far off its bolts can go
    atOnce: 2,                   // how many may aim at the same thing at the same time
    dodges: true,                // darts away after a bullet passes close by or hits its armor
    dodgeSpeed: 20,
  },
  // Rolling bombs. They only have to get close.
  roller: {
    hits: 1,                     // damage it can take: one rifle bullet, or two from the carbine
    radius: 1.15,
    speed: 14,
    weave: 5,                    // how far it swerves from the middle of the road
    objectDamage: 12,            // to the convoy
    wrenDamage: 60,
    blast: 10,                   // meters. Robots this close are caught in the explosion.
  },
  // Guards on two legs. They only see what is in front of them, and their power pack is on their back.
  walker: {
    name: 'Walker',
    hits: 4,                     // damage it can take from the front
    pack: 4, eye: 2,             // a hit there counts this many times. One rifle bullet in the pack is enough.
    sight: 42,                   // how far it sees Wren standing up
    crouch: 0.5,                 // share of that when she crouches
    wide: 46,                    // how far to each side it sees, in degrees
    notice: [0.5, 2.2],          // seconds until it is sure: right in front of it, and as far as it can see
    walk: 0.95, run: 2.6,
    turn: 1.9,                   // radians per second
    alarm: 7,                    // seconds after it finds Wren until it calls for scouts
    aimTime: 1.2, bolts: 3, boltGap: 0.24, rest: 1.8,
    boltSpeed: 46, boltDamage: 11, objectDamage: 1, aimErrorMils: 12, atOnce: 2,
    forget: 8,                   // seconds without seeing her until it gives up
  },
  bigRoller: { hits: 12, radius: 4.4, speed: 9.5, weave: 1, objectDamage: 100, wrenDamage: 200, blast: 22 },
};

// How far away a sound is heard, in meters. Crouching makes no sound at all.
export const NOISE = { walk: 5, sprint: 15, carbine: 70, spark: 60, scatter: 80, longbow: 170, surveyor: 120, quiet: 9, hit: 8, crash: 15 };

// What each level changes. Everything not listed stays as written above and below.
export const LEVELS = {
  easy: { label: 'Easy',
    scout: { speed: 8, hover: [2.8, 4.4], aimTime: 1.2, bolts: 2, boltSpeed: 40, boltDamage: 10, objectDamage: 1.2, aimErrorMils: 10, atOnce: 1, dodges: false },
    roller: { speed: 11, weave: 3, objectDamage: 8, wrenDamage: 40 }, bigRoller: { hits: 9, speed: 8.5 },
    walker: { hits: 3, sight: 32, wide: 40, notice: [0.9, 3.2], run: 2.1, alarm: 11, aimTime: 1.4, bolts: 2, boltSpeed: 38, boltDamage: 9, atOnce: 1, forget: 6 },
    wren: { shieldWait: 2.5 } },
  normal: { label: 'Normal', scout: {}, roller: {}, bigRoller: {}, walker: {}, wren: {} },
  hard: { label: 'Hard',
    scout: { speed: 13, hover: [1.8, 3], aimTime: 0.85, boltGap: 0.24, boltSpeed: 56, boltDamage: 15, objectDamage: 1.8, aimErrorMils: 8, dodgeSpeed: 25 },
    roller: { speed: 17, weave: 7, objectDamage: 16, wrenDamage: 75 }, bigRoller: { hits: 15, speed: 10.5 },
    walker: { hits: 5, pack: 5, sight: 52, crouch: 0.55, wide: 54, notice: [0.35, 1.5], run: 3.1, alarm: 5, aimTime: 1, rest: 1.6, boltSpeed: 52, boltDamage: 14, forget: 11 },
    wren: { shieldWait: 3.5, shieldRate: 40 } },
};

export const WREN = {
  shield: 100, health: 100,
  shieldWait: 3,                 // seconds without a hit before the shield comes back
  shieldRate: 45,                // shield points per second
};
