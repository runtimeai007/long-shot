// The gun in Wren's hands: scope, breathing, recoil, firing and reloading.
import { MathUtils, Vector3 } from 'three';
import { zeroAngle } from './ballistics.js';

const MIL = 0.001;
const HIP_FOV = 70;
const WINDED_UNTIL = 0.35;        // after running out of air, breath must refill this far

export class Weapon {
  constructor(data, camera) {
    this.data = data;
    this.camera = camera;
    this.ammo = data.magazine;
    this.zoomStep = 0;
    this.zero = data.zero.start;
    this.raise = 0;               // 0 = at the hip, 1 = looking through the scope
    this.breath = 1;              // 1 = full lungs
    this.winded = false;
    this.holding = false;
    this.steady = 0;              // eases between wandering aim and held breath
    this.unrest = 1;              // eases between standing, crouching and moving
    this.clock = 0;
    this.beat = 0;
    this.job = null;              // working the bolt or reloading: { kind, move, time, total, steps }
    this.kick = { up: 0, side: 0, upSpeed: 0, sideSpeed: 0 };
    this.swayUp = this.swaySide = 0;
    this.offset = { up: 0, side: 0 };                 // added to where the camera points, in radians
    this.on = { fire() {}, step() {}, dial() {}, heartbeat() {} };
  }

  // New numbers after a visit to the workbench
  use(data) {
    this.data = data;
    this.zoomStep = Math.min(this.zoomStep, data.zooms.length - 1);
    this.ammo = Math.min(this.ammo, data.magazine);
  }
  refill() { this.ammo = this.data.magazine; }
  // Ready to go, with nothing left over from before.
  reset(zero = this.data.zero.start, zoomStep = 0) {
    this.refill();
    Object.assign(this, { zero, zoomStep: Math.min(zoomStep, this.data.zooms.length - 1), job: null, raise: 0, breath: 1, winded: false });
    Object.assign(this.kick, { up: 0, side: 0, upSpeed: 0, sideSpeed: 0 });
  }

  // aiming: the gun is up. scoped: and Wren looks through a scope.
  get aiming() { return this.raise > 0.85; }
  get scoped() { return this.aiming && this.data.looksThrough; }
  get zoom() { return this.data.zooms[this.zoomStep]; }

  // The view narrows by exactly the zoom number, so 8x really is eight times bigger.
  get fov() {
    const wide = Math.tan(MathUtils.degToRad(HIP_FOV / 2));
    const zoom = this.scoped ? this.zoom : 1 + this.raise * (this.data.looksThrough ? 0.4 : this.zoom - 1);
    return MathUtils.radToDeg(2 * Math.atan(wide / zoom));
  }
  // Aiming slows down with zoom, so the picture moves at the same speed on screen.
  get aimScale() { return this.aiming ? 1 / this.zoom : 1; }

  update(dt, actions, player) {
    const { data } = this;
    this.clock += dt;

    this.work(dt);
    const reloading = this.job?.kind === 'reload';
    const wantScope = actions.scope && !reloading;
    this.raise = MathUtils.clamp(this.raise + (wantScope ? dt : -dt) / data.scopeTime, 0, 1);

    if (this.scoped) {
      const step = MathUtils.clamp(this.zoomStep + actions.zoomBy, 0, data.zooms.length - 1);
      const zero = MathUtils.clamp(this.zero + actions.dialBy * data.zero.step, data.zero.min, data.zero.max);
      if (step !== this.zoomStep || zero !== this.zero) this.on.dial();
      this.zoomStep = step;
      this.zero = zero;
    }

    this.breathe(dt, actions);
    this.sway(dt, player);

    if (actions.reload && !this.job && this.ammo < data.magazine) this.startReload();
    if (actions.fire && !this.job) {
      if (this.ammo > 0) this.fire(); else this.startReload();
    }
    this.settleKick(dt);
  }

  start(kind, move) {
    const { time, steps } = this.data.moves[move];
    this.job = { kind, move, time: 0, total: time, steps, done: new Set() };
  }

