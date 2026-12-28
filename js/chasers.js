// Robot bikes. On the road they chase Juno's buggy: they ram it, shoot at it or drop mines in front of it.
// In the yard they circle around Wren and charge. If they miss and hit a wall, they are dazed for a moment.
import * as THREE from 'three';
import { ENEMIES } from '../data/enemies.js';
import { crossBall } from './drones.js';
import { loadParts } from './parts.js';
import { Wrecks } from './wrecks.js';

const FILE = 'assets/mission4/robot-bike.glb';
const WHEEL = 0.38, SIDE = 20;                        // wheel size, and how far from the middle of the road they stay
const { clamp, euclideanModulo } = THREE.MathUtils;
const turnTo = (from, to) => euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;
const between = ([low, high]) => low + Math.random() * (high - low);

class Bike {
  constructor(def, owner) {
    Object.assign(this, { role: 'ram' }, def);
    this.owner = owner;
    this.data = owner.data;
    this.tough = owner.road ? this.data.hits : this.data.yardHits;
    this.isChaser = true;
    this.label = 'Bike';
    this.dead = false;
    this.hits = 0;
    this.time = Math.random() * 9;
    this.wobble = 0;                                 // seconds that it is out of control
    this.lean = this.flash = this.pace = this.spin = 0;
    this.rest = 1 + Math.random();
    this.left = this.aim = this.gap = 0;
    this.model = new THREE.Group();
    this.model.rotation.order = 'YXZ';
    this.body = owner.template?.clone() || new THREE.Group();
    this.model.add(this.body);
    this.part = (name) => this.body.getObjectByName(name) || new THREE.Object3D();
    this.fork = this.part('steer');
    this.wheels = [this.part('wheel_front'), this.part('wheel_rear')];
    this.lamp = null;                                // only this bike's eyes change color
    this.part('eyes').traverse((o) => { if (o.isMesh && o.material === owner.lamps) this.lamp = o.material = owner.lamps.clone(); });
    this.shade = new THREE.Mesh(owner.shadeShape, owner.shadeLook);
    this.center = new THREE.Vector3();
    this.sensor = new THREE.Vector3();               // its head, the best place to hit
    this.vel = new THREE.Vector3();
    owner.scene.add(this.model, this.shade);
  }

  get target() { return this.owner.target; }

  place(x, z, turn) {
    const { owner } = this, y = owner.world.groundAt(x, z);
    this.model.position.set(x, this.model.position.y > y + 0.03 && this.vy ? this.model.position.y : y, z);
    this.turn = turn;
  }

  // Puts everything where it belongs after a step
  settle(dt, steer) {
    const { model, center, sensor, owner } = this, { x, z } = model.position, sin = Math.sin(this.turn), cos = Math.cos(this.turn);
    const ground = owner.world.groundAt(x, z);
    this.vy = (this.vy || 0) - 15 * dt;
    model.position.y += this.vy * dt;
    if (model.position.y <= ground) { this.vy = Math.min(9, Math.max(0, (ground - (this.lastGround ?? ground)) / Math.max(dt, 0.001))) * (this.pace > 12 ? 1 : 0); model.position.y = ground; }
    this.lastGround = ground;
    const slope = Math.atan2(owner.world.groundAt(x + sin * 0.8, z + cos * 0.8) - owner.world.groundAt(x - sin * 0.8, z - cos * 0.8), 1.6);
    this.lean += (clamp(steer, -0.75, 0.75) - this.lean) * (1 - Math.exp(-dt * 8));
    model.rotation.set(-slope, this.turn, -this.lean + (this.wobble > 0 ? Math.sin(this.time * 23) * 0.4 : 0));
    this.fork.rotation.y = clamp(steer * 0.6, -0.5, 0.5) + (this.wobble > 0 ? Math.sin(this.time * 31) * 0.4 : 0);
    this.spin += (this.pace * dt) / WHEEL;
    for (const wheel of this.wheels) wheel.rotation.x = this.spin;
    center.set(x + Math.sin(this.lean) * cos * 0.4, model.position.y + 0.72, z - Math.sin(this.lean) * sin * 0.4);
    sensor.set(x + sin * 0.62 + this.lean * cos * 0.6, model.position.y + 1.02, z + cos * 0.62 - this.lean * sin * 0.6);
    this.shade.position.set(x, ground + 0.07, z); this.shade.rotation.y = this.turn;
    if (this.lamp) { const on = this.flash > 0 ? (this.time * 11) % 1 < 0.55 ? 2.6 : 0.3 : this.wobble > 0 ? 0.25 : 1; this.lamp.color.setScalar(on); }
  }

