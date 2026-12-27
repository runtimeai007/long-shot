// Small signs over important places. If the place is out of view, the sign sits at the edge and points to it.
import { Vector3 } from 'three';

const COUNT = 9;

export class Markers {
  constructor(camera) {
    this.camera = camera;
    this.at = new Vector3();
    const box = document.getElementById('markers');
    this.pool = Array.from({ length: COUNT }, () => {
      const el = document.createElement('div');
      el.className = 'marker';
      el.hidden = true;
      el.append(document.createElement('i'), document.createElement('span'));
      box.append(el);
      return el;
    });
  }

  // list: { point, kind: 'goal' or 'enemy', label }
  update(list, scoped) {
    const w = innerWidth, h = innerHeight, round = Math.min(w, h) * 0.43;
    this.pool.forEach((el, i) => {
      const item = list[i];
      if (el.hidden !== !item) el.hidden = !item;
      if (!item) return;
      const at = this.at.copy(item.point).applyMatrix4(this.camera.matrixWorldInverse);
      const behind = at.z > 0;
      at.applyMatrix4(this.camera.projectionMatrix);
      let x = at.x * w / 2, y = -at.y * h / 2;
      if (behind) { x = -x; y = Math.abs(y) + h; }
      const out = scoped ? Math.hypot(x, y) > round || behind : behind || Math.abs(x) > w * 0.46 || Math.abs(y) > h * 0.42;
      let angle = 0;
      if (out) {
        angle = Math.atan2(x, -y);
        const shrink = scoped ? round / Math.hypot(x, y) : Math.min(w * 0.46 / Math.abs(x || 1), h * 0.42 / Math.abs(y || 1));
        x *= shrink; y *= shrink;
      }
      el.style.transform = `translate(${(w / 2 + x).toFixed(1)}px, ${(h / 2 + y).toFixed(1)}px)`;
      el.firstChild.style.transform = out ? `rotate(${angle.toFixed(2)}rad)` : 'rotate(180deg) translateY(0.9rem)';
      const kind = item.kind + (out ? ' out' : '');
      if (el.dataset.kind !== kind) el.dataset.kind = kind;
      const label = out || scoped ? '' : item.label;
      if (el.lastChild.textContent !== label) el.lastChild.textContent = label;
    });
  }
}
