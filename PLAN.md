# Long Shot: Ghost Range Build Plan

## Read this first, Claude Code

This is the full plan for the game. The person working with you is a beginner programmer.

- Read the whole plan before writing any code.
- Build one stage at a time, starting with stage 1, and wait for test results before the next.
- Use every mission section together: the story list, the skills and bonus stars, and the objectives in How missions work.
- Keep enemies robotic, with no people, blood or gore.
- Explain important technical decisions in plain language.
- If something is unclear or too hard to do well in a browser, say so and suggest a simpler option before building it.

## The game

A futuristic shooting game with sniping at its heart, played with an Xbox controller. In 2150, mining robots on a distant moon are taken over by a corrupted program called the Foreman. The player is Wren, a marksman, guided over the radio by an engineer named Juno. Enemies are only robots, with no people or blood.

The feel is realistic: bullet drop, wind, breathing, recoil and travel time. The look is quiet, huge and glowing: a ringed planet, white outpost towers, blue lights and orange enemy machines.

## Tools and limits

- `index.html` sits in the top folder of the repository, so GitHub Pages can open it.
- Suggested folders: `js/` for code, `data/` for weapons, enemies and missions, `assets/` for models, textures and sounds.
- Start with a "Click to start" screen, because browsers can block sound until the player clicks or presses a key.
- The game cannot see a controller until a button is pressed. Say so on screen, and handle unplugging by pausing.
- Allow mouse and keyboard as a backup for testing.
- Claude Code cannot feel the controller. Include a test screen showing every stick, trigger and button, and ask the player to confirm it.
- Three.js for 3D, with no game engine and no installs.
- Claude Code on the web, with the project stored on GitHub.
- Free-licensed .glb models and textures that may be shared publicly, with a record of where each came from.
- Target PC: Windows 11, i7-14700, 32 GB RAM, Intel UHD Graphics 770. Play in Chrome or Edge.
- Goal: 60 frames per second at 1080p on medium. 30 is acceptable in split-screen.

## Build stages

Finish and test each stage before starting the next.

| Stage | What gets built | Done when |
| --- | --- | --- |
| 1. Foundation | Controller input, camera, FPS counter, graphics settings | Sticks, triggers and buttons respond |
| 2. Shooting feel | Scope, breathing, recoil, rumble, bullet drop, wind, steel targets | The player enjoys just shooting |
| 3. The look | Planet, sunrise, terrain, outpost buildings | It looks beautiful and runs smoothly |
| 4. Mission 1 | Radio briefing, subtitles, practice, scout drones, checkpoint | It can be finished start to end |
| 5. Game systems | Menus, saving, ranks, unlocks | Progress survives closing the page |
| 6. Missions 2 to 8 | One mission at a time | Each one is finished and fun |
| 7. Split-screen | Two-player modes, starting with target duel | Two controllers work smoothly |
| 8. Polish | Sound, music, difficulty, bug fixes | A full playthrough has no blocking bugs |

Weapons arrive as follows: the Surveyor in stage 2, the sidearm in stage 5 and each other weapon with the mission that unlocks it. Add each enemy in the first mission that needs it.

## Health, failing and ammo

- Robots fire slow, glowing energy bolts that can be dodged.
- Wren has a shield that recharges after a few seconds in cover.
- A mission fails if the shield and health run out, or the thing being protected is destroyed. Restart from the last checkpoint.
- Ammo crates refill at checkpoints, so the player can never get stuck with nothing to fire.

## Graphics settings

| Setting | Resolution scale | Shadows | Bloom |
| --- | --- | --- | --- |
| Low | 70% | Off | Off |
| Medium | 85% | Simple | Light |
| High | 100% | Soft | Full |

## Missions

1. **First Light:** learn the rifle and disable scout drones.
2. **Lifeline:** protect a friendly robot convoy from a cliff.
3. **Quiet Climb:** sneak past patrols to the radio tower.
4. **Dust Wall:** shoot through a sandstorm, reading the wind.
5. **Night Shift:** raid the robot factory with night vision.
6. **Cold Signal:** make very long shots across a snowy valley under auroras.
7. **The Turn:** escape when the Foreman takes the outpost defenses and copies Wren's tactics.
8. **One Shot:** hit the Foreman's core inside a giant walking excavator.

