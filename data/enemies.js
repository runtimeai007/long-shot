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
    hits: 11,                    // damage its armor can take
    eye: 3,                      // a hit in the eye counts this many times
    cells: 2,                    // batteries on its back. Without them it breaks. One rifle bullet for each.
    stun: 2.4,                   // seconds it stands still after losing a battery. After that it knows about Wren.
    stagger: 0.9,                // seconds it stumbles when its eye is hit while it gets ready to shoot
    sight: 47,                   // how far it sees Wren standing up
    crouch: 0.5,                 // share of that when she crouches
    wide: 48,                    // how far to each side it sees, in degrees
    notice: [0.4, 1.8],          // seconds until it is sure: right in front of it, and as far as it can see
    walk: 0.95, run: 3.4,
    turn: 2.3,                   // radians per second
    alarm: 6,                    // seconds after it finds Wren until it calls for scouts
    shout: 24,                   // meters. Walkers this close come to help when one finds her.
    aimTime: 1.05, bolts: 3, boltGap: 0.17, rest: 1.6,
    boltSpeed: 52, boltDamage: 11, objectDamage: 0.8, aimErrorMils: 14, atOnce: 2,
    lead: [0.3, 1],              // aims ahead of her when she moves: 0 is not at all, 1 is exactly right
    climbWait: 7,                // in the factory: seconds below her until it takes the stairs
    climbers: 1,                 // and how many may do that at the same time
    forget: 10,                  // seconds without seeing her until it gives up
    // The lookouts far away. They shoot back once they are awake: one strong, fast bolt at a time.
    sniper: { aimTime: 2.1, bolts: 1, boltSize: 2.5, rest: 2.2, boltSpeed: 190, boltDamage: 45, objectDamage: 1, aimErrorMils: 2.2, lead: [0, 0.8], atOnce: 2 },
    // The Shield unit: slow, and no bullet gets through its shield from the front. It lowers the shield while it shoots.
    shield: { hits: 13, aimTime: 1.25, run: 2.3, turn: 1.05, near: 10, boltDamage: 13, bolts: 4 },
  },
  // Robot bikes. On the road they chase the buggy, on foot they charge at Wren like a bull.
  // role: 'ram' drives into the side, 'shoot' fires bolts, 'drop' gets ahead and leaves mines on the road
  chaser: {
    name: 'Bike',
    hits: 3.6,                   // damage it can take. The roof gun does 0.6 with each hit.
    head: 2,                     // a hit in the head counts this many times
    radius: 0.95, headRadius: 0.42,
    speed: 40, gas: 15,          // meters per second on the road, and how quickly it changes
    ramDamage: 18, shove: 8,     // to the buggy, and how hard it is pushed aside
    ramWait: [1.1, 2.4],         // seconds beside the buggy until it rams: shortest, longest
    warn: 0.7,                   // its eyes flash this long before that
    aimTime: 0.9, bolts: 3, boltGap: 0.16, rest: 1.9, boltSpeed: 75, boltDamage: 10, objectDamage: 3, aimErrorMils: 20,
    dropGap: 1.7, mineDamage: 32, mineSize: 2.6,     // seconds between mines, and how close the buggy has to be
    // In the yard: it circles, revs its engine and charges. It cannot turn well while it charges.
    yardHits: 2.9,               // damage it can take there
    yardRest: 3.4, yardError: 34,   // on foot, Wren gets longer pauses and wilder shots
    circle: 24, rev: 1, charge: 17.5, turn: 0.6, bump: 27, dazed: 2.3,
    atOnce: 2,                   // how many may charge at the same time
  },
  bigRoller: { hits: 12, radius: 4.4, speed: 9.5, weave: 1, objectDamage: 100, wrenDamage: 200, blast: 22 },
};

// How far away a sound is heard, in meters. Crouching makes no sound at all.
export const NOISE = { walk: 5, sprint: 15, carbine: 70, spark: 60, scatter: 80, longbow: 170, rail: 190, arc: 34, lamp: 13, surveyor: 120, quiet: 9, hit: 8, crash: 15 };

// What each level changes. Everything not listed stays as written above and below.
export const LEVELS = {
  easy: { label: 'Easy',
    scout: { speed: 8, hover: [2.8, 4.4], aimTime: 1.2, bolts: 2, boltSpeed: 40, boltDamage: 10, objectDamage: 1.2, aimErrorMils: 10, atOnce: 1, dodges: false },
    roller: { speed: 11, weave: 3, objectDamage: 8, wrenDamage: 40 }, bigRoller: { hits: 9, speed: 8.5 },
    chaser: { hits: 2.4, yardHits: 2.4, ramDamage: 9, shove: 5, ramWait: [2.4, 4], warn: 1, rest: 3, yardRest: 4.5, yardError: 45, boltDamage: 6, dropGap: 2.4, mineDamage: 18, rev: 1.2, charge: 16, turn: 0.45, bump: 20, dazed: 2.8, atOnce: 1 },
    walker: { hits: 7, cells: 1, sight: 36, wide: 42, notice: [0.8, 3], run: 2.4, alarm: 10, shout: 14, aimTime: 1.3, bolts: 3, rest: 2, boltSpeed: 42, boltDamage: 9, atOnce: 1, lead: [0, 0.7], forget: 7, sniper: { aimTime: 2.8, boltDamage: 30 }, shield: { hits: 9, cells: 1, aimTime: 1.6, run: 1.8, turn: 0.8, boltDamage: 10, bolts: 3 } },
    stones: 5, wind: 0.65, wren: { shieldWait: 2.5 } },
  normal: { label: 'Normal', scout: {}, roller: {}, bigRoller: {}, walker: {}, chaser: {}, stones: 7, wren: {} },   // stones: damage of what flies around inside the storm
  hard: { label: 'Hard',
    scout: { speed: 13, hover: [1.8, 3], aimTime: 0.85, boltGap: 0.24, boltSpeed: 56, boltDamage: 15, objectDamage: 1.8, aimErrorMils: 8, dodgeSpeed: 25 },
    roller: { speed: 17, weave: 7, objectDamage: 16, wrenDamage: 75 }, bigRoller: { hits: 15, speed: 10.5 },
    chaser: { hits: 4.2, yardHits: 3.4, ramDamage: 21, shove: 9, ramWait: [0.9, 2], warn: 0.55, rest: 1.6, yardRest: 2.9, yardError: 30, boltSpeed: 85, boltDamage: 12, aimErrorMils: 16, dropGap: 1.3, mineDamage: 35, rev: 0.85, charge: 18.5, turn: 0.68, bump: 29, dazed: 2.1 },
    walker: { hits: 12, stun: 2, sight: 52, crouch: 0.54, wide: 52, notice: [0.35, 1.5], run: 3.7, alarm: 5, shout: 28, aimTime: 0.95, rest: 1.4, boltSpeed: 56, boltDamage: 13, lead: [0.4, 1], forget: 13, sniper: { aimTime: 1.6, boltDamage: 60 }, shield: { hits: 15, aimTime: 1.1, run: 2.5, turn: 1.2, boltDamage: 15 } },
    stones: 12, wren: { shieldWait: 3.5, shieldRate: 40 } },
};

export const WREN = {
  shield: 100, health: 100,
  shieldWait: 3,                 // seconds without a hit before the shield comes back
  shieldRate: 45,                // shield points per second
};
