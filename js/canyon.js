// Rust Canyon: the guard rail along the ledge, old mining gear, the locked bridge and the crate with the new gun.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { buildingLooks, copies, CRANE_FILE, CRATE_FILE, crateLook, lightPools } from './pieces.js';
import { Convoy } from './convoy.js';
import { BRIDGE, BRIDGE_VIEW, CLIFF, CRATE, LEDGE, LOCKS, START, WINCH, backEdge, ledgeHeight, roadZ } from '../data/canyon.js';

const PI = Math.PI;
const RAISED = 1.36;                                  // how far the open bridge stands up, in radians

// ---------- Bridge locks ----------
// A glowing lock that must be shot off. Some hang from an arm and swing.
class Lock {
  constructor(def, scene, looks, at) {
    Object.assign(this, { swing: null }, def);
    this.kind = 'lock';
    this.label = 'Lock';
    this.radius = 0.95;
    this.home = at;
    this.center = at.clone();
    this.body = new THREE.Group();
    const b = new Builder();
    b.add(looks.dark, new THREE.CylinderGeometry(0.95, 0.95, 0.5, 8), 0, 0, 0, { rz: PI / 2 });
    for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2; b.box(looks.orangePaint, 0, Math.cos(a) * 0.95 - 0.18, Math.sin(a) * 0.95, 0.7, 0.36, 0.36); }
    b.finish(this.body);
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.56, 18, 12).scale(0.6, 1, 1), looks.orange.clone());
    this.lamp.position.x = 0.22;
    this.body.add(this.lamp);
    if (this.swing) {                                 // turns around the end of the arm above it
      this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 6).translate(0, 0.5, 0), looks.dark);
      this.body.add(this.rope);
      this.long = 6.6;
      this.rope.scale.y = this.long;
    }
    scene.add(this.body);
    this.time = 0;
    this.reset(false);
  }

  reset(dead) {
    this.dead = dead;
    this.fall = 0;
    this.body.visible = !dead;
    this.settle();
  }
  settle() {
    const { center, home, swing, body } = this;
    const a = swing && !this.dead ? Math.sin((this.time / swing[1]) * PI * 2) * swing[0] / this.long : 0;
    if (!this.dead) center.set(home.x, home.y + (swing ? this.long * (1 - Math.cos(a)) : 0), home.z + (swing ? Math.sin(a) * this.long : 0));
    body.position.copy(center);
    body.rotation.x = swing ? -a : 0;
    this.lamp.material.color.setRGB(5, 1.3, 0.22).multiplyScalar(0.75 + 0.45 * Math.sin(this.time * 6));
  }
  update(dt, groundAt) {
    this.time += dt;
    if (this.dead && this.body.visible) {
      this.fall += 9 * dt;
      this.center.y -= this.fall * dt;
      this.body.rotation.z += dt * 2;
      if (this.center.y < groundAt(this.center.x, this.center.z) - 1) this.body.visible = false;
    }
    if (!this.dead) this.settle(); else this.body.position.copy(this.center);
  }
  // A flat round shape that faces along the road, but may be hit from any side: checked as a ball
  crossing(a, b, ball) { return this.dead ? null : ball(a, b, this.center, this.radius); }
  takeHit() { this.dead = true; if (this.rope) this.rope.visible = false; return true; }
}