## Prompt to start

> Read PLAN.md all the way through. Use Three.js with no game engine and no installs, and keep the code in separate, clearly named files. Take the time you need to do each stage well and test your own work before handing it to me. Create PROGRESS.md with what is done, what is broken and what comes next. Build only stage 1, tell me how to publish and test it with GitHub Pages, then wait for my feedback.

## After each test

The player names one thing they like, one thing that feels fake or boring, and any bug. Include the FPS number if it stutters. Fix those before moving on.

## Detailed design

### Controls

| Button | Action |
| --- | --- |
| Left stick | Move; click to sprint, or hold breath while scoped |
| Right stick | Look around; aim when scoped in |
| Left trigger | Scope in |
| Right trigger | Fire |
| A | Jump |
| B | Crouch |
| X | Reload |
| Y | Mark a target |
| Left bumper | Previous weapon |
| Right bumper | Next weapon |
| D-pad | Zoom and scope adjustment |
| Menu | Pause and settings |

Include aim sensitivity, stick dead zone, inverted aim and rumble strength settings.

### Weapons and upgrades

| Weapon | Best for | Weakness | Unlocked |
| --- | --- | --- | --- |
| Surveyor rifle | Steady sniping | Slow up close | Start |
| Spark sidearm | Quick backup | Weak damage | Start |
| Pulse carbine | Mid-range fights | Overheats | Mission 2 |
| Longbow rifle | Very long range | Slow reload | Mission 3 |
| Scatter blaster | Close-up robots | Very short range | Mission 4 |
| Arc launcher | Stunning groups | Few shots | Mission 5 |
| Rail cannon | Piercing shields | Long charge time | Mission 6 |

Wren carries three at once: a rifle, a second weapon and the sidearm. Build the Surveyor first, then add one weapon at a time and test each.

**Weapon style:** worn and realistic, like old field gear: wood grain, scratched dark metal and cloth wraps. The starting rifle is a scoped bolt-action relic. Other weapons keep the same hand-repaired look with a few sci-fi parts.

Stars from missions buy weapon mods at the workbench.

### Gun modding

A workbench screen, opened from mission select, shows the weapon in 3D. Rotate it with the right stick, pick a slot with the D-pad, fit a mod with A and go back with B.

| Slot | Mod choices | Trade-off |
| --- | --- | --- |
| Scope | Short, long range, night | More zoom means a narrower view |
| Barrel | Long, short, quiet | Long is accurate but slow to aim; quiet shots travel slower |
| Magazine | Large, quick | Large reloads slowly; quick holds fewer |
| Stock and grip | Steady, light | Steady reduces sway; light lets you move faster |
| Energy core | Shock, piercing | Shock stuns; piercing beats shields; both reload slower |
| Style | Wraps, wood, metal color, reticle | Looks only |

- Show stat bars that change before a mod is fitted, and a firing range button to try it.
- Every mod has a benefit and a cost, and can be swapped or removed for free.
- Each weapon keeps its own setup, saved with progress. Offer only mods that make sense for that weapon.
- Each mod visibly changes the weapon model. Keep mods in a data file and attach them as separate parts.
- Build it in stage 5 with the scope and style slots first, then add one slot at a time.


### Enemies

| Robot | Behavior | How to beat it |
| --- | --- | --- |
| Scout drone | Flies and raises alarms | Hit the sensor |
| Walker | Patrols on foot | Hit the power pack |
| Shield unit | Blocks frontal shots | Get behind it, wait for its slit to open, or use the Arc launcher |
| Hunter | Uses cover and searches for Wren | Move after firing |
| Excavator | Final giant boss | Break its cooling vents, then hit the core |

### Mission details

