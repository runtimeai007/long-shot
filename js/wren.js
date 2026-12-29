// Wren as other people see her: helmet, jacket, boots and backpack on a body with bones. Made by tools/make-wren.py.
// Her poses are lists of bones and how far each is turned. The scarf and the tails of her jacket are real cloth:
// rows of dots held together by strings, blown around by the wind.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { layers } from './noise.js';

const RAD = Math.PI / 180, HIPS = 0.95;                     // she turns around her hips, this high above her feet
const LOOKS = {
  cloth: { color: 0x9b8a6e, roughness: 0.92, bump: 1 }, cloth_dark: { color: 0x2c343c, roughness: 0.9, bump: 1 }, leather: { color: 0x54341f, roughness: 0.58, bump: 0.5 },
  rubber: { color: 0x17181a, roughness: 0.85, bump: 0.2 }, armor: { color: 0x3c444c, roughness: 0.4, metalness: 0.75, bump: 0.12 }, shell: { color: 0xd8cfbb, roughness: 0.38, metalness: 0.05, bump: 0.08 },
  visor: { color: 0x05080c, roughness: 0.05, metalness: 0.75, bump: 0 }, scarf: { color: 0xb02a14, roughness: 0.88, bump: 1.2 },
};
const GLOWS = { glow_blue: [0.5, 2.6, 3.4], glow_orange: [5.5, 2.0, 0.3] };

// Threads and small dents, as a height picture
let weave = null;
function weavePicture() {
  if (weave) return weave;
  const size = 256, data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const over = ((x >> 2) + (y >> 2)) % 2, thread = over ? Math.sin((x % 4 + 0.5) / 4 * Math.PI) : Math.sin((y % 4 + 0.5) / 4 * Math.PI);
    const lumps = layers(x / size * 8, y / size * 8, 4, 8);
    data.set([80 + thread * 60 + lumps * 70, 128 + lumps * 160, 0, 255], (y * size + x) * 4);
  }
  weave = new THREE.DataTexture(data, size, size);
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.magFilter = THREE.LinearFilter; weave.minFilter = THREE.LinearMipmapLinearFilter; weave.generateMipmaps = true; weave.anisotropy = 4; weave.needsUpdate = true;
  return weave;
}

let glow = null;
function glowPicture() {
  if (glow) return glow;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d'), fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(0.18, 'rgba(255,255,255,0.45)'); fade.addColorStop(0.5, 'rgba(255,255,255,0.1)'); fade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fade; ctx.fillRect(0, 0, 64, 64);
  return glow = new THREE.CanvasTexture(canvas);
}
const wet = { value: 0 };
function material(name) {
  if (GLOWS[name]) { const m = new THREE.MeshBasicMaterial({ fog: false }); m.color.setRGB(...GLOWS[name]); return m; }
  const { bump, ...look } = LOOKS[name], m = new THREE.MeshStandardMaterial({ ...look, vertexColors: true });
  if (name === 'scarf') m.side = THREE.DoubleSide;
  m.envMapIntensity = name === 'visor' ? 2.4 : 1;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { weave: { value: weavePicture() }, wet, bump: { value: bump } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest, vRestOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vRestOut = normal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest, vRestOut; uniform sampler2D weave; uniform float wet, bump;
      vec2 threads() {
        vec3 w = pow(abs(normalize(vRestOut)), vec3(4.0)); w /= w.x + w.y + w.z;
        return texture2D(weave, vRest.zy * 4.5).rg * w.x + texture2D(weave, vRest.xz * 4.5).rg * w.y + texture2D(weave, vRest.xy * 4.5).rg * w.z;
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 cloth = threads();
        diffuseColor.rgb *= mix(1.0, 0.55 + cloth.g * 0.9, min(1.0, bump + 0.25)) * (1.0 - 0.45 * wet * min(1.0, bump + 0.1));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float high = cloth.r * bump * 0.0035; vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
          float fade = 1.0 - smoothstep(0.004, 0.012, length(px) + length(py));
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2) * fade);
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, roughness * 0.42, wet) + (cloth.g - 0.5) * 0.18 * step(0.1, roughness);');
  };
  return m;
}

let loading = null;
export const loadWren = () => load();
const load = () => (loading ||= new GLTFLoader().loadAsync('assets/wren/wren.glb'));

