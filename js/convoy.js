// The three friendly haulers: Biscuit, Waffles and Gus. They drive along the road of the canyon.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { draw, glow } from './pieces.js';
import { BRIDGE, roadZ } from '../data/canyon.js';

const HAULERS = [{ name: 'Biscuit', paint: 0xb4552d }, { name: 'Waffles', paint: 0xc99a3a }, { name: 'Gus', paint: 0x4d7a72 }];
const GAP = 15;                                       // meters from one to the next
const WHEEL = 0.78;
const DECK = 0.45;                                    // height of the bridge over the ground

// The name on the side, painted with a stencil
function namePlate(name) {
  const map = draw(256, () => {});
  const write = () => {
    const ctx = map.image.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = '#efe6d2';
    ctx.font = '56px Stencil, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(name.toUpperCase(), 128, 128, 240);
    map.needsUpdate = true;
  };
  write();
  document.fonts?.load('56px Stencil').then(write, () => {});
  return new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
}

function makeHauler({ name, paint }, looks, kind) {
  const { white, dark, canvas, smoothWhite, blue, warm } = looks, b = new Builder(), group = new THREE.Group();
  const color = new THREE.MeshStandardMaterial({ map: white.map, color: paint, roughness: 0.75, metalness: 0.05 });
  color.crisp = true;
  // Forward is +z. A heavy frame, a cab with a friendly face, and the cargo.
  b.box(dark, 0, 0.95, 0, 2.1, 0.5, 11);
  for (const z of [-3.9, -1.9, 3.9]) for (const s of [-1, 1]) b.box(dark, s * 1.28, 1.35, z, 0.62, 0.16, 2);        // mudguards
  b.add(color, new THREE.BoxGeometry(2.9, 1.5, 2.5), 0, 2.05, 4.05);
  b.add(color, new THREE.CylinderGeometry(1.25, 1.62, 1.25, 4, 1).rotateY(Math.PI / 4), 0, 3.4, 3.75, { sx: 1.26, sz: 1.0 });
  b.add(dark, new THREE.BoxGeometry(2.36, 0.85, 0.08), 0, 3.36, 4.78, { rx: -0.2 });
  for (const s of [-1, 1]) {
    b.add(dark, new THREE.CylinderGeometry(0.5, 0.5, 0.2, 20), s * 0.72, 2.32, 5.32, { rx: Math.PI / 2 });
    b.add(blue, new THREE.CylinderGeometry(0.36, 0.36, 0.1, 20), s * 0.72, 2.32, 5.42, { rx: Math.PI / 2 });
    b.add(color, new THREE.BoxGeometry(1.1, 0.16, 0.36), s * 0.72, 2.86, 5.4, { rz: s * (kind === 2 ? 0.24 : -0.1) });     // eyebrows
    b.pipe(dark, [s * 1.2, 1.5, 2.45], [s * 1.2, 4.7, 2.45], 0.13);
    b.box(blue, s * 1.46, 1.75, 4, 0.04, 0.08, 1.9);
  }
  b.box(dark, 0, 1.42, 5.3, 1.5, 0.34, 0.16);
  for (let i = -2; i < 3; i++) b.box(warm, i * 0.27, 1.5, 5.39, 0.14, 0.18, 0.04);
  b.box(dark, 0, 0.8, 5.55, 2.8, 0.42, 0.4);
  b.pipe(dark, [0.9, 4, 3.2], [0.9, 5.6, 3], 0.03);
  b.add(blue, new THREE.SphereGeometry(0.11, 8, 6), 0.9, 5.65, 3);
  if (kind === 0) {                                   // Biscuit: two big containers
    for (const z of [0.2, -3.6]) {
      b.box(color, 0, 1.45, z, 2.8, 2.5, 3.6);
      for (let i = -3; i < 4; i++) for (const s of [-1, 1]) b.box(dark, s * 1.41, 1.6, z + i * 0.52, 0.05, 2.2, 0.1);
      b.box(white, 0, 3.95, z, 2.5, 0.1, 3.3);
    }
  } else if (kind === 1) {                            // Waffles: air tanks
    b.box(dark, 0, 1.45, -1.7, 2.8, 0.2, 7.5);
    for (const [x, y] of [[-0.72, 2.32], [0.72, 2.32], [0, 3.5]]) {
      b.add(smoothWhite, new THREE.CapsuleGeometry(0.68, 5.6, 6, 16), x, y, -1.7, { rx: Math.PI / 2 });
      for (const z of [-3.6, -1.7, 0.2]) b.add(color, new THREE.CylinderGeometry(0.71, 0.71, 0.24, 16), x, y, z, { rx: Math.PI / 2 });
    }
    for (const z of [-5, 1.6]) b.box(dark, 0, 1.6, z, 2.8, 1.5, 0.14);
    for (const s of [-1, 1]) b.box(color, s * 1.42, 1.45, -1.7, 0.06, 0.75, 7.4);
  } else {                                            // Gus: batteries under a cloth
    b.box(color, 0, 1.45, -1.7, 2.8, 1.0, 7.5);
    b.add(canvas, new THREE.CylinderGeometry(1.42, 1.42, 7.3, 14, 1, false, -Math.PI / 2, Math.PI), 0, 2.45, -1.7, { rx: -Math.PI / 2, sy: 0.95 });
    for (const z of [-4.6, -2.7, -0.7, 1.2]) b.add(dark, new THREE.TorusGeometry(1.45, 0.05, 5, 14, Math.PI), 0, 2.45, z, { sy: 0.97 });
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.box(blue, s * 1.42, 1.75, -4.6 + i * 1.15, 0.03, 0.4, 0.5);
  }
  for (const mesh of b.finish(group)) mesh.castShadow = false;       // shadows are only drawn once, so moving things use the soft one below
  const plate = namePlate(name);
  for (const s of [-1, 1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), plate);
    sign.position.set(s * 1.47, 2.1, 4.05);
    sign.rotation.y = s * Math.PI / 2;
    group.add(sign);
  }
  const axles = [-3.9, -1.9, 3.9].map((z) => {
    const w = new Builder();
    for (const s of [-1, 1]) {
      w.add(looks.rubber, new THREE.CylinderGeometry(WHEEL, WHEEL, 0.56, 18), s * 1.25, 0, 0, { rz: Math.PI / 2 });
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; w.add(looks.rubber, new THREE.BoxGeometry(0.6, 0.16, 0.2), s * 1.25, Math.cos(a) * WHEEL, Math.sin(a) * WHEEL, { rx: a }); }
      w.add(color, new THREE.CylinderGeometry(0.36, 0.36, 0.6, 6), s * 1.26, 0, 0, { rz: Math.PI / 2 });
    }
    const axle = new THREE.Group();
    for (const mesh of w.finish(axle)) mesh.castShadow = false;
    axle.position.set(0, WHEEL, z);
    group.add(axle);
    return axle;
  });
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 13.5).rotateX(-Math.PI / 2), looks.shade);
  shade.position.y = 0.1;
  group.add(shade);
  return { name, group, axles, center: new THREE.Vector3(), box: { min: {}, max: {}, friend: 'convoy' } };
}

