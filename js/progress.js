// Everything the player has earned, saved in this browser: points, stars, mods and the last checkpoint.
import { POINTS, RANKS, rankAt } from '../data/ranks.js';
import { SLOTS, findMod } from '../data/mods.js';

const SAVE_KEY = 'longshot.progress';
const LEVEL_NAMES = ['easy', 'normal', 'hard'];

const blank = () => ({ points: 0, missions: {}, plates: [], owned: [], fitted: {}, checkpoint: null });
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const number = (v, most = Infinity) => (Number.isFinite(v) && v >= 0 ? Math.min(v, most) : 0);

// Saved data could be old or damaged. Anything that makes no sense is left out.
function clean(saved) {
  const good = blank();
  if (!isObject(saved)) return good;
  good.points = Math.floor(number(saved.points));
  for (const [id, m] of Object.entries(isObject(saved.missions) ? saved.missions : {})) {
    if (isObject(m)) good.missions[id] = { done: m.done === true, star: m.star === true, hard: m.hard === true, time: number(m.time), accuracy: number(m.accuracy, 100) };
  }
  if (Array.isArray(saved.plates)) good.plates = [...new Set(saved.plates.filter(Number.isFinite))];
  if (Array.isArray(saved.owned)) good.owned = [...new Set(saved.owned.filter((key) => typeof key === 'string' && findMod(...key.split('.'))?.stars))];
  if (isObject(saved.fitted)) {
    for (const weapon of Object.keys(SLOTS)) if (isObject(saved.fitted[weapon])) good.fitted[weapon] = { ...saved.fitted[weapon] };
  }
  const { checkpoint: c } = saved;
  if (isObject(c) && typeof c.mission === 'string' && LEVEL_NAMES.includes(c.level) && isObject(c.saved) && isObject(c.saved.score)
    && ['x', 'z', 'turn'].every((key) => Number.isFinite(c.saved.at?.[key]))
    && ['index', 'objective', 'zero', 'zoomStep'].every((key) => Number.isFinite(c.saved[key]))
    && Object.values(c.saved.score).every(Number.isFinite)
    && (c.saved.spare === undefined || isObject(c.saved.spare) && Object.values(c.saved.spare).every(Number.isFinite))
    && (c.saved.guns === undefined || Array.isArray(c.saved.guns))) good.checkpoint = c;
  return good;
}

export class Progress {
  constructor() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { /* start fresh */ }
    this.data = clean(saved);
  }

  save() {
    // Private browsing can block saving. The progress still works until the page closes, and the workbench says so.
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); this.blocked = false; } catch { this.blocked = true; }
  }
  erase() { this.data = blank(); this.save(); }

  get started() { const d = this.data; return d.points > 0 || !!d.checkpoint || Object.keys(d.missions).length > 0; }
  mission(id) { return this.data.missions[id] || { done: false, star: false, hard: false, time: 0, accuracy: 0 }; }

  // ---------- Rank ----------
  get rank() { return rankAt(this.data.points); }
  // The rank name, and how far it is to the next one (0 to 1)
  get rankView() {
    const now = RANKS[this.rank], next = RANKS[this.rank + 1];
    return { name: now.name, next: next?.name, at: next?.at, points: this.data.points, share: next ? (this.data.points - now.at) / (next.at - now.at) : 1 };
  }

  // ---------- Stars ----------
  // Three for each mission: finish it, its own bonus, and finish on hard.
  get starsEarned() { return Object.values(this.data.missions).reduce((sum, m) => sum + m.done + m.star + m.hard, 0); }
  get stars() { return this.starsEarned - this.data.owned.reduce((sum, key) => sum + findMod(...key.split('.')).stars, 0); }

  // ---------- Results ----------
  // Adds up a finished mission. Returns what changed, for the result page.
  finishMission(id, level, result) {
    const before = { rank: this.rank, stars: this.starsEarned }, old = this.mission(id);
    // Where the points come from, line by line, for the result page
    const tally = [['Finished', POINTS.finish], ['Bonus star', result.star ? POINTS.star : 0], [`${result.scouts} scouts`, result.scouts * POINTS.scout],
      [`${result.eyes} eye shots`, result.eyes * POINTS.eye], [`${result.rollers} rollers`, result.rollers * POINTS.roller], [`${result.walkers} walkers`, result.walkers * POINTS.walker], [`${result.packs} power packs`, result.packs * POINTS.pack], [`${result.bikes} bikes`, result.bikes * POINTS.bike], ['Accuracy', result.accuracy * POINTS.accuracy]].filter(([, n]) => n > 0);
    const share = POINTS.level[level], points = Math.round(share * tally.reduce((sum, [, n]) => sum + n, 0));
    this.data.points += points;
    this.data.missions[id] = {
      done: true, star: old.star || result.star, hard: old.hard || level === 'hard',
      time: old.time ? Math.min(old.time, result.time) : result.time, accuracy: Math.max(old.accuracy, result.accuracy),
    };
    this.data.checkpoint = null;
    this.save();
    return { points, tally, share, stars: this.starsEarned - before.stars, newRank: this.rank > before.rank ? RANKS[this.rank].name : '' };
  }
  // The first hit on each practice plate gives points. Returns how many.
  hitPlate(distance) {
    if (this.data.plates.includes(distance)) return 0;
    const points = Math.round(distance * POINTS.plate);
    this.data.plates.push(distance);
    this.data.points += points;
    this.save();
    return points;
  }

  // ---------- Checkpoints ----------
  keepCheckpoint(mission, level, steps, saved) { this.data.checkpoint = { mission, level, steps, saved }; this.save(); }
  // The saved spot, if that mission still has a checkpoint there. An update may have changed it.
  checkpointIn(missions) {
    const c = this.data.checkpoint, data = c && missions.find((m) => m.id === c.mission);
    const same = data && (data.steps.length === c.steps || data.grown?.from === c.steps && c.saved.index < data.grown.at);
    return same && data.steps[c.saved.index]?.checkpoint ? { ...c, data } : null;
  }

  // ---------- Mods ----------
  // 'have', 'buy' (enough stars), 'poor' (not enough) or 'locked' (needs a higher rank)
  state(weapon, slot, mod) {
    if (mod.rank) return this.rank >= mod.rank ? 'have' : 'locked';
    if (!mod.stars || this.data.owned.includes(`${weapon}.${slot}.${mod.id}`)) return 'have';
    return this.stars >= mod.stars ? 'buy' : 'poor';
  }
  // What is on each weapon now: { scope: mod, wrap: mod, ... }
  setup(weapon) {
    return Object.fromEntries(SLOTS[weapon].map(({ id, mods }) => {
      const wanted = findMod(weapon, id, this.data.fitted[weapon]?.[id]);
      return [id, wanted && this.state(weapon, id, wanted) === 'have' ? wanted : mods[0]];
    }));
  }
  // Fits a mod, buying it first if needed. Returns 'fitted', 'bought' or '' if it cannot be done.
  fit(weapon, slot, mod) {
    const state = this.state(weapon, slot, mod);
    if (state !== 'have' && state !== 'buy') return '';
    if (state === 'buy') this.data.owned.push(`${weapon}.${slot}.${mod.id}`);
    (this.data.fitted[weapon] ||= {})[slot] = mod.id;
    this.save();
    return state === 'buy' ? 'bought' : 'fitted';
  }
}

// The numbers of a weapon with its mods on
export function withMods(data, setup) {
  const mods = Object.values(setup), glow = mods.find((m) => m.glow)?.glow;
  return Object.assign({ ...data }, ...mods.map((m) => m.change || {}), glow ? { glow } : {});
}
