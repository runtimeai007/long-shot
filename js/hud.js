// Everything on screen while playing: gauges, cartridges, the taped note, the scope plate and shot results.
import { icon } from './ui.js';

const $ = (id) => document.getElementById(id);

// Only touches the page when something changed, which keeps the frame rate steady.
function put(id, text) { const el = $(id); if (el.textContent !== text) el.textContent = text; }

function length(meters) {
  const m = Math.abs(meters);
  return m < 0.995 ? Math.round(m * 100) + ' cm' : m.toFixed(1) + ' m';
}

// Turns a miss into advice the player can act on.
export function describeMiss({ aimedAt, passed, distance }) {
  if (!aimedAt || aimedAt.dead) return '';
  if (!passed) return !aimedAt.plate ? '' : `${Math.round(aimedAt.distance - distance)} m short`;
  if (Math.hypot(passed.up, passed.right) > 8) return '';
  const parts = [];
  if (Math.abs(passed.up) > 0.05) parts.push(length(passed.up) + (passed.up > 0 ? ' high' : ' low'));
  if (Math.abs(passed.right) > 0.05) parts.push(length(passed.right) + (passed.right > 0 ? ' right' : ' left'));
  return parts.join(', ');
}

const SWEEP = 240, START = -120;                     // how far a gauge needle turns, in degrees

export class Hud {
  constructor() {
    this.longest = 0;
    this.timer = 0;
    this.shells = [];
    this.round = '';
    this.note = null;                                // which step the taped note shows
    const marks = Array.from({ length: 11 }, (_, i) => {
      const a = ((START + (SWEEP * i) / 10) * Math.PI) / 180, x = Math.sin(a), y = -Math.cos(a), inner = i % 5 ? 49 : 43;
      return `M${(x * 56).toFixed(1)} ${(y * 56).toFixed(1)}L${(x * inner).toFixed(1)} ${(y * inner).toFixed(1)}`;
    });
    $('shield-ticks').setAttribute('d', marks.join(''));
  }

  // One cartridge for each round. Fired ones fly off to the side.
  ammo(weapon) {
    const { magazine, round, endless } = weapon.data, box = $('hud-ammo'), spare = $('hud-spare'), few = Number.isFinite(weapon.spare);
    if (box.hidden !== !!endless) box.hidden = !!endless;
    if (spare.hidden === few) spare.hidden = !few;
    if (few) { put('hud-spare', '+' + weapon.spare); spare.classList.toggle('few', weapon.spare < magazine); }
    if (this.shells.length !== magazine || this.round !== round) {
      this.round = round;
      box.dataset.round = round;
      this.shells = Array.from({ length: magazine }, () => icon(round));
      box.replaceChildren(...this.shells);
      this.shown = '';
    }
    const words = weapon.job?.kind === 'reload' ? 'Reloading' : `${weapon.ammo} of ${magazine} rounds`, key = words + weapon.ammo;
    if (this.shown === key) return;
    this.shown = key;
    box.setAttribute('aria-label', words);
    this.shells.forEach((shell, i) => shell.classList.toggle('used', i < magazine - weapon.ammo));
  }

  // The carbine's heat. The red end means: let go.
  heat({ data, heat, job, aiming }) {
    const box = $('hud-heat');
    box.hidden = !data.heat;
    if (data.heat) {
      const venting = job?.kind === 'vent';
      put('hud-heat-word', venting ? 'Cooling' : 'Heat');
      box.lastElementChild.firstChild.style.transform = `scaleX(${heat.toFixed(3)})`;
      box.classList.toggle('hot', heat > 0.7 || venting);
    }
    // Pellets spread, so the dot becomes a ring that shows where they go.
    const ring = data.pelletMils ? `${(data.pelletMils * 0.0714 * (aiming ? data.zooms[0] : 1) * 2).toFixed(2)}vh` : '';
    if (this.ring !== ring) { this.ring = ring; $('aim-dot').style.setProperty('--ring', ring || '0'); $('aim-dot').classList.toggle('wide', !!ring); }
  }

  update(dt, { weapon, wind, player, range }) {
    // The arrow is relative to where Wren looks. Pointing up means blowing away from her.
    const sin = Math.sin(player.turn), cos = Math.cos(player.turn);
    const away = -wind.x * sin - wind.z * cos, right = wind.x * cos - wind.z * sin;
    $('wind-arrow').style.transform = `rotate(${Math.round((Math.atan2(right, away) * 180) / Math.PI)}deg)`;
    put('wind-speed', wind.speed.toFixed(1));
    this.ammo(weapon);
    this.heat(weapon);
    $('hud').classList.toggle('scoped', weapon.scoped);

    $('scope-info').hidden = !weapon.scoped;
    $('aim-dot').hidden = weapon.raise > 0.3 && !weapon.data.pelletMils;
    if (weapon.scoped) {
      put('info-range', range ? Math.round(range) : '---');
      put('info-zero', String(weapon.zero));
      put('info-zoom', weapon.zoom + 'x');
      const bar = $('breath-fill');
      bar.style.transform = `scaleX(${weapon.breath.toFixed(3)})`;
      bar.classList.toggle('winded', weapon.winded);
    }
    // The rail cannon: a ring around the aim closes while it fills
    const ring = $('charge'), { hold } = weapon.data;
    ring.style.visibility = hold && weapon.charge > 0 ? 'visible' : 'hidden';
    if (hold) { ring.style.setProperty('--full', weapon.charge.toFixed(3)); ring.classList.toggle('full', weapon.charge === 1); }
    this.timer -= dt;
    $('toast').classList.toggle('gone', this.timer <= 0);
  }

