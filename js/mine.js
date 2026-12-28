// The desert mine of Mission 4: the road with everything along it, the broken bridge, the yard with its pumps,
// Pip and the others, the storm and the buggy.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { buildingLooks, copies, CRANE_FILE, CRATE_FILE, crateLook, glow, lightPools, longCase } from './pieces.js';
import { loadParts, repaint } from './parts.js';
import { makeRandom } from './noise.js';
import { rockShape } from './scenery.js';
import { makeStorm } from './storm.js';
import { Buggy } from './buggy.js';
import { Wrecks } from './wrecks.js';
import { AMMO, CASE, EDGE, FRIENDS, GAP, OBSTACLES, PARK, PUMPS, RACE, TUNNEL, VALVES, YARD, roadTurn, roadZ } from '../data/mine.js';

const PI = Math.PI;
const model = (name) => `assets/mission4/${name}.glb`;
const PIECE = 300;                                    // meters of road that are drawn or skipped together

// A valve on the far pipe. Shoot it and the steam comes out. It is one of the 'locks' that a mission can ask for.
class Valve {
  constructor(scene, at, looks) {
    Object.assign(this, { kind: 'lock', label: 'Valve', center: at, sensor: at, radius: 0.62, dead: false, time: Math.random() * 5 });
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 12), glow(6, 0.6, 0.12));
    this.lamp.position.copy(at);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.1, 8, 24), looks.dark);
    ring.position.copy(at);
    scene.add(this.lamp, ring);
  }
  reset(dead) { this.dead = dead; }
  crossing(a, b, ball) { return this.dead ? null : ball(a, b, this.center, this.radius); }
  takeHit() { this.dead = true; return true; }
  update(dt) { this.time += dt; const { color } = this.lamp.material; if (this.dead) color.setRGB(0.15, 1.6, 0.4); else color.setRGB(8, 0.8, 0.15).multiplyScalar(0.65 + 0.35 * Math.sin(this.time * 5)); }
}

