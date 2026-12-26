// Menus: which screen is showing, and moving through them by controller, keyboard or mouse.
import { SETTINGS } from './settings.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['start', 'menu', 'brief', 'end', 'pause', 'settings', 'test'];

export class Ui {
  constructor(settings) {
    this.settings = settings;
    this.screen = 'start';
    this.lastFocus = {};
    this.buildSettings();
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
    const deeper = ['settings', 'test', 'brief'].includes(this.screen);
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

  buildSettings() {
    const updaters = [];
    for (const s of SETTINGS) {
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
      row.append(label, control, output);
      if (s.help) row.append(Object.assign(document.createElement('small'), { textContent: s.help }));
      $('settings-rows').append(row);
    }
    this.settings.onChange(() => updaters.forEach((update) => update()));
  }

  // The page before a mission starts
  showBriefing({ number, title, place, briefing, objectives }) {
    $('brief-title').textContent = `Mission ${number}: ${title}`;
    $('brief-place').textContent = place;
    $('brief-text').textContent = briefing;
    $('brief-goals').replaceChildren(...objectives.map((text) => Object.assign(document.createElement('li'), { textContent: text })));
    this.show('brief');
  }

  // The page after a mission, won or lost
  showEnd({ won, reason, result, title }) {
    $('end-title').textContent = won ? 'Mission complete' : 'Mission failed';
    $('end-text').textContent = won ? `${title} is finished. The beacon is shining over the whole moon.` : reason;
    $('end-score').hidden = !won;
    $('btn-retry').hidden = won;
    $('btn-again').textContent = won ? 'Play again' : 'Start the mission over';
    if (won) {
      const { time, shots, accuracy, longest, misses, star } = result;
      const rows = { Time: `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`, 'Shots fired': shots, Accuracy: accuracy + '%', 'Longest hit': Math.round(longest) + ' m' };
      $('end-rows').replaceChildren(...Object.entries(rows).map(([name, value]) => {
        const row = document.createElement('div');
        row.append(Object.assign(document.createElement('dt'), { textContent: name }), Object.assign(document.createElement('dd'), { textContent: value }));
        return row;
      }));
      $('end-star').classList.toggle('won', star);
      $('end-star-text').textContent = star ? 'Bonus star: no missed shots' : `Bonus star not earned. It needs zero missed shots, and you missed ${misses}.`;
    }
    this.show('end');
  }

  setNotice(text) {
    $('notice').textContent = text;
    $('notice').hidden = !text;
  }

  setPadStatus(pad) {
    const onStart = this.screen === 'start';
    const text = !pad.connected
      ? 'No controller found yet. Connect an Xbox controller by USB, then press any button on it.'
      : !pad.standard
        ? 'Controller found, but its layout is unusual. Check it in the controller test.'
        : onStart ? (window.gameReady ? 'Controller connected. Press A to start.' : 'Controller connected.') : 'Controller connected.';
    for (const el of document.querySelectorAll('.pad-status')) {
      if (el.textContent !== text) el.textContent = text;
      el.classList.toggle('on', pad.connected);
    }
  }
}
