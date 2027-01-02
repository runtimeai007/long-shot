# Progress

## Now

Missions 1 to 4 are tested and merged. **Mission 5, Night Shift, is complete from start to end.** He tested everything up to the water on 2026-12-29: "so beautiful, it was perfect, everything was fixed" (speed, black ring, roof). He also likes the music of the ending, and it runs at a steady 60 FPS. Only Wren's voice was "a little robotic", so it was made again, and he picked it from three samples. All of that is merged.

**Mission 6, Cold Signal, has started.** He tested step 1 and the new models in Mission 5: "everything is good but snow is too loud". The snow steps are now much quieter. **Step 2 (the rail cannon and the other two antennas) is built and waits for his test.** After that comes step 3: the avalanche and the sled.

`wren.html` (her moves) and `leap.html` (test pictures) are only for building. He does not need them.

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

He accepted the reload sounds and the music. The only thing he still disliked was the shot of the Spark.

**Stage 6, Mission 2: Lifeline.** Tested by the player: fun, hard even on Normal (and that is OK, so leave it), stable 60 FPS. The carbine was bad to shoot, but he likes its sound and look.

- **Place:** Rust Canyon on a golden afternoon, with its own map. Wren walks along a ledge above the road, then down to the bridge.
- **Story:** three friendly haulers, Biscuit, Waffles and Gus, bring air and batteries. Three objectives: reach the cliff, guard the convoy, open the bridge.
- **Pulse carbine:** found in a crate at the start. After that it can be used in this mission.
- **Moving targets:** scouts fly along with the driving convoy, so shots must go ahead of them.
- **Rollers:** a new enemy. Rolling bombs that chase the convoy or Wren. One hit blows them up, and a blast sets off everything close to it.
- **The bridge:** four locks to shoot off, two of them swinging. Then Wren starts the winch and holds the place until the bridge is down.
- **Finale:** a giant roller with its own health bar.
- **Bonus star:** keep the convoy above 70%. The plan said undamaged, but even an expert pretend player could not do that.
- Seven checkpoints, all three levels, and 30 new radio lines.
- **Spark shot:** recordings of a real pistol, three versions that take turns.

**After stage 6: his feedback.** Tested by the player: the carbine is way better, nothing is wrong with the hands, Mission 2 is still hard enough, and it runs at a steady 60 FPS.

- **Carbine, how it shoots:** it used to need nine hits on a scout, which darted away from every bullet, and the kick and the bright flash hid the target. Now five hits (two on the eye) break a scout, hits hold it in place, bullets fly twice as fast, there is far less kick and spread, and it fires nearly a full magazine before it gets too hot. A pretend player with a slow, shaky hand needs about one second for a scout at 60 m. Before it was over 20.
- **Aim help:** with a controller and the carbine, the view turns slower on a robot and follows it a little. It can be turned off in Settings. It does not aim by itself.
- **Hit mark:** a small cross shows every hit, orange when something breaks.
- **Hands:** real hand shapes with bones in every finger, in worn leather gloves and a jacket sleeve with folds. The fingers close around each gun, magazine and shell, and the wrist bends.

**Stage 7, Mission 3: Quiet Climb.** Tested by the player: the sounds are OK, but it was far too easy, the end most of all, and he saw a black ring around the walkers.

- **Place:** Needle Mountain at dusk. A path winds up past boulders, a relay yard, a high ledge and a camp to the old radio tower on top.
- **Sneaking:** crouching is silent and harder to see. Rocks hide Wren, fences do not. Juno's sock on the rifle makes it quiet, all other guns are loud. A shot into the ground lures a guard away.
- **Walkers:** the new enemy. An eye above a walker fills up while it notices her, then turns red. Weak spots: two batteries on its back, and the eye. If one keeps hunting for a while, it calls two scouts.
- **Mark:** Y marks the robot she looks at, so it stays visible behind rocks. F on the keyboard. Buttons he changed before stay as they are.
- **Longbow:** the new gun, from a long case on the ledge. Three rounds, up to 30x zoom, one hit breaks a walker, but slow and loud. Three lookouts stand 220 to 390 m away. It is on the range and the workbench too.
- **Finale:** the tower wakes up, and walkers climb up the sides while it gathers power for 95 seconds. No more sneaking.
- **Story:** a small robot called Pip answers from the old mine, which leads to Mission 4.
- **Bonus star:** never get spotted (the finale does not count). Six checkpoints, all three levels, 22 new radio lines.

**After stage 7: his feedback.** Fixed on 2026-12-28 and tested again by the player: hard enough now (so leave it), and the black ring is gone.