  // quick: from a gun that fires so fast that only a mark is shown until something breaks
  robotHit({ area, broke, distance, weak, target, quick, count }) {
    this.mark(broke);
    if (quick && !broke && !target.big) return;
    const far = `${Math.round(distance)} m`;
    if (count > 1) this.toast(`${count} with one shot!`, true);
    else if (area === 'steel') this.toast('Steel plate! Use the rail cannon', false);
    else if (area === 'shield') this.toast('Shield! Get behind it', false);
    else if (target.isWalker) this.toast(area === 'pack' && !broke ? 'One battery down!' : broke ? (area === 'pack' ? `Batteries out! ${far}` : `${target.label} down! ${far}`) : weak ? 'Too far. Get closer!' : area === 'eye' ? 'Good! The eye hurts it' : 'Armor! Go for the back or the eye', broke || area !== 'body');
    else if (target.kind === 'lock') this.toast(`${target.label || 'Lock'} ${target.label ? target.done || 'open' : 'off'}! ${far}`, true);
    else if (target.isMine) this.toast('Mine gone!', true);
    else if (target.isChaser) { if (broke) this.toast(`Bike down! ${far}`, true); else this.toast(weak ? 'Too far. Get closer!' : area === 'eye' ? 'Good! The head hurts it' : 'Hit it again!', area === 'eye'); }
    else if (target.isRoller) this.toast(broke ? `Boom! ${far}` : weak ? 'Too far. Get closer!' : target.big ? 'Keep going!' : 'Hit it again!', broke || target.big);
    else if (broke) this.toast(area === 'sensor' ? `Eye shot! ${far}` : `Scout down! ${far}`, true);
    else this.toast(weak ? 'Too far. Get closer!' : 'Armor. Aim for the eye', false);
  }

  // A small cross around the aim: this one hit. Orange when something broke.
  mark(broke) {
    const mark = $('hit-mark');
    mark.classList.remove('on');
    mark.classList.toggle('broke', !!broke);
    void mark.offsetWidth;                           // starts it again
    mark.classList.add('on');
  }

  // The taped note: the task and its bars. Hidden on the practice range.
  mission(view) {
    const box = $('objective');
    box.hidden = !view?.task;                        // no task while Juno is only talking
    if (!view?.task) { this.note = null; return; }
    if (this.note !== view.key) {                    // a new task is slapped on
      this.note = view.key;
      box.classList.remove('new');
      void box.offsetWidth;
      box.classList.add('new');
    }
    put('objective-task', view.task);
    const rows = $('objective-bars').children;
    for (let i = 0; i < rows.length; i++) {
      const bar = view.bars[i], row = rows[i];
      if (row.hidden !== !bar) row.hidden = !bar;
      if (!bar) continue;
      const [name, line] = row.children;
      if (name.textContent !== bar.label) name.textContent = bar.label;
      line.hidden = bar.share === null;
      line.firstChild.style.transform = `scaleX(${Math.max(0, Math.min(1, bar.share)).toFixed(3)})`;
      row.classList.toggle('warn', !!bar.warn);
    }
  }
  vitals(vitals) {
    $('vitals').hidden = !vitals;
    if (!vitals) return;
    $('shield-needle').style.transform = `rotate(${(START + (SWEEP * vitals.shield) / 100).toFixed(1)}deg)`;
    [...$('lamps').children].forEach((lamp, i) => lamp.classList.toggle('on', vitals.health > i * 25));
    $('cracks').style.opacity = (1 - vitals.health / 100).toFixed(2);
    $('vitals').classList.toggle('empty', vitals.shield === 0);
  }
  // A curved mark shows which side a bolt came from. angle: 0 is ahead, positive is to the right.
  hurt(angle, shielded) {
    const mark = $('hurt');
    mark.style.transform = `rotate(${angle.toFixed(2)}rad)`;
    mark.dataset.kind = shielded ? 'shield' : 'health';
    mark.getAnimations().forEach((a) => a.cancel());
    mark.animate([{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], 1300);
    $('flash').dataset.kind = mark.dataset.kind;
    $('flash').animate([{ opacity: 0.9 }, { opacity: 0 }], 450);
  }

  hit(target, points) {
    const best = target.distance > this.longest;
    this.longest = Math.max(this.longest, target.distance);
    this.toast(`Hit at ${target.distance} m` + (points ? `  +${points}` : best ? '. New best!' : ''), true);
  }
  miss(report) { const text = describeMiss(report); if (text) this.toast(text, false); }

  clearToast() { this.timer = 0; $('toast').classList.add('gone'); }

  toast(text, good) {
    put('toast', text);
    $('toast').classList.toggle('good', good);
    this.timer = 2.4;
  }
}
