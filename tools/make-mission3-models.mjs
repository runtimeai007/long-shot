// Makes the Mission 3 models in assets/mission3 from the 3D design "Mission 3 set".
//
// It needs:
// - set.json, the design's shapes, colors and places. The 3D Builds design writes it with its export command.
// - two npm packages, installed OUTSIDE this repository, because the game itself needs no installs:
//   npm install @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer
//
// Run it with: node tools/make-mission3-models.mjs SET.JSON FOLDER-WITH-NODE_MODULES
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

const OUT = fileURLToPath(new URL('../assets/mission3/', import.meta.url));
mkdirSync(OUT, { recursive: true });
const set = JSON.parse(readFileSync(setFile, 'utf8'));
const bodies = new Map(set.bodies.map((b) => [b.id.split('#')[1], b]));

// The design uses millimeters with z up and its front toward -y. The game uses meters with y up and faces +z.
const place = ([x, y, z]) => [x / 1000, z / 1000, -y / 1000];
const aim = ([x, y, z]) => [x, z, -y];

// ---------- Paint ----------
const LOOKS = {
  '#c8622a': ['orange_paint', 0.6, 0.05], '#d5dade': ['white_metal', 0.65, 0.05], '#e4e8eb': ['white_dish', 0.5, 0.05],
  '#3a424b': ['dark_metal', 0.75, 0.15], '#2f363e': ['darker_metal', 0.75, 0.15], '#59636e': ['gray_metal', 0.65, 0.2],
  '#8a949e': ['steel', 0.4, 0.5], '#8f959b': ['concrete', 0.95, 0], '#7d848b': ['concrete_dark', 0.95, 0],
  '#27445c': ['window', 0.12, 0.4],
};
// Rocks and wood get a picture on them, a little warmer than in the design so they suit the red ground.
const NATURE = { '#7f858b': ['rock', '#b3a79c', 'stone'], '#8b9095': ['rock', '#b9ada2', 'stone'], '#777d83': ['rock', '#aca095', 'stone'], '#a8998a': ['dead_wood', '#c9b8a4', 'bark'], '#9c8d7e': ['dead_wood', '#beab97', 'bark'] };
// Big glowing areas turn white in the game's bloom, so screens glow less than lamps and show a picture.
const isScreen = (id) => id.endsWith('screen') || id.includes('screen_');
// The same glow colors as js/pieces.js
const GLOWS = { '#5cc3ff': ['blue_glow', [0.45, 1.7, 4.4]], '#ff9a2e': ['orange_glow', [5, 1.3, 0.22]], '#ffb347': ['power_glow', [5, 1.3, 0.22]] };
const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

// ---------- Pictures made by code ----------
const SIZE = 256;
function png(pixel) {
  const rows = Buffer.alloc((SIZE * 3 + 1) * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) pixel(x / SIZE, y / SIZE).forEach((v, k) => { rows[y * (SIZE * 3 + 1) + 1 + x * 3 + k] = Math.max(0, Math.min(255, Math.round(v * 255))); });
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
  stone: () => png((u, v) => {
    const patches = bumps(u, v, 4, 4, 1) * 0.5 + bumps(u, v, 9, 9, 2) * 0.3 + bumps(u, v, 22, 22, 3) * 0.2, grain = dice(u * SIZE, v * SIZE, 4);
    const crack = Math.abs(bumps(u, v, 5, 8, 5) + bumps(u, v, 13, 16, 6) * 0.45), layers = bumps(u, v, 2, 26, 7);
    const light = 0.72 + patches * 0.24 + layers * 0.07 + grain * 0.05 - 0.4 * Math.max(0, 1 - crack / 0.055);
    return [light, light * (0.97 + patches * 0.03), light * (0.94 + patches * 0.06)];
  }),
  bark: () => png((u, v) => {
    const grooves = bumps(u, v, 26, 3, 1) * 0.55 + bumps(u, v, 58, 7, 2) * 0.3 + bumps(u, v, 7, 4, 3) * 0.3, split = Math.abs(bumps(u, v, 14, 2, 4)), light = 0.74 + grooves * 0.26 - 0.42 * Math.max(0, 1 - split / 0.09);
    return [light, light * 0.97, light * 0.92];
  }),
  // A map with height lines on the left, and lines of text and a wave on the right
  screen: () => png((u, v) => {
    const edge = Math.min(u, 1 - u, v, 1 - v), near = (d, w) => Math.max(0, 1 - Math.abs(d) / w); let light = 0.1;
    if (edge < 0.03) light = 0.75;
    else if (u < 0.6) {
      const high = bumps(u, v, 4, 4, 8) + bumps(u, v, 8, 8, 9) * 0.35, step = high * 5 - Math.floor(high * 5);
      light += 0.6 * near(step - 0.5, 0.13) + 0.12 * Math.max(near((u * 10) % 1 - 0.5, 0.05), near((v * 10) % 1 - 0.5, 0.05)) + 1.2 * near(Math.hypot(u - 0.36, v - 0.42) - 0.035, 0.014);
    } else if (u > 0.65 && u < 0.94) {
      const row = Math.floor(v * 18), inRow = v * 18 - row, long = 0.68 + 0.13 * (dice(row, 3, 5) + 1);
      if (v < 0.58) light += v > 0.1 && inRow > 0.3 && inRow < 0.72 && u < long ? 0.65 : 0; else light += 0.9 * near(v - 0.77 - 0.09 * Math.sin(u * 60) * Math.sin(u * 17), 0.022);
    }
    return [light, light, light];
  }),
};
const picture = (doc, name) => doc.getRoot().listTextures().find((t) => t.getName() === name) || doc.createTexture(name).setMimeType('image/png').setImage(PICTURES[name]());

