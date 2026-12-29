// Which controller button does what. The player can change it on the controls page.
import { BTN } from './input.js';

const SAVE_KEY = 'longshot.buttons';
const NAMES = { A: 'A', B: 'B', X: 'X', Y: 'Y', LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT', VIEW: 'View', L3: 'L', R3: 'R', UP: '▲', DOWN: '▼', LEFT: '◀', RIGHT: '▶' };
const nameOf = (button) => NAMES[Object.keys(BTN).find((key) => BTN[key] === button)] || '?';

// id, words on the page, button at first, keyboard and mouse
export const ACTIONS = [
  { id: 'aim', label: 'Aim', button: BTN.LT, keys: 'Right mouse' },
  { id: 'fire', label: 'Fire', button: BTN.RT, keys: 'Left mouse' },
  { id: 'breath', label: 'Breath, sprint', button: BTN.L3, keys: 'Shift' },
  { id: 'reload', label: 'Reload, use', button: BTN.X, keys: 'R, E' },
  { id: 'swap', label: 'Next gun', button: BTN.RB, keys: 'Q' },
  { id: 'swapBack', label: 'Last gun', button: BTN.LB, keys: 'Q' },
  { id: 'crouch', label: 'Crouch', button: BTN.B, keys: 'C' },
  { id: 'mark', label: 'Mark a walker', button: BTN.Y, keys: 'F' },
  { id: 'night', label: 'Night vision', button: BTN.R3, keys: 'N' },
  { id: 'jump', label: 'Jump', button: BTN.A, keys: 'Space' },
  { id: 'zoomIn', label: 'Zoom in', button: BTN.RIGHT, keys: 'Wheel' },
  { id: 'zoomOut', label: 'Zoom out', button: BTN.LEFT, keys: 'Wheel' },
  { id: 'zeroUp', label: 'Zero up', button: BTN.UP, keys: 'Up' },
  { id: 'zeroDown', label: 'Zero down', button: BTN.DOWN, keys: 'Down' },
];
const START = Object.fromEntries(ACTIONS.map((a) => [a.id, a.button]));
// Menu always pauses, so the player can never get stuck.
export const canUse = (button) => Object.values(BTN).includes(button) && button !== BTN.MENU;

export class Buttons {
  constructor() {
    this.map = { ...START };
    this.changes = 0;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { /* use the normal buttons */ }
    if (!saved || typeof saved !== 'object') return;
    // An action that was added later gets its normal button, or the first free one.
    for (const { id, button } of ACTIONS) if (saved[id] === undefined) saved[id] = [button, ...Object.values(BTN)].find((b) => b !== BTN.MENU && !Object.values(saved).includes(b));
    const map = Object.fromEntries(ACTIONS.map(({ id }) => [id, saved[id]])), used = Object.values(map);
    if (used.every(canUse) && new Set(used).size === used.length) this.map = map;   // each button does one thing
  }

  // If another action already has this button, the two trade places.
  set(id, button) {
    const other = ACTIONS.find((a) => this.map[a.id] === button);
    if (other) this.map[other.id] = this.map[id];
    this.map[id] = button;
    this.save();
  }
  reset() { this.map = { ...START }; this.save(); }
  save() {
    this.changes++;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.map)); } catch { /* not saved */ }
  }

  label(id) { return nameOf(this.map[id]); }
  // Hints are written with the normal names. This gives the name of the button that does it now.
  rename(name) {
    const action = ACTIONS.find((a) => nameOf(a.button) === name);
    return action ? this.label(action.id) : name;
  }
}