const TOP_SPEED = 11;                                     // meters per second, seen from her
// A strip of cloth. from: the bone it hangs on, and where its first row of dots is on her body (standing with her arms out)
class Strip {
  constructor(wren, { bone, row, long, look, taper = 0, heavy = 1, rows = 26, stiff = 0, shade = 1 }) {
    const cols = row.length;
    Object.assign(this, { wren, rows, cols, step: long / (rows - 1), heavy, stiff });
    this.pins = row.map((at) => { const pin = new THREE.Object3D(); wren.pin(bone, pin, at); return pin; });
    this.across = new THREE.Vector3(...row[0]).distanceTo(new THREE.Vector3(...row[cols - 1])) / (cols - 1);
    this.taper = taper;
    this.now = new Float32Array(rows * cols * 3); this.old = new Float32Array(rows * cols * 3);
    this.shape = new THREE.BufferGeometry();
    this.spots = new THREE.BufferAttribute(new Float32Array(rows * cols * 3), 3);
    this.outs = new THREE.BufferAttribute(new Float32Array(rows * cols * 3), 3);
    const rest = new Float32Array(rows * cols * 3), color = new Float32Array(rows * cols * 3), index = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c; rest.set([c * this.across, r * this.step, 0], i * 3); color.fill(shade * (0.75 + 0.25 * Math.abs(c / (cols - 1) * 2 - 1)), i * 3, i * 3 + 3);
      if (r < rows - 1 && c < cols - 1) index.push(i, i + cols, i + 1, i + 1, i + cols, i + cols + 1);
    }
    this.shape.setAttribute('position', this.spots); this.shape.setAttribute('normal', this.outs); this.shape.setAttribute('color', new THREE.BufferAttribute(color, 3)); this.shape.setIndex(index);
    // The threads follow the cloth, not its place in the world
    this.shape.setAttribute('restAt', new THREE.BufferAttribute(rest, 3));
    const m = material(look), before = m.onBeforeCompile;
    m.side = THREE.DoubleSide;
    m.onBeforeCompile = (shader) => { before(shader); shader.vertexShader = shader.vertexShader.replace('varying vec3 vRest, vRestOut;', 'attribute vec3 restAt; varying vec3 vRest, vRestOut;').replace('vRest = position; vRestOut = normal;', 'vRest = restAt; vRestOut = vec3(0.0, 0.0, 1.0);'); };
    this.mesh = new THREE.Mesh(this.shape, m);
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  start(direction) {
    const p = new THREE.Vector3();
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) { this.pins[c].getWorldPosition(p).addScaledVector(direction, r * this.step); p.toArray(this.now, (r * this.cols + c) * 3); p.toArray(this.old, (r * this.cols + c) * 3); }
  }
  // Pushes the cloth out of her body: every part of it is a line with a thickness (a ball when the line has no length)
  keepOut(balls) {
    const { now, rows, cols } = this;
    for (const [a, size, b = a] of balls) {
      const lx = b.x - a.x, ly = b.y - a.y, lz = b.z - a.z, long = lx * lx + ly * ly + lz * lz;
      for (let i = cols * 3; i < rows * cols * 3; i += 3) {
        const px = now[i] - a.x, py = now[i + 1] - a.y, pz = now[i + 2] - a.z, k = long ? Math.min(1, Math.max(0, (px * lx + py * ly + pz * lz) / long)) : 0;
        const dx = px - lx * k, dy = py - ly * k, dz = pz - lz * k, far = Math.hypot(dx, dy, dz);
        if (far < size) { const m = size / (far || 1e-6) - 1; now[i] += dx * m; now[i + 1] += dy * m; now[i + 2] += dz * m; }
      }
    }
  }

  // The cloth travels along with her, and keeps its speed when the steps get longer or shorter
  carry(by, longer) {
    const { now, old } = this;
    for (let i = 0; i < now.length; i++) { const speed = (now[i] - old[i]) * longer; now[i] += by[i % 3]; old[i] = now[i] - speed; }
  }
  // Where the first row hangs right now
  hangs(out = []) { const p = new THREE.Vector3(); this.pins.forEach((pin, c) => pin.getWorldPosition(p).toArray(out, c * 3)); return out; }

  move(dt, time, wind, pull, drag, balls, pinned = this.hangs()) {
    const { now, old, rows, cols, step, across } = this;
    for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 3, x = now[i], y = now[i + 1], z = now[i + 2];
      const vx = (x - old[i]) / dt, vy = (y - old[i + 1]) / dt, vz = (z - old[i + 2]) / dt, fast = wind.length(), power = fast * 0.55 / (1 + fast / 45);     // in a very strong wind it is pulled straight and waves less
      // Gusts that travel along the cloth make it wave
      const g = r * 0.34, loose = Math.min(1, r / 6), a = loose * (1.5 * Math.sin(time * 9 - g * 1.5 + c * 0.35) + 0.7 * Math.sin(time * 17.7 - g * 3.1 + 1.3)), b = loose * (1.3 * Math.cos(time * 7 - g * 1.2 + 2.1) + 0.7 * Math.sin(time * 15.3 - g * 2.5 + c * 0.7));
      // Slow swings on top, so it never hangs like a rope
      const slow = loose * 1.15 * power / this.heavy, sa = slow * Math.sin(time * 3.1 - g * 0.55 + 0.4), sb = slow * Math.sin(time * 2.3 - g * 0.42 + 1.9);
      const k = drag / this.heavy;
      const ax = k * (wind.x + this.waveA.x * (a * power + sa) + this.waveB.x * (b * power + sb) - vx), ay = k * (wind.y + this.waveA.y * (a * power + sa) + this.waveB.y * (b * power + sb) - vy) - pull, az = k * (wind.z + this.waveA.z * (a * power + sa) + this.waveB.z * (b * power + sb) - vz);
      old[i] = x; old[i + 1] = y; old[i + 2] = z;
      now[i] = x + (vx + ax * dt) * dt; now[i + 1] = y + (vy + ay * dt) * dt; now[i + 2] = z + (vz + az * dt) * dt;
    }
    for (let k = 0; k < cols * 3; k++) now[k] = pinned[k];
    const tie = (i, j, long, fixed) => {
      const dx = now[j] - now[i], dy = now[j + 1] - now[i + 1], dz = now[j + 2] - now[i + 2], far = Math.hypot(dx, dy, dz) || 1e-6, off = (far - long) / far * (fixed ? 1 : 0.5);
      if (!fixed) { now[i] += dx * off; now[i + 1] += dy * off; now[i + 2] += dz * off; }
      now[j] -= dx * off; now[j + 1] -= dy * off; now[j + 2] -= dz * off;
    };
    for (let round = 0; round < 7; round++) {
      for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) tie(((r - 1) * cols + c) * 3, (r * cols + c) * 3, step, r === 1);
      for (let r = 1; r < rows; r++) {
        const wide = across * (1 - this.taper * r / rows);
        for (let c = 1; c < cols; c++) tie((r * cols + c - 1) * 3, (r * cols + c) * 3, wide, false);
        if (cols > 2) tie(r * cols * 3, (r * cols + cols - 1) * 3, wide * (cols - 1) * (this.stiff ? 1 : 0.86), false);
      }
      this.keepOut(balls);
    }
    // Cloth does not stretch: whatever is still too far from the row above is pulled in, and loses that speed
    for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 3, j = i - cols * 3, dx = now[i] - now[j], dy = now[i + 1] - now[j + 1], dz = now[i + 2] - now[j + 2], far = Math.hypot(dx, dy, dz), most = step * 1.06;
      if (far > most) { const k = 1 - most / far; now[i] -= dx * k; now[i + 1] -= dy * k; now[i + 2] -= dz * k; old[i] -= dx * k * 0.5; old[i + 1] -= dy * k * 0.5; old[i + 2] -= dz * k * 0.5; }
      // The end never cracks like a whip
      const mx = now[i] - old[i], my = now[i + 1] - old[i + 1], mz = now[i + 2] - old[i + 2], fast = Math.hypot(mx, my, mz) / dt;
      if (fast > TOP_SPEED) { const k = TOP_SPEED / fast; old[i] = now[i] - mx * k; old[i + 1] = now[i + 1] - my * k; old[i + 2] = now[i + 2] - mz * k; }
    }
    this.keepOut(balls);
  }
  draw() {
    const { now, rows, cols } = this, a = this.spots.array, n = this.outs.array;
    a.set(now);
    const at = (r, c, k) => now[(Math.max(0, Math.min(rows - 1, r)) * cols + Math.max(0, Math.min(cols - 1, c))) * 3 + k];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const ux = at(r + 1, c, 0) - at(r - 1, c, 0), uy = at(r + 1, c, 1) - at(r - 1, c, 1), uz = at(r + 1, c, 2) - at(r - 1, c, 2), vx = at(r, c + 1, 0) - at(r, c - 1, 0), vy = at(r, c + 1, 1) - at(r, c - 1, 1), vz = at(r, c + 1, 2) - at(r, c - 1, 2);
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1, i = (r * cols + c) * 3;
      n[i] = x / l; n[i + 1] = y / l; n[i + 2] = z / l;
    }
    this.spots.needsUpdate = this.outs.needsUpdate = true;
  }
}

