// The workbench menu: pick a slot, look through its choices, and buy one. What Wren has is fitted and saved at once.
import { SLOTS } from '../data/mods.js';
import { MISSIONS } from '../data/missions.js';
import { RANKS } from '../data/ranks.js';
import { WEAPONS } from '../data/weapons.js';
import { withMods } from './progress.js';
import { drawReticle } from './scope-view.js';
import { writeHint } from './hints.js';

const $ = (id) => document.getElementById(id);
const WEAPON_IDS = Object.keys(SLOTS);

// What a scope is good at. Each bar goes from 0 to 1, and longer is always better.
const STATS = [
  ['Zoom', (d) => d.zooms.at(-1) / 28],
  ['Wide view', (d) => 2 / d.zooms[0]],
  ['Speed', (d) => 0.11 / d.scopeTime],
  ['Steady', (d) => 1.2 / d.swayMils],
];

export class BenchPage {
  constructor({ progress, arms, bench, sound }) {
    Object.assign(this, { progress, arms, bench, sound });
    this.weapon = 'surveyor';
    this.found = MISSIONS[0].guns;                 // what Wren owns from the start
    this.showing = {};                             // the choice on screen for each slot. It may not be fitted yet.
    this.rows = [this.makeRow('Weapon', 'weapon')];
    $('bench-weapon').replaceWith(this.rows[0]);
    $('bench-stats').replaceChildren(...STATS.map(([name]) => {
      const row = document.createElement('div');
      row.innerHTML = '<dt></dt><dd><b></b><i></i></dd>';
      row.firstChild.textContent = name;
      return row;
    }));
  }

  makeRow(label, id) {
    const row = document.createElement('button');
    row.className = 'slot';
    row.dataset.nav = '';
    row.id = 'bench-' + id;
    row.innerHTML = '<small></small><span class="arrows"><i data-by="-1"></i><b></b><i data-by="1"></i></span>';
    row.firstChild.textContent = label;
    row.addEventListener('nudge', (e) => this.change(id, e.detail));
    row.addEventListener('click', (e) => {
      const by = Number(e.target.dataset?.by);
      if (by) this.change(id, by);
      else if (id === 'weapon') this.change(id, 1);
      else this.fit(id);
    });
    row.addEventListener('focus', () => this.choose(id));
    return row;
  }

  open(weapon = this.weapon) {
    this.weapon = weapon;
    this.arms.fitAll();
    this.showing = this.progress.setup(weapon);
    this.bench.open(weapon, this.arms.list[weapon].model);
    const slots = SLOTS[weapon].map((slot) => this.makeRow(slot.label, slot.id));
    $('bench-slots').replaceChildren(...slots);
    this.rows = [this.rows[0], ...slots];
    this.slot = 'weapon';
    this.draw();
  }
  // Gives the gun back, with only the mods on it that really are fitted.
  close() { this.bench.close(); this.arms.fitAll(); }

  // Moving to another slot puts back what was only being looked at.
  choose(id) {
    if (id !== this.slot) this.showing = this.progress.setup(this.weapon);
    this.slot = id;
    this.bench.focus(id);
    this.draw();
  }

  change(id, by) {
    if (id !== this.slot) this.choose(id);
    if (id === 'weapon') {
      const at = WEAPON_IDS.indexOf(this.weapon);
      this.open(WEAPON_IDS[(at + by + WEAPON_IDS.length) % WEAPON_IDS.length]);
      this.sound.handle('boltDown');
      return;
    }
    const { mods } = SLOTS[this.weapon].find((s) => s.id === id);
    this.showing[id] = mods[(mods.indexOf(this.showing[id]) + by + mods.length) % mods.length];
    this.sound.dial();
    // Whatever Wren already has goes on the gun and is saved right away. Only buying needs a button.
    if (this.progress.state(this.weapon, id, this.showing[id]) === 'have') this.progress.fit(this.weapon, id, this.showing[id]);
    this.draw();
    this.stamp();
  }