  update(dt) {
    this.time += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.wobble = Math.max(0, this.wobble - dt);
    if (this.owner.road) this.chase(dt); else this.hunt(dt);
    if (!this.dead && !this.gone) this.shoot(dt);
  }

  // ---------- On the road ----------
  // Its place is kept as meters along the road and meters beside it, so it always finds the way.
  startChase() {
    const { car, roadZ } = this.owner, { dir } = car;
    const [ahead = -45, side = (Math.random() - 0.5) * 12] = this.from || [];
    this.along = car.pos.x * dir + ahead;
    this.side = side;
    this.sideways = 0;
    this.pace = car.speed + (ahead < 0 ? 8 : 0);
    this.hand = side >= 0 ? 1 : -1;                  // the side of the buggy it likes
    this.wait = between(this.data.ramWait);
    this.drop = this.data.dropGap;
    this.place(this.along * dir, roadZ(this.along * dir) + side, 0);
  }
  chase(dt) {
    const { owner, data } = this, { car, roadZ } = owner, { dir } = car;
    if (this.along === undefined) this.startChase();
    const x = this.along * dir, mySide = (car.pos.z - roadZ(car.pos.x)), ahead = this.along - car.pos.x * dir, gapSide = this.side - mySide;
    // Where it wants to be, seen from the buggy
    let want = 0, beside = mySide + this.hand * 5.4, speedy = data.speed;
    if (this.wobble > 0) { want = -30; beside = this.side + Math.sign(gapSide || 1) * 6; }
    else if (this.role === 'shoot') { want = 13 + 5 * Math.sin(this.time * 0.5); beside = mySide * 0.5 + this.hand * (4 + 2 * Math.sin(this.time * 0.8)); }
    else if (this.role === 'drop') { want = 24; beside = Math.sin(this.time * 1.1) * 4.5; }
    else if (this.ramming) beside = mySide;
    else if (Math.abs(ahead) > 6) beside = mySide + this.hand * 7;
    // Around things in the way
    for (const thing of owner.world.bumps) {
      const off = thing.x * dir - this.along;
      if (thing.gone || thing.kind === 'barrel' || off < -2 || off > 34) continue;
      const at = thing.z - roadZ(thing.x), need = thing.r + 1.1;
      if (Math.abs(this.side - at) < need + 0.8 && !this.ramming) beside = at + Math.sign(this.side - at || this.hand) * (need + 1.4);
      if (Math.abs(off) < 1.2 && Math.abs(this.side - at) < need) { if (this.wobble > 0 || this.ramming) { this.break(); return; } this.side = at + Math.sign(this.side - at || 1) * need; }
    }
    // Faster when it has to catch up. Nobody can shake it off for long by speed alone.
    const chasing = clamp((want - ahead) * 0.9, -14, 12), goal = clamp(car.forward + chasing, 8, speedy + (ahead < -40 ? 12 : 0));
    this.pace += clamp(goal - this.pace, -data.gas * 1.4 * dt, data.gas * dt);
    const push = clamp((clamp(beside, -SIDE, SIDE) - this.side) * 2.4, this.ramming ? -13 : -8, this.ramming ? 13 : 8);
    this.sideways += clamp(push - this.sideways, -30 * dt, 30 * dt);
    this.side += this.sideways * dt;
    if (Math.abs(this.side) > SIDE + 3 && this.wobble > 0) { this.break(); return; }
    this.along += this.pace * Math.cos(Math.atan(this.sideways / Math.max(8, this.pace))) * dt / Math.sqrt(1 + ((roadZ(x + 1) - roadZ(x - 1)) / 2) ** 2);
    // The gap: they are heavy and do not jump far
    const nx = this.along * dir, { from, to } = owner.gap;
    if (nx > from + 1 && nx < to - 1 && !this.gone) { this.gone = true; this.fall = 0; }
    if (this.gone) { this.fall += dt; this.vy = (this.vy || 0) - 13 * dt; this.model.position.set(nx, this.model.position.y + this.vy * dt, roadZ(nx) + this.side); this.model.rotation.x += dt * 2.2; this.center.copy(this.model.position); this.sensor.copy(this.center); this.shade.visible = false; if (this.fall > 1.1) this.break(); return; }
    this.ram(dt, ahead, gapSide);
    if (this.role === 'drop' && ahead > 12 && this.wobble <= 0 && (this.drop -= dt) <= 0) { this.drop = data.dropGap; owner.dropMine(nx - dir * 1.6, roadZ(nx) + this.side); }
    if (ahead < -160) { this.remove(); return; }      // lost it
    const was = this.model.position, tx = nx - was.x, tz = roadZ(nx) + this.side - was.z;
    this.vel.set(tx / dt, 0, tz / dt);
    this.model.position.x = nx; this.model.position.z += tz;
    this.turn = Math.atan2(tx, tz);
    this.settle(dt, this.sideways * 0.07 * -dir);
  }
  // Contact with the buggy. Whoever moves toward the other one wins.
  ram(dt, ahead, gapSide) {
    const { owner, data } = this, { car } = owner;
    if (this.role === 'ram' && this.wobble <= 0 && !this.ramming && Math.abs(ahead) < 3.5) {
      this.wait -= dt;
      if (this.wait <= data.warn && this.flash <= 0) { this.flash = data.warn; owner.on.rev(this); }
      if (this.wait <= 0) { this.ramming = 1.1; this.flash = 0; }
    }
    if (this.ramming && (this.ramming -= dt) <= 0) this.calm();
    this.sore = Math.max(0, (this.sore || 0) - dt);
    if (Math.abs(ahead) > 3 || Math.abs(gapSide) > 1.9 || this.sore > 0) return;
    const side = Math.sign(gapSide) || 1, carTo = (car.vel.z - this.owner.lean(car) * car.vel.x) * side, bikeTo = -this.sideways * side, bump = car.pos.x * car.dir;
    this.sore = 0.5;
    const speed = Math.hypot(carTo + bikeTo, (car.forward - this.pace) * 0.5);
    this.side += side * (1.95 - Math.abs(gapSide));
    if (this.along > bump && car.forward - this.pace > 5) { this.hit(3, 'front'); return; }    // run over from behind
    if (this.ramming && bikeTo > carTo * 0.9) {
      owner.on.rammed(this, data.ramDamage);
      car.shove(-side * car.dir, data.shove);
      this.sideways = side * 7;
      this.calm();
    } else { this.hit(speed > 6.5 ? 3 : 1.4, 'side'); this.sideways = side * (6 + speed); }
  }
  calm() { this.ramming = 0; this.wait = between(this.data.ramWait); if (Math.random() < 0.4) this.hand = -this.hand; }
  // Pushed by the buggy
  hit(strong) {
    this.owner.on.bumped(this);
    this.calm();
    this.hits += strong;
    this.wobble = 1.5;
    if (this.hits >= this.tough) this.break(true);
  }

