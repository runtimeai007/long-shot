// Scout drones: how they fly, look, aim, get hit and fall apart.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ENEMIES } from '../data/enemies.js';
import { crossBox } from './bullets.js';

const FILE = 'assets/Bot Drone by Dave404 - 2iyQx2YscRq.glb';
const MIDDLE = [0.17, 0, 0.16], FACE = -Math.atan2(0.73, 0.47);   // moves and turns the model so its eye looks along +z
const EYE = new THREE.Vector3(0, 0.08, 0.84);
const WRECK_TIME = 9;
const UP = new THREE.Vector3(0, 1, 0);

const between = ([low, high]) => low + Math.random() * (high - low);

// Where a line from a to b enters a ball (0 to 1), or null.
export function crossBall(a, b, center, radius) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, fx = a.x - center.x, fy = a.y - center.y, fz = a.z - center.z;
  const A = dx * dx + dy * dy + dz * dz, B = fx * dx + fy * dy + fz * dz, C = fx * fx + fy * fy + fz * fz - radius * radius;
  if (C <= 0) return 0;
  const inside = B * B - A * C;
  if (A === 0 || inside < 0) return null;
  const part = (-B - Math.sqrt(inside)) / A;
  return part >= 0 && part <= 1 ? part : null;
}

// ---------- The model ----------
// The model comes in 69 small parts. They are joined into one body and one glow, so a drone is
// quick to draw. The same parts sorted into bigger pieces are used when it breaks.
const PAINT = { mat17: [0.62, 0.17, 0.035], mat16: [0.24, 0.28, 0.32], mat15: [0.5, 0.5, 0.48], mat22: [0.2, 0.21, 0.23], mat23: [0.035, 0.04, 0.05], mat25: [0.3, 0.4, 0.45], mat3: [0.1, 0.45, 0.6], mat8: [1, 1, 1], mat14: [1, 1, 1] };

function pieceName(x, y, z, triangles) {
  if (triangles === 24 && Math.abs(x) > 0.4) return x > 0 ? 'wingRight' : 'wingLeft';
  if (y > 0.8) return 'antenna';
  if (y < -0.4) return z > 0.1 ? 'podFront' : x > 0 ? 'podRight' : 'podLeft';
  if (z < -0.35) return 'tail';
  return z > 0.45 ? 'face' : 'ball';
}

function sortParts(scene) {
  const turn = new THREE.Matrix4().makeRotationY(FACE).multiply(new THREE.Matrix4().makeTranslation(...MIDDLE));
  const body = [], glow = { eye: [], jets: [] }, pieces = {};
  scene.updateMatrixWorld(true);
  scene.traverse((part) => {
    if (!part.isMesh) return;
    let shape = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    shape.applyMatrix4(part.matrixWorld).applyMatrix4(turn);
    for (const name of Object.keys(shape.attributes)) if (!['position', 'normal'].includes(name)) shape.deleteAttribute(name);
    const { name } = part.material;
    if (name === 'mat8') { glow.eye.push(shape); return; }
    if (name === 'mat14') { glow.jets.push(shape); return; }
    const count = shape.attributes.position.count, colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set(PAINT[name] || [0.2, 0.2, 0.2], i * 3);
    shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    body.push(shape);
    shape.computeBoundingBox();
    const at = shape.boundingBox.getCenter(new THREE.Vector3());
    (pieces[pieceName(at.x, at.y, at.z, count / 3)] ||= []).push(shape);
  });
  // One big eye over the small ones, so it is clear where to aim, with a dark ring around it.
  const plain = (part) => { const flat = part.toNonIndexed(); flat.deleteAttribute('uv'); return flat; };
  glow.eye.push(plain(new THREE.SphereGeometry(0.25, 16, 10).scale(1, 1, 0.55).translate(EYE.x, EYE.y, EYE.z)));
  const ring = plain(new THREE.TorusGeometry(0.29, 0.07, 8, 20).translate(EYE.x, EYE.y, EYE.z));
  body.push(ring.setAttribute('color', new THREE.BufferAttribute(new Float32Array(ring.attributes.position.count * 3).fill(0.02), 3)));
  return {
    body: mergeGeometries(body), eye: mergeGeometries(glow.eye), jets: mergeGeometries(glow.jets),
    pieces: Object.values(pieces).map((list) => {
      const shape = mergeGeometries(list);
      shape.computeBoundingBox();
      const middle = shape.boundingBox.getCenter(new THREE.Vector3());
      shape.translate(-middle.x, -middle.y, -middle.z);
      return { shape, middle };
    }),
  };
}

