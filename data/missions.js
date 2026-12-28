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
// beam        the beacon lights up
// drive       the convoy starts driving: [where to (x), how fast]. It keeps going during the next steps.
// arrive      wait until the convoy has passed this x. clear: true also waits until every robot is gone
// locks       shoot the locks off the bridge
// rollers     bombs that roll down the road from x = from[0], or start somewhere else: [x, z]
// honk        the haulers say hi
// patrol      a group of walkers from the mission's patrols starts its round. It keeps going during the next steps.
// walkers     break every walker of that group
// gate        1 opens the gate, also in a use step
// loud        from here on it does not matter if Wren is seen
//
// Any step with a task can have waves of robots and lines on the radio. They come at a second (at), or when
// the convoy gets to a place (x). guard shows the health of what Wren protects. sign and high: the marker at a place.
// checkpoint's set says how the place is at that moment (see reset in js/canyon.js and js/mountain.js). Its patrols are
// the walkers that are still ahead.
//
// Walkers: walk lists the spots [x, z] they go to, back and forth, or round and round with loop. stop: seconds they
// wait at each one. far: a lookout across the valley. climbers climb up from the spot in climbs, and know where Wren is.
// With prey: 'beacon' they shoot at the tower, until Wren hits them.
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

const line = { ...FIRING_LINE, turn: -Math.PI / 2 };
const BEACON = { x: 0, z: -16 };
const WEST = Math.PI / 2, EAST = -Math.PI / 2;     // which way Wren looks at a checkpoint

// Where walkers climb up to the tower in Mission 3
const WEST_SIDE = { climbs: [-98, -112], walk: [[-90, -106]] }, EAST_SIDE = { climbs: [-55, -104], walk: [[-64, -102]] }, LEFT_SIDE = { climbs: [-104, -92], walk: [[-93, -96]] };
const FAR_SIDE = { climbs: [-70, -122], walk: [[-73, -112]] }, BACK_SIDE = { climbs: [-88, -124], walk: [[-84, -113]] }, FRONT_SIDE = { climbs: [-57, -84], walk: [[-66, -89]] };

// The next mission on the list, which is not made yet.
export const COMING = { number: 4, title: '???', note: 'Pack goggles. And a broom. Mostly the broom.' };

export const MISSIONS = [{
  id: 'first-light',
  number: 1,
  title: 'First Light',
  briefing: 'Wren, let\'s see if that dusty old Surveyor still shoots straight. Quiet morning. What could go wrong?',
  objectives: ['Warm up', 'Drop the scouts', 'Save the beacon'],
  bonus: 'Miss nothing',
  star: 'misses',                // what the bonus star needs: no 'misses', or a 'convoy' that never drops below the number in keep
  place: 'outpost',
  ending: 'The beacon is shining over the whole moon. Now, who on earth is the Foreman?',
  guns: ['surveyor', 'spark'],   // what Wren carries
  wind: 0.6,                     // gentle, because this is where the player learns
  steps: [
    { objective: 0 },
    { checkpoint: true, at: line },
    { say: [['Juno', 'Morning, Wren! You\'re up before the sun. Again.'],
            ['Juno', 'Go on then. Let\'s hear if that old rifle still sings.']] },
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
  boltShare: 0.45,               // how much of a bolt's damage gets through to the convoy
  ending: 'Air, batteries and three very proud haulers. But the Foreman says it is building something, just for you.',
  guns: ['surveyor', 'spark'],
  gives: 'carbine',
  wind: 0.8,
  steps: [
    { objective: 0 },
    { checkpoint: true, at: { ...START, turn: WEST }, set: { convoy: 420 } },
    { say: [['Juno', 'Welcome to Rust Canyon! Best view on the moon, worst road.'],
            ['Juno', 'I left you a present. Look in the orange crate.']] },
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
  quiet: true,                   // the Surveyor is muffled
  ending: 'The tower works, the walkers are asleep, and somebody answered. We have friends out there, Wren.',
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
    { say: [['Juno', 'Shh! The Foreman said it would send something that climbs. Well, here they are. Walkers.'],
            ['Juno', 'I put a sock on your rifle. Now it barely makes a sound.']] },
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
}];
