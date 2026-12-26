# Progress

## Now

Stage 4 (Mission 1: First Light) is built and waiting for the player's test. Start stage 5 once he is happy with it, and ask him the three questions under "Make it his" in `PLAN.md`: What was the best moment? What was boring? What should the next gun do?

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

**Stage 4: Mission 1** (built, not tested by the player yet)

- A menu with Mission 1 and the practice range, a briefing page, and a result page with time, accuracy, longest hit and the bonus star
- Three objectives: practice shooting, disable the scouts, restart the beacon. It ends with the beacon's beam and the first words from the Foreman.
- Scout drones that fly in, stop to scan, and break with one hit on the red sensor or three on the body. They fall apart in pieces.
- An alarm timer: if it runs out, one more scout comes
- Armed scouts fire slow energy bolts. Walls stop them, and walking dodges them.
- Shield and health. The shield comes back after a few safe seconds, health at checkpoints.
- Three checkpoints. The pause menu can restart from the last one.
- Radio messages as subtitles and as a spoken voice, made by the PC's own voices. New settings: radio voice volume and subtitle size.
- Signs show where targets and scouts are, with arrows at the edge when they are out of view

## Not confirmed yet

- How hard and how fun the mission is for a real player. A pretend player in the checks finishes it in about 3 minutes. The plan asks for 10 to 15, so it may be too short.
- How the radio voice sounds. It depends on the voices installed on the PC.
- Frame rate with several scouts on screen

## Known problems

- None found in the game so far.
- `CREDITS.md` has no license for Large Building (Kenney) or Sci Fi Crate (Dipper98), and does not list the two `.hdr` skies or the `stone_01` texture. Fix before those files are used in the game.
- The game now uses the beacon, the crane, Nick Slough's crate and the `rocks_ground_02` texture. The links in `CREDITS.md` were worked out from the file names and have not been opened, and the source of the texture is not confirmed.

## Next

1. Fix what the player finds in Mission 1.
2. Stage 5: menus, saving, ranks, unlocks, the sidearm and the start of the workbench.
3. Later: improve the reload again, and the stage 1 things the player wants to bring up.

## Notes for Claude Code

- Checks: `node tests/ballistics.mjs`, `node tests/stage1.mjs PART` (play, menus, devices), `node tests/stage2.mjs PART` (scope, shooting, reload, extras), `node tests/stage3.mjs PART` (place, missing) and `node tests/stage4.mjs PART` (mission, failing, robots, screens). Run them all after a change, up to four browser parts at a time.
- Gun feel is in `data/weapons.js`. Its `moves` list times every hand step, and the animation, sound and rumble follow it.
- Other numbers: targets are in `data/range.js`, graphics are in `data/graphics.js`. "100%" graphics is capped at 1080p to protect the target PC on larger screens.
- `js/world.js` puts the place together from `sky.js`, `terrain.js`, `outpost.js` and `scenery.js`. Colors and light are in `data/looks.js`. Keep the shooting lane clear and list solid things in `solids` and rocks in `rocks`, so bullets can hit them.
- To save work every frame: the sky is drawn last, the ground is cut into tiles, the scope draws only its circle, and shadows are drawn once. When something that casts a shadow starts to move (robots in stage 4), set `sun.shadow.needsUpdate` or give it a cheap round shadow. Scouts have no shadow for now.
- `ground.jpg` was made from the `rocks_ground_02` zip, evened out and made less colorful.
- Targets face the firing line (the minus x direction), and hits only count from the front.
- Missions are lists of steps in `data/missions.js`, explained at the top of that file and played by `js/mission.js`. Robot numbers are in `data/enemies.js`.
- `game.tick(seconds, actions)` in `js/main.js` moves the game forward without drawing. The stage 4 checks use it to play the whole mission.
- Ammo is unlimited for now: checkpoints refill the magazine, but there are no spare rounds to run out of. Mission 4's star needs that added.
- The radio only uses voices stored on the PC, so no text is sent to other companies.
- The Y button (mark a target) is not built yet. It fits best with Mission 3.
