// The ground: hills, mesas, craters and far mountains around a flat outpost and shooting lane.
// The canyon has a shape of its own at the end.
import * as THREE from 'three';
import { layers, noise, smooth } from './noise.js';
import { FIRING_LINE } from '../data/range.js';
import { CHASM, LEDGE, ROAD_CODE, ledgeHeight, roadZ } from '../data/canyon.js';
import { PATH, POSTS, nearest } from '../data/mountain.js';

const REACH = 2700;                  // meters from the middle to the edge
const CELLS = 640;                   // the height map is CELLS x CELLS
const TILES = 8;
const GRID = 240;                    // the drawn mesh is GRID x GRID squares, finer near the player
const MIDDLE = { x: 60, z: 0 };

// Where the ground must stay flat: 1 = flat, 0 = wild.
export function flatness(x, z) {
  const camp = 1 - smooth(78, 190, Math.hypot(x - 5, z));
  const half = 24 + Math.max(0, x) * 0.17;
  const lane = x > 0 ? (1 - smooth(half, half + 50 + x * 0.1, Math.abs(z - FIRING_LINE.z))) * (1 - smooth(870, 1050, x)) : 0;
  return Math.max(camp, lane);
}

const CRATERS = [[255, -165, 62, 13], [150, 190, 40, 9], [-190, 120, 70, 15], [560, 330, 110, 24], [-120, -260, 34, 8]];

function shape(x, z, sunX, sunZ) {
  const away = Math.hypot(x - 5, z);
  // Lower ground toward the sunrise, so its light reaches the outpost.
  const toSun = away > 1 ? (x * sunX + z * sunZ) / away : 0;
  const open = 1 - 0.9 * smooth(0.8, 0.95, toSun);

  let h = 11 * layers(x / 210, z / 210, 4) + 4 + 1.6 * noise(x / 38, z / 38);
  // Mesas: flat-topped hills with stepped sides
  const bump = layers(x / 520 + 3.1, z / 520 + 8.4, 3) + 0.05 * noise(x / 60, z / 60);
  const rise = smooth(0.06, 0.2, bump);
  const step = rise * 3, floor = Math.floor(step);
  const stepped = (floor + smooth(0.25, 0.8, step - floor)) / 3;
  h += (rise * 0.35 + stepped * 0.65) * (58 + 70 * smooth(300, 1300, away)) * smooth(170, 420, away) * open;
  // Jagged mountains far away
  const ridge = 1 - Math.abs(layers(x / 700 + 9, z / 700 + 2, 5)) * 2.6;
  h += Math.max(0, ridge) ** 2 * 300 * smooth(1000, 2300, away) * open;
  for (const [cx, cz, r, deep] of CRATERS) {
    const d = Math.hypot(x - cx, z - cz) / r;
    if (d < 2) h += d < 1 ? deep * (d * d * 1.35 - 1) : deep * 0.35 * (1 - smooth(1, 2, d));
  }
  return h * (1 - flatness(x, z));
}

// ---------- Maps ----------
// A map knows the height everywhere (groundAt) and where the points of the drawn ground go (xs, zs).
export function outpostMap(look) {
  const sun = new THREE.Vector3(...look.sun).normalize();
  const flat = Math.hypot(sun.x, sun.z);
  const cell = (REACH * 2) / (CELLS - 1);
  const heights = new Float32Array(CELLS * CELLS);
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    heights[j * CELLS + i] = shape(MIDDLE.x - REACH + i * cell, MIDDLE.z - REACH + j * cell, sun.x / flat, sun.z / flat);
  }

  // Height of the ground at any place. The game and the picture both use this.
  function groundAt(x, z) {
    const u = Math.min(CELLS - 1.001, Math.max(0, (x - MIDDLE.x + REACH) / cell));
    const v = Math.min(CELLS - 1.001, Math.max(0, (z - MIDDLE.z + REACH) / cell));
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, at = j * CELLS + i;
    return (heights[at] * (1 - fu) + heights[at + 1] * fu) * (1 - fv) + (heights[at + CELLS] * (1 - fu) + heights[at + CELLS + 1] * fu) * fv;
  }
  const spread = (middle) => Array.from({ length: GRID + 1 }, (_, i) => {
    const n = (i / GRID) * 2 - 1;
    return middle + REACH * 0.995 * (0.1 * n + 0.9 * n * n * n);
  });
  return { groundAt, xs: spread(MIDDLE.x), zs: spread(MIDDLE.z), tiles: TILES };
}

