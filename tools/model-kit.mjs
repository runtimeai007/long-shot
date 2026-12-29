// Shared by the tools that turn a 3D Builds design into game models (Mission 4 and later).
// It needs two things on the command line: SET.JSON and the FOLDER-WITH-NODE_MODULES. The tools explain both.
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

const set = JSON.parse(readFileSync(setFile, 'utf8'));
export const bodies = new Map(set.bodies.map((b) => [b.id.split('#')[1], b]));

// The design uses millimeters with z up and its front toward -y. The game uses meters with y up and faces +z.
export const place = ([x, y, z]) => [x / 1000, z / 1000, -y / 1000];
const aim = ([x, y, z]) => [x, z, -y];

// ---------- Paint ----------
// color in the design: [name, color in the game, roughness, metalness, picture]
export const LOOKS = {
  '#4f8391': ['teal_paint', '#5f97a6', 0.6, 0.1, 'worn'], '#9a5434': ['rust', '#a8603d', 0.85, 0.15, 'worn'], '#c8622a': ['orange_paint', '#d56a2f', 0.55, 0.1, 'worn'],
  '#cf8a2b': ['ochre_paint', '#dd9836', 0.6, 0.08, 'worn'], '#6d8257': ['green_paint', '#7b9163', 0.65, 0.08, 'worn'], '#b23a2c': ['red_paint', '#c24535', 0.55, 0.1, 'worn'],
  '#3a424b': ['dark_metal', '#4a535d', 0.7, 0.2, 'worn'], '#2f363e': ['darker_metal', '#3b434c', 0.7, 0.2, 'worn'], '#59636e': ['gray_metal', '#6d7884', 0.55, 0.3, 'worn'], '#8a949e': ['steel', '#9aa4ae', 0.4, 0.5, 'worn'],
  '#2b2e32': ['rubber', '#2b2e32', 0.95, 0], '#7a5540': ['leather', '#7a5540', 0.8, 0], '#9a8a66': ['canvas', '#9a8a66', 1, 0], '#27445c': ['window', '#27445c', 0.12, 0.4], '#1c2430': ['black_glass', '#121a24', 0.2, 0.2],
  '#ece6d6': ['cream', '#ece6d6', 0.55, 0.02], '#f0b93a': ['yellow_paint', '#f0b93a', 0.5, 0.02],
  '#9b7650': ['wood', '#b48b62', 0.95, 0, 'wood'], '#80603f': ['old_wood', '#967249', 0.95, 0, 'wood'], '#a4714f': ['red_rock', '#c08358', 1, 0, 'stone'], '#6a6470': ['ore', '#7c7584', 0.9, 0.05, 'stone'],
};
// The same kind of glow as js/pieces.js
export const GLOWS = { '#5cc3ff': ['blue_glow', [0.45, 1.7, 4.4]], '#ff9a2e': ['orange_glow', [5, 1.3, 0.22]], '#ffd9a0': ['warm_glow', [3.4, 1.9, 0.8]], '#ff4b36': ['red_glow', [6, 0.5, 0.25]] };
// How many meters one picture covers
const WIDE = { worn: 1.3, wood: 1.1, stone: 2.2, needles: 1.6 };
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
  // Pine needles: thin tufts that hang down, with dark gaps between them
  needles: () => png((u, v) => {
    const tufts = bumps(u, v, 22, 7, 1) * 0.5 + bumps(u, v, 60, 12, 2) * 0.45, gaps = Math.max(0, bumps(u, v, 12, 9, 3) - 0.35), light = 0.74 + tufts * 0.34 - gaps * 0.6;
    return [light * 0.96, light, light * 0.93];
  }),
  // Three pictures in one, for the left, the middle and the right screen: bars, a plan of the factory and lines of text
  screen: () => png((u, v) => {
    const k = Math.min(2, Math.floor(u * 3)), x = u * 3 - k, near = (d, w) => Math.max(0, 1 - Math.abs(d) / w), edge = Math.min(x, 1 - x, v, 1 - v); let light = 0.1;
    if (edge < 0.035) light = 0.7;
    else if (k === 0) { const bar = Math.floor(x * 8), high = 0.35 + 0.25 * dice(bar, 2, 4); light += bar > 0 && bar < 7 && x * 8 - bar > 0.25 && v < 0.88 && v > 0.88 - high ? 0.7 : 0; }
    else if (k === 1) { for (const [a, b, c, d] of [[0.12, 0.16, 0.5, 0.52], [0.5, 0.16, 0.88, 0.4], [0.5, 0.4, 0.88, 0.84], [0.12, 0.52, 0.5, 0.84]]) if (x > a - 0.012 && x < c + 0.012 && v > b - 0.015 && v < d + 0.015) light += 0.65 * Math.max(near(x - a, 0.014), near(x - c, 0.014), near(v - b, 0.018), near(v - d, 0.018)); light += 0.9 * near(Math.hypot(x - 0.68, v - 0.62), 0.05); }
    else { const row = Math.floor(v * 14), inRow = v * 14 - row; light += row > 0 && row < 13 && inRow > 0.3 && inRow < 0.7 && x > 0.1 && x < 0.55 + 0.17 * (dice(row, 3, 5) + 1) ? 0.6 : 0; }
    return [light, light, light];
  }),
};
const picture = (doc, name) => doc.getRoot().listTextures().find((t) => t.getName() === name) || doc.createTexture(name).setMimeType('image/png').setImage(PICTURES[name]());

