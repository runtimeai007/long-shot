// Cold Valley: the camp on the ridge, the pine woods, the frozen lakes and the three antennas that can fall over.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder } from './builder.js';
import { buildingLooks, copies, glow, lightPools, melt } from './pieces.js';
import { makeRandom, noise } from './noise.js';
import { Part } from './lamps.js';
import { CANNON, HEATER, LAKES, PATH, REST, REST_REACH, ROCKS, TENT, TOWERS, TOWER_SIZE, WEAK, nearest } from '../data/valley.js';

const PI = Math.PI;
const model = (name) => `assets/mission6/${name}.glb`;
const HIGH = 14 * TOWER_SIZE;                         // meters from the ground to the top of an antenna
const DISH = 11.5;                                    // where the dish turns, in meters of the model
const GONE = -999;                                    // solid things that are not there yet lie far below the ground

export function makeValley(scene, { groundAt }) {
  const b = new Builder(), looks = buildingLooks(), { dark, warm, orangePaint } = looks, random = makeRandom(21);
  const on = { hurt() {}, topples() {}, lands() {}, camp() {}, thud() {} };
  const high = (x, z, r) => Math.min(...[[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([dx, dz]) => groundAt(x + dx, z + dz)));

  const steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.12 }), rough = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });

  // ---------- Rocks and trees ----------
  copies(scene, model('ice-rock-large'), ROCKS.map(([x, z, size, turn]) => {
    const y = high(x, z, size), s = Math.abs(Math.sin(turn)), c = Math.abs(Math.cos(turn));
    b.solidBox(x, y - 1, z, size * (3.2 * c + 2.3 * s), size * 2.3 + 1, size * (3.2 * s + 2.3 * c));
    return [x, y - 0.05, z, size, turn];
  }), undefined, rough);
  const free = (x, z, room) => {                      // no trees on the path, on the ice, or in front of the antennas
    const n = nearest(x, z);
    if (n.off < n.wide + room || z < -6 && z > -210 && Math.abs(x) < 46) return false;
    if (LAKES.some(([lx, lz, wide, deep]) => Math.hypot((x - lx) / wide, (z - lz) / deep) < 1.25)) return false;
    return TOWERS.every((t) => {
      const along = (x * t.x + (z + 10) * (t.z + 10)) / (t.x ** 2 + (t.z + 10) ** 2);
      return Math.hypot(x - t.x, z - t.z) > 34 && (along < 0.3 || along > 1.02 || Math.hypot(x - t.x * along, z + 10 - (t.z + 10) * along) > 30);
    });
  };
  // Real models beside the path and around the camp, where Wren walks past them
  const woods = { 'pine-young': [], 'pine-tall': [], 'pine-old': [] }, stones = { 'ice-rock-medium': [], 'ice-rock-small': [] };
  for (let i = 0; i < 1200 && woods['pine-old'].length < 26; i++) {
    const k = Math.floor(random() * PATH.length), [px, pz, , wide] = PATH[k], angle = random() * PI * 2, away = wide + 1.5 + random() ** 1.4 * 30, x = px + Math.cos(angle) * away, z = pz + Math.sin(angle) * away;
    const kind = ['pine-young', 'pine-tall', 'pine-old'][i % 3];
    if (!free(x, z, kind === 'pine-old' ? 2.4 : 1.4) || z < 2 && Math.abs(x) < 40 || Object.values(woods).flat().some(([ox, , oz]) => Math.hypot(ox - x, oz - z) < 3.2)) continue;
    woods[kind].push([x, groundAt(x, z) - 0.1, z, 0.85 + random() * 0.45, random() * PI * 2]);
    b.solidBox(x, groundAt(x, z) - 0.5, z, 0.5, 3.4, 0.5);
  }
  for (let i = 0; i < 60; i++) {
    const k = Math.floor(random() * PATH.length), [px, pz, , wide] = PATH[k], angle = random() * PI * 2, away = wide + 0.4 + random() * 5, x = px + Math.cos(angle) * away, z = pz + Math.sin(angle) * away;
    if (!free(x, z, 0.2)) continue;
    stones[i % 3 ? 'ice-rock-small' : 'ice-rock-medium'].push([x, groundAt(x, z) - 0.04, z, 0.7 + random() * 0.6, random() * PI * 2]);
  }
  for (const [name, spots] of Object.entries({ ...woods, ...stones })) if (spots.length) copies(scene, model(name), spots, undefined, /rock/.test(name) ? rough : null);

  // Farther away: thousands would be too much, so these have only three small cones, with snow on top
  const paint = (shape, r, g, blueShare) => { shape = shape.toNonIndexed(); shape.deleteAttribute('uv'); return shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(shape.attributes.position.count * 3).map((_, i) => [r, g, blueShare][i % 3]), 3)); };
  const cone = (r, tall, y, color) => paint(new THREE.ConeGeometry(r, tall, 6, 1, true).translate(0, y + tall / 2, 0), ...color), GREEN = [0.035, 0.095, 0.085], WHITE = [0.6, 0.68, 0.78];
  const small = mergeGeometries([cone(1.9, 4.2, 0.9, GREEN), cone(1.5, 3.6, 3.4, GREEN), cone(1, 3.2, 5.9, GREEN), cone(1.12, 1.6, 5.05, WHITE), cone(0.62, 1.7, 7.42, WHITE)]);
  const spots = [];
  for (let i = 0; i < 24000 && spots.length < 1000; i++) {
    const x = (random() - 0.5) * 1100, z = 190 - random() * 1560, y = groundAt(x, z), slope = Math.hypot(groundAt(x + 3, z) - y, groundAt(x, z + 3) - y) / 3;
    if (y > 150 || y < 0.4 || slope > 0.85 || noise(x / 95 + 3, z / 95) + 0.35 * noise(x / 21, z / 21) < 0.2 || !free(x, z, 34)) continue;
    spots.push([x, y, z]);
  }
  // In groups, so those out of view are skipped
  const needles = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), place = new THREE.Object3D(), groups = new Map();
  for (const at of spots) { const key = `${at[0] > 0},${Math.floor(at[2] / 450)}`; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(at); }
  for (const group of groups.values()) {
    const forest = new THREE.InstancedMesh(small, needles, group.length);
    group.forEach(([x, y, z], i) => { place.position.set(x, y - 0.3, z); place.rotation.y = random() * 7; const s = 0.8 + random() * 0.9; place.scale.set(s, s * (0.9 + random() * 0.4), s); place.updateMatrix(); forest.setMatrixAt(i, place.matrix); });
    forest.computeBoundingSphere();
    scene.add(forest);
  }

  // ---------- The lakes ----------
  // Smooth dark ice that mirrors the sky
  const ice = new THREE.MeshStandardMaterial({ color: 0x35566b, roughness: 0.16, metalness: 0.35, envMapIntensity: 2.6 });
  scene.add(new THREE.Mesh(mergeGeometries(LAKES.map(([x, z, wide, deep]) => new THREE.CircleGeometry(1.45, 40).rotateX(-PI / 2).scale(wide, 1, deep).translate(x, 0, z))), ice));

  // ---------- The camp ----------
  // Each thing is a group of its own, so it can appear when Wren sets it up
  const load = (name, home, size = 1) => new GLTFLoader().load(model(name), ({ scene: made }) => {
    melt(made, rough);
    made.traverse((part) => { if (part.isMesh) { part.castShadow = part.receiveShadow = true; if (part.material.name === 'glow') part.material = hot; } });
    made.scale.setScalar(size);
    home.add(made);
  }, undefined, () => { /* the game works without it */ });
  const hot = glow(6, 1.9, 0.5), camp = [0, 1].map(() => new THREE.Group()), solid = [[], []];
  scene.add(...camp);
  const spot = (k, name, { x, z, turn = 0 }, size, w, h, d) => {
    const home = new THREE.Group(), y = high(x, z, 0.5);
    home.position.set(x, y, z); home.rotation.y = turn;
    load(name, home, size);
    camp[k].add(home);
    b.solidBox(x, y, z, w, h, d);
    const box = b.solids.at(-1);
    solid[k].push({ box, from: box.min.y, to: box.max.y });
    return y;
  };
  spot(0, 'tent', TENT, 1.35, 3.6, 2.1, 3.6);
  const warmAt = spot(1, 'heater', { ...HEATER, turn: 0.5 }, 1.25, 0.6, 1.5, 0.6);
  const pool = lightPools(camp[1], [[HEATER.x, warmAt + 0.06, HEATER.z, 11]], [0.9, 0.34, 0.09]);
  // A lamp on a pole, and a flag, so the camp is easy to find
  const pole = (x, z, tall) => { const y = groundAt(x, z); b.pipe(dark, [x, y - 0.4, z], [x, y + tall, z], 0.05, 6); return y; };
  { const y = pole(7.2, -6.4, 2.8); b.box(dark, 7.2, y + 2.8, -6.4, 0.34, 0.08, 0.34); b.box(warm, 7.2, y + 2.5, -6.4, 0.18, 0.28, 0.18); lightPools(scene, [[7.2, y + 0.06, -6.4, 9]], [0.55, 0.28, 0.1]); }
  { const y = pole(-10.4, 7.6, 5.4); b.box(orangePaint, -9.7, y + 4.5, 7.6, 1.4, 0.8, 0.04); }
  // The crates at the edge, where the rifle can rest, and two more to hide behind
  const top = high(REST.x, REST.z, 0.6), crate = [-1.25, 0, 1.25].map((dx, i) => [REST.x + dx, top - 0.03, REST.z + (i - 1) * 0.06, 1.35, (i - 1) * 0.07]);
  b.solidBox(REST.x, top, REST.z, REST.wide, 0.9, 0.95);
  for (const [x, z, turn] of [[9.4, 1.5, 0.4], [-2.6, 11.5, 1.2]]) { const y = high(x, z, 0.5); crate.push([x, y - 0.03, z, 1.6, turn]); b.solidBox(x, y, z, 1.4, 1.05, 1.4); }
  copies(scene, model('crate'), crate, undefined, rough);

  // ---------- The rail cannon ----------
  // It hangs under a parachute. When Wren has taken it, only its wooden legs stay.
  const gift = new THREE.Group(), legs = new THREE.Group(), barrel = new THREE.Group(), chute = new THREE.Group(), giftAt = high(CANNON.x, CANNON.z, 0.5);
  gift.rotation.y = CANNON.turn;
  new GLTFLoader().load(model('rail-cannon'), ({ scene: made }) => {
    made.updateMatrixWorld(true);
    const [stand, gun] = ['trestles', 'cannon'].map((name) => made.getObjectByName(name));
    for (const [part, home] of [[stand, legs], [gun, barrel]]) {
      melt(part, rough, /glow/);
      part.traverse((mesh) => { if (mesh.isMesh) { if (mesh.material.name === 'glow_rings') mesh.material = cold; else mesh.castShadow = true; } });
      home.scale.setScalar(CANNON.size);
      home.add(part);
    }
  }, undefined, () => { /* the sign still shows where it is */ });
  const cold = glow(0.5, 3.4, 5.2), silk = new THREE.MeshStandardMaterial({ color: 0xd4561c, roughness: 0.9, side: THREE.DoubleSide, flatShading: true }), rope = new THREE.LineBasicMaterial({ color: 0x1a1a1a });
  const ends = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; ends.push(0, 0.7, 0, Math.cos(a) * 2.5, 4.6, Math.sin(a) * 2.5); }
  const roof = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 4, 0, PI * 2, 0, PI * 0.42).scale(1, 0.8, 1).translate(0, 4.1, 0), silk);
  chute.add(roof, new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ends, 3)), rope));
  gift.add(legs, barrel, chute);
  scene.add(gift);
  b.solidBox(CANNON.x, giftAt, CANNON.z, 1.1, 0.95, 1.5);
  const giftBox = b.solids.at(-1), giftTall = giftBox.max.y;
  const cannon = { state: 'none', high: 0, speed: CANNON.falls, center: new THREE.Vector3(CANNON.x, giftAt + 1, CANNON.z) };
  const setCannon = (state) => {
    cannon.state = state;
    gift.visible = state !== 'none'; barrel.visible = state !== 'taken'; chute.visible = state === 'falls';
    cannon.high = state === 'falls' ? CANNON.from : 0;
    const solidNow = state === 'there' || state === 'taken';
    giftBox.min.y = solidNow ? giftAt : GONE; giftBox.max.y = solidNow ? giftTall : GONE + 1;
    hang(0); on.camp();
  };
  const hang = (t) => { const swing = cannon.high ? Math.sin(t * 1.7) * 0.12 : 0; gift.position.set(CANNON.x + swing * 6, giftAt + cannon.high, CANNON.z); gift.rotation.z = swing; cannon.center.set(gift.position.x, gift.position.y + 1, CANNON.z); };

  // ---------- The antennas ----------
  const towers = TOWERS.map((def, i) => {
    const home = new THREE.Group(), dish = new THREE.Group(), lights = [];
    home.position.set(def.x, groundAt(def.x, def.z) - 0.1, def.z);
    home.scale.setScalar(TOWER_SIZE);
    home.rotation.y = Math.atan2(-def.x, -def.z);     // looks at the camp
    dish.position.y = DISH;
    home.add(dish);
    scene.add(home);
    b.solidBox(def.x, home.position.y - 1, def.z, 2.4, HIGH * 0.72, 2.4);
    const box = b.solids.at(-1), dir = home.rotation.y + def.falls, axis = new THREE.Vector3(Math.cos(def.falls), 0, -Math.sin(def.falls));
    // It lies flat on the ground at the end, however steep that is
    const x = def.x + Math.sin(dir) * HIGH * 0.9, z = def.z + Math.cos(dir) * HIGH * 0.9, lies = PI / 2 - Math.atan2(groundAt(x, z) + 1.6 - home.position.y, HIGH * 0.9);
    return { def, i, home, dish, lights, box, tall: box.max.y, axis, lies, dir, start: home.quaternion.clone(), weak: [], lean: 0, speed: 0, state: 'stands' };
  });
  new GLTFLoader().load(model('antenna-tower'), ({ scene: made }) => {
    melt(made, steel);
    for (const tower of towers) {
      const own = made.clone(true), dish = own.getObjectByName('dish');
      own.traverse((part) => { if (part.isMesh && /light/.test(part.material.name)) { part.material = part.material.name === 'dish_light' ? glow(4.2, 1, 0.2) : glow(7, 0.5, 0.25); tower.lights.push(part.material); } });
      tower.home.add(own);
      dish.position.set(0, 0, 0);
      tower.dish.add(dish);
    }
  }, undefined, () => { /* the weak spots are still there */ });

  // The weak spots: an orange heart in a dark cage. They only glow on the antenna that is next.
  const cage = new THREE.MeshStandardMaterial({ color: 0x20252b, roughness: 0.7 }), heart = new THREE.IcosahedronGeometry(0.23, 1), frame = new Builder();
  for (const s of [-1, 1]) { frame.box(cage, s * 0.31, -0.33, 0, 0.08, 0.66, 0.3); frame.box(cage, 0, s * 0.31 - 0.04, 0, 0.7, 0.08, 0.3); }
  frame.box(cage, 0, -0.3, -0.2, 0.62, 0.6, 0.08);
  // Two thick steel plates with a gap between them, where the light comes through
  const cover = mergeGeometries([-1, 1].map((s) => new THREE.BoxGeometry(0.8, 0.33, 0.07).translate(0, s * 0.215, 0.24))), plates = new THREE.MeshStandardMaterial({ color: 0x8d99a5, roughness: 0.45, metalness: 0.35 });
  const locks = [];
  for (const tower of towers) for (const { at, dish } of WEAK) {
    const home = new THREE.Group(), look = glow(6, 1.5, 0.2), core = new THREE.Mesh(heart, look);
    home.position.set(at[0], at[1], at[2]);
    frame.finish(home);
    home.add(core);
    home.scale.setScalar(tower.def.size / 0.85);
    const steel = tower.def.steel && new THREE.Mesh(cover, plates);
    if (steel) home.add(steel);
    (dish ? tower.dish : tower.home).add(home);
    const part = Object.assign(new Part([0, 0, 0], tower.def.size, 'antenna' + (tower.i + 1), 'Weak spot', 'gone', () => { on.hurt(part.center); if (tower.weak.every((w) => w.dead)) topple(tower); }), { home, look, core, steel, tower });
    tower.weak.push(part);
    locks.push(part);
  }
  const topple = (tower) => { if (tower.state !== 'stands') return; Object.assign(tower, { state: 'falls', lean: 0.012, speed: 0 }); for (const light of tower.lights) light.color.setRGB(0.02, 0.02, 0.02); on.topples(tower.home.position); };
  const spin = new THREE.Quaternion();
  const lean = (tower) => { tower.home.quaternion.copy(tower.start).multiply(spin.setFromAxisAngle(tower.axis, tower.lean)); };
  const wake = () => { const next = towers.findIndex((t) => t.state !== 'lies'); for (const w of locks) w.asleep = w.tower.i !== next; };
  const lieDown = (tower) => { tower.state = 'lies'; tower.lean = tower.lies; lean(tower); tower.box.min.y = GONE; tower.box.max.y = GONE + 1; };

  b.finish(scene);

  let time = 0;
  const valley = {
    solids: b.solids, locks, on, towers, cannon, setCannon,
    // How far the camp is: 0 is empty snow, 1 has the tent, 2 also the heater
    setCamp(count) {
      camp.forEach((group, k) => { group.visible = k < count; for (const { box, from, to } of solid[k]) { box.min.y = k < count ? from : GONE; box.max.y = k < count ? to : GONE + 1; } });
      on.camp();                                     // the shadows change
    },
    // Can Wren lay her rifle on the crates here?
    rests: (pos) => Math.abs(pos.x - REST.x) < REST.wide / 2 + 0.2 && pos.z > REST.z && pos.z < REST.z + REST_REACH,
    // camp: see setCamp. fallen: how many antennas are already down. cannon: 'none', 'there' or 'taken'
    reset({ camp: count = 0, fallen = 0, cannon: gun = 'none' } = {}) {
      valley.setCamp(count);
      setCannon(gun);
      for (const tower of towers) {
        for (const w of tower.weak) w.reset(tower.i < fallen);
        Object.assign(tower, { state: 'stands', lean: 0, speed: 0 });
        tower.box.min.y = tower.home.position.y - 1; tower.box.max.y = tower.tall;
        lean(tower);
        if (tower.i < fallen) lieDown(tower);
      }
      wake();
      valley.move(0);
    },
    // Things that move while playing
    move(dt) {
      time += dt;
      if (cannon.state === 'falls') {
        cannon.high = Math.max(0, cannon.high - CANNON.falls * dt);
        hang(time);
        if (!cannon.high) { setCannon('there'); on.thud(cannon.center); }
      }
      for (const tower of towers) {
        if (tower.state !== 'lies') tower.dish.rotation.y = Math.sin(time * 0.32 + tower.i * 2) * 1.05;
        if (tower.state === 'falls') {               // slowly at first, then faster and faster
          tower.speed += Math.sin(Math.max(0.05, tower.lean)) * 0.62 * dt;
          tower.lean += tower.speed * dt;
          lean(tower);
          if (tower.lean >= tower.lies) {
            lieDown(tower);
            wake();
            const { x, y, z } = tower.home.position;
            on.lands([0.15, 0.4, 0.65, 0.9, 1].map((k) => { const at = new THREE.Vector3(x + Math.sin(tower.dir) * HIGH * k, y, z + Math.cos(tower.dir) * HIGH * k); at.y = groundAt(at.x, at.z) + 1; return at; }));
          }
        }
        for (const w of tower.weak) { w.home.updateWorldMatrix(true, false); w.center.setFromMatrixPosition(w.home.matrixWorld); }
      }
    },
    update(dt) {
      const pulse = 0.75 + 0.25 * Math.sin(time * 5);
      for (const w of locks) { w.look.color.setRGB(...(w.dead || w.asleep ? [0.03, 0.03, 0.03] : [6.5 * pulse, 1.5 * pulse, 0.2 * pulse])); w.core.scale.setScalar(w.dead ? 0.7 : 0.9 + 0.2 * pulse); if (w.steel) w.steel.visible = !w.dead; }
      hot.color.setRGB(6, 1.9, 0.5).multiplyScalar(0.85 + 0.15 * Math.sin(time * 9) * Math.sin(time * 3.7));
      pool.material.color.setRGB(0.9, 0.34, 0.09).multiplyScalar(0.9 + 0.1 * Math.sin(time * 7.3));
    },
  };
  valley.reset();
  return valley;
}
