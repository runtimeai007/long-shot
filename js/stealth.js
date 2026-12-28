// Staying hidden: the noise Wren makes, marking walkers, who is looking for her, and the alarm.
import { Vector3 } from 'three';
import { NOISE } from '../data/enemies.js';

export class Stealth {
  constructor(walkers, world) {
    Object.assign(this, { walkers, world });
    this.on = { alarm() {} };
    this.at = new Vector3();
    this.clear();
  }
  clear() { this.time = this.wait = 0; this.called = false; }

  // A noise at a point. strong: how sure a walker gets that something is wrong
  noise(point, kind, strong = 0.5) { if (this.walkers.list.length) this.walkers.hear(point, NOISE[kind] || 0, strong); }
  // Bullets that land close to a lookout far away make it more and more nervous.
  impact(point) {
    this.noise(point, 'hit', 0.55);
    for (const w of this.walkers.list) if (w.far && w.center.distanceTo(point) < NOISE.hit) { w.hear(point, Math.min(0.99, w.aware + 0.36)); if (w.aware > 0.95) { w.last.set(...this.walkers.wrenAt); w.spot(true); } }
  }

  update(dt, player) {
    const { walkers } = this, speed = Math.hypot(player.speed.x, player.speed.z);
    if (player.onGround && !player.crouching && speed > 1.8 && (this.wait -= dt) <= 0) {   // her feet
      this.wait = 0.3;
      this.noise(this.at.set(player.pos.x, player.pos.y, player.pos.z), speed > 5.5 ? 'sprint' : 'walk', speed > 5.5 ? 0.62 : 0.45);
    }
    // One that found her calls for help after a while. Break it, or get out of its sight.
    if (walkers.hunting) {
      this.time += dt;
      if (this.time >= walkers.data.alarm && !this.called) { this.called = true; this.on.alarm(); }
    } else this.clear();
  }

  // Marks the walker closest to the aim, if Wren can see it. A marked one stays on the screen, even behind rocks.
  mark(eye, dir, wide = 0.05) {
    let best = null, least = Infinity;
    for (const w of this.walkers.list) {
      if (w.dead || w.state === 'off') continue;
      const far = w.center.distanceTo(eye), off = this.at.copy(w.center).sub(eye).angleTo(dir) - 1 / far;
      if (off < Math.min(wide, least) && (this.walkers.clear(eye, w.center) || this.walkers.clear(eye, w.eyeAt))) { best = w; least = off; }
    }
    if (best) best.marked = true;
    return best;
  }

  // The bar on the note while a walker calls for help
  get bar() {
    const { alarm } = this.walkers.data;
    return this.time > 0 && !this.called ? { label: `Alarm in ${Math.ceil(alarm - this.time)} s`, share: 1 - this.time / alarm, warn: true } : null;
  }
  // Signs over walkers: an eye that fills up while one notices Wren, red when it has found her
  signs(eye) {
    return this.walkers.list.filter((w) => w.state !== 'off' && (w.marked || !w.calm || w.aware > 0.05)).map((w) => {
      const kind = w.state === 'hunt' ? 'hunt' : !w.calm || w.aware > 0.05 ? 'look' : 'mark';
      return { kind, fill: w.aware, label: w.marked || kind === 'hunt' ? `${Math.round(w.center.distanceTo(eye))} m` : '', point: w.center.clone().setY(w.pos.y + 2.55) };
    });
  }
}
