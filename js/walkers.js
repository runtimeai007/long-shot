// Walkers: guards on two legs. They patrol, look, listen, search and shoot.
// They have thick armor. The weak spots are the two batteries on the back and the eye.
// What one does: 'patrol' (calm), 'look' (saw or heard something), 'search' (goes there), 'hunt' (found Wren), 'off' (switched off)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ENEMIES } from '../data/enemies.js';
import { UPSTAIRS } from '../data/plant.js';
import { Builder } from './builder.js';
import { crossBox } from './bullets.js';
import { draw } from './pieces.js';
import { Wrecks } from './wrecks.js';

const FILE = 'assets/mission3/walker.glb';
const PACE = 1 / 1.2;                                 // meters per second at which the feet do not slide
const WARY = 0.35;                                    // from here on it stops and looks
const BEAM = 13;                                      // meters that its light reaches
const HALF = 0.45;                                    // half as wide as its body, for walking around things
// Where a bullet can hit it, in its own directions. It looks along +z.
const PARTS = [
  ['pack', { min: { x: -0.3, y: 1.5, z: -0.92 }, max: { x: 0.3, y: 2.14, z: -0.42 } }],
  ['eye', { min: { x: -0.17, y: 1.65, z: 0.72 }, max: { x: 0.17, y: 1.99, z: 0.98 } }],
  ['body', { min: { x: -0.42, y: 1.2, z: -0.46 }, max: { x: 0.42, y: 2.14, z: 0.86 } }],
  ['body', { min: { x: -0.44, y: 0, z: -0.34 }, max: { x: 0.44, y: 1.2, z: 0.34 } }],
];
// The shield of a Shield unit: a steel plate in front of it. It opens a slit for the eye while the robot shoots.
const SHIELD = { min: { x: -0.66, y: 0.12, z: 1.04 }, max: { x: 0.66, y: 2.3, z: 1.2 } }, SLIT = { x: 0.24, from: 1.56, to: 2.08 };
const UP = new THREE.Vector3(0, 1, 0);
const turnTo = (from, to) => THREE.MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;

// ---------- The model ----------
// Every moving part becomes one shape with painted corners, so a walker is quick to draw.
function prepare(scene, looks) {
  // A part of several colors arrives as a group with one mesh for each color, named body_1, body_2 and so on.
  const groups = new Map();
  scene.traverse((part) => { if (part.isMesh) { const owner = part.parent.isGroup && part.name.startsWith(part.parent.name + '_') ? part.parent : part; if (!groups.has(owner)) groups.set(owner, []); groups.get(owner).push(part); } });
  for (const [owner, parts] of groups) {
    const body = [];
    for (const part of parts) {
      const shape = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
      for (const name of Object.keys(shape.attributes)) if (!['position', 'normal'].includes(name)) shape.deleteAttribute(name);
      if (/glow/.test(part.material.name)) { part.geometry = shape; part.material = part.material.name === 'power_glow' ? looks.power : looks.eye.patrol; if (part.material === looks.power) part.scale.setScalar(1.35); continue; }
      const { r, g, b } = part.material.color, count = shape.attributes.position.count, colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
      body.push(shape.setAttribute('color', new THREE.BufferAttribute(colors, 3)));
    }
    if (!body.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(body), looks.body);
    if (owner.isMesh) { owner.geometry = mesh.geometry; owner.material = looks.body; } else { for (const part of parts) part.removeFromParent(); owner.add(mesh); }
  }
  return scene;
}

