// Everything in the factory that shines, sees or switches, and that a bullet can break:
// lamps, cameras, power boxes and red switches. All of them are "locks", so a mission can ask for them by group.
import * as THREE from 'three';
import { BOXES, BOX_SIZE, CAMERA, CAMERAS, HATCH_REST, LAMPS, LIT, RIDE, SWITCHES } from '../data/plant.js';
import { lampInfo } from './atmosphere.js';
import { Builder } from './builder.js';
import { fetchModel, glow, oneShape, paint, rows } from './pieces.js';

const PI = Math.PI, RAD = PI / 180;
const PIXELS = [384, 896];                            // size of the light map
const WARM = [1, 0.62, 0.3], ORANGE = [1, 0.42, 0.13];

// One thing to shoot. What happens then is up to "act".
export class Part {
  constructor(at, radius, group, label, done, act) {
    Object.assign(this, { kind: 'lock', center: new THREE.Vector3(...at), radius, group, label, done, act, dead: false, wanted: false });
    this.sensor = this.center;
  }
  reset(dead) { this.dead = !!dead; }
  // asleep: not its turn yet. steel: a plate lies over it, and only the rail cannon goes through
  crossing(a, b, ball) { return this.dead || this.locked || this.asleep ? null : ball(a, b, this.center, this.radius); }
  takeHit(area) { if (area === 'steel') return false; this.dead = true; this.act?.(this); return true; }
}

export class Lamps {
  constructor(scene, groups, looks) {
    this.on = { seen() {}, noticed() {}, zap() {} };
    this.canvas = document.createElement('canvas');
    [this.canvas.width, this.canvas.height] = PIXELS;
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.flipY = false;
    this.map.generateMipmaps = false;
    this.map.minFilter = THREE.LinearFilter;
    lampInfo.lampMap.value = this.map;
    lampInfo.lampArea.value.set(LIT.left, LIT.top, LIT.wide, LIT.deep);
    this.time = 0;
    this.power = { west: true, east: true, north: true };
    this.makeLamps(groups, looks);
    this.makeCameras(groups, looks);
    this.makeBoxes(groups, looks);
    this.locks = [...this.lamps, ...this.cameras, ...this.boxes, ...this.switches, ...this.doors];
    this.reset();
  }