- **Why it was easy:** walkers aimed at where Wren was, so all shots missed when she kept moving. Every hit also stopped their shot, so the carbine kept them quiet. And they stood still.
- **Walkers now:** they aim ahead, step to the side between shots, and call others close by. Only the eye spoils a shot. Each battery takes one rifle shot, and after the first one there are about two seconds for the second, or it knows where she is. From the front it takes 11 rifle hits, or four in the eye. Easy has one battery.
- **Lookouts** shoot back when they are awake. That does not cost the star.
- **Finale:** more climbers from six sides. Some shoot at the tower until Wren hits them.
- One more guard at each place, except on Easy.
- **Black ring:** the far edge of a walker's light gave broken numbers (a negative number in `pow`), which some graphics cards draw as black. It never showed on the test computer, but he says it is gone.

**Models for Mission 4.** Made on 2026-12-28 and now used in Mission 4. He has not said what he thinks of them.

- **Buggy:** beat-up, with four separate wheels, roof lamps and two seats. It has no gun on the roof: that bonus was left out.
- **Chaser:** the robot motorbike, his pick. The bike is the robot, with no rider and no weapon.
- **Pip:** small and friendly, looks around, waves and walks. His colors can change for his friends.
- **Mine:** the entrance, a water pump with pipes, a giant drill, a cart with rails, two barrels, a beam, a roof support, a lantern and a work light.

**Stage 8: clearer missions, and Mission 4 (Dust Wall).** Built on 2026-12-28. Tested on 2026-12-28: the last part of Mission 4 was impossible. That was fixed, and then it was "way better".

- **Starts:** every mission begins with a short camera flight over the place, its name in big letters, and Juno saying where Wren is and why. A skips it.
- **Endings:** the last page names the next place and has a Next mission button. The mission page has a small map.
- **Chase:** Wren drives Juno's buggy to the mine. Left stick steers, right stick aims the gun on the roof, right trigger fires, A boosts. Bikes ram, shoot or drop mines. Shoot them, or bump them into rocks. At the end is a jump over a broken bridge.
- **Mine:** on foot in the dust. Robot bikes circle and charge: step aside and they hit a wall. Find Pip and three friends (each one patches Wren up), shoot three valves across the valley in strong wind, and start two pumps.
- **Escape:** back to the buggy with everybody, with the storm right behind.
- **Scatter blaster:** the new gun, from a long crate.
- **Limited rounds:** 20 for the Surveyor, 45 for the Spark, 18 for the Scatter. Four ammo boxes fill them up. Bonus star: open none.
- 55 steps, twelve checkpoints, three levels, new radio lines for all four missions, all sounds made by code.

**After stage 8: the end of Mission 4 was impossible.** Reported on 2026-12-28 by the user and the player, on Normal. They did not say which moment, so the whole escape was made fair.

- **Bug:** hitting a rock head-on could leave the buggy stuck on it (in a third of the test crashes) while the storm and the bikes caught up. It now slides around, and one crash costs 30 at most. A rock in the middle of the escape road moved to the side.
- **Bikes** never gave up, so up to seven piled up. Now at most two (Easy), three (Normal) or five (Hard) at once.
- **Two new checkpoints** on the way, each with a repaired buggy. Before, one mistake meant the whole escape again.
- The storm is a bit slower and its stones hurt less. The ramp on the way out works without boost.
- A save at the escape from before this change still works (`grown` in `data/missions.js`).

**Step 3 of The Leap: Mission 5, Night Shift, up to the roof.** Built on 2026-12-29. Tested on 2026-12-29 together with the roof: "perfect".

- **No models came** in `assets/mission5`, so the whole factory is made in code. Models can replace parts later.
- **Outside:** on a hill at night. Shoot out four lamps and three cameras, sneak through the dark to a side door. A new gauge shows how well the robots can see Wren.
- **The hall:** belts, robot arms, machines, stairs and walkways. Find the case with the Arc launcher.
- **Lights out:** three power boxes. After that, robots only see what is in their own light, and Wren has night vision (click the right stick, or N).
- **The plans:** in the control room Pip copies for 70 seconds while belts bring robots. Two red switches stop the belts for a while. Some robots take the stairs. Copying stops while a robot is in the room or Wren is outside it.
- **Way out:** a platform rides through presses and low bars (duck), and then up a shaft to the roof. Three doors stay locked until the robots there are broken.
- **Shield unit:** bullets do nothing from the front. Get behind it, wait until it lowers the shield to shoot, or use the Arc launcher.
- **Arc launcher:** stuns every robot close to the hit, drops shields, blinds cameras. Three shots, and it loads itself. Also on the practice range and the workbench.
- **Star:** no alarm before the plans. 47 steps, seven checkpoints, never endless robots.

