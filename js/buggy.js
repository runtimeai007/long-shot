// Juno's buggy: how it drives, jumps, slides and crashes, and the gun on its roof.
// It drives by itself. The player steers, brakes and boosts.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { glow } from './pieces.js';
import { loadParts } from './parts.js';
import { BUGGY, PARK, STEP_OUT } from '../data/mine.js';

const WHEEL = 0.45, HALF = 1.25;                      // wheel size, and how far the axles are from the middle
const PIVOT = 2.35, BACK = 6.6, UP = 0.75;            // the camera turns around a spot over the roof
const GUN = { y: 1.98, z: -0.42 }, MUZZLE = 0.95;
const { clamp, lerp } = THREE.MathUtils;
const turnTo = (from, to) => THREE.MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;

export class Buggy {
  // land: { groundAt, bumps, solids, roadZ, edge, gap, yard }
  constructor(scene, land) {
    Object.assign(this, { land, scene });
    this.on = { crash() {}, land() {}, fell() {}, smash() {}, slide() {}, stopped() {} };
    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ';
    this.pos = { x: 0, y: 0, z: 0 };
    this.old = { ...this.pos, turn: 0 };
    this.vel = new THREE.Vector3();
    this.center = new THREE.Vector3();
    this.inside = false;                              // where the camera is: true at the wheel, false behind the buggy
    this.box = { min: { x: 0, y: -99, z: 0 }, max: { x: 0, y: -98, z: 0 } };       // solid while it is parked
    land.solids.push(this.box);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 5.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softShade(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    this.shade = shade;
    scene.add(shade, this.group);
    this.makeGun();
    this.makeFlames();
    loadParts('assets/mission4/buggy.glb').then(({ scene: shape }) => {
      this.group.add(shape);
      const part = (name) => shape.getObjectByName(name);
      this.parts = { wheel: part('steering_wheel'), steer: [part('steer_left'), part('steer_right')], front: [part('wheel_front_left'), part('wheel_front_right')], rear: [part('wheel_rear_left'), part('wheel_rear_right')] };
      this.eye = part('driver_eye')?.position.clone();
    }, () => { /* the game works without it */ });
    this.eye = new THREE.Vector3(0.28, 1.44, -0.36);
    this.reset();
  }

  // Two barrels on a ring on the roof. Juno welded it on from old rifle parts.
  makeGun() {
    const dark = new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.6, metalness: 0.4 }), paint = new THREE.MeshStandardMaterial({ color: 0xb5531f, roughness: 0.7 }), lamp = glow(0.7, 4.2, 2.8);
    this.gun = new THREE.Group(); this.barrels = new THREE.Group();
    const foot = new Builder(), head = new Builder();
    foot.add(dark, new THREE.CylinderGeometry(0.34, 0.4, 0.16, 16), 0, 0, 0); foot.box(paint, 0, 0.06, 0, 0.2, 0.3, 0.34); for (const s of [-1, 1]) foot.box(dark, s * 0.19, 0.08, 0, 0.07, 0.4, 0.26);
    head.box(paint, 0, -0.08, 0.08, 0.22, 0.17, 0.46); head.box(dark, 0, -0.07, -0.2, 0.16, 0.13, 0.16); head.box(lamp, 0, 0.0, -0.29, 0.05, 0.03, 0.03);
    for (const s of [-1, 1]) head.add(paint, new THREE.CylinderGeometry(0.12, 0.12, 0.1, 14).rotateZ(Math.PI / 2), s * 0.19, -0.08, -0.02);    // two drums of rounds
    for (const s of [-1, 1]) { head.pipe(dark, [s * 0.09, 0, 0.2], [s * 0.09, 0, MUZZLE], 0.045, 10); head.pipe(dark, [s * 0.09, 0, MUZZLE - 0.16], [s * 0.09, 0, MUZZLE], 0.066, 10); head.pipe(lamp, [s * 0.09, 0.062, 0.3], [s * 0.09, 0.062, 0.6], 0.012, 5); }
    foot.finish(this.gun); head.finish(this.barrels);
    this.barrels.position.y = 0.36;
    this.gun.position.set(0, GUN.y, GUN.z);
    this.gun.rotation.order = this.barrels.rotation.order = 'YXZ';
    this.gun.add(this.barrels);
    this.group.add(this.gun);
    this.aimAt = new THREE.Vector3();
    this.kick = 0;
  }
  makeFlames() {
    this.fire = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 3.2, 7), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.flames = [-0.36, 0.36].map((x) => { const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.5, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.75), this.fire); mesh.position.set(x, 0.62, -1.95); this.group.add(mesh); return mesh; });
  }

  // car: { x, dir } puts it on the road, ready to go. dir: -1 drives to the mine, 1 away from it. Without it, the buggy is parked.
  reset(car = null) {
    const x = car ? car.x : PARK.x, z = car ? this.land.roadZ(x) : PARK.z;
    this.dir = car?.dir ?? -1;
    this.driving = !!car;
    this.parking = null;
    Object.assign(this, { boost: 1, boosting: false, steer: 0, vy: 0, air: 0, pitch: 0, roll: 0, spin: 0, around: null, wanted: { steer: 0, brake: false, boost: false }, shaken: 0, sliding: 0, gone: false, wet: 0 });
    const slope = this.land.roadZ(x + this.dir) - z;
    this.turn = Math.atan2(-this.dir, -slope);
    if (!car) this.turn = -Math.PI / 2;                // parked with its nose toward the way out
    this.vel.set(0, 0, 0);
    if (car && car.speed) this.vel.set(-Math.sin(this.turn), 0, -Math.cos(this.turn)).multiplyScalar(car.speed);
    Object.assign(this.pos, { x, y: this.land.groundAt(x, z), z });
    this.old = { ...this.pos, turn: this.turn };
    this.park(!car);
    this.settle(0);
  }
  // Solid for Wren while nobody drives it
  park(on) { const { pos, box } = this, s = Math.abs(Math.sin(this.turn)), c = Math.abs(Math.cos(this.turn)), w = s * 1.9 + c * 0.95, d = c * 1.9 + s * 0.95; Object.assign(box.min, { x: pos.x - w, y: on ? pos.y : -99, z: pos.z - d }); Object.assign(box.max, { x: pos.x + w, y: on ? pos.y + 1.9 : -98, z: pos.z + d }); }

  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  get forward() { return -Math.sin(this.turn) * this.vel.x - Math.cos(this.turn) * this.vel.z; }
  // Meters it has come in the direction it should go
  get along() { return this.pos.x * this.dir; }

  control(actions) {
    this.wanted = { steer: -actions.moveX, brake: actions.moveY > 0.4, gas: actions.moveY < -0.4, boost: actions.boost };
    if (actions.swap) this.inside = !this.inside;
  }

  // Fixed small steps, like Wren's own movement
  step(dt) {
    const { pos, vel, land, wanted } = this, B = BUGGY;
    this.old = { ...pos, turn: this.turn };
    if (!this.driving) return;
    let { steer, brake, boost } = wanted, goal = brake ? B.slow : wanted.gas ? B.cruise * 1.08 : B.cruise;
    if (this.parking) {                              // the rest goes by itself
      const { parking } = this, x = PARK.x - pos.x, z = PARK.z - pos.z, far = Math.hypot(x, z);
      if (parking.time !== undefined) { this.slideIn(dt); return; }
      steer = clamp(turnTo(this.turn, Math.atan2(-x, -z)) * 2.4, -1, 1);
      goal = 14; boost = false; brake = this.speed > 14.5;
      if (far < 9) { Object.assign(parking, { time: 0, total: Math.max(0.9, (2 * far) / Math.max(8, this.speed)), from: { ...pos }, turn: this.turn }); this.on.slide(); return; }
    }
    this.boosting = boost && this.boost > 0 && !(this.empty && this.boost < 0.12);
    this.empty = boost && (this.boost <= 0 || this.empty && this.boost < 0.12);
    this.boost = clamp(this.boost + (this.boosting ? -dt / B.boostTime : dt / B.boostBack), 0, 1);
    this.steer += (steer - this.steer) * (1 - Math.exp(-dt * 9));
    const off = Math.abs(pos.z - land.roadZ(pos.x)), soft = pos.x > 190 && off > 7;
    if (this.boosting) goal = B.top;
    // On the way out, the ramp helps: nobody falls into the gap with an empty boost
    const climbs = this.dir > 0 && !brake && pos.x > land.gap.from - 34 && pos.x < land.gap.from;
    if (climbs) goal = Math.max(goal, 33);
    if (soft) goal *= B.soft;
    const sin = Math.sin(this.turn), cos = Math.cos(this.turn);
    let ahead = -sin * vel.x - cos * vel.z, side = cos * vel.x - sin * vel.z;        // side: sliding to the right
    if (this.air < 0.12) {
      const gas = goal > ahead ? (this.boosting || climbs ? B.boostGas : B.gas) : brake ? B.brake : this.boosting ? 0 : 7;
      ahead += clamp(goal - ahead, -gas * dt, gas * dt);
      const slip = Math.exp(-dt * (soft ? B.softGrip : B.grip));
      this.sliding = Math.abs(side);
      side *= slip;
      this.turn += this.steer * Math.min(Math.abs(ahead) * B.tight, B.turn) * dt;
      vel.x = -sin * ahead + cos * side; vel.z = -cos * ahead - sin * side;
    } else this.turn += this.steer * 0.25 * dt;
    // Nobody drives the wrong way: far from the direction of the road, the wheel turns back by itself
    const road = Math.atan2(-this.dir, -(land.roadZ(pos.x + this.dir) - land.roadZ(pos.x))), wrong = turnTo(road, this.turn);
    if (Math.abs(wrong) > 0.95) this.turn -= Math.sign(wrong) * (Math.abs(wrong) - 0.95) * dt * 6;
    pos.x += vel.x * dt; pos.z += vel.z * dt;
    if (this.around && (this.around.time -= dt) > 0) { pos.z += this.around.side * 9 * dt; vel.x += this.dir * 14 * dt; }
    this.bump();
    // Up and down: it follows the ground, and flies when the ground drops away faster than it can fall
    const ground = land.groundAt(pos.x, pos.z), before = land.groundAt(this.old.x, this.old.z), rise = (ground - before) / dt;
    this.vy -= B.gravity * dt;
    pos.y += this.vy * dt;
    if (pos.y <= ground || this.air === 0 && pos.y - ground < 0.05) {
      const hit = rise - this.vy;
      if (this.air > 0.35) this.on.land(Math.min(1, Math.max(0, hit) / 12));
      if (this.air > 0.35) this.shaken = Math.min(1, hit / 10);
      pos.y = ground; this.vy = clamp(rise, -14, 14); this.air = 0;
    } else this.air += dt;
    const { gap } = land;
    if (pos.x > gap.from && pos.x < gap.to && pos.y < gap.high - 3.5 && !this.gone) { this.gone = true; this.on.fell(); }
  }

  // Juno's favorite way to park: a half turn on sand, with the nose toward the way out
  slideIn(dt) {
    const { parking, pos, vel, land } = this, t = Math.min(1, (parking.time += dt) / parking.total), far = 1 - (1 - t) ** 2, was = { ...pos };
    pos.x = lerp(parking.from.x, PARK.x, far); pos.z = lerp(parking.from.z, PARK.z, far); pos.y = land.groundAt(pos.x, pos.z);
    this.turn = parking.turn + turnTo(parking.turn, -Math.PI / 2 - 0.001) * t * t * (3 - 2 * t);
    vel.set((pos.x - was.x) / dt, 0, (pos.z - was.z) / dt);
    this.sliding = 9 * (1 - t); this.steer = -1 + t;
    if (t < 1) return;
    vel.set(0, 0, 0); this.sliding = 0; this.steer = 0;
    this.driving = false; this.parking = null;
    this.park(true);
    this.on.stopped(STEP_OUT);
  }

  // Rocks, wrecks, barrels, walls and the steep sides of the road
  bump() {
    const { pos, land, vel } = this;
    for (const thing of land.bumps) {
      if (thing.gone || Math.abs(thing.x - pos.x) > 6) continue;
      const x = pos.x - thing.x, z = pos.z - thing.z, far = Math.hypot(x, z) || 0.01, need = thing.r + BUGGY.size;
      if (far > need || pos.y > land.groundAt(thing.x, thing.z) + 1.5) continue;
      if (thing.kind === 'barrel') { this.on.smash(thing, vel.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, 3, 0))); vel.multiplyScalar(0.985); continue; }
      this.push(x / far, z / far, need - far, thing.kind);
      // It slides around the rock instead of getting stuck on it
      if (x * this.dir < need * 0.5) this.around = { side: Math.abs(z) > 0.3 ? Math.sign(z) : -Math.sign(thing.z - land.roadZ(thing.x)) || 1, time: 0.4 };
    }
    if (pos.x > 200) {
      const off = pos.z - land.roadZ(pos.x);
      if (Math.abs(off) > land.edge) this.push(0, -Math.sign(off), Math.abs(off) - land.edge, 'side');
    } else for (const box of land.solids) {
      if (box === this.box || box.max.y < pos.y + 0.2) continue;
      const x = pos.x - clamp(pos.x, box.min.x, box.max.x), z = pos.z - clamp(pos.z, box.min.z, box.max.z), far = Math.hypot(x, z);
      if (far < BUGGY.size && far > 0) this.push(x / far, z / far, BUGGY.size - far, 'wall');
    }
    if (pos.x < 176) { const wide = pos.x > 88 ? 8 : 60; if (Math.abs(pos.z) > wide) this.push(0, -Math.sign(pos.z), Math.abs(pos.z) - wide, 'side'); }
  }
  push(x, z, deep, kind) {
    const { pos, vel } = this, into = -(vel.x * x + vel.z * z);
    pos.x += x * deep; pos.z += z * deep;
    if (into <= 0) return;
    const bounce = kind === 'side' ? 1.1 : 1.35;
    vel.x += x * into * bounce; vel.z += z * into * bounce;
    if (into > 3) { vel.multiplyScalar(kind === 'side' ? 0.93 : 0.8); this.on.crash(into, kind, { x: pos.x - x * 1.2, y: pos.y + 0.8, z: pos.z - z * 1.2 }); }
  }
  // A bike slams into the side. side: 1 pushes it to the right
  shove(side, strong) { this.vel.x += Math.cos(this.turn) * side * strong; this.vel.z -= Math.sin(this.turn) * side * strong; this.shaken = Math.max(this.shaken, 0.5); }

  // Every frame: the parts that only have to look right
  move(dt) {
    const { groundAt } = this.land, { pos, turn } = this, sin = -Math.sin(turn), cos = -Math.cos(turn);
    if (this.air > 0.15) this.pitch += (Math.atan2(this.vy, Math.max(8, this.speed)) * 0.7 - this.pitch) * (1 - Math.exp(-dt * 3));
    else {
      const nose = groundAt(pos.x + sin * HALF, pos.z + cos * HALF), tail = groundAt(pos.x - sin * HALF, pos.z - cos * HALF), right = groundAt(pos.x - cos * 0.8, pos.z + sin * 0.8), left = groundAt(pos.x + cos * 0.8, pos.z - sin * 0.8);
      const quick = 1 - Math.exp(-dt * 11);
      this.pitch += (Math.atan2(nose - tail, HALF * 2) - this.pitch) * quick;
      this.roll += (Math.atan2(left - right, 1.6) - this.steer * Math.min(1, this.speed / 25) * 0.075 - this.roll) * quick;
    }
    this.shaken = Math.max(0, this.shaken - dt * 2);
    this.time = (this.time || 0) + dt;
    this.spin += (this.forward * dt) / WHEEL;
    this.flare = (this.flare || 0) + ((this.boosting ? 1 : 0) - (this.flare || 0)) * (1 - Math.exp(-dt * 12));
    this.kick = Math.max(0, this.kick - dt * 9);
    if (this.parts) {
      this.parts.wheel.rotation.y = this.steer * 1.7;
      for (const knee of this.parts.steer) knee.rotation.y = this.steer * 0.42;
      for (const wheel of [...this.parts.front, ...this.parts.rear]) wheel.rotation.x = this.spin;
    }
    for (const [i, flame] of this.flames.entries()) { flame.visible = this.flare > 0.03; flame.scale.set(1, 1, this.flare * (0.8 + 0.3 * Math.sin(this.time * 70 + i * 2))); }
  }

  // Puts the picture between the last two physics steps. mix: 0 to 1
  settle(mix) {
    const { pos, old, group } = this, rumble = this.driving ? Math.min(1, this.speed / 20) * 0.012 : 0, t = (this.time || 0) * 40;
    group.position.set(lerp(old.x, pos.x, mix), lerp(old.y, pos.y, mix) + Math.sin(t) * rumble + Math.sin(this.shaken * 9) * 0.12 * this.shaken, lerp(old.z, pos.z, mix));
    this.shownTurn = old.turn + turnTo(old.turn, this.turn) * mix;
    group.rotation.set(-this.pitch, this.shownTurn + Math.PI, this.roll + Math.sin(t * 0.7) * rumble * 0.5);
    this.center.copy(group.position); this.center.y += 0.95;
    const { x, z } = group.position;
    this.shade.position.set(x, this.land.groundAt(x, z) + 0.09, z);
    this.shade.rotation.set(0, this.shownTurn, 0);
    const high = group.position.y - this.shade.position.y;
    this.shade.material.opacity = Math.max(0, 1 - high / 5);
    this.shade.visible = high < 6;
  }

  // Behind and above, looking where the player points. Or from the driver's seat.
  placeCamera(camera, turn, tilt, shake) {
    const { group } = this;
    camera.rotation.set(tilt + shake.up, turn - shake.side, 0);
    if (this.inside) {
      group.updateMatrixWorld();
      camera.position.copy(this.eye).applyMatrix4(group.matrixWorld);
      camera.rotation.z = -this.roll * 0.7;
    } else {
      const flat = Math.cos(tilt), away = BACK + (this.flare || 0) * 0.9;
      camera.position.set(group.position.x + Math.sin(turn) * flat * away, group.position.y + PIVOT + UP - Math.sin(tilt) * away, group.position.z + Math.cos(turn) * flat * away);
      camera.position.y = Math.max(camera.position.y, this.land.groundAt(camera.position.x, camera.position.z) + 0.7);
    }
    camera.updateMatrixWorld();
  }

  // Turns the gun to a point in the world. Gives where the next bullet leaves it.
  aim(point) {
    this.aimAt.copy(point);
    this.group.updateMatrixWorld();
    const at = this.group.worldToLocal(point.clone()).sub(this.gun.position);
    this.gun.rotation.y = Math.atan2(at.x, at.z);
    this.barrels.rotation.x = -clamp(Math.atan2(at.y - 0.36, Math.hypot(at.x, at.z)), -0.3, 1.2);
    this.barrels.position.z = -this.kick * 0.1;
    this.gun.updateMatrixWorld(true);
  }
  muzzle(out) {
    this.side = -(this.side || 1); this.kick = 1;
    return this.barrels.localToWorld(out.set(this.side * 0.09, 0, MUZZLE));
  }
}

function softShade() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d'), fade = ctx.createRadialGradient(32, 32, 6, 32, 32, 32);
  fade.addColorStop(0, 'rgba(0,0,0,0.72)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade; ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
