// Wren's guns: which ones are carried, switching between them, and the mods on each.
import { WEAPONS } from '../data/weapons.js';
import { Weapon } from './weapon.js';
import { RifleModel } from './rifle-model.js';
import { SidearmModel } from './sidearm-model.js';
import { CarbineModel } from './carbine-model.js';
import { LongbowModel } from './longbow-model.js';
import { ScatterModel } from './scatter-model.js';
import { ArcModel } from './arc-model.js';
import { RailModel } from './rail-model.js';
import { withMods } from './progress.js';

const AWAY = 0.2, READY = 0.42;                    // seconds until the old gun is gone, and the new one is up

export class Arms {
  constructor(camera, progress) {
    this.progress = progress;
    this.onSwap = () => {};
    const MODELS = { surveyor: RifleModel, spark: SidearmModel, carbine: CarbineModel, longbow: LongbowModel, scatter: ScatterModel, arc: ArcModel, rail: RailModel };
    this.list = Object.fromEntries(Object.entries(MODELS).map(([id, Model]) => [id, { weapon: new Weapon(WEAPONS[id], camera), model: new Model(camera) }]));
    this.carried = Object.keys(this.list);         // on the practice range Wren has them all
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

  // spare: how many extra rounds each gun gets. Guns that are not in the list never run out.
  carry(spare = {}) { for (const [id, { weapon }] of Object.entries(this.list)) weapon.spare = spare[id] ?? Infinity; }
  refill() { for (const { weapon } of Object.values(this.list)) weapon.refill(); }
  // zero and zoom are for the Surveyor, when going back to a checkpoint
  reset(zero, zoomStep) {
    this.held = 'surveyor';
    this.swap = null;
    for (const { weapon } of Object.values(this.list)) weapon.reset();
    this.rifle.weapon.reset(zero, zoomStep);
  }

  // One step to the next weapon, or back. A reload that was not finished has to start again.
  next(by = 1) {
    if (this.swap || this.carried.length < 2) return;
    const ids = this.carried, { weapon } = this;
    if (weapon.job?.kind === 'reload') weapon.job = null;
    this.swap = { to: ids[(ids.indexOf(this.held) + by + ids.length) % ids.length], time: 0 };
    this.onSwap(this.swap.to);
  }

  // Straight to one gun, for example a new one
  take(id) {
    if (id === this.held) return;
    if (this.weapon.job?.kind === 'reload') this.weapon.job = null;
    this.swap = { to: id, time: 0 };
    this.onSwap(id);
  }

  update(dt, actions, player) {
    if (actions.swap) this.next(actions.swap);
    let { swap } = this;
    if (swap) {
      swap.time += dt;
      if (swap.time >= AWAY && this.held !== swap.to) {
        this.weapon.raise = 0;
        this.held = swap.to;
      }
      if (swap.time >= READY) this.swap = swap = null;
    }
    if (swap) this.weapon.charge = 0;                // a shot that was not finished is gone
    this.weapon.update(dt, swap ? { ...actions, fire: false, trigger: false, scope: false, reload: false } : actions, player);
  }

  // Not many rounds left in the gun she holds
  get low() { const { weapon } = this; return weapon.spare + weapon.ammo <= weapon.data.magazine; }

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
