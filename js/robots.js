// Everything that can be shot besides steel plates: scouts, rollers, walkers, bikes and their mines, and the locks on the bridge.
import { crossBall } from './drones.js';

export class Robots {
  constructor(drones, rollers, walkers, chasers, world) { Object.assign(this, { drones, rollers, walkers, chasers, world }); }

  get locks() { return this.world.locks || []; }
  get list() { return [...this.drones.list, ...this.rollers.list, ...this.walkers.list, ...this.chasers.list, ...this.chasers.mines, ...this.locks.filter((lock) => !lock.dead && !lock.asleep)]; }
  // Walkers do not count: Wren can also sneak past them.
  get alive() { return this.drones.alive + this.rollers.alive + this.chasers.alive; }

  // The first one that a bullet flying from a to b touches
  // through: a set of things this bullet has been through already. Only the rail cannon has one: no shield or steel stops it.
  hit(a, b, through) {
    let best = this.drones.hit(a, b, through);
    const offer = (hit, target) => { if (hit && !through?.has(target) && (!best || hit.part < best.part)) best = { ...hit, target }; };
    for (const roller of this.rollers.list) offer(roller.crossing(a, b), roller);
    for (const thing of [...this.chasers.list, ...this.chasers.mines]) offer(thing.crossing(a, b), thing);
    const walker = this.walkers.hit(a, b, through);
    offer(walker, walker?.target);
    for (const lock of this.locks) { const part = lock.crossing(a, b, crossBall); if (part !== null) offer({ part, area: lock.steel && !through ? 'steel' : 'body' }, lock); }
    return best;
  }

  clear() { this.drones.clear(); this.rollers.clear(); this.walkers.empty(); this.chasers.clear(); }
  breakAll() { this.drones.breakAll(); this.rollers.breakAll(); this.walkers.switchOff(); this.chasers.breakAll(); }
}
