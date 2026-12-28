// Points and ranks. Points come from missions, and from hitting each practice plate for the first time.

export const POINTS = {
  finish: 250,                   // finishing a mission
  star: 150,                     // the bonus star of a mission
  scout: 10, eye: 5,             // each scout, and extra when the eye broke it
  roller: 8,
  walker: 15, pack: 10,          // each walker, and extra when the power pack on its back broke it
  bike: 6,
  accuracy: 1,                   // for each percent
  plate: 0.1,                    // for each meter, so the 800 m plate gives 80
  level: { easy: 0.7, normal: 1, hard: 1.6 },
};

// Every rank unlocks new looks at the workbench. Those are listed in data/mods.js.
export const RANKS = [
  { name: 'Rookie', at: 0 },
  { name: 'Spotter', at: 400 },
  { name: 'Marksman', at: 1000 },
  { name: 'Sharpshooter', at: 2000 },
  { name: 'Deadeye', at: 3500 },
  { name: 'Ghost', at: 6000 },
];

export const rankAt = (points) => RANKS.findLastIndex((rank) => points >= rank.at);