// Red cliffs on both sides, a road at the bottom, a ledge to walk on and a deep gap across it all.
function canyonShape(x, z) {
  const road = roadZ(x), off = Math.abs(z - road);
  let h = (0.9 * noise(x / 13, z / 13) + 1.4 * noise(x / 41, z / 41) + 1.2) * smooth(5, 15, off);
  const rough = 3.5 * noise(x / 19, 4.2) + 2 * noise(x / 7, 9.1);
  // South side: up to the ledge, then a lower wall behind it
  const ledge = ledgeHeight(x), foot = 38 + rough * Math.min(1, ledge / 12);
  if (z > foot) h += (ledge - h) * smooth(0, 1, (z - foot) / (LEDGE - 0.2 - foot));
  const back = 69 + 3 * noise(x / 23, 1.3) + 1.5 * noise(x / 9, 7.7);
  if (z > back) {
    const up = smooth(0, 9 + 3 * noise(x / 31, z / 31), z - back);
    h += up * (13 + 5 * noise(x / 37, 2.2)) + smooth(20, 190, z - back) * (38 + 40 * layers(x / 160, z / 160, 3));
  }
  // North side: a high wall in steps
  const edge = road - 58 - 15 * noise(x / 83, 3.7) - 6 * noise(x / 29, 5.5) - rough;
  if (z < edge) {
    const rise = smooth(0, 40, edge - z + 4 * noise(x / 12, z / 12)) * 4, floor = Math.floor(rise);
    h += ((floor + smooth(0.15, 0.7, rise - floor)) / 4) * (62 + 16 * noise(x / 120, 8.8)) + smooth(50, 260, edge - z) * (24 + 70 * layers(x / 210 + 4, z / 210, 4));
  }
  // Mountains where the canyon ends
  h += Math.max(0, 1 - Math.abs(layers(x / 520 + 2, z / 520 + 6, 4)) * 2.4) ** 2 * 210 * smooth(620, 1500, Math.hypot(x - 100, z));
  return h - (74 + h) * (1 - smooth(CHASM.half - 3, CHASM.half + 4 + 2.5 * noise(z / 11, 6.6), Math.abs(x - CHASM.x + 5 * noise(z / 47, 2.8) * smooth(20, 45, off))));
}

// Lines close together where the player is, and farther and farther apart outside
function lines(from, to, step, reach) {
  const out = [];
  for (let n = from; n <= to + 0.01; n += step) out.push(n);
  for (let gap = step * 1.15; out[0] > -reach; gap *= 1.15) out.unshift(out[0] - gap);
  for (let gap = step * 1.15; out.at(-1) < reach; gap *= 1.15) out.push(out.at(-1) + gap);
  while ((out.length - 1) % TILES) out.push(out.at(-1) + 100);
  return out;
}

export const canyonMap = () => lineMap(lines(-190, 470, 4, 1900), lines(-130, 85, 2.5, 1700), canyonShape);