**Step 4 of The Leap: roof run, jump and fall.** Built and merged on 2026-12-29.

- **The way there:** just below the roof it gets dark for a moment, and the lift opens on the real roof, 180 m up.
- **Roof run:** 155 m to the edge. Blue lamps show the way. Pipes to jump over, air ducts to duck under, walls to go around, jets of fire that go on and off. The Foreman blows up his roof behind Wren, and the explosions catch her when she is too slow. Walkers and scouts come from the sides, and never endlessly.
- **The edge:** the camera leaves her eyes and moves behind her without a cut. She runs, slides to a stop and looks down. Then: press A.
- **The jump:** 14.4 seconds. Leap, backflip, long fall as in picture 2b, turn, dive, splash. One camera move. Robots run to the edge and look down. Wren is always at least a fifth of the picture high.
- The first time it can only be paused. After the mission is done once, holding A skips it.
- Two new checkpoints: in the lift on the roof, and before the edge. Five new radio lines.
- Fixed on the way: robots that were in the factory and then in another place lost the light of the lamps when they came back.

**The scarf and the music of the jump.** Built on 2026-12-29 after his first look. Tested the same day: the jump music is good.

- **Scarf:** it was torn along once per picture while she fell, so it shook, and worse at 60 FPS than at 144. Now it moves with her in small even steps, the wind changes softly, and it has a top speed.
- **Music:** our own tune in three parts, no copy of the song. Fast drums and strings from the first explosion on the roof, almost nothing at the edge (it waits for him), then a climb, a moment of nothing, and the drop exactly when she starts the flip. It stops 1.5 seconds before the water: silence, two heartbeats, splash.
- It follows the Music slider, stops in a pause, goes on from the same spot, and gets quieter when somebody talks. The wind is quieter under it. Pip's line in the air comes 2 seconds later, after the big hit.

**Step 5 of The Leap: the water.** Built on 2026-12-29. Tested by the player: it feels good, and so does the jump music.

- After the splash the picture goes under too. Foam closes over it, big bubbles rise, and Wren sinks to almost ten meters. It is silent: only a deep hum and three heartbeats.
- She lifts her head and sees the furnace glow through the waves. Then she swims up, breaks through the surface with one hand first, takes a loud breath, and treads water in front of the whole factory. Drops run down the picture.
- About 17 seconds from the splash until it goes dark, and only then Mission Complete. The first time it can only be paused, later holding A skips it.
- Under water is a scene of its own. Foam hides the change, so it looks like one camera move. She comes up farther out than she went in, so that the whole factory fits in the picture.

**After step 5: his feedback.** Changed on 2026-12-29. Tested by the player: perfect, everything was fixed.

- **Speed:** the roof and the fall now cost about 40% less to draw, coming out of the water about a third less, and under water about an eighth less. That was measured on the test computer, not on his. The walls of the factory are only painted where they can be seen, use a cheaper reflection, and skip lamps that do not reach them. Nothing is painted behind the black bars. The mirror picture in the sea is a bit smaller.
- **Safety net:** when Low or Medium still drops below 57 FPS on the roof or in the scene, the picture gets a few pixels smaller, step by step (`keepUp` in `js/graphics.js`). High never does that.
- **Black ring:** the top edge of the fire gave broken numbers (a negative number in `pow`), the same mistake as with the walkers in Mission 3. It never showed on the test computer. Any broken pixel is now also caught at the end, in `js/graphics.js`.
- **Roof, easier:** a new checkpoint halfway, at the last corner. The explosions start farther behind and come a bit slower on Normal. Fire jets warn earlier, pause longer and hurt less. One scout fewer on Normal. Robot bolts hurt as before on Normal, and a bit more on Hard.

**Step 6 of The Leap: the ending.** Built on 2026-12-29. Tested the same day: he likes the music, steady 60 FPS, but Wren's voice was a little robotic.

- Wren catches her breath. Pip: "You... made it." Wren: "Got the plans, didn't I?" Then the camera flies back and up, without a cut, until the whole factory is in the picture. Two searchlights look for her on the sea and do not find her. She is only a small blue light. It fades to black, and then comes Mission Complete. It is 17 seconds longer than before.
- Wren has a voice now, for the first time. It is lower and calmer than Juno's, and without the radio sound, because we are right next to her. Her subtitles are light blue.
- New music, `assets/music/end.mp3`: the melody of the jump, slow and in major. It is quiet while they talk and gets big when the camera leaves.
- The first time it cannot be skipped. Later, holding A skips it.
- Fixed along the way: the sea was one huge square, and close to the camera its height was wrong by about 10 cm, so the waterline on Wren moved up and down.

