// The outpost: white towers, domes, a hangar, solar panels and lights, all built from simple shapes.
import * as THREE from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Builder } from './builder.js';
import { makeRandom } from './noise.js';
import { FIRING_LINE } from '../data/range.js';

const PI = Math.PI;

function draw(size, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size, makeRandom(5));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

// Wall panels with seams, bolts, dust and streaks
function panels(base, seam, dirt) {
  return draw(512, (ctx, s, random) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, s, s);
    const cuts = [[0, 0, 256, 128], [256, 0, 256, 256], [0, 128, 128, 128], [128, 128, 128, 128], [0, 256, 256, 256], [256, 256, 128, 128], [384, 256, 128, 128], [256, 384, 256, 128]];
    for (const [x, y, w, h] of cuts) {
      ctx.fillStyle = `rgba(${random() > 0.5 ? '255,255,255' : '40,50,65'},${random() * 0.1})`;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = seam; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, w, h);
      ctx.fillStyle = seam;
      for (const [bx, by] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) { ctx.beginPath(); ctx.arc(x + bx, y + by, 2.4, 0, 7); ctx.fill(); }
    }
    for (let i = 0; i < 70; i++) {
      const x = random() * s, y = random() * s, long = 20 + random() * 120;
      const fade = ctx.createLinearGradient(0, y, 0, y + long);
      fade.addColorStop(0, dirt + (0.05 + random() * 0.16) + ')'); fade.addColorStop(1, dirt + '0)');
      ctx.fillStyle = fade; ctx.fillRect(x, y, 2 + random() * 7, long);
    }
  });
}

const solarCells = () => draw(256, (ctx, s) => {
  ctx.fillStyle = '#0c1a33'; ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#5c7391'; ctx.lineWidth = 2;
  for (let i = 0; i <= s; i += 32) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke(); }
});

function lightPool() {
  const map = draw(128, (ctx, s) => {
    const fade = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(0.35, 'rgba(150,150,150,1)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = fade; ctx.fillRect(0, 0, s, s);
  });
  return map;
}

const glow = (r, g, b) => Object.assign(new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) }), { glows: true });