// A mountain with a path up its side. The land between the lower and the upper half of the path is part of the
// mountain. Everything outside of that falls away into the valley.
const HALF = PATH.length / 2;
function mountainShape(x, z) {
  // Close to the path the ground is as high as the path. In between, it is a mix.
  let sum = 0, all = 0, inside = false, out = 1e9;
  for (let i = 0; i < PATH.length; i++) {
    const [ax, az, ay] = PATH[i], [bx, bz, by] = PATH[(i + 1) % PATH.length], dx = bx - ax, dz = bz - az, long = Math.hypot(dx, dz);
    const to = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (long * long)));
    out = Math.min(out, Math.hypot(x - ax - dx * to, z - az - dz * to));
    if ((az > z) !== (bz > z) && x < ax + (dx * (z - az)) / dz) inside = !inside;
    if (i === PATH.length - 1) break;
    for (let t = 0; t < 1; t += 4 / long) { const w = 1 / ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2 + 7) ** 2.4; sum += w * (ay + (by - ay) * t); all += w; }
  }
  const near = nearest(x, z), off = Math.max(0, near.off - near.wide - 1.6), rough = smooth(0, 16, off);
  let h = sum / all;
  const bumps = 5 * noise(x / 23, z / 23) + 2.4 * noise(x / 9, z / 9) + 1.1 * noise(x / 4.5, z / 4.5);
  if (inside) h += (near.piece < HALF ? 9 : -7) * smooth(0, 7, off) * (1 - smooth(22, 48, off)) + bumps * rough * 1.2;
  else {
    const away = Math.hypot(x + 20, z - 10);
    h -= 9 * smooth(0, 8, off) + (30 + h * 0.9) * smooth(4, 95, out) + 22 * smooth(60, 260, out);
    h += bumps * rough * (1 + smooth(20, 90, out)) + 16 * layers(x / 130, z / 130, 3) * smooth(20, 120, out);
    // Sharp mountains all around
    h += Math.max(0, 1 - Math.abs(layers(x / 430 + 5, z / 430 + 3, 5)) * 2.3) ** 2 * 330 * smooth(330, 1200, away);
  }
  // Tall rocks for the lookouts, flat on top
  for (const [px, pz, py] of POSTS) {
    const far = Math.hypot(x - px, z - pz) + 3 * noise(x / 11, z / 11) * smooth(8, 20, Math.hypot(x - px, z - pz));
    if (far < 90) h = Math.max(h, py - 100 * smooth(8, 75, far) - 5 * smooth(8, 13, far));
    if (far < 8) h = py;
  }
  return h;
}

export function mountainMap() {
  const xs = lines(-204, 128, 3, 1900), zs = lines(-126, 140, 3, 1900);
  // More lines around the lookouts, who stand far outside
  const more = (list, spots) => {
    for (const spot of spots) for (const n of [-34, -22, -14, -10, -6, -2, 2, 6, 10, 14, 22, 34]) if (!list.some((v) => Math.abs(v - spot - n) < 1.6)) list.push(spot + n);
    list.sort((a, b) => a - b);
    while ((list.length - 1) % TILES) list.push(list.at(-1) + 100);
    return list;
  };
  // trail: 1 where Wren can walk
  const trail = (x, z) => { const n = nearest(x, z); return 1 - smooth(-2.4, 1.6, n.off - n.wide); };
  return { ...lineMap(more(xs, POSTS.map((p) => p[0])), more(zs, POSTS.map((p) => p[1])), mountainShape), trail };
}

// The height at every crossing of the lines, and quick ways to look it up
function lineMap(xs, zs, shapeAt) {
  const wide = xs.length, heights = new Float32Array(wide * zs.length);
  zs.forEach((z, j) => xs.forEach((x, i) => { heights[j * wide + i] = shapeAt(x, z); }));
  // Which line comes before each meter, so finding one is quick
  const index = (list) => {
    const from = Math.floor(list[0]), table = new Uint16Array(Math.ceil(list.at(-1)) - from + 1);
    for (let n = 0, i = 0; n < table.length; n++) { while (i < list.length - 2 && list[i + 1] <= from + n) i++; table[n] = i; }
    return (value) => {
      const v = Math.min(list.at(-1) - 0.01, Math.max(list[0], value));
      let i = table[Math.floor(v) - from];
      while (list[i + 1] <= v) i++;
      return [i, (v - list[i]) / (list[i + 1] - list[i])];
    };
  };
  const findX = index(xs), findZ = index(zs);
  // The same two triangles that are drawn, so feet and wheels stand exactly on the ground
  function groundAt(x, z) {
    const [i, u] = findX(x), [j, v] = findZ(z), at = j * wide + i;
    const b = heights[at + 1], c = heights[at + wide];
    if (u + v <= 1) { const a = heights[at]; return a + u * (b - a) + v * (c - a); }
    const d = heights[at + wide + 1];
    return d + (1 - u) * (c - d) + (1 - v) * (b - d);
  }
  return { groundAt, xs, zs, tiles: TILES };
}

