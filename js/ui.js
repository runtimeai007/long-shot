// Menus: which screen is showing, and moving through them by controller, keyboard or mouse.
import { SETTINGS } from './settings.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['start', 'menu', 'brief', 'end', 'pause', 'controls', 'settings', 'test'];

// A drawing from the list at the top of index.html
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', '#' + name);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}

// A checklist on paper. The first few are ticked and the next one is underlined.
function listGoals(box, goals, done, current = -1) {
  box.replaceChildren(...goals.map((text, i) => {
    const item = document.createElement('li');
    item.append(Object.assign(document.createElement('span'), { textContent: text, className: i === current ? 'now' : '' }));
    if (i < done) item.append(icon('tick'));
    return item;
  }));
}

export class Ui {
  constructor(settings) {
    this.settings = settings;
    this.screen = 'start';
    this.lastFocus = {};
    this.buildSettings();
    // Pointing at a button with the mouse chooses it, just like the controller does.
    addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') e.target.closest?.('button[data-nav]')?.focus(); });
    $('screen-menu').addEventListener('focusin', (e) => this.juno(e.target.dataset.note));
    addEventListener('keydown', (e) => {
      if (!this.screen || this.screen === 'test') return;
      const step = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.code];
      if (!step) return;
      e.preventDefault();
      this.move(step);
    });
  }

  // Pass null to hide every screen and show the game.
  show(name) {
    if (this.screen) this.lastFocus[this.screen] = document.activeElement;
    const deeper = ['settings', 'controls', 'test', 'brief'].includes(this.screen);
    this.screen = name;
    for (const s of SCREENS) $('screen-' + s).hidden = s !== name;
    $('hud').hidden = name !== null;
    document.activeElement?.blur();
    if (!name) return;
    const items = this.items();
    const last = this.lastFocus[name];
    // Coming back from a deeper screen returns to the button that opened it.
    (deeper && items.includes(last) ? last : items[0])?.focus();
  }

  items() { return [...$('screen-' + this.screen).querySelectorAll('[data-nav]')].filter((el) => !el.hidden); }

  move(step) {
    const items = this.items();
    const now = items.indexOf(document.activeElement);
    if (now < 0) { items[0]?.focus(); return; }
    if (step === 'up' || step === 'down') {
      const next = items[(now + (step === 'down' ? 1 : -1) + items.length) % items.length];
      next.focus();
      next.scrollIntoView({ block: 'nearest' });
    } else {
      this.change(items[now], step === 'right' ? 1 : -1);
    }
  }

  // Left and right adjust a setting. A presses buttons and flips switches.
  change(el, by) {
    if (el.type === 'range') by > 0 ? el.stepUp() : el.stepDown();
    else if (el.type === 'checkbox') el.checked = by > 0;
    else if (el.tagName === 'SELECT') el.selectedIndex = Math.min(el.options.length - 1, Math.max(0, el.selectedIndex + by));
    else return;
    el.dispatchEvent(new Event('input'));
  }

  accept() {
    const el = document.activeElement;
    if (!this.items().includes(el)) { this.items()[0]?.focus(); return; }
    if (el.tagName === 'BUTTON' || el.type === 'checkbox') el.click();
    else if (el.tagName === 'SELECT') {
      el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
      el.dispatchEvent(new Event('input'));
    }
  }

  // Juno's note about the chosen menu button
  juno(note) {
    if (!note || $('menu-note').textContent === note) return;
    $('menu-note').textContent = note;
    const paper = $('menu-note').parentElement;
    paper.classList.remove('new');
    void paper.offsetWidth;                          // lets the little movement play again
    paper.classList.add('new');
  }

  // The level is chosen on the mission page, because that is where it matters.
  buildLevel({ key, options }) {
    const box = $('brief-level'), update = () => { box.value = this.settings.get(key); };
    for (const o of options) box.add(new Option(o.label, o.value));
    box.addEventListener('input', () => this.settings.set(key, box.value));
    update();
    return update;
  }

  buildSettings() {
    const updaters = [];
    for (const s of SETTINGS) {
      if (s.key === 'level') { updaters.push(this.buildLevel(s)); continue; }
      const row = document.createElement('div');
      row.className = 'row';
      const id = 'set-' + s.key;
      const label = Object.assign(document.createElement('label'), { textContent: s.label, htmlFor: id });
      const output = document.createElement('output');
      let control;
      if (s.type === 'choice') {
        control = document.createElement('select');
        for (const o of s.options) control.add(new Option(o.label, o.value));
      } else {
        control = document.createElement('input');
        control.type = s.type === 'toggle' ? 'checkbox' : 'range';
        if (s.type === 'range') Object.assign(control, { min: s.min, max: s.max, step: s.step });
      }
      control.id = id;
      control.dataset.nav = '';
      control.addEventListener('input', () => {
        this.settings.set(s.key, s.type === 'toggle' ? control.checked : s.type === 'range' ? Number(control.value) : control.value);
      });
      const update = () => {
        const value = this.settings.get(s.key);
        if (s.type === 'toggle') control.checked = value; else control.value = value;
        output.textContent = s.show ? s.show(value) : s.type === 'toggle' ? (value ? 'On' : 'Off') : '';
      };
      updaters.push(update);
      update();
      let holder = control;
      if (s.type === 'choice') {
        holder = Object.assign(document.createElement('span'), { className: 'arrows' });
        holder.append(control);
      }
      row.append(label, holder, output);
      if (s.help) row.append(Object.assign(document.createElement('small'), { textContent: s.help }));
      $('settings-rows').append(row);
    }
    this.settings.onChange(() => updaters.forEach((update) => update()));
  }

  // The page before a mission starts
  showBriefing({ title, briefing, objectives, bonus }) {
    $('brief-title').textContent = title;
    $('brief-text').textContent = briefing;
    $('brief-star').textContent = bonus;
    listGoals($('brief-goals'), objectives, 0);
    this.show('brief');
  }

  // The checklist beside the pause menu. current is the objective Wren is working on.
  showProgress(objectives, current) {
    $('pause-note').hidden = !objectives;
    if (objectives) listGoals($('pause-goals'), objectives, current, current);
  }

  // The page after a mission, won or lost
  showEnd({ won, reason, result, data, level }) {
    $('end-title').textContent = data.title;
    $('end-text').textContent = won ? data.ending : reason;
    $('end-stamp').textContent = won ? 'Complete' : 'Failed';
    $('end-stamp').classList.toggle('lost', !won);
    $('end-rows').hidden = $('end-star').hidden = !won;
    $('btn-retry').hidden = won;
    $('btn-again').textContent = won ? 'Play again' : 'Start over';
    if (won) {
      const { time, shots, accuracy, longest, misses, star } = result;
      const rows = { Level: level, Time: `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`, Shots: shots, Accuracy: accuracy + '%', 'Longest hit': Math.round(longest) + ' m' };
      $('end-rows').replaceChildren(...Object.entries(rows).map(([name, value]) => {
        const row = document.createElement('div');
        row.append(Object.assign(document.createElement('dt'), { textContent: name }), Object.assign(document.createElement('dd'), { textContent: value }));
        return row;
      }));
      $('end-star').classList.toggle('won', star);
      $('end-star-text').textContent = star ? 'Not one miss!' : `${misses} missed. Needs 0`;
    }
    this.show('end');
  }

  setNotice(text) {
    $('notice').textContent = text;
    $('notice').hidden = !text;
  }

  setPadStatus(pad) {
    const text = !pad.connected
      ? 'No controller found. Plug it in, then press a button.'
      : !pad.standard
        ? 'Unusual controller. Try the controller test.'
        : this.screen === 'start' && window.gameReady ? 'Controller ready. Press A.' : 'Controller ready.';
    for (const el of document.querySelectorAll('.pad-status')) {
      if (el.textContent !== text) el.textContent = text;
      el.classList.toggle('on', pad.connected);
    }
  }
}