function material(doc, color, screen) {
  const key = screen ? 'screen' : color, known = doc.getRoot().listMaterials().find((m) => m.getExtras().color === key);
  if (known) return known;
  const made = doc.createMaterial().setExtras({ color: key });
  if (screen) {
    const extension = doc.createExtension(KHRMaterialsEmissiveStrength);
    return made.setName('screen').setBaseColorFactor([0.004, 0.012, 0.025, 1]).setRoughnessFactor(0.3).setMetallicFactor(0).setEmissiveTexture(picture(doc, 'screen'))
      .setEmissiveFactor([0.1, 0.45, 1]).setExtension('KHR_materials_emissive_strength', extension.createEmissiveStrength().setEmissiveStrength(1.9));
  }
  if (NATURE[color]) {
    const [name, paint, map] = NATURE[color];
    return made.setName(name).setBaseColorFactor([...linear(paint), 1]).setBaseColorTexture(picture(doc, map)).setRoughnessFactor(1).setMetallicFactor(0);
  }
  if (GLOWS[color]) {
    const [name, light] = GLOWS[color], strength = Math.max(...light);
    const extension = doc.createExtension(KHRMaterialsEmissiveStrength);
    return made.setName(name).setBaseColorFactor([0, 0, 0, 1]).setRoughnessFactor(1).setMetallicFactor(0)
      .setEmissiveFactor(light.map((v) => v / strength)).setExtension('KHR_materials_emissive_strength', extension.createEmissiveStrength().setEmissiveStrength(strength));
  }
  if (!LOOKS[color]) throw new Error('no paint for ' + color);
  const [name, rough, metal] = LOOKS[color];
  return made.setName(name).setBaseColorFactor([...linear(color), 1]).setRoughnessFactor(rough).setMetallicFactor(metal);
}

// ---------- Shapes ----------
const raw = (text) => { const b = Buffer.from(text, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const turnBy = (m, [x, y, z], w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];

// A part with a picture on it. Rocks and trees: the picture comes from the side each triangle faces, 1.6 m wide,
// and the shape gets darker near the ground. Screens: the picture fills the front.
function pictured(doc, P, N, index, flat, nature, color) {
  const at = [], way = [], uv = [], shade = [], out = [], seen = new Map();
  let lo = [Infinity, Infinity], hi = [-Infinity, -Infinity], tall = 0;
  for (let i = 0; i < flat.length; i += 3) { for (const k of [0, 1]) { lo[k] = Math.min(lo[k], flat[i + k]); hi[k] = Math.max(hi[k], flat[i + k]); } tall = Math.max(tall, P[i + 1]); }
  const dark = NATURE[color]?.[2] === 'bark' ? 0.5 : Math.min(1, tall * 0.6);
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => index[t + k] * 3), e = [0, 1, 2].map((k) => P[b + k] - P[a + k]), f = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]].map(Math.abs), side = n.indexOf(Math.max(...n));
    for (const i of [a, b, c]) {
      const key = i + '/' + (nature ? side : 0);
      if (!seen.has(key)) {
        seen.set(key, at.length / 3);
        const [x, y, z] = P.subarray(i, i + 3);
        at.push(x, y, z); way.push(...N.subarray(i, i + 3));
        uv.push(...(nature ? [[z, -y], [x, z], [x, -y]][side].map((v) => v / 1.6) : [0, 1].map((k) => { const v = (flat[i + k] - lo[k]) / (hi[k] - lo[k]); return k ? 1 - v : v; })));
        const light = nature ? 0.45 + 0.55 * Math.min(1, Math.max(0, y) / dark) ** 0.8 : 1;
        shade.push(light, light, light);
      }
      out.push(seen.get(key));
    }
  }
  const buffer = doc.getRoot().listBuffers()[0], list = (type, data) => doc.createAccessor().setType(type).setArray(data).setBuffer(buffer);
  const prim = doc.createPrimitive().setMaterial(material(doc, color, !nature)).setIndices(list('SCALAR', new Uint16Array(out)))
    .setAttribute('POSITION', list('VEC3', new Float32Array(at))).setAttribute('NORMAL', list('VEC3', new Float32Array(way))).setAttribute('TEXCOORD_0', list('VEC2', new Float32Array(uv)));
  return nature ? prim.setAttribute('COLOR_0', list('VEC3', new Float32Array(shade))) : prim;
}

