// Wren's shield and health. The shield comes back after a few safe seconds. Health comes back at checkpoints.
import { WREN } from '../data/enemies.js';

export class Vitals {
  constructor() {
    this.on = { hit() {}, broken() {}, charging() {}, down() {} };
    this.data = WREN;
    this.refill();
  }

  refill() {
    this.shield = WREN.shield;
    this.health = WREN.health;
    this.wait = 0;
  }
  // A friend with a toolbox
  patch() { this.health = WREN.health; }
  get full() { return this.shield === WREN.shield && this.health === WREN.health; }

  hit(damage, from) {
    if (this.health <= 0) return;
    const had = this.shield;
    this.shield = Math.max(0, had - damage);
    this.health = Math.max(0, this.health - (damage - (had - this.shield)));
    this.wait = this.data.shieldWait;
    this.on.hit(from, had > 0);
    if (had > 0 && this.shield === 0) this.on.broken();
    if (this.health === 0) this.on.down();
  }

  update(dt) {
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0 && this.shield < WREN.shield) this.on.charging();
    } else {
      this.shield = Math.min(WREN.shield, this.shield + this.data.shieldRate * dt);
    }
  }
}
