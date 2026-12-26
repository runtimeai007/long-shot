// The view through the scope: a dark surround and a reticle marked in mils.
export class ScopeView {
  constructor() {
    this.canvas = document.getElementById('scope');
    this.ctx = this.canvas.getContext('2d');
    this.drawn = '';
  }

  update(weapon) {
    this.canvas.hidden = !weapon.scoped;
    if (!weapon.scoped) return;
    const key = [innerWidth, innerHeight, devicePixelRatio, weapon.zoom].join();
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
    const mil = (h / 2) / Math.tan((fov * Math.PI) / 360) / 1000;
    const every = mil >= 8 ? 1 : mil >= 4 ? 2 : 5;
    const line = (x1, y1, x2, y2, thick) => {
      ctx.lineWidth = thick; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    };
    ctx.strokeStyle = '#05080b';
    ctx.fillStyle = '#05080b';
    const gap = 7, heavy = r * 0.72;
    for (const s of [-1, 1]) {
      line(cx + s * gap, cy, cx + s * r, cy, 1.2);
      line(cx + s * heavy, cy, cx + s * r, cy, 4);
      line(cx, cy + s * gap, cx, cy + s * r, 1.2);
    }
    line(cx, cy - heavy, cx, cy - r, 4);
    line(cx, cy + r * 0.86, cx, cy + r, 4);
    ctx.font = '13px "Segoe UI", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (let m = every, n = 1; m * mil < r * 0.84; m += every, n++) {
      const d = m * mil, big = n % 5 === 0, size = big ? 9 : 5;
      line(cx - size, cy + d, cx + size, cy + d, 1.2);
      if (d < heavy) {
        line(cx - size, cy - d, cx + size, cy - d, 1.2);
        for (const s of [-1, 1]) line(cx + s * d, cy - size, cx + s * d, cy + size, 1.2);
      }
      if (big) ctx.fillText(String(m), cx + 14, cy + d);
    }
    ctx.fillStyle = '#ff5a1f';
    ctx.beginPath(); ctx.arc(cx, cy, 1.8, 0, Math.PI * 2); ctx.fill();
  }
}