export function makeMine(scene, groundAt, look, clouds) {
  const b = new Builder(), looks = buildingLooks(), { white, dark, orangePaint, blue, warm, orange, blink } = looks, random = makeRandom(41);
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4527, roughness: 0.95 }), rust = new THREE.MeshStandardMaterial({ map: dark.map, color: 0xa4552e, roughness: 0.9, metalness: 0.1 });
  rust.crisp = true;
  // Everything in the yard sits in one group, and the road is built in pieces. What is far away is not drawn.
  const yard = new THREE.Group(), pools = [], put = (name, spots, to = yard) => copies(to, model(name), spots);
  scene.add(yard);
  const pieces = Array.from({ length: Math.ceil((RACE.from + 60 - 200) / PIECE) }, (_, i) => ({ builder: new Builder(), group: new THREE.Group(), middle: 200 + (i + 0.5) * PIECE }));
  const pieceAt = (x) => pieces[Math.max(0, Math.min(pieces.length - 1, Math.floor((x - 200) / PIECE)))];
  const at = (x, z, size = 1, turn = 0, up = 0) => [x, groundAt(x, z) + up, z, size, turn];

  // ---------- Along the road ----------
  const stone = rockShape(1, 3), rockLook = new THREE.MeshStandardMaterial({ color: new THREE.Color(...look.boulder).multiplyScalar(0.3), roughness: 1, flatShading: true });
  const onRoad = (x, side) => { const turn = roadTurn(x); return [x - Math.sin(turn) * side, roadZ(x) + Math.cos(turn) * side]; };
  for (let from = 200; from < RACE.from + 60; from += PIECE) {
    const p = pieceAt(from).builder, to = Math.min(from + PIECE, RACE.from + 60);
    // Posts with reflectors on both sides, which also show the way in the storm
    for (let x = from; x < to; x += 25) for (const s of [-1, 1]) {
      const [px, pz] = onRoad(x, s * 9.2), y = groundAt(px, pz);
      p.box(dark, px, y - 0.3, pz, 0.12, 1.5, 0.12);
      p.box(s > 0 ? orange : blue, px, y + 1, pz, 0.15, 0.24, 0.15);
    }
    // Old poles with cables
    let last = null;
    for (let x = from; x <= to; x += 50) {
      const [px, pz] = onRoad(x, 17), y = groundAt(px, pz), top = y + 8.4;
      if (x < to) { p.pipe(wood, [px, y - 1, pz], [px, top, pz], 0.14, 6); p.box(wood, px, top - 0.9, pz, 0.16, 0.16, 2.4); }
      if (last) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
        const spot = (t) => [last[0] + (px - last[0]) * t, last[1] + (top - 0.7 - last[1]) * t - 5.2 * t * (1 - t), last[2] + (pz - last[2]) * t + s];
        p.pipe(dark, spot(i / 4), spot((i + 1) / 4), 0.025, 3);
      }
      last = [px, top - 0.7, pz];
    }
    // Loose stones beside the road make the speed easy to feel
    for (let i = 0; i < 46; i++) {
      const x = from + random() * (to - from), side = (random() < 0.5 ? -1 : 1) * (7.5 + random() ** 1.5 * 26), size = 0.12 + random() ** 3 * (Math.abs(side) > 14 ? 1.7 : 0.55), [px, pz] = onRoad(x, side);
      p.add(rockLook, stone, px, groundAt(px, pz) + size * 0.2, pz, { ry: random() * 7, sx: size * (0.8 + random() * 0.6), sy: size * (0.6 + random() * 0.5), sz: size });
    }
  }
  // Old machines beside the road, to look at while driving by
  const tank = (x, side, r, tall) => { const p = pieceAt(x).builder, [px, pz] = onRoad(x, side), y = groundAt(px, pz) - 0.6; p.add(white, new THREE.CylinderGeometry(r, r, tall, 20), px, y + tall / 2, pz); p.add(rust, new THREE.ConeGeometry(r * 1.03, tall * 0.18, 20), px, y + tall * 1.09, pz); p.add(orange, new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.14, 20), px, y + tall * 0.76, pz); };
  for (const [x, side, r, tall] of [[2840, -34, 4, 9], [2828, -42, 3, 12], [2050, 36, 5, 10], [1470, -36, 4, 13], [1455, -44, 3.4, 9], [700, 38, 5, 11], [560, -35, 3.4, 12]]) tank(x, side, r, tall);
  // Pipes cross over the road like gates
  for (const x of [2690, 1990, 1290, 610]) {
    const p = pieceAt(x).builder, [ax, az] = onRoad(x, -13), [bx, bz] = onRoad(x, 13), y = Math.max(groundAt(ax, az), groundAt(bx, bz)) + 7.5;
    for (const [px, pz] of [[ax, az], [bx, bz]]) { const low = groundAt(px, pz); p.box(dark, px, low - 1, pz, 0.9, y - low + 1.4, 0.9); p.box(orangePaint, px, y - 1.6, pz, 1.1, 0.5, 1.1); }
    p.pipe(rust, [ax, y, az], [bx, y, bz], 0.55, 12); p.pipe(dark, [ax, y + 0.95, az], [bx, y + 0.95, bz], 0.2, 8);
    p.pipe(orange, [ax + (bx - ax) * 0.44, y - 0.62, az + (bz - az) * 0.44], [ax + (bx - ax) * 0.56, y - 0.62, az + (bz - az) * 0.56], 0.07, 6);
  }
  // Cranes along the road, each on its own, so the far ones are not drawn
  const cranes = [[2380, 95, 4.4, 1], [1640, -84, 4.8, 2.6], [980, 110, 4.6, 0.3], [330, -70, 4.2, 4]].map(([x, z, size, turn]) => {
    const group = new THREE.Group(); scene.add(group);
    copies(group, CRANE_FILE, [[x, groundAt(x, z + roadZ(x)) - 1, z + roadZ(x), size, turn]]);
    return { group, x };
  });

  // Things in the way of the buggy: { x, z, r, kind }
  const bumps = [], barrels = [], big = rockShape(2, 5), carts = [];
  for (const [x, side, kind, size = 1] of OBSTACLES) {
    const [px, pz] = onRoad(x, side), y = groundAt(px, pz);
    if (kind === 'rock') { pieceAt(x).builder.add(rockLook, big, px, y + size * 0.25, pz, { ry: x, sx: size, sy: size * 0.85, sz: size }); bumps.push({ x: px, z: pz, r: size * 0.95, kind }); }
    else if (kind === 'cart') { carts.push([px, y + 0.42, pz, 1.25, x]); bumps.push({ x: px, z: pz, r: 1.05, kind }); }
    else for (const [dx, dz] of [[0, 0], [0.75, 0.3], [0.2, -0.75], [-0.6, 0.5]]) barrels.push({ x: px + dx, z: pz + dz, y: groundAt(px + dx, pz + dz), r: 0.42, kind: 'barrel', blue: barrels.length % 3 === 1 });
  }
  put('mine-cart', carts, scene);
  bumps.push(...barrels);
  for (const { builder, group } of pieces) { for (const mesh of builder.finish(group)) mesh.castShadow = false; scene.add(group); }

  // ---------- The gap ----------
  for (const [edge, s] of [[GAP.to, 1], [GAP.from, -1]]) {
    const y = groundAt(edge + s * 3, 0);
    for (const z of [-7.4, 7.4]) {
      b.box(dark, edge + s * 4, y - 3, z, 1.3, 7.2, 1.3); b.box(blink, edge + s * 4, y + 4.2, z, 0.5, 0.5, 0.5); b.box(orangePaint, edge + s * 4, y + 2.6, z, 1.42, 0.7, 1.42);
      b.pipe(dark, [edge + s * 4, y + 3.8, z], [edge - s * 3.4, y + 1.2, z * 0.96], 0.12, 6);
    }
    // What is left of the deck, bent down into the gap
    b.add(rust, new THREE.BoxGeometry(5.5, 0.35, 9), edge - s * 1.6, y - 1.9, 0, { rz: s * 0.75 });
    // Boards with arrows on the ramp
    for (let i = 0; i < 4; i++) { const x = edge + s * (7 + i * 5), h = groundAt(x, 0); b.add(s > 0 ? orange : blue, new THREE.BoxGeometry(0.5, 0.04, 3.4), x, h + 0.05, 0, { rz: Math.atan((groundAt(x + 1, 0) - groundAt(x - 1, 0)) / 2) }); }
  }

  // ---------- The yard ----------
  const lamp = (x, z) => { const y = groundAt(x, z); b.pipe(dark, [x, y - 0.4, z], [x, y + 3.4, z], 0.07, 6); b.box(dark, x, y + 3.4, z, 0.5, 0.1, 0.5); b.box(warm, x, y + 3.06, z, 0.26, 0.3, 0.26); b.solidBox(x, y, z, 0.3, 3, 0.3); pools.push([x, y + 0.07, z, 10]); };
  const block = (x, z, wide, deep, tall = 1.25, paint = white) => { const y = groundAt(x, z) - 0.2; b.box(paint, x, y, z, wide, tall + 0.1, deep); b.box(dark, x, y + tall + 0.1, z, wide + 0.1, 0.08, deep + 0.1); b.solidBox(x, y, z, wide, tall + 0.18, deep); };
  const shed = (x, z, wide, deep, door) => {                // door: 1 opens to +z, -1 to -z
    const y = groundAt(x, z) - 0.2, tall = 3;
    b.box(rust, x, y, z, wide, tall, deep); b.add(dark, new THREE.CylinderGeometry(deep * 0.62, deep * 0.62, wide + 0.6, 3, 1).rotateZ(PI / 2), x, y + tall + 0.2, z, { sy: 0.42 });
    b.box(dark, x, y, z + door * (deep / 2 + 0.02), 1.5, 2.3, 0.1); b.box(warm, x, y + 2.5, z + door * (deep / 2 + 0.06), 0.9, 0.12, 0.08);
    for (const s of [-1, 1]) b.box(warm, x + s * wide * 0.32, y + 1.4, z + door * (deep / 2 + 0.03), 0.9, 0.6, 0.05);
    b.solidBox(x, y, z, wide, tall + 1.6, deep); pools.push([x, y + 0.26, z + door * (deep / 2 + 1.6), 6]);
  };
  shed(-18, -40, 9, 5, 1); shed(-90, -52, 8, 5, 1); shed(-30, 52, 10, 5, -1);
  tankAt(14, 44, 3.4, 8); tankAt(23, 47, 2.6, 6.4); tankAt(-104, 34, 2.8, 7);
  function tankAt(x, z, r, tall) { const y = groundAt(x, z) - 0.3; b.add(white, new THREE.CylinderGeometry(r, r, tall, 22), x, y + tall / 2, z); b.add(rust, new THREE.ConeGeometry(r * 1.03, 1.4, 22), x, y + tall + 0.7, z); for (const h of [0.15, 0.55, 0.9]) b.add(dark, new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.25, 22), x, y + tall * h, z); b.add(orange, new THREE.CylinderGeometry(r * 1.025, r * 1.025, 0.1, 22), x, y + tall * 0.75, z); b.solidRound(x, y, z, r, tall + 1); }
  // The winding tower over the old shaft, high enough to find the way back in the storm
  const [tx, tz] = [-78, -20], ty = groundAt(tx, tz);
  for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { b.pipe(wood, [tx + dx, ty - 0.5, tz + dz], [tx + dx * 0.4, ty + 17, tz + dz * 0.4], 0.24, 6); b.solidBox(tx + dx, ty, tz + dz, 0.6, 3, 0.6); }
  for (const h of [4, 8.5, 13]) { const w = 3 * (1 - (h / 17) * 0.6); for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { b.pipe(wood, [tx + ax * w, ty + h, tz + az * w], [tx + bx * w, ty + h, tz + bz * w], 0.12, 5); b.pipe(dark, [tx + ax * w, ty + h - 3.6, tz + az * w], [tx + bx * w, ty + h, tz + bz * w], 0.05, 4); } }
  b.box(rust, tx, ty + 17, tz, 3.4, 0.4, 3.4); b.box(blink, tx, ty + 20.2, tz, 0.5, 0.5, 0.5); b.box(dark, tx, ty - 0.2, tz, 3.6, 0.9, 3.6); b.solidBox(tx, ty, tz, 3.6, 0.9, 3.6);
  const wheel = new THREE.Group(), w = new Builder();
  w.add(rust, new THREE.TorusGeometry(1.6, 0.12, 8, 26), 0, 0, 0); for (let i = 0; i < 4; i++) w.pipe(dark, [Math.cos(i * PI / 4) * 1.6, Math.sin(i * PI / 4) * 1.6, 0], [-Math.cos(i * PI / 4) * 1.6, -Math.sin(i * PI / 4) * 1.6, 0], 0.05, 5);
  w.finish(wheel); wheel.position.set(tx, ty + 18.8, tz); yard.add(wheel);
  // Walls and boxes to hide behind
  for (const [x, z, wide, deep] of [[10, -8, 0.7, 4], [2, 14, 4, 0.7], [-20, -8, 0.7, 4.4], [-30, 30, 4, 0.7], [-46, 6, 0.7, 4.4], [-40, -32, 4.4, 0.7], [-54, -38, 0.7, 3.6], [-66, 28, 4.4, 0.7], [-74, 10, 0.7, 4], [-70, 50, 0.7, 3.6], [-94, -12, 0.7, 4], [-60, -26, 3.6, 0.7]]) block(x, z, wide, deep);
  for (const [x, z] of [[20, -10], [4, 24], [-26, -18], [-38, 14], [-60, 2], [-52, 32], [-84, -34], [-98, 14], [-36, -54], [-74, 56]]) lamp(x, z);
  // A fence with holes in it around the yard
  for (let x = -100; x < 40; x += 4) for (const z of [YARD.top - 2.4, YARD.bottom + 2.4]) { if (random() < 0.28) continue; const y = groundAt(x, z); b.pipe(wood, [x, y - 0.3, z], [x + random() * 0.2, y + 1.3, z], 0.09, 5); if (random() < 0.8) b.pipe(dark, [x, y + 1, z], [x + 4, groundAt(x + 4, z) + 0.9 + random() * 0.2, z], 0.025, 3); }
  put('tunnel', [at(TUNNEL.x - 2.4, TUNNEL.z, 1.15, PI / 2)]);
  b.solidBox(TUNNEL.x - 2.6, 0, TUNNEL.z - 3.8, 6, 6, 4.4); b.solidBox(TUNNEL.x - 2.6, 0, TUNNEL.z + 3.8, 6, 6, 4.4);
  pools.push([TUNNEL.x + 3.4, groundAt(TUNNEL.x + 3, TUNNEL.z) + 0.08, TUNNEL.z, 11]);
  put('rails', Array.from({ length: 17 }, (_, i) => at(TUNNEL.x + 2 + i * 3, TUNNEL.z, 1, PI / 2, 0.05)));
  const cartSpots = [[-96, 4, 0], [-71, 4, 0], [-17, 34.5, 0.6], [-32, 22, 1.8]];
  put('mine-cart', cartSpots.map(([x, z, turn]) => at(x, z, 1.1, turn + PI / 2, x < -60 ? 0.2 : 0)));
  for (const [x, z] of cartSpots) b.solidBox(x, groundAt(x, z), z, 1.9, 1.4, 1.4);
  put('roof-support', [[-62, 4], [-50, 4]].map(([x, z]) => at(x, z, 1.1, PI / 2)));
  const sleepers = [[-24, 38, 0.2], [-23.4, 38.6, 0.5], [-80, 34, 1.4], [8, -38, 0.1], [8.4, -37.2, 0.3], [-52, -56, 0.9]]; put('beam', sleepers.map(([x, z, turn]) => at(x, z, 1, turn)));
  const lights = [[-40, -40.5, 0.4], [-66, 39, 2.7], [-106, 10, 1.9], [0, -22, 3.6]]; put('work-light', lights.map(([x, z, turn]) => at(x, z, 1.15, turn))); for (const [x, z] of lights) pools.push([x, groundAt(x, z) + 0.08, z, 9]);
  put('lantern', [[-12, 31.4], [-57, -13.6], [-87, 36.6], [-108, 1.4], [-108, 6.8], [2, -26]].map(([x, z]) => at(x, z, 1.1)));
  const rows = [[6, 38], [7, 38.4], [6.6, 39.2], [-12, -44], [-10.8, -44.6], [-88, 40.4], [-86.8, 41], [-87.4, 42], [-100, -20], [-99, -21], [-48, 20], [-64, -14], [-63, -15]];
  put('barrel-blue', rows.filter((_, i) => i % 2).map(([x, z]) => at(x, z))); put('barrel-rust', rows.filter((_, i) => !(i % 2)).map(([x, z]) => at(x, z)));
  for (const [x, z] of rows) b.solidBox(x, groundAt(x, z), z, 0.66, 0.9, 0.66);
  const boxes = [[-6, -20, 1.5, 0.3], [-7.4, -19, 1.2, 1], [-28, 36, 1.4, 0.8], [-56, 14, 1.5, 0.2], [-69, -40, 1.5, 0.6], [-70.5, -41.2, 1.2, 0.1], [-84, 26, 1.4, 0.5], [16, 20, 1.5, 0.9]];
  copies(yard, CRATE_FILE, boxes.map(([x, z, size, turn]) => { b.solidBox(x, groundAt(x, z), z, size, size, size); return at(x, z, size / 0.415, turn, size * 0.49); }), crateLook);
  const lid = longCase(yard, b, looks, CASE.x, groundAt(CASE.x, CASE.z), CASE.z);
  // Pipes from the pumps to the tunnel and out to the valley, on legs
  const pipeline = (list, thick) => list.slice(1).forEach(([x, z, up], i) => { const [px, pz, pup] = list[i], a = [px, groundAt(px, pz) + pup, pz], c = [x, groundAt(x, z) + up, z]; b.pipe(rust, a, c, thick, 10); b.add(dark, new THREE.SphereGeometry(thick * 1.25, 10, 8), ...c); b.box(dark, x, groundAt(x, z) - 1.4, z, 0.4, up + 1.3, 0.4); });
  pipeline([[-46, -47, 0.6], [-72, -57, 0.6], [-104, -44, 0.6], [-108, -8, 0.7]], 0.22); pipeline([[-64, 46, 0.6], [-92, 50, 0.6], [-108, 34, 0.6], [-109, 14, 0.7]], 0.22);
  pipeline([[-46, -47, 0.8], [-50, -90, 1.6], [-60, -160, 4], [-70, -240, 6], [-80, -320, 8], [VALVES[0][0], VALVES[0][1], VALVES[0][2] - 1.8]], 0.4);
  const tops = VALVES.map(([x, z, up]) => new THREE.Vector3(x, groundAt(x, z) + up, z));
  for (const [i, top] of tops.entries()) {
    const y = groundAt(top.x, top.z);
    for (const s of [-1, 1]) b.pipe(dark, [top.x + s * 2.6, y - 1, top.z], [top.x + s * 0.5, top.y - 1.6, top.z], 0.22, 6);
    b.box(rust, top.x, top.y - 2.2, top.z, 2, 0.9, 1.6);
    if (i) b.pipe(rust, [tops[i - 1].x, tops[i - 1].y - 1.8, tops[i - 1].z], [top.x, top.y - 1.8, top.z], 0.4, 10);
    b.box(dark, top.x, top.y - 2, top.z - 0.9, 3.4, 3.8, 0.3);              // a dark plate behind it, so the lamp stands out
  }
  const valves = tops.map((top) => new Valve(scene, top, looks));

  b.finish(yard);
  lightPools(yard, pools, [0.34, 0.17, 0.05]);

  // ---------- Things that move ----------
  const mixers = [], pumps = PUMPS.map(({ x, z, turn }) => ({ x, z, center: new THREE.Vector3(x, groundAt(x, z) + 1.3, z), group: new THREE.Group(), turn, run: 0, pace: 0, steam: 0 }));
  for (const pump of pumps) {
    pump.group.position.set(pump.x, groundAt(pump.x, pump.z), pump.z); pump.group.rotation.y = pump.turn; yard.add(pump.group);
    pump.box = { min: { x: pump.x - 1.95, y: 0, z: pump.z - 1.05 }, max: { x: pump.x + 1.95, y: 2.3, z: pump.z + 1.05 }, friend: 'pump' };
    b.solids.push(pump.box);
  }
  const drill = { x: -28, z: -18 }; b.solidBox(drill.x, groundAt(drill.x, drill.z), drill.z, 3.6, 3.6, 7.6);
  loadParts(model('water-pump')).then(({ scene: shape, clips }) => pumps.forEach((pump, i) => {
    const copy = i ? shape.clone() : shape, mixer = new THREE.AnimationMixer(copy);
    pump.group.add(copy); pump.action = mixer.clipAction(clips[0]).play(); pump.lamp = copy.getObjectByName('status_light'); pump.mixer = mixer;
    pump.lamp?.traverse((o) => { if (o.isMesh && o.material.isMeshBasicMaterial) { pump.light = o; o.material = new THREE.MeshBasicMaterial(); } });
  }), () => { /* the game works without it */ });
  loadParts(model('giant-drill')).then(({ scene: shape, clips }) => { shape.position.set(drill.x, groundAt(drill.x, drill.z), drill.z); shape.rotation.y = PI; yard.add(shape); const mixer = new THREE.AnimationMixer(shape); mixer.clipAction(clips[0]).play(); mixer.timeScale = 0.12; mixers.push(mixer); }, () => {});
  const friends = FRIENDS.map((def) => new Friend(def, scene, groundAt));
  // Boxes with spare rounds
  const ammo = AMMO.map(([x, z]) => {
    const group = new THREE.Group(), a = new Builder(), y = groundAt(x, z);
    a.box(looks.orangePaint, 0, 0, 0, 0.8, 0.42, 0.5); a.box(dark, 0, 0.42, 0, 0.84, 0.06, 0.54); a.box(dark, 0, 0.12, 0, 0.84, 0.08, 0.54); a.box(blue, 0, 0.485, 0, 0.5, 0.02, 0.1); a.box(blue, 0, 0.485, 0, 0.1, 0.021, 0.36);
    a.finish(group); group.position.set(x, y, z); group.rotation.y = x; yard.add(group);
    return { x, z, group, wait: 0 };
  });
  // Barrels on the road
  const wrecks = new Wrecks(scene, { groundAt }, { smoke() {}, crash(point) { place.on.barrel(point); } });
  for (const kind of ['blue', 'rust']) loadParts(model(`barrel-${kind}`)).then(({ scene: shape }) => { for (const barrel of barrels.filter((v) => v.blue === (kind === 'blue'))) { barrel.mesh = shape.clone(); barrel.mesh.position.set(barrel.x, barrel.y, barrel.z); barrel.mesh.visible = !barrel.gone; scene.add(barrel.mesh); } }, () => {});

  const storm = makeStorm(scene, look, clouds), buggy = new Buggy(scene, { groundAt, bumps, solids: b.solids, roadZ, edge: EDGE, gap: GAP, yard: YARD, storm });
  let caseOpen = 0, pumpNow = 0, time = 0;
  const place = {
    roadZ, gap: GAP, yard: YARD, beaconAt: pumps[0].center.clone(),
    solids: b.solids, locks: valves, storm, buggy, friends, ammo, pumps, bumps,
    on: { barrel() {}, steam() {} },
    usePump(i) { pumpNow = i; place.beaconAt.copy(pumps[i].center); },
    // How far the pump is: 0 to 1. Mission steps call it a beacon.
    setBeacon(share) { pumps[pumpNow].run = share; },
    setCrate(open) { caseOpen = open; },
    // Everybody gets in, and off they go
    board() { buggy.reset({ x: PARK.x, dir: 1 }); for (const friend of friends) friend.reset('ride', buggy); },
    // The buggy drives through a barrel, or something explodes beside it
    smash(barrel, push) {
      barrel.gone = true;
      if (!barrel.mesh) return;
      barrel.mesh.visible = false;
      const flying = barrel.mesh.clone(); flying.visible = true; flying.position.y += 0.4;
      wrecks.add(new THREE.Vector3(barrel.x, barrel.y, barrel.z), push, [flying], 0.7);
    },
    // storm: see js/storm.js. buggy: { x, dir } on the road, or nothing when it is parked. found: how many friends are safe.
    // pumps: how many run. crate: 1 is open. valves: false when they are already open. ride: they sit in the buggy
    reset({ storm: air = { level: 0, at: -700 }, buggy: car = null, found = 0, pumps: running = 0, crate = 0, valves: shut = true, ride = false } = {}) {
      storm.set(air, true);
      wrecks.clear();
      for (const barrel of barrels) { barrel.gone = false; if (barrel.mesh) barrel.mesh.visible = true; }
      for (const box of ammo) { box.wait = 0; box.group.visible = true; }
      pumps.forEach((pump, i) => { pump.run = pump.pace = i < running ? 1 : 0; });
      for (const valve of valves) valve.reset(!shut);
      caseOpen = crate;
      place.usePump(Math.min(1, running));
      buggy.reset(car);
      friends.forEach((friend, i) => friend.reset(ride ? 'ride' : i < found ? 'safe' : 'hidden', buggy));
    },
    move(dt) {
      storm.move(dt);
      buggy.move(dt);
      wrecks.update(dt);
      for (const valve of valves) valve.update(dt);
      for (const friend of friends) friend.move(dt);
      for (const box of ammo) { box.wait = Math.max(0, box.wait - dt); box.group.visible = box.wait === 0; }
      lid.rotation.x += (-caseOpen * 1.9 - lid.rotation.x) * (1 - Math.exp(-dt * 7));
      pumps.forEach((pump) => {
        pump.pace += Math.max(-dt, Math.min(dt * 0.6, (pump.run > 0 ? 0.35 + pump.run * 0.65 : 0) - pump.pace));
        pump.mixer?.update(dt * pump.pace * 1.6);
        if (pump.pace > 0.3 && (pump.steam -= dt) <= 0) { pump.steam = 0.5 / pump.pace; place.on.steam(pump.center); }
        pump.light?.material.color.setRGB(...(pump.run >= 1 ? [0.3, 4.5, 0.8] : pump.run > 0 && time % 0.5 < 0.25 ? [5, 2.6, 0.2] : [6, 0.5, 0.25]));
      });
    },
    update(dt, camera, wind) {
      time += dt;
      yard.visible = camera.position.x < 1000;
      for (const { group, x } of cranes) group.visible = Math.abs(x - camera.position.x) < 900;
      for (const { group, middle } of pieces) group.visible = Math.abs(middle - camera.position.x) < 1150;
      wheel.rotation.z += dt * wind.speed * 0.05;
      blink.color.setRGB(6, 0.5, 0.25).multiplyScalar(time % 1.4 < 0.7 ? 1 : 0.06);
      for (const mixer of mixers) mixer.update(dt);
      storm.update(dt, camera, wind);
    },
  };
  place.reset();
  return place;
}

