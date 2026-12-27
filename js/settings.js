// Player settings: what they are, their limits, and saving them in this browser.
import { GRAPHICS } from '../data/graphics.js';
import { LEVELS } from '../data/enemies.js';
import { TUNES } from './tunes.js';

const SAVE_KEY = 'longshot.settings';

// The settings screen is built from this list, so a new setting only needs a new entry.
export const SETTINGS = [
  { key: 'level', label: 'Level', type: 'choice', start: 'normal',
    options: Object.entries(LEVELS).map(([value, l]) => ({ value, label: l.label })) },
  { key: 'graphics', label: 'Graphics', type: 'choice', start: 'medium',
    options: Object.entries(GRAPHICS).map(([value, g]) => ({ value, label: g.label })) },
  { key: 'showFps', label: 'Show FPS', type: 'toggle', start: true },
  { key: 'stickSpeed', label: 'Stick aim speed', type: 'range', start: 1, min: 0.2, max: 2.5, step: 0.1,
    show: (v) => v.toFixed(1) },
  { key: 'scopeSpeed', label: 'Scoped aim speed', type: 'range', start: 1, min: 0.2, max: 2.5, step: 0.1,
    show: (v) => v.toFixed(1) },
  { key: 'mouseSpeed', label: 'Mouse aim speed', type: 'range', start: 1, min: 0.2, max: 2.5, step: 0.1,
    show: (v) => v.toFixed(1) },
  { key: 'deadZone', label: 'Stick dead zone', type: 'range', start: 0.12, min: 0, max: 0.4, step: 0.01,
    show: (v) => Math.round(v * 100) + '%', help: 'Raise it if the view drifts on its own.' },
  { key: 'aimHelp', label: 'Aim help', type: 'toggle', start: true, help: 'For the Pulse carbine with a controller.' },
  { key: 'invertY', label: 'Flip up and down', type: 'toggle', start: false },
  { key: 'music', label: 'Music', type: 'range', start: 0.5, min: 0, max: 1, step: 0.1,
    show: (v) => (v === 0 ? 'Off' : Math.round(v * 100) + '%') },
  { key: 'menuTune', label: 'Menu tune', type: 'choice', start: 'gear',
    options: Object.entries(TUNES).map(([value, t]) => ({ value, label: t.label })) },
  { key: 'volume', label: 'Effects', type: 'range', start: 0.8, min: 0, max: 1, step: 0.1,
    show: (v) => (v === 0 ? 'Off' : Math.round(v * 100) + '%') },
  { key: 'voice', label: 'Radio voices', type: 'range', start: 0.9, min: 0, max: 1, step: 0.1,
    show: (v) => (v === 0 ? 'Off' : Math.round(v * 100) + '%') },
  { key: 'subtitles', label: 'Subtitles', type: 'choice', start: 'normal',
    options: [{ value: 'normal', label: 'Normal' }, { value: 'large', label: 'Large' }, { value: 'off', label: 'Off' }] },
  { key: 'rumble', label: 'Rumble', type: 'range', start: 1, min: 0, max: 1, step: 0.1,
    show: (v) => (v === 0 ? 'Off' : Math.round(v * 100) + '%') },
];

// Saved data could be old or damaged, so anything unexpected becomes the default.
function clean(setting, value) {
  if (setting.type === 'toggle') return typeof value === 'boolean' ? value : setting.start;
  if (setting.type === 'choice') return setting.options.some((o) => o.value === value) ? value : setting.start;
  if (typeof value !== 'number' || !Number.isFinite(value)) return setting.start;
  const stepped = Math.round(value / setting.step) * setting.step;
  return Number(Math.min(setting.max, Math.max(setting.min, stepped)).toFixed(4));
}

export class Settings {
  constructor() {
    this.values = {};
    this.listeners = [];
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { /* use defaults */ }
    for (const s of SETTINGS) this.values[s.key] = clean(s, saved[s.key]);
  }

  get(key) { return this.values[key]; }

  set(key, value) {
    const next = clean(SETTINGS.find((s) => s.key === key), value);
    if (next === this.values[key]) return;
    this.values[key] = next;
    // Private browsing can block saving. The setting still works until the page closes.
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.values)); } catch { /* not saved */ }
    for (const listener of this.listeners) listener(key, next);
  }

  reset() { for (const s of SETTINGS) this.set(s.key, s.start); }

  onChange(listener) { this.listeners.push(listener); }
}
