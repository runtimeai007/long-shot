// What Wren carries: the rifle and the sidearm, switching between them, and the mods on each.
import { WEAPONS } from '../data/weapons.js';
import { Weapon } from './weapon.js';
import { RifleModel } from './rifle-model.js';
import { SidearmModel } from './sidearm-model.js';
import { withMods } from './progress.js';

const AWAY = 0.2, READY = 0.42;                    // seconds until the old gun is gone, and the new one is up

export class Arms {
  constructor(camera, progress) {
    this.progress = progress;
    this.onSwap = () => {};
    this.list = {
      surveyor: { weapon: new Weapon(WEAPONS.surveyor, camera), model: new RifleModel(camera) },
      spark: { weapon: new Weapon(WEAPONS.spark, camera), model: new SidearmModel(camera) },
    };
    this.held = 'surveyor';
    this.swap = null;
    this.setups = {};                              // what is on each gun now
    this.fitAll();
  }

  get weapon() { return this.list[this.held].weapon; }
  get model() { return this.list[this.held].model; }
  get rifle() { return this.list.surveyor; }

  // Puts the saved mods on. The workbench can also show a mod that is not fitted yet.
  fitAll() { for (const id of Object.keys(this.list)) this.show(id, this.progress.setup(id)); }
  show(id, setup) {
    const { weapon, model } = this.list[id];
    this.setups[id] = setup;
    weapon.use(withMods(WEAPONS[id], setup));
    model.fit(setup);
  }

  refill() { for (const { weapon } of Object.values(this.list)) weapon.refill(); }
  // zero and zoom are for the rifle, when going back to a checkpoint
  reset(zero, zoomStep) {
    this.held = 'surveyor';
    this.swap = null;
    this.list.surveyor.weapon.reset(zero, zoomStep);
    this.list.spark.weapon.reset();
  }

  // One step to the next weapon. A reload that was not finished has to start again.
  next() {
    if (this.swap) return;
    const ids = Object.keys(this.list), { weapon } = this;
    if (weapon.job?.kind === 'reload') weapon.job = null;
    this.swap = { to: ids[(ids.indexOf(this.held) + 1) % ids.length], time: 0 };
    this.onSwap();
  }

  update(dt, actions, player) {
    if (actions.swap) this.next();
    let { swap } = this;
    if (swap) {
      swap.time += dt;
      if (swap.time >= AWAY && this.held !== swap.to) {
        this.weapon.raise = 0;
        this.held = swap.to;
      }
      if (swap.time >= READY) this.swap = swap = null;
    }
    this.weapon.update(dt, swap ? { ...actions, fire: false, scope: false, reload: false } : actions, player);
  }

  hide() { for (const { model } of Object.values(this.list)) model.holder.visible = false; }
  get reticle() { return this.setups.surveyor.reticle; }

  // Moves the gun in Wren's hands. The other one stays out of sight.
  draw(dt, player) {
    const { swap } = this;
    for (const [id, { weapon, model }] of Object.entries(this.list)) {
      model.low = id !== this.held ? 1 : !swap ? 0 : swap.time < AWAY ? swap.time / AWAY : 1 - (swap.time - AWAY) / (READY - AWAY);
      model.update(dt, weapon, player);
    }
  }
}