  // ---------- In the yard ----------
  startHunt() {
    const [x, z] = this.from, { target } = this;
    this.place(x, z, Math.atan2(target.x - x, target.z - z));
    this.state = 'circle';
    this.round = Math.random() < 0.5 ? 1 : -1;
    this.wait = 1.5 + Math.random() * 2;
    this.pace = 12;
  }
  hunt(dt) {
    if (!this.state) this.startHunt();
    const { data, target, owner } = this, { position: at } = this.model, x = target.x - at.x, z = target.z - at.z, far = Math.hypot(x, z) || 1, toward = Math.atan2(x, z);
    let goal = this.turn, speed = 0, quick = 2.6;
    this.wait -= dt;
    if (this.state === 'circle') {
      // Around her, not too close and not too far
      goal = toward + this.round * (Math.PI / 2 - clamp((far - data.circle) / 14, -1, 1) * 0.95);
      speed = 12.5;
      const others = owner.list.filter((b) => b !== this && (b.state === 'rev' || b.state === 'charge')).length;
      if (this.role !== 'shoot' && this.wait <= 0 && far < data.circle * 1.7 && others < data.atOnce && owner.sees(at, target)) { this.state = 'rev'; this.wait = data.rev; this.flash = data.rev; owner.on.rev(this); }
    } else if (this.state === 'rev') {
      goal = toward; speed = 2.5; quick = 6;
      if (this.wait <= 0) { this.state = 'charge'; this.wait = 3.2; this.turn = toward; this.touched = false; }
    } else if (this.state === 'charge') {
      const off = turnTo(this.turn, toward), passed = Math.abs(off) > Math.PI / 2;
      goal = passed ? this.turn : toward; speed = data.charge; quick = data.turn * (far < 7 ? 0.5 : 1);
      if (passed && far > 9 || this.wait <= 0) { this.state = 'circle'; this.wait = 1.6 + Math.random() * 2; this.round = Math.sign(off) || 1; }
      if (far < 1.25 && target.y - at.y < 1.9 && !this.touched) { this.touched = true; this.wait = Math.min(this.wait, 0.7); owner.on.gored(this, data.bump); }
    } else if (this.state === 'dazed') {
      speed = 0;
      if (this.wait <= 0) { this.state = 'circle'; this.wait = 1.5; }
    }
    const change = clamp(turnTo(this.turn, goal), -quick * dt, quick * dt);
    this.turn += change;
    this.pace += clamp(speed - this.pace, -26 * dt, 17 * dt);
    // Caught between things for some seconds: it may squeeze through, so nobody has to search for it
    if (this.state === 'dazed' || this.state === 'rev') this.lost = 0;
    this.squeeze = Math.max(0, (this.squeeze || 0) - dt);
    if ((this.lost = (this.lost || 0) + dt) > 2.5) {
      if (this.was && Math.hypot(at.x - this.was.x, at.z - this.was.z) < 5) this.squeeze = 1;
      this.was = { x: at.x, z: at.z }; this.lost = 0;
    }
    const nx = at.x + Math.sin(this.turn) * this.pace * dt, nz = at.z + Math.cos(this.turn) * this.pace * dt, wall = owner.blocked(nx, nz, this.squeeze > 0);
    if (wall) {
      if (this.state === 'charge' && this.pace > 9) { this.state = 'dazed'; this.wait = data.dazed; this.wobble = data.dazed; this.pace = 0; owner.on.bumped(this); this.hits += 1.2; if (this.hits >= this.tough) { this.break(true); return; } }
      else { this.turn += this.round * dt * 5; this.pace = Math.min(this.pace, 6); if ((this.stuck = (this.stuck || 0) + dt) > 0.5) { this.round = -this.round; this.stuck = -0.7; } }
      // Slides along the wall, so it never gets caught
      const { box } = wall, out = Math.atan2(at.x - (box.min.x + box.max.x) / 2, at.z - (box.min.z + box.max.z) / 2);
      if (owner.blocked(at.x, at.z, this.squeeze > 0)) { at.x += Math.sin(out) * dt * 5; at.z += Math.cos(out) * dt * 5; }
    } else { this.stuck = Math.min(0, this.stuck || 0); this.vel.set((nx - at.x) / dt, 0, (nz - at.z) / dt); at.x = nx; at.z = nz; }
    this.settle(dt, (change / dt) * this.pace * 0.035);
  }

