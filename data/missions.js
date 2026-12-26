// Missions are lists of steps, played from top to bottom by js/mission.js.
//
// say         radio lines: [who, text]. wait: true holds the mission until they finish.
// objective   moves the objective counter (0 is the first)
// checkpoint  saves the mission here. at is where Wren starts again.
// plates      steel targets to hit, by distance
// scouts      robots to disable. If the alarm time runs out, the backup flies in too.
// go          a place to walk to
// use         hold a button at a place
// defend      protect the beacon while its power fills up. waves arrive at the given second.
// beam        the beacon lights up
//
// Scouts: from is where they fly in, around is the middle of their patrol and roam is how far
// they wander from it. The middle number is always height above the ground.
// Hints: words in [brackets] are drawn as buttons.
import { FIRING_LINE } from './range.js';

const line = { ...FIRING_LINE, turn: -Math.PI / 2 };
const BEACON = { x: 0, z: -16 };

export const MISSIONS = [{
  id: 'first-light',
  number: 1,
  title: 'First Light',
  place: 'Training ridge, sunrise',
  briefing: 'You are Wren, the outpost\'s marksman. The old Surveyor rifle has been in storage for years. Juno, the engineer, wants to know if it still shoots straight. It should be a quiet morning.',
  objectives: ['Practice shooting', 'Disable the scouts', 'Restart the beacon'],
  wind: 0.45,                    // gentle, because this is where the player learns
  steps: [
    { objective: 0 },
    { checkpoint: 'The firing line', at: line },
    { say: [['Juno', 'Wren, this is Juno. Radio check. You\'re up before the sun again.'],
            ['Juno', 'Nobody has fired that old Surveyor in years. Let\'s see if it still shoots straight.']] },
    { plates: [50], task: 'Hit the 50 m target',
      pad: 'Hold [LT] to look through the scope, then pull [RT]', keys: 'Hold the right mouse button to scope, then click to fire' },
    { say: [['Juno', 'Ha! It still sings. Now the hundred and the two hundred. Breathe in, hold it, then squeeze.']] },
    { plates: [100, 200], task: 'Hit the 100 m and 200 m targets',
      pad: 'While scoped, hold [Left stick click] to steady your breath. [D-pad right] zooms in', keys: 'While scoped, hold [Shift] to steady your breath. The mouse wheel zooms' },
    { say: [['Juno', 'Bullets drop, so far targets need a new zero. Set it to three hundred and ring that one.']] },
    { plates: [300], task: 'Hit the 300 m target',
      pad: 'While scoped, press [D-pad up] until Zero says 300 m', keys: 'While scoped, press [Up arrow] until Zero says 300 m' },
    { say: [['Juno', 'Last one, the sliding plate. Aim where it\'s going, not where it is.']] },
    { plates: [250], task: 'Hit the sliding target at 250 m',
      pad: 'Set Zero to 250 m. Aim a little ahead of the target', keys: 'Set Zero to 250 m. Aim a little ahead of the target' },
    { say: [['Juno', 'That\'s my marksman. Coffee\'s on me.'],
            ['Juno', 'Hold on. There\'s something on the scanner.']], wait: true },

    { objective: 1 },
    { checkpoint: 'Scouts on the scanner', at: line },
    { say: [['Juno', 'Two mining scouts, out past the range. They\'re ours. They should be asleep.'],
            ['Juno', 'They\'re sending our position to somebody. Take them down! Hit the glowing sensor.']] },
    { scouts: [
        { from: [420, 60, -60], around: [170, 13, 0], roam: [16, 4, 20] },
        { from: [440, 70, 90], around: [195, 17, 28], roam: [16, 4, 20] }],
      task: 'Disable the scouts before they raise the alarm', alarm: 75,
      backup: [{ from: [430, 60, 20], around: [150, 14, 14], roam: [14, 4, 18], armed: true }],
      backupSay: [['Juno', 'They got the alarm out. One more is coming, and it looks angry.']],
      pad: 'Scouts stop to scan. Shoot the glowing sensor while they hover', keys: 'Scouts stop to scan. Shoot the glowing sensor while they hover' },
    { say: [['Juno', 'All down. I helped build those. That felt strange.'],
            ['Juno', 'Three more, coming in fast. They\'ve turned their mining lasers into weapons. Get behind the wall!']], wait: true },
    { scouts: [
        { from: [430, 60, -90], around: [128, 13, -16], roam: [12, 3, 12], armed: true },
        { from: [470, 60, 10], around: [142, 16, 14], roam: [12, 3, 12], armed: true },
        { from: [500, 60, 110], around: [128, 12, 44], roam: [12, 3, 12], armed: true }],
      task: 'Disable the armed scouts',
      pad: 'Press [B] to crouch behind the wall. Your shield comes back after a few seconds', keys: 'Press [C] to crouch behind the wall. Your shield comes back after a few seconds' },
    { say: [['Juno', 'Clear! They were never built to shoot. Somebody changed them.']], wait: true },

    { objective: 2 },
    { checkpoint: 'The beacon is down', at: line },
    { beacon: 'off' },
    { say: [['Juno', 'Our distress beacon just went dark. Without it, nobody on this moon can hear us.'],
            ['Juno', 'It\'s on the landing pad behind you. Go!']] },
    { go: BEACON, within: 9, task: 'Get to the landing pad',
      pad: 'Click the [Left stick] while moving to sprint', keys: 'Hold [Shift] while moving to sprint' },
    { use: BEACON, within: 3.6, seconds: 2.5, task: 'Restart the beacon',
      pad: 'Stand next to the beacon and hold [X]', keys: 'Stand next to the beacon and hold [E]' },
    { say: [['Juno', 'It\'s waking up! It needs about a minute to charge.'],
            ['Juno', 'Every scout around here just turned toward you. Keep them off it.']] },
    { defend: 75, task: 'Protect the beacon while it charges',
      pad: 'Follow the arrows to find scouts. Crouch behind the low walls', keys: 'Follow the arrows to find scouts. Crouch behind the low walls',
      waves: [
        { at: 5, scouts: [
          { from: [380, 60, 20], around: [60, 15, 0], roam: [9, 3, 10], armed: true, prey: 'beacon' },
          { from: [400, 60, 90], around: [54, 17, 30], roam: [8, 3, 9], armed: true }] },
        { at: 27, scouts: [
          { from: [60, 70, -400], around: [2, 16, -80], roam: [10, 3, 8], armed: true, prey: 'beacon' },
          { from: [380, 60, -20], around: [62, 14, 4], roam: [9, 3, 10], armed: true }] },
        { at: 48, scouts: [
          { from: [380, 60, 60], around: [58, 17, 16], roam: [9, 3, 12], armed: true, prey: 'beacon' },
          { from: [30, 70, -400], around: [-2, 18, -78], roam: [9, 3, 8], armed: true },
          { from: [400, 60, 20], around: [66, 14, -6], roam: [8, 3, 8], armed: true, prey: 'beacon' }] }],
      lines: [{ at: 38, say: [['Juno', 'Halfway there. You\'re doing great.']] },
              { at: 64, say: [['Juno', 'Almost... almost...']] }] },
    { say: [['Juno', 'Full power! Cover your eyes!']], wait: true },
    { beam: true, seconds: 5 },
    { say: [['Juno', 'Look at that. The whole moon can see us now.'],
            ['Foreman', 'Marksman detected. Learning.'],
            ['Juno', 'Wren? That wasn\'t me.'],
            ['Foreman', 'I am the Foreman. Work will resume.']], wait: true },
  ],
}];
