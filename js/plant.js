// The robot factory of Mission 5: the hill and the yard outside, the hall with its belts, the control room,
// and the moving platform that rides through the machines and up to the roof.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { hullLook, lampPattern, makeGlows } from './factory.js';
import { Lamps } from './lamps.js';
import { makeRandom } from './noise.js';
import { buildingLooks, copies, CRATE_FILE, crateLook, draw, fetchModel, glow, longCase, oneShape, paint, rows } from './pieces.js';
import { ARMS, BOXES, BELT, BELTS, BOTTOM, CASE, CONTAINERS, CRATES, DESK, DOOR, HALL, HILL, MACHINES, POSTS, RIDE, ROOM, UP, WHOLE, YARD } from '../data/plant.js';

const PI = Math.PI, { clamp } = THREE.MathUtils;
const FRONT = 34;                                     // how high the front wall is
export const ROOF_HIGH = RIDE.path[3][1];
const SHAFT = RIDE.shaft, TUNNEL = RIDE.tunnel;
const DOOR_GAP = 9, HATCH_GAP = 5;                    // the platform waits this far in front of a closed door

// Where the platform is after so many meters: { y, z }
export function rideAt(along) {
  const level = BOTTOM;                               // meters until it starts to go up
  return along < level ? { y: UP, z: RIDE.path[0][2] - along } : { y: UP + Math.min(along, WHOLE) - level, z: SHAFT.z };
}
const isHatch = (door) => door.at > BOTTOM;