  // ---------- Shooting ----------
  shoot(dt) {
    const { data, owner, target } = this;
    if (this.role !== 'shoot' || this.wobble > 0) { this.aim = 0; return; }
    this.rest -= dt;
    const far = this.sensor.distanceTo(target);
    if (this.left > 0) {
      if ((this.gap -= dt) > 0) return;
      this.gap = data.boltGap; this.left--;
      if (!this.left) this.rest = (owner.road ? data.rest : data.yardRest) * (0.8 + Math.random() * 0.4);
      // Ahead of the buggy, or of Wren
      const fly = far / data.boltSpeed, dir = target.clone().addScaledVector(owner.targetVel, fly * 0.92).sub(this.sensor).normalize(), wide = (owner.road ? data.aimErrorMils : data.yardError) * 0.001;
      dir.x += (Math.random() - 0.5) * 2 * wide; dir.y += (Math.random() - 0.5) * wide; dir.z += (Math.random() - 0.5) * 2 * wide;
      owner.on.fire(this, this.sensor.clone(), dir.normalize());
      return;
    }
    if (this.aim > 0) { this.flash = 0.1; if ((this.aim -= dt) <= 0) { this.left = data.bolts; this.gap = 0; } return; }
    if (this.rest <= 0 && far < 75 && owner.sees(this.sensor, target)) { this.aim = data.aimTime; owner.on.charge(this); }
  }

