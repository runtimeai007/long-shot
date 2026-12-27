// Rollers: mining charges on the run. They roll along the road toward the convoy, or straight at Wren, and blow up.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ENEMIES } from '../data/enemies.js';
import { roadZ } from '../data/canyon.js';
import { crossBall } from './drones.js';

const UP = new THREE.Vector3(0, 1, 0);
const CHAIN = 0.12;                                   // seconds until a blast sets off the next one

// A steel ball with ribs and studs. The glow between the ribs shows how angry it is.
function makeParts() {
  const plain = (shape) => { const flat = shape.index ? shape.toNonIndexed() : shape; flat.deleteAttribute('uv'); return flat; };
  const paint = (shape, r, g, b) => {
    const flat = plain(shape), colors = new Float32Array(flat.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
    return flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  };
  const body = [paint(new THREE.SphereGeometry(0.9, 18, 12), 0.02, 0.02, 0.024)], glow = [];
  for (const s of [-1, 1]) {
    body.push(paint(new THREE.TorusGeometry(0.86, 0.13, 8, 26).rotateY(Math.PI / 2).translate(s * 0.34, 0, 0), 0.2, 0.035, 0.01));
    body.push(paint(new THREE.CylinderGeometry(0.42, 0.5, 0.16, 10).rotateZ(Math.PI / 2).translate(s * 0.86, 0, 0), 0.045, 0.045, 0.05));
    glow.push(plain(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 14).rotateZ(Math.PI / 2).translate(s * 0.95, 0, 0)));
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    body.push(paint(new THREE.BoxGeometry(1.05, 0.14, 0.3).translate(0, 0.97, 0).rotateX(a), 0.05, 0.05, 0.055));
  }
  glow.push(plain(new THREE.CylinderGeometry(0.915, 0.915, 0.3, 26, 1, true).rotateZ(Math.PI / 2)));
  return { body: mergeGeometries(body), glow: mergeGeometries(glow) };
}

class Roller {
  constructor(def, owner) {
    Object.assign(this, { prey: 'convoy', big: false }, def);
    this.owner = owner;
    this.data = this.big ? owner.bigData : owner.data;
    this.isRoller = true;
    this.label = this.big ? 'Big one' : 'Roller';
    const [x, z = roadZ(x)] = def.from, { radius } = this.data;
    this.onRoad = def.from.length === 1;
    this.center = new THREE.Vector3(x, owner.world.groundAt(x, z) + radius, z);
    this.sensor = this.center;                       // where to aim
    this.vel = new THREE.Vector3();
    this.hits = 0;
    this.dead = false;
    this.time = Math.random() * 7;
    this.beep = 0;
    this.model = new THREE.Group();
    this.look = owner.looks.glow.clone();
    this.model.add(new THREE.Mesh(owner.parts.body, owner.looks.body), new THREE.Mesh(owner.parts.glow, this.look));
    this.model.scale.setScalar(radius);
    this.model.position.copy(this.center);
    owner.scene.add(this.model);
  }

  // Meters left to what it wants to hit
  gapTo(prey) { return Math.hypot(prey.x - this.center.x, prey.z - this.center.z); }

  update(dt, prey) {
    const { data, owner, center, vel } = this, gap = this.gapTo(prey);
    this.time += dt;
    // Along the road first, swerving a little. Close to its prey it goes straight for it.
    const goal = owner.goal;
    if (this.onRoad && gap > 32 && center.x - prey.x > 24) goal.set(center.x - 12, 0, roadZ(center.x - 12) + Math.sin(this.time * 1.5) * data.weave);
    else goal.set(prey.x, 0, prey.z);
    const x = goal.x - center.x, z = goal.z - center.z, far = Math.hypot(x, z) || 1, turn = 1 - Math.exp(-dt * 2.6);
    vel.x += ((x / far) * data.speed - vel.x) * turn;
    vel.z += ((z / far) * data.speed - vel.z) * turn;
    vel.y -= 16 * dt;
    center.addScaledVector(vel, dt);
    const floor = owner.world.groundAt(center.x, center.z) + data.radius * 0.96;
    if (center.y < floor) { if (vel.y < -7) owner.on.bump(this); center.y = floor; vel.y = vel.y < -5 ? -vel.y * 0.3 : 0; }
    this.model.position.copy(center);
    const pace = Math.hypot(vel.x, vel.z);
    if (pace > 0.1) {
      // First it lines up with the way it goes, then it rolls
      owner.turned.setFromAxisAngle(UP, Math.atan2(vel.x, vel.z));
      this.rolled = (this.rolled || 0) + (pace * dt) / data.radius;
      this.model.quaternion.copy(owner.turned).multiply(owner.spun.setFromAxisAngle(owner.right, this.rolled));
    }
    // It blinks and beeps faster and faster
    const near = 1 - Math.min(1, gap / 160), pulse = 0.5 + 0.5 * Math.sin(this.time * (5 + near * 22));
    this.look.color.setRGB(5, 0.5, 0.05).multiplyScalar(0.35 + pulse * (0.7 + near * 0.6));
    this.beep -= dt;
    if (this.beep <= 0) { this.beep = 0.75 - near * 0.6; owner.on.beep(this, near); }
    if (gap < data.radius + (this.prey === 'wren' ? 1.7 : 5.2)) { this.dead = true; owner.on.reached(this); this.remove(); }
  }

  crossing(a, b) {
    const part = this.dead ? null : crossBall(a, b, this.center, this.data.radius);
    return part === null ? null : { part, area: 'body' };
  }
  takeHit(area, point, power = 1) {
    this.hits += power;
    this.vel.addScaledVector(this.vel, -0.25 * Math.min(1, power / this.data.hits));   // every hit slows it down
    if (this.hits < this.data.hits - 0.001) return false;
    this.break();
    return true;
  }
  break() {
    if (this.dead) return;
    this.dead = true;
    this.owner.blast(this);
    this.remove();
  }
  remove() { this.owner.scene.remove(this.model); this.look.dispose(); }
}

export class Rollers {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.data = ENEMIES.roller;                      // changed by the level
    this.bigData = ENEMIES.bigRoller;
    this.list = [];
    this.chain = [];
    this.on = { blast() {}, reached() {}, beep() {}, bump() {} };
    this.looks = { body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.35 }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.5, 0.05) }) };
    this.parts = makeParts();
    this.goal = new THREE.Vector3();
    this.right = new THREE.Vector3(1, 0, 0);
    this.turned = new THREE.Quaternion();
    this.spun = new THREE.Quaternion();
  }

  get alive() { return this.list.length; }
  add(def) { const roller = new Roller(def, this); this.list.push(roller); return roller; }

  update(dt, preyOf) {
    for (const roller of this.list) if (!roller.dead) roller.update(dt, preyOf(roller));
    // A blast sets off the others around it, one after another.
    for (const next of this.chain) next.wait -= dt;
    for (const { roller } of this.chain.filter((c) => c.wait <= 0)) roller.break();
    this.chain = this.chain.filter((c) => c.wait > 0);
    this.list = this.list.filter((r) => !r.dead);
  }

  blast(from) {
    this.on.blast(from);
    for (const roller of this.list) {
      if (roller === from || roller.dead || roller.big || roller.center.distanceTo(from.center) > from.data.blast) continue;
      if (!this.chain.some((c) => c.roller === roller)) this.chain.push({ roller, wait: CHAIN });
    }
  }

  breakAll() { for (const roller of [...this.list]) roller.break(); this.list = []; this.chain = []; }
  clear() {
    for (const roller of this.list) { roller.dead = true; roller.remove(); }
    this.list = [];
    this.chain = [];
  }
}