export function makePlant(scene, terrain, look, sky) {
  const looks = buildingLooks(), { white, dark, orangePaint, warm, orange, blue, blink } = looks, random = makeRandom(55);
  const groups = Object.fromEntries(['outside', 'far', 'hall', 'ride', 'roof'].map((name) => { const g = new THREE.Group(); scene.add(g); return [name, g]; }));
  const solids = [], floors = [], model = (name, done) => fetchModel(`assets/mission5/${name}.glb`, done);
  const solid = (x0, x1, y0, y1, z0, z1, more = {}) => { const box = Object.assign({ min: { x: Math.min(x0, x1), y: y0, z: Math.min(z0, z1) }, max: { x: Math.max(x0, x1), y: y1, z: Math.max(z0, z1) } }, more); solids.push(box); if (more.floor) floors.push(box); return box; };
  // A wall or block that is seen and is solid, by its edges
  const block = (b, m, x0, x1, y0, y1, z0, z1, more) => { b.box(m, (x0 + x1) / 2, y0, (z0 + z1) / 2, Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0)); return solid(x0, x1, y0, y1, z0, z1, more); };
  const steel = new THREE.MeshStandardMaterial({ map: dark.map, color: 0x9aa4ad, roughness: 0.75, metalness: 0.15 }), rust = new THREE.MeshStandardMaterial({ map: dark.map, color: 0xb0663a, roughness: 0.9, metalness: 0.1 });
  const teal = new THREE.MeshStandardMaterial({ map: white.map, color: 0x4f7a80, roughness: 0.75 }), yellow = new THREE.MeshStandardMaterial({ color: 0xc9912a, roughness: 0.6 });
  const stripes = new THREE.MeshStandardMaterial({ roughness: 0.7, map: draw(128, (ctx, s) => { ctx.fillStyle = '#17191c'; ctx.fillRect(0, 0, s, s); ctx.fillStyle = '#d99a1c'; for (let i = -1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(i * s / 2, s); ctx.lineTo(i * s / 2 + s / 4, s); ctx.lineTo(i * s / 2 + s * 0.75, 0); ctx.lineTo(i * s / 2 + s / 2, 0); ctx.fill(); } }) });
  const concrete = new THREE.MeshStandardMaterial({ roughness: 0.95, map: draw(512, (ctx, s, r) => {
    ctx.fillStyle = '#70737a'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) { ctx.fillStyle = `rgba(${r() < 0.5 ? '20,20,26' : '150,150,155'},${r() * 0.09})`; const n = r() ** 3 * 90 + 3; ctx.beginPath(); ctx.ellipse(r() * s, r() * s, n, n * (0.3 + r() * 0.7), r() * 3, 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(15,16,20,0.8)'; ctx.lineWidth = 3; for (let i = 0; i < 2; i++) { ctx.strokeRect(i * s / 2, -9, s / 2, s + 18); ctx.strokeRect(-9, i * s / 2, s + 18, s / 2); }
  }) });
  concrete.tile = 10; rust.tile = 3; steel.tile = 3; stripes.tile = 1.2; teal.tile = 4;
  for (const m of [steel, rust, teal]) m.crisp = true;
  const crates = (list, home, up = 0) => copies(home, CRATE_FILE, list.map(([x, z, size], i) => { solid(x - size / 2, x + size / 2, up, up + size, z - size / 2, z + size / 2); return [x, up + size * 0.49, z, size / 0.415, (i % 4) * PI / 2]; }), crateLook);
  // A railing. Bullets and eyes go through it.
  const rail = (b, x0, x1, y, z0, z1) => {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), long = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)), count = Math.max(1, Math.round(long / 2));
    for (const h of [0.55, 1.05]) b.pipe(yellow, [x0, y + h, z0], [x1, y + h, z1], 0.035, 5);
    for (let i = 0; i <= count; i++) { const t = i / count, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; b.pipe(yellow, [x, y, z], [x, y + 1.05, z], 0.035, 5); }
    solid(x0 - (alongX ? 0 : 0.06), x1 + (alongX ? 0 : 0.06), y, y + 1.1, z0 - (alongX ? 0.06 : 0), z1 + (alongX ? 0.06 : 0), { soft: true });
  };

  // ---------- Outside: the hill, the yard and the front of the factory ----------
  const o = new Builder(), { left, right, bottom } = YARD;
  o.box(concrete, 0, -0.2, bottom / 2, right - left, 0.23, bottom);
  for (const [x, z] of [[DOOR.x, 5], [2, 84]]) o.box(stripes, x, 0.02, z, 5, 0.03, 0.8);
  // Long boxes to hide behind
  CONTAINERS.forEach(([x, z, turned], i) => {
    const w = turned ? 2.5 : 6.2, d = turned ? 6.2 : 2.5, m = [rust, teal, white, orangePaint][i % 4];
    block(o, m, x - w / 2, x + w / 2, 0, 2.6, z - d / 2, z + d / 2);
    for (let k = -2.6; k <= 2.7; k += 0.52) o.box(m, x + (turned ? 0 : k), 0.1, z + (turned ? k : 0), turned ? 2.6 : 0.14, 2.4, turned ? 0.14 : 2.6);
    o.box(dark, x, 2.6, z, w + 0.06, 0.08, d + 0.06);
  });
  crates(CRATES.filter(([, z]) => z > 0), groups.outside);
  // The fence around the yard, with a hole where Wren comes down from the hill
  const posts = [], sections = [];
  const fence = (x, z, count, along) => { for (let i = 0; i < count; i++) sections.push([along ? x : x + i * 3, 0, along ? z + i * 3 : z, 1, along ? -PI / 2 : 0]); const ex = along ? x : x + count * 3, ez = along ? z + count * 3 : z; posts.push([ex, 0, ez, 1, along ? -PI / 2 : 0]); solid(Math.min(x, ex) - 0.1, Math.max(x, ex) + 0.1, -0.5, 3, Math.min(z, ez) - 0.1, Math.max(z, ez) + 0.1, { soft: true }); };
  fence(left, 1, 29, true); fence(right, 1, 29, true); fence(left, bottom, 18, false); fence(7, bottom, 17, false);
  copies(groups.outside, 'assets/mission3/fence.glb', sections); copies(groups.outside, 'assets/mission3/fence-post.glb', posts);
  // Where she lies on the hill: a low wall of stones and a net
  { const y = terrain.groundAt(HILL.x, HILL.z - 3); for (const s of [-1.5, 0, 1.5]) { o.add(steel, new THREE.DodecahedronGeometry(0.62, 0), HILL.x + s, y + 0.1, HILL.z - 3.2 - Math.abs(s) * 0.1, { ry: s * 3, sy: 0.7, sx: 1.3 }); } solid(HILL.x - 2.3, HILL.x + 2.3, y - 1, y + 0.45, HILL.z - 3.8, HILL.z - 2.7); }

  // The front of the factory. It is painted by the graphics card, like the big one in The Leap.
  const pattern = lampPattern(), hull = hullLook(pattern, sky.clouds), tubes = hullLook(pattern, sky.clouds, true, false), hulls = [], round = [], lights = [], wide = 92, half = DOOR.wide / 2;
  const mass = (x0, x1, y0, y1, z0, z1) => hulls.push([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0]);
  const front = (x0, x1, y0, y1) => { mass(x0, x1, y0, y1, -3.98, 0); solid(x0, x1, y0, y1, -4, 0); };
  front(-wide, DOOR.x - half, 0, FRONT); front(DOOR.x + half, wide, 0, FRONT); front(DOOR.x - half, DOOR.x + half, DOOR.high, FRONT);
  block(o, dark, DOOR.x + half + 1.1, DOOR.x + half + 1.9, 0, 1.4, 0, 0.5); o.box(blue, DOOR.x + half + 1.5, 0.85, 0.5, 0.5, 0.35, 0.04);   // the panel beside the door
  for (let x = -84; x < 90; x += 14) { mass(x - 0.9, x + 0.9, 0, FRONT + 2, 0, x > -44 && x < -28 ? 0.01 : 1.6); if (x < -44 || x > -28) solid(x - 0.9, x + 0.9, 0, FRONT, 0, 1.6); }
  for (const y of [11, 21]) mass(-wide, wide, y, y + 0.7, 0, 1.3);
  mass(-14, 14, 0, 9, 0, 3.4); solid(-14, 14, 0, 9, 0, 3.4);
  // Blocks, towers and chimneys behind it. The tall one in the middle is the shaft to the roof.
  mass(-wide, wide, 19, FRONT, -60, -4); mass(-wide, -50, 0, 46, -190, -4); mass(50, wide, 0, 40, -190, -4);
  mass(-30, 30, 20, ROOF_HIGH - 0.4, -242, -182); mass(-34, 34, ROOF_HIGH - 14, ROOF_HIGH - 0.4, -246, -178); mass(-74, -30, 20, 88, -150, -96); mass(28, 70, 20, 112, -190, -120); mass(-110, -66, 0, 132, -270, -200); mass(40, 104, 0, 146, -300, -220); mass(-40, -17, 0, 128, -226, -198); mass(17, 44, 0, 104, -226, -198);
  for (const [x, z, top, r] of [[-56, -70, 118, 5], [-44, -74, 96, 4], [58, -88, 150, 6.5], [24, -84, 74, 3.4], [-88, -150, 190, 8], [96, -160, 206, 9]]) {
    round.push([x, top / 2, z, r, top, r], [x, top - 2.5, z, r * 1.14, 5, r * 1.14], [x, top * 0.55, z, r * 1.1, 2, r * 1.1]);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.6; lights.push({ at: [x + Math.cos(a) * r * 1.3, top - 6, z + Math.sin(a) * r * 1.3], color: [1.5, 0.09, 0.05], size: 5, blink: 0.3 + (x % 7) * 0.1 }); }
  }
  for (const [x, y, z] of [[-34, 170, -178], [34, 170, -178], [-74, 88, -96], [-30, 88, -96], [28, 112, -120], [70, 112, -120], [-30, 90, -182], [30, 90, -182]]) lights.push({ at: [x, y, z], color: [1.6, 0.1, 0.05], size: 5, blink: 0.6 });
  // Windows at the front give a few warm dots
  for (let i = 0; i < 46; i++) lights.push({ at: [-86 + i * 3.8, 13 + (i * 7) % 18, 0.4], color: [0.8, 0.4, 0.13], size: 1.5 });
  const many = (list, shape, m, home) => { const mesh = new THREE.InstancedMesh(shape, m, list.length), at = new THREE.Matrix4(); list.forEach(([x, y, z, w, h, d], i) => mesh.setMatrixAt(i, at.makeScale(w, h, d).setPosition(x, y, z))); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; home.add(mesh); return mesh; };
  many(hulls, new THREE.BoxGeometry(1, 1, 1), hull, groups.far); many(round, new THREE.CylinderGeometry(1, 1, 1, 28), tubes, groups.far);
  const dots = makeGlows(lights);
  groups.far.add(dots);
  o.finish(groups.outside);

  // The side door slides open when Pip opens it. Its two halves disappear in the wall.
  const doorHalves = [new THREE.Group(), new THREE.Group()], doorHome = new THREE.Group();
  doorHome.scale.set(DOOR.wide / 5, DOOR.high / 4, 1); doorHome.position.set(DOOR.x, 0, -0.16); doorHome.add(...doorHalves); groups.outside.add(doorHome);
  model('factory-door', (m) => {
    ['door_left', 'door_right'].forEach((name, i) => { const mesh = new THREE.Mesh(oneShape(m.getObjectByName(name)), paint); mesh.position.y = 0.02; mesh.receiveShadow = true; doorHalves[i].add(mesh); });
    const frame = new THREE.Mesh(oneShape(m, ['door_left', 'door_right']), paint); frame.receiveShadow = true;
    doorHome.add(frame);
    m.traverse((part) => { if (part.isMesh && part.material !== paint) { const lamp = new THREE.Mesh(part.geometry.clone().applyMatrix4(part.matrixWorld), orange); doorHome.add(lamp); } });
  });
  const doorSolid = solid(DOOR.x - half, DOOR.x + half, 0, DOOR.high, -0.36, 0.04);

  // ---------- The hall ----------
  const h = new Builder(), W = HALL.right, N = HALL.top, S = HALL.bottom;
  h.box(concrete, 0, -0.27, (N + S) / 2 + 2, W * 2, 0.3, S - N + 4);
  for (const x of [-9.4, 9.4]) h.box(yellow, x, 0.02, -36, 0.18, 0.02, 62);
  const wall = (x0, x1, z0, z1, y1 = HALL.high) => block(h, steel, x0, x1, 0, y1, z0, z1);
  wall(-W - 1, -W, N, S); wall(W, W + 1, N, S); wall(-W, ROOM.left, N - 1, N); wall(ROOM.right, W, N - 1, N);
  wall(-W, DOOR.x - half, S - 0.02, S + 0.02); wall(DOOR.x + half, W, S - 0.02, S + 0.02); block(h, steel, DOOR.x - half, DOOR.x + half, DOOR.high, HALL.high, S - 0.02, S + 0.02);
  for (const s of [-1, 1]) h.box(dark, DOOR.x + s * half, 0, -2, 0.06, DOOR.high, 4);
  h.box(dark, 0, HALL.high, (N + S) / 2, W * 2 + 2, 0.4, S - N); solid(-W, W, HALL.high, HALL.high + 1, N, S);
  for (let z = -10; z > N; z -= 12) { h.box(dark, 0, HALL.high - 1.2, z, W * 2, 0.35, 0.35); h.box(dark, 0, HALL.high - 0.35, z, W * 2, 0.35, 0.5); for (let x = -W + 3; x < W; x += 6) h.pipe(dark, [x - 3, HALL.high - 1.1, z], [x, HALL.high - 0.3, z], 0.08, 4); }
  for (const x of [-20, 20]) for (const z of [-13, -37.5, -58.5]) { block(h, dark, x - 0.5, x + 0.5, 0, HALL.high, z - 0.5, z + 0.5); h.box(stripes, x, 0, z, 1.06, 1.6, 1.06); }
  for (const [r, y, z, m] of [[0.35, 11.5, -6, rust], [0.22, 12.3, -6.6, steel], [0.4, 14.4, -70, rust], [0.28, 13.6, -69, teal]]) h.pipe(m, [-W, y, z], [W, y, z], r, 10);
  for (const s of [-1, 1]) for (const [y, r, m] of [[9.4, 0.4, rust], [10.4, 0.25, teal], [15, 0.6, steel]]) h.pipe(m, [s * (W - 0.8), y, N], [s * (W - 0.8), y, S], r, 10);

  // Machines: a block with a dark window, vents, pipes and small lamps
  MACHINES.forEach(([x, z, w, dp, tall], i) => {
    const m = [teal, rust, white, steel][i % 4];
    block(h, m, x - w / 2, x + w / 2, 0, tall, z - dp / 2, z + dp / 2);
    h.box(dark, x, 0, z, w + 0.24, 0.35, dp + 0.24); h.box(dark, x - w * 0.2, tall * 0.45, z, w * 0.42, tall * 0.3, dp + 0.1); h.box(dark, x + w * 0.28, tall * 0.2, z, w * 0.3, tall * 0.6, dp + 0.14);
    h.add(m, new THREE.CylinderGeometry(0.55, 0.7, 1.2, 14), x + w * 0.25, tall + 0.6, z); h.pipe(dark, [x + w * 0.25, tall + 1, z], [x + w * 0.25, HALL.high - 1, z], 0.22, 8); h.box(dark, x - w * 0.22, tall, z, w * 0.35, 0.5, dp * 0.6);
    for (let k = 0; k < 4; k++) h.box([blink, orange, blue, warm][(i + k) % 4], x + w * 0.2 + k * 0.17, tall * 0.62, z + dp / 2 + 0.08, 0.08, 0.08, 0.04);
  });
  crates(CRATES.filter(([, z]) => z < 0), groups.hall);
  for (const { x, z, facing } of BOXES) { const [w, d] = facing ? [0.55, 0.95] : [0.95, 0.55]; solid(x - w, x + w, 0, 2.2, z - d, z + d); }

  // Belts, with half-built robots on them. The picture on the belt moves.
  const beltMap = draw(64, (ctx, s) => { ctx.fillStyle = '#24272b'; ctx.fillRect(0, 0, s, s); ctx.fillStyle = '#3b4047'; ctx.fillRect(0, 0, s, 7); ctx.fillStyle = '#121416'; ctx.fillRect(0, 7, s, 4); });
  const frames = [];
  const belts = BELTS.map(([from, to, z], i) => {
    const long = Math.abs(to - from), mid = (from + to) / 2, dir = Math.sign(to - from), map = beltMap.clone();
    map.repeat.set(1, long / 0.8); map.center.set(0.5, 0.5);
    solid(mid - long / 2, mid + long / 2, 0.55, BELT.high - 0.04, z - BELT.wide / 2, z + BELT.wide / 2, { floor: true });
    solid(mid - long / 2, mid + long / 2, 0, 0.55, z - BELT.wide / 2, z + BELT.wide / 2);
    { const count = Math.round(long / 5.2); for (let k = 0; k < count; k++) frames.push([mid + (k + 0.5 - count / 2) * (long / count), 0, z, [long / count / 4, (BELT.high - 0.015) / 0.8, BELT.wide / 2]]); }
    const top = new THREE.Mesh(new THREE.PlaneGeometry(BELT.wide - 0.1, long).rotateX(-PI / 2).rotateY(PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
    top.position.set(mid, BELT.high, z); top.receiveShadow = true; groups.hall.add(top);
    if (i > 3) { h.box(dark, from, 0, z, 0.8, 3.9, 4); h.box(stripes, from + dir * 0.42, 3.4, z, 0.1, 0.5, 4); }   // the hole in the wall that robots come out of
    return { from, to, z, dir, long, map, shift: 0, own: i };
  });
  model('conveyor', (m) => rows(groups.hall, oneShape(m, ['belt']), frames));
  const spots = belts.slice(0, 4).flatMap((belt) => Array.from({ length: Math.floor(belt.long / 4.3) }, (_, i) => ({ belt, at: i * 4.3 })));
  let bodies = null;
  model('half-robot', (m) => { bodies = rows(groups.hall, oneShape(m), spots.map(() => [0, 0, 0, [1, 1, 1]])); bodies.frustumCulled = false; });
  const quarter = new THREE.Matrix4();
  const moveBelts = (dt) => {
    for (const belt of belts) { const go = place.stopped || !lamps.runs(belt.own) || place.dark ? 0 : (lamps.emergency ? BELT.fast : BELT.speed) * dt; belt.shift += go; belt.moves = go; belt.map.offset.y = belt.shift / 0.8 % 1; }
    if (!bodies) return;
    spots.forEach(({ belt, at }, i) => { const x = belt.from + belt.dir * ((at + belt.shift) % belt.long); quarter.makeRotationY(i * 1.3).setPosition(x, BELT.high, belt.z); bodies.setMatrixAt(i, quarter); });
    bodies.instanceMatrix.needsUpdate = true;
  };
  // Robot arms that weld the parts together
  const ARM = 1.15, spark = glow(7, 5, 2.6), arms = ARMS.map(([x, z], i) => {
    const base = new THREE.Group(), low = new THREE.Group(), high = new THREE.Group(), tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), spark);
    base.position.set(x, 0, z); base.scale.setScalar(ARM);
    low.position.y = 0.9; high.position.set(0, 2.2, -0.2); tip.position.set(0, -1.32, 1.54);
    high.add(tip); low.add(high); base.add(low); groups.hall.add(base);
    solid(x - 0.65, x + 0.65, 0, 2.9, z - 0.65, z + 0.65);
    return { base, low, high, tip, own: i * 1.7 };
  });
  model('robot-arm', (m) => {
    const shape = (name, leave) => oneShape(m.getObjectByName(name), leave);
    const foot = shape('base', ['turret']), turret = shape('turret', ['arm_lower']), lower = shape('arm_lower', ['arm_upper']), upper = shape('arm_upper', ['claw']), claw = shape('claw');
    rows(groups.hall, foot, ARMS.map(([x, z]) => [x, 0, z, [ARM, ARM, ARM]]));
    for (const arm of arms) {
      const add = (geometry, home, x = 0, y = 0, z = 0) => { const mesh = new THREE.Mesh(geometry, paint); mesh.position.set(x, y, z); home.add(mesh); return mesh; };
      add(turret, arm.base, 0, 0.38); add(lower, arm.low); add(upper, arm.high); arm.claw = add(claw, arm.high, 0, -0.85, 1.54);
    }
  });

  // ---------- Stairs and high walkways ----------
  const deck = (x0, x1, z0, z1, y = UP) => { h.box(dark, (x0 + x1) / 2, y - 0.18, (z0 + z1) / 2, x1 - x0, 0.18, z1 - z0); h.box(orangePaint, (x0 + x1) / 2, y - 0.3, z0, x1 - x0, 0.3, 0.08); h.box(orangePaint, (x0 + x1) / 2, y - 0.3, z1, x1 - x0, 0.3, 0.08); solid(x0, x1, y - 0.2, y, z0, z1, { floor: true }); };
  const stairs = (x, z0, z1, wideness = 1.8) => {                // goes up from z0 to z1
    const steps = 20, dz = (z1 - z0) / steps;
    for (let i = 0; i < steps; i++) { const y = ((i + 1) * UP) / steps, z = z0 + dz * (i + 0.5); h.box(dark, x, y - 0.08, z, wideness, 0.08, Math.abs(dz) + 0.06); solid(x - wideness / 2, x + wideness / 2, Math.max(0, y - 0.5), y, z - Math.abs(dz) / 2, z + Math.abs(dz) / 2, { floor: true }); }
    for (const s of [-1, 1]) { h.pipe(yellow, [x + s * wideness / 2, 1.05, z0], [x + s * wideness / 2, UP + 1.05, z1], 0.035, 5); h.pipe(orangePaint, [x + s * wideness / 2, -0.05, z0], [x + s * wideness / 2, UP - 0.1, z1], 0.12, 5); for (let i = 0; i <= 5; i++) { const t = i / 5; h.pipe(yellow, [x + s * wideness / 2, UP * t, z0 + (z1 - z0) * t], [x + s * wideness / 2, UP * t + 1.05, z0 + (z1 - z0) * t], 0.03, 4); } }
  };
  for (const s of [-1, 1]) {
    stairs(s * 44, -8, -16); deck(s * 44 - 1, s * 44 + 1, -58, -16);
    rail(h, s * 45, s * 45, UP, -58, -16); rail(h, s * 43, s * 43, UP, -26.9, -16); rail(h, s * 43, s * 43, UP, -58, -29); rail(h, s * 44 - 1, s * 44 + 1, UP, -58, -58);
    for (const z of [-20, -34, -46, -57]) for (const k of [-0.9, 0.9]) h.pipe(dark, [s * 44 + k, 0, z], [s * 44 + k, UP, z], 0.1, 6);
    stairs(s * 14, -70.5, -78.5, 2); deck(Math.min(s * 12, s * 15.2), Math.max(s * 12, s * 15.2), -83, -78.5); rail(h, s * 15.2, s * 15.2, UP, -83, -78.5); rail(h, Math.min(s * 12, s * 15.2), Math.max(s * 12, s * 15.2), UP, -83, -83);
    h.pipe(dark, [s * 15, 0, -82.6], [s * 15, UP, -82.6], 0.12, 6); h.pipe(dark, [s * 15, 0, -79], [s * 15, UP, -79], 0.12, 6);
  }
  deck(-43, 43, -29, -27); rail(h, -43, 43, UP, -29, -29); rail(h, -43, 43, UP, -27, -27);
  for (const x of [-34, -17, 0, 17, 34]) h.pipe(dark, [x, UP, -28], [x, HALL.high, -28], 0.05, 5);

  // ---------- The control room ----------
  const { left: L, right: R, top: T, bottom: B } = ROOM, sill = UP + 0.95, head = UP + ROOM.high;
  block(h, steel, L, R, 0, UP, T, B, { floor: true }); h.box(concrete, 0, UP, (T + B) / 2, R - L, 0.02, B - T); h.box(stripes, 0, UP - 0.5, B, R - L, 0.4, 0.06);
  block(h, white, L, R, UP, sill, B - 0.25, B); h.box(dark, 0, sill, B - 0.12, R - L, 0.08, 0.45); block(h, white, L, R, head - 0.4, head, B - 0.25, B);
  for (let x = L; x <= R; x += 6) block(h, white, x - 0.12, x + 0.12, sill, head - 0.4, B - 0.25, B);
  for (const s of [-1, 1]) { const a = s * 12, e = a - s * 0.25; block(h, white, a, e, UP, head, -80, B); block(h, white, a, e, UP, head, T, -82); block(h, white, a, e, UP + 2.5, head, -82, -80); h.box(orangePaint, a, UP + 2.4, -81, 0.4, 0.2, 2.2); }
  block(h, white, L, -1.7, UP, head, T - 0.3, T); block(h, white, 1.7, R, UP, head, T - 0.3, T); h.box(dark, 0, head, (T + B) / 2, R - L + 1, 0.3, B - T + 1); solid(L, R, head, head + 0.3, T, B);
  block(h, steel, L, R, head, HALL.high, N - 1, N);
  // Desks and screens
  const screen = new THREE.MeshBasicMaterial({ map: draw(256, (ctx, s, r) => { ctx.fillStyle = '#04121a'; ctx.fillRect(0, 0, s, s); ctx.strokeStyle = '#4fd0ff'; ctx.lineWidth = 2; for (let i = 0; i < 6; i++) { ctx.strokeRect(20 + r() * 120, 20 + r() * 130, 30 + r() * 80, 20 + r() * 70); } ctx.fillStyle = '#ff9a3d'; for (let i = 0; i < 14; i++) ctx.fillRect(14, 14 + i * 16, 20 + r() * 90, 4); }), color: new THREE.Color(1.7, 1.7, 1.7) });
  screen.glows = true;
  // Desks in a row, next to each other
  const desks = [], newDesk = (x, z, w) => { const n = Math.round(w / 1.8); for (let i = 0; i < n; i++) desks.push([x + (i + 0.5 - n / 2) * (w / n), UP, z, [w / n / 1.88, 1, 1]]); solid(x - w / 2, x + w / 2, UP, UP + 1, z - 0.45, z + 0.45); };
  const desk = (x, z, w, turn = 0) => { h.box(dark, x, UP, z, turn ? 0.9 : w, 0.95, turn ? w : 0.9); solid(x - (turn ? 0.45 : w / 2), x + (turn ? 0.45 : w / 2), UP, UP + 1, z - (turn ? w / 2 : 0.45), z + (turn ? w / 2 : 0.45)); };
  desk(-9.6, -75.2, 3.4); desk(9.2, -75.2, 3.4); newDesk(DESK.x, DESK.z, 4.4); newDesk(-6.5, -85.3, 5); newDesk(6.5, -85.3, 5);
  const show = (x, y, z, w, tall, turn) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, tall), screen); m.position.set(x, y, z); m.rotation.y = turn; groups.hall.add(m); h.box(dark, x - Math.sin(turn) * 0.06, y - tall / 2 - 0.05, z - Math.cos(turn) * 0.06, w * Math.abs(Math.cos(turn)) + 0.1, tall + 0.1, w * Math.abs(Math.sin(turn)) + 0.08); };
  model('control-desk', (m) => {
    rows(groups.hall, oneShape(m), desks);
    m.traverse((part) => { if (part.name === 'screen' && part.isMesh) { part.material.map ||= part.material.emissiveMap; rows(groups.hall, part.geometry.clone().applyMatrix4(part.matrixWorld), desks, Object.assign(new THREE.MeshBasicMaterial({ map: part.material.map, color: new THREE.Color(1.6, 1.8, 2) }), { glows: true })); } });
  });
  for (const x of [-8, -5, 5, 8]) show(x, UP + 2.4, -85.75, 2.6, 1.5, 0);
  const plug = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.22), glow(5, 1.3, 0.22)); plug.position.set(DESK.x + 1.8, UP + 1.02, DESK.z + 0.2); groups.hall.add(plug);
  // The steel door to the platform
  const back = new THREE.Group(), k = new Builder(); k.box(orangePaint, 0, 0, 0, 3.4, head - UP, 0.2); k.box(stripes, 0, 1, 0, 3.4, 0.5, 0.24); k.finish(back); back.position.set(0, UP, T - 0.15); groups.hall.add(back);
  const backSolid = solid(-1.7, 1.7, UP, head, T - 0.3, T);
  const lid = longCase(groups.hall, h, looks, CASE.x, 0, CASE.z);
  solids.push(...h.solids);
  h.finish(groups.hall);

  // ---------- The way out: the tunnel with the presses ----------
  const t = new Builder(), H = TUNNEL.half, ceiling = TUNNEL.high, far = TUNNEL.to, near = TUNNEL.from;
  block(t, steel, -H - 1, -H, -3, ceiling, far, near); block(t, steel, H, H + 1, -3, ceiling, far, near); block(t, dark, -H, H, ceiling, ceiling + 0.6, far, near); t.box(dark, 0, -3.2, (far + near) / 2, H * 2, 0.2, near - far);
  for (const [a, b] of [[-H, L], [R, H]]) if (Math.abs(b - a) > 0.1) block(t, steel, Math.min(a, b), Math.max(a, b), 0, ceiling, near - 0.4, near);
  for (const s of [-1, 1]) {
    block(t, steel, s * 5.4, s * H, -3, UP, far, near - 6, { floor: true }); t.box(stripes, s * 5.42, UP - 0.35, (far + near - 6) / 2, 0.06, 0.35, near - 6 - far);
    for (let z = near - 8; z > far; z -= 9) { t.box(dark, s * (H - 0.2), UP, z, 0.5, ceiling - UP, 0.9); t.box(rust, s * (H - 0.5), UP + 1.2, z - 4.4, 0.6, 2.2, 3); t.box([orange, blue][Math.abs(Math.round(z / 9)) % 2], s * (H - 0.82), UP + 2.7, z - 4.4, 0.04, 0.12, 1.4); }
    t.pipe(rust, [s * 8.6, ceiling - 0.8, near], [s * 8.6, ceiling - 0.8, far], 0.35, 9); t.pipe(teal, [s * 7.7, ceiling - 0.5, near], [s * 7.7, ceiling - 0.5, far], 0.2, 8);
  }
  for (let z = near - 8; z > far; z -= 9) t.box(dark, 0, ceiling - 0.7, z, H * 2, 0.7, 0.7);
  // Hot metal far below, and the rails the platform runs on
  const lava = new THREE.Mesh(new THREE.PlaneGeometry(10.8, near - far).rotateX(-PI / 2), glow(2.6, 0.62, 0.08)); lava.position.set(0, -2.6, (far + near) / 2); groups.ride.add(lava);
  for (const s of [-1, 1]) t.box(steel, s * 1.9, UP - 0.75, (far + near) / 2 - 6, 0.25, 0.35, near - far + 12);
  for (let z = near - 4; z > far; z -= 6) t.box(dark, 0, UP - 1.1, z, 10.8, 0.35, 0.4);
  const zOf = (along) => rideAt(along).z;
  // Low bars that Wren has to duck under
  const bars = RIDE.bars.map((along) => { const z = zOf(along); t.box(stripes, 0, UP + 1.38, z, H * 2, 0.55, 0.6); t.box(orange, 0, UP + 1.3, z + 0.1, 4, 0.08, 0.3); return along; });
  // Big hammers that come down on both sides of the belt
  const presses = RIDE.presses.map((along, i) => {
    const g = new THREE.Group(), p = new Builder(), z = zOf(along);
    for (const s of [-1, 1]) { p.box(steel, s * 4.15, 0, 0, 2.2, 2.6, 3.2); p.box(stripes, s * 4.15, 0, 0, 2.24, 0.45, 3.24); p.box(dark, s * 4.15, 2.6, 0, 0.9, 6, 0.9); block(t, dark, s * 3, s * 5.4, UP - 1.2, UP - 0.3, z - 1.7, z + 1.7); }
    p.finish(g); g.position.set(0, UP, z); groups.ride.add(g);
    return { g, z, own: i * 0.37 };
  });

  // ---------- The shaft ----------
  const q = SHAFT.half, sz = SHAFT.z, top = ROOF_HIGH, wallAt = (x0, x1, z0, z1, y0 = -3) => { block(t, steel, x0, x1, y0, top - 0.5, z0, z1); };
  wallAt(-q - 1, -q, sz - q - 1, sz + q + 1); wallAt(q, q + 1, sz - q - 1, sz + q + 1); wallAt(-q, q, sz - q - 1, sz - q); wallAt(-q, q, sz + q, sz + q + 1, ceiling); wallAt(-q, -H, sz + q, sz + q + 1); wallAt(H, q, sz + q, sz + q + 1);
  t.box(dark, 0, -3.2, sz, q * 2, 0.2, q * 2);
  for (const s of [-1, 1]) { block(t, steel, s * 5.4, s * H, -3, UP, far - 1.2, far); for (const [a, r, m] of [[4, 0.45, rust], [6, 0.3, teal], [-7.5, 0.6, steel], [-9, 0.3, rust]]) { t.pipe(m, [s * (q - 0.7), 0, sz + a], [s * (q - 0.7), top - 1, sz + a], r, 9); t.pipe(m, [a, 0, sz - q + 0.7], [a, top - 1, sz - q + 0.7], r, 9); } for (const k of [-1, 1]) t.box(steel, s * 2.9, 0, sz + k * 2.9, 0.22, top - 0.6, 0.22); }
  for (let y = 12; y < top - 4; y += 11) { t.box(dark, 0, y, sz + q - 0.4, q * 2, 0.7, 0.8); t.box(dark, 0, y, sz - q + 0.2, q * 2, 0.7, 0.4); for (const s of [-1, 1]) t.box(dark, s * (q - 0.2), y, sz, 0.4, 0.7, q * 2); }
  for (let y = 34; y < top - 2; y += 22) for (const s of [-1, 1]) { t.box(warm, s * (q - 0.3), y, sz, 0.12, 0.3, 9); t.box(warm, 0, y, sz + s * (q - 0.45), 9, 0.3, 0.12); }
  for (const [x, y, z] of POSTS.shaft) { const back2 = z < sz - 4, w = back2 ? 6 : 4.8, dp = back2 ? 4.4 : 6; block(t, dark, x - w / 2, x + w / 2, y - 0.4, y, z - dp / 2, z + dp / 2, { floor: true }); t.box(stripes, x + (back2 ? 0 : -Math.sign(x) * w / 2), y - 0.42, z + (back2 ? dp / 2 : 0), back2 ? w : 0.08, 0.44, back2 ? 0.08 : dp); }
  // Steel doors in the way, made of two halves
  const doors = RIDE.doors.map((def, i) => {
    const flat = isHatch(def), spot = rideAt(def.at), hole = 3.5, halves = [-1, 1].map((s) => {
      const g = new THREE.Group(), p = new Builder();
      if (flat) { p.box(steel, s * hole / 2, 0, 0, hole, 0.5, hole * 2); p.box(stripes, s * 0.25, -0.04, 0, 0.5, 0.58, hole * 2); } else { p.box(steel, s * hole / 2, -1.2, 0, hole, 6.4, 0.5); p.box(stripes, s * 0.25, -1.2, 0, 0.5, 6.4, 0.58); }
      p.finish(g); groups.ride.add(g);
      return g;
    });
    if (flat) { for (const s of [-1, 1]) { block(t, dark, s * hole, s * q, spot.y, spot.y + 0.7, sz - q, sz + q); block(t, dark, -hole, hole, spot.y, spot.y + 0.7, sz + s * hole, sz + s * q); } t.box(stripes, 0, spot.y - 0.1, sz + hole, hole * 2, 0.4, 0.2); t.box(stripes, 0, spot.y - 0.1, sz - hole, hole * 2, 0.4, 0.2); }
    else { for (const s of [-1, 1]) block(t, dark, s * hole, s * H, UP, ceiling, spot.z - 0.4, spot.z + 0.4); block(t, dark, -hole, hole, UP + 5.2, ceiling, spot.z - 0.4, spot.z + 0.4); }
    const bar = flat ? solid(-hole, hole, spot.y, spot.y + 0.5, sz - hole, sz + hole) : solid(-hole, hole, UP - 1.2, UP + 5.2, spot.z - 0.25, spot.z + 0.25);
    return { ...def, flat, spot, halves, bar, open: 0, stop: def.at - (flat ? HATCH_GAP : DOOR_GAP) };
  });

  // ---------- The platform ----------
  const car = new THREE.Group(), c = new Builder(), size = RIDE.size, low = 0.98;
  c.box(steel, 0, -0.3, 0, size * 2, 0.3, size * 2); c.box(dark, 0, -0.62, 0, size * 1.6, 0.34, size * 1.6); for (const s of [-1, 1]) { c.box(stripes, 0, -0.32, s * size, size * 2, 0.3, 0.08); c.box(stripes, s * size, -0.32, 0, 0.08, 0.3, size * 2); }
  // Thick plates around it that she can duck behind. The one at the back closes when it starts.
  const plates = [[-size, size, -size, -size + 0.2], [-size, -size + 0.2, -size, size], [size - 0.2, size, -size, size], [-size, -1.3, size - 0.2, size], [1.3, size, size - 0.2, size]];
  for (const [x0, x1, z0, z1] of plates) { c.box(teal, (x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, low, z1 - z0); c.box(stripes, (x0 + x1) / 2, low - 0.2, (z0 + z1) / 2, x1 - x0 + 0.03, 0.16, z1 - z0 + 0.03); c.box(dark, (x0 + x1) / 2, low, (z0 + z1) / 2, x1 - x0 + 0.08, 0.07, z1 - z0 + 0.08); }
  c.finish(car); groups.ride.add(car);
  const flap = new THREE.Group(), f = new Builder(); f.box(teal, 0, 0, 0, 2.6, low, 0.2); f.box(stripes, 0, 0.3, 0, 2.6, 0.3, 0.24); f.finish(flap); car.add(flap);
  const carParts = [[-size, size, -0.3, 0, -size, size], ...plates.map(([x0, x1, z0, z1]) => [x0, x1, 0, low, z0, z1]), [-1.3, 1.3, 0, low, size - 0.2, size]];
  const carSolids = carParts.map(([x0, x1, y0, y1, z0, z1]) => solid(x0, x1, y0, y1, z0, z1));
  carSolids[0].floor = true; floors.push(carSolids[0]);
  const bridge = block(t, dark, -1.7, 1.7, UP - 0.3, UP, near - 1.01, T, { floor: true });   // from the control room to the platform

  // ---------- The roof ----------
  const r = new Builder(), span = 34;
  for (const s of [-1, 1]) { block(r, steel, s * (q + 0.5), s * span, top - 0.5, top, sz - span, sz + span, { floor: true }); block(r, steel, -q - 0.5, q + 0.5, top - 0.5, top, sz + s * (q + 0.5), sz + s * span, { floor: true }); }
  for (const s of [-1, 1]) { block(r, dark, s * size, s * (q + 0.5), top - 0.4, top, sz - q - 0.5, sz + q + 0.5, { floor: true }); block(r, dark, -size, size, top - 0.4, top, sz + s * size, sz + s * (q + 0.5), { floor: true }); r.box(stripes, 0, top, sz + s * (size + 0.3), size * 2 + 1.2, 0.02, 0.5); r.box(stripes, s * (size + 0.3), top, sz, 0.5, 0.02, size * 2); }
  for (const s of [-1, 1]) { block(r, dark, s * span, s * (span - 0.4), top, top + 1.1, sz - span, sz + span); block(r, dark, -span, span, top, top + 1.1, sz + s * span, sz + s * (span - 0.4)); }
  for (const [x, z, w, tall, dp] of [[-20, -196, 6, 3.2, 5], [18, -190, 5, 2.4, 4], [22, -228, 8, 4, 6], [-24, -226, 5, 5.5, 5], [-10, -186, 3, 1.6, 3]]) { block(r, rust, x - w / 2, x + w / 2, top, top + tall, z - dp / 2, z + dp / 2); r.box(dark, x, top + tall, z, w * 0.6, 0.5, dp * 0.6); }
  const roofDots = makeGlows([[-7, -207], [7, -217], [-7, -217], [7, -207], [-33, -180], [33, -180], [-33, -244], [33, -244]].map(([x, z], i) => { r.pipe(dark, [x, top, z], [x, top + 1.6, z], 0.07, 6); return { at: [x, top + 1.7, z], color: i < 4 ? [1.3, 0.5, 0.12] : [1.6, 0.1, 0.05], size: 2.6, blink: i < 4 ? 0 : 0.4 }; }));
  r.finish(groups.roof); groups.roof.add(roofDots); t.finish(groups.ride);

  // ---------- Everything that moves ----------
  const lamps = new Lamps(scene, groups, looks);
  let gate = 0, gateGoal = 0, exit = 0, exitGoal = 0, open = 0, openGoal = 0, time = 0;
  const setGate = (n) => { gateGoal = n; if (n) doorSolid.min.y = doorSolid.max.y = -9; else { doorSolid.min.y = 0; doorSolid.max.y = DOOR.high; } };
  const setExit = (n) => { exitGoal = n; backSolid.min.y = n ? -9 : UP; backSolid.max.y = n ? -9 : head; };
  const placeCar = () => {
    const { y, z } = rideAt(place.along);
    car.position.set(0, y, z);
    carParts.forEach(([x0, x1, y0, y1, z0, z1], i) => { const s = carSolids[i]; s.min.x = x0; s.max.x = x1; s.min.y = y + y0; s.max.y = y + y1; s.min.z = z + z0; s.max.z = z + z1; });
    const shut = place.riding || place.along > 0;
    flap.position.set(0, shut ? 0 : -low - 0.4, size - 0.1); flap.visible = shut;
    if (!shut) { carSolids[6].min.y = carSolids[6].max.y = -9; }
    if (place.along >= WHOLE) { carSolids[6].min.y = carSolids[6].max.y = -9; flap.visible = false; }
  };
  const showDoor = (door) => { door.halves.forEach((g, i) => { const s = i ? 1 : -1; g.position.set(s * door.open * 3.4, door.spot.y, door.flat ? sz : door.spot.z); }); };

  const place = {
    solids, floors, lamps, locks: lamps.locks, on: { slam() {}, bump() {}, moving() {}, stopped() {}, door() {}, spark() {} },
    along: 0, riding: false, dark: false, stopped: false, wren: null,
    // The floor under a point that is at height y: the ground, or a walkway close below it
    floorAt(x, z, y) { let best = terrain.groundAt(x, z); for (const { min, max } of floors) if (max.y > best && max.y < y + 0.55 && x >= min.x && x <= max.x && z >= min.z - 0.001 && z <= max.z + 0.001) best = max.y; return best; },
    inside: (z, y = 0) => z < -2 && y < top - 1,
    // How bright it is around Wren, from 0 to 1. Up in the shaft it does not matter.
    lightAt: (x, z) => lamps.at(x, z),
    setGate, setExit, setCrate(n) { openGoal = n; },
    get beaconAt() { return new THREE.Vector3(DESK.x, UP + 1, DESK.z); },
    // The platform starts to move, with Wren on it
    ride() { place.riding = true; place.waits = false; placeCar(); },
    get waits() { return this.held || null; }, set waits(v) { this.held = v; },
    alarm(on) { place.stopped = false; place.dark = false; lamps.alarm(on); },

    move(dt) {
      time += dt;
      lamps.away = place.riding;
      lamps.move(dt);
      moveBelts(dt);
      const { wren } = place;
      // Standing on a belt carries her along
      if (wren && wren.pos.z < 0 && Math.abs(wren.pos.y - BELT.high + 0.04) < 0.06) for (const belt of belts) if (Math.abs(wren.pos.z - belt.z) < BELT.wide / 2 && Math.abs(wren.pos.x - (belt.from + belt.to) / 2) < belt.long / 2) { const x = wren.pos.x + belt.dir * belt.moves; if (!wren.hits(x, wren.pos.y + 0.01, wren.pos.z)) wren.pos.x = wren.old.x = x; }
      for (const arm of arms) {
        const { base, low: a, high: b, tip, own } = arm;
        const s = place.dark || place.stopped ? 0 : 1, at = (a.at = (a.at || own) + dt * s), beat = at % 3.4;
        base.rotation.y = Math.sin(at * 0.9) * 0.55; a.rotation.x = 0.3 + 0.14 * Math.sin(at * 1.8); b.rotation.x = -0.5 + 0.1 * Math.sin(at * 1.8 + 1); if (arm.claw) arm.claw.rotation.y = Math.sin(at * 2.6) * 1.2;
        tip.visible = !!s && beat < 0.8 && Math.random() < 0.6;
        if (tip.visible && Math.random() < dt * 9) place.on.spark(tip.getWorldPosition(new THREE.Vector3()));
      }
      for (const p of presses) {
        const beat = (time / 2.2 + p.own) % 1, up = beat < 0.12 ? 1 - (beat / 0.12) ** 2 : beat < 0.3 ? 0 : Math.min(1, (beat - 0.3) / 0.6);
        p.g.position.y = UP - 0.28 + up * 4.2;
        if (beat >= 0.12 && p.last < 0.12) place.on.slam(p.g.position);
        p.last = beat;
      }
      doors.forEach((door, i) => { const goal = lamps.doors[i].dead ? 1 : 0; if (door.open !== goal) { door.open = clamp(door.open + (goal ? dt : -dt) / 1.1, 0, 1); showDoor(door); const shut = door.open < 0.7; if (door.flat) { door.bar.min.y = shut ? door.spot.y : -9; door.bar.max.y = shut ? door.spot.y + 0.5 : -9; } else { door.bar.min.y = shut ? UP - 1.2 : -9; door.bar.max.y = shut ? UP + 5.2 : -9; } } });
      if (place.riding) rideOn(dt);
    },
    update(dt, camera) {
      gate += (gateGoal - gate) * Math.min(1, dt * 2.2); exit += (exitGoal - exit) * Math.min(1, dt * 2.6); open += (openGoal - open) * Math.min(1, dt * 3);
      doorHalves.forEach((g, i) => { g.position.x = (i ? 1 : -1) * (1.25 + gate * 2.35); }); back.position.y = UP + exit * (ROOM.high + 0.2); lid.rotation.x = open * 1.9;
      for (const g of [dots, roofDots]) { g.info.time.value += dt; g.info.tall.value = innerHeight * Math.min(2, devicePixelRatio); }
      // Only what can be seen from here is drawn
      const { x, y, z } = camera.position, up = y > top - 12, out = z > -3 || y > 20 && z > -90;
      groups.outside.visible = out || z > -30 && gate > 0.1 || up; groups.far.visible = out || up || groups.outside.visible && z > -30; terrain.group.visible = out || up || groups.outside.visible;
      groups.hall.visible = z > -100 && (z < -3 || gate > 0.02 && z < 60) && y < 40 && Math.abs(x) < 80; groups.ride.visible = z < -70 && y < top + 9 && !(out && !up); groups.roof.visible = z < -190 || out;
    },
    // Wren stays in the yard, in the building, or on the platform.
    keep(pos) {
      if (place.riding && place.along < WHOLE) { const { y, z } = rideAt(place.along), m = size - 0.58; pos.x = clamp(pos.x, -m, m); pos.z = clamp(pos.z, z - m, z + m); if (pos.y < y || pos.y > y + 4) pos.y = y; return; }
      if (pos.y > top - 2) { pos.x = clamp(pos.x, -span + 1, span - 1); pos.z = clamp(pos.z, sz - span + 1, sz + span - 1); return; }
      pos.x = clamp(pos.x, left + 0.6, right - 0.6);
      if (pos.z > bottom) { const w = 3.2 + (pos.z - bottom) * 0.3; pos.x = clamp(pos.x, HILL.x - w, HILL.x + w + 1); }
      pos.z = clamp(pos.z, -93.5, HILL.z + 6);
    },
    // gate: the side door is open. exit: the door behind the control room. crate: the case is open. ride: meters that the platform has gone
    // power, path, cameras, doors: see js/lamps.js. dark: the machines stand still
    reset({ gate: g = 0, exit: e = 0, crate = 0, ride = null, dark: off = false, red = false, ...light } = {}) {
      setGate(g); gate = g; setExit(e); exit = e; open = openGoal = crate;
      const gone = ride === null ? [] : doors.map((door, i) => (door.stop < ride ? i : -1)).filter((i) => i >= 0);
      lamps.reset({ doors: gone, ...light });
      doors.forEach((door, i) => { door.open = gone.includes(i) ? 1 : 0; showDoor(door); const y = door.open ? -9 : door.flat ? door.spot.y : UP - 1.2; door.bar.min.y = y; door.bar.max.y = door.open ? -9 : door.flat ? door.spot.y + 0.5 : UP + 5.2; });
      Object.assign(place, { dark: off, stopped: false, along: ride || 0, riding: ride !== null, held: null, speed: 0 });
      place.bars = bars.map((at) => at < place.along);
      if (red) lamps.alarm(true);
      placeCar(); placeSwitches();
    },
  };
  // The switch of each door hangs on that door
  const placeSwitches = () => doors.forEach((door, i) => { const part = lamps.doors[i], [x, up] = door.switch; if (door.flat) part.center.set(x, door.spot.y - 0.75, sz); else part.center.set(x, UP + up + 1.3, door.spot.z + 0.8); part.lampAt(part.center, door.flat); });
  function rideOn(dt) {
    const { wren } = place, before = rideAt(place.along), wait = doors.find((door) => door.open < 0.95 && door.stop >= place.along - 0.5 && door.stop - place.along < 5);
    const most = place.along < 12 ? 3 : place.along > BOTTOM - 8 && place.along < BOTTOM ? 2.6 : place.along > WHOLE - 7 ? 1.7 : place.along < BOTTOM ? 4.6 : 3.7;
    const goal = place.along >= WHOLE ? 0 : wait ? Math.min(most, Math.max(0, wait.stop - place.along) * 1.6) : most;
    place.speed = THREE.MathUtils.lerp(place.speed || 0, goal, 1 - Math.exp(-dt * 2.4));
    if (wait) { place.speed = Math.min(place.speed, Math.max(0, wait.stop - place.along) * 1.9); if (place.speed < 0.05) place.speed = 0; }   // never slides past the door
    if (wait && wait.stop - place.along < 0.6 && place.held !== wait) { place.held = wait; place.on.stopped(wait); }
    if (!wait && place.held) place.held = null;
    place.along = Math.min(wait ? Math.max(wait.stop, place.along) : WHOLE, place.along + place.speed * dt);
    const now = rideAt(place.along), dy = now.y - before.y, dz = now.z - before.z;
    placeCar();
    if (wren) { wren.pos.y += dy; wren.old.y += dy; wren.pos.z += dz; wren.old.z += dz; if (wren.pos.y < now.y) wren.pos.y = now.y; }
    // A low bar goes over the platform: duck, or it hurts
    bars.forEach((at, i) => { if (!place.bars[i] && wren && at <= BOTTOM && zOf(at) >= wren.pos.z - 1.5) { place.bars[i] = true; if (wren.pos.y + wren.height > UP + 1.36) { wren.setCrouch(true); place.on.bump(new THREE.Vector3(0, UP + 1.5, wren.pos.z - 1)); } } });   // it knocks her down
  }
  place.doors = doors; place.placeCar = placeCar; place.belts = belts; place.groups = groups;
  lamps.slow = 1;
  place.reset();
  moveBelts(0);
  return place;
}
