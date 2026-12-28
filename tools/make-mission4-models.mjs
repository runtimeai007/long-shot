// Makes the Mission 4 models in assets/mission4 from the 3D design "Mission 4 set".
//
// It needs:
// - set.json, the design's shapes, colors and places. The 3D Builds design writes it with its export command.
// - the same npm packages as make-mission3-models.mjs, installed OUTSIDE this repository:
//   npm install @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer
//
// Run it with: node tools/make-mission4-models.mjs SET.JSON FOLDER-WITH-NODE_MODULES
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

const [, , setFile, packages] = process.argv;
const need = createRequire(join(resolve(packages), 'x.js'));
const load = (name) => import(pathToFileURL(need.resolve(name)).href);
const { Document, NodeIO } = await load('@gltf-transform/core');
const { KHRMaterialsEmissiveStrength } = await load('@gltf-transform/extensions');
const { weldPrimitive, simplifyPrimitive, compactPrimitive, prune, dedup } = await load('@gltf-transform/functions');
const { MeshoptSimplifier } = await load('meshoptimizer');
await MeshoptSimplifier.ready;

const OUT = fileURLToPath(new URL('../assets/mission4/', import.meta.url));
mkdirSync(OUT, { recursive: true });
const set = JSON.parse(readFileSync(setFile, 'utf8'));
const bodies = new Map(set.bodies.map((b) => [b.id.split('#')[1], b]));

// The design uses millimeters with z up and its front toward -y. The game uses meters with y up and faces +z.
const place = ([x, y, z]) => [x / 1000, z / 1000, -y / 1000];
const aim = ([x, y, z]) => [x, z, -y];

// ---------- Paint ----------
// color in the design: [name, color in the game, roughness, metalness, picture]
const LOOKS = {
  '#4f8391': ['teal_paint', '#5f97a6', 0.6, 0.1, 'worn'], '#9a5434': ['rust', '#a8603d', 0.85, 0.15, 'worn'], '#c8622a': ['orange_paint', '#d56a2f', 0.55, 0.1, 'worn'],
  '#cf8a2b': ['ochre_paint', '#dd9836', 0.6, 0.08, 'worn'], '#6d8257': ['green_paint', '#7b9163', 0.65, 0.08, 'worn'], '#b23a2c': ['red_paint', '#c24535', 0.55, 0.1, 'worn'],
  '#3a424b': ['dark_metal', '#4a535d', 0.7, 0.2, 'worn'], '#2f363e': ['darker_metal', '#3b434c', 0.7, 0.2, 'worn'], '#59636e': ['gray_metal', '#6d7884', 0.55, 0.3, 'worn'], '#8a949e': ['steel', '#9aa4ae', 0.4, 0.5, 'worn'],
  '#2b2e32': ['rubber', '#2b2e32', 0.95, 0], '#7a5540': ['leather', '#7a5540', 0.8, 0], '#9a8a66': ['canvas', '#9a8a66', 1, 0], '#27445c': ['window', '#27445c', 0.12, 0.4], '#1c2430': ['black_glass', '#121a24', 0.2, 0.2],
  '#ece6d6': ['cream', '#ece6d6', 0.55, 0.02], '#f0b93a': ['yellow_paint', '#f0b93a', 0.5, 0.02],
  '#9b7650': ['wood', '#b48b62', 0.95, 0, 'wood'], '#80603f': ['old_wood', '#967249', 0.95, 0, 'wood'], '#a4714f': ['red_rock', '#c08358', 1, 0, 'stone'], '#6a6470': ['ore', '#7c7584', 0.9, 0.05, 'stone'],
};
// The same kind of glow as js/pieces.js
const GLOWS = { '#5cc3ff': ['blue_glow', [0.45, 1.7, 4.4]], '#ff9a2e': ['orange_glow', [5, 1.3, 0.22]], '#ffd9a0': ['warm_glow', [3.4, 1.9, 0.8]], '#ff4b36': ['red_glow', [6, 0.5, 0.25]] };
// How many meters one picture covers
const WIDE = { worn: 1.3, wood: 1.1, stone: 2.2 };
const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