  // ---------- Damage ----------
  crossing(a, b) {
    if (this.dead || this.gone) return null;
    const head = crossBall(a, b, this.sensor, this.data.headRadius), body = crossBall(a, b, this.center, this.data.radius);
    if (head !== null && (body === null || head <= body + 0.02)) return { part: head, area: 'eye' };
    return body === null ? null : { part: body, area: 'body' };
  }
  takeHit(area, point, power = 1) {
    this.hits += power * (area === 'eye' ? this.data.head : 1);
    if (this.hits < this.tough - 0.001) return false;
    this.break();
    return true;
  }
  // bumped: broken by ramming, not by a bullet
  break(bumped = false) {
    if (this.dead) return;
    const { owner } = this;
    this.dead = true;
    this.model.updateMatrixWorld(true);
    // The wheels, the fork and the body fly off on their own
    const meshes = ['wheel_front', 'wheel_rear', 'head', 'steer', 'body'].map((name) => { const part = this.part(name); part.updateMatrixWorld(true); const { matrixWorld } = part, loose = part; loose.removeFromParent(); matrixWorld.decompose(loose.position, loose.quaternion, loose.scale); return loose; });
    owner.wrecks.add(this.center, this.vel.clone().multiplyScalar(0.7).setY(2), meshes, 1.3);
    this.remove();
    owner.on.broken(this, bumped);
  }
  remove() { this.dead = true; this.owner.scene.remove(this.model, this.shade); this.lamp?.dispose(); }
}

// A mine on the road: drive around it, or shoot it
class Mine {
  constructor(x, z, owner) {
    Object.assign(this, { owner, isMine: true, label: 'Mine', dead: false, time: 0 });
    this.center = this.sensor = new THREE.Vector3(x, owner.world.groundAt(x, z) + 0.45, z);
    this.data = { radius: 0.75 };
    this.mesh = new THREE.Mesh(owner.mineShape, owner.mineLook);
    this.lamp = new THREE.Mesh(owner.lampShape, new THREE.MeshBasicMaterial());
    this.mesh.position.copy(this.center); this.mesh.add(this.lamp);
    owner.scene.add(this.mesh);
  }
  update(dt) {
    this.time += dt;
    const { owner } = this, { car } = owner, far = Math.hypot(car.pos.x - this.center.x, car.pos.z - this.center.z);
    this.lamp.material.color.setRGB(7, 0.5, 0.1).multiplyScalar((this.time * (far < 40 ? 8 : 3)) % 1 < 0.5 ? 1 : 0.15);
    if ((this.beep = (this.beep || 0) - dt) <= 0 && far < 60) { this.beep = far < 25 ? 0.12 : 0.3; owner.on.beep(this, 1 - far / 60); }
    if (far < owner.data.mineSize && car.pos.y < this.center.y + 1.2) { this.break(); owner.on.mined(this, owner.data.mineDamage); }
    else if (this.center.x * car.dir < car.pos.x * car.dir - 50) this.remove();
  }
  crossing(a, b) { const part = this.dead ? null : crossBall(a, b, this.center, this.data.radius); return part === null ? null : { part, area: 'body' }; }
  takeHit() { this.break(); return true; }
  break() {
    if (this.dead) return;
    this.remove();
    this.owner.on.blast(this);
    // Bikes close by are caught in it
    for (const bike of this.owner.list) if (!bike.dead && bike.center.distanceTo(this.center) < 5.5) bike.hit(3);
  }
  remove() { this.dead = true; this.owner.scene.remove(this.mesh); this.lamp.material.dispose(); }
}