export function makeOutpost(scene, groundAt) {
  const b = new Builder();
  const white = new THREE.MeshStandardMaterial({ map: panels('#dfe3e6', '#8d99a5', 'rgba(110,80,65,'), color: 0xb9bfc4, roughness: 0.7, metalness: 0.03 });
  const smoothWhite = new THREE.MeshStandardMaterial({ map: white.map, color: 0xb9bfc4, roughness: 0.55, metalness: 0.03 });
  const dark = new THREE.MeshStandardMaterial({ map: panels('#4b545e', '#262d35', 'rgba(150,105,80,'), roughness: 0.82, metalness: 0.12 });
  const orangePaint = new THREE.MeshStandardMaterial({ color: 0xc8622a, roughness: 0.6 });
  const canvas = new THREE.MeshStandardMaterial({ color: 0x6f624b, roughness: 1 });
  const solar = new THREE.MeshStandardMaterial({ map: solarCells(), roughness: 0.18, metalness: 0.5 });
  solar.tile = 2; dark.tile = 3;
  white.crisp = dark.crisp = true;
  const blue = glow(0.45, 1.7, 4.4), warm = glow(3.4, 1.9, 0.8), orange = glow(5, 1.3, 0.22);
  const blink = glow(6, 0.5, 0.25);
  const pools = [];
  const pool = (x, z, size, y = 0.03) => pools.push([x, y, z, size]);

  // ---------- Pieces ----------
  // Shapes made by spinning an outline around: [distance from the middle, height]
  const spin = (material, outline, x, y, z, sides, turn = 0) =>
    b.add(material, new THREE.LatheGeometry(outline.map(([r, h]) => new THREE.Vector2(r, h)), sides), x, y, z, { ry: turn });
  const ring = (material, x, y, z, r, h, sides = 12) => b.add(material, new THREE.CylinderGeometry(r, r, h, sides), x, y, z);

  function tower(x, z, tall, r) {
    const y = groundAt(x, z) - 0.3, top = y + tall;
    spin(dark, [[r * 1.75, 0], [r * 1.75, 0.9], [r * 1.45, 1.6], [0, 1.6]], x, y, z, 12);
    spin(white, [[r * 1.4, 1.5], [r * 1.05, tall * 0.16], [r * 0.86, tall * 0.45], [r * 0.8, tall * 0.76], [r * 1.05, tall * 0.8]], x, y, z, 12);
    // Four fins run up the sides
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 4, out = r * 1.02;
      b.add(white, new THREE.BoxGeometry(r * 0.5, tall * 0.72, r * 0.22), x + Math.cos(a) * out, y + tall * 0.37, z + Math.sin(a) * out, { ry: -a, rz: 0.012 * (i % 2 ? 1 : 1) });
      b.add(blue, new THREE.BoxGeometry(0.1, tall * 0.42, 0.1), x + Math.cos(a) * (out + r * 0.27), y + tall * 0.42, z + Math.sin(a) * (out + r * 0.27), { ry: -a });
    }
    for (const h of [0.2, 0.34, 0.48, 0.62]) ring(dark, x, y + tall * h, z, r * 1.04, 0.35);
    // The wide head with lit windows
    spin(white, [[r * 1.0, tall * 0.79], [r * 1.9, tall * 0.845], [r * 1.98, tall * 0.86]], x, y, z, 12);
    ring(warm, x, y + tall * 0.872, z, r * 1.86, tall * 0.026);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * PI * 2;
      b.add(dark, new THREE.BoxGeometry(0.16, tall * 0.032, 0.22), x + Math.cos(a) * r * 1.9, y + tall * 0.872, z + Math.sin(a) * r * 1.9, { ry: -a });
    }
    spin(white, [[r * 2.0, tall * 0.886], [r * 2.0, tall * 0.9], [r * 1.5, tall * 0.93], [r * 0.7, tall * 0.95], [r * 0.55, tall], [0, tall]], x, y, z, 12);
    ring(blue, x, y + tall * 0.893, z, r * 2.03, 0.12, 24);
    // Masts
    b.pipe(dark, [x, top, z], [x, top + tall * 0.2, z], 0.12);
    b.pipe(dark, [x + r * 0.35, top - 0.5, z], [x + r * 0.35, top + tall * 0.1, z], 0.07);
    b.box(dark, x, top + tall * 0.07, z, 1.6, 0.08, 0.08);
    b.box(dark, x, top + tall * 0.12, z, 0.08, 0.08, 1.2);
    b.add(blink, new THREE.SphereGeometry(0.24, 8, 6), x, top + tall * 0.2, z);
    b.solidRound(x, y, z, r * 1.5, tall * 0.8);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2; pool(x + Math.cos(a) * r * 2, z + Math.sin(a) * r * 2, r * 2.4); }
  }

  function dome(x, z, r) {
    const y = groundAt(x, z);
    spin(dark, [[r * 1.08, -0.3], [r * 1.08, 0.7], [r, 1.0]], x, y, z, 28);
    b.add(smoothWhite, new THREE.SphereGeometry(r, 28, 10, 0, PI * 2, 0, PI / 2), x, y + 0.9, z, { sy: 0.78 });
    for (let i = 0; i < 7; i++) {                       // ribs
      const rib = new THREE.TorusGeometry(r * 1.012, 0.09, 6, 22, PI);
      b.add(dark, rib, x, y + 0.9, z, { ry: (i / 7) * PI, sy: 0.78 });
    }
    ring(blue, x, y + 0.82, z, r * 1.07, 0.1, 28);
    ring(dark, x, y + 0.9 + r * 0.78, z, r * 0.2, 0.5);
    ring(warm, x, y + 1.02 + r * 0.78, z, r * 0.14, 0.4);
    b.solidRound(x, y, z, r * 1.05, r * 0.8);
  }

  // A round-topped corridor between two places
  function corridor(x1, z1, x2, z2, r) {
    const long = Math.hypot(x2 - x1, z2 - z1), turn = Math.atan2(x2 - x1, z2 - z1), x = (x1 + x2) / 2, z = (z1 + z2) / 2, y = groundAt(x, z);
    b.add(white, new THREE.CylinderGeometry(r, r, long, 14), x, y + r * 0.55, z, { rx: PI / 2, ry: 0, rz: -turn });
    const along = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn));
    for (let d = -long / 2 + 1; d < long / 2; d += 2.4) {
      b.add(dark, new THREE.TorusGeometry(r * 1.03, 0.08, 5, 14), x + along.x * d, y + r * 0.55, z + along.z * d, { ry: turn });
    }
    for (let i = 0; i < 6; i++) {                       // solid along its length
      const t = (i + 0.5) / 6; b.solidBox(x1 + (x2 - x1) * t, y, z1 + (z2 - z1) * t, Math.max(r * 2, Math.abs(x2 - x1) / 6), r * 1.5, Math.max(r * 2, Math.abs(z2 - z1) / 6));
    }
  }

  function hangar(x, z, wide, long) {                   // opens toward +z
    const y = groundAt(x, z), r = wide / 2;
    b.add(white, new THREE.CylinderGeometry(r, r, long, 20, 1, false, PI / 2, PI), x, y, z, { rx: PI / 2, sz: 0.8 });
    for (let i = 0; i <= 6; i++) b.add(dark, new THREE.TorusGeometry(r * 1.02, 0.18, 6, 20, PI), x, y, z - long / 2 + (long / 6) * i, { sy: 0.8 });
    b.box(dark, x, y, z + long / 2 + 0.05, wide * 0.62, r * 0.6, 0.3);
    for (let i = 0; i < 4; i++) b.box(warm, x, y + 0.5 + i * r * 0.14, z + long / 2 + 0.2, wide * 0.52, 0.12, 0.08);
    for (const s of [-1, 1]) { b.box(blue, x + s * wide * 0.33, y, z + long / 2 + 0.25, 0.14, r * 0.6, 0.1); pool(x + s * wide * 0.3, z + long / 2 + 3, 7); }
    b.box(orangePaint, x, y + r * 0.63, z + long / 2 + 0.12, wide * 0.66, 0.35, 0.3);
    b.solidBox(x, y, z, wide, r * 0.7, long);
  }

  function lamp(x, z) {
    const y = groundAt(x, z);
    b.pipe(dark, [x, y, z], [x, y + 3.1, z], 0.06, 6);
    b.box(dark, x, y, z, 0.35, 0.3, 0.35);
    b.box(blue, x, y + 2.5, z, 0.16, 0.6, 0.16);
    pool(x, z, 6, y + 0.03);
    b.solidBox(x, y, z, 0.3, 3, 0.3);
  }

  function crate(x, y, z, w, h, d, material = white) {
    b.box(material, x, y, z, w - 0.06, h, d - 0.06);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(dark, x + sx * (w / 2 - 0.05), y, z + sz * (d / 2 - 0.05), 0.1, h, 0.1);
    b.solidBox(x, y, z, w, h, d);
  }

  // ---------- The layout ----------
  // The gap between the towers lines up with the sunrise when seen from the firing line.
  tower(-24, -14, 52, 3.4);
  tower(30, -46, 33, 2.5);
  tower(20, 50, 24, 2.1);
  dome(-2, 24, 8.5); dome(-20, 32, 6.5); dome(-19, 12, 5);
  corridor(-9, 27, -15, 29.5, 1.7); corridor(-16, 16, -9, 20, 1.5);
  hangar(-44, -44, 20, 28);
  for (const [x, z] of [[33, 2], [28, -5], [23, -12], [18, 5], [12, -3], [40, -7], [36, 24], [12, 14]]) lamp(x, z);

  // Landing pad
  const pad = [0, -16];
  b.add(dark, new THREE.CylinderGeometry(8.6, 8.9, 0.3, 8), pad[0], 0.15, pad[1], { ry: PI / 8 });
  b.add(orangePaint, new THREE.RingGeometry(5.4, 5.8, 40), pad[0], 0.312, pad[1], { rx: -PI / 2 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + PI / 8, x = pad[0] + Math.cos(a) * 8, z = pad[1] + Math.sin(a) * 8;
    b.box(blue, x, 0.3, z, 0.26, 0.18, 0.26); pool(x, z, 3, 0.33);
  }
  b.solidRound(pad[0], 0, pad[1], 8.5, 0.3);
  b.solidBox(pad[0], 0.3, pad[1], 1.5, 3, 1.5);
  const beaconBox = b.solids.at(-1);
  // Low walls around the pad: tall enough to hide behind when crouching, low enough to shoot over
  for (const [x, z, w, d] of [[7.2, -14.2, 0.45, 3.6], [4.6, -9.6, 2.6, 0.45], [2.4, -23, 3.6, 0.45], [7.4, -20, 0.45, 2.4]]) {
    b.box(white, x, 0, z, w, 1.45, d); b.box(dark, x, 1.45, z, w + 0.1, 0.08, d + 0.1);
    b.box(blue, x, 0.55, z, w > d ? w - 0.4 : w + 0.03, 0.05, w > d ? d + 0.03 : d - 0.4);
    b.solidBox(x, 0, z, w, 1.53, d);
  }

  // Solar field, tilted toward the sunrise
  for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) {
    const x = -58 + i * 6.4, z = 46 + row * 8, y = groundAt(x, z);
    b.add(solar, new THREE.BoxGeometry(5.8, 0.12, 3.4), x, y + 1.9, z, { rx: -0.75, ry: 0.35 });
    b.pipe(dark, [x, y - 0.5, z], [x, y + 1.8, z], 0.12);
    b.solidBox(x, y, z, 5, 2.6, 2.4);
  }

  // Fuel tanks and pipes
  for (let i = 0; i < 3; i++) {
    const x = 6 + i * 5, z = -46;
    b.add(smoothWhite, new THREE.CapsuleGeometry(1.7, 4, 6, 16), x, 3.4, z);
    ring(orangePaint, x, 3.9, z, 1.74, 0.5, 20); ring(dark, x, 0.3, z, 1.9, 0.6, 16);
    b.pipe(dark, [x, 0.5, z + 1.6], [x, 0.5, z + 5], 0.16);
    b.solidRound(x, 0, z, 1.7, 6.5);
  }
  b.pipe(dark, [5, 0.5, -41], [24, 0.5, -41], 0.2);

  // Things to climb, jump on and duck under
  crate(5, 0, 1, 1.6, 0.5, 1.6); crate(6.6, 0, 1, 1.6, 1, 1.6); crate(8.4, 0, 1, 2, 2, 2, orangePaint);
  for (const x of [-7.6, -4.4]) { b.box(dark, x, 0, 1, 0.3, 1.9, 1.2); b.solidBox(x, 0, 1, 0.3, 1.9, 1.2); }
  b.box(white, -6, 1.35, 1, 2.9, 0.55, 1.2); b.solidBox(-6, 1.35, 1, 2.9, 0.55, 1.2);

  // ---------- The firing line ----------
  const line = FIRING_LINE;
  b.box(dark, line.x - 1, 0, line.z, 9, line.y, 13); b.solidBox(line.x - 1, 0, line.z, 9, line.y, 13);
  const wall = line.x + 3.2;
  b.box(white, wall, line.y, line.z, 0.5, 0.68, 13); b.box(dark, wall, line.y + 0.68, line.z, 0.62, 0.07, 13.1);
  b.box(blue, wall - 0.27, line.y + 0.1, line.z, 0.03, 0.05, 12.6);
  b.solidBox(wall, line.y, line.z, 0.5, 0.92, 13);          // includes the sandbags
  for (const s of [-1, 1]) {
    b.box(dark, wall, 0, line.z + s * 6.6, 0.7, 1.5, 0.4); b.box(blue, wall, 1.5, line.z + s * 6.6, 0.3, 0.1, 0.3); pool(wall + 1, line.z + s * 6.6, 5);
  }
  // Sandbags along the wall to rest on
  for (let i = 0; i < 13; i++) {
    b.add(canvas, new THREE.SphereGeometry(1, 12, 8), wall + (i % 2) * 0.03, line.y + 0.83, line.z - 6 + i, { sx: 0.19, sy: 0.115, sz: 0.56, ry: (i % 3 - 1) * 0.06 });
  }

  // ---------- Far landmarks ----------
  // A colossal relay spire beyond the last target
  const far = [1330, -330], fy = groundAt(...far);
  spin(dark, [[30, -20], [16, 60], [9, 150], [5, 260], [0, 300]], far[0], fy, far[1], 8);
  ring(dark, far[0], fy + 150, far[1], 24, 4, 24); ring(warm, far[0], fy + 150, far[1], 24.4, 1.2, 24); ring(dark, far[0], fy + 205, far[1], 15, 3, 24);
  for (const h of [75, 180, 240, 300]) b.add(blink, new THREE.SphereGeometry(2.2, 8, 6), far[0] - 11 * (1 - h / 340), fy + h, far[1]);

  const meshes = b.finish(scene);

  // Light on the ground around lamps
  const spots = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({
    map: lightPool(), color: new THREE.Color(0.1, 0.32, 0.75), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), pools.length);
  const place = new THREE.Matrix4();
  pools.forEach(([x, y, z, size], i) => spots.setMatrixAt(i, place.makeScale(size, 1, size).setPosition(x, y, z)));
  scene.add(spots);

  // ---------- Moving parts ----------
  const dish = new Builder();
  const bowl = new THREE.LatheGeometry([[0, 0], [2, 0.3], [4, 1.2], [5.6, 2.6], [5.7, 2.6], [4, 1.0], [0, -0.25]].map(([r, h]) => new THREE.Vector2(r, h)), 24);
  dish.add(smoothWhite, bowl, 0, 0, 0, { rx: 0.95 });
  dish.pipe(dark, [0, 0, 0], [0, 2.4, 3.3], 0.1); dish.box(blink, 0, 2.3, 3.3, 0.3, 0.3, 0.3); dish.box(dark, 0, -1.6, -0.6, 1.6, 1.8, 1.6);
  const radar = new THREE.Group();
  dish.finish(radar);
  const radarAt = [-46, 2], ry = groundAt(...radarAt);
  radar.position.set(radarAt[0], ry + 8.5, radarAt[1]);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.6, 7.4, 10), dark);
  mast.position.set(radarAt[0], ry + 3.4, radarAt[1]);
  mast.castShadow = true;
  scene.add(radar, mast);
  b.solidRound(radarAt[0], ry, radarAt[1], 1.5, 7);

  // Orange light turning on top of the beacon
  const lamps = new THREE.Group();
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.22), orange); m.position.x = s * 0.62; lamps.add(m); }
  lamps.position.set(pad[0], 3.35, pad[1]);
  scene.add(lamps);

  // A beam of light into the sky, and a ring of light over the ground, for when the beacon is restarted
  const beamInfo = { power: { value: 0 }, time: { value: 0 } };
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 0.9, 700, 24, 1, true).translate(0, 350, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: beamInfo,
    vertexShader: `varying vec3 vN, vEye; varying float vHigh;
      void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vEye = -p.xyz; vHigh = position.y; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float power, time; varying vec3 vN, vEye; varying float vHigh;
      void main() {
        float core = pow(abs(dot(normalize(vN), normalize(vEye))), 2.0);
        float waves = 0.8 + 0.2 * sin(vHigh * 0.35 - time * 14.0);
        gl_FragColor = vec4(vec3(0.5, 1.6, 3.6) * core * waves * power * smoothstep(700.0, 120.0, vHigh), 1.0);
      }` }));
  beam.position.set(pad[0], 3.2, pad[1]);
  beam.frustumCulled = false;
  const wave = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 72).rotateX(-PI / 2), new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.6, 2, 4.4), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
  wave.position.set(pad[0], 0.7, pad[1]);
  beam.visible = wave.visible = false;
  scene.add(beam, wave);
  const beaconGlass = blue.clone();
  let power = 1, lit = false, litFor = 0;

  // ---------- Models made by other people (see CREDITS.md) ----------
  const beaconLooks = {
    mat15: white, mat16: dark, mat17: dark, mat22: dark, mat23: dark, mat24: beaconGlass, mat8: orange,
  };
  new OBJLoader().load('assets/beacon/beacon.obj', (model) => {
    model.traverse((part) => {
      if (!part.isMesh) return;
      const pick = (m) => beaconLooks[m.name] || dark;
      part.material = Array.isArray(part.material) ? part.material.map(pick) : pick(part.material);
      part.castShadow = part.receiveShadow = true;
    });
    model.scale.setScalar(1.9);
    model.position.set(pad[0], 0.3 + 0.78 * 1.9, pad[1]);
    scene.add(model);
  }, undefined, () => { /* the game works without it */ });

  const loader = new GLTFLoader();
  // Many copies of a model, each drawn together with its twins
  function copies(file, spotsList, look = () => {}) {
    loader.load(encodeURI(file), ({ scene: model }) => {
      model.updateMatrixWorld(true);
      model.traverse((part) => {
        if (!part.isMesh) return;
        look(part.material);
        const many = new THREE.InstancedMesh(part.geometry, part.material, spotsList.length);
        spotsList.forEach(([x, y, z, size, turn], i) => {
          const at = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(size, size, size));
          many.setMatrixAt(i, at.multiply(part.matrixWorld));
        });
        many.castShadow = many.receiveShadow = true;
        many.computeBoundingSphere();
        scene.add(many);
      });
    }, undefined, () => { /* the game works without it */ });
  }
  const boxes = [[line.x - 4.4, line.y, line.z - 5.3, 1.1, 0.1], [line.x - 4.5, line.y, line.z - 4.0, 0.9, 0.5], [line.x - 4.4, line.y, line.z + 5.3, 1.1, -0.2],
    [27, 0, 14, 1.4, 0.3], [28.6, 0, 15, 1.4, 0.1], [27.6, 1.4, 14.5, 1.1, 0.7], [8, 0, 36, 1.4, 0], [9.6, 0, 36.4, 1.4, 0.2], [-34, 0, -26, 1.6, 0.4], [-32, 0, -27.4, 1.6, 0.1], [14, 0, -30, 1.4, 0.9]];
  copies('assets/Scifi Crate by Nick Slough - l6YIg14bt6.glb', boxes.map(([x, y, z, size, turn]) => {
    b.solidBox(x, y, z, size, size, size);
    return [x, y + size * 0.49, z, size / 0.415, turn];
  }), (m) => { m.roughness = 0.6; m.metalness = 0.2; });
  const cranes = [[430, -205, 4.2, 0.7], [690, 268, 5, 2.5], [470, -235, 3.4, 2.0]];
  copies('assets/Crane by J-Toastie - gCcpjaxFdv.glb', cranes.map(([x, z, size, turn]) => [x, groundAt(x, z) - 1, z, size, turn]));

  let time = 0;
  return {
    solids: b.solids, meshes, beaconBox,
    // power goes from 0 (dark) to 1. lit turns on the beam.
    setBeacon(newPower, beamOn = false) {
      power = newPower;
      if (beamOn && !lit) litFor = 0;
      lit = beamOn;
    },
    update(dt) {
      time += dt;
      lamps.rotation.y += dt * (0.4 + power * 1.6 + (lit ? 5 : 0));
      lamps.visible = power > 0;
      const flicker = power > 0 && power < 1 ? 0.75 + 0.25 * Math.sin(time * (6 + power * 22)) : 1;
      beaconGlass.color.setRGB(0.45, 1.7, 4.4).multiplyScalar((0.03 + power * 0.97) * flicker);
      litFor += dt;
      beam.visible = lit;
      beamInfo.time.value = time;
      beamInfo.power.value = Math.min(1, litFor * 2) * (1 + 2.5 * Math.exp(-litFor * 2));
      wave.visible = lit && litFor < 3;
      if (wave.visible) { wave.scale.setScalar(1 + litFor * 75); wave.material.opacity = 1 - litFor / 3; }
      radar.rotation.y = time * 0.25;
      blink.color.setRGB(6, 0.5, 0.25).multiplyScalar(time % 2 < 1.1 ? 1 : 0.06);
    },
  };
}