// Simple shapes, used until the model arrives or if it cannot be loaded.
function simpleParts() {
  const paint = (shape, color) => {
    const flat = shape.toNonIndexed(), colors = new Float32Array(flat.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set(color, i);
    flat.deleteAttribute('uv');
    return flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  };
  const plain = (shape) => { shape.deleteAttribute('uv'); return shape; };
  const ball = paint(new THREE.SphereGeometry(0.78, 14, 10), PAINT.mat22), wing = paint(new THREE.BoxGeometry(2.6, 0.12, 0.5), PAINT.mat17);
  return {
    body: mergeGeometries([ball, wing]), eye: plain(new THREE.SphereGeometry(0.2, 10, 8).translate(EYE.x, EYE.y, EYE.z)),
    jets: plain(new THREE.SphereGeometry(0.25, 8, 6).translate(0, -0.7, 0)),
    pieces: [{ shape: ball, middle: new THREE.Vector3() }, { shape: wing, middle: new THREE.Vector3() }],
  };
}

// ---------- One drone ----------
class Drone {
  constructor(def, owner) {
    Object.assign(this, { armed: false, prey: 'wren' }, def);
    this.isDrone = true;
    this.owner = owner;
    this.data = owner.data;
    this.label = 'Scout';
    // Scouts that chase the convoy keep their place beside it while it drives.
    this.leader = def.with === 'convoy' ? owner.world.convoy.middle : null;
    this.anchor = new THREE.Vector3();
    if (this.leader) this.anchor.copy(this.leader).setY(0);
    this.center = this.spot(...def.from);
    this.sensor = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.goal = new THREE.Vector3();
    this.hits = 0;
    this.dead = false;
    this.arrived = false;
    this.wait = 0;                                   // hovering time left; 0 means flying
    this.aim = 0;                                    // seconds spent aiming
    this.left = 0;                                   // bolts left in this burst
    this.time = Math.random() * 10;
    this.flinch = 0;
    this.darting = 0;                                // seconds of extra speed left

    const { parts, looks } = owner;
    this.model = new THREE.Group();
    this.eyeLook = looks.eye.clone();
    this.eye = new THREE.Mesh(parts.eye, this.eyeLook);
    this.model.add(new THREE.Mesh(parts.body, looks.body), this.eye, new THREE.Mesh(parts.jets, looks.jets));
    owner.scene.add(this.model);
    this.pickGoal();
    this.model.position.copy(this.center);
    this.face(this.goal, 1);
  }

  spot(x, y, z) { return this.owner.above(x + this.anchor.x, y, z + this.anchor.z); }
  // Moves along with the convoy
  follow() {
    const { leader, anchor, goal, center } = this, x = leader.x - anchor.x, z = leader.z - anchor.z;
    anchor.set(leader.x, 0, leader.z);
    goal.x += x; goal.z += z;
    if (this.arrived) { center.x += x; center.z += z; }
  }

  // The next place to stop. Paths that cross a building are not used.
  pickGoal() {
    const [x, y, z] = this.around, [rx, ry, rz] = this.roam;
    for (let i = 0; i < 12; i++) {
      const off = () => Math.random() * 2 - 1;
      this.goal.copy(this.spot(x + off() * rx, y + off() * ry, z + off() * rz));
      if (this.goal.distanceTo(this.center) > Math.min(rx, rz) * 0.6 && this.owner.isClear(this.center, this.goal)) break;
    }
    this.wait = 0;
  }

  face(point, share) {
    const look = point.clone().sub(this.center).normalize();
    const turn = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(look.x, look.z));
    turn.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.asin(look.y)));
    this.model.quaternion.slerp(turn, share);
  }

  update(dt, preyAt) {
    const { data, owner } = this;
    this.time += dt;
    this.flinch = Math.max(0, this.flinch - dt);
    if (this.leader) this.follow();
    const gap = this.goal.clone().sub(this.center), distance = gap.length();
    this.darting = Math.max(0, this.darting - dt);
    const top = !this.arrived ? data.rushSpeed : this.darting > 0 ? data.dodgeSpeed : data.speed;

    if (this.wait > 0) {
      this.wait -= dt;
      this.attack(dt, preyAt);
      if (this.wait <= 0 && this.left <= 0) this.pickGoal();
      else if (this.wait <= 0) this.wait = 0.05;     // finish the burst first
    } else if (distance < 0.8) {
      this.arrived = true;
      this.wait = between(data.hover);
      this.aim = 0;
      owner.on.chirp(this);
    }
    const want = gap.normalize().multiplyScalar(Math.min(top, distance * 1.7));
    this.vel.lerp(want, 1 - Math.exp(-dt * (this.darting > 0 ? 6 : 2.6)));
    this.center.addScaledVector(this.vel, dt);
    this.center.y = Math.max(this.center.y, owner.world.groundAt(this.center.x, this.center.z) + 5);

    // Looks where it flies, and stares at its prey while it hovers.
    this.face(this.wait > 0 || this.arrived ? preyAt : this.goal, 1 - Math.exp(-dt * 5));
    this.model.position.copy(this.center);
    this.model.position.y += Math.sin(this.time * 2.1) * 0.08;
    if (this.flinch > 0) this.model.position.x += Math.sin(this.time * 70) * 0.12 * this.flinch;
    this.sensor.copy(EYE).applyQuaternion(this.model.quaternion).add(this.model.position);

    const glow = this.aim > 0 && this.armed ? 1.4 + 5 * Math.min(1, this.aim / data.aimTime) : 1.6 + Math.sin(this.time * 5) * 0.5;
    this.eyeLook.color.setRGB(glow * 1.5, glow * 0.045, glow * 0.02);
  }

  // Gives up its shot and darts to a new place. Called when a bullet comes too close.
  dodge() {
    if (!this.data.dodges || !this.arrived || this.dead) return;
    this.aim = this.left = 0;
    this.fired = false;
    this.pickGoal();
    this.darting = 1.2;
  }

  attack(dt, preyAt) {
    const { data, owner } = this;
    if (!this.armed || this.flinch > 0) { this.aim = 0; this.left = 0; return; }
    if (this.left > 0) {
      this.gap -= dt;
      if (this.gap > 0) return;
      this.gap = data.boltGap;
      this.left--;
      const dir = preyAt.clone().sub(this.sensor).normalize(), off = () => (Math.random() - 0.5) * 2 * data.aimErrorMils * 0.001;
      dir.x += off(); dir.y += off(); dir.z += off();
      owner.on.fire(this, this.sensor.clone(), dir.normalize());
      return;
    }
    if (this.fired) { if (this.wait > 0.4) return; this.fired = false; return; }
    if (this.aim === 0) {
      // Scouts take turns, so a big group is busy but still fair.
      const busy = owner.list.filter((d) => d.prey === this.prey && (d.aim > 0 || d.left > 0)).length;
      if (busy >= data.atOnce) return;
      owner.on.charge(this);
    }
    this.aim += dt;
    if (this.aim >= data.aimTime) { this.aim = 0; this.left = data.bolts; this.gap = 0; this.fired = true; }
  }

  // The first part a bullet touches: { part, area }, or null
  crossing(a, b) {
    const { data } = this;
    if (this.dead) return null;
    const body = crossBall(a, b, this.model.position, data.bodyRadius), sensor = crossBall(a, b, this.sensor, data.sensorRadius);
    if (sensor !== null && (body === null || sensor <= body)) return { part: sensor, area: 'sensor' };
    return body === null ? null : { part: body, area: 'body' };
  }

  // Returns true when this hit breaks the drone. A hit on the sensor counts as many body hits.
  // steady: a hit that holds it in place, so the next one can follow
  takeHit(area, point, power = 1, steady = false) {
    this.hits += power * (area === 'sensor' ? this.data.bodyHits : 1);
    this.flinch = 0.7;
    this.aim = 0;
    if (steady) { this.vel.multiplyScalar(0.55); this.darting = 0; } else this.vel.addScaledVector(this.center.clone().sub(point).normalize(), 5 * Math.min(1, power * 1.6));
    if (this.hits < this.data.bodyHits) { if (!steady) this.dodge(); return false; }
    this.break();
    return true;
  }

  break() {
    this.dead = true;
    this.owner.scene.remove(this.model);
    this.eyeLook.dispose();
    this.owner.wreck(this);
  }
}

