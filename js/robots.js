// Everything that can be shot besides steel plates: scouts, rollers and the locks on the bridge.
import { crossBall } from './drones.js';

export class Robots {
  constructor(drones, rollers, world) { Object.assign(this, { drones, rollers, world }); }

  get locks() { return this.world.locks || []; }
  get list() { return [...this.drones.list, ...this.rollers.list, ...this.locks.filter((lock) => !lock.dead)]; }
  get alive() { return this.drones.alive + this.rollers.alive; }

  // The first one that a bullet flying from a to b touches
  hit(a, b) {
    let best = this.drones.hit(a, b);
    const offer = (hit, target) => { if (hit && (!best || hit.part < best.part)) best = { ...hit, target }; };
    for (const roller of this.rollers.list) offer(roller.crossing(a, b), roller);
    for (const lock of this.locks) { const part = lock.crossing(a, b, crossBall); if (part !== null) offer({ part, area: 'body' }, lock); }
    return best;
  }

  clear() { this.drones.clear(); this.rollers.clear(); }
  breakAll() { this.drones.breakAll(); this.rollers.breakAll(); }
}