// Joins the named parts into one mesh, with one piece for each color. pivot: the point it turns about, in the design's mm.
// Round parts have far more triangles than a game needs, so each part may move by up to `slack` meters to lose some.
function mesh(doc, name, parts, pivot, slack) {
  const byColor = new Map();
  for (const id of parts) {
    const body = bodies.get(id), shape = body && set.shapes[body.shape];
    if (!shape) throw new Error('missing ' + id);
    const p = new Float32Array(raw(shape.positions)), n = new Float32Array(raw(shape.normals)), index = new Uint32Array(raw(shape.indices));
    const P = new Float32Array(p.length), N = new Float32Array(n.length);
    for (let i = 0; i < p.length; i += 3) {
      const at = turnBy(body.matrix, p.subarray(i, i + 3), 1);
      P.set(place(at.map((v, k) => v - pivot[k])), i);
      const way = aim(turnBy(body.matrix, n.subarray(i, i + 3), 0)), long = Math.hypot(...way) || 1;
      N.set(way.map((v) => v / long), i);
    }
    const buffer = doc.getRoot().listBuffers()[0];
    if (NATURE[body.color] || isScreen(id)) {
      const nature = !!NATURE[body.color], key = nature ? body.color : 'screen';
      (byColor.get(key) || byColor.set(key, []).get(key)).push(pictured(doc, P, N, index, p, nature, body.color));
      continue;
    }
    const prim = doc.createPrimitive().setMaterial(material(doc, body.color))
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(P).setBuffer(buffer))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(N).setBuffer(buffer))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(index).setBuffer(buffer));
    if (slack) {
      weldPrimitive(prim);
      let size = 0;
      for (const k of [0, 1, 2]) { let lo = Infinity, hi = -Infinity; for (let i = k; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); } size = Math.max(size, hi - lo); }
      simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: 0, error: slack / size, lockBorder: false });
      compactPrimitive(prim);
    }
    (byColor.get(body.color) || byColor.set(body.color, []).get(body.color)).push(prim);
  }
  const made = doc.createMesh(name);
  for (const [color, prims] of byColor) {
    if (NATURE[color] || color === 'screen') { for (const p of prims) made.addPrimitive(p); continue; }
    let count = 0, total = 0;
    for (const p of prims) { count += p.getAttribute('POSITION').getCount(); total += p.getIndices().getCount(); }
    const P = new Float32Array(count * 3), N = new Float32Array(count * 3), I = count > 65535 ? new Uint32Array(total) : new Uint16Array(total);
    let v = 0, t = 0;
    for (const p of prims) {
      P.set(p.getAttribute('POSITION').getArray(), v * 3); N.set(p.getAttribute('NORMAL').getArray(), v * 3);
      for (const i of p.getIndices().getArray()) I[t++] = i + v;
      v += p.getAttribute('POSITION').getCount(); p.dispose();
    }
    const buffer = doc.getRoot().listBuffers()[0];
    made.addPrimitive(doc.createPrimitive().setMaterial(material(doc, color))
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(P).setBuffer(buffer))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(N).setBuffer(buffer))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(I).setBuffer(buffer)));
  }
  return made;
}