// ---------- Pictures made by code ----------
const SIZE = 256;
function png(pixel) {
  // Colors go in steps of 3, which makes the file smaller, and nobody sees it.
  const rows = Buffer.alloc((SIZE * 3 + 1) * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) pixel(x / SIZE, y / SIZE).forEach((v, k) => { rows[y * (SIZE * 3 + 1) + 1 + x * 3 + k] = Math.max(0, Math.min(255, Math.round(v * 85) * 3)); });
  const chunk = (name, data) => { const body = Buffer.concat([Buffer.from(name), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(SIZE); head.writeUInt32BE(SIZE, 4); head.set([8, 2, 0, 0, 0], 8);
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}
// Smooth random bumps from -1 to 1 that repeat after `across` and `up` steps, so the picture tiles
const dice = (x, y, seed) => { const v = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
function bumps(u, v, across, up, seed) {
  const x = u * across, y = v * up, i = Math.floor(x), j = Math.floor(y), s = (t) => t * t * (3 - 2 * t), a = s(x - i), b = s(y - j), at = (p, q) => dice((p + across) % across, (q + up) % up, seed);
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}
const PICTURES = {
  // Old paint: faded patches, streaks that run down, chips and thin scratches, with red dust in it
  worn: () => png((u, v) => {
    const patches = bumps(u, v, 3, 3, 1) * 0.55 + bumps(u, v, 8, 8, 2) * 0.3 + bumps(u, v, 30, 30, 3) * 0.15, streaks = bumps(u, v, 34, 3, 4) * (0.5 + 0.5 * bumps(u, v, 4, 4, 5));
    const chips = bumps(u, v, 14, 14, 6) * 0.6 + bumps(u, v, 40, 40, 7) * 0.5, scratch = bumps(u, v, 6, 6, 10) > 0.25 ? Math.max(0, 1 - Math.abs(bumps(u, v, 5, 9, 8) + bumps(u, v, 3, 2, 9) * 0.6) / 0.018) : 0;
    const chip = chips > 0.62 ? 0.32 : 0, light = 0.84 + patches * 0.12 + streaks * 0.07 - chip + scratch * 0.16, dust = Math.max(0, patches * 0.5 - streaks * 0.3);
    return [light + dust * 0.06, light - dust * 0.03 - chip * 0.12, light - dust * 0.13 - chip * 0.18];
  }),
  // The grain runs along v
  wood: () => png((u, v) => {
    const grain = bumps(u, v, 30, 2, 1) * 0.5 + bumps(u, v, 64, 5, 2) * 0.35 + bumps(u, v, 5, 3, 3) * 0.35, split = Math.abs(bumps(u, v, 9, 2, 4)), light = 0.78 + grain * 0.2 - 0.38 * Math.max(0, 1 - split / 0.05);
    return [light, light * 0.96, light * 0.9];
  }),
  stone: () => png((u, v) => {
    const patches = bumps(u, v, 4, 4, 1) * 0.5 + bumps(u, v, 9, 9, 2) * 0.3 + bumps(u, v, 22, 22, 3) * 0.2, grain = bumps(u, v, 80, 80, 4);
    const crack = Math.abs(bumps(u, v, 5, 8, 5) + bumps(u, v, 13, 16, 6) * 0.45), layers = bumps(u, v, 2, 26, 7);
    const light = 0.74 + patches * 0.24 + layers * 0.1 + grain * 0.05 - 0.36 * Math.max(0, 1 - crack / 0.055);
    return [light, light * (0.97 + patches * 0.03), light * (0.94 + patches * 0.06)];
  }),
};
const picture = (doc, name) => doc.getRoot().listTextures().find((t) => t.getName() === name) || doc.createTexture(name).setMimeType('image/png').setImage(PICTURES[name]());

function material(doc, color, names, dim) {
  const known = doc.getRoot().listMaterials().find((m) => m.getExtras().color === color);
  if (known) return known;
  const made = doc.createMaterial().setExtras({ color });
  if (GLOWS[color]) {
    const [name, light] = GLOWS[color], strength = Math.max(...light) * (dim[color] || 1), extension = doc.createExtension(KHRMaterialsEmissiveStrength);
    return made.setName(names[color] || name).setBaseColorFactor([0, 0, 0, 1]).setRoughnessFactor(1).setMetallicFactor(0)
      .setEmissiveFactor(light.map((v) => v / Math.max(...light))).setExtension('KHR_materials_emissive_strength', extension.createEmissiveStrength().setEmissiveStrength(strength));
  }
  if (!LOOKS[color]) throw new Error('no paint for ' + color);
  const [name, paint, rough, metal, map] = LOOKS[color];
  made.setName(names[color] || name).setBaseColorFactor([...linear(paint), 1]).setRoughnessFactor(rough).setMetallicFactor(metal);
  return map ? made.setBaseColorTexture(picture(doc, map)) : made;
}

// ---------- Turning ----------
const times = ([a, b, c, d], [e, f, g, h]) => [d * e + a * h + b * g - c * f, d * f - a * g + b * h + c * e, d * g + a * f - b * e + c * h, d * h - a * e - b * f - c * g];
const back = ([x, y, z, w]) => [-x, -y, -z, w];
const spin = (q, [x, y, z]) => times(times(q, [x, y, z, 0]), back(q)).slice(0, 3);
const about = (axis, r) => { const s = Math.sin(r / 2); return [axis === 'x' ? s : 0, axis === 'y' ? s : 0, axis === 'z' ? s : 0, Math.cos(r / 2)]; };
const STILL = [0, 0, 0, 1];

// ---------- Shapes ----------
const raw = (text) => { const b = Buffer.from(text, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const turnBy = (m, [x, y, z], w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];

// Puts a picture on a shape from the side each triangle faces. Wood grain follows the long way of each face.
function pictured(P, N, index, map) {
  const root = Int32Array.from({ length: P.length / 3 }, (_, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }, boxes = new Map();
  if (map === 'wood') {
    for (let t = 0; t < index.length; t += 3) { const a = find(index[t]); root[find(index[t + 1])] = a; root[find(index[t + 2])] = a; }
    for (let i = 0; i < root.length; i++) {
      const r = find(i), b = boxes.get(r) || boxes.set(r, [9e9, 9e9, 9e9, -9e9, -9e9, -9e9]).get(r);
      for (const k of [0, 1, 2]) { b[k] = Math.min(b[k], P[i * 3 + k]); b[k + 3] = Math.max(b[k + 3], P[i * 3 + k]); }
    }
  }
  const at = [], way = [], uv = [], out = [], seen = new Map();
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => index[t + k] * 3), e = [0, 1, 2].map((k) => P[b + k] - P[a + k]), f = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]].map(Math.abs), side = n.indexOf(Math.max(...n));
    let [U, V] = [[2, 1], [0, 2], [0, 1]][side], slide = 0;
    if (map === 'wood') { const x = boxes.get(find(index[t])); if (x[U + 3] - x[U] > x[V + 3] - x[V]) [U, V] = [V, U]; slide = (x[0] + x[1] * 3 + x[2]) * 0.37; }
    for (const i of [a, b, c]) {
      const key = i * 9 + U * 3 + V;
      if (!seen.has(key)) { seen.set(key, at.length / 3); at.push(P[i], P[i + 1], P[i + 2]); way.push(N[i], N[i + 1], N[i + 2]); uv.push(P[i + U] / WIDE[map] + slide, -P[i + V] / WIDE[map] + slide); }
      out.push(seen.get(key));
    }
  }
  return { P: at, N: way, I: out, uv };
}

// Joins the named parts into one mesh, with one piece for each color. The mesh is stored as seen from the node it hangs on.
// Round parts have far more triangles than a game needs, so each part may move by up to `slack` meters to lose some.
// dust: how high above the ground, in meters, the red dust reaches. dim: makes a glow weaker, so the dials don't dazzle the driver.
function mesh(doc, name, parts, at, ground, turn, slack, names, dust, dim) {
  const byColor = new Map(), buffer = doc.getRoot().listBuffers()[0], undo = back(turn);
  const list = (type, data) => doc.createAccessor().setType(type).setArray(data).setBuffer(buffer);
  for (const id of parts) {
    const body = bodies.get(id), shape = body && set.shapes[body.shape];
    if (!shape) throw new Error('missing ' + id);
    const p = new Float32Array(raw(shape.positions)), n = new Float32Array(raw(shape.normals)), index = new Uint32Array(raw(shape.indices));
    const P = new Float32Array(p.length), N = new Float32Array(n.length);
    let size = 0;
    for (let i = 0; i < p.length; i += 3) {
      P.set(spin(undo, place(turnBy(body.matrix, p.subarray(i, i + 3), 1).map((v, k) => v - at[k]))), i);
      const way = spin(undo, aim(turnBy(body.matrix, n.subarray(i, i + 3), 0))), long = Math.hypot(...way) || 1;
      N.set(way.map((v) => v / long), i);
    }
    for (const k of [0, 1, 2]) { let lo = Infinity, hi = -Infinity; for (let i = k; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); } size = Math.max(size, hi - lo); }
    const prim = doc.createPrimitive().setAttribute('POSITION', list('VEC3', P)).setAttribute('NORMAL', list('VEC3', N)).setIndices(list('SCALAR', index));
    if (slack) { weldPrimitive(prim); simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: 0, error: slack / size, lockBorder: false }); compactPrimitive(prim); }
    let part = { P: prim.getAttribute('POSITION').getArray(), N: prim.getAttribute('NORMAL').getArray(), I: prim.getIndices().getArray() };
    prim.dispose();
    const map = LOOKS[body.color]?.[4];
    if (map) part = pictured(part.P, part.N, part.I, map);
    (byColor.get(body.color) || byColor.set(body.color, []).get(body.color)).push(part);
  }
  // Wheels get the same dust all around, because they turn.
  const made = doc.createMesh(name), rolls = /^(wheel|axle)/.test(name);
  for (const [color, all] of byColor) {
    const P = [], N = [], I = [], uv = [], shade = [];
    for (const part of all) { const v = P.length / 3; for (const x of part.P) P.push(x); for (const x of part.N) N.push(x); for (const i of part.I) I.push(i + v); for (const x of part.uv || []) uv.push(x); }
    const prim = doc.createPrimitive().setMaterial(material(doc, color, names, dim)).setIndices(list('SCALAR', P.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I)))
      .setAttribute('POSITION', list('VEC3', new Float32Array(P))).setAttribute('NORMAL', list('VEC3', new Float32Array(N)));
    if (uv.length) prim.setAttribute('TEXCOORD_0', list('VEC2', new Float32Array(uv)));
    if (dust && !GLOWS[color]) {
      for (let i = 0; i < P.length; i += 3) { const y = (rolls ? 0 : spin(turn, P.slice(i, i + 3))[1]) + (at[2] - ground) / 1000, t = 1 - Math.min(1, Math.max(0, y) / dust); shade.push(1 - 0.22 * t, 1 - 0.36 * t, 1 - 0.5 * t); }
      prim.setAttribute('COLOR_0', list('VEC3', new Float32Array(shade)));
    }
    made.addPrimitive(prim);
  }
  return made;
}