export class Chasers {
  constructor(scene, world) {
    Object.assign(this, { scene, world, data: ENEMIES.chaser, list: [], mines: [], template: null, loaded: false });
    this.on = { rev() {}, rammed() {}, bumped() {}, gored() {}, fire() {}, charge() {}, broken() {}, blast() {}, mined() {}, beep() {}, smoke() {}, crash() {} };
    this.wrecks = new Wrecks(scene, world, { smoke: (p) => this.on.smoke(p), crash: (p) => this.on.crash(p) });
    this.target = new THREE.Vector3();               // the middle of the buggy, or of Wren
    this.targetVel = new THREE.Vector3();
    this.shadeShape = new THREE.PlaneGeometry(1, 2.7).rotateX(-Math.PI / 2);
    this.shadeLook = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    this.mineShape = new THREE.CylinderGeometry(0.5, 0.75, 0.55, 8); this.lampShape = new THREE.SphereGeometry(0.34, 14, 10).translate(0, 0.3, 0);
    this.mineLook = new THREE.MeshStandardMaterial({ color: 0x24282c, roughness: 0.6, metalness: 0.4 });
  }
  // Only Mission 4 needs the model.
  load() {
    this.loading ||= loadParts(FILE).then(({ scene, lamps }) => { this.template = scene; this.lamps = lamps; this.loaded = true; }, () => { this.loaded = true; });
    return this.loading;
  }

  get car() { return this.world.buggy; }
  get road() { return !!this.car?.driving; }
  get roadZ() { return this.world.roadZ; }
  get gap() { return this.world.gap; }
  get alive() { return this.list.length; }
  // How steep the road is where the car is: sideways meters for each meter along x
  lean(car) { return (this.roadZ(car.pos.x + 1) - this.roadZ(car.pos.x - 1)) / 2; }

  // from: on the road [meters ahead of the buggy, meters to the side], in the yard [x, z]
  add(def) { const bike = new Bike(def, this); this.list.push(bike); bike.update(1 / 120); return bike; }
  dropMine(x, z) { this.mines.push(new Mine(x, z, this)); this.on.beep(this.mines.at(-1), 0.5); }

  // Something solid where a bike wants to go
  blocked(x, z, squeeze = false) {
    const y = this.world.groundAt(x, z), box = !squeeze && this.world.solids.find((b) => x + 0.6 > b.min.x && x - 0.6 < b.max.x && z + 0.6 > b.min.z && z - 0.6 < b.max.z && b.max.y > y + 0.35 && b.min.y < y + 1.2);
    if (box) return { box };
    const { left, right, top, bottom } = this.world.yard;
    return x < left || x > right || z < top || z > bottom ? { box: { min: { x: 2 * x, z: 2 * z }, max: { x: 0, z: 0 } } } : null;
  }
  sees(from, to) { return this.world.groundHit(from.clone().setY(from.y + 0.9), to) === null; }

  update(dt, target, targetVel) {
    if (!this.world.buggy) return;
    this.target.copy(target); this.targetVel.copy(targetVel);
    for (const bike of this.list) if (!bike.dead) bike.update(dt);
    for (const mine of this.mines) mine.update(dt);
    // They do not drive through each other
    for (const a of this.list) for (const b of this.list) {
      if (a === b || a.dead || b.dead || a.center.distanceTo(b.center) > 2) continue;
      if (this.road) { a.side += Math.sign(a.side - b.side || Math.random() - 0.5) * dt * 5; } else { const x = a.center.x - b.center.x, z = a.center.z - b.center.z, l = Math.hypot(x, z) || 1; a.model.position.x += (x / l) * dt * 4; a.model.position.z += (z / l) * dt * 4; }
    }
    this.list = this.list.filter((b) => !b.dead);
    this.mines = this.mines.filter((m) => !m.dead);
    this.wrecks.update(dt);
  }

  clear() { for (const thing of [...this.list, ...this.mines]) thing.remove(); this.list = []; this.mines = []; this.wrecks.clear(); }
  breakAll() { for (const bike of [...this.list]) bike.break(); for (const mine of [...this.mines]) mine.break(); }
}