  // ---------- Lamps ----------
  makeLamps(groups, { dark }) {
    this.lamps = LAMPS.map(([x, z, wide, group, high]) => {
      const lamp = new Part([x, high, z], group === 'ride' ? 0.01 : 0.62, group, 'Lamp', 'out', () => this.changed(true));
      return Object.assign(lamp, { x, z, wide, high, fixed: group === 'ride', indoors: z < -2, color: group === 'ride' ? ORANGE : WARM });
    });
    const outside = new Builder(), inside = new Builder();
    for (const { x, z, high, indoors, fixed } of this.lamps) {
      if (!high) continue;
      const b = indoors ? inside : outside;
      if (!indoors) b.add(dark, new THREE.ConeGeometry(0.75, 0.5, 12, 1, true), x, high + 0.38, z);
      if (indoors) b.pipe(dark, [x, high + 1.5, z], [x, fixed ? 12.4 : 18, z], 0.05, 5);
      else if (z > 3) { b.pipe(dark, [x + 1.1, -0.3, z], [x + 1.1, high + 0.9, z], 0.09, 7); b.pipe(dark, [x + 1.1, high + 0.85, z], [x, high + 0.6, z], 0.06, 6); }
      else b.pipe(dark, [x, high + 0.6, z], [x, high + 0.8, 0], 0.06, 6);
    }
    outside.finish(groups.outside); inside.finish(groups.hall);
    dark.side = THREE.DoubleSide;
    fetchModel('assets/mission5/factory-lamp.glb', (m) => {
      const shade = oneShape(m);
      for (const name of ['hall', 'ride']) rows(groups[name], shade, this.lamps.filter((l) => l.high && l.indoors && l.fixed === (name === 'ride')).map(({ x, z, high }) => [x, high + 1.5, z, [1.6, 1.6, 1.6]]));
    });
    // Bulbs, and a soft cone of light below each lamp
    const bulb = new THREE.SphereGeometry(0.3, 12, 8);
    this.cone = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { tint: lampInfo.lampTint },
      vertexShader: 'varying float vDown; varying vec3 vOut, vEye; void main() { vDown = 0.5 - position.y; mat4 m = modelViewMatrix * instanceMatrix; vec4 p = m * vec4(position, 1.0); vEye = -p.xyz; vOut = normalize(mat3(m) * (normal / vec3(dot(m[0].xyz, m[0].xyz), dot(m[1].xyz, m[1].xyz), dot(m[2].xyz, m[2].xyz)))); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform vec3 tint; varying float vDown; varying vec3 vOut, vEye; void main() { float soft = abs(dot(normalize(vOut), normalize(vEye))); gl_FragColor = vec4(vec3(1.0, 0.6, 0.28) * tint * 0.17 * (1.0 - vDown) * (1.0 - vDown) * soft * soft * smoothstep(1.0, 5.0, length(vEye)), 1.0); }',
    });
    this.sets = ['outside', 'hall', 'ride'].map((name) => {
      const list = this.lamps.filter((l) => l.high && (name === 'ride' ? l.fixed : !l.fixed && l.indoors === (name === 'hall')));
      const bulbs = new THREE.InstancedMesh(bulb, glow(6, 3.6, 1.7), list.length), cones = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.5, 1, 20, 1, true), this.cone, list.length);
      cones.renderOrder = 20;
      groups[name].add(bulbs, cones);
      return { list, bulbs, cones };
    });
  }
  // Does this lamp shine now?
  lit(lamp) { return !lamp.dead && (lamp.fixed || !lamp.indoors || this.power[lamp.group] || this.emergency); }

  // Draws the light map again, after a lamp went out or the power changed
  changed(sparks) {
    const ctx = this.canvas.getContext('2d'), [w, h] = PIXELS, sx = w / LIT.wide, sy = h / LIT.deep, at = new THREE.Matrix4();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    const shine = (x, z, wide, [r, g, b], strong, from, to) => {
      const cx = (x - LIT.left) * sx, cy = (z - LIT.top) * sy, size = wide * 1.2 * sx, fade = ctx.createRadialGradient(cx, cy, 0, cx, cy, size);
      const color = (n) => `rgba(${[r, g, b].map((c) => Math.round(255 * Math.sqrt(c) * n * strong)).join()},1)`;
      for (let i = 0; i <= 8; i++) { const t = i / 8; fade.addColorStop(t, color((1 - t * t) ** 1.4 * (1 / (1 + t * t * 1.2)))); }
      ctx.save();
      ctx.beginPath(); ctx.rect(0, (from - LIT.top) * sy, w, (to - from) * sy); ctx.clip();   // light does not go through the outer walls
      ctx.fillStyle = fade;
      ctx.fillRect(cx - size, cy - size, size * 2, size * 2);
      ctx.restore();
    };
    for (const lamp of this.lamps) if (this.lit(lamp)) shine(lamp.x, lamp.z, lamp.wide, lamp.color, 0.78, lamp.z > -2 ? -1 : lamp.fixed ? -230 : -87, lamp.z > -2 ? 200 : lamp.fixed ? -87 : -2.5);
    // A little light everywhere in the hall while the power is on, or the red alarm
    const on = this.emergency ? 1 : (this.power.west + this.power.east + this.power.north) / 3 || 0;
    ctx.fillStyle = `rgb(${[56, 50, 44].map((c) => Math.round(c * Math.sqrt(on))).join()})`;
    ctx.fillRect((-48 - LIT.left) * sx, (-87 - LIT.top) * sy, 96 * sx, 84.5 * sy);
    // Screens and the computer in the control room keep a little light of their own
    shine(0, -81, 6, [0.25, 0.6, 1], 0.45, -86, -75);
    this.map.needsUpdate = true;
    for (const { list, bulbs, cones } of this.sets) {
      list.forEach((lamp, i) => {
        const on = this.lit(lamp) ? 1 : 0, long = lamp.high - 0.2;
        bulbs.setMatrixAt(i, at.makeScale(on || 0.4, on || 0.4, on || 0.4).setPosition(lamp.x, lamp.high + 0.12, lamp.z));
        bulbs.setColorAt(i, new THREE.Color(...(on ? [1, lamp.fixed ? 0.7 : 1, lamp.fixed ? 0.5 : 1] : [0.004, 0.005, 0.006])));
        cones.setMatrixAt(i, at.makeScale(on * lamp.wide * 0.8, on * long, on * lamp.wide * 0.8).setPosition(lamp.x, lamp.high - long / 2, lamp.z));
      });
      bulbs.instanceMatrix.needsUpdate = cones.instanceMatrix.needsUpdate = bulbs.instanceColor.needsUpdate = true;
    }
    if (sparks) this.on.zap();
  }

  // How bright it is at a place: 0 is dark, 1 is right below a lamp
  at(x, z) {
    let light = 0;
    for (const lamp of this.lamps) {
      if ((z < -2) !== lamp.indoors || !this.lit(lamp)) continue;
      const far = Math.hypot(x - lamp.x, z - lamp.z) / lamp.wide;
      if (far < 1.15) light += (1 - (far / 1.15) ** 2) ** 1.5;
    }
    return Math.min(1, light * 1.25);
  }

  // ---------- Cameras ----------
  makeCameras(groups, { dark }) {
    this.lens = { calm: glow(0.4, 4, 1), look: glow(6, 3, 0.3), seen: glow(8, 0.4, 0.1), off: glow(0.02, 0.02, 0.02) };
    const beam = (r, g, b, strong) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { tint: { value: new THREE.Color(r, g, b) } },
      vertexShader: 'varying float vFar; varying vec3 vOut, vEye; void main() { vFar = position.z; vec4 p = modelViewMatrix * vec4(position, 1.0); vEye = -p.xyz; vOut = normalMatrix * normal; gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform vec3 tint; varying float vFar; varying vec3 vOut, vEye; void main() { float soft = abs(dot(normalize(vOut), normalize(vEye))); gl_FragColor = vec4(tint * ${strong.toFixed(2)} * pow(max(0.0, 1.0 - vFar), 1.4) * soft * smoothstep(0.5, 3.0, length(vEye)), 1.0); }` });
    this.beams = { calm: beam(0.3, 1, 0.45, 0.1), look: beam(1, 0.7, 0.12, 0.2), seen: beam(1, 0.12, 0.05, 0.3) };
    const cone = new THREE.ConeGeometry(Math.tan(CAMERA.wide * RAD), 1, 28, 1, true).translate(0, -0.5, 0).rotateX(-PI / 2);
    fetchModel('assets/mission5/security-camera.glb', (m) => { const shape = oneShape(m.getObjectByName('head')).translate(0, 0.09, 0).scale(2.3, 2.3, 2.3); for (const { head } of this.cameras) head.add(new THREE.Mesh(shape, paint)); });
    this.cameras = CAMERAS.map((def) => {
      const part = Object.assign(new Part([def.x, def.y, def.z], 0.5, def.group, 'Camera', 'out', (c) => { c.show(); this.on.zap(); }), { def, aware: 0, blind: 0, rest: 0, phase: 0 });
      const head = new THREE.Group(), fixed = new Builder(), home = def.z < -2 ? groups.hall : groups.outside;
      const eye = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), this.lens.calm), ray = new THREE.Mesh(cone, this.beams.calm);
      eye.position.z = 0.56; ray.scale.setScalar(def.z < -2 ? 16 : 20); ray.renderOrder = 21;
      head.add(eye, ray);
      head.position.copy(part.center);
      if (def.z > 4 || def.z < -40) fixed.pipe(dark, [def.x, def.z > 0 ? -0.2 : 0, def.z], [def.x, def.y - 0.2, def.z], 0.1, 7);
      else if (def.z > 0) fixed.pipe(dark, [def.x, def.y - 0.25, def.z], [def.x, def.y - 0.25, 0], 0.08, 6);
      else fixed.pipe(dark, [def.x, def.y + 0.2, def.z], [def.x, 18, def.z], 0.06, 6);
      fixed.finish(home);
      home.add(head);
      part.head = head;
      part.show = (mood = 'calm') => { eye.material = this.lens[part.dead || part.blind > 0 ? 'off' : mood]; ray.visible = !part.dead && part.blind <= 0; ray.material = this.beams[mood]; };
      return part;
    });
  }
  // Turns the cameras and lets them look for Wren. clear(a, b): nothing is in the way
  watch(dt, wren, clear) {
    const eye = new THREE.Vector3(), to = new THREE.Vector3(wren.x, wren.y + wren.height * 0.7, wren.z);
    for (const c of this.cameras) {
      if (c.dead) continue;
      const { def, head } = c;
      if (c.blind > 0) { c.blind -= dt; c.aware = 0; head.rotation.set(0.7, head.rotation.y, 0, 'YXZ'); if (c.blind <= 0) c.show(); continue; }
      c.rest -= dt;
      eye.copy(c.center);
      const away = Math.hypot(to.x - eye.x, to.z - eye.z), turn = Math.atan2(to.x - eye.x, to.z - eye.z), dip = 0.32;
      const off = Math.abs(THREE.MathUtils.euclideanModulo(turn - head.rotation.y + PI, PI * 2) - PI), light = this.at(to.x, to.z);
      const sees = !this.sleeping && c.rest <= 0 && away < CAMERA.reach && off < CAMERA.wide * RAD && (light > 0.22 && !wren.crouching || light > 0.45 || away < CAMERA.close) && clear(eye, to);
      if (sees) c.aware += dt / (CAMERA.notice * this.slow * (0.6 + away / CAMERA.reach)); else c.aware = Math.max(0, c.aware - dt * 0.5);
      if (c.aware > 0.05 && sees) head.rotation.set(Math.atan2(eye.y - to.y, away), THREE.MathUtils.lerp(head.rotation.y, head.rotation.y + (THREE.MathUtils.euclideanModulo(turn - head.rotation.y + PI, PI * 2) - PI), Math.min(1, dt * 3)), 0, 'YXZ');
      else {
        c.phase += dt;
        const goal = def.look + def.swing * Math.sin((c.phase / def.time) * PI * 2), step = THREE.MathUtils.clamp(goal - head.rotation.y, -dt, dt);
        head.rotation.set(dip, head.rotation.y + step, 0, 'YXZ');
      }
      if (sees && !c.told) { c.told = true; this.on.noticed(c); }
      if (c.aware <= 0) c.told = false;
      if (c.aware >= 1) { c.aware = 0; c.rest = 12; this.on.seen(c); }
      c.show(c.rest > 8 ? 'seen' : c.aware > 0.05 ? 'look' : 'calm');
    }
  }
  // An arc close by puts a camera to sleep for a while
  dazzle(point, reach) { for (const c of this.cameras) if (!c.dead && c.center.distanceTo(point) < reach) { c.blind = CAMERA.blind; c.show(); } }

  // ---------- Power boxes and switches ----------
  makeBoxes(groups, { dark, white }) {
    // The coil on top is what has to be hit
    fetchModel('assets/mission5/power-box.glb', (m) => {
      const shape = oneShape(m);
      for (const { home, face } of this.boxes) {
        home.add(new THREE.Mesh(shape, paint));
        m.traverse((part) => { if (part.isMesh && part.material !== paint) home.add(new THREE.Mesh(part.geometry.clone().applyMatrix4(part.matrixWorld), face.material)); });
      }
    });
    this.boxes = BOXES.map(({ x, z, facing, feeds }) => {
      const part = new Part([x, 2.13 * BOX_SIZE, z], 0.78, 'power', 'Power', 'out', () => { this.power[feeds] = false; this.changed(); this.on.zap(part.center); });
      const home = new THREE.Group(), b = new Builder();
      for (const k of [-0.4, 0, 0.4]) b.pipe(dark, [k, 2.45, 0], [k, 3.6, -0.25], 0.05, 6);
      b.finish(home);
      const face = { material: glow(6, 1.2, 0.2) };                    // the color of the coil
      home.position.set(x, 0, z); home.rotation.y = facing; home.scale.setScalar(BOX_SIZE);
      groups.hall.add(home);
      return Object.assign(part, { home, face, feeds });
    });
    const button = (x, y, z, home, group, act) => {
      const part = new Part([x, y, z], 0.62, group, 'Switch', 'hit', act), look = glow(4, 0.08, 0.04), plate = new Builder();
      plate.box(dark, 0, -0.62, -0.18, 1.24, 1.24, 0.24); plate.box(white, 0, -0.5, -0.05, 1, 1, 0.06);
      const base = new THREE.Group(); plate.finish(base); base.position.set(x, y, z);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.37, 0.16, 28).rotateX(PI / 2), look);
      lamp.position.z = 0.06;
      base.add(lamp); home.add(base);
      // The switches on the big doors are put in place later
      return Object.assign(part, { look, lampAt(at, flat) { base.position.copy(at); base.rotation.x = flat ? PI / 2 : 0; } });
    };
    this.switches = SWITCHES.map(({ x, y, z }, i) => Object.assign(button(x, y, z, groups.hall, 'belts', (part) => { part.rest = HATCH_REST; }), { belt: 4 + i, rest: 0 }));
    this.doors = RIDE.doors.map(({ at, switch: [x, up] }, i) => Object.assign(button(x, 0, 0, groups.ride, 'door' + i, () => this.on.door?.(i)), { door: i, up, along: at }));
  }
  // Is this belt moving? The last two stand still for a while after a hit on their switch.
  runs(belt) { return !this.switches.some((s) => s.belt === belt && s.dead); }

  // off: the power boxes that are already broken. path: the lamps outside are already out
  reset({ power = {}, path = false, cameras = false, doors = [] } = {}) {
    this.power = { west: true, east: true, north: true, ...power };
    this.emergency = this.sleeping = false;
    this.slow = this.slow || 1;
    for (const lamp of this.lamps) lamp.reset(path && lamp.group === 'path');
    for (const c of this.cameras) { c.reset(cameras && c.group === 'cameras'); Object.assign(c, { aware: 0, blind: 0, rest: 0, phase: 0, told: false }); c.head.rotation.set(0.32, c.def.look, 0, 'YXZ'); c.show(); }
    for (const box of this.boxes) box.reset(!this.power[box.feeds]);
    for (const s of this.switches) { s.reset(false); s.rest = 0; }
    this.doors.forEach((d, i) => { d.reset(doors.includes(i)); d.locked = false; });
    lampInfo.lampTint.value.setRGB(1, 1, 1);
    this.changed();
  }
  // The alarm: all lamps come back on, red and pulsing
  alarm(on) { this.emergency = on; this.sleeping = on; for (const lamp of this.lamps) if (lamp.indoors && !lamp.fixed) lamp.dead = false; this.changed(); if (!on) lampInfo.lampTint.value.setRGB(1, 1, 1); }

  move(dt) {
    this.time += dt;
    for (const s of this.switches) if (s.dead && (s.rest -= dt) <= 0) s.reset(false);
    if (this.emergency && this.away) lampInfo.lampTint.value.setRGB(1, 1, 1);   // on the way out the lamps are normal
    else if (this.emergency) { const k = 0.55 + 0.45 * Math.sin(this.time * 4.2); lampInfo.lampTint.value.setRGB(1.1 * k + 0.12, 0.13 * k + 0.05, 0.08 * k + 0.05); }
    const pulse = 0.6 + 0.4 * Math.sin(this.time * 6);
    for (const box of this.boxes) box.face.material.color.setRGB(...(box.dead ? [0.03, 0.03, 0.03] : [6 * pulse, 1.3 * pulse, 0.2 * pulse]));
    for (const s of [...this.switches, ...this.doors]) s.look.color.setRGB(...(s.locked ? [0.05, 0.05, 0.05] : s.dead ? [0.3, 4, 0.8] : [4.2 * pulse, 0.09 * pulse, 0.04 * pulse]));
  }
}
