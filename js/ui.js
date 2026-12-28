// Menus: which screen is showing, and moving through them by controller, keyboard or mouse.
import { SETTINGS } from './settings.js';
import { POINTS, RANKS } from '../data/ranks.js';
import { SLOTS } from '../data/mods.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['start', 'menu', 'new', 'missions', 'bench', 'rank', 'brief', 'end', 'pause', 'controls', 'settings', 'test'];
// The three stars of a mission: the word beside it, and its name in the saved progress
const STARS = [['Finish', 'done'], ['', 'star'], ['Beat hard', 'hard']];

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

// Three stars. bonus is what the second one is for, and won says which ones the player has.
function listStars(box, won, bonus) {
  box.replaceChildren(...STARS.map(([text, key]) => {
    const item = document.createElement('li');
    item.classList.toggle('won', won[key]);
    item.append(icon('star'), text || bonus);
    return item;
  }));
}
// One line with a word on the left and a number on the right
function pair(name, value, look = '') {
  const row = document.createElement('div');
  row.className = look;
  row.append(Object.assign(document.createElement('dt'), { textContent: name }), Object.assign(document.createElement('dd'), { textContent: value }));
  return row;
}
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export class Ui {
  constructor(settings) {
    this.settings = settings;
    this.screen = 'start';
    this.lastFocus = {};
    this.buildSettings();
    // Pointing at a button with the mouse chooses it, just like the controller does.
    // A mouse lying still must not take over while the controller is used.
    addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && document.body.dataset.device !== 'pad') e.target.closest?.('button[data-nav]')?.focus(); });
    $('screen-menu').addEventListener('focusin', (e) => this.juno('menu-note', e.target.dataset.note));
    $('screen-missions').addEventListener('focusin', (e) => this.showMission(e.target));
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
    const deeper = ['settings', 'controls', 'test', 'brief', 'new', 'missions', 'bench', 'rank'].includes(this.screen);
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
  onMove() {}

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
    else if (el.className === 'slot') { el.dispatchEvent(new CustomEvent('nudge', { detail: by })); return; }
    else if (el.parentElement.className === 'across') { (by > 0 ? el.nextElementSibling : el.previousElementSibling)?.focus(); return; }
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
  juno(id, note) {
    if (!note || $(id).textContent === note) return;
    $(id).textContent = note;
    const paper = $(id).parentElement;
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

  // Rank, stars and the bar to the next rank. Several pages show it.
  showRank(progress) {
    const { name, share, next, at, points } = progress.rankView;
    for (const box of document.querySelectorAll('.rank')) {
      const [title, stars, bar, words] = box.children;
      title.textContent = name;
      stars.textContent = `${progress.stars} ★`;
      bar.firstChild.style.width = `${share * 100}%`;
      words.textContent = next ? `${at - points} points to ${next}` : 'Top rank!';
    }
  }

  // The rank page: how to get points, and what each rank gives
  buildRanks(progress) {
    const { finish, star, scout, roller, eye, walker, pack, bike, level } = POINTS;
    const ways = [['Finish a mission', finish], ['Bonus star', star], ['Break a scout', scout], ['Shoot its eye', eye], ['Blow up a roller', roller], ['Break a walker', walker], ['Hit its power pack', pack], ['Break a bike', bike], ['Hit a new plate', '5 to 80']];
    $('rank-ways').replaceChildren(...ways.map(([name, value]) => pair(name, '+' + value)));
    $('rank-levels').textContent = `Hard gives ${level.hard} times as many.`;
    $('rank-steps').replaceChildren(...RANKS.map((rank, i) => {
      const row = document.createElement('li'), looks = document.createElement('span'), seen = new Set();
      row.className = i === progress.rank ? 'now' : i < progress.rank ? 'past' : '';
      row.append(Object.assign(document.createElement('b'), { textContent: rank.name }), Object.assign(document.createElement('em'), { textContent: rank.at || '' }), looks);
      // A dot of paint for every look this rank unlocks
      for (const slot of Object.values(SLOTS).flat()) for (const mod of slot.mods) {
        if (mod.rank !== i || seen.has(mod.id)) continue;
        seen.add(mod.id);
        const dot = document.createElement('i');
        dot.title = mod.label;
        dot.className = mod.glow ? 'glow' : slot.id;
        dot.style.setProperty('--paint', mod.paint || `rgb(${mod.glow.map((n) => Math.round(Math.min(1, n / 4.4) * 255)).join()})`);
        looks.append(dot);
      }
      return row;
    }));
  }

  // The mission list. A mission opens once the one before it is finished.
  buildMissions(missions, coming, progress, start) {
    this.missionInfo = new Map();
    const all = [...missions, ...(coming ? [coming] : [])];
    $('mission-list').replaceChildren(...all.map((m, i) => {
      const button = document.createElement('button'), open = m.steps && (i === 0 || progress.mission(missions[i - 1].id).done);
      button.dataset.nav = '';
      button.id = 'mission-' + m.number;
      button.textContent = `${m.number}. ${m.title}`;
      button.classList.toggle('locked', !open);
      if (open) button.addEventListener('click', () => start(m));
      this.missionInfo.set(button, { note: open ? m.briefing : m.steps ? `Finish ${missions[i - 1].title} first.` : m.note, bonus: m.bonus, best: open && progress.mission(m.id) });
      return button;
    }));
  }
  showMission(el) {
    const { note = el.dataset.note, best, bonus } = this.missionInfo.get(el) || {};
    this.juno('missions-note', note);
    $('missions-stars').hidden = !best;
    if (best) listStars($('missions-stars'), best, bonus);
    $('missions-best').textContent = best?.done ? `Best ${clock(best.time)}, ${best.accuracy}%` : '';
  }

  // The page before a mission starts
  showBriefing(data) {
    const { title, briefing, objectives, bonus } = data;
    this.briefed = data;
    $('brief-title').textContent = title;
    $('brief-text').textContent = briefing;
    $('brief-star').textContent = bonus;
    listGoals($('brief-goals'), objectives, 0);
    $('brief-map').dataset.place = data.place;
    this.show('brief');
  }

  // The checklist beside the pause menu. current is the objective Wren is working on.
  showProgress(objectives, current) {
    $('pause-note').hidden = !objectives;
    if (objectives) listGoals($('pause-goals'), objectives, current, current);
  }

  // The page after a mission, won or lost
  // best: which stars the player has now. gained: points and maybe a new rank.
  showEnd({ won, reason, result, data, next, level, best, gained }) {
    $('end-title').textContent = data.title;
    $('end-text').textContent = won ? data.ending : reason;
    $('end-stamp').textContent = won ? 'Complete' : 'Failed';
    $('end-stamp').classList.toggle('lost', !won);
    $('end-tally').hidden = $('end-rows').hidden = $('end-stars').hidden = $('btn-end-bench').hidden = !won;
    $('end-rank').hidden = !gained?.newRank;
    $('btn-retry').hidden = won;
    $('btn-next').hidden = !next;
    if (next) $('btn-next').textContent = 'Next mission';
    $('btn-again').textContent = won ? 'Play again' : 'Start over';
    if (won) {
      const { time, accuracy, longest } = result;
      const { tally, share, points } = gained;
      $('end-rows').replaceChildren(pair('Time', clock(time)), pair('Accuracy', accuracy + '%'), pair('Longest hit', Math.round(longest) + ' m'));
      $('end-points').replaceChildren(...tally.map(([name, value]) => pair(name, '+' + value)), ...(share === 1 ? [] : [pair(level, '\u00d7 ' + share)]), pair('Points', '+' + points, 'sum'));
      listStars($('end-stars'), best, data.bonus);
      $('end-rank').textContent = `New rank: ${gained.newRank}! New looks at the workbench.`;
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
