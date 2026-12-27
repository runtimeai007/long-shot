// The controls page: shows every button, and lets the player change them.
import { ACTIONS, canUse } from './buttons.js';
import { drawKey } from './hints.js';

const PATIENCE = 6;                                // seconds to press a button before giving up

export class ControlsPage {
  constructor(buttons, input) {
    this.buttons = buttons;
    this.input = input;
    this.waiting = null;                           // the action that is getting a new button
    this.rows = ACTIONS.map((action) => {
      const row = document.createElement('button');
      row.dataset.nav = '';
      row.className = 'line';
      row.append(Object.assign(document.createElement('span'), { textContent: action.label }),
        Object.assign(document.createElement('span'), { className: 'pad-only' }),
        Object.assign(document.createElement('span'), { className: 'keys-only', textContent: action.keys }));
      row.addEventListener('click', () => { if (this.input.device === 'pad') this.wait(action.id); });
      document.getElementById('controls-rows').append(row);
      return row;
    });
    this.draw();
  }

  wait(id) { this.waiting = id; this.time = 0; this.draw(); }

  draw() {
    this.rows.forEach((row, i) => {
      const { id } = ACTIONS[i], mine = this.waiting === id;
      row.children[1].replaceChildren(mine ? 'Press one...' : drawKey(this.buttons.label(id)));
    });
  }

  // Returns true while it uses the controller, so the menus do not react too.
  update(dt) {
    if (!this.waiting) return false;
    this.time += dt;
    const pressed = this.input.pad.down.findIndex((down, i) => down && !this.input.wasDown[i]);
    if (canUse(pressed)) this.buttons.set(this.waiting, pressed);
    if (pressed >= 0 || this.time > PATIENCE) { this.waiting = null; this.draw(); }
    return true;
  }
  leave() { if (this.waiting) { this.waiting = null; this.draw(); } }
  reset() { this.buttons.reset(); this.waiting = null; this.draw(); }
}