**Step 7 of The Leap: polish.** Done on 2026-12-29. Not tested by the player yet.

- Wren has a new voice, with more feeling and without echo. `tools/make-wren-voice.py` makes it.
- Every check of all stages was run, and pretend players finished Missions 1 to 5 on Normal, three times each.
- Fixed: the title of a place stayed on the screen during the jump if he jumped right after "Continue". An old mission no longer goes on while the next place is being made.
- Going through all five missions twice in a row does not fill up the memory of the graphics card.

**Mission 6, step 2: rail cannon and the other two antennas.** Built on 2027-01-02. Not tested by the player yet.

- After the first attack a new gun comes down by parachute: the rail cannon. Hold the trigger until the ring is orange, then let go. It shoots through shields, steel and several robots in a row, needs no ammo, and reaches about 900 meters.
- The second antenna (850 meters) has steel plates over its weak spots. Only the cannon gets through. Then Shield units attack the camp from all sides, in two halves with a checkpoint between them.
- The third antenna (1,200 meters) is too far for the cannon. It needs the Longbow, in wind from the side. The bullet flies for 1.4 seconds.
- The bonus star is now "No misses on the last antenna". It was for the first one before.
- Holding the D-pad up or down in the scope now keeps changing the zero, in every mission.
- Robots below the camp could get stuck out of sight. Now they climb up.
- The mission still ends before its end: the mountain growls, and step 3 starts there.

**Mission 6, step 1: valley, camp and first antenna.** Built on 2026-12-30. Tested: "everything is good but snow is too loud". The steps were made about three times quieter.

- A snowy valley at night with northern lights, frozen lakes, pines, and three antennas that can all be seen from the camp: about 500, 850 and 1,200 meters away.
- Wren walks up to the ridge, puts up the tent, lights the heater, and rests her rifle on the crates. There the rifle hardly sways.
- The first antenna has three orange weak spots. One sits on the dish and swings with it. When all are broken, the whole antenna falls into the snow. Scouts come after the first and the second hit.
- Then the robots come to the camp: 14 walkers on Normal, in two halves with a checkpoint between them. They can be seen from 230 down to about 150 meters, then the ridge hides them until they are close.
- Snow steps are real recordings.

**New models in Mission 5.** Done on 2026-12-30. Tested along with step 1: good.

- The door, belts, half-built robots, robot arms, desks, power boxes, cameras, lamps in the hall and the Shield unit are now the models from `assets/mission5`.
- The Shield unit works a little differently: there is no slit any more. To shoot, it lowers its shield, and then its eye is free above it.
- The power boxes are hit at the glowing coil on top.
- The walkway and stairs models are not used. They are 3 meters high, and the walkways in the hall are 5.

## Not confirmed yet

- Mission 6, step 2: how the rail cannon feels and sounds (made by code), how hard the last antenna is, if the snow steps are quiet enough, and the speed on his computer.
- Mission 6 by pretend players: a beginner fails Easy once, a decent one Normal zero to three times, an expert Hard zero to two times, always while holding the camp. 5 to 10 minutes. They know how to aim in the wind, so the last antenna can be harder for a real player.
- Mission 5 with the new models: as hard as before for pretend players. More triangles than before (about 150,000 instead of 95,000 in the hall), but fewer things to draw.

- The roof by pretend players, from the lift to the edge, six runs each: on Normal a decent one always gets through (before: six of ten) and a beginner five times. On Hard an expert five times.
- Mission 5: everything about how it feels, if it is too dark on his screen, all new sounds (made by code), and the speed on his computer.
- Mission 5 by pretend players: a beginner finishes Easy without failing, a decent one Normal with zero to three fails, an expert Hard with zero to two. A decent one fails Hard three times or more. 6 to 11 minutes. They know the way, so a real player needs longer.

- If the escape is too easy now. The user only said it is way better.

- Everything in stage 8: how driving feels, the sounds, the speed on his computer in the storm, and if the starts are clear now.
- Mission 4 by pretend players: a beginner finishes Easy with zero or one fail, an expert Normal with zero or one and Hard with up to three. A decent one fails Normal 4 to 11 times. 8 to 16 minutes.

