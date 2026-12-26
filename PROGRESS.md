# Progress

## Now

Stage 2 (Shooting feel) is built and waiting for the player's test. It is done when the player enjoys just shooting. Do not start stage 3 until that feedback arrives.

## Done

**Stage 1: Foundation.** Tested by the player: everything works, steady 60 FPS on the target PC, no bugs. They plan to bring up things to improve later.

**Stage 2: Shooting feel**

- The Surveyor rifle: five shots, a bolt to work between shots, and reloading. It uses the Zsky model, repainted as worn wood, scratched metal and cloth wraps.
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

## Not confirmed yet

- How rumble, recoil and aiming feel on a real controller
- How it sounds. The automatic checks cannot listen.
- Frame rate on the target PC with the new range

## Known problems

- None found in the game so far.
- `CREDITS.md` has no license for Large Building (Kenney) or Sci Fi Crate (Dipper98), and does not list the two `.hdr` skies or the two rock textures. Most entries also need a link. Fix before those files are used in the game.
- The two `.blend.zip` files are for Blender and cannot be loaded by a browser. Before stage 3, download the same textures as JPG or as glTF.

## Next

1. Fix anything the player reports from stage 2.
2. Stage 3: planet, sunrise, terrain and outpost buildings.

## Notes for Claude Code

- Checks: `node tests/ballistics.mjs`, `node tests/stage1.mjs PART` (play, menus, devices) and `node tests/stage2.mjs PART` (scope, shooting, extras). Run them all after a change, up to three browser parts at a time.
- Gun feel is in `data/weapons.js`, targets are in `data/range.js`, graphics are in `data/graphics.js`. "100%" graphics is capped at 1080p to protect the target PC on larger screens.
- `js/world.js` is a temporary practice area. Stage 3 replaces it. Keep the shooting lane clear and list solid things in `solids` and rocks in `rocks`, so bullets can hit them.
- Targets face the firing line (the minus x direction), and hits only count from the front.
