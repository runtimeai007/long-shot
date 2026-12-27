// The view through the scope: a dark surround and a reticle marked in mils.
export class ScopeView {
  constructor() {
    this.canvas = document.getElementById('scope');
    this.ctx = this.canvas.getContext('2d');
    this.drawn = '';
    this.reticle = null;                             // a choice from data/mods.js
  }

  update(weapon) {
    this.canvas.hidden = !weapon.scoped;
    if (!weapon.scoped) return;
    const key = [innerWidth, innerHeight, devicePixelRatio, weapon.zoom, this.reticle.id].join();
    if (key !== this.drawn) { this.drawn = key; this.draw(weapon.fov); }
  }

  draw(fov) {
    const { canvas, ctx } = this, w = innerWidth, h = innerHeight, cx = w / 2, cy = h / 2;
    canvas.width = Math.round(w * devicePixelRatio);
    canvas.height = Math.round(h * devicePixelRatio);
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    const r = Math.min(w, h) * 0.47;

    ctx.fillStyle = '#04070a';
    ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.arc(cx, cy, r, 0, Math.PI * 2, true); ctx.fill();
    const shade = ctx.createRadialGradient(cx, cy, r * 0.9, cx, cy, r + 1);
    shade.addColorStop(0, 'rgba(4,7,10,0)');
    shade.addColorStop(1, 'rgba(4,7,10,0.95)');
    ctx.fillStyle = shade;
    ctx.beginPath(); ctx.arc(cx, cy, r + 1, 0, Math.PI * 2); ctx.fill();

    // Marks match real angles at this zoom, so they can be used to measure drop and wind.
    drawReticle(ctx, { cx, cy, r, mil: (h / 2) / Math.tan((fov * Math.PI) / 360) / 1000, reticle: this.reticle });
  }
}

// mil: how many pixels one mil covers. Also used for the small picture at the workbench.
export function drawReticle(ctx, { cx, cy, r, mil, reticle }) {
  const line = (x1, y1, x2, y2, thick) => {
    ctx.lineWidth = thick; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  const every = mil >= 8 ? 1 : mil >= 4 ? 2 : mil >= 2 ? 5 : 10, heavy = r * 0.72;
  const full = reticle.id === 'cross';
  ctx.strokeStyle = ctx.fillStyle = '#05080b';
  const gap = { cross: 7, dot: r * 0.3, arrow: 26, circle: 40 }[reticle.id];
  for (const s of [-1, 1]) {
    if (reticle.id !== 'dot') line(cx + s * gap, cy, cx + s * r, cy, 1.2);
    line(cx + s * heavy, cy, cx + s * r, cy, 4);
  }
  if (full) line(cx, cy - gap, cx, cy - r, 1.2);
  line(cx, cy + gap, cx, cy + r, 1.2);
  line(cx, cy - heavy, cx, cy - r, 4);
  line(cx, cy + r * 0.86, cx, cy + r, 4);
  // Every reticle keeps the marks for bullet drop. Only the field cross has marks on all sides.
  ctx.font = '13px "Segoe UI", sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for (let m = every, n = 1; m * mil < r * 0.84; m += every, n++) {
    const d = m * mil, big = n % 5 === 0, size = big ? 9 : 5;
    if (d < gap) continue;
    if (full || big) line(cx - size, cy + d, cx + size, cy + d, 1.2);
    if (full && d < heavy) {
      line(cx - size, cy - d, cx + size, cy - d, 1.2);
      for (const s of [-1, 1]) line(cx + s * d, cy - size, cx + s * d, cy + size, 1.2);
    }
    if (big) ctx.fillText(String(m), cx + 14, cy + d);
  }
  ctx.fillStyle = ctx.strokeStyle = reticle.paint;
  if (reticle.id === 'arrow') {                      // the tip is the exact middle
    ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(cx - 13, cy + 17); ctx.lineTo(cx, cy); ctx.lineTo(cx + 13, cy + 17); ctx.stroke();
    return;
  }
  if (reticle.id === 'circle') { ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(cx, cy, reticle.id === 'dot' ? 3.2 : 1.8, 0, Math.PI * 2); ctx.fill();
}
