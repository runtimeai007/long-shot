// Teaches one thing at a time. Each hint stays until the player has done it.
const HINTS = [
  { pad: 'Hold [LT] to look through the scope', keys: 'Hold the right mouse button to look through the scope',
    done: (now) => now.scoped },
  { pad: 'Hold [Left stick click] to steady your breath, then pull [RT]', keys: 'Hold [Shift] to steady your breath, then click to fire',
    done: (now) => now.shots > 0 },
  { pad: 'While scoped, press [D-pad left] or [right] to change the zoom', keys: 'While scoped, turn the mouse wheel to change the zoom',
    done: (now) => now.zoomed },
  { pad: 'Far target? Press [D-pad up] until Zero matches Distance', keys: 'Far target? Press [Up arrow] until Zero matches Distance',
    done: (now) => now.dialed },
  { pad: 'Wind pushes bullets sideways. Aim a little into the wind', keys: 'Wind pushes bullets sideways. Aim a little into the wind',
    seconds: 9 },
  { pad: '[Menu] opens settings and the controller test', keys: '[Esc] opens settings and the controller test', seconds: 6 },
];

export class Hints {
  constructor() {
    this.box = document.getElementById('hint');
    this.step = 0;
    this.time = 0;
    this.shown = '';
  }

  // On the practice range: one hint after another
  update(dt, now, device) {
    const hint = HINTS[this.step];
    if (!hint) { this.show(''); return; }
    this.time += dt;
    if (hint.done ? hint.done(now) : this.time > hint.seconds) { this.step++; this.time = 0; return; }
    this.show(hint[device]);
  }

  show(text) {
    if (this.box.hidden !== !text) this.box.hidden = !text;
    if (text === this.shown) return;
    this.shown = text;
    // Words in [brackets] are drawn as buttons.
    this.box.replaceChildren(...text.split(/\[|\]/).map((bit, i) =>
      i % 2 ? Object.assign(document.createElement('kbd'), { textContent: bit }) : bit));
  }
}