function material(doc, color, names, dim, screen) {
  const known = doc.getRoot().listMaterials().find((m) => m.getExtras().color === color);
  if (known) return known;
  const made = doc.createMaterial().setExtras({ color });
  // Big glowing areas turn white in the game's bloom, so a screen glows less than a lamp and shows a picture.
  if (color === screen) {
    const light = GLOWS[color][1], extension = doc.createExtension(KHRMaterialsEmissiveStrength);
    return made.setName('screen').setBaseColorFactor([0.02, 0.01, 0.004, 1]).setRoughnessFactor(0.3).setMetallicFactor(0).setEmissiveTexture(picture(doc, 'screen'))
      .setEmissiveFactor(light.map((v) => v / Math.max(...light))).setExtension('KHR_materials_emissive_strength', extension.createEmissiveStrength().setEmissiveStrength(2));
  }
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
export const times = ([a, b, c, d], [e, f, g, h]) => [d * e + a * h + b * g - c * f, d * f - a * g + b * h + c * e, d * g + a * f - b * e + c * h, d * h - a * e - b * f - c * g];
const back = ([x, y, z, w]) => [-x, -y, -z, w];
const spin = (q, [x, y, z]) => times(times(q, [x, y, z, 0]), back(q)).slice(0, 3);
export const about = (axis, r) => { const s = Math.sin(r / 2); return [axis === 'x' ? s : 0, axis === 'y' ? s : 0, axis === 'z' ? s : 0, Math.cos(r / 2)]; };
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

// The picture fills the whole front, from left to right and from top to bottom.
function framed(P, N, index) {
  const lo = [9e9, 9e9], hi = [-9e9, -9e9], uv = [];
  for (let i = 0; i < P.length; i += 3) for (const k of [0, 1]) { lo[k] = Math.min(lo[k], P[i + k]); hi[k] = Math.max(hi[k], P[i + k]); }
  for (let i = 0; i < P.length; i += 3) uv.push((P[i] - lo[0]) / (hi[0] - lo[0]), (hi[1] - P[i + 1]) / (hi[1] - lo[1]));
  return { P, N, I: index, uv };
}

// Joins the named parts into one mesh, with one piece for each color. The mesh is stored as seen from the node it hangs on.
// Round parts have far more triangles than a game needs, so each part may move by up to `slack` meters to lose some.
// dust: how high above the ground, in meters, the red dust reaches. dim: makes a glow weaker, so the dials don't dazzle the driver.
function mesh(doc, name, parts, at, ground, turn, slack, names, dust, dim, screen) {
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
    if (body.color === screen) part = framed(part.P, part.N, part.I);
    (byColor.get(body.color) || byColor.set(body.color, []).get(body.color)).push(part);
  }
  // Wheels get the same dust all around, because they turn.
  const made = doc.createMesh(name), rolls = /^(wheel|axle)/.test(name);
  for (const [color, all] of byColor) {
    const P = [], N = [], I = [], uv = [], shade = [];
    for (const part of all) { const v = P.length / 3; for (const x of part.P) P.push(x); for (const x of part.N) N.push(x); for (const i of part.I) I.push(i + v); for (const x of part.uv || []) uv.push(x); }
    const prim = doc.createPrimitive().setMaterial(material(doc, color, names, dim, screen)).setIndices(list('SCALAR', P.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I)))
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

// Where the models go, such as 'mission4'
let out;
export function into(folder) { out = fileURLToPath(new URL('../assets/' + folder + '/', import.meta.url)); mkdirSync(out, { recursive: true }); }

// screen: the glow color that is a screen with a picture on it.
// tree: { name, at: the point it turns about in the design's mm, turn: how it stands, parts, share: uses another node's mesh, kids }
export async function write(file, origin, tree, { slack = 0, clips = () => [], extras = {}, names = {}, dust = 0, dim = {}, screen } = {}) {
  const doc = new Document(), nodes = {}, scene = doc.createScene(), top = doc.createNode(file).setExtras(extras);
  doc.createBuffer(); doc.getRoot().setDefaultScene(scene); scene.addChild(top);
  const add = ({ name, at = [0, 0, 0], turn = STILL, parts = [], share, kids = [] }, parent, from, stood) => {
    const node = nodes[name] = doc.createNode(name).setTranslation(spin(back(stood), place(at.map((v, i) => v - from[i])))).setRotation(times(back(stood), turn));
    if (share) node.setMesh(nodes[share].getMesh());
    else if (parts.length) node.setMesh(mesh(doc, name, parts, at.map((v, i) => v + origin[i]), origin[2], turn, slack, names, dust, dim, screen));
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
  await new NodeIO().registerExtensions([KHRMaterialsEmissiveStrength]).write(join(out, file + '.glb'), doc);
  let triangles = 0;
  for (const node of doc.getRoot().listNodes()) for (const p of node.getMesh()?.listPrimitives() || []) triangles += p.getIndices().getCount() / 3;
  console.log(file.padEnd(16), triangles, 'triangles', doc.getRoot().listAnimations().map((a) => a.getName()).join(', '));
}

export const w = (prefix, ...names) => names.map((n) => prefix + '.' + n);
export const group = (prefix, ...leave) => [...bodies.keys()].filter((id) => (id === prefix || id.startsWith(prefix + '.')) && !leave.some((l) => id.startsWith(prefix + '.' + l)));
export const wave = (points, seconds, make) => { const at = [], values = []; for (let i = 0; i <= points; i++) { at.push(seconds * i / points); values.push(make(i / points)); } return { times: at, values }; };
export const rolling = (name, node, seconds) => [{ name, tracks: [{ node, path: 'rotation', ...wave(8, seconds, (p) => about('z', 2 * Math.PI * p)) }] }];