// ---------- All of them ----------
export class Drones {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.data = ENEMIES.scout;                       // changed by the level
    this.list = [];
    this.wrecks = [];
    this.on = { fire() {}, charge() {}, chirp() {}, smoke() {}, crash() {} };
    this.looks = {
      body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.25 }),
      eye: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.4, 0.1) }),
      jets: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 1.1, 0.2) }),
    };
    this.parts = simpleParts();
    this.loaded = false;
    new GLTFLoader().load(encodeURI(FILE), ({ scene: model }) => { this.parts = sortParts(model); this.loaded = true; },
      undefined, () => { /* the simple shapes stay */ });
  }

  get alive() { return this.list.length; }
  add(def) { const drone = new Drone(def, this); this.list.push(drone); return drone; }
  // Takes one away without breaking it
  remove(drone) { this.scene.remove(drone.model); drone.eyeLook.dispose(); drone.dead = true; this.list = this.list.filter((d) => d !== drone); }
  above(x, y, z) { return new THREE.Vector3(x, this.world.groundAt(x, z) + y, z); }

  // Is there a free path, with some room around buildings?
  isClear(a, b) {
    return !this.world.solids.some(({ min, max }) => crossBox(a, b, {
      min: { x: min.x - 3, y: min.y, z: min.z - 3 }, max: { x: max.x + 3, y: max.y + 8, z: max.z + 3 } }) !== null);
  }

  // preyOf(drone) gives the point this drone looks and shoots at.
  update(dt, preyOf) {
    for (const drone of this.list) drone.update(dt, preyOf(drone));
    this.list = this.list.filter((d) => !d.dead);
    for (const wreck of this.wrecks) this.fallApart(wreck, dt);
    this.wrecks = this.wrecks.filter((w) => w.time < WRECK_TIME);
  }

  hit(a, b) {
    let best = null;
    for (const drone of this.list) {
      const hit = drone.crossing(a, b);
      if (hit && (!best || hit.part < best.part)) best = { ...hit, target: drone };
    }
    return best;
  }

  // Swaps the drone for its pieces and throws them outward.
  wreck({ model, vel }) {
    const pieces = this.parts.pieces.map(({ shape, middle }) => {
      const mesh = new THREE.Mesh(shape, this.looks.body);
      const out = middle.clone().applyQuaternion(model.quaternion);
      mesh.position.copy(model.position).add(out);
      mesh.quaternion.copy(model.quaternion);
      this.scene.add(mesh);
      const away = out.normalize().multiplyScalar(2 + Math.random() * 4);
      return { mesh, vel: away.add(vel).add(new THREE.Vector3(0, 1.5 + Math.random() * 2, 0)), still: false,
        axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), spin: 2 + Math.random() * 6 };
    });
    this.wrecks.push({ pieces, time: 0, smoke: 0, landed: false });
  }

  fallApart(wreck, dt) {
    wreck.time += dt;
    wreck.smoke -= dt;
    for (const [i, piece] of wreck.pieces.entries()) {
      const { mesh, vel } = piece;
      if (!piece.still) {
        vel.y -= 9 * dt;
        mesh.position.addScaledVector(vel, dt);
        mesh.rotateOnWorldAxis(piece.axis, piece.spin * dt);
        const floor = this.world.groundAt(mesh.position.x, mesh.position.z) + 0.2;
        if (mesh.position.y < floor) {
          mesh.position.y = floor;
          if (!wreck.landed) { wreck.landed = true; this.on.crash(mesh.position); }
          if (Math.abs(vel.y) < 2) piece.still = true;
          vel.set(vel.x * 0.45, -vel.y * 0.3, vel.z * 0.45);
          piece.spin *= 0.4;
        }
      }
      if (i < 2 && wreck.smoke <= 0 && wreck.time < 5) this.on.smoke(mesh.position);
      const left = WRECK_TIME - wreck.time;
      if (left < 1) mesh.scale.setScalar(Math.max(0.001, left));
      if (left <= 0) this.scene.remove(mesh);
    }
    if (wreck.smoke <= 0) wreck.smoke = 0.12;
  }

  breakAll() { for (const drone of this.list) drone.break(); this.list = []; }

  clear() {
    for (const drone of this.list) { this.scene.remove(drone.model); drone.eyeLook.dispose(); drone.dead = true; }
    for (const wreck of this.wrecks) for (const { mesh } of wreck.pieces) this.scene.remove(mesh);
    this.list = [];
    this.wrecks = [];
  }
}