class Walker {
  constructor(def, owner) {
    Object.assign(this, def);
    this.owner = owner;
    this.data = def.far ? { ...owner.data, ...ENEMIES.walker.sniper, ...owner.data.sniper } : def.shield ? { ...owner.data, ...ENEMIES.walker.shield, ...owner.data.shield } : owner.data;
    this.isWalker = true;
    this.label = def.shield ? 'Shield unit' : 'Walker';
    this.state = 'patrol';
    this.dead = this.marked = false;
    this.hits = this.aware = 0;
    this.time = Math.random() * 5;
    this.wait = def.wait ?? 3;
    this.rest = Math.random();                       // so they do not all blink at the same time
    this.unseen = 99;                                // seconds since it saw Wren
    this.aim = this.left = this.gap = 0;
    this.seen = false;
    this.last = new THREE.Vector3();                 // where Wren, or a noise, was
    this.climb = 0;
    this.cells = this.data.cells;                    // batteries that still work
    this.drained = 0;                                // damage to the one that is hit now
    this.stunned = this.steady = 0;                  // steady: seconds in which nothing makes it stumble
    this.dodge = Math.random() < 0.5 ? -1 : 1;       // the side it steps to between shots
    this.velocity = { x: 0, z: 0 };

    this.model = new THREE.Group();
    this.body = owner.template.clone();
    this.model.add(this.body);
    this.part = (name) => this.body.getObjectByName(name) || this.body;
    this.head = this.part('head');
    this.eye = this.part('eye');
    this.shadow = new THREE.Mesh(owner.shade, owner.looks.shadow);
    this.shadow.position.y = 0.06;
    this.beam = new THREE.Mesh(owner.beam, owner.looks.beam.patrol);
    this.beam.position.set(0, 0.18, 0.3);
    this.head.add(this.beam);
    this.model.add(this.shadow);
    this.mixer = new THREE.AnimationMixer(this.body);
    [this.walking, this.standing] = ['Walk', 'Guard'].map((name) => { const clip = owner.clips.find((c) => c.name === name); return clip && this.mixer.clipAction(clip).play(); });
    this.standing?.setEffectiveWeight(1).setEffectiveTimeScale(1);
    if (this.standing) this.standing.time = Math.random() * 4;
    this.pace = 0;

    // Walks back and forth between these spots
    const [x, z] = def.climbs || def.walk[0], next = def.walk[1] || def.walk[0];
    this.target = def.climbs ? 0 : 1 % def.walk.length;
    this.step = 1;
    this.pos = this.model.position.set(x, def.y || 0, z);
    this.turn = def.look ?? Math.atan2(next[0] - x, next[1] - z);
    this.center = new THREE.Vector3();
    this.sensor = new THREE.Vector3();               // its power pack
    this.eyeAt = new THREE.Vector3();
    this.facing = new THREE.Vector3(0, 0, 1);
    if (def.climbs) { this.climb = 1; this.state = 'hunt'; this.aware = 1; this.unseen = 0; this.last.set(...owner.wrenAt); this.turn = Math.atan2(def.walk[0][0] - x, def.walk[0][1] - z); }
    if (def.shield) this.addShield();
    if (def.rides !== undefined) { const belt = owner.world.plant.belts[def.rides]; this.belt = belt; this.pos.set(belt.from - belt.dir * (def.behind || 0), 1.1, belt.z); this.turn = belt.dir * Math.PI / 2; this.state = 'off'; }
    else if (def.hunts) { this.state = 'hunt'; this.aware = 1; this.unseen = 0; this.gap = 0.8 + Math.random(); this.last.set(...owner.wrenAt); }
    this.way = def.route ? [...def.route] : [];      // where it goes first when it comes for Wren
    owner.scene.add(this.model);
    this.settle();
    this.show();
  }

  get calm() { return this.state === 'patrol'; }
  // Is the slit in the shield open? That is the moment to hit the eye from the front.
  get open() { return this.aim > 0 || this.left > 0 || this.stunned > 0; }