function softShade() {
  const map = draw(64, (ctx, s) => {
    const fade = ctx.createRadialGradient(s / 2, s / 2, s * 0.12, s / 2, s / 2, s / 2);
    fade.addColorStop(0, 'rgba(0,0,0,0.75)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fade; ctx.fillRect(0, 0, s, s);
  });
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
}

export class Convoy {
  constructor(scene, looks, groundAt, solids) {
    this.groundAt = groundAt;
    this.on = { honk() {}, smoke() {} };
    const own = { ...looks, blue: glow(0.5, 2, 5), rubber: new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.95 }), shade: softShade() };
    this.list = HAULERS.map((def, i) => makeHauler(def, own, i));
    for (const { group, box } of this.list) { scene.add(group); solids.push(box); }
    this.time = this.smoke = 0;
    this.place(400);
  }

  get middle() { return this.list[1].center; }
  get rolling() { return this.speed > 0.1; }

  // Puts the first one at x, standing still and repaired
  place(x) {
    Object.assign(this, { x, goal: x, top: 0, speed: 0, health: 100 });
    this.settle(0);
  }
  drive(goal, top) { this.goal = goal; this.top = top; }
  hurt(damage) { this.health = Math.max(0, this.health - damage); }

  update(dt) {
    this.time += dt;
    // Rolls to a stop just before the goal
    const left = this.x - this.goal, want = left > 0.05 ? Math.min(this.top, 0.3 + left * 0.45) : 0;
    this.speed += Math.max(-4 * dt, Math.min(2 * dt, want - this.speed));
    if (left <= 0.05) this.speed = 0;
    this.x -= this.speed * dt;
    this.settle(this.speed * dt);
    this.smoke -= dt;
    if (this.health < 60 && this.smoke <= 0) {        // the more damage, the more of them smoke
      this.smoke = 0.25;
      const hurt = this.list.slice(this.health < 20 ? 0 : this.health < 40 ? 1 : 2);
      for (const { center } of hurt) this.on.smoke(center);
    }
  }

  height(x) { return x < BRIDGE.near && x > BRIDGE.near - BRIDGE.long ? DECK : this.groundAt(x, roadZ(x)); }

  settle(moved) {
    this.list.forEach((hauler, i) => {
      const { group, axles, center, box } = hauler, x = this.x + i * GAP, z = roadZ(x);
      const front = [x - 3.9, this.height(x - 3.9), roadZ(x - 3.9)], rear = [x + 2.9, this.height(x + 2.9), roadZ(x + 2.9)];
      const shake = this.rolling ? 1 : 0.12, t = this.time * 9 + i * 2;
      group.position.set(x, (front[1] + rear[1]) / 2 + Math.sin(t) * 0.025 * shake, z);
      group.rotation.set(Math.atan2(rear[1] - front[1], 6.8) + Math.sin(t * 0.7) * 0.006 * shake, Math.atan2(front[0] - rear[0], front[2] - rear[2]), Math.sin(t * 0.83 + 1) * 0.011 * shake, 'YXZ');
      for (const axle of axles) axle.rotation.x += moved / WHEEL;
      center.set(x, group.position.y + 2.3, z);
      Object.assign(box.min, { x: x - 5.6, y: center.y - 2.4, z: z - 1.8 });
      Object.assign(box.max, { x: x + 5.6, y: center.y + 1.9, z: z + 1.8 });
    });
  }
}
