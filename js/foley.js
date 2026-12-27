// The sounds of handling a gun: short recordings of real latches, levers and gun parts, in assets/guns.
// Each step of the hands has three versions, so no two sound exactly the same.
// tools/make-gun-sounds.py mixes them.
const VERSIONS = 3;
const STEPS = ['boltUp', 'boltBack', 'boltForward', 'boltDown', 'magOut', 'pouch', 'magIn', 'magTap', 'chargeBack', 'chargeFront',
  'pumpBack', 'pumpFront', 'shellIn', 'ventOpen', 'ventShut', 'swap'];

// Fills in as the files arrive. A file that is missing only leaves that version out.
export function loadFoley(ctx) {
  const made = Object.fromEntries(STEPS.map((step) => [step, []]));
  const load = async (step, n) => {
    try {
      const reply = await fetch(`assets/guns/${step}-${n}.ogg`);
      if (reply.ok) made[step].push(await ctx.decodeAudioData(await reply.arrayBuffer()));
    } catch { /* the game goes on without it */ }
  };
  made.ready = Promise.all(STEPS.flatMap((step) => Array.from({ length: VERSIONS }, (_, n) => load(step, n + 1))));
  return made;
}