// tree: { name, at: the point it turns about in the design's mm, turn: how it stands, parts, share: uses another node's mesh, kids }
async function write(file, origin, tree, { slack = 0, clips = () => [], extras = {}, names = {}, dust = 0, dim = {} } = {}) {
  const doc = new Document(), nodes = {}, scene = doc.createScene(), top = doc.createNode(file).setExtras(extras);
  doc.createBuffer(); doc.getRoot().setDefaultScene(scene); scene.addChild(top);
  const add = ({ name, at = [0, 0, 0], turn = STILL, parts = [], share, kids = [] }, parent, from, stood) => {
    const node = nodes[name] = doc.createNode(name).setTranslation(spin(back(stood), place(at.map((v, i) => v - from[i])))).setRotation(times(back(stood), turn));
    if (share) node.setMesh(nodes[share].getMesh());
    else if (parts.length) node.setMesh(mesh(doc, name, parts, at.map((v, i) => v + origin[i]), origin[2], turn, slack, names, dust, dim));
    parent.addChild(node);
    for (const kid of kids) add(kid, node, at, turn);
  };
  add(tree, top, [0, 0, 0], STILL);
  for (const { name, tracks } of clips(nodes)) {
    const clip = doc.createAnimation(name), buffer = doc.getRoot().listBuffers()[0];
    for (const { node, path, times: at, values } of tracks) {
      const sampler = doc.createAnimationSampler().setInterpolation('LINEAR').setInput(doc.createAccessor().setType('SCALAR').setArray(new Float32Array(at)).setBuffer(buffer))
        .setOutput(doc.createAccessor().setType(path === 'rotation' ? 'VEC4' : 'VEC3').setArray(new Float32Array(values.flat())).setBuffer(buffer));
      clip.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(nodes[node]).setTargetPath(path).setSampler(sampler));
    }
  }
  await doc.transform(dedup(), prune({ keepExtras: true, keepLeaves: true }));
  await new NodeIO().registerExtensions([KHRMaterialsEmissiveStrength]).write(join(OUT, file + '.glb'), doc);
  let triangles = 0;
  for (const node of doc.getRoot().listNodes()) for (const p of node.getMesh()?.listPrimitives() || []) triangles += p.getIndices().getCount() / 3;
  console.log(file.padEnd(16), triangles, 'triangles', doc.getRoot().listAnimations().map((a) => a.getName()).join(', '));
}

