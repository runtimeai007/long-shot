// Numbers on screen while playing: wind, zero, zoom, distance, ammo, breath and shot results.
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
  const name = aimedAt.label || `${aimedAt.distance} m target`;
  if (!passed && aimedAt.isDrone) return '';
  if (!passed) return `Hit the ground ${Math.round(aimedAt.distance - distance)} m before the ${aimedAt.distance} m target`;
  if (Math.hypot(passed.up, passed.right) > 8) return '';
  const parts = [];
  if (Math.abs(passed.up) > 0.05) parts.push(length(passed.up) + (passed.up > 0 ? ' high' : ' low'));
  if (Math.abs(passed.right) > 0.05) parts.push(length(passed.right) + (passed.right > 0 ? ' right' : ' left'));
  return parts.length ? `Missed the ${name}: ${parts.join(', ')}` : '';
}

export class Hud {
  constructor() { this.longest = 0; this.timer = 0; }

  update(dt, { weapon, wind, player, range }) {
    // The arrow is relative to where Wren looks. Pointing up means blowing away from her.
    const sin = Math.sin(player.turn), cos = Math.cos(player.turn);
    const away = -wind.x * sin - wind.z * cos, right = wind.x * cos - wind.z * sin;
    $('wind-arrow').style.transform = `rotate(${Math.round((Math.atan2(right, away) * 180) / Math.PI)}deg)`;
    put('wind-speed', wind.speed.toFixed(1) + ' m/s');
    put('ammo', weapon.job?.kind === 'reload' ? 'Reloading' : `${weapon.ammo} / ${weapon.data.magazine}`);

    $('scope-info').hidden = !weapon.scoped;
    $('aim-dot').hidden = weapon.raise > 0.3;
    if (weapon.scoped) {
      put('info-range', range ? Math.round(range) + ' m' : 'none');
      put('info-zero', weapon.zero + ' m');
      put('info-zoom', weapon.zoom + 'x');
      const bar = $('breath-fill');
      bar.style.transform = `scaleX(${weapon.breath.toFixed(3)})`;
      bar.classList.toggle('winded', weapon.winded);
    }
    this.timer -= dt;
    $('toast').classList.toggle('gone', this.timer <= 0);
  }

  robotHit({ area, broke, distance }) {
    const text = broke ? `Scout down at ${Math.round(distance)} m` : 'Body hit. The glowing sensor breaks it in one shot';
    this.toast(text + (broke && area === 'sensor' ? '. Clean sensor hit' : ''), true);
  }

  // The mission corner: objective, task and bars. Hidden on the practice range.
  mission(view) {
    $('objective').hidden = !view;
    if (!view) return;
    put('objective-title', view.title);
    put('objective-task', view.task);
    const rows = $('objective-bars').children;
    for (let i = 0; i < rows.length; i++) {
      const bar = view.bars[i], row = rows[i];
      if (row.hidden !== !bar) row.hidden = !bar;
      if (!bar) continue;
      const [name, line] = row.children;
      if (name.textContent !== bar.label) name.textContent = bar.label;
      line.firstChild.style.transform = `scaleX(${Math.max(0, Math.min(1, bar.share)).toFixed(3)})`;
      row.classList.toggle('warn', !!bar.warn);
    }
  }
  vitals(vitals) {
    $('vitals').hidden = !vitals;
    if (!vitals) return;
    $('shield-fill').style.transform = `scaleX(${(vitals.shield / 100).toFixed(3)})`;
    $('health-fill').style.transform = `scaleX(${(vitals.health / 100).toFixed(3)})`;
    $('vitals').classList.toggle('warn', vitals.shield === 0);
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

  hit(target) {
    const best = target.distance > this.longest;
    this.longest = Math.max(this.longest, target.distance);
    this.toast(`Hit at ${target.distance} m` + (best ? '. Your longest yet' : ''), true);
  }
  miss(report) { const text = describeMiss(report); if (text) this.toast(text, false); }

  clearToast() { this.timer = 0; $('toast').classList.add('gone'); }

  toast(text, good) {
    put('toast', text);
    $('toast').classList.toggle('good', good);
    this.timer = 3.5;
  }
}
