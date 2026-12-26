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
  if (!aimedAt) return '';
  if (!passed) return `Hit the ground ${Math.round(aimedAt.distance - distance)} m before the ${aimedAt.distance} m target`;
  if (Math.hypot(passed.up, passed.right) > 8) return '';
  const parts = [];
  if (Math.abs(passed.up) > 0.05) parts.push(length(passed.up) + (passed.up > 0 ? ' high' : ' low'));
  if (Math.abs(passed.right) > 0.05) parts.push(length(passed.right) + (passed.right > 0 ? ' right' : ' left'));
  return parts.length ? `Missed the ${aimedAt.distance} m target: ${parts.join(', ')}` : '';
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

  hit(target) {
    const best = target.distance > this.longest;
    this.longest = Math.max(this.longest, target.distance);
    this.toast(`Hit at ${target.distance} m` + (best ? '. Your longest yet' : ''), true);
  }
  miss(report) { const text = describeMiss(report); if (text) this.toast(text, false); }

  toast(text, good) {
    put('toast', text);
    $('toast').classList.toggle('good', good);
    this.timer = 3.5;
  }
}