| Mission | New skill | Main challenge | Bonus star |
| --- | --- | --- | --- |
| First Light | Aiming and breathing | Disable scout drones | No missed shots |
| Lifeline | Moving targets | Keep the convoy alive | Convoy above 70% |
| Quiet Climb | Stealth | Reach the tower | Never spotted |
| Dust Wall | Reading wind | Hit targets in low visibility | Finish on limited ammo |
| Night Shift | Night vision | Shut down the factory | No alarms |
| Cold Signal | Extreme range | Knock out relay antennas | A 1,200 meter hit |
| The Turn | Changing position | Escape the hunters | Take no damage |
| One Shot | Everything combined | Stop the excavator | Hit the core first try |

### How missions work

Each mission is its own separate level, picked from a mission select screen. It has a briefing, its own map, three objectives, a clear ending and a score screen. Aim for 10 to 15 minutes each. Finishing one unlocks the next, and any finished mission can be replayed.

| Mission | Place | Three objectives |
| --- | --- | --- |
| 1. First Light | Training ridge | Practice shooting, disable scouts, restart the beacon |
| 2. Lifeline | Canyon road | Reach the cliff, guard the convoy, open the blocked bridge |
| 3. Quiet Climb | Mountain path | Slip past patrols, hack a relay, reach the tower |
| 4. Dust Wall | Desert mine | Find survivor robots, fix the pumps, escape the storm |
| 5. Night Shift | Robot factory | Sneak in, cut the power, steal the Foreman's plans |
| 6. Cold Signal | Snow valley | Set up a camp, destroy three antennas, defeat a hunter |
| 7. The Turn | Home outpost | Rescue Juno, defend the hangar, escape |
| 8. One Shot | Giant excavator | Climb aboard, break the vents, hit the core |

## Stage 1 and 2 checklist

The first four items are stage 1. The rest are stage 2.

- [x] Repository created and GitHub Pages working
- [x] Controller detected, with a message if it is not
- [x] Both sticks, triggers and every button tested on screen
- [x] FPS counter and three graphics settings
- [ ] Scope, zoom and breathing work
- [ ] Bullets drop and drift with wind
- [ ] Steel targets ring, with the sound delayed by distance
- [ ] Rumble has a test button and an off setting

## Risks and fallbacks

| Risk | Fallback |
| --- | --- |
| Game stutters | Lower resolution, turn off bloom, use simpler models |
| Controller is not detected | Use Chrome or Edge, connect by USB and press a button |
| Models look wrong | Use simple shapes until a better model is found |
| A new feature breaks old ones | Return to the last working version on GitHub |
| Split-screen is too slow | Take turns in the target duel |

## Later ideas

Add these only after the full campaign works: a daily wind challenge, a time trial range, and a photo mode.

## Setup and work sessions

### Before the first session

- [ ] Make a GitHub account and a repository with a README
- [ ] Open claude.ai/code and connect that repository
- [ ] Connect the Xbox controller to the PC by USB
- [ ] Open Chrome or Edge

### Each session

1. Ask Claude Code to read PLAN.md and PROGRESS.md.
2. Build one stage, or one mission.
3. Test it with the controller.
4. Ask for fixes until it works.
5. Merge the changes on GitHub.
6. Ask Claude to update PROGRESS.md.

## Look and feel

- **Look:** a ringed planet, white outpost towers, blue lights, orange enemy robots, soft glow and fog, with a different color mood for each mission.
- **Rumble:** a strong kick when firing, a heartbeat while holding breath, a small tap on a hit and a low rumble for storms and the excavator.
- **Sound:** radio voice with subtitles, a ringing hit delayed by distance and music that builds during danger.

## Rules for Claude Code

### Fun comes first

- Every shot should feel good: a sharp sound, recoil, rumble, a visible hit and a robot that sparks and falls apart.
- Something new happens in every mission: a weapon, an enemy, a place or a surprise.
- Short checkpoints, so failing never means replaying a long section.
- Easy, normal and hard settings. Easy adds a little aim help and shows bullet drop.
- Teach by doing, with one short hint at a time.

### How to build it

