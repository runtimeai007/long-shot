# Progress

## Now

The player tried the new guns, reloads, ranks and music. Saving works, it runs at a stable 60 FPS, ranks make sense, and the reload movements are OK. He did not like the reload sounds ("scruffy"), picked the tune Gear up, and found the music too loud. For the reloads he then turned down two sets made from small clicks, and picked "Real guns" from four samples, for all guns. That and the quieter music are in the game and wait for his test. Mission 2 comes next.

## Done

**Stage 1: Foundation.** Tested by the player: everything works, steady 60 FPS on the target PC, no bugs. They plan to bring up things to improve later.

**Stage 2: Shooting feel.** Tested by the player: it works. The new reload is OK for now, and he wants to improve it later.

- The Surveyor rifle: five shots, with gloved hands that work the bolt and swap the magazine. Opening the bolt throws out a brass case. An empty rifle needs the bolt opened first and closed last, so it reloads slower. It uses the Zsky model, repainted as worn wood, scratched metal and cloth wraps.
- Scope with four zoom levels, a reticle marked in mils, a distance reading and an adjustable zero
- Breathing: the aim wanders, holding a breath steadies it, and crouching helps
- Bullets with travel time, drop, air drag and wind drift
- Ten steel targets from 50 to 800 m: hanging, falling and sliding
- Steel rings later the farther away it is, because sound takes time to travel
- Changing wind, shown by an arrow and by windsocks on the range
- Misses are explained, such as "40 cm low, 20 cm right"
- Rumble for firing, hits and heartbeat, with a strength setting and a test button
- Sounds made by code, with one volume setting
- Short hints that teach one thing at a time

**Stage 3: The look.** Tested by the player: stable 60 FPS.

- Sunrise sky with stars, clouds, a small moon and a huge ringed planet above the range
- Hills and striped cliffs made by code, with hazy distance. Wren can walk on slopes, and bullets hit the hills.
- Outpost with three light towers, domes, a hangar, a landing pad with a beacon, solar panels, fuel tanks, a turning radar dish and lamps
- Cranes and a giant relay spire in the distance, boulders, small stones, and dust that drifts with the real wind
- The start screen says "Loading..." until the models and textures have arrived

**Stage 4: Mission 1.** Tested by the player: he liked shooting the drones and it runs at a stable 60 FPS. He hated the generic voices and the UI, and it was too easy. All three were redone. After the second test: the difficulty is good, the voices are OK, and he loves the UI.

- **UI:** he picked the "field gear" style from three pictures. Rusty metal plates, taped paper notes, needle gauges, real cartridges for ammo, rubber stamps, and Juno's notes. Far fewer words. The menus show the base with the ringed planet.
- **Voices:** Juno and the Foreman have recorded voices of their own, with a radio sound. Juno's lines were rewritten to sound more like a person.
- **Difficulty:** Easy, Normal and Hard, chosen on the mission page. Scouts dodge near misses, shoot more and come from the side and from behind. New: a timed speed round, an attack on the way to the beacon, and a two-minute defense with five waves. Five checkpoints.

What the mission has:

- Three objectives: warm up, drop the scouts, save the beacon. It ends with the beacon's beam and the first words from the Foreman.
- Scout drones that fly in, stop to scan, and break with one hit on the red eye or three on the body. They fall apart in pieces.
- An alarm timer: if it runs out, two more scouts come
- Armed scouts fire slow energy bolts. Walls stop them, and walking dodges them. Only a few may aim at the same time.
- Shield and health. The shield comes back after a few safe seconds, health at checkpoints.
- Signs show where targets and scouts are, with arrows at the edge when they are out of view

**Stage 5: Game systems.** Tried by the player. The menu music is not great. He could not judge ranks and prices, because the game never shows how to rank up. The reloads of the rifle and the Spark are only OK. He wants an assault rifle and a shotgun.

- **Saving:** points, stars, mods, best results and the last checkpoint are kept in the browser. Continue goes back to that checkpoint. New game asks before it erases anything. A damaged save is cleaned up, never a crash.
- **Menus:** Continue, New game, Missions, Workbench and Settings. The mission list shows three stars for each mission: finish it, miss nothing, beat it on hard. Mission 2 is on the list but locked, because it is not made yet.
- **Ranks:** Rookie, Spotter, Marksman, Sharpshooter, Deadeye, Ghost. Points come from missions and from the first hit on each practice plate.
- **Spark sidearm:** made from scrap, with a glowing tube, ten shots and a battery to reload. LB and RB switch guns. Two hits on a scout's eye, or six on the body.
- **Workbench:** the gun in 3D, turned with the right stick. Slots for scope (three, two bought with stars), reticle, wraps, wood and metal, and glow for the Spark. Looks unlock by rank. Try it takes the gun to the range before buying.
- **Settings:** music, effects and voices each have a slider. All buttons can be changed, except Menu.

**After stage 5: his feedback.** Tested by the player: all good, except the reload sounds and the loud music. Both are changed since.