export async function makeWren(scene) {
  const file = await load(), whole = new THREE.Group(), body = clone(file.scene), bones = {}, home = {};
  const looks = new Map();
  body.traverse((part) => {
    if (part.isBone) bones[part.name] = part;
    if (!part.isMesh) return;
    const name = part.material.name;
    if (!looks.has(name)) looks.set(name, material(name));
    part.material = looks.get(name);
    part.castShadow = part.receiveShadow = !GLOWS[name];
    part.frustumCulled = false;
  });
  body.position.y = -HIPS;
  whole.add(body);
  scene.add(whole);
  whole.updateMatrixWorld(true);
  // Every bone's turn while she stands with her arms out. A pose turns bones away from that.
  for (const [name, bone] of Object.entries(bones)) { const up = bone.parent.getWorldQuaternion(new THREE.Quaternion()); home[name] = { turn: bone.quaternion.clone(), up, back: up.clone().invert(), at: bone.position.clone() }; }
  const turn = new THREE.Quaternion(), angles = new THREE.Euler(), mixer = new THREE.AnimationMixer(body);

  const wren = {
    whole, body, bones, clips: file.animations, mixer, strips: [], wet,
    // Hangs something on a bone, at a spot on her standing body
    pin(bone, thing, at) { const b = bones[bone]; thing.position.copy(b.worldToLocal(new THREE.Vector3(at[0], at[1] - HIPS, at[2]).applyMatrix4(whole.matrixWorld))); b.add(thing); },
    // pose: { bone: [forward/back, twist, sideways] } in degrees, as seen from her: x to her left, y up, z ahead.
    // A name without _l or _r at the end that has both sides sets both, mirrored.
    pose(list) {
      mixer.stopAllAction();
      for (const [name, bone] of Object.entries(bones)) { bone.quaternion.copy(home[name].turn); bone.position.copy(home[name].at); }
      this.add(list);
    },
    add(list) {
      const one = (name, [x, y, z]) => { const { up, back } = home[name]; turn.setFromEuler(angles.set(x * RAD, y * RAD, z * RAD, 'YXZ')); bones[name].quaternion.premultiply(up).premultiply(turn).premultiply(back); };
      for (const [name, [x, y = 0, z = 0]] of Object.entries(list)) {
        if (name === 'fingers') { for (const finger of ['index', 'middle', 'ring', 'pinky']) for (const k of [1, 2, 3]) { one(`${finger}_0${k}_l`, [0, 0, -x]); one(`${finger}_0${k}_r`, [0, 0, x]); } continue; }
        if (bones[name]) one(name, [x, y, z]); else { one(name + '_l', [x, y, z]); one(name + '_r', [x, -y, -z]); }
      }
    },
    // A moment of one of the ready-made moves
    clip(name, at) { mixer.stopAllAction(); const action = mixer.clipAction(THREE.AnimationClip.findByName(file.animations, name)); action.play(); mixer.setTime(at); },
    // Lets the cloth move. wind: how the air moves past her
    blow(dt, time, wind, pull = 9.8, drag = 5.5) { this.push(dt, time, wind, pull, drag, this.shape()); },
    // The same for a whole picture, in small even steps, while she moves and turns. wind: how the air moves past her.
    // Without this the scarf is torn along once per picture, and shakes.
    live(dt, time, wind, pull, drag) {
      const steps = Math.min(16, Math.max(1, Math.round(dt * 120))), step = dt / steps, to = this.shape(), hang = this.strips.map((s) => s.hangs()), at = whole.position, was = this.last || { at: at.clone(), step, balls: to, hang };
      const by = [at.x - was.at.x, at.y - was.at.y, at.z - was.at.z], blend = (a, b, k) => b.map((v, i) => { const from = a[i] + by[i % 3]; return from + (v - from) * k; });
      // Wind and air never change from one moment to the next
      const air = this.air ||= { wind: wind.clone(), pull, drag }, soon = 1 - Math.exp(-dt / 0.3); air.wind.lerp(wind, soon); air.pull += (pull - air.pull) * soon; air.drag += (drag - air.drag) * soon;
      this.strips.forEach((s) => s.carry(by, step / was.step));
      const mixed = (a, b, k) => new THREE.Vector3(...blend(a.toArray(), b.toArray(), k));
      for (let i = 1; i <= steps; i++) {
        const k = i / steps, balls = k === 1 ? to : to.map(([a, size, b], n) => { const [a0, , b0] = was.balls[n]; return b ? [mixed(a0, a, k), size, mixed(b0, b, k)] : [mixed(a0, a, k), size]; });
        this.push(step, time - dt + step * i, air.wind, air.pull, air.drag, balls, this.strips.map((s, n) => blend(was.hang[n], hang[n], k)));
      }
      this.last = { at: at.clone(), step, balls: to, hang };
    },
    // Her body as the cloth feels it
    shape() {
      whole.updateMatrixWorld(true);
      const balls = [['Head', 0.17], ['spine_03', 0.17], ['spine_01', 0.165], ['pelvis', 0.17]].map(([b, r]) => [bones[b].getWorldPosition(new THREE.Vector3()), r]);
      balls[0][0].addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(bones.Head.getWorldQuaternion(turn)), 0.09);
      balls.push([bones.spine_03.localToWorld(pack.clone()), 0.17]);
      // Her legs, a little thicker on the right where the holster sits
      for (const [s, thick] of [['l', 0.105], ['r', 0.13]]) {
        const [hip, knee, foot] = ['thigh_', 'calf_', 'foot_'].map((n) => bones[n + s].getWorldPosition(new THREE.Vector3()));
        balls.push([hip, thick, knee], [knee, 0.085, foot]);
      }
      return this.body = balls;
    },
    push(dt, time, wind, pull, drag, balls, pinned = []) {
      const along = wind.lengthSq() > 0.01 ? wind.clone().normalize() : new THREE.Vector3(0, -1, 0), a = new THREE.Vector3(0.3, 0.2, 0.93).cross(along).normalize(), b = along.clone().cross(a);
      this.strips.forEach((strip, n) => { strip.waveA = a; strip.waveB = b; if (!strip.started) { strip.start(along); strip.started = true; } strip.move(dt, time + (strip.late || 0), wind, pull, drag, balls, pinned[n]); });
    },
    drawCloth() { this.strips.forEach((s) => s.draw()); },
    settle(seconds, wind, pull, drag, from = 0) { this.last = this.air = null; for (const s of this.strips) s.started = false; for (let t = 0; t < seconds; t += 1 / 120) this.blow(1 / 120, from + t, wind, pull, drag); this.drawCloth(); },
  };
  const pack = bones.spine_03.worldToLocal(new THREE.Vector3(0, 1.27 - HIPS, -0.18).applyMatrix4(whole.matrixWorld));   // the scarf slides over her backpack
  // The light on the case with the plans. It shows where she is when she is tiny.
  wren.light = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowPicture(), color: new THREE.Color(3.2, 1.25, 0.2), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  wren.pin('spine_03', wren.light, [0, 1.478, -0.30]);
  const strip = (options, late) => { const s = new Strip(wren, options); s.late = late; wren.strips.push(s); scene.add(s.mesh); };
  const row = (a, b, n) => Array.from({ length: n }, (_, i) => a.map((v, k) => v + (b[k] - v) * i / (n - 1)));
  strip({ bone: 'neck_01', row: row([0.035, 1.55, -0.135], [0.085, 1.46, -0.125], 5), long: 2.5, look: 'scarf', rows: 34, taper: -1.5 }, 0);
  strip({ bone: 'neck_01', row: row([0.06, 1.54, -0.128], [0.10, 1.46, -0.115], 5), long: 1.7, look: 'scarf', rows: 26, taper: -1.4 }, 0.7);
  strip({ bone: 'pelvis', row: row([-0.012, 0.905, -0.142], [-0.175, 0.905, -0.045], 5), long: 0.46, look: 'cloth', rows: 9, taper: -0.35, heavy: 2.2, stiff: 1, shade: 0.42 }, 0.3);
  strip({ bone: 'pelvis', row: row([0.012, 0.905, -0.142], [0.175, 0.905, -0.045], 5), long: 0.46, look: 'cloth', rows: 9, taper: -0.35, heavy: 2.2, stiff: 1, shade: 0.42 }, 1.1);
  return wren;
}
