// The sounds of handling a gun, and the shot of the Spark: short recordings of real guns, in assets/guns.
// Each gun has its own, and each step has two versions, so it does not always sound the same.
// tools/make-gun-sounds.py and tools/make-shot-sounds.py mix them.
const VERSIONS = 2;
const MORE = { 'spark-fire': 3 };
const STEPS = {
  surveyor: ['boltUp', 'boltBack', 'boltForward', 'boltDown', 'magOut', 'pouch', 'magIn', 'magTap'],
  spark: ['fire', 'magOut', 'pouch', 'magIn', 'magTap'],
  carbine: ['magOut', 'pouch', 'magIn', 'magTap', 'chargeBack', 'chargeFront', 'ventOpen', 'ventShut'],
  scatter: ['shellIn', 'pumpBack', 'pumpFront'],
  any: ['swap'],
};

// Gives a list of sounds for names like "spark-magIn". It fills in as the files arrive.
// A file that is missing only leaves that version out.
export function loadFoley(ctx) {
  const made = {};
  const load = async (name, n) => {
    try {
      const reply = await fetch(`assets/guns/${name}-${n}.ogg`);
      if (reply.ok) made[name].push(await ctx.decodeAudioData(await reply.arrayBuffer()));
    } catch { /* the game goes on without it */ }
  };
  const names = Object.entries(STEPS).flatMap(([gun, steps]) => steps.map((step) => `${gun}-${step}`));
  for (const name of names) made[name] = [];
  made.ready = Promise.all(names.flatMap((name) => Array.from({ length: MORE[name] || VERSIONS }, (_, n) => load(name, n + 1))));
  return made;
}