// tree: [name, pivot, parts, children]
async function write(file, tree, { slack = 0, clips = () => [], extras = {} } = {}) {
  const doc = new Document(), nodes = {};
  doc.createBuffer();
  const add = ([name, pivot, parts, children = []], parent, from) => {
    const node = nodes[name] = doc.createNode(name).setTranslation(place(pivot.map((v, i) => v - from[i])));
    if (parts.length) node.setMesh(mesh(doc, name, parts, pivot, slack));
    parent.addChild(node);
    for (const child of children) add(child, node, pivot);
  };
  const scene = doc.createScene();
  doc.getRoot().setDefaultScene(scene);
  const top = doc.createNode(file).setExtras(extras);
  scene.addChild(top);
  add(tree, top, tree[1]);
  for (const { name, tracks } of clips(nodes)) {
    const clip = doc.createAnimation(name);
    for (const { node, path, times, values } of tracks) {
      const buffer = doc.getRoot().listBuffers()[0];
      const sampler = doc.createAnimationSampler().setInterpolation('LINEAR')
        .setInput(doc.createAccessor().setType('SCALAR').setArray(new Float32Array(times)).setBuffer(buffer))
        .setOutput(doc.createAccessor().setType(path === 'rotation' ? 'VEC4' : 'VEC3').setArray(new Float32Array(values.flat())).setBuffer(buffer));
      clip.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(nodes[node]).setTargetPath(path).setSampler(sampler));
    }
  }
  await doc.transform(dedup(), prune({ keepExtras: true, keepLeaves: true }));
  await new NodeIO().registerExtensions([KHRMaterialsEmissiveStrength]).write(join(OUT, file + '.glb'), doc);
  let triangles = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) triangles += p.getIndices().getCount() / 3;
  console.log(file.padEnd(16), triangles, 'triangles', doc.getRoot().listAnimations().map((a) => a.getName()).join(', '));
}

// ---------- The walk ----------
// Each foot is planned first: flat on the ground and sliding back for 60% of a cycle, then lifted forward.
// The hip, knee and ankle angles follow from that, so feet do not slide when the walker moves WALK.meters each cycle.
export const WALK = { seconds: 1.2, meters: 1 };
const STEP = 600, LIFT = 170, DOWN = 0.6;
const THIGH = [220, -500], SHIN = [-280, -630];      // from hip to knee and from knee to ankle, [y, z] in the design
function foot(p) {
  p = ((p % 1) + 1) % 1;
  if (p < DOWN) return [-STEP / 2 + STEP * p / DOWN, 0];
  const q = (p - DOWN) / (1 - DOWN);
  return [STEP / 2 - STEP * (q - Math.sin(2 * Math.PI * q) / (2 * Math.PI)), LIFT * Math.sin(Math.PI * q)];
}
const bob = (p) => -40 + 18 * Math.cos(4 * Math.PI * (p - 0.05));
function leg(p, lower) {
  const [fy, lift] = foot(p), y = -60 + fy, z = -1130 + lift - lower;
  const a = Math.hypot(...THIGH), b = Math.hypot(...SHIN), d = Math.min(Math.hypot(y, z), a + b - 1);
  const upper = Math.atan2(z, y) + Math.acos((a * a + d * d - b * b) / (2 * a * d));
  const down = Math.atan2(z - a * Math.sin(upper), y - a * Math.cos(upper));
  const wrap = (r) => Math.atan2(Math.sin(r), Math.cos(r));
  const hip = wrap(upper - Math.atan2(THIGH[1], THIGH[0])), knee = wrap(down - Math.atan2(SHIN[1], SHIN[0]) - hip);
  return { hip, knee, ankle: -hip - knee };
}
const aboutX = (r) => [Math.sin(r / 2), 0, 0, Math.cos(r / 2)], aboutY = (r) => [0, Math.sin(r / 2), 0, Math.cos(r / 2)];
const wave = (points, seconds, make) => { const times = [], values = []; for (let i = 0; i <= points; i++) { times.push(seconds * i / points); values.push(make(i / points)); } return { times, values }; };