  fit(id) {
    const mod = this.showing[id], result = this.progress.fit(this.weapon, id, mod);
    this.sound.handle(result ? 'magIn' : 'boltUp');
    if (result === 'bought') this.sound.chime();
    this.draw();
    this.onChange();
    this.stamp();
  }
  stamp() {
    const stamp = $('bench-stamp');
    stamp.classList.remove('new');
    void stamp.offsetWidth;                        // lets the stamp fall again
    stamp.classList.add('new');
  }
  onChange() {}

  draw() {
    const { weapon, slot, showing, progress } = this, fitted = progress.setup(weapon);
    this.arms.show(weapon, showing);
    const words = [WEAPONS[weapon].name, ...SLOTS[weapon].map((s) => showing[s.id].label)];
    this.rows.forEach((row, i) => { row.querySelector('b').textContent = words[i]; });

    const mod = showing[slot], state = mod && progress.state(weapon, slot, mod), on = mod && mod === fitted[slot];
    $('bench-name').textContent = mod ? mod.label : WEAPONS[weapon].name;
    $('bench-text').textContent = mod ? mod.note : WEAPONS[weapon].note;
    const stamp = $('bench-stamp');
    stamp.hidden = !on && state !== 'locked';
    stamp.textContent = !on ? 'Locked' : progress.blocked ? 'Not saved' : 'Saved';
    stamp.classList.toggle('lost', stamp.textContent !== 'Saved');
    const price = $('bench-price');
    price.textContent = !mod || state === 'have' ? '' : state === 'locked' ? `${RANKS[mod.rank].name}, ${RANKS[mod.rank].at - progress.data.points} points to go` : `${mod.stars} ★`;
    // Guns that no mission has given out yet can still be used on the range.
    if (!mod && !this.found.includes(weapon)) {
      const from = MISSIONS.find((m) => m.gives === weapon);
      if (!from) price.textContent = 'Range only for now';
      else if (!progress.mission(from.id)?.done) price.textContent = `Found in Mission ${from.number}`;
    }
    price.classList.toggle('no', price.textContent.length > 5);

    $('bench-stats').hidden = slot !== 'scope';
    if (slot === 'scope') {
      const now = withMods(WEAPONS[weapon], fitted), then = withMods(WEAPONS[weapon], showing);
      STATS.forEach(([, value], i) => {
        const [bar, gap] = $('bench-stats').children[i].lastChild.children, a = value(now), b = value(then);
        bar.style.width = `${Math.min(a, b) * 100}%`;
        gap.style.width = `${Math.abs(a - b) * 100}%`;
        gap.className = b < a ? 'less' : 'more';
      });
    }
    $('bench-lens').hidden = slot !== 'reticle';
    if (slot === 'reticle') this.drawLens(showing.reticle);

    const turn = { pad: '  [R] Turn', keys: '  Drag to turn' };
    const act = state === 'buy' ? 'Buy' : '';
    for (const device of ['pad', 'keys']) {
      writeHint($('bench-hint-' + device), (act ? (device === 'pad' ? `[A] ${act}` : `[Enter] ${act}`) : mod || device === 'keys' ? '' : '[◀] [▶] Change') + turn[device]);
    }
  }

  // A small look through the scope, with a plate in it
  drawLens(reticle) {
    const canvas = $('bench-lens'), ctx = canvas.getContext('2d'), size = canvas.width, c = size / 2;
    const sky = ctx.createLinearGradient(0, 0, 0, size);
    sky.addColorStop(0, '#8d7f92'); sky.addColorStop(0.55, '#d99a72'); sky.addColorStop(0.56, '#8a5a42'); sky.addColorStop(1, '#5c3a2c');
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath(); ctx.arc(c, c, c - 4, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = sky; ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#e8e4da'; ctx.beginPath(); ctx.arc(c, c, 60, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(c, c);
    ctx.scale(1.7, 1.7);                           // bigger than in the game, so it is easy to see
    drawReticle(ctx, { cx: 0, cy: 0, r: (c - 4) / 1.7, mil: 11, reticle });
    ctx.restore();
    ctx.restore();
    ctx.lineWidth = 8; ctx.strokeStyle = '#15181a'; ctx.beginPath(); ctx.arc(c, c, c - 5, 0, Math.PI * 2); ctx.stroke();
  }
}