| Decision | Why it matters |
| --- | --- |
| Keep weapons, enemies and missions in data files | New ones can be added without breaking the game code |
| Update physics in small fixed steps | Bullets behave the same when the frame rate changes |
| Check the whole path a bullet travels each step | Fast bullets cannot slip through targets |
| Pin one Three.js version | An update cannot suddenly break the game |
| Use relative file paths | Models still load on GitHub Pages |
| Save progress in the browser | Ranks and unlocks remain after closing the page |

Saved progress stays on that one browser. Clearing its data erases it.

### A stage is finished when

- [ ] It works with the Xbox controller from the menu onward
- [ ] It runs smoothly on the target PC
- [ ] Earlier stages still work
- [ ] There are no errors in the browser console
- [ ] Claude explains in plain language what changed and how to test it
- [ ] The player has tried it and given feedback

### Models and sounds

- Use simple placeholder shapes and generated sounds until real ones are approved, so a missing file never blocks a stage.
- Record every outside asset in `CREDITS.md` with its creator, link and license. Upload only files that may be shared publicly.

## Make it his

- Let him choose Wren's look, the rifle wraps and the scope reticle.
- Ask him to name one enemy and design one target.
- Add an optional call sign that appears in radio messages, using a nickname rather than a real name.
- After mission 1, ask him: What was the best moment? What was boring? What should the next gun do?
- Change the plan based on his answers.

## Menus and settings

Build these in stage 5.

- Title screen with Continue, New game, Missions, Workbench and Settings, all usable with the controller.
- Pause menu with Resume, Restart checkpoint, Settings and Quit to title.
- Separate volume sliders for music, effects and radio voice.
- Subtitles on by default, with a size setting.
- Controls screen showing every button, plus an option to remap them.
- Ask for confirmation before New game erases saved progress.

## Finding models

If you cannot download a model yourself, list the links and licenses you suggest and ask the player to download and upload them. Use placeholders until then. Prefer rifles with a separate scope, barrel and magazine so they can be modded.

## Multiplayer details

Stage 7. Two players, two Xbox controllers, one PC and one screen. No accounts, servers or internet play.

### Joining

The second player presses A on their controller to join. Each picks a name tag, color, weapons and mods, then both ready up. If a controller disconnects, pause the game.

### Modes

| Mode | How it works | How to win |
| --- | --- | --- |
| Target duel | Both shoot the same moving steel targets | Most points in 3 minutes; far targets score more |
| Drone hunt | Both race to disable robot drones | First to 20 |
| Co-op defense | Defend a beacon from robot waves together | Survive 10 waves |
| Laser duel | Shoot each other's shields with light beams; a tagged player blinks out and respawns, with no injuries | First to 10 tags |

### Options

- Maps: training ridge, canyon and snow valley.
- Choose time limit, score limit, wind strength and allowed weapons.
- All unlocked weapons and mods are fair to both players. A handicap setting gives a newer player a bigger shield and a little aim help.

### Split-screen rules

- Side by side or top and bottom, chosen in settings.
- Each half has its own camera, scope, ammo, score and rumble.
- Aim for at least 30 frames per second. Lower shadows and bloom automatically in this mode.

### Build order

1. Join screen, two controllers and split view.
2. Target duel. Test it with two people.
3. Drone hunt, then co-op defense.
4. Laser duel last.

## Online play

Stage 9, after split-screen works and the game is polished. Start with 2 players in co-op defense and target duel. Add more players only if that runs well.

- One player hosts and gets a private invite code. A friend opens the same web link and enters it.
- Each player needs their own computer, browser and controller.
- Try PeerJS, which connects browsers directly. Its free connection server has no uptime guarantee.
- Some school or home networks block direct connections. Show a clear error message.
- The host's game decides hits, scores and robot positions, so both screens agree.
- No public matchmaking, text chat or voice chat. Use preset messages only, and nicknames only.
- Invite codes expire when the match ends, and the host can remove a player.
- A direct connection can reveal a player's IP address, so share codes only with friends known in real life.
- A parent or guardian approves online play before it is turned on.