  addShield() {
    const { plate, slit } = this.owner.shieldParts;
    this.plate = new THREE.Group();
    this.plate.add(...plate.map(([shape, look]) => new THREE.Mesh(shape, look)));
    this.slit = new THREE.Mesh(...slit);
    this.plate.add(this.slit);
    this.model.add(this.plate);
  }
  // The arc tears the shield off. It never comes back.
  dropShield() {
    if (!this.plate) return;
    this.plate.updateMatrixWorld(true);
    const pieces = this.plate.children.map((part) => { const mesh = new THREE.Mesh(part.geometry, part.material); part.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale); return mesh; });
    this.owner.wrecks.add(this.center.clone().addScaledVector(this.facing, 0.5), new THREE.Vector3(), pieces, 0.4);
    this.model.remove(this.plate);
    this.plate = null;
  }

  // Puts everything where it belongs after a step
  settle() {
    const { pos, center, sensor, model } = this, { world } = this.owner, high = world.floorAt ? world.floorAt(pos.x, pos.z, pos.y + 0.3) : world.groundAt(pos.x, pos.z);
    if (this.climbs) {                               // comes up over the edge
      const [ex, ez] = this.walk[0], edge = this.owner.world.groundAt(ex, ez);
      pos.y = this.climb > 0 ? edge - this.climb * 6 : Math.max(high, pos.y - 0.2);
    } else if (this.belt) pos.y = 1.06;
    else pos.y = world.floorAt ? Math.max(high, pos.y - 0.16) : high;
    model.rotation.y = this.turn;
    model.updateMatrixWorld(true);
    center.set(pos.x, pos.y + 1.68, pos.z);
    sensor.set(0, 1.8, -0.62).applyAxisAngle(UP, this.turn).add(pos);
    this.eyeAt.setFromMatrixPosition(this.eye.matrixWorld);
    this.facing.set(0, 0, 1).transformDirection(this.head.matrixWorld);
    // Its round shadow lies flat on the slope
    const tilt = (dx, dz) => world.floorAt ? 0 : Math.atan((world.groundAt(pos.x + dx, pos.z + dz) - world.groundAt(pos.x - dx, pos.z - dz)) / 1.6), sin = Math.sin(this.turn) * 0.8, cos = Math.cos(this.turn) * 0.8;
    const [wx, , wz] = this.owner.wrenAt, near = Math.hypot(wx - pos.x, wz - pos.z) < 90;      // farther away nobody sees its shadow or its light
    this.shadow.visible = this.climb === 0 && near;
    this.beam.visible = this.state !== 'off' && near;
    if (this.want || !this.laid) { this.shadow.rotation.set(-tilt(sin, cos), 0, tilt(cos, -sin)); this.laid = true; }
  }
  // The color of its eye and light: pale is calm, yellow is curious, red has found Wren.
  show() {
    const { looks } = this.owner, mood = this.state === 'search' ? 'look' : this.state;
    this.eye.material = looks.eye[mood];
    this.beam.visible = mood !== 'off';
    if (mood !== 'off') this.beam.material = looks.beam[mood];
  }
  change(state) {
    if (this.state === state) return;
    this.state = state;
    this.aim = this.left = 0;
    this.clock = 0;
    this.show();
  }

  // ---------- Eyes and ears ----------
  // How well it sees Wren: 0 is not at all, 1 is right in front of it
  sees(wren) {
    const { data, eyeAt, facing } = this, hunting = this.state === 'hunt', x = wren.x - eyeAt.x, z = wren.z - eyeAt.z, far = Math.hypot(x, z);
    const reach = this.far ? (hunting ? 600 : 1) : data.sight * (wren.crouching ? data.crouch : 1) * (hunting ? 1.7 : 1) * (0.3 + 0.7 * (wren.light ?? 1));   // in the dark it sees little
    if (far > reach) return 0;
    const off = Math.abs(turnTo(Math.atan2(facing.x, facing.z), Math.atan2(x, z)));
    if (off > THREE.MathUtils.degToRad(hunting ? 85 : data.wide) && far > 2.2) return 0;
    const top = this.owner.spot.set(wren.x, wren.y + wren.height - 0.2, wren.z);
    if (!this.owner.clear(eyeAt, top) && !this.owner.clear(eyeAt, top.setY(wren.y + wren.height * 0.45))) return 0;
    return Math.max(0.02, 1 - far / reach);
  }
  // Something made a noise there. strong: how sure it gets that something is wrong
  hear(at, strong) {
    if (this.state === 'off' || this.state === 'hunt') return;
    this.last.copy(at);
    this.aware = Math.max(this.aware, strong);
    if (this.aware >= WARY && this.calm) this.wonder();
    this.heard = strong > 0.5;
  }
  wonder() { this.change('look'); this.owner.on.notice(this); }
  // Found her
  spot(quietly) {
    if (this.state === 'hunt' || this.state === 'off') return;
    this.aware = 1;
    this.unseen = 0;
    this.change('hunt');
    this.gap = 0.5;
    if (quietly) return;
    this.owner.on.spotted(this);
    this.owner.shout(this);
  }

  think(dt, wren) {
    const { data } = this;
    this.clock = (this.clock || 0) + dt;
    this.rest -= dt;
    if (this.prey) { this.view = 1; this.shot = Math.hypot(wren.x - this.pos.x, wren.z - this.pos.z) < 26; }
    else if (this.rest <= 0) { this.rest += 0.1; this.view = this.sees(wren); this.shot = this.view > 0 && this.owner.clear(this.eyeAt, this.owner.spot.set(wren.x, wren.y + wren.height * 0.5, wren.z)); }
    this.seen = this.view > 0;
    if (this.seen) { this.last.set(wren.x, wren.y, wren.z); this.unseen = 0; } else this.unseen += dt;
    if (this.hunts) { this.last.set(wren.x, wren.y, wren.z); this.unseen = 0; }
    if (this.state === 'hunt') {
      if (!this.seen) this.shot = false;
      if (this.unseen > data.forget) { this.aware = 0.8; this.change('search'); this.owner.on.lost(this); }
      return;
    }
    // The closer she is, the faster it is sure.
    if (this.seen) this.aware += dt / THREE.MathUtils.lerp(data.notice[1], data.notice[0], this.view);
    else this.aware = Math.max(0, this.aware - dt * (this.calm ? 0.3 : 0.12));
    if (this.aware >= 1) { this.spot(); return; }
    if (this.calm && this.aware >= WARY) this.wonder();
    if (this.state === 'look' && !this.seen && this.clock > 2.6) this.change(this.heard || this.aware > 0.6 ? 'search' : 'patrol');
    if (this.state === 'search' && this.clock > 14) { this.aware = 0; this.change('patrol'); }
    if (this.calm) this.heard = false;
  }

  // ---------- Legs ----------
  // Turns toward a point. Returns how far it still has to turn.
  face(x, z, dt, fast = 1) {
    const off = turnTo(this.turn, Math.atan2(x - this.pos.x, z - this.pos.z)), most = this.data.turn * fast * dt;
    this.turn += THREE.MathUtils.clamp(off, -most, most);
    return Math.abs(off);
  }
  // One step toward a point, around whatever is in the way. Returns false when it can not go on.
  go(x, z, speed, dt) {
    const { pos, owner } = this, dx = x - pos.x, dz = z - pos.z, straight = Math.atan2(dx, dz);
    for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
      const way = straight + turn * (this.side || 1), ahead = 0.9;
      if (!owner.free(pos.x + Math.sin(way) * ahead, pos.z + Math.cos(way) * ahead, pos.y, this.far)) continue;
      if (turn) this.side = Math.sign(turn * (this.side || 1));
      const off = this.face(pos.x + Math.sin(way), pos.z + Math.cos(way), dt, 1.5);
      this.want = off > 1 ? 0 : speed * (1 - off * 0.6);
      pos.x += Math.sin(this.turn) * this.want * dt;
      pos.z += Math.cos(this.turn) * this.want * dt;
      return true;
    }
    return false;
  }

  patrol(dt) {
    const { walk } = this;
    if (this.wait > 0) { this.wait -= dt; return; }
    const [x, z] = walk[this.target], gap = Math.hypot(x - this.pos.x, z - this.pos.z);
    if (gap > 0.35) { this.go(x, z, this.data.walk, dt); return; }
    this.wait = walk.length > 1 ? (this.stop ?? 3.2) : 1e9;
    if (this.loop) this.target = (this.target + 1) % walk.length;
    else {
      if (!walk[this.target + this.step]) this.step = -this.step;
      this.target = Math.max(0, Math.min(walk.length - 1, this.target + this.step));
    }
  }

  // ---------- The gun in its eye ----------
  attack(dt, wren) {
    const { data, owner } = this;
    if (this.left > 0) {
      if ((this.gap -= dt) > 0) return;
      this.gap = data.boltGap;
      if (--this.left === 0) this.gap = data.rest * (0.7 + Math.random() * 0.6);
      // Aims at where she will be, but never perfectly. Changing direction makes it miss.
      const time = this.eyeAt.distanceTo(owner.spot.set(wren.x, wren.y, wren.z)) / data.boltSpeed * this.leads;
      const dir = owner.spot.set(wren.x + (wren.vx || 0) * time, wren.y + (wren.vy || 0) * time + wren.height * 0.56, wren.z + (wren.vz || 0) * time).clone().sub(this.eyeAt).normalize(), off = () => (Math.random() - 0.5) * 2 * data.aimErrorMils * 0.001;
      dir.x += off(); dir.y += off(); dir.z += off();
      owner.on.fire(this, this.eyeAt.clone(), dir.normalize());
      return;
    }
    if ((this.gap -= dt) > 0) return;
    if (this.aim === 0) {
      if (owner.list.filter((w) => w.aim > 0 || w.left > 0).length >= data.atOnce) return;   // they take turns
      owner.on.charge(this);
    }
    this.aim += dt;
    if (this.aim >= data.aimTime) { this.aim = 0; this.left = data.bolts; this.gap = 0; this.leads = THREE.MathUtils.lerp(...data.lead, Math.random()); this.dodge = Math.random() < 0.6 ? -this.dodge : this.dodge; }
  }

  update(dt, wren) {
    if (this.dead) return;
    const { pos, last, state } = this;
    if (this.prey) { const at = this.owner.world.beaconAt; wren = { x: at.x, y: at.y, z: at.z, height: 0 }; }   // after the tower, not after her
    this.time += dt;
    this.want = 0;
    if (this.belt) {                                 // still asleep, on its way into the hall
      const { belt } = this;
      pos.x += belt.dir * belt.moves;
      if ((pos.x - belt.to) * belt.dir >= -0.2) { this.belt = null; pos.x = belt.to + belt.dir * 0.9; this.change('hunt'); this.hunts = true; this.aware = 1; this.unseen = 0; this.gap = 0.9; this.last.set(wren.x, wren.y, wren.z); this.owner.on.notice(this); }
    }
    this.steady -= dt;
    if (this.woken > 0 && (this.woken -= dt) <= 0) { this.last.set(wren.x, wren.y, wren.z); this.spot(true); }
    if (this.stunned > 0) { this.stunned -= dt; if (this.stunned <= 0 && state !== 'hunt' && state !== 'off') { this.last.set(wren.x, wren.y, wren.z); this.spot(); } }
    else if (state !== 'off') this.think(dt, wren);
    if (this.climb > 0) {
      const [x, z] = this.walk[0];
      this.climb = Math.max(0, this.climb - dt / 2.4);
      pos.x += (x - pos.x) * Math.min(1, dt * 1.6); pos.z += (z - pos.z) * Math.min(1, dt * 1.6);
      this.want = 1.6;
    } else if (this.stunned > 0) { /* stands there and shakes */ }
    else if (this.state === 'patrol') this.patrol(dt);
    else if (this.state === 'look') this.face(last.x, last.z, dt, 1.4);
    else if (this.state === 'search') {
      const gap = Math.hypot(last.x - pos.x, last.z - pos.z);
      if (this.far || this.post || gap < 2.5 || !this.go(last.x, last.z, this.data.walk * 1.4, dt)) this.clock += dt * 2;
    } else if (this.state === 'hunt') {
      const gap = Math.hypot(last.x - pos.x, last.z - pos.z);
      // Comes closer until it has a good shot. Only if something is in the way, it comes very close.
      const free = !this.far && !this.post && this.left === 0 && this.aim === 0;
      if (this.way.length && Math.hypot(this.way[0][0] - pos.x, this.way[0][1] - pos.z) < 0.6) this.way.shift();
      const above = last.y - pos.y > 2.5 && !this.shot;   // she is up there: steps back until it can see her
      // If that does not help, it takes the stairs.
      this.below = above && !this.way.length && this.owner.world.plant ? (this.below || 0) + dt : 0;
      if (this.below > this.data.climbWait && !this.post && this.owner.list.filter((w) => w !== this && !w.dead && w.state === 'hunt' && w.upstairs).length < this.data.climbers) { this.upstairs = true; this.below = 0; this.way = UPSTAIRS(pos.x < 0 ? -1 : 1); }
      // Hung up behind a machine or a belt: it looks for a way around. When it can shoot, it forgets that way again.
      if (this.routed && (this.shot || !this.way.length)) { this.way = []; this.routed = false; }
      if (this.shot || above || this.post || this.far || !this.owner.world.plant || this.way.length || pos.y > 0.3) { this.hung = 0; this.mark = null; }
      else if (!this.mark || Math.hypot(pos.x - this.mark.x, pos.z - this.mark.z) > 1.2) { this.hung = 0; this.mark = { x: pos.x, z: pos.z }; }
      else if ((this.hung += dt) > 1.6) { this.hung = 0; this.way = this.owner.route(pos, last); this.routed = true; }
      if (free && this.way.length) this.go(...this.way[0], this.data.run, dt);
      else if (free && above && gap < 21) { if (!this.go(pos.x + (pos.x - last.x) / (gap || 1) * 4 + this.dodge, pos.z + (pos.z - last.z) / (gap || 1) * 4, this.data.run, dt)) this.dodge = -this.dodge; }
      else if (free && gap > (this.shot ? this.data.near || 17 : 3.5)) this.go(last.x, last.z, this.data.run, dt);
      else if (free && this.gap > 0.25) {            // steps to the side between shots, so it is harder to hit
        const x = (last.x - pos.x) / (gap || 1), z = (last.z - pos.z) / (gap || 1), back = gap < 8 ? -1 : 0.15;
        if (!this.go(pos.x + (z * this.dodge + x * back) * 4, pos.z + (-x * this.dodge + z * back) * 4, this.data.run * 0.8, dt)) this.dodge = -this.dodge;
      } else this.face(last.x, last.z, dt, 1.8);
      if (this.shot || this.left > 0) this.attack(dt, wren); else this.aim = 0;
    }

    // Walking and standing blend into each other. Faster walking plays the same steps faster.
    const goal = this.state === 'off' ? 0 : this.want;
    this.pace += (goal - this.pace) * (1 - Math.exp(-dt * 7));
    const share = THREE.MathUtils.clamp(this.pace / 0.6, 0, 1), before = this.walking?.time || 0;
    this.walking?.setEffectiveWeight(share).setEffectiveTimeScale(Math.max(0.5, this.pace / PACE));
    this.standing?.setEffectiveWeight(1 - share).setEffectiveTimeScale(this.state === 'patrol' ? 1 : 0);
    this.mixer.update(dt);
    if (this.walking && share > 0.5 && Math.floor(before / 0.6) !== Math.floor(this.walking.time / 0.6)) this.owner.on.step(this);
    if (this.state !== 'patrol') {                   // looks straight at what it is after
      const up = this.state === 'off' ? -0.5 : THREE.MathUtils.clamp(Math.atan2(last.y + (this.seen ? wren.height * 0.6 : 1) - this.eyeAt.y, Math.hypot(last.x - pos.x, last.z - pos.z)), -0.7, 0.7);
      const side = this.state === 'off' ? 0 : this.state === 'search' && this.want === 0 ? Math.sin(this.time * 1.7) * 0.8 : THREE.MathUtils.clamp(turnTo(this.turn, Math.atan2(last.x - pos.x, last.z - pos.z)), -0.9, 0.9);
      this.bow = THREE.MathUtils.lerp(this.bow || 0, up, 1 - Math.exp(-dt * 7));
      this.peek = THREE.MathUtils.lerp(this.peek || 0, side, 1 - Math.exp(-dt * 7));
    } else { this.bow = this.peek = 0; }
    if (this.stunned > 0) this.head.rotation.set(0.45 + Math.sin(this.time * 38) * 0.05, Math.sin(this.time * 31) * 0.12, 0, 'YXZ');
    else if (!this.calm) this.head.rotation.set(-this.bow, this.peek, 0, 'YXZ');
    if (this.state === 'hunt') {
      const hot = this.aim > 0 ? 0.6 + 2.4 * (this.aim / this.data.aimTime) : 1;
      this.eye.scale.setScalar(1 + (this.far ? 2 : 0.25) * hot);
    } else this.eye.scale.setScalar(1);
    if (this.plate) { this.lift = THREE.MathUtils.lerp(this.lift || 0, this.open ? 1 : 0, 1 - Math.exp(-dt * 9)); this.slit.position.y = this.lift * 0.5; this.plate.rotation.x = this.stunned > 0 ? 0.12 : 0; }
    this.settle();
  }

  // ---------- Getting hit ----------
  crossing(a, b) {
    if (this.dead) return null;
    if (Math.min(a.distanceToSquared(this.center), b.distanceToSquared(this.center)) > (a.distanceTo(b) + 3) ** 2) return null;
    const { one, two } = this.owner, turn = -this.turn;
    one.copy(a).sub(this.pos).applyAxisAngle(UP, turn);
    two.copy(b).sub(this.pos).applyAxisAngle(UP, turn);
    let best = null;
    if (this.plate) {
      const part = crossBox(one, two, SHIELD);
      if (part !== null) { const x = one.x + (two.x - one.x) * part, y = one.y + (two.y - one.y) * part; if (!(this.open && Math.abs(x) < SLIT.x && y > SLIT.from && y < SLIT.to)) best = { part, area: 'shield' }; }
    }
    for (const [area, box] of PARTS) { const part = crossBox(one, two, box); if (part !== null && (!best || part < best.part)) best = { part, area }; }
    return best;
  }
  // Returns true when this hit breaks it.
  takeHit(area, point, power = 1) {
    const { data } = this, off = this.state === 'off';
    if (area === 'shield') { if (!off) { this.last.set(...this.owner.wrenAt); this.spot(); } return false; }
    if (area === 'pack') {
      this.drained += power;
      if (this.drained > 0.999) { this.cells -= Math.floor(this.drained + 0.001); this.drained = 0; this.lose(); }
      if (this.cells <= 0) { this.break(); return true; }
      if (this.stunned > 0) return false;
    } else {
      this.hits += power * (area === 'eye' ? data.eye : 1);
      if (this.hits >= data.hits - 0.001) { this.break(); return true; }
      // Only a hit in the eye spoils its shot, and not again right away.
      if (area === 'eye' && this.aim > 0 && this.steady <= 0) { this.stunned = data.stagger; this.steady = 3.5; this.aim = 0; }
    }
    if (off) return false;
    this.prey = null;                                // now it wants Wren
    this.last.set(...this.owner.wrenAt);
    this.spot();                                     // now it knows
    return false;
  }
  // A battery goes dark. For a moment it can not do anything, so there is time for one more shot.
  lose() {
    const cell = this.part(this.cells === 1 ? 'power_left' : 'power_right');
    cell.traverse((part) => { if (part.material === this.owner.looks.power) part.material = this.owner.looks.eye.off; });
    this.stunned = this.data.stun;
    this.aim = this.left = 0;
    if (this.state !== 'hunt' && this.state !== 'off') { this.aware = 0.99; this.change('look'); }
    this.owner.on.drained(this);
  }
  // Caught by an arc: it shakes for some seconds, and loses its shield
  zap(seconds) {
    if (this.dead) return;
    this.dropShield();
    this.stunned = Math.max(this.stunned, seconds);
    this.aim = this.left = 0;
    this.owner.on.zapped(this);
  }
  break() {
    if (this.dead) return;
    this.dead = true;
    this.owner.wreck(this);
    if (this.far) this.owner.wake();
    this.remove();
    this.owner.on.broken(this);
  }
  switchOff() { this.change('off'); this.belt = null; this.climb = this.stunned = this.woken = 0; }
  remove() { this.dead = true; this.mixer.stopAllAction(); this.owner.scene.remove(this.model); }
}

