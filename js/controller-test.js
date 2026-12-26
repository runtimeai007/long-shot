// The controller test screen: a drawing that lights up with every stick, trigger and button.
import { BTN } from './input.js';

const HOLD_TO_LEAVE = 1;          // seconds holding B
const FULL_PUSH = 0.85;

// Where each button sits on the drawing: [button, shape, x, y, label]
const BUTTONS = [
  ['A', 'circle', 560, 236, 'A'], ['B', 'circle', 602, 196, 'B'],
  ['X', 'circle', 518, 196, 'X'], ['Y', 'circle', 560, 156, 'Y'],
  ['LB', 'bar', 170, 92, 'LB'], ['RB', 'bar', 550, 92, 'RB'],
  ['VIEW', 'small', 312, 196, 'View'], ['MENU', 'small', 408, 196, 'Menu'],
  ['UP', 'pad', 262, 278, '▲'], ['DOWN', 'pad', 262, 342, '▼'],
  ['LEFT', 'pad', 230, 310, '◀'], ['RIGHT', 'pad', 294, 310, '▶'],
];
const STICKS = [
  { name: 'Left stick', button: 'L3', x: 160, y: 196, axis: 0 },
  { name: 'Right stick', button: 'R3', x: 458, y: 310, axis: 2 },
];
const TRIGGERS = [{ button: 'LT', x: 170 }, { button: 'RT', x: 550 }];
const EDGES = ['left', 'right', 'up', 'down'];
const R = 46;

export class ControllerTest {
  constructor(input, settings, leave) {
    this.input = input;
    this.settings = settings;
    this.leave = leave;
    this.holding = 0;
    this.$ = (id) => document.getElementById(id);
    this.$('test-body').innerHTML = this.drawing() + this.table();
    this.parts = {};
    for (const el of this.$('test-body').querySelectorAll('[data-part]')) this.parts[el.dataset.part] = el;
    this.$('btn-test-reset').addEventListener('click', () => this.reset());
    this.$('btn-test-back').addEventListener('click', () => this.leave());
    this.total = Object.keys(BTN).length + STICKS.length * EDGES.length;
    this.reset();
  }

  drawing() {
    const shapes = {
      circle: (x, y, p) => `<circle ${p} cx="${x}" cy="${y}" r="20"/>`,
      small: (x, y, p) => `<rect ${p} x="${x - 27}" y="${y - 14}" width="54" height="28" rx="14"/>`,
      bar: (x, y, p) => `<rect ${p} x="${x - 55}" y="${y - 14}" width="110" height="28" rx="10"/>`,
      pad: (x, y, p) => `<rect ${p} x="${x - 15}" y="${y - 15}" width="30" height="30" rx="4"/>`,
    };
    const buttons = BUTTONS.map(([name, shape, x, y, label]) =>
      shapes[shape](x, y, `class="part" data-part="${name}"`) + `<text x="${x}" y="${y}">${label}</text>`).join('');
    const triggers = TRIGGERS.map(({ button, x }) => `
      <rect class="part" data-part="${button}" x="${x - 55}" y="22" width="110" height="44" rx="10"/>
      <rect class="fill" data-part="${button}-fill" x="${x - 50}" y="56" width="0" height="6" rx="3"/>
      <text x="${x}" y="40">${button}</text>`).join('');
    const sticks = STICKS.map(({ button, x, y }) => {
      const o = R + 9, h = 16;
      const lines = { left: [-o, -h, -o, h], right: [o, -h, o, h], up: [-h, -o, h, -o], down: [-h, o, h, o] };
      return `<circle class="part" data-part="${button}" cx="${x}" cy="${y}" r="${R}"/>
        <circle class="zone" data-part="${button}-zone" cx="${x}" cy="${y}" r="5"/>` +
        EDGES.map((e) => { const [a, b, c, d] = lines[e];
          return `<line class="edge" data-part="${button}-${e}" x1="${x + a}" y1="${y + b}" x2="${x + c}" y2="${y + d}"/>`; }).join('') +
        `<circle class="dot" data-part="${button}-dot" cx="${x}" cy="${y}" r="9"/>`;
    }).join('');
    return `<svg viewBox="40 10 640 440" role="img" aria-label="Xbox controller">
      <path class="shell" d="M190 112 H530 C610 112 640 160 654 250 C668 340 676 432 616 436 C570 438 548 384 512 384 H208 C172 384 150 438 104 436 C44 432 52 340 66 250 C80 160 110 112 190 112 Z"/>
      ${buttons}${triggers}${sticks}</svg>`;
  }

  table() {
    const row = (label, id) => `<tr><th>${label}</th><td data-part="${id}">0</td></tr>`;
    return `<table class="numbers">
      ${row('Left stick, sideways', 'n0')}${row('Left stick, up/down', 'n1')}
      ${row('Right stick, sideways', 'n2')}${row('Right stick, up/down', 'n3')}
      ${row('Left trigger', 'nLT')}${row('Right trigger', 'nRT')}</table>`;
  }

  reset() { this.done = new Set(); }
  open() { this.holding = 0; }

  update(dt) {
    const { pad } = this.input;
    const mark = (id, isDone, isDown) => {
      this.parts[id].classList.toggle('done', isDone);
      this.parts[id].classList.toggle('down', isDown);
    };

    for (const [name, index] of Object.entries(BTN)) {
      if (pad.down[index]) this.done.add(name);
      mark(name, this.done.has(name), pad.down[index]);
    }
    for (const { button } of TRIGGERS) {
      const value = pad.values[BTN[button]];
      this.parts[button + '-fill'].setAttribute('width', 100 * value);
      this.parts['n' + button].textContent = Math.round(value * 100) + '%';
    }
    const dead = this.settings.get('deadZone');
    for (const { button, x, y, axis } of STICKS) {
      const sx = pad.axes[axis], sy = pad.axes[axis + 1];
      const push = { left: -sx, right: sx, up: -sy, down: sy };
      for (const edge of EDGES) {
        const id = `${button}-${edge}`;
        if (push[edge] > FULL_PUSH) this.done.add(id);
        this.parts[id].classList.toggle('done', this.done.has(id));
      }
      const dot = this.parts[button + '-dot'];
      dot.setAttribute('cx', x + sx * R);
      dot.setAttribute('cy', y + sy * R);
      dot.classList.toggle('moving', Math.hypot(sx, sy) > dead);
      this.parts[button + '-zone'].setAttribute('r', dead * R);
      this.parts['n' + axis].textContent = sx.toFixed(2);
      this.parts['n' + (axis + 1)].textContent = sy.toFixed(2);
    }

    const count = this.done.size;
    this.say('test-progress', count === this.total ? 'Everything works' : `${count} of ${this.total} checked`);
    this.say('test-help', !pad.connected
      ? 'No controller found. Connect it by USB, then press any button on it.'
      : !pad.standard
        ? 'This controller uses an unusual layout, so buttons may light up in the wrong place. An Xbox controller by USB works best.'
        : 'Press every button, pull both triggers, and push both sticks all the way in each direction. Checked parts turn blue.');

    // B is one of the buttons being tested, so leaving needs a hold instead of a press.
    this.holding = this.input.held(BTN.B) ? this.holding + dt : 0;
    this.$('hold-b-fill').style.width = Math.min(100, (this.holding / HOLD_TO_LEAVE) * 100) + '%';
    if (this.holding >= HOLD_TO_LEAVE) this.leave();
  }

  // Only touch the page when the words change, so screen readers do not repeat them.
  say(id, text) { if (this.$(id).textContent !== text) this.$(id).textContent = text; }
}
