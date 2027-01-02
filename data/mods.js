// What can be changed at the workbench. Each weapon has slots, and each slot has choices.
// The first choice in a slot is what the weapon starts with, and is always free.
//
// stars   what it costs. Bought once, then swapped for free.
// rank    looks unlock by rank instead: 1 is Spotter, 5 is Ghost (see data/ranks.js)
// change  numbers from data/weapons.js that this mod replaces
// paint   color of the part

const CLOTH = [
  { id: 'sand', label: 'Sand', note: 'The cloth it came with.', paint: '#8c7c5e' },
  { id: 'none', label: 'Bare', note: 'No cloth. Cold hands, clean look.' },
  { id: 'moss', label: 'Moss', note: 'Cut from an old tent. Smells like it, too.', paint: '#55643a', rank: 1 },
  { id: 'rust', label: 'Rust red', note: 'Same color as the ground here.', paint: '#9c3d22', rank: 2 },
  { id: 'signal', label: 'Signal orange', note: 'So we can find you. Everyone can.', paint: '#dd6a1f', rank: 3 },
  { id: 'ghost', label: 'Ghost white', note: 'Only for the very best.', paint: '#d8dcde', rank: 5 },
];
const METAL = [
  { id: 'worn', label: 'Worn steel', note: 'Every scratch is a story.', paint: '#33383e' },
  { id: 'desert', label: 'Desert tan', note: 'I found half a can of paint.', paint: '#8a7452', rank: 1 },
  { id: 'blue', label: 'Outpost blue', note: 'Leftover paint from the towers.', paint: '#2f5876', rank: 2 },
  { id: 'night', label: 'Night black', note: 'Very quiet. Very serious.', paint: '#14171a', rank: 4 },
];

const WOOD = [
  { id: 'walnut', label: 'Walnut', note: 'Older than both of us.', paint: '#6e4325' },
  { id: 'birch', label: 'Birch', note: 'Light and pretty. Shows the dirt.', paint: '#b08d5c', rank: 1 },
  { id: 'cherry', label: 'Cherry', note: 'Deep red. My favorite.', paint: '#7a2a1c', rank: 3 },
  { id: 'burnt', label: 'Burnt', note: 'It survived the hangar fire.', paint: '#241a15', rank: 4 },
];
// Each gun starts with a glow of its own, and can get the others.
const GLOW = [
  { id: 'green', label: 'Green', note: 'I changed the gas. Do not breathe it.', glow: [0.7, 4.2, 0.9], rank: 1 },
  { id: 'violet', label: 'Violet', note: 'No idea why it does that.', glow: [2.6, 0.7, 5], rank: 2 },
  { id: 'gold', label: 'Gold', note: 'Fancy.', glow: [5, 2.7, 0.4], rank: 4 },
];

export const SLOTS = {
  surveyor: [
    { id: 'scope', label: 'Scope', mods: [
      { id: 'field', label: 'Field scope', note: 'A bit of everything. It has never let us down.' },
      { id: 'quick', label: 'Quick scope', note: 'Fast and steady up close. Not much zoom.', stars: 1,
        change: { zooms: [2, 4, 6, 8], scopeTime: 0.11, swayMils: 1.2 } },
      { id: 'long', label: 'Long glass', note: 'You can read a sign on the crane. Slow, and it shakes more.', stars: 2,
        change: { zooms: [8, 14, 20, 28], scopeTime: 0.34, swayMils: 2 } }] },
    { id: 'reticle', label: 'Reticle', mods: [
      { id: 'cross', label: 'Field cross', note: 'Marks for drop and wind.', paint: '#ff5a1f' },
      { id: 'dot', label: 'Red dot', note: 'Nothing in the way.', paint: '#ff2a1a', rank: 1 },
      { id: 'arrow', label: 'Arrowhead', note: 'Put the tip on the eye.', paint: '#ff5a1f', rank: 2 },
      { id: 'circle', label: 'Blue ring', note: 'Good for things that move.', paint: '#35b6ff', rank: 3 }] },
    { id: 'wrap', label: 'Wraps', mods: CLOTH },
    { id: 'wood', label: 'Wood', mods: WOOD },
    { id: 'metal', label: 'Metal', mods: METAL },
  ],
  spark: [
    { id: 'glow', label: 'Glow', mods: [{ id: 'blue', label: 'Blue', note: 'It hums when it is happy.', glow: [0.5, 2.2, 5] }, ...GLOW] },
    { id: 'wrap', label: 'Wraps', mods: CLOTH },
    { id: 'metal', label: 'Metal', mods: METAL },
  ],
  carbine: [
    { id: 'glow', label: 'Glow', mods: [{ id: 'mint', label: 'Mint', note: 'Cold gas. It turns red when it is angry.', glow: [0.35, 3.6, 2.4] }, ...GLOW] },
    { id: 'wrap', label: 'Wraps', mods: CLOTH },
    { id: 'wood', label: 'Wood', mods: WOOD },
    { id: 'metal', label: 'Metal', mods: METAL },
  ],
  longbow: [
    { id: 'wrap', label: 'Wraps', mods: CLOTH },
    { id: 'wood', label: 'Wood', mods: WOOD },
    { id: 'metal', label: 'Metal', mods: METAL },
  ],
  scatter: [
    { id: 'glow', label: 'Glow', mods: [{ id: 'ember', label: 'Ember', note: 'Like a campfire. A very loud one.', glow: [5, 1.9, 0.3] }, ...GLOW] },
    { id: 'wrap', label: 'Wraps', mods: CLOTH },
    { id: 'wood', label: 'Wood', mods: WOOD },
    { id: 'metal', label: 'Metal', mods: METAL },
  ],
  arc: [
    { id: 'glow', label: 'Glow', mods: [{ id: 'storm', label: 'Storm', note: 'Do not lick it. I did.', glow: [1.3, 2.9, 6.5] }, ...GLOW] },
    { id: 'wrap', label: 'Wraps', mods: CLOTH },
    { id: 'wood', label: 'Wood', mods: WOOD },
    { id: 'metal', label: 'Metal', mods: METAL },
  ],
  rail: [
    { id: 'glow', label: 'Glow', mods: [{ id: 'ice', label: 'Ice', note: 'Cold light. The rings are not cold at all.', glow: [0.5, 3.4, 5.2] }, ...GLOW] },
    { id: 'wrap', label: 'Wraps', mods: CLOTH },
    { id: 'wood', label: 'Wood', mods: WOOD },
    { id: 'metal', label: 'Metal', mods: METAL },
  ],
};

export const findMod = (weapon, slot, id) => SLOTS[weapon]?.find?.((s) => s.id === slot)?.mods.find((m) => m.id === id);
