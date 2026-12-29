// The factory roof: the last place of Mission 5. It is the big factory of The Leap (js/leap.js) with a lift house,
// things to jump over, jets of fire, blue lamps that show the way, and explosions that come after Wren.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { makeGlows } from './factory.js';
import { makeLeap } from './leap.js';
import { makeBeam } from './mist.js';
import { makeRandom } from './noise.js';
import { buildingLooks, draw, lightPools } from './pieces.js';
import { NIGHT } from '../data/leap.js';
import { DECK, DUCT, FIRE, FROM_LIFT, HOPS, JET, JETS, LIFT, LONG, PIPE, spotAt, TOWER, WAY, whereOn } from '../data/roof.js';

const PI = Math.PI;

export async function makeRoof() {
  const leap = await makeLeap(), { scene, factory, wren, sun, sky, watchers } = leap, random = makeRandom(91);
  const solids = [], looks = buildingLooks(), { dark, white } = looks;
  const steel = new THREE.MeshStandardMaterial({ map: dark.map, color: 0x9aa4ad, roughness: 0.75, metalness: 0.15 }), rust = new THREE.MeshStandardMaterial({ map: dark.map, color: 0xb0663a, roughness: 0.9, metalness: 0.1 });
  const teal = new THREE.MeshStandardMaterial({ map: white.map, color: 0x4f7a80, roughness: 0.75 });
  const stripes = new THREE.MeshStandardMaterial({ roughness: 0.7, map: draw(128, (ctx, s) => { ctx.fillStyle = '#17191c'; ctx.fillRect(0, 0, s, s); ctx.fillStyle = '#d99a1c'; for (let i = -1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(i * s / 2, s); ctx.lineTo(i * s / 2 + s / 4, s); ctx.lineTo(i * s / 2 + s * 0.75, 0); ctx.lineTo(i * s / 2 + s / 2, 0); ctx.fill(); } }) });
  steel.tile = rust.tile = 3; stripes.tile = 1.2; teal.tile = 4; for (const m of [steel, rust, teal]) m.crisp = true;
  const lit = (r, g, b) => Object.assign(new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) }), { glows: true }), blue = lit(0.5, 1.9, 4.2), ember = lit(5, 1.5, 0.2), pale = lit(3, 2.6, 2);
  const b = new Builder(), props = new THREE.Group(), glows = [], pools = [];
  scene.add(props);
  const solid = (x0, x1, y0, y1, z0, z1, more = {}) => { const box = Object.assign({ min: { x: Math.min(x0, x1), y: y0, z: Math.min(z0, z1) }, max: { x: Math.max(x0, x1), y: y1, z: Math.max(z0, z1) } }, more); solids.push(box); return box; };
  const groundAt = (x, z) => (Math.abs(x) < TOWER.half && z > TOWER.from ? TOWER.high : DECK);
  // A box beside the way: from here to there along it, and from side to side. On a slanted piece of the way it is turned too.
  const across = (m, at, from, to, low, high, deep) => {
    const s = spotAt(at, (from + to) / 2), y = groundAt(s.x, s.z), wide = to - from, turn = Math.atan2(s.ahead[0], s.ahead[1]);
    b.box(m, s.x, y + low, s.z, wide, high - low, deep, { ry: turn });
    const [ax, az] = s.ahead, w = Math.abs(az) * wide / 2 + Math.abs(ax) * deep / 2, d = Math.abs(ax) * wide / 2 + Math.abs(az) * deep / 2;
    return { s, y, box: solid(s.x - w, s.x + w, y + low, y + high, s.z - d, s.z + d) };
  };

  // What the factory has up here already: boxes and round tanks. Bullets and robots cannot go through them.
  const near = (x, z) => whereOn(x, z).off < 42;
  for (const [x, y, z, w, h, d] of factory.parts.boxes) if (y - h / 2 > DECK - 2 && y - h / 2 < DECK + 6 && near(x, z)) solid(x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2);
  for (const [x, y, z, r, h] of factory.parts.rounds) if (y - h / 2 > DECK - 2 && y - h / 2 < DECK + 6 && near(x, z)) solid(x - r * 0.85, x + r * 0.85, y - h / 2, y + h / 2, z - r * 0.85, z + r * 0.85);
  for (const [x, z, w, h, d] of [[-5.2, 3, 2.6, 1.7, 3.4], [5.4, -4, 2.2, 2.6, 5], [-5.6, -9, 1.8, 1.2, 1.8], [5.8, 9, 1.2, 0.9, 1.6]]) solid(x - w / 2, x + w / 2, TOWER.high, TOWER.high + h, z - d / 2, z + d / 2);

  // ---------- The lift house, where she comes out ----------
  const { x: lx, z: lz, half, high, door: gap } = LIFT, wall = (m, x0, x1, y0, y1, z0, z1) => { b.box(m, (x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0); solid(x0, x1, y0, y1, z0, z1); }, out = half + 0.35, top = DECK + high;
  wall(teal, lx - out, lx - half, DECK, top, lz - out, lz + out); wall(teal, lx - half, lx + out, DECK, top, lz - out, lz - half); wall(teal, lx - half, lx + out, DECK, top, lz + half, lz + out);
  wall(teal, lx + half, lx + out, DECK, top, lz - half, lz - gap); wall(teal, lx + half, lx + out, DECK, top, lz + gap, lz + half); wall(teal, lx + half, lx + out, DECK + 2.6, top, lz - gap, lz + gap);
  wall(steel, lx - out - 0.3, lx + out + 0.3, top, top + 0.4, lz - out - 0.3, lz + out + 0.3);
  b.box(stripes, lx + half + 0.02, DECK + 2.6, lz, 0.72, 0.3, gap * 2 + 0.3); b.box(dark, lx, DECK, lz, half * 2, 0.03, half * 2); b.box(stripes, lx + out + 0.6, DECK, lz, 0.6, 0.02, gap * 2.6);
  b.box(pale, lx, top - 0.08, lz, 2.4, 0.06, 0.18); b.box(pale, lx, top - 0.08, lz + 1.4, 2.4, 0.06, 0.18); b.box(pale, lx, top - 0.08, lz - 1.4, 2.4, 0.06, 0.18);
  const doors = [-1, 1].map((s) => { const g = new THREE.Group(), p = new Builder(); p.box(steel, 0, 0, s * gap / 2, 0.16, 2.62, gap); p.box(stripes, 0.01, 0, s * 0.2, 0.18, 2.62, 0.3); p.finish(g); g.position.set(lx + half + 0.16, DECK, lz); props.add(g); return g; });
  const doorBox = solid(lx + half, lx + out, DECK, DECK + 2.6, lz - gap, lz + gap);

  // ---------- In her way ----------
  const side = WAY.half + 1.6;
  for (const { kind, at, from = -side, to = side } of HOPS) {
    if (kind === 'wall') { const { s, y } = across(rust, at, from, to, 0, 2.5, 2.2); b.box(steel, s.x, y + 2.5, s.z, 1.6, 0.4, 1.6); continue; }
    if (kind === 'pipe') { // two pipes on low feet
      const { s, y, box } = across(dark, at, from, to, 0, 0.12, 0.7), [ax, az] = s.ahead, end = (q, k) => [s.x - az * q + ax * k, y + 0.29, s.z + ax * q + az * k];
      for (const k of [-0.24, 0.24]) b.pipe(k < 0 ? steel : rust, end(-side, k), end(side, k), 0.22, 10);
      for (const q of [-5, 0, 5]) { const p = end(q, 0); b.box(stripes, p[0], y, p[2], 0.95 * Math.abs(ax) + 0.34, PIPE, 0.95 * Math.abs(az) + 0.34); }
      box.max.y = y + PIPE; continue;
    }
    // A wide air duct on legs
    const { s, y } = across(teal, at, from, to, DUCT, DUCT + 1.5, 1.5);
    across(stripes, at, from, to, DUCT - 0.02, DUCT + 0.24, 1.56);
    for (const q of [-side + 0.4, side - 0.4]) { const p = spotAt(at, q); b.box(dark, p.x, y, p.z, 0.5, DUCT, 0.5); solid(p.x - 0.25, p.x + 0.25, y, y + DUCT, p.z - 0.25, p.z + 0.25); }
    for (const q of [-4, 0, 4]) { const p = spotAt(at, q); b.box(steel, p.x, y + DUCT + 1.5, p.z, 0.7, 0.25, 0.7); }
  }
  // Low walls of pipes and boxes on both sides. The robots come through the holes.
  for (let at = 8; at < 86; at += 6.5) for (const s of [-1, 1]) {
    if (random() < 0.3) continue;
    const off = s * (WAY.half + 1.7), long = 5, p = spotAt(at + long / 2, off), y = groundAt(p.x, p.z);
    if (Math.abs(p.x) < TOWER.half + 2 && p.z > TOWER.from - 3 || whereOn(p.x, p.z).off < WAY.half + 1.2) continue;
    const turn = Math.atan2(p.ahead[0], p.ahead[1]), tall = 0.8 + random() * 0.5, m = [steel, rust, teal][Math.floor(random() * 3)];
    b.box(m, p.x, y, p.z, 1.1, tall, long, { ry: turn }); b.box(dark, p.x, y + tall, p.z, 1.2, 0.1, long + 0.1, { ry: turn });
    const [ax, az] = p.ahead, w = Math.abs(ax) * long / 2 + Math.abs(az) * 0.6, d = Math.abs(az) * long / 2 + Math.abs(ax) * 0.6;
    solid(p.x - w, p.x + w, y, y + tall + 0.1, p.z - d, p.z + d);
  }
  // Blue lamps show the way. A lamp stands on both sides, and a blue line runs to the edge.
  const lampSpots = [];
  for (let at = 7; at < LONG - 5; at += 9) for (const s of [-1, 1]) {
    const p = spotAt(at, s * (WAY.half + 0.2)), y = groundAt(p.x, p.z);
    b.pipe(dark, [p.x, y, p.z], [p.x, y + 0.95, p.z], 0.05, 6); b.box(blue, p.x, y + 0.95, p.z, 0.16, 0.2, 0.16);
    glows.push({ at: [p.x, y + 1.05, p.z], color: [0.12, 0.5, 1.2], size: 1.5 }); pools.push([p.x, y + 0.02, p.z, 6]); lampSpots.push(new THREE.Vector3(p.x, y + 1.6, p.z));
  }
  for (let at = 8; at < LONG - 9; at += 3) { const p = spotAt(at), y = groundAt(p.x, p.z); b.box(blue, p.x, y + 0.004, p.z, 0.14, 0.012, 1.1, { ry: Math.atan2(p.ahead[0], p.ahead[1]) }); }

  // ---------- Jets of fire ----------
  const jets = JETS.map(({ at, side: off, own }) => {
    const p = spotAt(at, off), y = groundAt(p.x, p.z);
    b.add(dark, new THREE.CylinderGeometry(0.62, 0.7, 0.12, 14), p.x, y + 0.06, p.z); b.add(ember, new THREE.TorusGeometry(0.5, 0.05, 6, 18).rotateX(PI / 2), p.x, y + 0.13, p.z);
    const flames = [[0.32, 1.15, [1, 0.36, 0.05], 5], [0.2, 0.55, [1, 0.72, 0.3], 7]].map(([r0, r1, color, power]) => { const f = makeBeam([p.x, y + 0.1, p.z], [p.x, y + JET.high, p.z], r0, r1, color, power, sky.clouds, leap.time); f.full = power; f.visible = false; scene.add(f); return f; });
    return { x: p.x, y, z: p.z, own, flames, on: 0, last: 0, burnt: 0 };
  });
  const jetLight = leap.rim, lampLight = leap.cool;

  b.finish(props);
  lightPools(scene, pools, [0.05, 0.2, 0.55]);
  const dots = makeGlows(glows);
  scene.add(dots);
  const hideWren = (on) => { wren.whole.visible = !on; for (const s of wren.strips) s.mesh.visible = !on; };
  hideWren(true);
  watchers.visible = false;

  // The moon's shadows. wide: how far they reach around a point
  const setLight = (x, y, z, wide) => {
    sun.target.position.set(x, y, z); sun.position.set(...NIGHT.sun).normalize().multiplyScalar(420).add(sun.target.position); sun.target.updateMatrixWorld();
    Object.assign(sun.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide }); sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.0002 - wide * 0.000004; sun.shadow.normalBias = 0.02 + wide * 0.0022; sun.shadow.needsUpdate = true;
  };

  let open = 0, time = 0;
  const at3 = new THREE.Vector3();
  const place = {
    leap, scene, sun, sky, look: NIGHT, rocks: [], solids, jets, wren, film: false,
    spawn: { x: FROM_LIFT.x, y: FROM_LIFT.y, z: FROM_LIFT.z }, spawnTurn: FROM_LIFT.turn, groundAt, fire: { on: false, at: -FIRE.behind, wait: 0, speed: 1 }, setLight, hideWren,
    on: { blast() {}, burn() {}, roar() {}, door() {} },
    // Where a straight line goes into the roof (0 to 1), or null. Beside the roof there is only the sea.
    groundHit(a, c) {
      for (const high1 of [TOWER.high, DECK, 0]) {
        if (a.y <= high1 || c.y > high1) continue;
        const t = (a.y - high1) / (a.y - c.y), x = a.x + (c.x - a.x) * t, z = a.z + (c.z - a.z) * t;
        if (high1 === 0 || high1 === TOWER.high && Math.abs(x) < TOWER.half && z > TOWER.from && z < TOWER.to || high1 === DECK && x > -129 && x < 151 && z < 1 && z > -111) return t;
      }
      return null;
    },
    // Wren stays on the way, robots may come from beside it
    along: (pos) => whereOn(pos.x, pos.z).along,
    keep(pos) {
      const n = whereOn(pos.x, pos.z), most = pos.z > TOWER.from + 2 ? WAY.tower : WAY.half;
      if (n.off > most) { pos.x = n.x + (pos.x - n.x) * most / n.off; pos.z = n.z + (pos.z - n.z) * most / n.off; }
      pos.z = Math.min(pos.z, TOWER.to - 0.55);
    },
    onPath: (x, z, room = 0) => whereOn(x, z).off < WAY.half + 9 - room && (z < TOWER.from || Math.abs(x) < TOWER.half - room && z < TOWER.to - 0.4),
    // open: the door of the lift. fire: the explosions come (their speed), or null
    openLift() { place.opens = true; place.on.door(); },
    burnAfter(speed, along) { if (!fire.on) Object.assign(fire, { on: true, at: along - FIRE.behind, wait: 0, speed }); },
    reset({ edge = false } = {}) {
      open = edge ? 1 : 0; place.opens = edge; fire.on = false; place.film = false; watchers.visible = false; hideWren(true);
      for (const jet of jets) { jet.burnt = 0; for (const f of jet.flames) f.visible = false; }
      setLight(-22, DECK, -46, 78);
      doorBox.min.y = doorBox.max.y = edge ? -9 : DECK; if (!edge) doorBox.max.y = DECK + 2.6;
      leap.beams.forEach((beam) => { beam.visible = false; });
      leap.water.info.ring.value.set(0, 0, 0, 0);
    },
    // Things that can hurt her. target: Wren, when she can be hurt
    move(dt, target = null) {
      time += dt;
      if (place.opens && open < 1) { open = Math.min(1, open + dt / 1.5); if (open > 0.6) doorBox.min.y = doorBox.max.y = -9; }
      for (const jet of jets) {
        const beat = (time + jet.own) % (JET.on + JET.off), was = jet.on;
        jet.on = place.film ? 0 : beat < JET.on ? Math.min(1, beat / 0.12) * Math.min(1, (JET.on - beat) / 0.25) : 0;
        jet.soon = !place.film && beat > JET.on + JET.off - JET.warn;
        if (jet.on && !was) place.on.roar(at3.set(jet.x, jet.y + 1, jet.z).clone());
        jet.burnt -= dt;
        if (target && jet.on > 0.5 && jet.burnt <= 0 && Math.hypot(target.x - jet.x, target.z - jet.z) < JET.wide && target.y < jet.y + 3) { jet.burnt = 0.9; place.on.burn(at3.set(jet.x, jet.y + 1, jet.z).clone()); }
      }
      // The explosions walk along her way
      if (fire.on && fire.at < FIRE.end && !place.film) {
        const gap = target ? place.along(target) - fire.at : 30;
        fire.at += dt * (gap > 40 ? fire.speed * 1.7 : gap < 9 ? fire.speed * 0.8 : fire.speed);
        if ((fire.wait -= dt) <= 0) { fire.wait = FIRE.every; const p = spotAt(Math.max(0, fire.at - Math.random() * 5), (Math.random() * 2 - 1) * WAY.half * 1.2); place.on.blast(new THREE.Vector3(p.x, DECK + 0.6, p.z)); }
      }
    },
    addReflections(renderer) { leap.addReflections(renderer); },
    setDetail(to) { leap.setDetail(to); },
    update(dt, camera) {
      camera.layers.enable(1);                           // the small parts of the factory, which the sea does not show
      leap.update(dt, camera);
      dots.info.time.value += dt;
      doors.forEach((g, i) => { g.position.z = lz + (i ? 1 : -1) * open * (gap - 0.06); });
      if (place.film) return;
      for (const jet of jets) for (const f of jet.flames) { f.visible = jet.on > 0 || jet.soon; f.material.uniforms.power.value = f.full * (jet.on ? jet.on * (0.8 + Math.random() * 0.4) : 0.1); }
      // Two real lamps are enough: one at the closest burning jet or explosion, one at the closest blue lamp
      const eye = camera.position; let best = null, far = 26;
      for (const jet of jets) { const d = Math.hypot(jet.x - eye.x, jet.z - eye.z); if (jet.on && d < far) { far = d; best = jet; } }
      if (best) jetLight.position.set(best.x, best.y + 1.7, best.z);
      jetLight.distance = 13; jetLight.intensity += ((best ? 55 * best.on : 0) - jetLight.intensity) * Math.min(1, dt * 14);
      let lamp = null, gone = 1e9; for (const spot of lampSpots) { const d = spot.distanceToSquared(eye); if (d < gone) { gone = d; lamp = spot; } }
      lampLight.position.lerp(lamp, Math.min(1, dt * 4)); lampLight.distance = 13; lampLight.intensity = 9;
    },
    before(renderer, camera) {
      leap.before(renderer, camera);
      dots.info.tall.value = renderer.domElement.height;
    },
    // Behind the result page: the factory from the sea
    scenic(seconds, camera) {
      const drift = Math.sin(seconds * 0.05);
      camera.up.set(0, 1, 0); camera.position.set(-72 + drift * 8, 46, 190 + drift * 4); camera.lookAt(20, 104, 0);
    },
  };
  const { fire } = place;
  place.reset();
  return place;
}