- The Mission 4 models: if he likes them.
- Whether stars and prices feel fair. He says ranking up makes sense now.
- How hard each level is for a real player. Pretend players in `tests/balance.mjs`, Mission 1: a decent one fails Normal once or twice and needs 7 to 10 minutes. Mission 2, with the better carbine: a beginner now finishes Normal after zero to two fails (it was much harder before), and a decent one does not fail on Normal. Hard was not measured again. Mission 3 after the changes: an expert finishes Normal with zero or one fail and Hard with one or two. A decent one often fails Normal. A beginner finishes Easy.

## Known problems

- On 2026-12-30 the update of the game page got stuck at GitHub for more than 50 minutes after a merge. It could not be restarted. If a merge does not show up in the game, look at "pages build and deployment" under Actions on GitHub.
- None found in the game so far.
- `CREDITS.md` has no license for Large Building (Kenney) or Sci Fi Crate (Dipper98), and does not list the two `.hdr` skies or the `stone_01` texture. Fix before those files are used in the game.
- The game now uses the beacon, the crane, Nick Slough's crate and the `rocks_ground_02` texture. The links in `CREDITS.md` were worked out from the file names and have not been opened, and the source of the texture is not confirmed.

## Next

**The Leap (end of Mission 5).** Approved on 28 December 2026. He approves each step before the next one starts.

- **Steps:** 1 test pictures (done, he picked fall 2b), 2 finish Wren (done, with a backflip), 3 Mission 5 up to the roof (merged), 4 roof run, jump and fall (merged; scarf and music redone and merged), 5 water (merged, he likes it), 6 ending with music and voices (merged), 7 polish (done, waiting for him).
- **What happens:** Wren runs over the roof (he plays), stops at the edge, press A, jump, backflip, long fall, silence, splash, swim up, come up in front of the factory. Pip: "You made it." Wren: "Got the plans, didn't I?" Fade to black, and only then Mission Complete.
- **Rules:** one camera move without visible cuts from the jump until she comes up. Orange is danger, blue is free. The roof is 180 m high. The robots stop at the edge and look down. Her path is calculated, not physics.
- The first time it can be paused but not skipped. Later, holding A skips it. Checkpoints are before the roof and at the edge.
- **For PC only**, not for a Chromebook: 1080p and 60 FPS on Medium on the target PC. High may look better, Low must still work.

**Mission 6, Cold Signal.** He tests after each step.

- **Story:** the stolen plans show that the Foreman controls his robots through three antennas in a snowy valley. Wren has to knock out all of them.
- **Step 1, done:** the valley, the camp and the first antenna.
- **Step 2, done:** the second antenna at about 850 m, guarded by Shield units, with a new gun: the rail cannon (hold to charge, shoots through shields). The third one at 1,200 m, where the wind matters and the bullet flies for more than a second. Never missing it gives a star.
- **Step 3:** the last antenna falls, the mountain comes down, and Wren races down on a sled. He steers it himself.
- **Step 4:** a white-out and one smart robot, the Hunter. It shoots at the place she last fired from and then moves. Then the ending and the voices. The Hunter has sent the Foreman all it learned about Wren, and that leads to Mission 7.
- A checkpoint before every big part. Normal is hard, but fair.
- The models and sounds for steps 3 and 4 are in `assets/mission6`: sled, Hunter and avalanche.

Later: choosing Wren's look and a call sign, more workbench slots, more natural voices, and the stage 1 things the player wants to bring up.

## Notes for Claude Code