const w = (prefix, ...names) => names.map((n) => prefix + '.' + n);
const group = (prefix, ...leave) => [...bodies.keys()].filter((id) => (id === prefix || id.startsWith(prefix + '.')) && !leave.some((l) => id.startsWith(prefix + '.' + l)));
const wave = (points, seconds, make) => { const at = [], values = []; for (let i = 0; i <= points; i++) { at.push(seconds * i / points); values.push(make(i / points)); } return { times: at, values }; };
const rolling = (name, node, seconds) => [{ name, tracks: [{ node, path: 'rotation', ...wave(8, seconds, (p) => about('z', 2 * Math.PI * p)) }] }];

// ---------- Buggy ----------
// The steering wheel turns about its own y, which leans back toward the driver.
await write('buggy', [-4600, -1200, 0], { name: 'body', parts: group('buggy', 'wheel', 'knuckle', 'steering_wheel'), kids: [
  { name: 'steering_wheel', at: [280, -200, 1010], turn: about('x', (28 - 90) * Math.PI / 180), parts: ['buggy.steering_wheel'] },
  { name: 'steer_left', at: [770, -1250, 450], parts: ['buggy.knuckle_left'], kids: [{ name: 'wheel_front_left', at: [820, -1250, 450], parts: group('buggy.wheel_front_left') }] },
  { name: 'steer_right', at: [-770, -1250, 450], parts: ['buggy.knuckle_right'], kids: [{ name: 'wheel_front_right', at: [-820, -1250, 450], parts: group('buggy.wheel_front_right') }] },
  { name: 'wheel_rear_left', at: [820, 1250, 450], share: 'wheel_front_left' }, { name: 'wheel_rear_right', at: [-820, 1250, 450], share: 'wheel_front_right' },
  { name: 'wheel_spare', at: [0, 1745, 1285], turn: about('y', Math.PI / 2), share: 'wheel_front_left' },
  { name: 'driver_eye', at: [280, 360, 1440] }, { name: 'pip_seat', at: [-290, 230, 690] },
] }, { slack: 0.005, dust: 0.8, dim: { '#ff9a2e': 0.2 }, extras: { wheelRadius: 0.45, steerLimit: 27 } });

