# Progress

## Now

Stage 1 (Foundation) is built and waiting for the player's test with a real Xbox controller. Do not start stage 2 until that feedback arrives.

## Done

- Start screen, which says whether a controller has been found
- Xbox controller input with a dead zone, plus mouse and keyboard as a backup
- First-person camera: walk, look, sprint, jump and crouch
- Small test area made of simple shapes
- Controller test screen for every button, trigger and stick direction
- FPS counter, and Low, Medium and High graphics
- Settings saved in the browser: graphics, FPS counter, stick speed, mouse speed, dead zone, inverted aim
- The game pauses if the controller is unplugged or the player switches windows
- Three.js 0.188.0 is stored in `vendor/three`, so the game loads nothing from other websites

## Not confirmed yet

- Feel with a real controller. Automatic checks use a pretend one.
- Frame rate on the target PC. The computer that ran the checks has no graphics card, so its FPS numbers mean nothing.
- GitHub Pages publishing

## Known problems

- None found in the game so far.
- `CREDITS.md` has no license for Large Building (Kenney) or Sci Fi Crate (Dipper98), and does not list the two `.hdr` skies or the two rock textures. Fix before those files are used in the game.
- The two `.blend.zip` files are for Blender and cannot be loaded by a browser. Before stage 3, download the same textures as JPG or as glTF.

## Next

1. Fix anything the player reports from stage 1.
2. Stage 2: scope, breathing, recoil, rumble (with a strength setting and test button), bullet drop, wind and steel targets.

## Notes for Claude Code

- Checks: `node tests/stage1.mjs PART`, where PART is `play`, `menus` or `devices`. Run all three, at the same time if possible.
- Graphics numbers are in `data/graphics.js`. "100%" is capped at 1080p to protect the target PC on larger screens.
- `js/world.js` is a temporary test area. Stage 3 replaces it.