- **Workbench saving:** he said the guns he changed were not saved. A look was only kept after pressing A, and the page did not make that clear. Now every look he has goes on and is saved as soon as it is picked, with a "Saved" stamp. Looks that need a higher rank say "Locked" and are not kept. Scopes that cost stars still need a button.
- **Menu music:** he picked Gear up, which is now the normal tune. It plays about 10 dB quieter than before, at the same slider setting. Big sky and Night watch are still in Settings, under Menu tune.
- **Ranks:** the menu shows the points to the next rank. The new Rank page shows where points come from and what each rank unlocks. The result page adds up the points, and the first points on the range explain themselves.
- **Reloads:** new hand movements for the rifle and the Spark, with fingers that open and close, and guns that get pushed by every click. The sounds are recordings of real guns being reloaded, with their own ones for each gun.
- **Pulse carbine:** the assault rifle. 30 rounds, keeps firing while the trigger is held, and overheats if held too long.
- **Scatter blaster:** the shotgun. Eight pellets, a pump, and red shells loaded one by one. Firing stops the loading. Strong up close, weak far away.
- Both new guns are only on the practice range for now, where three harmless scouts come close to shoot at. Mission 1 still has the rifle and the Spark.

## Not confirmed yet

- Whether stars and prices feel fair. He says ranking up makes sense now.
- How the new reload sounds and the quieter music feel inside the game. He has only heard samples.
- How hard each level is for a real player. Pretend players in `tests/balance.mjs`: a decent one fails Normal once or twice and needs 7 to 10 minutes. A beginner finishes Easy in about 7 minutes but cannot finish Normal. An expert fails Hard several times.
- Frame rate with many more scouts on screen, as in later missions

## Known problems

- None found in the game so far.
- `CREDITS.md` has no license for Large Building (Kenney) or Sci Fi Crate (Dipper98), and does not list the two `.hdr` skies or the `stone_01` texture. Fix before those files are used in the game.
- The game now uses the beacon, the crane, Nick Slough's crate and the `rocks_ground_02` texture. The links in `CREDITS.md` were worked out from the file names and have not been opened, and the source of the texture is not confirmed.

## Next

1. Fix the reload sounds or the music if something is still wrong in the game.
2. Then stage 6 in `PLAN.md`, starting with Mission 2, which gives out the Pulse carbine. Mission 4 gives out the Scatter blaster.

Later: the night scope (with the first night mission), choosing Wren's look and a call sign, more workbench slots, more natural voices, and the stage 1 things the player wants to bring up.

## Notes for Claude Code

- Checks: `node tests/ballistics.mjs`, `node tests/stage1.mjs PART` (play, menus, devices), `node tests/stage2.mjs PART` (scope, shooting, reload, extras), `node tests/stage3.mjs PART` (place, missing), `node tests/stage4.mjs PART` (mission, failing, robots, screens) `node tests/stage5.mjs PART` (saving, damaged, bench, sidearm, buttons) and `node tests/stage6.mjs PART` (carbine, scatter, hands, ranks). `node tests/balance.mjs LEVEL` shows how hard a level is. Run the checks after a change, up to four browser parts at a time.
- Gun feel is in `data/weapons.js`. Its `moves` list times every hand step, and the animation, sound and rumble follow it.
- Other numbers: targets are in `data/range.js`, graphics are in `data/graphics.js`. "100%" graphics is capped at 1080p to protect the target PC on larger screens.
- `js/world.js` puts the place together from `sky.js`, `terrain.js`, `outpost.js` and `scenery.js`. Colors and light are in `data/looks.js`. Keep the shooting lane clear and list solid things in `solids` and rocks in `rocks`, so bullets can hit them.
- To save work every frame: the sky is drawn last, the ground is cut into tiles, the scope draws only its circle, and shadows are drawn once. When something that casts a shadow starts to move (robots in stage 4), set `sun.shadow.needsUpdate` or give it a cheap round shadow. Scouts have no shadow for now.
- `ground.jpg` was made from the `rocks_ground_02` zip, evened out and made less colorful.
- Targets face the firing line (the minus x direction), and hits only count from the front.
- Missions are lists of steps in `data/missions.js`, explained at the top of that file and played by `js/mission.js`. Robot numbers are in `data/enemies.js`.
- `game.tick(seconds, actions)` in `js/main.js` moves the game forward without drawing. The stage 4 checks use it to play the whole mission.
- Ammo is unlimited for now: checkpoints refill the magazine, but there are no spare rounds to run out of. Mission 4's star needs that added.
- Radio recordings are made by `tools/make-voices.py`, which explains what it needs. Run it again after changing any `say` line. It needs huggingface.co and us.aws.cdn.hf.co, which the player's cloud environment now allows. A line without a recording only shows its subtitle.
- The UI sizes use rem, which follows the window height. The metal and paper pictures in `assets/ui` were made by code. Keep on-screen words short: he does not like reading.
- Levels are in `data/enemies.js` (`LEVELS`). Enemies marked `only: 'hard'` in a mission stay away on the other levels.
- The Y button (mark a target) is not built yet. It fits best with Mission 3.
- `js/arms.js` holds the guns, switches between them and puts mods on. To add a gun: numbers in `data/weapons.js`, slots in `data/mods.js`, a model that extends `GunModel` (`js/gun-model.js`), and one line in `js/arms.js`. A mission's `guns` list says which ones Wren carries.
- Hand movements are paths through a few poses (`js/motion.js`), timed by the steps in `data/weapons.js`. Every step name of a gun needs a sound: two files in `assets/guns`, listed in `js/foley.js` and mixed by `tools/make-gun-sounds.py`, which explains what it needs.
- Menu tunes are written out in `js/tunes.js`, played by `js/music.js`.
- Mods are in `data/mods.js` and ranks and points in `data/ranks.js`. `js/progress.js` saves everything. When a mission's number of steps changes, old checkpoints for it are ignored.
- The workbench is its own small 3D scene (`js/bench.js`). It borrows the gun from Wren's hands and gives it back.
- Hints use the normal button names in [brackets]. `js/buttons.js` swaps in the player's own buttons.