export function makeCanyon(scene, groundAt) {
  const b = new Builder(), looks = buildingLooks(), { white, dark, orangePaint, canvas, blue, warm, orange, blink } = looks;
  const pools = [];
  const lamp = (x, z, y = groundAt(x, z)) => {
    b.pipe(dark, [x, y - 0.2, z], [x, y + 3.1, z], 0.06, 6);
    b.box(blue, x, y + 2.5, z, 0.16, 0.6, 0.16);
    b.solidBox(x, y, z, 0.3, 3, 0.3);
    pools.push([x, y + 0.05, z, 6]);
  };

  // ---------- The ledge ----------
  // Old road barriers, high enough to hide behind when crouching. Between them are open pieces with only
  // two pipes, to look and shoot down into the canyon. The two lookouts are open except for one barrier.
  // Gives how high the pipes are there, or 0 for a barrier.
  const openTo = (x) => {
    for (const [spot, ahead] of [[CLIFF, 1], [BRIDGE_VIEW, -1]]) {   // ahead: the way Wren looks from there
      const far = (x + 1 - spot.x) * ahead;
      if (far > -12 && far < 30) return Math.abs(far + 5) > 1.1 ? 0.1 : 0;   // only a curb, so nothing is ever in front of the scope
    }
    return Math.floor(x / 6) % 3 === 0 ? 0.85 : 0;
  };
  for (let x = -100; x < 170; x += 2) {
    const y = ledgeHeight(x), next = ledgeHeight(x + 2), slope = Math.atan2(next - y, 2), post = Math.round(x / 2) % 3 === 0, open = openTo(x);
    if (post && open !== 0.1) { b.box(dark, x, y - 0.6, LEDGE + 0.6, 0.2, 1.64, 0.3); b.box(blue, x, y + 1.04, LEDGE + 0.6, 0.12, 0.06, 0.2); }
    if (open) { for (const high of open > 0.1 ? [open / 2, open] : [open]) b.pipe(dark, [x, y + high, LEDGE + 0.6], [x + 2, next + high, LEDGE + 0.6], 0.035, 5); continue; }
    b.add(Math.round(x / 6) % 5 ? white : orangePaint, new THREE.BoxGeometry(2.04, 0.86, 0.22), x + 1, (y + next) / 2 + 0.68, LEDGE + 0.6, { rz: slope });
    b.solidBox(x + 1, Math.min(y, next) - 0.5, LEDGE + 0.6, 2, Math.abs(next - y) / 2 + 1.66, 0.34);
  }
  const block = (x, z, wide, deep, tall = 1.25) => {
    const y = Math.min(groundAt(x - wide / 2, z), groundAt(x + wide / 2, z)) - 0.1;
    b.box(white, x, y, z, wide, tall, deep); b.box(dark, x, y + tall, z, wide + 0.1, 0.08, deep + 0.1);
    b.solidBox(x, y, z, wide, tall + 0.08, deep);
  };
  // Things to hide behind on the way
  block(117, 55, 0.6, 3.6); block(104, 59, 0.6, 3.2); block(88, 54.6, 0.6, 3.6); block(70, 58.5, 0.6, 3.4);
  block(14, 58.5, 0.6, 3.4); block(-6, 54.4, 0.6, 3.2); block(-24, 59, 0.6, 3);
  for (const x of [158, 128, 96, 62, 27, -12, -42, -60]) lamp(x, backEdge(x) + 0.5);

  // Camp at the start: a tent, a stove pipe and a flag
  const camp = START, cy = ledgeHeight(camp.x);
  b.add(canvas, new THREE.CylinderGeometry(2.6, 2.6, 4.4, 3, 1, false, PI / 2), 163, cy + 1.05, 64.6, { rz: PI / 2 });
  b.solidBox(163, cy, 64.6, 4.4, 2.6, 3.6);
  b.pipe(dark, [159.6, cy, 65.5], [159.6, cy + 6.5, 65.5], 0.06); b.box(orangePaint, 160.35, cy + 5.5, 65.5, 1.5, 0.9, 0.04);

  // The long case with Juno's present
  const cy2 = groundAt(CRATE.x, CRATE.z);
  b.box(dark, CRATE.x, cy2 - 0.1, CRATE.z, 2.5, 0.2, 1.1);
  b.box(orangePaint, CRATE.x, cy2 + 0.1, CRATE.z, 2.4, 0.55, 1);
  for (const s of [-1, 1]) b.box(dark, CRATE.x + s * 0.8, cy2 + 0.08, CRATE.z, 0.14, 0.6, 1.06);
  b.box(blue, CRATE.x, cy2 + 0.645, CRATE.z, 2.1, 0.02, 0.74);
  b.solidBox(CRATE.x, cy2, CRATE.z, 2.4, 0.9, 1);
  const lid = new THREE.Group(), l = new Builder();
  l.box(orangePaint, 0, 0, -0.5, 2.4, 0.2, 1); for (const s of [-1, 1]) l.box(dark, s * 0.8, -0.02, -0.5, 0.14, 0.26, 1.06);
  l.finish(lid);
  lid.position.set(CRATE.x, cy2 + 0.66, CRATE.z + 0.5);
  scene.add(lid);

  // ---------- Old mining gear ----------
  // A conveyor crosses the canyon high above the road, with a few broken lights.
  const truss = (x, y, z1, z2) => {
    for (const [dx, dy] of [[-1.6, 0], [1.6, 0], [-1.6, 2.6], [1.6, 2.6]]) b.pipe(dark, [x + dx, y + dy, z1], [x + dx, y + dy, z2], 0.16, 5);
    const n = Math.round((z2 - z1) / 5);
    for (let i = 0; i < n; i++) {
      const a = z1 + ((z2 - z1) * i) / n, c = z1 + ((z2 - z1) * (i + 1)) / n;
      for (const s of [-1.6, 1.6]) b.pipe(dark, [x + s, y + (i % 2 ? 2.6 : 0), a], [x + s, y + (i % 2 ? 0 : 2.6), c], 0.09, 4);
      if (i % 3 === 1) b.box(warm, x - 1.75, y + 0.3, (a + c) / 2, 0.08, 0.16, 0.9);
    }
    b.box(orangePaint, x, y + 0.5, (z1 + z2) / 2, 2.4, 0.2, z2 - z1);
  };
  truss(232, 46, -118, 86);
  for (const z of [-62, 22]) { const y = groundAt(232, z); for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) b.pipe(dark, [232 + dx * 1.8, y - 1, z + dz * 1.8], [232 + dx * 0.8, 46, z + dz * 0.8], 0.26, 6); }
  // Pipes along the foot of the north wall, with tanks
  for (let x = 20; x < 210; x += 10) {
    const z = roadZ(x) - 33, z2 = roadZ(x + 10) - 33, y = groundAt(x, z) + 2, y2 = groundAt(x + 10, z2) + 2;
    b.pipe(orangePaint, [x, y, z], [x + 10, y2, z2], 0.55, 10); b.pipe(dark, [x, y + 1.2, z - 0.6], [x + 10, y2 + 1.2, z2 - 0.6], 0.28, 8);
    b.box(dark, x, y - 3, z, 0.5, 4.4, 1.8);
  }
  for (const [x, dz, r] of [[205, -40, 5.5], [193, -44, 4.2], [8, -38, 5]]) {
    const z = roadZ(x) + dz, y = groundAt(x, z) - 1;
    b.add(white, new THREE.CylinderGeometry(r, r, 11, 22), x, y + 5.5, z); b.add(dark, new THREE.ConeGeometry(r * 1.03, 1.8, 22), x, y + 11.9, z);
    for (const h of [1.2, 5.6, 10]) b.add(dark, new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.3, 22), x, y + h, z);
    b.add(orange, new THREE.CylinderGeometry(r * 1.025, r * 1.025, 0.12, 22), x, y + 8, z);
    b.solidRound(x, y, z, r, 12);
  }
  // Road lamps
  for (let x = -100; x < 440; x += 36) { const s = Math.round(x / 36) % 2 ? 1 : -1; lamp(x, roadZ(x) + s * 8.5); }

  // ---------- The bridge ----------
  const { near, long, wide, z: bz } = BRIDGE, by = groundAt(near + 3, bz);
  const deck = new THREE.Group(), d = new Builder();
  // Built lying flat, away from its hinge
  d.box(dark, -long / 2, -0.25, 0, long, 0.5, wide - 0.6);
  for (const s of [-1, 1]) {
    d.box(white, -long / 2, -0.5, s * (wide / 2 - 0.2), long, 1.1, 0.4); d.box(blue, -long / 2, 0.62, s * (wide / 2 - 0.2), long - 1, 0.07, 0.1);
    for (let i = 0; i < 5; i++) d.pipe(dark, [-1 - i * 6, -0.4, s * 3.4], [-7 - i * 6, -0.4, -s * 3.4], 0.14, 5);
  }
  for (let i = 0; i < 9; i++) d.box(orangePaint, -2 - i * 3.25, 0.252, 0, 1.1, 0.012, wide - 1.4);
  for (const s of [-1, 1]) d.box(blink, -long + 0.4, 0.3, s * (wide / 2 - 0.2), 0.4, 0.4, 0.4);
  for (const mesh of d.finish(deck)) mesh.castShadow = false;
  deck.position.set(near, by + 0.2, bz);
  scene.add(deck);
  for (const s of [-1, 1]) {
    const z = bz + s * 6.8, x = near + 2.4;
    b.box(dark, x, by - 0.5, z, 3.6, 2.2, 3.6);
    b.add(white, new THREE.CylinderGeometry(1.0, 1.75, 21, 4).rotateY(PI / 4), x, by + 11.5, z);
    for (const h of [5, 10, 15, 20]) b.box(dark, x, by + h, z, 2.9 - h * 0.05, 0.4, 2.9 - h * 0.05);
    b.box(dark, x, by + 21.8, z, 3, 0.9, 3); b.add(blink, new THREE.SphereGeometry(0.3, 8, 6), x, by + 23.4, z);
    b.box(warm, x + 1.2, by + 17, z, 0.1, 1.2, 0.8);
    // The arm that the swinging locks hang from
    b.box(dark, x, by + 19.4, z + s * 5, 0.7, 0.8, 10); b.pipe(dark, [x, by + 22, z], [x, by + 20, z + s * 9.6], 0.12, 6);
    b.solidBox(x, by, z, 3, 21, 3);
    // Barriers so nobody drives into the gap
    b.box(orangePaint, near + 0.6, by, bz + s * 11.5, 0.5, 1.1, 5);
    b.solidBox(near + 0.6, by, bz + s * 11.5, 0.5, 1.1, 5);
  }
  // Two cables hold the open bridge
  const cables = [-1, 1].map((s) => {
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 6).translate(0, 0.5, 0), dark);
    cable.position.set(near + 2.4, by + 21.5, bz + s * 5);
    scene.add(cable);
    return { cable, s };
  });
  const locks = LOCKS.map((def) => new Lock(def, scene, looks, new THREE.Vector3(near + 2.4 + (def.swing ? 0 : 1.9), by + def.y, bz + def.side * def.out)));

  // The winch house
  const { x: wx, z: wz } = WINCH, wy = groundAt(wx, wz);
  b.box(white, wx - 1.6, wy, wz + 0.2, 1.6, 2.6, 3); b.box(dark, wx - 1.6, wy + 2.6, wz + 0.2, 1.9, 0.2, 3.3);
  b.box(blue, wx - 0.78, wy + 2, wz + 0.2, 0.05, 0.12, 2.4);
  b.solidBox(wx - 1.6, wy, wz + 0.2, 1.6, 2.8, 3);
  const wheel = new THREE.Group(), w = new Builder();
  w.add(orangePaint, new THREE.TorusGeometry(0.62, 0.07, 8, 22).rotateY(PI / 2), 0, 0, 0);
  for (let i = 0; i < 3; i++) w.pipe(dark, [0, Math.cos((i * PI) / 3) * 0.6, Math.sin((i * PI) / 3) * 0.6], [0, -Math.cos((i * PI) / 3) * 0.6, -Math.sin((i * PI) / 3) * 0.6], 0.04, 6);
  w.finish(wheel);
  wheel.position.set(wx - 0.62, wy + 1.15, wz + 0.2);
  scene.add(wheel);
  // Walls to hide behind at the bridge
  block(-111, -26, 0.6, 3.6); block(-113, -19, 0.6, 3.4); block(-117.5, -10, 3.4, 0.6); block(-108, 6, 3, 0.7); block(-119, 24, 0.7, 3.4);
  pools.push([wx, wy + 0.06, wz, 7]);

  b.finish(scene);
  lightPools(scene, pools);
  const boxes = [[147, 65.4, 1.4, 0.3], [145.6, 64.6, 1.3, 0.8], [148.6, 53.4, 1.3, 0.1], [36, 65.4, 1.4, 0.2], [37.8, 65.8, 1.3, 0.9], [48, 65.2, 1.4, 0.5], [-49, 64.6, 1.4, 0.2], [-51, 64.2, 1.3, 0.7], [-116, 40, 1.5, 0.3], [-108, 30, 1.5, 1]];
  copies(scene, CRATE_FILE, boxes.map(([x, z, size, turn]) => {
    const y = groundAt(x, z);
    b.solidBox(x, y, z, size, size, size);
    return [x, y + size * 0.49, z, size / 0.415, turn];
  }), crateLook);
  copies(scene, CRANE_FILE, [[150, -128, 4.6, 0.4], [-40, -140, 5.4, 2.3], [330, -120, 5, 1.2]].map(([x, z, size, turn]) => [x, groundAt(x, z) - 1, z, size, turn]));

  const convoy = new Convoy(scene, looks, groundAt, b.solids);
  let time = 0, open = 0, opened = 0, turning = 0;
  const tip = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const place = {
    solids: b.solids, convoy, locks,
    // 0 is open and standing up, 1 is down
    setBridge(down) {
      if (down !== open) turning = 0.3;
      open = down;
      const ease = down * down * (3 - 2 * down), angle = -RAISED * (1 - ease);
      deck.rotation.z = angle;
      for (const { cable, s } of cables) {
        tip.set(-long * 0.93, 0.5, s * (wide / 2 - 0.2)).applyAxisAngle(new THREE.Vector3(0, 0, 1), angle).add(deck.position).sub(cable.position);
        cable.scale.y = tip.length();
        cable.quaternion.setFromUnitVectors(up, tip.normalize());
      }
    },
    setCrate(share) { opened = share; },
    // convoy: where the first hauler stands. bridge: 1 is down. locks: false when they are already gone. crate: 1 is open
    reset({ convoy: x = 400, bridge = 0, locks: locked = true, crate = 0 } = {}) {
      convoy.place(x);
      place.setBridge(bridge);
      place.setCrate(crate);
      for (const lock of locks) { lock.reset(!locked); if (lock.rope) lock.rope.visible = true; }
    },
    update(dt) {
      time += dt;
      lid.rotation.x += (-opened * 1.9 - lid.rotation.x) * (1 - Math.exp(-dt * 7));
      turning = Math.max(0, turning - dt);
      if (turning) wheel.rotation.x += dt * 5;
      blink.color.setRGB(6, 0.5, 0.25).multiplyScalar(time % 1.4 < 0.7 ? 1 : 0.06);
    },
    // Things that move while playing. Not called while the game is paused.
    move(dt) { convoy.update(dt); for (const lock of locks) lock.update(dt, groundAt); },
  };
  place.reset();
  return place;
}