  // Moves the current job along and reports each step (magazine out, bolt back...) as it happens.
  work(dt) {
    const { job } = this;
    if (!job) return;
    job.time += dt;
    for (const [step, at] of Object.entries(job.steps)) {
      if (job.time < at || job.done.has(step)) continue;
      job.done.add(step);
      // Rounds only count once the rifle is really ready: magazine in, and bolt closed if it was open.
      if (step === (job.move === 'reload' ? 'magIn' : 'boltDown') && job.kind === 'reload') this.ammo = this.data.magazine;
      this.on.step(step, job);
    }
    if (job.time >= job.total) this.job = null;
  }

  breathe(dt, actions) {
    const was = this.holding;
    this.holding = this.aiming && actions.holdBreath && !this.winded && this.breath > 0;
    if (this.holding) {
      this.breath = Math.max(0, this.breath - dt / this.data.breathTime);
      if (this.breath === 0) this.winded = true;
      if (!was) this.beat = 0;
      this.beat -= dt;
      if (this.beat <= 0) {                           // the heart speeds up as air runs out
        this.on.heartbeat();
        this.beat = 0.6 + this.breath * 0.4;
      }
    } else {
      this.breath = Math.min(1, this.breath + dt / 3.5);
      // The button must also be let go, so Wren does not hold her breath again by herself.
      if (this.breath > WINDED_UNTIL && !actions.holdBreath) this.winded = false;
    }
    this.steady += ((this.holding ? 1 : 0) - this.steady) * (1 - Math.exp(-dt * 7));
  }

  sway(dt, player) {
    const walking = Math.min(1, Math.hypot(player.speed.x, player.speed.z) / 2);
    const goal = (player.crouching ? 0.5 : 1) * (1 + walking * 2.5) * (this.winded ? 1.8 : 1);
    this.unrest += (goal - this.unrest) * (1 - Math.exp(-dt * 5));
    const size = this.data.swayMils * MIL * this.unrest * (1 - this.steady * 0.9) * this.raise;
    const t = this.clock;
    // Slow breathing up and down, plus smaller drifting that never quite repeats.
    this.swayUp = size * (0.65 * Math.sin(t * 1.45) + 0.3 * Math.sin(t * 2.9 + 1) + 0.12 * Math.sin(t * 7.3));
    this.swaySide = size * (0.6 * Math.sin(t * 0.83 + 2) + 0.35 * Math.sin(t * 2.1) + 0.12 * Math.sin(t * 6.1 + 1));
  }

  fire() {
    const { recoil, hipSpreadMils, aimSpreadMils = 0 } = this.data;
    const spread = this.aiming ? aimSpreadMils : hipSpreadMils;
    this.ammo--;
    const aim = new Vector3(0, 0, -1);
    if (spread) {
      const angle = Math.random() * Math.PI * 2, wide = Math.sqrt(Math.random()) * spread * MIL;
      aim.x += Math.cos(angle) * wide;
      aim.y += Math.sin(angle) * wide;
    }
    // Tilt up by the zero, so the bullet drops back onto the crosshair at the chosen distance.
    aim.normalize().applyAxisAngle(new Vector3(1, 0, 0), zeroAngle(this.data, this.zero));
    aim.applyQuaternion(this.camera.quaternion);
    this.on.fire(this.camera.position.clone(), aim);

    const force = (this.aiming ? recoil.scopedMils : recoil.hipMils) * MIL;
    this.kick.upSpeed += force * 34;
    this.kick.sideSpeed += (Math.random() - 0.35) * recoil.sideMils * MIL * 34;
    if (this.ammo > 0 && this.data.moves.bolt) this.start('bolt', 'bolt');
    else this.job = { kind: 'pause', move: '', time: 0, total: this.ammo > 0 ? this.data.fireGap : 0.35, steps: {}, done: new Set() };
  }

  startReload() {
    // An empty rifle still has the last fired case inside, so the bolt must be opened first.
    this.start('reload', this.ammo > 0 || !this.data.moves.reloadEmpty ? 'reload' : 'reloadEmpty');
  }

  // Recoil is a spring: it jumps, then settles back. Small steps keep it the same at any frame rate.
  settleKick(dt) {
    const k = this.kick;
    for (let left = dt; left > 0; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      k.upSpeed += (-150 * k.up - 22 * k.upSpeed) * h;
      k.sideSpeed += (-150 * k.side - 22 * k.sideSpeed) * h;
      k.up += k.upSpeed * h;
      k.side += k.sideSpeed * h;
    }
    this.offset.up = this.swayUp + k.up;
    this.offset.side = this.swaySide + k.side;
  }
}