// ---------- Pip and the others ----------
// hidden: waits where it hides. safe: runs to the buggy and waves there. ride: sits in the buggy
const SEATS = [[-0.29, 0.69, -0.23], [0.42, 1.0, -1.42], [-0.42, 1.0, -1.42], [0, 1.0, -1.02]];
class Friend {
  constructor(def, scene, groundAt) {
    Object.assign(this, def, { scene, groundAt, state: 'hidden', index: FRIENDS.indexOf(def) });
    this.group = new THREE.Group();
    this.group.scale.setScalar(1.25);
    this.center = this.group.position;
    scene.add(this.group);
    loadParts(model('pip')).then(({ scene: shape, clips }) => {
      const copy = shape.clone();
      if (def.body) repaint(copy, { body_color: def.body, scarf_color: def.scarf, eye_color: def.eye });
      this.group.add(copy);
      this.mixer = new THREE.AnimationMixer(copy);
      this.clips = Object.fromEntries(clips.map((clip) => [clip.name, this.mixer.clipAction(clip)]));
      this.act(this.now || 'Idle');
    }, () => { /* the game works without it */ });
  }
  act(name) {
    if (this.now === name && this.clips?.[name].isRunning()) return;
    const last = this.clips?.[this.now];
    this.now = name;
    this.clips?.[name].reset().setEffectiveWeight(1).play();
    if (last && last !== this.clips[name]) last.crossFadeTo(this.clips[name], 0.2);
  }
  // Where it waits: in a row beside the buggy
  get spot() { return { x: PARK.x - 3.4 + this.index * 1.5, z: PARK.z - 3.4 }; }
  reset(state, buggy) {
    this.state = state;
    this.wait = 0;
    const { x, z } = state === 'safe' ? this.spot : this;
    if (state === 'ride') { buggy.group.add(this.group); this.center.set(...SEATS[this.index]); this.group.rotation.y = this.index && this.index < 3 ? PI : 0; this.group.scale.setScalar(this.index ? 1.05 : 1.2); }
    else { this.scene.add(this.group); this.group.scale.setScalar(1.25); this.center.set(x, this.groundAt(x, z), z); this.group.rotation.y = state === 'safe' ? -0.4 : this.turn; }
    this.group.visible = !(state === 'hidden' && this.index === 3);      // Bean is still deep inside the tunnel
    this.act(state === 'hidden' ? 'Idle' : 'Wave');
  }
  // Wren found it: a wave, and then it runs to the buggy. path: spots to go around things
  found(path = []) { this.group.visible = true; this.state = 'going'; this.path = [...path, this.spot]; this.wait = 1.4; this.act('Wave'); }
  move(dt) {
    this.mixer?.update(dt * (this.now === 'Walk' ? 3 : 1));
    if (this.state !== 'going' || (this.wait -= dt) > 0) return;
    const next = this.path[0], x = next.x - this.center.x, z = next.z - this.center.z, far = Math.hypot(x, z);
    if (far < 0.3) { this.path.shift(); if (!this.path.length) { this.state = 'safe'; this.group.rotation.y = -0.4; this.act('Wave'); } return; }
    this.act('Walk');
    const step = Math.min(far, dt * 4.6);
    this.center.x += (x / far) * step; this.center.z += (z / far) * step; this.center.y = this.groundAt(this.center.x, this.center.z);
    this.group.rotation.y = Math.atan2(x, z);
  }
}