// ---------- All of them ----------
export class Walkers {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.data = ENEMIES.walker;                      // changed by the level
    this.list = [];
    this.groups = new Map();                         // name of a patrol: its walkers
    this.wrenAt = [0, 0, 0];
    this.on = { notice() {}, spotted() {}, lost() {}, drained() {}, broken() {}, zapped() {}, step() {}, fire() {}, charge() {}, smoke() {}, crash() {} };
    this.wrecks = new Wrecks(scene, world, this.on);
    const glow = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
    const beam = (r, g, b, strong) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { tint: { value: new THREE.Color(r, g, b) }, strong: { value: strong } },
      vertexShader: 'varying vec3 vAt; varying vec3 vOut; varying vec3 vEye; void main() { vAt = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vEye = -p.xyz; vOut = normalMatrix * normal; gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform vec3 tint; uniform float strong; varying vec3 vAt; varying vec3 vOut; varying vec3 vEye;
        void main() {
          float along = vAt.z / ${BEAM.toFixed(1)}, soft = abs(dot(normalize(vOut), normalize(vEye)));
          gl_FragColor = vec4(tint, strong * pow(clamp(1.0 - along, 0.0, 1.0), 1.7) * smoothstep(0.0, 0.03, along) * soft * soft * smoothstep(0.4, 2.5, length(vEye)));
        }` });
    this.looks = {
      body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.12 }),
      power: glow(5, 1.5, 0.25),
      eye: { patrol: glow(3.2, 3.4, 3.6), look: glow(5, 3, 0.3), hunt: glow(7, 0.35, 0.12), off: glow(0.03, 0.03, 0.03) },
      beam: { patrol: beam(0.75, 0.85, 1, 0.2), look: beam(1, 0.72, 0.15, 0.3), hunt: beam(1, 0.14, 0.06, 0.34) },
      shadow: new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x000000, opacity: 0.55, alphaMap: draw(64, (ctx, s) => {
        const fade = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        fade.addColorStop(0, '#fff'); fade.addColorStop(0.45, '#999'); fade.addColorStop(1, '#000');
        ctx.fillStyle = fade; ctx.fillRect(0, 0, s, s);
      }) }),
    };
    this.shade = new THREE.PlaneGeometry(2.1, 2.5).rotateX(-Math.PI / 2);
    this.beam = new THREE.CylinderGeometry(0.12, 4.4, BEAM, 28, 1, true).translate(0, -BEAM / 2, 0).rotateX(-Math.PI / 2);
    this.spot = new THREE.Vector3();
    this.one = new THREE.Vector3();
    this.two = new THREE.Vector3();
    // A simple shape, until the model arrives or if it cannot be loaded
    this.template = new THREE.Group();
    const plain = (w, h, d, y, z, look, name, parent = this.template) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), look); mesh.position.set(0, y, z); mesh.name = name; parent.add(mesh); return mesh; };
    const paint = new THREE.MeshStandardMaterial({ color: 0xc8622a });
    plain(0.7, 0.6, 0.9, 1.8, 0, paint, 'body'); plain(0.4, 1.5, 0.3, 0.75, 0, paint, 'legs');
    plain(0.2, 0.2, 0.05, 0.18, 0.2, this.looks.eye.patrol, 'eye', plain(0.4, 0.34, 0.4, 1.65, 0.65, paint, 'head'));
    this.clips = [];
    this.loaded = false;
    this.shieldParts = this.makeShield();
  }
  // The plate of a Shield unit, made of three bent pieces around a slit for the eye
  makeShield() {
    const steel = new THREE.MeshStandardMaterial({ color: 0x5d6872, roughness: 0.5, metalness: 0.35 }), orange = new THREE.MeshStandardMaterial({ color: 0xc8622a, roughness: 0.6 }), dark = new THREE.MeshStandardMaterial({ color: 0x23282e, roughness: 0.8 }), b = new Builder(), z = 1.12;
    b.box(steel, 0, 0.12, z, 0.9, 1.44, 0.1); b.box(steel, 0, 2.08, z, 0.9, 0.2, 0.1);
    for (const s of [-1, 1]) { b.box(steel, s * 0.35, 1.56, z, 0.22, 0.52, 0.1); b.add(steel, new THREE.BoxGeometry(0.28, 2.0, 0.09), s * 0.55, 1.2, z - 0.06, { ry: s * 0.45 }); b.box(orange, s * 0.36, 0.3, z + 0.055, 0.08, 1.1, 0.02); b.box(dark, s * 0.3, 1.1, z - 0.25, 0.08, 0.1, 0.45); }
    b.box(orange, 0, 0.12, z + 0.02, 0.92, 0.12, 0.12); b.box(dark, 0, 1.06, z + 0.05, 0.5, 0.08, 0.04); b.box(dark, 0, 0.7, z + 0.05, 0.5, 0.08, 0.04);
    const holder = new THREE.Group();
    return { plate: b.finish(holder).map((mesh) => [mesh.geometry, mesh.material]), slit: [new THREE.BoxGeometry(0.5, 0.52, 0.06).translate(0, 1.82, z - 0.05), orange] };
  }
  // Loaded with the mountain, so the other missions do not wait for it
  load() {
    if (this.asked) return;
    this.asked = true;
    new GLTFLoader().load(FILE, ({ scene, animations }) => { this.template = prepare(scene, this.looks); this.clips = animations; this.loaded = true; }, undefined, () => { /* the simple shape stays */ });
  }

  get alive() { return this.list.filter((w) => w.state !== 'off').length; }
  get hunting() { return this.list.filter((w) => w.state === 'hunt' && !w.climbs && !w.far && !w.hunts && w.rides === undefined).length; }
  add(def) { const walker = new Walker(def, this); this.list.push(walker); return walker; }
  // Sends out a patrol, but only once
  send(name, defs) { if (!this.groups.has(name)) this.groups.set(name, defs.map((def) => this.add(def))); }
  left(name) { return (this.groups.get(name) || []).filter((w) => !w.dead).length; }

  // Can one point be seen from the other? Fences do not block the view.
  clear(a, b) { return this.world.groundHit(a, b, a.distanceTo(b) < 70 ? 1.2 : 7) === null && !this.world.solids.some((box) => !box.soft && crossBox(a, b, box) !== null); }
  // Is there room to stand?
  free(x, z, y, far) {
    if (!far && this.world.onPath && !this.world.onPath(x, z, 0.4)) return false;
    const { floorAt, solids } = this.world;
    if (floorAt) {                                   // walkways and stairs: small steps are fine, but it never walks off an edge
      if (Math.abs(floorAt(x, z, y + 0.45) - y) > 1) return false;
      return !solids.some(({ min, max, floor }) => x > min.x - HALF && x < max.x + HALF && z > min.z - HALF && z < max.z + HALF && y + 1 > min.y && y + (floor ? 0.95 : 0.4) < max.y);
    }
    return !solids.some(({ min, max }) => x > min.x - HALF && x < max.x + HALF && z > min.z - HALF && z < max.z + HALF && y + 1 > min.y && y + 0.4 < max.y);
  }

  // The way around the machines in the factory hall, on a grid of one meter: a list of spots to walk to
  route(from, to) {
    const LEFT = -47, TOP = -85, W = 95, D = 85, at = (x, z) => Math.min(W - 1, Math.max(0, Math.round(x - LEFT))) + W * Math.min(D - 1, Math.max(0, Math.round(z - TOP)));
    if (this.gridOf !== this.world.plant) {
      this.gridOf = this.world.plant;
      this.grid = Array.from({ length: W * D }, (_, i) => this.free(LEFT + i % W, TOP + Math.floor(i / W), 0));
    }
    const start = at(from.x, from.z), goal = at(to.x, to.z), came = new Int32Array(W * D).fill(-1), line = [start], far = (i) => Math.hypot(i % W - goal % W, Math.floor(i / W) - Math.floor(goal / W));
    came[start] = start;
    let best = start;
    for (let n = 0; n < line.length && best !== goal; n++) {
      const i = line[n], x = i % W;
      if (far(i) < far(best)) best = i;
      for (const next of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (next >= 0 && next < came.length && came[next] < 0 && this.grid[next]) { came[next] = i; line.push(next); }
    }
    const way = [];
    for (let i = best; i !== start; i = came[i]) way.unshift([LEFT + i % W, TOP + Math.floor(i / W)]);
    return way.filter((_, i) => i % 2 === 1 || i === way.length - 1);
  }

  // Everyone close enough hears it. at: where it came from
  hear(at, reach, strong = 0.5) {
    for (const walker of this.list) if (!walker.dead && !walker.far && walker.center.distanceTo(at) < reach) walker.hear(at, strong);
  }

  // One found Wren: the others close by come to help. Lookouts wake each other when one falls.
  shout(from) { for (const w of this.list) if (w !== from && !w.dead && !w.far && !w.climbs && w.center.distanceTo(from.center) < this.data.shout) w.hear(this.spot.set(...this.wrenAt), 0.62); }
  wake() { for (const w of this.list) if (w.far && !w.dead && w.state !== 'hunt' && w.state !== 'off') w.woken = 1.2 + Math.random(); }

  // wren: { x, y, z, height, crouching, vx, vz }, with vx and vz how fast she moves
  update(dt, wren) {
    this.wrenAt = [wren.x, wren.y, wren.z];
    for (const walker of this.list) walker.update(dt, wren);
    this.list = this.list.filter((w) => !w.dead);
    this.wrecks.update(dt);
  }

  hit(a, b) {
    let best = null;
    for (const walker of this.list) { const hit = walker.crossing(a, b); if (hit && (!best || hit.part < best.part)) best = { ...hit, target: walker }; }
    return best;
  }

  // Its own parts fly apart, just as they stood.
  wreck({ body, center }) {
    const pieces = [];
    body.updateMatrixWorld(true);
    body.traverse((part) => {
      if (!part.isMesh || part.geometry === this.beam) return;
      const mesh = new THREE.Mesh(part.geometry, part.material === this.looks.body || part.material.isMeshStandardMaterial ? part.material : this.looks.eye.off);
      part.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
      pieces.push(mesh);
    });
    this.wrecks.add(center, new THREE.Vector3(), pieces, 0.75);
  }

  // An electric arc: everyone this close to it is stunned. Returns how many.
  zap(at, reach, seconds) {
    const hit = this.list.filter((w) => !w.dead && w.center.distanceTo(at) < reach && this.clear(at, w.center));
    for (const w of hit) w.zap(seconds);
    return hit.length;
  }
  switchOff() { for (const walker of this.list) walker.switchOff(); }
  // Calm ones that Wren has left behind go away once she is far from them.
  tidy(x, z, keep) { for (const [name, group] of this.groups) if (!keep?.includes(name)) for (const w of group) if (!w.dead && w.state !== 'hunt' && Math.hypot(w.pos.x - x, w.pos.z - z) > 40) w.remove(); }
  breakAll() { for (const walker of [...this.list]) walker.break(); this.list = []; }
  empty() {
    for (const walker of this.list) walker.remove();
    this.list = [];
    this.groups.clear();
    this.wrecks.clear();
  }
}