function walkerClips(nodes) {
  const rest = nodes.body.getTranslation(), up = (mm) => [rest[0], rest[1] + mm / 1000, rest[2]];
  const walk = [{ node: 'body', path: 'translation', ...wave(24, WALK.seconds, (p) => up(bob(p))) }];
  for (const [side, late] of [['left', 0], ['right', 0.5]]) {
    for (const joint of ['hip', 'knee', 'ankle']) walk.push({ node: `${joint}_${side}`, path: 'rotation', ...wave(24, WALK.seconds, (p) => aboutX(leg(p + late, bob(p))[joint])) });
  }
  // Standing guard: the body breathes a little while the legs give way, and the head looks left, then right.
  const low = (p) => -30 - 12 * Math.sin(4 * Math.PI * p);
  const still = (lower) => { const y = -60, z = -1130 - lower, a = Math.hypot(...THIGH), b = Math.hypot(...SHIN), d = Math.hypot(y, z);
    const upper = Math.atan2(z, y) + Math.acos((a * a + d * d - b * b) / (2 * a * d)), down = Math.atan2(z - a * Math.sin(upper), y - a * Math.cos(upper));
    const hip = Math.atan2(Math.sin(upper - Math.atan2(THIGH[1], THIGH[0])), Math.cos(upper - Math.atan2(THIGH[1], THIGH[0])));
    const turn = down - Math.atan2(SHIN[1], SHIN[0]) - hip, knee = Math.atan2(Math.sin(turn), Math.cos(turn));
    return { hip, knee, ankle: -hip - knee }; };
  const ease = (t) => t * t * (3 - 2 * t), stops = [[0, 0], [0.1, 0], [0.25, 0.75], [0.42, 0.75], [0.65, -0.75], [0.85, -0.75], [1, 0]];
  const look = (p) => { for (let i = 1; i < stops.length; i++) if (p <= stops[i][0]) { const [a, from] = stops[i - 1], [b, to] = stops[i]; return from + (to - from) * ease((p - a) / (b - a)); } return 0; };
  const guard = [{ node: 'body', path: 'translation', ...wave(48, 6, (p) => up(low(p))) }, { node: 'head', path: 'rotation', ...wave(48, 6, (p) => aboutY(look(p))) }];
  for (const side of ['left', 'right']) for (const joint of ['hip', 'knee', 'ankle']) guard.push({ node: `${joint}_${side}`, path: 'rotation', ...wave(48, 6, (p) => aboutX(still(low(p))[joint])) });
  return [{ name: 'Walk', tracks: walk }, { name: 'Guard', tracks: guard }];
}

// ---------- The files ----------
const w = (...names) => names.map((n) => 'walker.' + n);
const side = (name, x) => ['hip_' + name, [x, 0, 1320], w('thigh_' + name, 'hip_cap_' + name), [
  ['knee_' + name, [x, 220, 820], w('shin_' + name, 'guard_' + name, 'knee_cap_' + name), [
    ['ankle_' + name, [x, -60, 190], w('foot_' + name)]]]]];
await write('walker', ['ground', [0, 0, 0], [], [
  ['body', [0, 0, 1320], w('frame_core', 'hull', 'neck', 'pack', 'antenna'), [
    ['head', [0, -650, 1650], w('head', 'brow'), [['eye', [0, -870, 1830], w('eye')]]],
    ['power_left', [105, 550, 1800], w('cell_left')], ['power_right', [-105, 550, 1800], w('cell_right')],
    side('left', 330), side('right', -330)]]]],
{ slack: 0.004, clips: walkerClips, extras: { metersPerWalkCycle: WALK.meters } });

const group = (prefix, leave = []) => [...bodies.keys()].filter((id) => (id === prefix || id.startsWith(prefix + '.')) && !leave.includes(id));
await write('radio-tower', ['tower', [3000, 7000, 0], group('tower')], { slack: 0.012 });
await write('guard-hut', ['hut', [5600, 600, 0], group('hut', ['hut.door']), [['door', [5100, -685, 150], ['hut.door']]]], {
  clips: () => [{ name: 'Open', tracks: [{ node: 'door', path: 'translation', times: [0, 1.2], values: [place([-500, -1285, 150]), place([440, -1285, 150])] }] }] });
await write('fence', ['section', [8200, 600, 0], ['fence.post_a', 'fence.panel_a', 'fence.wires_a', 'fence.lamp_a']], { extras: { metersPerSection: 3 } });
await write('fence-post', ['post', [14200, 600, 0], ['fence.post_c', 'fence.lamp_c']]);
await write('control-panel', ['console', [2600, -300, 0], group('console')], { slack: 0.002 });
for (const [file, id, at] of [['rock-large', 'rock_large', [-3400, 1800, 0]], ['rock-medium', 'rock_medium', [-2200, -1000, 0]], ['rock-small', 'rock_small', [-1050, -1900, 0]],
  ['dead-tree-tall', 'tree_tall', [-7000, 2500, 0]], ['dead-tree-short', 'tree_short', [-5400, -900, 0]]]) await write(file, [id, at, [id]]);
