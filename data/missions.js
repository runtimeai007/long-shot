// Missions are lists of steps, played from top to bottom by js/mission.js.
//
// say         radio lines: [who, text]. wait: true holds the mission until they finish.
// objective   moves the objective counter (0 is the first)
// checkpoint  saves the mission here. at is where Wren starts again.
// plates      steel targets to hit, by distance. limit: seconds to hit them all, for each level
// scouts      robots to disable. If the alarm time runs out, the backup flies in too.
// go          a place to walk to. ambush: scouts that attack on the way
// use         hold a button at a place. opens: true opens the crate
// give        Wren gets a new gun
// defend      protect something for this many seconds, while the beacon gets power or the bridge comes down
//             (tough: damage is divided by this)
// calm        every robot that is left falls apart, so nothing can go wrong anymore
// beam        the beacon lights up
// drive       the convoy starts driving: [where to (x), how fast]. It keeps going during the next steps.
// arrive      wait until the convoy has passed this x. clear: true also waits until every robot is gone
// locks       shoot the locks off the bridge
// rollers     bombs that roll down the road from x = from[0], or start somewhere else: [x, z]
// honk        the haulers say hi
// race        drive the buggy until it has passed this x. goal: where the road ends, for the meters on screen
// park        the buggy parks by itself
// flee        the storm comes after the buggy: how fast (meters per second), for each level
// fight       break every robot that is still there
// find        walk to a hiding friend: its number in FRIENDS in data/mine.js
// pump        which pump the next steps are about. starts, in a use step: it runs at once
// board       in a use step: everybody gets into the buggy
// storm       how thick the sand is and where the dust wall stands (see set in js/storm.js)
// wind        how strong the wind is from here on
// card        shows the name of the place: [place, what to do]
// patrol      a group of walkers from the mission's patrols starts its round. It keeps going during the next steps.
// walkers     break every walker of that group
// gate        1 opens the gate, also in a use step
// locks       can also be a list of groups in the factory: path, cameras, power
// dark, red   the factory without power, and with the alarm on (see js/plant.js)
// copies      stay in the control room for this many seconds
// exit        the door behind the control room opens. rides: the platform starts
// along       wait until the platform has gone this far, in meters
// curtain     1 makes the picture dark, 0 shows it again. move: goes on in another place, at this spot. lift: its door opens
// fire        explosions come after Wren along the roof (numbers in data/roof.js). A wave there can come at so many meters: way
// jump        The Leap: what is said at the edge and in the air
// builds      in a use step: how far the camp is now, 1 the tent, 2 also the heater
// rest        aim through the scope while the rifle lies on the crates
// falls       wait until this antenna lies in the snow (0 is the first), and at least so many seconds: wait
// hold        break everything that comes. Counts walkers too.
// loud        from here on it does not matter if Wren is seen
//
// Any step with a task can have waves of robots and lines on the radio. They come at a second (at), or when
// the convoy gets to a place (x), or when only so many weak spots are left (left). guard shows the health of what Wren protects. sign and high: the marker at a place.
// checkpoint's set says how the place is at that moment (see reset in js/canyon.js and js/mountain.js). Its patrols are
// the walkers that are still ahead.
//
// Walkers: walk lists the spots [x, z] they go to, back and forth, or round and round with loop. stop: seconds they
// wait at each one. far: a lookout across the valley. climbers climb up from the spot in climbs, and know where Wren is.
// With prey: 'beacon' they shoot at the tower, until Wren hits them.
//
// In the factory: y is the floor they stand on, shield: a Shield unit, post: never leaves its spot, hunts: knows where Wren is,
// door: that door on the way out stays locked until it is broken, rides: comes in on this belt, route: the spots it walks to first. help: who comes when the alarm goes off inside.
//
// Bikes: from is where they start: [meters ahead of the buggy, meters to the side], or in the yard [x, z]. Their roles are
// in data/enemies.js.
//
// intro: the camera flight at the start. shots: the camera moves from one spot to another and looks at at, and later at
// then. The middle number is always height above the ground. share: how much of the time this part gets.
//
// Scouts: from is where they fly in, around is the middle of their patrol and roam is how far
// they wander from it. with: 'convoy' means both are measured from the middle hauler, and the scout flies along.
// prey is what they shoot at: 'beacon' or 'convoy'. Without it, that is Wren. The middle number is always height above the ground. only: 'hard' means they
// stay away on the other levels, not: 'easy' means they stay away on that one.
// After changing what somebody says, run tools/make-voices.py to record it again.
// Hints: words in [brackets] are drawn as buttons.
import { FIRING_LINE } from './range.js';
import { BRIDGE_VIEW, CLIFF, CRATE, LAST_STOP, START, WINCH } from './canyon.js';
import { CAMP, CASE, LEDGE, PANEL, PLUG, POSTS } from './mountain.js';
import { BOTTOM, CASE as CASE_ARC, DESK, HILL, POSTS as LEDGES, UP, UPSTAIRS, WHOLE } from './plant.js';
import { CORNER, FROM_EDGE, FROM_LIFT, spotAt, TOWER } from './roof.js';
import { CAMP as SNOW_CAMP, CANNON, HEATER, START as SNOW_START, TENT } from './valley.js';
import { CASE as SCATTER, PARK, PUMPS, RACE, STEP_OUT } from './mine.js';

const line = { ...FIRING_LINE, turn: -Math.PI / 2 };
const BEACON = { x: 0, z: -16 };
// Mission 5: robots on ledges along the way out, the way up to the control room, and the factory without power
const POST = (i, more = {}) => ({ post: true, hunts: true, y: LEDGES.tunnel[i][1], walk: [[LEDGES.tunnel[i][0], LEDGES.tunnel[i][2]]], ...more });
const LEDGE_POST = (i, more = {}) => ({ post: true, hunts: true, y: LEDGES.shaft[i][1], walk: [[LEDGES.shaft[i][0], LEDGES.shaft[i][2]]], ...more });
// On the roof: a walker that comes from beside the way, so many meters along it
const ROOF_GUARD = (at, side, more = {}) => { const { x, z } = spotAt(at, side); return { hunts: true, walk: [[x, z]], ...more }; };
const ROOF_SCOUT = (at, side, more = {}) => { const { x, z } = spotAt(at, side), far = spotAt(at, side * 7); return { from: [far.x, 30, far.z], around: [x, 6, z], roam: [6, 1.5, 6], armed: true, ...more }; };
const NO_POWER = { west: false, east: false, north: false };
const WEST = Math.PI / 2, EAST = -Math.PI / 2;     // which way Wren looks at a checkpoint
// The escape in Mission 4: how fast the storm comes, and how many bikes may chase the buggy at once
const FLEE = { easy: 22.5, normal: 24, hard: 27 }, MOST = { easy: 2, normal: 3, hard: 5 };

// Where walkers climb up to the tower in Mission 3
const WEST_SIDE = { climbs: [-98, -112], walk: [[-90, -106]] }, EAST_SIDE = { climbs: [-55, -104], walk: [[-64, -102]] }, LEFT_SIDE = { climbs: [-104, -92], walk: [[-93, -96]] };
const FAR_SIDE = { climbs: [-70, -122], walk: [[-73, -112]] }, BACK_SIDE = { climbs: [-88, -124], walk: [[-84, -113]] }, FRONT_SIDE = { climbs: [-57, -84], walk: [[-66, -89]] };

// Mission 6: walkers that come over the snow to the camp, each group along its own way
const OVER_SNOW = {
  left: [[-104, -214], [-70, -140], [-36, -84], [-17, -34]], right: [[108, -206], [84, -126], [44, -76], [15, -34]],
  middle: [[14, -236], [-32, -168], [22, -98], [3, -36]], behind: [[56, 84], [44, 64], [22, 45], [9, 22]], woods: [[-62, 66], [-34, 40], [-14, 20]],
};
const COMES = (way, beside = 0, more = {}) => { const [[x, z], ...route] = OVER_SNOW[way].map(([px, pz]) => [px + beside, pz + Math.abs(beside) * 0.6]); return { hunts: true, walk: [[x, z]], route, ...more }; };
// Shield units are slow, so they march fast until they are close
const SHIELDS = (way, beside = 0, more = {}) => COMES(way, beside, { shield: true, march: 1.75, ...more });
const LAST_WIND = { easy: 0.7, normal: 1.15, hard: 1.5 };      // at the last antenna
const SNOW_SCOUT = (x, z, more = {}) => ({ from: [x * 6, 40, z * 6], around: [x, 9, z], roam: [9, 3, 7], armed: true, base: 36, ...more });

// The next mission on the list, which is not made yet.
export const COMING = { number: 7, title: '???', note: 'It knows how you shoot. It knows where you live. So... tidy up a bit?' };

