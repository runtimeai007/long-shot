// Missions are lists of steps, played from top to bottom by js/mission.js.
//
// say         radio lines: [who, text]. wait: true holds the mission until they finish.
// objective   moves the objective counter (0 is the first)
// checkpoint  saves the mission here. at is where Wren starts again.
// plates      steel targets to hit, by distance. limit: seconds to hit them all, for each level
// scouts      robots to disable. If the alarm time runs out, the backup flies in too.
// go          a place to walk to. ambush: scouts that attack on the way
// use         hold a button at a place
// defend      protect the beacon while its power fills up. waves arrive at the given second.
// beam        the beacon lights up
//
// Scouts: from is where they fly in, around is the middle of their patrol and roam is how far
// they wander from it. The middle number is always height above the ground. only: 'hard' means they
// stay away on the other levels.
// After changing what somebody says, run tools/make-voices.py to record it again.
// Hints: words in [brackets] are drawn as buttons.
import { FIRING_LINE } from './range.js';

const line = { ...FIRING_LINE, turn: -Math.PI / 2 };
const BEACON = { x: 0, z: -16 };

// The next mission on the list, which is not made yet.
export const COMING = { number: 2, title: '???', note: 'Still digging out the map for this one.' };

export const MISSIONS = [{
  id: 'first-light',
  number: 1,
  title: 'First Light',
  briefing: 'Wren, let\'s see if that dusty old Surveyor still shoots straight. Quiet morning. What could go wrong?',
  objectives: ['Warm up', 'Drop the scouts', 'Save the beacon'],
  bonus: 'Miss nothing',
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
    { go: BEACON, within: 9, task: 'Run to the beacon', pad: 'Click [L] Sprint', keys: '[Shift] Sprint',
      ambush: [{ from: [330, 60, 60], around: [92, 16, 20], roam: [9, 3, 10], armed: true }] },
    { use: BEACON, within: 3.6, seconds: 4, task: 'Restart the beacon', pad: 'Hold [X] at the beacon', keys: 'Hold [E] at the beacon' },
    { say: [['Juno', 'It\'s waking up! Give it two minutes.'],
            ['Juno', 'Every scout around just turned to look at you. Keep them off it!']] },
    { defend: 120, task: 'Protect the beacon', pad: 'Duck behind the low walls', keys: 'Duck behind the low walls',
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
}];
