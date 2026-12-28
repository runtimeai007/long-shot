// Needle Mountain: the camp, the relay yard with its gate, the ledge, the walkers' camp and the radio tower.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { buildingLooks, copies, CRATE_FILE, crateLook, glow, lightPools, longCase } from './pieces.js';
import { makeRandom } from './noise.js';
import { CAMP, CASE, GATE, PANEL, PATH, PLUG, POSTS, ROCKS, TOWER, nearest } from '../data/mountain.js';

const PI = Math.PI;
const model = (name) => `assets/mission3/${name}.glb`;
const TOWER_HIGH = 24.5;

export function makeMountain(scene, groundAt) {
  const b = new Builder(), looks = buildingLooks(), { white, dark, orangePaint, canvas, blue, warm, orange, blink } = looks, random = makeRandom(12);
  const pools = [], fires = [];
  const put = (name, spots, look) => copies(scene, model(name), spots, look);
  const lamp = (x, z) => {
    const y = groundAt(x, z);
    b.pipe(dark, [x, y - 0.4, z], [x, y + 2.7, z], 0.05, 6);
    b.box(dark, x, y + 2.7, z, 0.34, 0.08, 0.34);
    b.box(warm, x, y + 2.42, z, 0.18, 0.26, 0.18);
    pools.push([x, y + 0.07, z, 8]);
  };
  const block = (x, z, wide, deep, tall = 1.25) => {
    const y = Math.min(groundAt(x - wide / 2, z), groundAt(x + wide / 2, z), groundAt(x, z - deep / 2), groundAt(x, z + deep / 2)) - 0.1;
    b.box(white, x, y, z, wide, tall, deep); b.box(dark, x, y + tall, z, wide + 0.1, 0.08, deep + 0.1);
    b.solidBox(x, y, z, wide, tall + 0.08, deep);
  };
  const tent = (x, z, turn, long = 4.4) => {
    const y = groundAt(x, z), s = Math.sin(turn), c = Math.cos(turn);
    const shape = new THREE.CylinderGeometry(2.5, 2.5, long, 3, 1, false, PI / 2).rotateZ(PI / 2).rotateY(turn);
    b.add(canvas, shape, x, y + 1, z);
    const w = Math.abs(c) * long + Math.abs(s) * 3.4, d = Math.abs(s) * long + Math.abs(c) * 3.4;
    b.solidBox(x, y - 0.5, z, w, 2.9, d);
  };
  const tank = (x, z, r = 1, tall = 2.6) => {
    const y = groundAt(x, z) - 0.2;
    b.add(white, new THREE.CylinderGeometry(r, r, tall, 18), x, y + tall / 2, z); b.add(dark, new THREE.SphereGeometry(r, 18, 8, 0, PI * 2, 0, PI / 2).scale(1, 0.35, 1), x, y + tall, z);
    b.add(orange, new THREE.CylinderGeometry(r * 1.015, r * 1.015, 0.07, 18), x, y + tall * 0.7, z);
    b.solidRound(x, y, z, r, tall + 0.2);
  };

  // ---------- Along the path ----------
  // Lamps on the mountain side of the path, but none inside the guarded places
  for (let i = 0; i < PATH.length - 1; i++) {
    const [ax, az, , ar] = PATH[i], [bx, bz, , br] = PATH[i + 1], long = Math.hypot(bx - ax, bz - az), side = i < PATH.length / 2 ? 1 : -1;
    for (let t = 0.5; t < 0.9; t += 0.45) {
      const wide = ar + (br - ar) * t;
      if (wide > 11 || long < 25 || (i > 9 && i < 13)) continue;     // the ridge is dark
      lamp(ax + (bx - ax) * t + ((bz - az) / long) * (wide + 0.4) * side, az + (bz - az) * t - ((bx - ax) / long) * (wide + 0.4) * side);
    }
  }
  // Big rocks to hide behind, and smaller ones and dead trees at the sides
  const high = (x, z, r) => Math.min(...[[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([dx, dz]) => groundAt(x + dx, z + dz)));
  put('rock-large', ROCKS.map(([x, z, size, turn]) => {
    const y = high(x, z, size), s = Math.abs(Math.sin(turn)), c = Math.abs(Math.cos(turn));
    b.solidBox(x, y - 0.5, z, size * (2.35 * c + 1.7 * s), size * 1.98 + 0.5, size * (2.35 * s + 1.7 * c));
    return [x, y - 0.06, z, size, turn];
  }));
  const medium = [], small = [], tall = [], short = [];
  for (let i = 0; i < 150; i++) {
    const k = Math.floor(random() * (PATH.length - 1)), t = random(), [ax, az, , ar] = PATH[k], [bx, bz, , br] = PATH[k + 1], angle = random() * PI * 2, wide = ar + (br - ar) * t;
    const away = wide * (0.95 + random() * 0.3) + 0.8, x = ax + (bx - ax) * t + Math.cos(angle) * away, z = az + (bz - az) * t + Math.sin(angle) * away, n = nearest(x, z), over = n.off - n.wide;
    if (over < 0.5 || over > 6 || (x > 50 && z < 6)) continue;
    const spot = [x, groundAt(x, z) - 0.05, z, 0.8 + random() * 0.7, random() * PI * 2];
    if (i % 5 === 0 && over < 3.4) (i % 2 ? tall : short).push(spot); else (i % 3 ? small : medium).push(spot);
  }
  for (const [name, spots] of [['rock-medium', medium], ['rock-small', small], ['dead-tree-tall', tall], ['dead-tree-short', short]]) if (spots.length) put(name, spots);

  // The camp at the bottom
  tent(CAMP.x - 3.4, CAMP.z + 3.6, 0.5);
  { const x = CAMP.x - 5.6, z = CAMP.z - 0.6, y = groundAt(x, z); b.pipe(dark, [x, y, z], [x, y + 5.5, z], 0.05); b.box(orangePaint, x + 0.72, y + 4.6, z, 1.4, 0.8, 0.04); }
  lamp(CAMP.x + 1.6, CAMP.z + 6.4);

  // ---------- The relay ----------
  // Fences stop Wren, but not bullets or eyes.
  const sections = [], ends = [];
  const fence = (x, z, count, along) => {                // along: 'x' or 'z', which way it runs
    const turn = along === 'x' ? 0 : -PI / 2;
    for (let i = 0; i < count; i++) sections.push([along === 'x' ? x + i * 3 : x, 0, along === 'x' ? z : z + i * 3, 1, turn]);
    const ex = along === 'x' ? x + count * 3 : x, ez = along === 'x' ? z : z + count * 3;
    ends.push([ex, 0, ez, 1, turn]);
    const y = Math.min(groundAt(x, z), groundAt(ex, ez)) - 0.6;
    b.solidBox((x + ex) / 2, y, (z + ez) / 2, Math.max(0.3, ex - x), 3.4, Math.max(0.3, ez - z));
    b.solids.at(-1).soft = true;
  };
  fence(84, 67, 3, 'x'); fence(97, 67, 4, 'x'); fence(84, 46, 2, 'z'); fence(84, 58, 3, 'z');
  const ground = (spots) => spots.map(([x, , z, size, turn]) => [x, groundAt(x, z) - 0.05, z, size, turn]);
  put('fence', ground(sections)); put('fence-post', ground(ends));
  const hut = (x, z, turn) => {
    const y = high(x, z, 1.5);
    b.solidBox(x, y - 0.5, z, 3.1, 3.4, 3.1);
    pools.push([x + Math.sin(turn) * 2.4, y + 0.12, z + Math.cos(turn) * 2.4, 5]);
    return [x, y, z, 1, turn];
  };
  put('guard-hut', [hut(105.5, 57, -PI / 2), hut(-68.5, -52, 0.6)]);
  const panel = ({ x, z }) => { const y = groundAt(x, z); b.solidBox(x, y - 0.3, z, 1.3, 1.75, 0.75); pools.push([x, y + 0.08, z + 1, 4]); return [x, y - 0.03, z, 1, 0]; };
  put('control-panel', [panel(PANEL), panel(PLUG)]);
  tank(103, 48.6); tank(105.4, 50, 1, 2.2);

  // The gate: a wall of old hull plates with a door that slides up
  const gy = groundAt(GATE.x, GATE.z) - 0.3, half = 2.6;
  for (const s of [-1, 1]) {
    b.box(white, GATE.x + s * (half + 3), gy - 1, GATE.z, 6, 5.4, 0.7); b.box(dark, GATE.x + s * (half + 3), gy + 4.4, GATE.z, 6.2, 0.2, 0.9);
    b.box(dark, GATE.x + s * (half + 0.2), gy - 1, GATE.z, 0.6, 7.2, 1.1); b.box(warm, GATE.x + s * (half + 0.2), gy + 3.6, GATE.z + 0.57, 0.16, 0.7, 0.05);
    b.solidBox(GATE.x + s * (half + 3), gy - 1, GATE.z, 6.2, 5.6, 0.9);
  }
  b.box(dark, GATE.x, gy + 5.6, GATE.z, half * 2 + 1.2, 0.6, 1.1);
  const door = new THREE.Group(), d = new Builder(), light = glow(5, 0.5, 0.15);
  d.box(orangePaint, 0, 0, 0, half * 2, 3.3, 0.3);
  for (const x of [-1.7, 0, 1.7]) d.box(dark, x, 0, 0, 0.24, 3.3, 0.42);
  d.box(light, 0, 2.5, 0.22, 1.2, 0.12, 0.06); d.box(light, 0, 2.5, -0.22, 1.2, 0.12, 0.06);
  d.finish(door);
  scene.add(door);
  b.solidBox(GATE.x, gy, GATE.z, half * 2, 3.3, 0.5);
  const doorway = b.solids.at(-1), shut = { min: doorway.min.y, max: doorway.max.y };

  // ---------- The ledge ----------
  const lid = longCase(scene, b, looks, CASE.x, groundAt(CASE.x, CASE.z), CASE.z);
  lamp(97.4, -1.4);
  // A mast with a red light at each lookout, so the player knows where to look
  for (const [x, z, y] of POSTS) {
    b.pipe(dark, [x + 5, y - 2, z - 3], [x + 5, y + 7, z - 3], 0.09, 6); b.add(blink, new THREE.SphereGeometry(0.22, 8, 6), x + 5, y + 7.2, z - 3);
    b.box(dark, x + 4.4, y - 0.4, z - 3.4, 1.6, 1.4, 1.2);
  }

  // ---------- The walkers' camp ----------
  tent(-47, -56.5, 0.35, 5); tent(-72.5, -37.5, 1.1, 5);
  for (const [x, z] of [[-56, -30], [-61.5, -44], [-49, -40]]) {     // where they charge
    const y = groundAt(x, z);
    b.add(dark, new THREE.CylinderGeometry(1.5, 1.6, 0.18, 20), x, y + 0.02, z); b.add(orange, new THREE.TorusGeometry(1.2, 0.04, 6, 28).rotateX(PI / 2), x, y + 0.12, z);
    b.pipe(dark, [x + 1.7, y - 0.3, z], [x + 1.7, y + 2.8, z], 0.12, 8); b.box(orange, x + 1.55, y + 2.1, z, 0.06, 0.5, 0.16);
    fires.push([x, y + 0.14, z, 6]);
  }
  tank(-43.5, -48.5); tank(-45.8, -49.6, 1, 2.2); tank(-55, -58, 1.1);

  // ---------- The top ----------
  const ty = groundAt(TOWER.x, TOWER.z);
  put('radio-tower', [[TOWER.x, ty - 0.1, TOWER.z, 1, 0]]);
  b.solidBox(TOWER.x, ty - 1, TOWER.z, 4, 6, 4);
  b.solids.at(-1).friend = 'tower';                  // robots shoot at it
  block(-72, -86.5, 3.4, 0.6); block(-84.5, -87.5, 3.4, 0.6); block(-66.5, -98, 0.6, 3.4); block(-89.5, -100, 0.6, 3.2); block(-76, -110, 3.4, 0.6);
  lamp(-86, -84.6); lamp(-64.2, -91);
  // Rings that light up one after another while the message goes out, and waves at the end
  const rings = [3.2, 6.6, 10, 13.4, 16.8, 20.2, 23].map((y) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.5 - y * 0.062, 0.07, 6, 28).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    ring.position.set(TOWER.x, ty + y, TOWER.z);
    ring.visible = false;
    scene.add(ring);
    return ring;
  });
  const waves = [0, 1, 2].map(() => {
    const wave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 60).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2, 5), transparent: true, depthWrite: false }));
    wave.position.set(TOWER.x, ty + TOWER_HIGH, TOWER.z);
    wave.visible = false;
    scene.add(wave);
    return wave;
  });

  // Low crates everywhere, to hide behind while crouching
  const boxes = [[-99, 95, 1.3, 0.3], [-31, 100.6, 1.3, 0.8], [-18.5, 97, 1.35, 0.2], [70, 80, 1.3, 0.5], [77.5, 64, 1.35, 0.1], [79, 65.4, 1.3, 1], [90, 57, 1.35, 0.6], [91.4, 56, 1.3, 0.1], [92, 74, 1.35, 1.2],
    [-37.6, -31, 1.3, 0.4], [-46.5, -33.5, 1.35, 1], [-55.5, -37, 1.35, 0.2], [-57, -36, 1.3, 0.9], [-64.5, -58, 1.35, 0.5], [-73.5, -92.5, 1.35, 0.2], [-74.8, -91.4, 1.3, 1.1], [-84, -94, 1.35, 0.7], [84.6, 1, 1.3, 0.3]];
  copies(scene, CRATE_FILE, boxes.map(([x, z, size, turn]) => {
    const y = high(x, z, 0.5);
    b.solidBox(x, y, z, size, size, size);
    return [x, y + size * 0.49, z, size / 0.415, turn];
  }), crateLook);

  b.finish(scene);
  lightPools(scene, pools, [0.62, 0.3, 0.1]);
  lightPools(scene, fires, [0.8, 0.2, 0.04]);

  let time = 0, open = 0, opened = 0, caseOpen = 0, signal = 0, sent = -1;
  const place = {
    solids: b.solids,
    // 1 is open. The door slides up, and only then Wren can pass.
    setGate(share) { open = share; },
    setCrate(share) { caseOpen = share; },
    beaconAt: new THREE.Vector3(TOWER.x, ty + 3.4, TOWER.z),
    // How far the message is: 0 to 1. done: it was sent
    setBeacon(share, done = false) { signal = share; sent = done ? 0 : -1; },
    // gate, crate: 1 is open
    reset({ gate = 0, crate = 0 } = {}) {
      open = opened = gate;
      caseOpen = crate;
      place.setBeacon(0);
      place.move(0);
    },
    // Things that move while playing
    move(dt) {
      opened += Math.max(-dt * 0.5, Math.min(dt * 0.5, open - opened));
      door.position.set(GATE.x, gy + opened * 3, GATE.z);
      const free = opened > 0.7;
      doorway.min.y = free ? -999 : shut.min;
      doorway.max.y = free ? -998 : shut.max;
      light.color.setRGB(...(open ? [0.4, 4, 1] : [5, 0.5, 0.15]));
      lid.rotation.x += (-caseOpen * 1.9 - lid.rotation.x) * (1 - Math.exp(-dt * 7));
    },
    update(dt) {
      time += dt;
      blink.color.setRGB(6, 0.5, 0.25).multiplyScalar(time % 1.8 < 0.9 ? 1 : 0.08);
      rings.forEach((ring, i) => {
        const on = signal * rings.length > i + 0.01;
        ring.visible = on;
        if (on) ring.material.color.setRGB(0.4, 1.7, 4.4).multiplyScalar(0.65 + 0.45 * Math.sin(time * 6 - i * 0.9));
      });
      if (sent >= 0) sent += dt;
      waves.forEach((wave, i) => {
        const t = sent < 0 ? 0 : ((sent + i * 0.7) % 2.1) / 2.1;
        wave.visible = sent >= 0;
        wave.scale.setScalar(2 + t * 90);
        wave.material.opacity = (1 - t) ** 2;
      });
    },
  };
  place.reset();
  return place;
}