// ---------- Robot motorbike ----------
// The fork turns about its own y, which leans like the neck of a real bike.
const lean = -Math.atan2(0.23, 0.973);
await write('robot-bike', [-1900, -2600, 0], { name: 'body', parts: group('bike', 'wheel', 'fork', 'head', 'mask', 'eyes'), kids: [
  { name: 'steer', at: [0, -440, 960], turn: about('x', lean), parts: ['bike.fork'], kids: [
    { name: 'head', at: [0, -440, 960], turn: about('x', lean), parts: w('bike', 'head', 'mask'), kids: [{ name: 'eyes', at: [0, -750, 985], parts: ['bike.eyes'] }] },
    { name: 'wheel_front', at: [0, -820, 380], parts: group('bike.wheel_front') }] },
  { name: 'wheel_rear', at: [0, 780, 380], share: 'wheel_front' },
] }, { slack: 0.004, dust: 0.6, extras: { wheelRadius: 0.38, steerLimit: 30 } });

// ---------- Pip ----------
function pipClips() {
  const S = (p) => Math.sin(2 * Math.PI * p), ease = (t) => t * t * (3 - 2 * t);
  const blink = (seconds, when) => ['eye_left', 'eye_right'].map((node) => ({ node, path: 'scale', ...wave(Math.round(seconds * 20), seconds, (p) => [1, when.some((b) => Math.abs(p * seconds - b) < 0.06) ? 0.08 : 1, 1]) }));
  // Looks around, moves his arms a little and blinks
  const idle = [{ node: 'head', path: 'rotation', ...wave(40, 4, (p) => times(about('y', 0.35 * S(p)), about('z', 0.06 * S(2 * p)))) },
    { node: 'arm_left', path: 'rotation', ...wave(40, 4, (p) => about('x', 0.12 * S(p * 2))) }, { node: 'arm_right', path: 'rotation', ...wave(40, 4, (p) => about('x', -0.12 * S(p * 2))) }, ...blink(4, [1.2, 3.1])];
  // Lifts one arm out to the side and waves, with his head tilted away from it. Higher than this the hand would touch his ear.
  const up = (p) => ease(Math.min(1, p / 0.15, (1 - p) / 0.15));
  const hello = [{ node: 'arm_right', path: 'rotation', ...wave(48, 2.4, (p) => about('z', -up(p) * (1.72 + 0.3 * S(p * 2.4 * 2)))) },
    { node: 'arm_left', path: 'rotation', ...wave(48, 2.4, (p) => about('z', 0.35 * up(p))) }, { node: 'head', path: 'rotation', ...wave(48, 2.4, (p) => about('z', -0.14 * up(p))) }, ...blink(2.4, [1.5])];
  // Two steps. He waddles from side to side.
  const swing = (size) => ({ path: 'rotation', ...wave(16, 0.6, (p) => about('x', size * S(p))) }), rock = (size) => ({ path: 'rotation', ...wave(16, 0.6, (p) => about('z', size * Math.cos(2 * Math.PI * p))) });
  const walk = [{ node: 'leg_left', ...swing(-0.5) }, { node: 'leg_right', ...swing(0.5) }, { node: 'arm_left', ...swing(0.5) }, { node: 'arm_right', ...swing(-0.5) }, { node: 'body', ...rock(0.09) }, { node: 'head', ...rock(-0.06) }];
  return [{ name: 'Idle', tracks: idle }, { name: 'Wave', tracks: hello }, { name: 'Walk', tracks: walk }];
}
const limbs = (side, x) => [{ name: 'arm_' + side, at: [x * 158, 0, 268], parts: w('pip', 'arm_' + side, 'hand_' + side) }, { name: 'leg_' + side, at: [x * 62, 0, 118], parts: w('pip', 'leg_' + side, 'foot_' + side) }];
await write('pip', [2500, -2600, 0], { name: 'body', parts: w('pip', 'body', 'chest_light', 'scarf', 'body_joints'), kids: [
  { name: 'head', at: [0, 0, 345], parts: w('pip', 'joints', 'head', 'visor', 'smile', 'head_trim', 'antenna', 'antenna_light'), kids: [
    { name: 'eye_left', at: [68, -175, 486], parts: ['pip.eye_left'] }, { name: 'eye_right', at: [-68, -175, 486], parts: ['pip.eye_right'] }] },
  ...limbs('left', 1), ...limbs('right', -1),
] }, { slack: 0.0012, clips: pipClips, names: { '#f0b93a': 'body_color', '#5cc3ff': 'eye_color', '#c8622a': 'scarf_color' } });