export const MISSIONS = [{
  id: 'first-light',
  number: 1,
  title: 'First Light',
  briefing: 'Wren, let\'s see if that dusty old Surveyor still shoots straight. Quiet morning. What could go wrong?',
  objectives: ['Warm up', 'Drop the scouts', 'Save the beacon'],
  bonus: 'Miss nothing',
  star: 'misses',                // what the bonus star needs: no 'misses', or a 'convoy' that never drops below the number in keep
  place: 'outpost',
  intro: { place: 'The Outpost', note: 'Home', say: [
    ['Juno', 'Good morning, moon! This is our outpost. Just you, me and a very bad coffee machine.'],
    ['Juno', 'The shooting range is out front. Go warm up.']],
    shots: [{ from: [-70, 26, 66], to: [-38, 15, 44], at: [4, 5, -10], then: [40, 8, -4] },
      { from: [-30, 7, 22], to: [-12, 3.4, 12], at: [120, 6, 6] }] },
  ending: 'The beacon is shining over the whole moon. Next stop: Rust Canyon, where three haulers need a friend.',
  guns: ['surveyor', 'spark'],   // what Wren carries
  wind: 0.6,                     // gentle, because this is where the player learns
  steps: [
    { objective: 0 },
    { checkpoint: true, at: line },
    { say: [['Juno', 'Go on then. Let\'s hear if that old rifle still sings.']] },
    { plates: [50], task: 'Hit the 50 m plate', pad: '[LT] Aim  [RT] Fire', keys: '[Right mouse] Aim  [Left mouse] Fire' },
    { say: [['Juno', 'Ha! There she is! Okay, one hundred and two hundred. Breathe in, hold it, and squeeze.']] },
    { plates: [100, 200], task: 'Hit 100 m and 200 m', pad: 'Click [L] Hold breath  [\u25B6] Zoom in', keys: '[Shift] Hold breath  [Wheel] Zoom in' },
    { say: [['Juno', 'Bullets drop, so dial it up to three hundred.']] },
    { plates: [300], task: 'Hit the 300 m plate', pad: '[LT] + [\u25B2] Set zero to 300', keys: 'While aiming, [\u25B2] Set zero to 300' },
    { say: [['Juno', 'Now the sneaky one. It slides, so aim where it\'s going to be.']] },
    { plates: [250], task: 'Hit the sliding plate', pad: 'Set zero to 250 and lead it', keys: 'Set zero to 250 and lead it' },
    { say: [['Juno', 'Show off. Alright, speed round! Three plates, and I\'m timing you.']], wait: true },
    { plates: [100, 200, 300], limit: { easy: 45, normal: 28, hard: 18 }, task: 'Speed round', pad: 'Clock starts on your first shot', keys: 'Clock starts on your first shot' },
    { say: [['Juno', 'Okay, wow. Coffee\'s on me.'],
            ['Juno', 'Wait. Wren, hold on. Something\'s moving out there.']], wait: true },

    { objective: 1 },
    { checkpoint: true, at: line },
    { say: [['Juno', 'Mining scouts. They\'re ours, but they\'re supposed to be asleep!'],
            ['Juno', 'They\'re telling somebody where we are. Shoot the eye. Quick!']] },
    { scouts: [
        { from: [420, 60, -60], around: [170, 13, 0], roam: [18, 4, 22] },
        { from: [440, 70, 90], around: [195, 17, 28], roam: [18, 4, 22] },
        { from: [480, 70, 20], around: [225, 20, 6], roam: [18, 4, 24] }],
      task: 'Drop them before the alarm', alarm: 65,
      backup: [{ from: [430, 60, 20], around: [150, 14, 14], roam: [14, 4, 18], armed: true },
               { from: [430, 60, -60], around: [140, 14, -10], roam: [14, 4, 14], armed: true }],
      backupSay: [['Juno', 'Too late, they called their friends! And those ones look angry.']],
      pad: 'Shoot the red eye when they stop', keys: 'Shoot the red eye when they stop' },
    { say: [['Juno', 'I helped build those, you know. That felt weird.'],
            ['Juno', 'Oh no. More of them, and they\'ve turned their mining lasers into guns. Get behind the wall!']], wait: true },
    { checkpoint: true, at: line },
    { scouts: [
        { from: [430, 60, -90], around: [128, 13, -16], roam: [14, 3, 14], armed: true },
        { from: [470, 60, 10], around: [142, 16, 14], roam: [14, 3, 14], armed: true },
        { from: [500, 60, 110], around: [128, 12, 44], roam: [14, 3, 14], armed: true },
        { from: [500, 60, 40], around: [150, 20, 26], roam: [14, 3, 14], armed: true, only: 'hard' }],
      task: 'Drop the armed scouts', pad: '[B] Duck. Your shield fills up again', keys: '[C] Duck. Your shield fills up again' },
    { say: [['Juno', 'Nice shooting! No, wait. One on your side, and friends!']], wait: true },
    { checkpoint: true, at: line },
    { scouts: [
        { from: [300, 60, 330], around: [96, 15, 66], roam: [10, 3, 10], armed: true },
        { from: [470, 60, 10], around: [142, 16, 14], roam: [14, 3, 14], armed: true },
        { from: [470, 60, 60], around: [150, 19, 30], roam: [14, 3, 14], armed: true },
        { from: [300, 60, -330], around: [102, 15, -46], roam: [10, 3, 10], armed: true, only: 'hard' }],
      task: 'Watch your sides', pad: 'Orange arrows point to scouts', keys: 'Orange arrows point to scouts' },
    { say: [['Juno', 'Is that all of them? They were never made to shoot. Somebody changed them.']], wait: true },

    { objective: 2 },
    { checkpoint: true, at: line },
    { beacon: 'off' },
    { say: [['Juno', 'The beacon just went dark! Without it, nobody out there can hear us.'],
            ['Juno', 'It\'s on the landing pad behind you. Run!']] },
    { go: BEACON, within: 9, sign: 'Beacon', high: 4.4, task: 'Run to the beacon', pad: 'Click [L] Sprint', keys: '[Shift] Sprint',
      ambush: [{ from: [330, 60, 60], around: [92, 16, 20], roam: [9, 3, 10], armed: true }] },
    { use: BEACON, within: 3.6, seconds: 4, sign: 'Beacon', high: 4.4, busy: 'Restarting', task: 'Restart the beacon', pad: 'Hold [X] at the beacon', keys: 'Hold [E] at the beacon' },
    { say: [['Juno', 'It\'s waking up! Give it two minutes.'],
            ['Juno', 'Every scout around just turned to look at you. Keep them off it!']] },
    { defend: 120, guard: 'Beacon', task: 'Protect the beacon', pad: 'Duck behind the low walls', keys: 'Duck behind the low walls',
      waves: [
        { at: 4, scouts: [
          { from: [380, 60, 20], around: [60, 15, 0], roam: [9, 3, 10], armed: true, prey: 'beacon' },
          { from: [400, 60, 90], around: [54, 17, 30], roam: [8, 3, 9], armed: true }] },
        { at: 24, say: [['Juno', 'Behind you, Wren! Behind you!']], scouts: [
          { from: [60, 70, -400], around: [2, 16, -80], roam: [10, 3, 8], armed: true, prey: 'beacon' },
          { from: [380, 60, -20], around: [62, 14, 4], roam: [9, 3, 10], armed: true }] },
        { at: 46, scouts: [
          { from: [380, 60, 60], around: [58, 17, 16], roam: [9, 3, 12], armed: true, prey: 'beacon' },
          { from: [30, 70, -400], around: [-2, 18, -78], roam: [9, 3, 8], armed: true }] },
        { at: 68, say: [['Juno', 'Here come the rest of them. All of them!']], scouts: [
          { from: [380, 60, 20], around: [60, 15, 0], roam: [9, 3, 10], armed: true, prey: 'beacon' },
          { from: [60, 70, -400], around: [2, 16, -80], roam: [10, 3, 8], armed: true, prey: 'beacon' },
          { from: [400, 60, 90], around: [54, 18, 30], roam: [8, 3, 9], armed: true }] },
        { at: 92, scouts: [
          { from: [400, 60, 20], around: [66, 14, -6], roam: [8, 3, 8], armed: true, prey: 'beacon' },
          { from: [30, 70, -400], around: [-2, 18, -78], roam: [9, 3, 8], armed: true },
          { from: [380, 60, 60], around: [58, 17, 16], roam: [9, 3, 12], armed: true, prey: 'beacon', only: 'hard' }] }],
      lines: [{ at: 58, say: [['Juno', 'Halfway! You\'re doing brilliantly!']] },
              { at: 107, say: [['Juno', 'Come on, come on. Almost there!']] }] },
    { say: [['Juno', 'Full power! Cover your eyes!']], wait: true },
    { beam: true, seconds: 5 },
    { say: [['Juno', 'Would you look at that. The whole moon can see us.'],
            ['Foreman', 'Marksman. Detected. I am learning.'],
            ['Juno', 'Um. Wren? That wasn\'t me.'],
            ['Foreman', 'I am the Foreman. Work will resume.']], wait: true },
  ],
}, {
  id: 'lifeline',
  number: 2,
  title: 'Lifeline',
  briefing: 'Three haulers are bringing us air and batteries through Rust Canyon. The Foreman knows. Be their guardian angel. With a rifle.',
  objectives: ['Reach the cliff', 'Guard the convoy', 'Open the bridge'],
  bonus: 'Convoy above 70%',
  star: 'convoy',
  keep: 70,
  place: 'canyon',
  intro: { place: 'Rust Canyon', note: 'East of home', say: [
    ['Juno', 'This is Rust Canyon. Three haulers are bringing us air and batteries, down that road.'],
    ['Juno', 'You\'re up here on the ledge. Keep the Foreman\'s robots off them, all the way to the bridge.']],
    shots: [{ from: [300, 60, -30], to: [190, 34, -28], at: [60, 6, -20], then: [-60, 10, -30] },
      { from: [120, 14, 84], to: [150, 6, 72], at: [80, 2, 30], then: [150, 2, 60] }] },
  boltShare: 0.45,               // how much of a bolt's damage gets through to the convoy
  ending: 'Air, batteries and three very proud haulers. Next stop: Needle Mountain, to wake the old radio tower.',
  guns: ['surveyor', 'spark'],
  gives: 'carbine',
  wind: 0.8,
  steps: [
    { objective: 0 },
    { checkpoint: true, at: { ...START, turn: WEST }, set: { convoy: 420 } },
    { say: [['Juno', 'I left you a present. Look in the orange crate.']] },
    { use: CRATE, within: 3.4, seconds: 1, opens: true, sign: 'Crate', busy: 'Opening', task: 'Open the crate', pad: 'Hold [X] at the crate', keys: 'Hold [E] at the crate' },
    { give: 'carbine' },
    { say: [['Juno', 'A pulse carbine! Hold the trigger down. When it glows, let it cool.'],
            ['Juno', 'And look, two sleepy scouts. How thoughtful of them.']] },
    { scouts: [
        { from: [60, 40, 0], around: [106, 34, 30], roam: [10, 3, 8] },
        { from: [90, 50, -40], around: [118, 37, 18], roam: [10, 3, 10] }],
      task: 'Try the carbine', pad: 'Hold [RT] to keep firing', keys: 'Hold [Left mouse] to keep firing' },
    { say: [['Juno', 'Oh, I like that sound.'],
            ['Juno', 'The convoy\'s on its way. Follow the ledge to the cliff, and be there first!']] },
    { go: { x: 112, z: 57 }, within: 9, sign: 'Ledge', task: 'Follow the ledge', pad: 'Click [L] Sprint', keys: '[Shift] Sprint' },
    { scouts: [
        { from: [-20, 40, 10], around: [66, 36, 32], roam: [10, 3, 6], armed: true },
        { from: [0, 60, -60], around: [80, 38, 14], roam: [12, 4, 10], armed: true },
        { from: [160, 50, -60], around: [104, 35, 6], roam: [12, 3, 8], armed: true },
        { from: [40, 60, -80], around: [56, 39, 20], roam: [10, 3, 8], armed: true, only: 'hard' }],
      task: 'Clear the ledge', pad: '[RB] Switch gun  [B] Duck', keys: '[Q] Switch gun  [C] Duck' },
    { checkpoint: true, at: { x: 108, z: 56, turn: WEST }, set: { convoy: 420, crate: 1 } },
    { say: [['Juno', 'Go, go! I can hear their engines already.']] },
    { go: CLIFF, within: 5, sign: 'Cliff', task: 'Run to the cliff', pad: 'Click [L] Sprint', keys: '[Shift] Sprint',
      ambush: [{ from: [-40, 40, 0], around: [18, 33, 30], roam: [8, 3, 6], armed: true }, { from: [20, 60, -90], around: [36, 36, 6], roam: [10, 3, 8], armed: true }] },
    { scouts: [], task: 'Clear the cliff', pad: 'Short bursts keep it cool', keys: 'Short bursts keep it cool' },

    { objective: 1 },
    { checkpoint: true, at: { ...CLIFF, turn: EAST + 0.35 }, set: { convoy: 400, crate: 1 } },
    { drive: [165, 6] },
    { say: [['Juno', 'There they are! Biscuit, Waffles and Gus. They\'re a bit shy.']] },
    { honk: true },
    { arrive: 170, clear: true, guard: 'Convoy', task: 'Guard the convoy', pad: 'Use the rifle. Aim ahead of them', keys: 'Use the rifle. Aim ahead of them',
      waves: [
        { at: 2, say: [['Juno', 'Scouts, all over them! They move with the trucks, so aim ahead.']], scouts: [
          { with: 'convoy', from: [60, 60, -70], around: [6, 13, -20], roam: [9, 3, 8], armed: true, prey: 'convoy' },
          { with: 'convoy', from: [90, 60, -60], around: [22, 16, -14], roam: [8, 3, 8], armed: true, prey: 'convoy' }] },
        { at: 15, scouts: [
          { with: 'convoy', from: [40, 70, -90], around: [-12, 14, -18], roam: [8, 3, 8], armed: true, prey: 'convoy' },
          { from: [170, 60, -100], around: [118, 32, -10], roam: [12, 3, 12], armed: true }] },
        { at: 28, scouts: [
          { with: 'convoy', from: [90, 60, -60], around: [18, 15, -12], roam: [9, 3, 8], armed: true, prey: 'convoy' },
          { with: 'convoy', from: [70, 60, 60], around: [0, 18, 14], roam: [8, 3, 6], armed: true, prey: 'convoy' },
          { from: [170, 60, -100], around: [100, 34, 0], roam: [12, 3, 12], armed: true, only: 'hard' }] }],
      lines: [] },
    { say: [['Juno', 'Lovely shooting! Now, why did Gus stop?'],
            ['Juno', 'A flat wheel. Oh, Gus.'],
            ['Juno', 'What\'s that noise? Something\'s rolling down the road!']], wait: true },

    { checkpoint: true, at: { ...CLIFF, turn: EAST + 0.3 }, set: { convoy: 165, crate: 1 } },
    { drive: [40, 2] },
    { arrive: 41, clear: true, guard: 'Convoy', task: 'Stop the rollers', pad: 'One hit. Aim in front of them', keys: 'One hit. Aim in front of them',
      waves: [
        { at: 1, say: [['Juno', 'Rollers! They\'re bombs with a temper. One hit, and boom!']], rollers: [{ from: [430] }] },
        { at: 12, rollers: [{ from: [430] }, { from: [450] }] },
        { at: 24, say: [['Juno', 'Shoot one, and it takes its friends along.']], rollers: [{ from: [420] }, { from: [428] }, { from: [436] }],
          scouts: [{ with: 'convoy', from: [40, 60, -90], around: [0, 15, -22], roam: [9, 3, 8], armed: true, prey: 'convoy' }] },
        { at: 37, rollers: [{ from: [420] }, { from: [445] }, { from: [470], only: 'hard' }, { from: [170, -92] }],
          scouts: [{ from: [90, 60, -100], around: [70, 33, -6], roam: [10, 3, 10], armed: true }] },
        { at: 49, say: [['Juno', 'They come down the walls now? That\'s cheating!']], rollers: [{ from: [120, -100] }, { from: [400] }, { from: [408] }, { from: [416] }, { from: [90, -100], only: 'hard' }] }],
    },
    { say: [['Juno', 'Ha! Good as new, and they\'re off again!'],
            ['Juno', 'Quick, get to the next ledge. Run along with them!']] },
    { drive: [LAST_STOP, 5] },
    { go: BRIDGE_VIEW, within: 5, guard: 'Convoy', sign: 'Ledge', task: 'Run to the next ledge', pad: 'Click [L] Sprint  [RB] Switch gun', keys: '[Shift] Sprint  [Q] Switch gun',
      ambush: [{ from: [-120, 40, 0], around: [-28, 27, 28], roam: [8, 3, 6], armed: true }, { from: [-60, 60, -80], around: [-10, 31, 12], roam: [9, 3, 8], armed: true },
        { from: [-120, 60, -60], around: [-52, 28, 18], roam: [8, 3, 8], armed: true, only: 'hard' }] },
    { arrive: LAST_STOP + 1, clear: true, guard: 'Convoy', task: 'Clear the ledge', pad: 'Short bursts keep it cool', keys: 'Short bursts keep it cool' },

    { objective: 2 },
    { checkpoint: true, at: { ...BRIDGE_VIEW, turn: WEST - 0.75 }, set: { convoy: LAST_STOP, crate: 1 } },
    { say: [['Juno', 'Well, that\'s bad. The bridge is up, and the Foreman locked it.'],
            ['Juno', 'Shoot the four orange locks. Two of them swing, so wait for it.']] },
    { locks: true, guard: 'Convoy', task: 'Shoot the locks', pad: 'Aim where the lock will be', keys: 'Aim where the lock will be',
      waves: [
        { at: 14, scouts: [{ from: [-200, 60, 40], around: [-88, 26, 10], roam: [10, 3, 10], armed: true }] },
        { at: 30, scouts: [{ from: [-60, 70, -120], around: [-84, 17, -20], roam: [10, 3, 8], armed: true, prey: 'convoy' }, { from: [60, 60, 0], around: [-8, 28, 16], roam: [9, 3, 9], armed: true }] }] },
    { say: [['Juno', 'Clunk! Music to my ears. Now go down and start the winch.']] },
    { go: { x: -112, z: 6 }, within: 7, sign: 'Winch', task: 'Run down to the bridge', pad: 'Click [L] Sprint', keys: '[Shift] Sprint',
      ambush: [{ from: [20, 60, -40], around: [-78, 11, -6], roam: [9, 3, 9], armed: true }, { from: [-60, 60, -110], around: [-92, 14, -44], roam: [9, 3, 6], armed: true }] },
    { checkpoint: true, at: { x: -113, z: 8, turn: 0 }, set: { convoy: LAST_STOP, crate: 1, locks: false } },
    { use: WINCH, within: 3, seconds: 3, sign: 'Winch', busy: 'Starting', task: 'Start the winch', pad: 'Hold [X] at the winch', keys: 'Hold [E] at the winch' },
    { say: [['Juno', 'It\'s coming down! Slowly. It\'s older than my grandma.'],
            ['Juno', 'Rollers, straight for you! Get the carbine out!']] },
    { defend: 75, bridge: true, guard: 'Convoy', task: 'Hold the bridge', pad: '[RB] Carbine. Stop them far away', keys: '[Q] Carbine. Stop them far away',
      waves: [
        { at: 4, rollers: [{ from: [60], prey: 'wren' }] },
        { at: 12, rollers: [{ from: [70] }, { from: [90], prey: 'wren' }], scouts: [{ from: [60, 60, -40], around: [-66, 12, -20], roam: [9, 3, 9], armed: true }] },
        { at: 25, rollers: [{ from: [60], prey: 'wren' }, { from: [70], prey: 'wren' }, { from: [80] }] },
        { at: 37, rollers: [{ from: [-50, -112] }, { from: [90], prey: 'wren' }], scouts: [{ from: [60, 60, -60], around: [-72, 15, -40], roam: [9, 3, 9], armed: true, prey: 'convoy' }, { from: [80, 60, 20], around: [-70, 12, 0], roam: [9, 3, 9], armed: true }] },
        { at: 52, rollers: [{ from: [60] }, { from: [68], prey: 'wren' }, { from: [76] }, { from: [84], prey: 'wren', only: 'hard' }] },
        { at: 62, rollers: [{ from: [70], prey: 'wren' }, { from: [-40, -114], prey: 'wren' }], scouts: [{ from: [60, 60, -40], around: [-66, 12, -14], roam: [9, 3, 9], armed: true }] }],
      lines: [{ at: 34, say: [['Juno', 'Halfway! Biscuit says you\'re doing great.']] }] },
    { say: [['Juno', 'It\'s down! Go, go, go!']] },
    { checkpoint: true, at: { x: -117, z: -24, turn: EAST + 0.15 }, set: { convoy: LAST_STOP, bridge: 1, crate: 1, locks: false } },
    { drive: [-230, 2.6] },
    { say: [['Juno', 'Um, Wren? Why is the ground shaking?']], wait: true },
    { rollers: [{ from: [330], big: true }], guard: 'Convoy', task: 'Break the big one!', pad: 'Everything you have. Do not stop!', keys: 'Everything you have. Do not stop!',
      lines: [{ at: 1.5, say: [['Juno', 'That\'s the biggest one I ever built. I mean, saw!']] }],
      waves: [{ at: 11, rollers: [{ from: [60], prey: 'wren' }] }] },
    { arrive: -200, task: 'Wave goodbye', guard: 'Convoy', pad: '', keys: '' },
    { honk: true },
    { say: [['Juno', 'All three made it across! Did you hear that? Gus honked at you!'],
            ['Foreman', 'Convoy lost. Marksman studied.'],
            ['Foreman', 'You hide on high places. I will send something that climbs.'],
            ['Juno', 'Okay. Nobody told me it could plan ahead.']], wait: true },
  ],
}, {
  id: 'quiet-climb',
  number: 3,
  title: 'Quiet Climb',
  briefing: 'The Foreman\'s new guards walk on two legs. So sneak past them, up to the old radio tower. Tiptoe, Wren!',
  objectives: ['Sneak to the relay', 'Clear the ridge', 'Wake the tower'],
  bonus: 'Never spotted',
  star: 'spotted',
  place: 'mountain',
  intro: { place: 'Needle Mountain', note: 'North of home', say: [
    ['Juno', 'Needle Mountain. The old radio tower is on top, and it\'s been asleep for years.'],
    ['Juno', 'Sneak up there and wake it. But shh! The Foreman has guards on the path. Walkers.']],
    shots: [{ from: [60, 40, -190], to: [10, 30, -150], at: [-82, 18, -103] },
      { from: [-120, 26, 150], to: [-152, 9, 134], at: [-100, 4, 100], then: [-150, 2, 116] }] },
  quiet: true,                   // the Surveyor is muffled
  ending: 'The tower works, and somebody answered: Pip, stuck in the old mine. Next stop: the desert, with Juno\'s buggy.',
  guns: ['surveyor', 'carbine'],
  gives: 'longbow',
  wind: 0.7,
  alarm: { say: [['Juno', 'It called for help! Scouts, coming in!']] },
  patrols: {
    bend: [{ walk: [[-101, 98], [-80, 101]], stop: 4 }, { walk: [[-104, 90], [-90, 98]], stop: 3.5, look: 1.6, not: 'easy' }],
    boulders: [
      { walk: [[-31, 97], [-31, 88], [-18, 94]], stop: 3, loop: true },
      { walk: [[-9, 104], [-9, 93], [0, 96]], stop: 3.5 },
      { walk: [[12, 102], [22, 104]], stop: 3, not: 'easy' },
      { walk: [[-20, 84], [-20, 93]], stop: 3, only: 'hard' }],
    relay: [
      { walk: [[71, 76], [82, 76], [92, 79]], stop: 3 },
      { walk: [[88, 62], [101, 63]], stop: 3.5 },
      { walk: [[93, 53], [101, 53.5]], stop: 5 },
      { walk: [[75, 57], [76, 69]], stop: 3, not: 'easy' },
      { walk: [[104, 60], [97, 70]], stop: 3, only: 'hard' }],
    lookouts: POSTS.map(([x, z], i) => ({ walk: [[x - 4, z], [x + 4, z + 1]], stop: 5 - i, far: true })),
    camp: [
      { walk: [[-43, -31], [-54, -34]], stop: 3 },
      { walk: [[-52, -41], [-65, -40]], stop: 3.5 },
      { walk: [[-62, -50], [-64, -61], [-55, -52]], stop: 3, loop: true },
      { walk: [[-73, -57], [-75, -68]], stop: 5 },
      { walk: [[-34, -27], [-38, -40]], stop: 3, not: 'easy' },
      { walk: [[-50, -26], [-61, -35]], stop: 3, only: 'hard' }],
  },
  steps: [
    { objective: 0 },
    { checkpoint: true, at: { ...CAMP, turn: -1.34 }, set: { patrols: ['bend'] } },
    { say: [['Juno', 'I put a sock on your rifle. Now it barely makes a sound.']] },
    { go: { x: -120, z: 105 }, within: 8, sign: 'Rocks', task: 'Sneak up the path', pad: '[B] Crouch. No noise, harder to see', keys: '[C] Crouch. No noise, harder to see' },
    { say: [['Juno', 'There\'s one. It only sees what\'s in its light, and its battery is on its back.']] },
    { go: { x: -64, z: 104 }, within: 6, sign: 'Path', task: 'Get past the walker', pad: '[Y] Mark  Shoot both batteries, quick!', keys: '[F] Mark  Shoot both batteries, quick!' },

    { checkpoint: true, at: { x: -62, z: 104, turn: -1.4 }, set: { patrols: ['boulders'] } },
    { say: [['Juno', 'More of them. If an eye fills up yellow, hide. Red means run!']] },
    { go: { x: 22, z: 104 }, within: 6, sign: 'Path', task: 'Get past the boulders', pad: 'Shots near a walker make it look there', keys: 'Shots near a walker make it look there' },

    { checkpoint: true, at: { x: 44, z: 95, turn: -1.1 }, set: { patrols: ['relay'] } },
    { say: [['Juno', 'That\'s the relay. It opens the gate, if you ask it nicely. For six seconds.']] },
    { use: PANEL, within: 2.6, seconds: 6, gate: 1, sign: 'Relay', high: 2.6, busy: 'Hacking', task: 'Hack the relay', pad: 'Hold [X] at the relay', keys: 'Hold [E] at the relay' },
    { say: [['Juno', 'You\'re in! Through the gate, quick. Something heavy is waiting for you.']] },

    { objective: 1 },
    { use: CASE, within: 3, seconds: 1, opens: true, sign: 'Case', busy: 'Opening', task: 'Open the case', pad: 'Hold [X] at the case', keys: 'Hold [E] at the case' },
    { give: 'longbow' },
    { checkpoint: true, at: { ...LEDGE, turn: -0.2 }, set: { gate: 1, crate: 1, patrols: ['lookouts'] } },
    { say: [['Juno', 'The Longbow! One bullet, one walker. And the whole moon hears it.'],
            ['Juno', 'Three lookouts, across the valley. They watch the ridge, so they have to go first.']] },
    { walkers: 'lookouts', task: 'Drop the lookouts', pad: '[LT] + [\u25B2] Set zero. They shoot back, so hide!', keys: 'While aiming, [\u25B2] Set zero. They shoot back, so hide!' },
    { say: [['Juno', 'Nobody shoots like that. Nobody! Now go, over the ridge.']] },
    { go: { x: -12, z: -22 }, within: 6, sign: 'Ridge', task: 'Cross the ridge', pad: 'Click [L] Sprint', keys: '[Shift] Sprint' },

    { checkpoint: true, at: { x: -14, z: -23, turn: 1.2 }, set: { gate: 1, crate: 1, patrols: ['camp'] } },
    { say: [['Juno', 'Their camp. Four of them, and they never sleep. Leave the big gun on your back.']] },
    { go: { x: -74.5, z: -72 }, within: 5, sign: 'Tower', task: 'Get past the camp', pad: '[RB] Quiet rifle  [Y] Mark', keys: '[Q] Quiet rifle  [F] Mark' },

    { objective: 2 },
    { checkpoint: true, at: { x: -75, z: -76, turn: 0.1 }, set: { gate: 1, crate: 1 } },
    { say: [['Juno', 'You made it! Plug my little box into the tower.']] },
    { use: PLUG, within: 2.6, seconds: 3, sign: 'Tower', high: 2.6, busy: 'Plugging in', task: 'Wake the tower', pad: 'Hold [X] at the tower', keys: 'Hold [E] at the tower' },
    { loud: true },
    { say: [['Juno', 'It\'s waking up! And so is everybody else. No more tiptoes, Wren!'],
            ['Foreman', 'Marksman on the mountain. Climb.']] },
    { defend: 95, guard: 'Tower', task: 'Hold the tower', pad: 'They climb up the sides. Use any gun!', keys: 'They climb up the sides. Use any gun!',
      waves: [
        { at: 5, climbers: [WEST_SIDE] },
        { at: 13, climbers: [EAST_SIDE], scouts: [{ from: [-160, 60, -160], around: [-96, 14, -112], roam: [8, 3, 8], armed: true, prey: 'beacon', base: 75 }] },
        { at: 23, say: [['Juno', 'Behind you! They really do climb.']], climbers: [{ ...LEFT_SIDE, prey: 'beacon' }, { ...FAR_SIDE, not: 'easy' }] },
        { at: 34, climbers: [FRONT_SIDE] },
        { at: 43, scouts: [
          { from: [20, 60, -200], around: [-66, 13, -116], roam: [8, 3, 8], armed: true, base: 75 },
          { from: [-200, 60, -60], around: [-100, 15, -90], roam: [7, 3, 8], armed: true, prey: 'beacon', base: 75 }], climbers: [{ ...BACK_SIDE, prey: 'beacon' }] },
        { at: 53, say: [['Juno', 'Halfway! More than halfway! Keep going!']], climbers: [EAST_SIDE, { ...LEFT_SIDE, not: 'easy' }] },
        { at: 64, climbers: [{ ...WEST_SIDE, prey: 'beacon' }, { ...FRONT_SIDE, only: 'hard' }] },
        { at: 72, climbers: [FAR_SIDE, { ...BACK_SIDE, not: 'easy' }], scouts: [{ from: [20, 60, -160], around: [-62, 14, -108], roam: [8, 3, 8], armed: true, base: 75 }] },
        { at: 82, climbers: [{ ...LEFT_SIDE, prey: 'beacon', only: 'hard' }] }],
      lines: [{ at: 88, say: [['Juno', 'Sending in five! Four! Oh, you know how to count.']] }] },
    { beam: true, seconds: 6 },
    { say: [['Juno', 'They all switched off! I told them it\'s bedtime.'],
            ['Pip', 'Hello? Hello! Is this thing on?'],
            ['Pip', 'This is Pip. We are hiding in the old mine. Please hurry. It\'s getting windy.'],
            ['Foreman', 'You had friends, marksman. Now I know where.'],
            ['Juno', 'Oh, no you don\'t. Hold on, Pip. She\'s on her way.']], wait: true },
  ],
}, {
  id: 'dust-wall',
  number: 4,
  title: 'Dust Wall',
  briefing: 'Pip called from the old mine! There\'s a storm coming, and it\'s a big one. Take my buggy. Bring them all home. And my buggy.',
  objectives: ['Race to the mine', 'Find Pip and friends', 'Fix the pumps', 'Outrun the storm'],
  bonus: 'Open no ammo box',
  star: 'ammo',
  place: 'mine',
  intro: { place: 'The Old Mine Road', note: 'Far out in the desert', say: [
    ['Juno', 'Pip is stuck in the old mine, way out in the desert. And a dust storm is coming.'],
    ['Juno', 'So you\'re taking my buggy. Follow the road, and get there first. Scratch it, and you\'re walking home.']],
    shots: [{ from: [-20, 26, 74], to: [22, 15, 50], at: [-112, 6, 0], then: [-90, 14, -6] },
      { from: [2900, 7, 62], to: [2955, 3.4, 47], at: [2990, 1.4, 46.5], share: 1.1 }] },
  ending: 'Everybody made it home, even the buggy. Next stop: the factory where the Foreman builds its robots.',
  guns: ['surveyor', 'spark'],
  spare: { surveyor: 20, spark: 45, scatter: 18 },     // rounds in her pockets. Guns that are not listed never run out.
  grown: { from: 51, at: 50 },   // an update added steps after that spot. Checkpoints before it are still good
  boxWait: 45,                   // seconds until an ammo box is full again
  wind: 1,
  steps: [
    { objective: 0 },
    { checkpoint: true, at: { x: RACE.from, z: 0, turn: WEST }, set: { buggy: { x: RACE.from, dir: -1, speed: 18 }, storm: { level: 0, at: -900 } } },
    { race: 2900, goal: 100, task: 'Drive to the mine', pad: '[L] Steer  [R] Aim  [RT] Fire', keys: '[A D] Steer  [Left mouse] Fire' },
    { say: [['Juno', 'Um, Wren? You\'ve got company. Bikes! Who gave robots bikes?']] },
    { race: 2560, goal: 100, task: 'Shake off the bikes', pad: 'A red eye means it will ram. Shoot it, or bump it first', keys: 'A red eye means it will ram. Shoot it, or bump it first',
      waves: [{ x: 2895, bikes: [{ from: [-42, -5] }] }, { x: 2790, bikes: [{ from: [-46, 6] }, { from: [-50, -7], not: 'easy' }] }],
      lines: [{ x: 2680, say: [['Juno', 'Push them into the rocks! They drive like my uncle.']] }] },
    { race: 2060, goal: 100, task: 'Shake off the bikes', pad: 'Hold [A] Boost', keys: 'Hold [Space] Boost',
      waves: [{ x: 2540, bikes: [{ role: 'shoot', from: [-60, 4] }, { from: [-46, -6] }] },
        { x: 2400, bikes: [{ from: [-46, 6] }, { from: [-52, -5] }] },
        { x: 2260, say: [['Juno', 'That one\'s in front! It\'s dropping mines. Rude!']], bikes: [{ role: 'drop', from: [-40, 5] }, { from: [-55, 3], not: 'easy' }] },
        { x: 2160, bikes: [{ from: [-45, -4] }, { role: 'shoot', from: [-60, 4], only: 'hard' }] }] },
    { checkpoint: true, at: { x: 2050, z: 0, turn: WEST }, set: { buggy: { x: 2050, dir: -1, speed: 24 }, storm: { level: 0, at: -800 } } },
    { race: 1160, goal: 100, task: 'Shake off the bikes', pad: 'Hold [Y] Look back', keys: 'Hold [F] Look back',
      waves: [{ x: 2020, bikes: [{ from: [-44, 5] }, { from: [-48, -5] }] },
        { x: 1880, bikes: [{ role: 'shoot', from: [-60, 5] }, { from: [-46, -6] }] },
        { x: 1720, bikes: [{ role: 'drop', from: [-40, -5] }, { from: [-48, 6] }] },
        { x: 1580, say: [['Foreman', 'You are fast, marksman. I made them faster.']], bikes: [{ from: [-44, 6] }, { from: [-50, -6] }, { role: 'shoot', from: [-62, 3], not: 'easy' }] },
        { x: 1420, bikes: [{ role: 'drop', from: [-40, 4] }, { from: [-46, -5], not: 'easy' }, { from: [-52, 6], only: 'hard' }] },
        { x: 1290, bikes: [{ role: 'shoot', from: [-58, -5] }, { from: [-46, 5] }] }],
      lines: [{ x: 1790, say: [['Juno', 'You\'re halfway. I can hear my poor suspension from here.']] }] },
    { checkpoint: true, at: { x: 1150, z: 0, turn: WEST }, set: { buggy: { x: 1150, dir: -1, speed: 24 }, storm: { level: 0, at: -700 } } },
    { race: 330, goal: 100, task: 'Shake off the bikes', pad: 'Bikes in front of you break when you hit them', keys: 'Bikes in front of you break when you hit them',
      waves: [{ x: 1120, bikes: [{ from: [-44, 5] }, { from: [-48, -5] }] },
        { x: 1000, bikes: [{ role: 'drop', from: [-40, 3] }, { role: 'shoot', from: [-60, -4], not: 'easy' }] },
        { x: 860, bikes: [{ from: [-44, 6] }, { from: [-46, -6] }, { from: [-54, 2], not: 'easy' }] },
        { x: 700, bikes: [{ role: 'shoot', from: [-60, 4] }, { role: 'drop', from: [-42, -4] }] },
        { x: 560, bikes: [{ from: [-44, 6] }, { from: [-46, -6] }, { role: 'shoot', from: [-60, 3], only: 'hard' }] }],
      lines: [{ x: 640, say: [['Pip', 'I can see your lights! Please drive faster!']] }] },
    { say: [['Juno', 'Okay, tiny problem. The bridge is gone. Hit the boost, and don\'t look down!']] },
    { race: 112, goal: 100, task: 'Jump over the gap', pad: 'Hold [A] all the way up the ramp', keys: 'Hold [Space] all the way up the ramp' },
    { say: [['Juno', 'Woo! Ha! Did you see that? Bikes can\'t jump!']] },
    { park: true, task: 'Drive to the mine' },

    { objective: 1 },
    { checkpoint: true, at: STEP_OUT, set: { crate: 0, storm: { level: 0.42, at: -420 } } },
    { card: ['The Old Mine', 'Find Pip'], storm: { level: 0.42, at: -420 }, say: [
      ['Juno', 'The edge of the storm is already here. You won\'t see much, so listen for engines.'],
      ['Juno', 'I left something in the long crate by the shed. In case of robots.']] },
    { use: SCATTER, within: 2.6, seconds: 0.8, opens: true, sign: 'Crate', busy: 'Opening', task: 'Open the long crate', pad: 'Hold [X] at the crate', keys: 'Hold [E] at the crate' },
    { give: 'scatter', say: [['Juno', 'The Scatter blaster! Wait until you can smell them. Then pull.']] },
    { fight: true, task: 'Stop the bikes', pad: 'Step aside when they charge. Then shoot', keys: 'Step aside when they charge. Then shoot', storm: { level: 0.5 },
      waves: [{ at: 1.5, bikes: [{ from: [60, 20] }, { from: [40, -50] }] }, { at: 9, bikes: [{ from: [-60, 20] }, { from: [70, -6], not: 'easy' }] }, { at: 17, bikes: [{ role: 'shoot', from: [-40, -56] }, { from: [40, 50] }, { from: [-70, 40], only: 'hard' }] }] },
    { say: [['Pip', 'I\'m under the tanks! No, wait. I\'m behind the carts. I\'m the yellow one.']] },
    { find: 0, task: 'Find Pip', pad: 'The storm hides robots. Listen!', keys: 'The storm hides robots. Listen!', storm: { level: 0.66 },
      waves: [{ at: 1, scouts: [{ from: [-60, 40, 90], around: [-30, 9, 44], roam: [8, 2, 6], armed: true }] }, { at: 7, bikes: [{ from: [-80, 34] }] }] },
    { say: [['Pip', 'You came! You really came! And you\'re much taller than I thought.'],
            ['Pip', 'My friends are hiding too. Dot is by the old tower. Tuck is by the blue barrels.']] },
    { checkpoint: true, at: { x: -12, z: 30, turn: WEST }, set: { crate: 1, found: 1, storm: { level: 0.66, at: -400 } } },
    { find: 1, task: 'Find Dot', pad: 'The tower has a red light on top', keys: 'The tower has a red light on top',
      waves: [{ at: 1, bikes: [{ from: [-100, -40] }, { from: [30, 0], not: 'easy' }] }, { at: 6, scouts: [{ from: [-120, 40, -90], around: [-72, 9, -34], roam: [7, 2, 7], armed: true }] }, { at: 14, bikes: [{ role: 'shoot', from: [-100, 20] }] }] },
    { find: 2, task: 'Find Tuck', pad: 'Bikes that hit a wall are dizzy', keys: 'Bikes that hit a wall are dizzy', storm: { level: 0.85 },
      waves: [{ at: 1, rollers: [{ from: [-100, 10], prey: 'wren' }, { from: [-30, 56], prey: 'wren', not: 'easy' }] }, { at: 5, bikes: [{ from: [-20, 40] }, { role: 'shoot', from: [-106, 50] }, { from: [-106, -10], only: 'hard' }] },
        { at: 13, scouts: [{ from: [-150, 40, 80], around: [-94, 9, 48], roam: [6, 2, 6], armed: true }] }] },
    { fight: true, task: 'Clear the yard', pad: '[B] Duck behind the walls', keys: '[C] Duck behind the walls' },
    { say: [['Pip', 'That\'s Tuck! Now only Bean is left, deep in the tunnel. But it\'s full of water.'],
            ['Juno', 'Then we need the pumps. The first one is stuck, because its valves are shut.'],
            ['Juno', 'They\'re across the valley. Lucky you, the storm is taking a breath.']], storm: { level: 0.2 } },

    { objective: 2 },
    { checkpoint: true, at: { x: -84, z: 34, turn: 0.9 }, set: { crate: 1, found: 3, storm: { level: 0.2, at: -330 } }, wind: 2.3 },
    { storm: { level: 0.16 }, wind: 2.3, go: { x: -50, z: -53 }, within: 5, sign: 'Lookout', task: 'Go to the north fence', pad: 'Click [L] Sprint', keys: '[Shift] Sprint',
      ambush: [{ from: [-60, 40, -140], around: [-60, 13, -88], roam: [10, 3, 8], armed: true }] },
    { say: [['Juno', 'See the red lights? Shoot all three. But look at the wind dial first. It\'s wild out there.']] },
    { locks: true, task: 'Shoot the valves open', pad: 'Aim into the wind. Set zero with [\u25B2]', keys: 'Aim into the wind. Set zero with [\u25B2]',
      waves: [{ at: 7, scouts: [{ from: [60, 40, -160], around: [-20, 13, -96], roam: [10, 3, 8], armed: true }] }, { at: 20, bikes: [{ from: [20, -50] }, { from: [-100, -50], not: 'easy' }] },
        { at: 38, scouts: [{ from: [-160, 40, -160], around: [-90, 13, -92], roam: [9, 3, 8], armed: true }], bikes: [{ role: 'shoot', from: [20, -20] }] }, { at: 62, bikes: [{ from: [20, -50] }, { from: [-100, -30] }] }] },
    { pump: 0, use: { x: PUMPS[0].x, z: PUMPS[0].z + 2 }, within: 2.6, seconds: 1.6, starts: true, sign: 'Pump', busy: 'Starting', task: 'Start the first pump', pad: 'Hold [X] at the pump', keys: 'Hold [E] at the pump' },
    { say: [['Juno', 'One down! That sound is the most beautiful thing. Now the other one.'],
            ['Juno', 'Um. The storm is done breathing. Hurry!']], storm: { level: 0.6 } },
    { checkpoint: true, at: { x: -44, z: -40, turn: Math.PI }, set: { crate: 1, found: 3, pumps: 1, valves: false, storm: { level: 0.6, at: -300 } }, wind: 1.4 },
    { pump: 1, use: { x: PUMPS[1].x, z: PUMPS[1].z - 2 }, within: 2.6, seconds: 1.6, sign: 'Pump', busy: 'Starting', task: 'Start the second pump', pad: 'Hold [X] at the pump', keys: 'Hold [E] at the pump',
      ambush: [{ from: [-60, 40, 120], around: [-50, 10, 20], roam: [8, 2, 8], armed: true }], waves: [{ at: 3, bikes: [{ from: [0, 10] }, { from: [-100, 20], not: 'easy' }] }] },
    { say: [['Juno', 'It needs a minute to drink all of that. Don\'t let them break it!']] },
    { checkpoint: true, at: { x: -63, z: 41, turn: 0 }, set: { crate: 1, found: 3, pumps: 1, valves: false, storm: { level: 0.75, at: -290 } }, wind: 1.4 },
    { defend: 70, guard: 'Pump', pump: 1, tough: 1.5, task: 'Protect the pump', pad: 'Stay close. You only see them late', keys: 'Stay close. You only see them late', storm: { level: 0.8 },
      waves: [
        { at: 2, bikes: [{ from: [-10, 50] }, { from: [-104, 20] }], scouts: [{ from: [-60, 40, 130], around: [-62, 10, 72], roam: [8, 2, 6], armed: true, prey: 'beacon' }] },
        { at: 14, rollers: [{ from: [-12, 20], prey: 'beacon' }, { from: [-104, 30], prey: 'beacon' }], scouts: [{ from: [0, 40, 80], around: [-40, 9, 50], roam: [6, 2, 6], armed: true }] },
        { at: 25, bikes: [{ role: 'shoot', from: [-20, -10] }, { from: [-90, -30] }, { from: [0, 30], only: 'hard' }] },
        { at: 36, say: [['Foreman', 'This mine is mine.'], ['Juno', 'Was that a joke? Did it just make a joke?']], rollers: [{ from: [-70, -20], prey: 'beacon' }, { from: [-30, 0], prey: 'beacon' }, { from: [-100, 56], prey: 'beacon', not: 'easy' }], scouts: [{ from: [-120, 40, 100], around: [-86, 10, 58], roam: [7, 2, 6], armed: true, prey: 'beacon' }] },
        { at: 48, bikes: [{ from: [-10, 50] }, { from: [-104, 10] }] },
        { at: 57, rollers: [{ from: [-10, 34], prey: 'beacon' }, { from: [-104, 44], prey: 'beacon', not: 'easy' }], scouts: [{ from: [-60, 40, 130], around: [-62, 10, 72], roam: [8, 2, 6], armed: true, prey: 'beacon', not: 'easy' }] }] },
    { say: [['Juno', 'The tunnel is dry! Go and get Bean.']] },
    { find: 3, task: 'Get Bean out of the tunnel', pad: 'Follow the rails', keys: 'Follow the rails', storm: { level: 0.55 }, waves: [{ at: 2, bikes: [{ from: [-60, 10] }, { from: [-60, -40], not: 'easy' }] }] },

    { objective: 3 },
    { checkpoint: true, at: { x: -105.3, z: 4.3, turn: EAST }, set: { crate: 1, found: 4, pumps: 2, valves: false, storm: { level: 0.45, at: -260 } } },
    { storm: { level: 0.45, at: -260, to: -118, speed: 7 }, say: [['Juno', 'Wren, look behind you. That\'s not a hill. That\'s the storm!']] },
    { use: { x: PARK.x, z: PARK.z + 1.4 }, within: 3.6, seconds: 0.35, board: true, sign: 'Buggy', busy: 'Getting in', task: 'Run to the buggy', pad: 'Click [L] Sprint. Hold [X] to get in', keys: '[Shift] Sprint. Hold [E] to get in',
      waves: [{ at: 1, bikes: [{ from: [-40, -20] }, { from: [-10, 30], not: 'easy' }] }] },
    { checkpoint: true, at: { x: PARK.x + 2, z: 0, turn: EAST }, set: { buggy: { x: PARK.x + 2, dir: 1 }, ride: true, crate: 1, found: 4, pumps: 2, valves: false, storm: { level: 0.12, at: -75 } } },
    { storm: { level: 0.12, at: -75 }, say: [['Pip', 'Everybody\'s in! Go, go, go!'], ['Juno', 'You know the way. And you know the jump!']] },
    { race: 170, goal: RACE.home, flee: FLEE, task: 'Outrun the storm', pad: 'Hold [A] Boost over the gap', keys: 'Hold [Space] Boost over the gap' },
    // Three parts, and the buggy is as good as new after each one. most: how many bikes there are at once
    { race: 560, goal: RACE.home, flee: FLEE, most: MOST, task: 'Outrun the storm', pad: 'Every bike you break fills the boost', keys: 'Every bike you break fills the boost',
      waves: [{ x: 230, bikes: [{ from: [45, 6] }, { from: [60, -6] }] }, { x: 390, bikes: [{ role: 'drop', from: [40, 4] }, { from: [55, -5], not: 'easy' }] }] },
    { checkpoint: true, at: { x: 560, z: 0, turn: EAST }, set: { buggy: { x: 560, dir: 1, speed: 26 }, ride: true, crate: 1, found: 4, pumps: 2, valves: false, storm: { level: 0.12, at: 470 } } },
    { race: 960, goal: RACE.home, flee: FLEE, most: MOST, task: 'Outrun the storm', pad: 'Storm too close? Hold [A] Boost', keys: 'Storm too close? Hold [Space] Boost',
      waves: [{ x: 600, say: [['Pip', 'It\'s eating the road! Can it do that?']], bikes: [{ from: [-20, 6] }, { from: [55, -6] }] }, { x: 760, bikes: [{ role: 'shoot', from: [50, 5] }, { from: [60, -5], not: 'easy' }] },
        { x: 860, bikes: [{ from: [55, 6], only: 'hard' }, { from: [60, -7], only: 'hard' }] }] },
    { checkpoint: true, at: { x: 960, z: 0, turn: EAST }, set: { buggy: { x: 960, dir: 1, speed: 26 }, ride: true, crate: 1, found: 4, pumps: 2, valves: false, storm: { level: 0.12, at: 870 } } },
    { race: RACE.home, goal: RACE.home, flee: FLEE, most: MOST, task: 'Outrun the storm', pad: 'Storm too close? Hold [A] Boost', keys: 'Storm too close? Hold [Space] Boost',
      waves: [{ x: 1000, bikes: [{ from: [50, 6] }, { from: [60, -6] }, { role: 'shoot', from: [60, 0], only: 'hard' }] }, { x: 1180, bikes: [{ role: 'drop', from: [40, 3] }, { from: [58, -6], not: 'easy' }] }],
      lines: [{ x: 1080, say: [['Juno', 'I can see you! Keep that pedal down!']] }] },
    { storm: { to: -2000, speed: 60 }, calm: true, say: [
      ['Juno', 'You did it! The storm is turning back. And my buggy is still in one piece! Mostly.'],
      ['Pip', 'We found something in the tunnel, Wren. A map. It shows a factory. The lights are on.'],
      ['Foreman', 'Bikes. Walkers. Scouts. I can make more every night. Can you?'],
      ['Juno', 'Robots building robots. Okay. That\'s where we go next.']], wait: true },
  ],
}, {
  id: 'night-shift',
  number: 5,
  title: 'Night Shift',
  briefing: 'Pip\'s map leads to a factory. The Foreman builds its robots there, all night long. Sneak in and turn off the lights!',
  objectives: ['Make a dark path', 'Cut the power', 'Steal the plans', 'Get out', 'Reach the edge'],
  bonus: 'No alarm before you have the plans',
  star: 'alarms',
  place: 'factory',
  more: ['leap'],                // the roof, which is a place of its own
  intro: { place: 'The factory', note: 'Somewhere on Pip\'s map', say: [
    ['Pip', 'There it is, on my map. A big square with a skull on it. I drew the skull.'],
    ['Juno', 'So that\'s where they come from. It builds them all night, and nobody ever turned it off. Until now.']],
    shots: [{ from: [150, 60, 210], to: [70, 26, 130], at: [0, 60, -100], then: [0, 30, -60] },
      { from: [-20, 16, 100], to: [-31, 5, 34], at: [-30, 8, 0], then: [-36, 2, 0] }] },
  quiet: true,                   // the Surveyor is muffled
  sight: 0.8,                    // at night the walkers do not see as far
  walkers: { normal: { atOnce: 3, climbers: 2, aimTime: 0.95, boltDamage: 12.5 }, hard: { atOnce: 4, climbers: 3, aimTime: 0.85 } },   // tougher here than in the other missions
  ending: 'You have the plans, and they show where the Foreman hides. And you jumped off his roof to get them. Next stop: the snow in the far north.',
  guns: ['surveyor', 'carbine'],
  gives: 'arc',
  wind: 0,
  alarm: { say: [['Juno', 'They know you\'re there! Scouts, coming over the roof!']] },
  // Who comes when the alarm goes off inside. Only the first two times.
  help: {
    say: [['Pip', 'Uh oh. The wall just opened, and something is coming out.']],
    light: [{ walk: [[-46, -61]] }, { walk: [[46, -61]], not: 'easy' }], dark: [{ walk: [[-46, -61]] }],
  },
  patrols: {
    yard: [
      { walk: [[-2, 66], [-14, 74]], stop: 3.5 },
      { walk: [[-30, 38], [-36, 24]], stop: 3 },
      { walk: [[-26, 8], [-42, 14]], stop: 4 },
      { walk: [[8, 44], [22, 34]], stop: 3, not: 'easy' },
      { walk: [[-16, 24], [-28, 20]], stop: 3, only: 'hard' }],
    hall: [
      { walk: [[-10, -16], [-25, -16]], stop: 3 },
      { walk: [[0, -16], [0, -42]], stop: 3 },
      { y: UP, walk: [[28, -28], [-22, -28]], stop: 4 },
      { walk: [[-38, -44], [-38, -58]], stop: 3, not: 'easy' },
      { walk: [[34, -50], [22, -50]], stop: 3, only: 'hard' }],
    shields: [
      { shield: true, walk: [[8, -59.6], [-10, -59.6]], stop: 3 },
      { shield: true, walk: [[42, -34], [42, -23]], stop: 3 },
      { shield: true, walk: [[-40, -48], [-40, -36]], stop: 3, not: 'easy' },
      { walk: [[-10, -68], [2, -68]], stop: 4, not: 'easy' }],
    dark: [
      { walk: [[-14, -59.6], [14, -59.6]], stop: 2 },
      { shield: true, walk: [[0, -40], [0, -56]], stop: 3 },
      { walk: [[22, -67.5], [9, -67.5]], stop: 3 },
      { walk: [[-24, -67.5], [-9, -67.5]], stop: 3, not: 'easy' },
      { shield: true, walk: [[-26, -42], [-26, -49]], stop: 3, only: 'hard' }],
  },
  steps: [
    { objective: 0 },
    { checkpoint: true, at: { x: HILL.x, z: HILL.z, turn: 0 }, set: { patrols: ['yard'] } },
    { say: [['Pip', 'Okay! See the green lights? Those are cameras. They only see you where it\'s bright.'],
            ['Juno', 'So make it dark. Your rifle still has its sock on.']] },
    { locks: ['path', 'cameras'], task: 'Shoot out the lamps and cameras', pad: 'Click [R] Night vision', keys: '[N] Night vision' },
    { say: [['Pip', 'It\'s so dark now. I love it. Go to the little door on the left!']] },
    { go: { x: -36, z: 5 }, within: 4, sign: 'Side door', task: 'Sneak to the side door', pad: 'Stay in the dark, and [B] crouch', keys: 'Stay in the dark, and [C] crouch' },
    { use: { x: -33.5, z: 1.6 }, within: 2.6, seconds: 3, gate: 1, sign: 'Door', high: 1.9, busy: 'Pip is trying numbers', task: 'Open the door', pad: 'Hold [X] at the door', keys: 'Hold [E] at the door' },
    { say: [['Pip', 'The code was one, two, three, four. Robots are so silly.']] },

    { objective: 1 },
    { go: { x: -36, z: -7 }, within: 3, sign: 'Inside', task: 'Go inside' },
    { checkpoint: true, at: { x: -36, z: -7, turn: 0 }, set: { gate: 1, path: true, cameras: true, patrols: ['hall'] } },
    { say: [['Juno', 'Look at that. Hundreds of them. It never told us it was building an army.'],
            ['Pip', 'There\'s a long box on the other side. My map says: do not touch. So touch it!']] },
    { use: CASE_ARC, within: 3, seconds: 1, opens: true, sign: 'Case', busy: 'Opening', task: 'Find the long box', pad: 'Stairs go up to the walkways', keys: 'Stairs go up to the walkways' },
    { give: 'arc' },
    { checkpoint: true, at: { x: 22, z: -60.4, turn: 0.6 }, set: { gate: 1, crate: 1, path: true, cameras: true, patrols: ['shields'] } },
    { say: [['Juno', 'The Arc launcher! It throws lightning. Three shots, and then it needs a rest.'],
            ['Juno', 'You\'ll like it, because the new ones carry shields.']] },
    { locks: ['power'], task: 'Break the power boxes', pad: '[RB] Arc launcher. It rips shields off', keys: '[Q] Arc launcher. It rips shields off' },
    { dark: true },
    { say: [['Pip', 'Lights out! Night night, factory.']] },

    { objective: 2 },
    { checkpoint: true, at: { x: 34, z: -69, turn: Math.PI / 2 }, set: { gate: 1, crate: 1, path: true, cameras: true, power: NO_POWER, dark: true, patrols: ['dark'] } },
    { say: [['Juno', 'Now they only see what\'s in their own light. But you see everything.']] },
    { go: { x: 13.5, y: UP, z: -81 }, within: 3, sign: 'Control room', task: 'Sneak up to the control room', pad: 'Click [R] Night vision', keys: '[N] Night vision', other: { x: -13.5, y: UP, z: -81 } },
    { use: { x: DESK.x, y: UP, z: DESK.z + 1.2 }, within: 2.4, seconds: 2, sign: 'Computer', high: 2.1, busy: 'Plugging in Pip', task: 'Plug in Pip\'s box', pad: 'Hold [X] at the desk', keys: 'Hold [E] at the desk' },
    { loud: true },
    { red: true },
    { checkpoint: true, at: { x: 0, y: UP, z: -79.4, turn: Math.PI }, set: { gate: 1, crate: 1, path: true, cameras: true, power: NO_POWER, red: true } },
    { loud: true },
    { say: [['Pip', 'I\'m in! Wow, so many files. Oh. It noticed me.'],
            ['Foreman', 'Marksman in my house. Wake up. All of you.']] },
    { copies: 70, task: 'Guard Pip\'s box', pad: 'Red switches stop the belts for a while', keys: 'Red switches stop the belts for a while',
      waves: [
        { at: 3, guards: [{ rides: 4, walk: [[0, 0]] }] },
        { at: 9, guards: [{ rides: 5, walk: [[0, 0]] }] },
        { at: 18, say: [['Pip', 'Some of them know the stairs! Watch the doors!']], guards: [{ rides: 4, walk: [[0, 0]], route: UPSTAIRS(-1) }] },
        { at: 28, guards: [{ rides: 5, walk: [[0, 0]], shield: true }, { rides: 4, walk: [[0, 0]], not: 'easy' }] },
        { at: 37, say: [['Pip', 'Halfway! It has drawings of everything in here!']], guards: [{ rides: 5, walk: [[0, 0]], route: UPSTAIRS(1) }, { rides: 4, walk: [[0, 0]], not: 'easy' }] },
        { at: 48, guards: [{ rides: 4, walk: [[0, 0]], shield: true, not: 'easy' }, { rides: 5, walk: [[0, 0]] }] },
        { at: 57, guards: [{ rides: 4, walk: [[0, 0]], route: UPSTAIRS(-1), not: 'easy' }, { rides: 5, walk: [[0, 0]], route: UPSTAIRS(1), only: 'hard' }] }] },
    { say: [['Pip', 'Got it! I got the plans! And I told these ones to take a nap.'],
            ['Juno', 'Then get out of there. The back door leads to the lift.']] },
    { calm: true },

    { objective: 3 },
    { exit: 1 },
    { checkpoint: true, at: { x: 0, y: UP, z: -84.4, turn: 0 }, set: { gate: 1, crate: 1, exit: 1, path: true, cameras: true, power: NO_POWER, red: true } },
    { loud: true },
    { go: { x: 0, y: UP, z: -90.6 }, within: 1.6, sign: 'Platform', high: 1.6, task: 'Get on the platform' },
    { rides: true },
    { say: [['Pip', 'It moves! Hold on! Duck when something comes at your head!']] },
    { along: BOTTOM, task: 'Ride through the machines', waves: [
      { along: 4, guards: [POST(0, { door: 0 }), POST(1, { door: 0 })] },
      { along: 50, guards: [POST(2), POST(3), POST(4, { shield: true, not: 'easy' })] },
      { along: 64, say: [['Foreman', 'You are on my belt. Everything on my belt gets pressed.']] }] },

    { checkpoint: true, at: { x: 0, y: UP, z: -212, turn: 0 }, set: { gate: 1, crate: 1, exit: 1, path: true, cameras: true, power: NO_POWER, red: true, ride: BOTTOM } },
    { loud: true },
    { say: [['Juno', 'And now up! There are robots all the way to the sky. Look up, Wren!']] },
    { along: WHOLE - 10, task: 'Ride up to the roof', waves: [
      { along: BOTTOM + 2, guards: [LEDGE_POST(0, { door: 1 }), LEDGE_POST(1, { door: 1 }), LEDGE_POST(2, { door: 1, not: 'easy' })] },
      { along: BOTTOM + 59, guards: [LEDGE_POST(3, { door: 2 }), LEDGE_POST(4, { door: 2 }), LEDGE_POST(5, { door: 2, shield: true, not: 'easy' })] },
      { along: BOTTOM + 103, guards: [LEDGE_POST(6), LEDGE_POST(7), LEDGE_POST(8, { shield: true, not: 'easy' })] },
      { along: BOTTOM + 128, say: [['Pip', 'I can see the sky on your camera! It\'s right there!']] }] },

    // Just below the roof it gets dark, and the lift comes out on the real roof
    { calm: true },
    { curtain: 1 },
    { move: 'leap', at: FROM_LIFT },
    { objective: 4 },
    { checkpoint: true, at: FROM_LIFT, set: { place: 'leap' } },
    { loud: true },
    { curtain: 0 },
    { lift: true },
    { card: ['The roof', '180 meters up'] },
    { say: [['Foreman', 'The stairs are gone. The lift is gone. There is no way down, Marksman.'],
            ['Pip', 'Um. Wren? There is one way down. But you won\'t like it.']] },
    { go: { x: CORNER.x, y: CORNER.y, z: CORNER.z }, within: 8.4, sign: 'This way', high: 3, task: 'Run to the edge', fire: true, pad: 'Click [L] Sprint! Blue is safe, orange burns', keys: '[Shift] Sprint! Blue is safe, orange burns', waves: [
      { way: 9, say: [['Juno', 'He\'s blowing up his own roof! Run, Wren! Follow the blue lights!']] },
      { way: 14, scouts: [ROOF_SCOUT(46, -9), ROOF_SCOUT(52, 10, { only: 'hard' })] },
      { way: 34, guards: [ROOF_GUARD(60, 10)] },
      { way: 58, guards: [ROOF_GUARD(92, -9), ROOF_GUARD(96, 9, { not: 'easy' })], scouts: [ROOF_SCOUT(100, 8, { only: 'hard' })] }] },
    // Halfway, at the last corner
    { checkpoint: true, at: CORNER, set: { place: 'leap', edge: true } },
    { loud: true },
    { go: { x: 0, y: TOWER.high, z: -24 }, within: 8.4, sign: 'The edge', high: 3, task: 'Run to the edge', fire: true, pad: 'Click [L] Sprint! Blue is safe, orange burns', keys: '[Shift] Sprint! Blue is safe, orange burns' },
    { checkpoint: true, at: FROM_EDGE, set: { place: 'leap', edge: true } },
    { loud: true },
    { say: [['Pip', 'I can see the edge! And behind the edge I can see... nothing!']] },
    { go: { x: 0, y: TOWER.high, z: 17.5 }, within: 8.6, sign: 'The edge', high: 1.6, task: 'Go to the edge', waves: [
      { at: 0.1, guards: [ROOF_GUARD(98, -5), ROOF_GUARD(98, 5), ROOF_GUARD(92, 0, { not: 'easy' })] }] },
    { jump: { edge: { say: [['Foreman', 'This is the end of my roof, Marksman. Give me the plans.'], ['Pip', 'It\'s only water down there. Very, very, VERY far down.']] },
        air: { say: [['Pip', 'She jumped! Juno! She really JUMPED!']] },
        made: { say: [['Pip', 'You... made it.'], ['Wren', 'Got the plans, didn\'t I?']] } } },
  ],
}, {
  id: 'cold-signal',
  number: 6,
  title: 'Cold Signal',
  briefing: 'The plans show it: the Foreman talks to his robots through three antennas, in a valley full of snow. No antennas, no orders. Dress warm!',
  objectives: ['Set up camp', 'Drop the antenna', 'Hold the camp', 'Drop the steel one', 'Drop the last one'],
  bonus: 'No misses on the last antenna',
  star: 'wasted',
  place: 'valley',
  intro: { place: 'Cold Valley', note: 'Far up north', say: [
    ['Juno', 'Three antennas. That is how the Foreman tells his robots what to do. All of them, everywhere.'],
    ['Pip', 'So if they fall over, the robots go... huh?']],
    shots: [{ from: [-150, 46, -250], to: [-60, 52, -300], at: [-82, 24, -500], then: [60, 20, -800] },
      { from: [74, 9, 108], to: [62, 4, 95], at: [22, 3, 46], then: [30, 3, 52], share: 0.8 }] },
  gives: 'rail',
  grown: { from: 23, at: 22 },   // an update added the other two antennas after that spot. Checkpoints before it are still good
  ending: 'All three antennas lie in the snow. The robots hear nothing any more. But the mountain heard it all. Next stop: down, and fast! (Coming soon!)',
  guns: ['longbow', 'carbine', 'surveyor'],
  wind: 0.75,
  steps: [
    { checkpoint: true, loud: true, at: SNOW_START, set: {} },
    { objective: 0 },
    { say: [['Juno', 'It is minus thirty up there. Find a spot with a good view, and make it cozy.']] },
    { go: SNOW_CAMP, within: 7, sign: 'Ridge', task: 'Go up to the ridge', pad: 'Click [L] Sprint', keys: '[Shift] Sprint' },
    { say: [['Pip', 'Whoa. The sky is green! Is it sick?']] },
    { use: { x: TENT.x, z: TENT.z }, within: 3.6, seconds: 1.2, builds: 1, sign: 'Tent', busy: 'Putting up the tent', task: 'Put up the tent', pad: 'Hold [X] at the sign', keys: 'Hold [E] at the sign' },
    { use: { x: HEATER.x, z: HEATER.z }, within: 2.8, seconds: 0.8, builds: 2, sign: 'Heater', busy: 'Lighting the heater', task: 'Light the heater', pad: 'Hold [X] at the sign', keys: 'Hold [E] at the sign' },
    { say: [['Juno', 'Now you live there. The crates at the edge are for your rifle. Lay it down, and it holds still.']] },
    { rest: true, task: 'Rest the rifle on the crates', pad: 'Stand behind the crates, hold [LT]', keys: 'Stand behind the crates, hold right mouse' },

    { objective: 1 },
    { checkpoint: true, loud: true, at: { x: 0, z: -12.2, turn: 0.17 }, set: { camp: 2 } },
    { say: [['Juno', 'Five hundred meters. See the orange hearts? Break all three, and it falls. The one on the dish swings, so shoot ahead of it.']] },
    { locks: ['antenna1'], task: 'Break the weak spots', pad: '[LT] + [\u25B2] Set zero to 500', keys: 'While aiming, [\u25B2] Set zero to 500', waves: [
      { left: 2, say: [['Foreman', 'Marksman. You again. Remove her from my snow.']], scouts: [SNOW_SCOUT(-13, -26), SNOW_SCOUT(15, -24, { not: 'easy' })] },
      { left: 1, scouts: [SNOW_SCOUT(16, -20), SNOW_SCOUT(-15, -18, { not: 'easy' }), SNOW_SCOUT(0, -30, { only: 'hard' })] }] },
    { falls: 0, wait: 3 },
    { say: [['Pip', 'TIMBERRR!'], ['Juno', 'One down! Uh, Wren? Half the valley just woke up. They are walking to your tent.']] },

    { objective: 2 },
    { checkpoint: true, loud: true, at: { x: 0, z: -9.5, turn: 0 }, set: { camp: 2, fallen: 1 } },
    { hold: true, task: 'Hold the camp', pad: 'Shoot them while they are far away', keys: 'Shoot them while they are far away', waves: [
      { at: 1, guards: [COMES('left'), COMES('left', -7), COMES('left', 6, { only: 'hard' })] },
      { at: 4, say: [['Juno', 'Left side, down in the snow! They have a long way to walk. Use it.']] },
      { at: 15, guards: [COMES('right'), COMES('right', 7)] },
      { at: 26, scouts: [SNOW_SCOUT(-14, -20), SNOW_SCOUT(14, -22, { not: 'easy' })] },
      { at: 34, say: [['Pip', 'Behind you! They found the path!']], guards: [COMES('behind'), COMES('woods', 0, { not: 'easy' }), COMES('behind', 5, { only: 'hard' })] }] },
    { say: [['Juno', 'That was the first half. Load everything you have!']] },
    { checkpoint: true, loud: true, at: { x: 0, z: -9.5, turn: 0 }, set: { camp: 2, fallen: 1 } },
    { hold: true, task: 'Hold the camp', pad: 'Shoot them while they are far away', keys: 'Shoot them while they are far away', waves: [
      { at: 1, guards: [COMES('middle'), COMES('middle', 7), COMES('middle', -7, { not: 'easy' }), COMES('left', 0, { only: 'hard' })] },
      { at: 14, scouts: [SNOW_SCOUT(0, -24), SNOW_SCOUT(18, 10, { not: 'easy' })] },
      { at: 20, say: [['Foreman', 'She is only one human. Send more.']], guards: [COMES('left'), COMES('right'), COMES('left', -8, { not: 'easy' }), COMES('right', 8, { only: 'hard' })] },
      { at: 34, guards: [COMES('woods'), COMES('behind', 0, { not: 'easy' })], scouts: [SNOW_SCOUT(-16, 4, { not: 'easy' }), SNOW_SCOUT(16, 6, { only: 'hard' }), SNOW_SCOUT(0, 18, { only: 'hard' })] }] },
    { calm: true },
    { say: [['Juno', 'Quiet. All quiet! And your tent is still standing. That is a very good tent.']], wait: true },

    { objective: 3 },
    { checkpoint: true, loud: true, at: { x: 2, z: -4, turn: -2.4 }, set: { camp: 2, fallen: 1 } },
    { say: [['Juno', 'The next one has steel over its hearts. Bullets just go ping. So Pip and I built you something.']], wait: true },
    { say: [['Pip', 'Look up! Look up!']] },
    { drops: true, task: 'Look up!', pad: 'A present, by parachute', keys: 'A present, by parachute' },
    { use: { x: CANNON.x, z: CANNON.z }, within: 2.9, seconds: 0.9, takes: true, sign: 'Rail cannon', busy: 'Picking it up', task: 'Take the rail cannon', pad: 'Hold [X] at the sign', keys: 'Hold [E] at the sign' },
    { give: 'rail' },
    { say: [['Juno', 'Hold the trigger until the ring is full. Then let go. It goes through steel, and through their shields.']] },
    { checkpoint: true, loud: true, at: { x: 0, z: -12.2, turn: -0.26 }, set: { camp: 2, fallen: 1, cannon: 'taken' } },
    { locks: ['antenna2'], task: 'Break the steel antenna', pad: 'Set zero to 850. Hold [RT], then let go', keys: 'Set zero to 850. Hold left mouse, then let go', waves: [
      { left: 2, scouts: [SNOW_SCOUT(14, -24), SNOW_SCOUT(-12, -26, { not: 'easy' })] },
      { left: 1, say: [['Foreman', 'That gun was mine. She built it from MY parts.']], guards: [SHIELDS('middle')], scouts: [SNOW_SCOUT(-16, -20, { not: 'easy' }), SNOW_SCOUT(2, -30, { only: 'hard' })] }] },
    { falls: 1, wait: 3 },
    { say: [['Pip', 'It fell on a tree! Sorry, tree.'], ['Juno', 'Shield units, lots of them! Your bullets stop at the shields. The cannon does not.']] },
    { checkpoint: true, loud: true, at: { x: 0, z: -9.5, turn: 0 }, set: { camp: 2, fallen: 2, cannon: 'taken' } },
    { hold: true, task: 'Hold the camp', pad: 'Rail cannon: right through the shields', keys: 'Rail cannon: right through the shields', waves: [
      { at: 1, guards: [SHIELDS('middle'), SHIELDS('middle', 8), SHIELDS('left', 0, { not: 'easy' })] },
      { at: 12, scouts: [SNOW_SCOUT(-14, -20), SNOW_SCOUT(13, -22, { not: 'easy' })] },
      { at: 18, guards: [SHIELDS('right'), COMES('right', 7), COMES('right', -7, { only: 'hard' })] },
      { at: 30, guards: [SHIELDS('left', 7, { not: 'easy' })], scouts: [SNOW_SCOUT(0, -24, { only: 'hard' })] }] },
    { say: [['Juno', 'More of them, from the woods behind you!']] },
    { checkpoint: true, loud: true, at: { x: 0, z: -4, turn: 2.9 }, set: { camp: 2, fallen: 2, cannon: 'taken' } },
    { hold: true, task: 'Hold the camp', pad: 'Rail cannon: right through the shields', keys: 'Rail cannon: right through the shields', waves: [
      { at: 1, guards: [SHIELDS('behind'), COMES('woods'), COMES('behind', 5, { not: 'easy' })] },
      { at: 14, guards: [SHIELDS('left'), SHIELDS('right', 0, { not: 'easy' })] },
      { at: 24, guards: [SHIELDS('middle'), SHIELDS('middle', -6, { only: 'hard' })], scouts: [SNOW_SCOUT(0, -24, { not: 'easy' }), SNOW_SCOUT(17, 8, { only: 'hard' })] }] },

    { objective: 4 },
    { checkpoint: true, loud: true, at: { x: 0, z: -12.2, turn: 0.05 }, set: { camp: 2, fallen: 2, cannon: 'taken' }, wind: LAST_WIND, across: true },
    { say: [['Juno', 'The last one: twelve hundred meters. The cannon does not reach it, so take the Longbow.'],
            ['Juno', 'And there is wind now, from the side. Look at the arrow, and aim a little against it.']] },
    { locks: ['antenna3'], counts: true, task: 'Break the last antenna', pad: 'Longbow, zero 1200. Aim against the wind', keys: 'Longbow, zero 1200. Aim against the wind', waves: [
      { left: 2, scouts: [SNOW_SCOUT(-13, -24), SNOW_SCOUT(14, -24, { only: 'hard' })] },
      { left: 1, say: [['Foreman', 'Stop. Marksman, STOP. You do not know what you are doing.']], scouts: [SNOW_SCOUT(13, -22), SNOW_SCOUT(-15, -16, { not: 'easy' })], guards: [SHIELDS('middle', 0, { not: 'easy' })] }] },
    { falls: 2, wait: 3 },
    { calm: true },
    { say: [['Pip', 'We did it! No more signal! They all just... stopped.'],
            ['Juno', 'Three out of three. Wren, that was twelve hundred meters. I will tell everybody.'],
            ['Pip', 'Uh, Juno? Why is the mountain growling?']], wait: true },
  ],
}];
