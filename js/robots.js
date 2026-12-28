// Everything that can be shot besides steel plates: scouts, rollers, walkers and the locks on the bridge.
import { crossBall } from './drones.js';

export class Robots {
  constructor(drones, rollers, walkers, world) { Object.assign(this, { drones, rollers, walkers, world }); }

  get locks() { return this.world.locks || []; }
  get list() { return [...this.drones.list, ...this.rollers.list, ...this.walkers.list, ...this.locks.filter((lock) => !lock.dead)]; }
  // Walkers do not count: Wren can also sneak past them.
  get alive() { return this.drones.alive + this.rollers.alive; }

  // The first one that a bullet flying from a to b touches
  hit(a, b) {
    let best = this.drones.hit(a, b);
    const offer = (hit, target) => { if (hit && (!best || hit.part < best.part)) best = { ...hit, target }; };
    for (const roller of this.rollers.list) offer(roller.crossing(a, b), roller);
    const walker = this.walkers.hit(a, b);
    offer(walker, walker?.target);
    for (const lock of this.locks) { const part = lock.crossing(a, b, crossBall); if (part !== null) offer({ part, area: 'body' }, lock); }
    return best;
  }

  clear() { this.drones.clear(); this.rollers.clear(); this.walkers.empty(); }
  breakAll() { this.drones.breakAll(); this.rollers.breakAll(); this.walkers.switchOff(); }
}