export function makeTerrain(look, textures, { groundAt, xs, zs, tiles, trail }) {
  const sun = new THREE.Vector3(...look.sun).normalize();

  // Where a straight line from a to b goes into the ground (0 to 1), or null.
  // step: how many meters may lie between two looks. Small steps also find small bumps.
  function groundHit(a, b, step = 7) {
    const pieces = Math.max(1, Math.ceil(a.distanceTo(b) / step));
    const above = (t) => a.y + (b.y - a.y) * t - groundAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
    if (above(0) <= 0) return null;
    for (let i = 1; i <= pieces; i++) {
      if (above(i / pieces) > 0) continue;
      let near = (i - 1) / pieces, far = i / pieces;
      for (let n = 0; n < 14; n++) { const mid = (near + far) / 2; if (above(mid) > 0) near = mid; else far = mid; }
      return far;
    }
    return null;
  }

  // Long sunrise shadows from the hills are worked out once here, so they cost nothing while playing.
  function sunlight(x, y, z) {
    let light = 1;
    for (let t = 12; t < 1500; t *= 1.16) {
      const gap = y + 1 + sun.y * t - groundAt(x + sun.x * t, z + sun.z * t);
      light = Math.min(light, smooth(-0.5, 0.5, gap / (t * 0.05)));
      if (light === 0) break;
    }
    return light;
  }

  const wide = xs.length, deep = zs.length, count = wide * deep, spots = new Float32Array(count * 3), light = new Float32Array(count);
  for (let j = 0; j < deep; j++) for (let i = 0; i < wide; i++) {
    const at = j * wide + i, x = xs[i], z = zs[j], y = groundAt(x, z);
    spots.set([x, y, z], at * 3);
    light[at] = sunlight(x, y, z);
  }
  const order = [];
  for (let j = 0; j < deep - 1; j++) for (let i = 0; i < wide - 1; i++) {
    const a = j * wide + i, b = a + 1, c = a + wide, d = c + 1;
    order.push(a, c, b, b, c, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  geometry.setAttribute('sunlight', new THREE.BufferAttribute(light, 1));
  if (trail) geometry.setAttribute('trail', new THREE.BufferAttribute(new Float32Array(count).map((_, i) => trail(spots[i * 3], spots[i * 3 + 2])), 1));
  geometry.setIndex(order);
  geometry.computeVertexNormals();
  // The texture repeats every 7 meters, laid flat from above.
  const uv = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) { uv[i * 2] = spots[i * 3] / 7; uv[i * 2 + 1] = -spots[i * 3 + 2] / 7; }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));

  const material = new THREE.MeshLambertMaterial({ map: textures.ground, normalMap: textures.groundNormal });
  material.normalScale.set(0.9, 0.9);
  const vec = (v) => `vec3(${v.map((n) => n.toFixed(3)).join(', ')})`;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float sunlight; varying float vSunlight; varying vec3 vPlace; varying vec3 vUp;' + (trail ? '\nattribute float trail; varying float vTrail;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSunlight = sunlight; vPlace = position; vUp = normal;' + (trail ? ' vTrail = trail;' : ''));
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSunlight; varying vec3 vPlace; varying vec3 vUp; float blur = 0.0;' + (trail ? '\nvarying float vTrail;' : '') + (look.road ? '\n' + ROAD_CODE : ''))
      .replace('#include <normal_fragment_maps>', `
        #ifdef USE_NORMALMAP_TANGENTSPACE
          vec3 bump = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
          bump.xy *= normalScale * (1.0 - blur) * (1.0 - cliff * 0.6);
          normal = normalize(tbn * bump);
        #endif`)
      .replace('#include <map_fragment>', `
        vec3 up = normalize(vUp);
        float cliff = smoothstep(0.88, 0.66, up.y);
        // How many texture repeats fit in one screen dot. Detail too small to see is faded out,
        // which stops far ground from shimmering. It also works while zoomed in.
        blur = smoothstep(0.012, 0.11, max(length(dFdx(vMapUv)), length(dFdy(vMapUv))));
        // The same texture at three sizes and angles hides the repeating pattern.
        mat2 turn = mat2(0.80, 0.60, -0.60, 0.80);
        vec3 small = mix(texture2D(map, vMapUv).rgb, vec3(0.23, 0.21, 0.2), blur);
        vec3 large = texture2D(map, turn * turn * vMapUv * 0.037 + 0.61).rgb;
        #ifdef SIMPLE_GROUND
          vec3 medium = vec3(0.25);
        #else
          vec3 medium = texture2D(map, turn * vMapUv * 0.213 + 0.37).rgb;
        #endif
        vec3 dirt = small * (0.35 + medium * 1.3) * (0.4 + large * 2.4) * ${vec(look.dirt)};
        vec2 side = vec2((vPlace.x + vPlace.z) * 0.031, vPlace.y * 0.055), sideX = dFdx(side), sideY = dFdy(side);
        if (cliff > 0.0) {                           // most ground is not a cliff, so skip this there
          float level = vPlace.y + large.r * 16.0 + medium.r * 3.0;
          float bands = (sin(level * 0.21) + 0.6 * sin(level * 0.47 + 1.7)) * 0.3 + 0.5;
          vec3 rock = textureGrad(map, side, sideX, sideY).rgb;
          rock = (0.09 + rock * 0.62) * mix(${vec(look.rock[0])}, ${vec(look.rock[1])}, bands);
          dirt = mix(dirt, rock, cliff);
        }
        ${look.road ? `
        // The road: packed darker dirt with two wheel tracks and a rough edge
        float side1 = abs(vPlace.z - roadZ(vPlace.x) + (medium.r - 0.25) * 3.0);
        float road = smoothstep(6.4, 5.2, side1) * step(-134.0, vPlace.x) + smoothstep(6.4, 5.2, side1) * step(vPlace.x, -166.0);
        float track = smoothstep(0.75, 0.3, abs(side1 - 1.75));
        dirt = mix(dirt, vec3(0.16, 0.125, 0.11) * (0.55 + small * 1.6 + large), road * 0.82);
        dirt *= 1.0 - 0.42 * track * road * (0.7 + medium.r);` : ''}
        ${trail ? `
        // Packed dust where many metal feet have walked, with a rough edge
        float packed = smoothstep(0.35, 0.75, vTrail + (medium.r - 0.25) * 1.2);
        dirt = mix(dirt * mix(vec3(1.0), vec3(0.72, 0.7, 0.8), 1.0 - packed), vec3(0.36, 0.3, 0.33) * (0.45 + small * 1.1 + large * 0.7), packed * 0.72);` : ''}
        diffuseColor.rgb *= dirt * 1.7;`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= vSunlight;');
  };
  // Cut into tiles that share the same points. Tiles out of view are skipped, which helps most in the scope.
  const group = new THREE.Group(), box = new THREE.Box3(), p = new THREE.Vector3();
  const across = (wide - 1) / tiles, down = (deep - 1) / tiles;
  for (let tj = 0; tj < tiles; tj++) for (let ti = 0; ti < tiles; ti++) {
    const tile = new THREE.BufferGeometry(), part = [];
    for (const [name, data] of Object.entries(geometry.attributes)) tile.setAttribute(name, data);
    box.makeEmpty();
    for (let j = tj * down; j < (tj + 1) * down; j++) {
      const from = (j * (wide - 1) + ti * across) * 6;
      for (let n = from; n < from + across * 6; n++) { part.push(order[n]); box.expandByPoint(p.fromArray(spots, order[n] * 3)); }
    }
    tile.setIndex(part);
    tile.boundingBox = box.clone();
    tile.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(tile, material);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;                            // after buildings, so hidden ground is not painted
    group.add(mesh);
  }
  return { group, material, groundAt, groundHit, sunlight };
}