// ---------- The mine ----------
await write('tunnel', [0, 2500, 0], { name: 'entrance', parts: group('tunnel', 'dark'), kids: [{ name: 'dark_wall', parts: ['tunnel.dark'] }] }, { slack: 0.003, dust: 1.2 });
await write('water-pump', [6900, 300, 0], { name: 'machine', parts: group('pump', 'flywheel', 'valve_wheel', 'light'), kids: [
  { name: 'flywheel', at: [1150, -640, 880], parts: ['pump.flywheel'] }, { name: 'valve_wheel', at: [-700, -40, 1940], parts: ['pump.valve_wheel'] }, { name: 'status_light', at: [-1430, -700, 1500], parts: ['pump.light'] },
] }, { slack: 0.006, dust: 0.9, names: { '#ff4b36': 'status_light' }, clips: () => rolling('Run', 'flywheel', 1.4) });
await write('giant-drill', [-9000, 600, 0], { name: 'machine', parts: group('rig', 'cone', 'teeth'), kids: [{ name: 'cone', at: [0, -2780, 1560], parts: w('rig', 'cone', 'teeth') }] }, { slack: 0.008, dust: 1.4, clips: () => rolling('Drill', 'cone', 2.5) });
await write('mine-cart', [0, -300, 170], { name: 'cart', parts: w('cart', 'frame', 'tub'), kids: [{ name: 'ore', parts: w('cart', 'ore', 'crystals') },
  { name: 'axle_front', at: [0, -380, 170], parts: ['cart.axle_front'] }, { name: 'axle_rear', at: [0, 380, 170], share: 'axle_front' }] }, { slack: 0.003, dust: 0.5, extras: { wheelRadius: 0.17 } });
await write('rails', [0, -2500, 0], { name: 'section', parts: group('rails_a') }, { slack: 0.001, extras: { metersPerSection: 3, railTop: 0.17 } });
await write('barrel-blue', [3500, -1500, 0], { name: 'barrel', parts: ['barrel_blue'] }, { slack: 0.003, dust: 0.5 });
await write('barrel-rust', [4200, -1250, 0], { name: 'barrel', parts: ['barrel_rust'] }, { slack: 0.003, dust: 0.5 });
await write('beam', [6900, -2600, 0], { name: 'beam', parts: group('beam_a') });
await write('roof-support', [11200, 600, 0], { name: 'support', parts: group('support') }, { dust: 0.8 });
await write('lantern', [4500, -3000, 0], { name: 'lantern', parts: group('lantern') }, { slack: 0.0015 });
await write('work-light', [3500, -3000, 0], { name: 'stand', parts: group('light') }, { slack: 0.002 });