- Checks: `node tests/ballistics.mjs`, `node tests/stage1.mjs PART` (play, menus, devices), `node tests/stage2.mjs PART` (scope, shooting, reload, extras), `node tests/stage3.mjs PART` (place, missing), `node tests/stage4.mjs PART` (mission, failing, robots, screens) `node tests/stage5.mjs PART` (saving, damaged, bench, sidearm, buttons) `node tests/stage6.mjs PART` (carbine, scatter, hands, ranks) `node tests/stage7.mjs PART` (place, robots, mission, coming-back) `node tests/stage8.mjs PART` (place, walkers, alarm, longbow, mission, coming-back) and `node tests/stage9.mjs PART` (starts, place, driving, bikes, yard, mission, coming-back). `node tests/stage10.mjs PART` (low, medium, high) checks The Leap's pictures, `node tests/stage11.mjs PART` (moves, routine) checks Wren's moves, `node tests/stage12.mjs PART` (place, dark, arc, shields, robots, ride, mission, coming-back) checks Mission 5, `node tests/stage13.mjs PART` (place, run, edge, fall, scarf, music, water, end, looks) checks its roof and the jump, `node tests/stage14.mjs PART` (place, camp, antenna, cannon, far, mission, coming-back) checks Mission 6. `node tests/balance.mjs LEVEL MISSION SKILL ROUND` shows how hard a mission is. Run the checks after a change, up to four browser parts at a time.
- Gun feel is in `data/weapons.js`. Its `moves` list times every hand step, and the animation, sound and rumble follow it.
- Other numbers: targets are in `data/range.js`, graphics are in `data/graphics.js`. "100%" graphics is capped at 1080p to protect the target PC on larger screens.
- `js/world.js` puts the place together from `sky.js`, `terrain.js`, `outpost.js` and `scenery.js`. Colors and light are in `data/looks.js`. Keep the shooting lane clear and list solid things in `solids` and rocks in `rocks`, so bullets can hit them.
- To save work every frame: the sky is drawn last, the ground is cut into tiles, the scope draws only its circle, and shadows are drawn once. When something that casts a shadow starts to move (robots in stage 4), set `sun.shadow.needsUpdate` or give it a cheap round shadow. Scouts have no shadow for now.
- `ground.jpg` was made from the `rocks_ground_02` zip, evened out and made less colorful.
- Targets face the firing line (the minus x direction), and hits only count from the front.
- Missions are lists of steps in `data/missions.js`, explained at the top of that file and played by `js/mission.js`. Robot numbers are in `data/enemies.js`.
- `game.tick(seconds, actions)` in `js/main.js` moves the game forward without drawing. The stage 4 checks use it to play the whole mission.
- Ammo is unlimited, except in a mission with `spare` (Mission 4): how many extra rounds each gun gets. Guns that are not listed never run out.
- Radio recordings are made by `tools/make-voices.py`, which explains what it needs. Run it again after changing any `say` line, with `new` at the end to record only the missing ones. It needs huggingface.co and us.aws.cdn.hf.co, which the player's cloud environment now allows. A line without a recording only shows its subtitle.
- The UI sizes use rem, which follows the window height. The metal and paper pictures in `assets/ui` were made by code. Keep on-screen words short: he does not like reading.
- Levels are in `data/enemies.js` (`LEVELS`). Enemies marked `only: 'hard'` in a mission stay away on the other levels.
- Mission 3: the path and places are in `data/mountain.js`, drawn by `js/mountain.js`. Walkers are in `js/walkers.js`, what they hear and the alarm in `js/stealth.js`, their numbers in `data/enemies.js` (`walker`, `NOISE`). Things marked `soft` in `solids`, like fences, stop Wren but not bullets or eyes.
- A mission with `quiet: true` puts the sock on the rifle. `patrols` lists its walkers, and a step's `set` says which of them are there after a checkpoint.
- The Longbow uses the Surveyor's reload recordings, played slower.
- `js/arms.js` holds the guns, switches between them and puts mods on. To add a gun: numbers in `data/weapons.js`, slots in `data/mods.js`, a model that extends `GunModel` (`js/gun-model.js`), and one line in `js/arms.js`. A mission's `guns` list says which ones Wren carries.
- Hand movements are paths through a few poses (`js/motion.js`), timed by the steps in `data/weapons.js`. Every step name of a gun needs a sound: two files in `assets/guns`, listed in `js/foley.js` and mixed by `tools/make-gun-sounds.py`, which explains what it needs.
- Hands: `tools/make-glove.py` makes the glove and sleeve in `assets/hands` from a bare 3D hand. `node tools/fit-hands.mjs GUN PICTURE.png` closes the fingers around a gun and writes `data/grips.js`. Run it after changing a gun's shape or a pose with a hold name. "press" says how far to move that palm (use its "at").
- Aim help is in `js/aim-help.js`, with its numbers in `data/weapons.js`.
- Menu tunes are written out in `js/tunes.js`, played by `js/music.js`.
- Mods are in `data/mods.js` and ranks and points in `data/ranks.js`. `js/progress.js` saves everything. When a mission's number of steps changes, old checkpoints for it are ignored.
- The workbench is its own small 3D scene (`js/bench.js`). It borrows the gun from Wren's hands and gives it back.
- Hints use the normal button names in [brackets]. `js/buttons.js` swaps in the player's own buttons.
- Places are in `js/world.js`. Each has its own scene, and `world.stage` (Wren, robots, bullets) moves along to the place she is in. The canyon's numbers are in `data/canyon.js`.
- The Mission 3 models are in `assets/mission3`, in meters, standing at height 0 with their front toward +z. All of them together are about 13,000 triangles. `node tests/models.mjs models SHOTS` checks them and takes pictures of them at the outpost.
- In `walker.glb`, move the walker 1 m for each Walk cycle (1.2 seconds, so 0.83 m/s), or its feet slide. To go faster, speed up the animation by the same amount. Parts to use by name: `head`, `eye`, `power_left`, `power_right`. Copy it with `SkeletonUtils.clone` or `clone()`; it has no bones, only parts that turn.
- A fence section is 3 m long and starts at its post, so put the next one 3 m further and end with `fence-post.glb`. The dead trees have roots that go up to 0.25 m into the ground.
- These models come from the player's 3D Builds design "Mission 3 set" and are turned into game files by `tools/make-mission3-models.mjs`, which explains what it needs.
- The Mission 4 models are in `assets/mission4`, in meters, standing at height 0 with their front toward +z. One of each is about 48,000 triangles, a third of that the buggy. `node tests/models.mjs mission4 SHOTS` checks them and takes pictures of them at the outpost. They come from the 3D Builds design "Mission 4 set" and are turned into game files by `tools/make-mission4-models.mjs`.
- `buggy.glb`: turn `steer_left` and `steer_right` about y (27 degrees at most, plus is left), and roll `wheel_front_left`, `wheel_front_right`, `wheel_rear_left` and `wheel_rear_right` about x (plus is forward). `steering_wheel` turns with `rotation.y` too. `driver_eye` and `pip_seat` are empty places for the camera and Pip. The wheel size is in `userData`.
- `robot-bike.glb`: `steer` turns the fork, the head and `wheel_front` about the leaning neck, with `rotation.y` (30 degrees at most). `wheel_front` already stands turned a little about x, so roll it by adding to `rotation.x`. `wheel_rear`, `head` and `eyes` have names too.
- `pip.glb`: clips Idle, Wave and Walk. For a friend, copy the materials named `body_color`, `scarf_color` and `eye_color` and change their color (`emissive` for the eyes).
- `tunnel.glb` is an entrance with a dark wall at the back. Hide `dark_wall` to build a tunnel behind it. A `rails` section is 3 m long, and the cart stands 0.17 m up, on top of the rails. `water-pump.glb` has a Run clip and a red material `status_light`, `giant-drill.glb` has a Drill clip.
- The Mission 5 and 6 models are in `assets/mission5` (factory) and `assets/mission6` (snow), in meters, standing at height 0 with their front toward +z. One of each is about 23,000 triangles and 2 MB. `node tests/models.mjs mission5 SHOTS` and `mission6 SHOTS` check them and take pictures of them at the outpost. They come from the 3D Builds design "Mission 5 and 6 set" and are turned into game files by `tools/make-mission5-6-models.mjs`. It shares `tools/model-kit.mjs` with the Mission 4 tool.
- `shield-unit.glb`: the Walk clip fits 0.74 m for each cycle of 1.3 seconds (0.57 m/s, `walkSpeed` in `userData`), or his feet slide. To go faster, speed up the clip by the same amount. Named parts: `shield`, `head`, `eye`, `power_pack` (the weak spot), `arm_left` (holds the shield), `arm_right`, and `thigh_`, `shin_`, `foot_` with `left` or `right`. Keep `arm_right` within 5 degrees in the walk, or it can touch the shield.
- `hunter.glb` has no clip yet, only parts that turn: `head` and `eye`, `arm_`, `thigh_`, `shin_`, `foot_` with `left` or `right`. Turn legs and arms with `rotation.x` (plus swings back) and the head with `rotation.y`.
- `robot-arm.glb`: `turret` turns about y, `arm_lower` about x (40 degrees at most, plus leans forward), `arm_upper` about x (-35 to 25, plus is down), `claw` about y. `finger_left` and `finger_right` slide along x, up to 0.06 m toward each other.
- `conveyor.glb` and `walkway.glb` are 4 m long along x and fit end to end. The belt has a bar every 0.5 m: slide `belt` along x by up to 0.5 m and jump back, and nobody sees the jump. At the end of a line it sticks out by that much. Half-built robots (`half-robot.glb`) stand on it at 0.8 m. `stairs.glb` starts with its top at x = 0 and goes down toward +x, so put it 2 m from the middle of the last walkway. The floor of both is at 3 m.
- `factory-door.glb`: slide `door_left` toward -x and `door_right` toward +x, 2.35 m each. `security-camera.glb` and `factory-lamp.glb` hang: their 0 is the wall behind the camera and the ceiling above the lamp. Turn the camera's `head` about y, 55 degrees at most.
- Glowing parts have their own material, so it can be made darker when it is shot: `coil` and `status_light` (power box), `lens`, `lamp`, `eye` (Hunter), `glow_rings`, `headlight`. Copy the material first, because clones share it.
- `sled.glb`: `steering`, `ski_left` and `ski_right` turn with `rotation.y` (30 degrees at most, plus is left). `driver_eye` is an empty place for the camera. `antenna-tower.glb`: turn `dish` about y. `rail-cannon.glb` is a make-believe prop: `cannon` can be taken off its `trestles`.
- When all checks run at once, some stop because the computer is too busy. Look for "all checks passed" in every one, and run the others again with more time.
- Wren's lines are recorded by `tools/make-wren-voice.py`, the others by `tools/make-voices.py`.
- A new mission is a list of steps in `data/missions.js`. The kinds of steps are explained at the top of that file. After changing a radio line, run `tools/make-voices.py`.
- Mission 4: places and driving numbers are in `data/mine.js`, drawn by `js/mine.js`. The buggy is `js/buggy.js`, Wren at the wheel `js/driving.js`, the bikes `js/chasers.js` (`chase` on the road, `hunt` in the yard), the sandstorm `js/storm.js`. Bike numbers are in `data/enemies.js` (`chaser`).
- The road is 3 km long. It is built in pieces, and what is far away is hidden, to stay under 300,000 triangles.
- A mission's `intro` has the place, a note, two lines and the camera flight (`js/intro.js`). `game.startMission(data, level, saved, true)` plays it; without `true` it is skipped, as in most checks.
- Do not start Wren exactly on a line of the ground grid while she looks straight ahead: on the test computer the ground lost its texture there.
- When a pretend player does badly, first check that it can play that part at all. It once held its fire while bikes ran it over.
- A pretend driver that steers perfectly while it looks back hides problems. Real people cannot see the road while they aim behind them.
- The Leap: pictures, cameras, light and Wren's poses are in `data/leap.js`. `js/leap.js` puts the stage together from `factory.js`, `water.js`, `mist.js`, `wren.js` and `deep.js` (under water, its own scene). `leap.html` shows it. In the game, `js/roof.js` turns the stage into a place to play in, and `js/jump.js` runs the jump and its camera. All numbers for both are in `data/roof.js`: the way, what stands on it, the fire, the path of the fall, the camera and the lamps. `js/dive.js` runs the part in the water, with its numbers in `data/sea.js`. The music is played by `js/score.js` and made by `tools/make-leap-music.py`; when the times in `data/roof.js` change, make it again (`HIT` in the tool is the start of the flip, `SILENT_AT` the end of the music).
- A mission can use more places (`more` in `data/missions.js`). They are made while the mission loads. The steps `curtain` and `move` go from one to the next.
- Wren's moves are in `data/wren-moves.js`: a few poses with times for each move. `js/wren-moves.js` fills in between them, keeps her feet on the ground and blends one move into the next. A move only depends on the time, so any moment can be looked at again. `wren.html` shows them.
- Wren's outside model is `assets/wren/wren.glb`, made by `tools/make-wren.py`, which explains what it needs. Her scarf and coat tails are cloth in `js/wren.js`, not part of the file.
- `js/sky.js` and `js/atmosphere.js` have a few extra settings for The Leap. Without them the older places look the same as before.
- Mission 5: the places are in `data/plant.js` and built by `js/plant.js`. Lamps, cameras, power boxes, switches and the painted light map are in `js/lamps.js`. Night vision, the light gauge and the Arc launcher's lightning are in `js/night.js`. Its tougher robots are in `data/missions.js` (`walkers`).
- In the factory use `world.floorAt(x, z, y)` instead of `groundAt`, because there are floors above each other. `walkers.route()` finds the way around machines.
- The pretend player in `tests/player.mjs` finds its way through the factory by itself.
- Mission 6 sounds: `avalanche-far.ogg` and `avalanche-near.ogg` can repeat without a gap, so the game can turn them up as the snow comes closer. `avalanche-crack.ogg` is the start. No free recording of a real snow avalanche was found, so it is ice that breaks off a glacier plus old recordings of an avalanche or rockslide. Made by `tools/make-snow-sounds.py`.
- Snow ground: use `assets/mission6/snow.jpg` and `snow_normal.jpg` in place of `ground.jpg` and `ground_normal.jpg`, with a `dirt` of about `[3.2, 3.3, 3.5]` in `data/looks.js`. The picture is gray on purpose, because `js/terrain.js` makes it brighter. Tried at the outpost, it looks like snow. Made by `tools/make-snow-texture.py`.
- Mission 6: numbers of the valley are in `data/valley.js`, built by `js/valley.js`. `fetchModel`, `oneShape` and `rows` in `js/pieces.js` load a model, join its colors into one shape and draw it many times. New step words (`builds`, `rest`, `falls`, `hold`, and `left` in a wave) are explained at the top of `data/missions.js`.
