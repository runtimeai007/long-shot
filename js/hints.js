// Teaches one thing at a time. Each hint stays until the player has done it.
const HINTS = [
  { pad: '[LT] Aim', keys: '[Right mouse] Aim', done: (now) => now.scoped },
  { pad: '[RT] Fire  Click [L] to hold breath', keys: '[Left mouse] Fire  [Shift] Hold breath', done: (now) => now.shots > 0 },
  { pad: '[LT] + [\u25C0] [\u25B6] Zoom', keys: 'While aiming, [Wheel] Zoom', done: (now) => now.zoomed },
  { pad: '[LT] + [\u25B2] Raise zero to match range', keys: 'While aiming, [\u25B2] Raise zero to match range', done: (now) => now.dialed },
  { pad: 'Aim a little into the wind', keys: 'Aim a little into the wind', seconds: 6 },
  { pad: '[RB] Switch gun', keys: '[Q] Switch gun', done: (now) => now.swapped },
];

export function drawKey(name) {
  const key = Object.assign(document.createElement('kbd'), { textContent: name });
  key.dataset.key = name;                            // A, B, X and Y get their own colors
  return key;
}

// Words in [brackets] are drawn as buttons.
export function writeHint(box, text, rename = (name) => name) {
  box.replaceChildren(...text.split(/\[|\]/).map((bit, i) => (i % 2 ? drawKey(rename(bit)) : bit)));
}

export class Hints {
  constructor(buttons) {
    this.buttons = buttons;
    this.box = document.getElementById('hint');
    this.step = 0;
    this.time = 0;
    this.shown = '';
    this.news = null;
  }

  // Something important once. It goes before the other hints.
  tell(text, seconds) { this.news = { text, seconds }; }

  // On the practice range: one hint after another
  update(dt, now, device) {
    if (this.news) {
      this.show(this.news.text);
      if ((this.news.seconds -= dt) <= 0) this.news = null;
      return;
    }
    const hint = HINTS[this.step];
    if (!hint) { this.show(''); return; }
    this.time += dt;
    if (hint.done ? hint.done(now) : this.time > hint.seconds) { this.step++; this.time = 0; return; }
    this.show(hint[device]);
  }

  show(text) {
    if (this.box.hidden !== !text) this.box.hidden = !text;
    const pad = document.body.dataset.device === 'pad', key = text + pad + this.buttons.changes;   // the buttons may have been changed
    if (key === this.shown) return;
    this.shown = key;
    writeHint(this.box, text, pad ? (name) => this.buttons.rename(name) : undefined);
  }
}
