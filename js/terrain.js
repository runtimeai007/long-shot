// The ground: hills, mesas, craters and far mountains around a flat outpost and shooting lane.
import * as THREE from 'three';
import { layers, noise, smooth } from './noise.js';
import { FIRING_LINE } from '../data/range.js';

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

export function makeTerrain(look, textures) {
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

  // Where a straight line from a to b goes into the ground (0 to 1), or null.
  function groundHit(a, b) {
    const pieces = Math.max(1, Math.ceil(a.distanceTo(b) / 7));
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

  const side = GRID + 1, spots = new Float32Array(side * side * 3), light = new Float32Array(side * side);
  const spread = (n) => REACH * 0.995 * (0.1 * n + 0.9 * n * n * n);
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
    const at = j * side + i;
    const x = MIDDLE.x + spread((i / GRID) * 2 - 1), z = MIDDLE.z + spread((j / GRID) * 2 - 1), y = groundAt(x, z);
    spots.set([x, y, z], at * 3);
    light[at] = sunlight(x, y, z);
  }
  const order = [];
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
    const a = j * side + i, b = a + 1, c = a + side, d = c + 1;
    order.push(a, c, b, b, c, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  geometry.setAttribute('sunlight', new THREE.BufferAttribute(light, 1));
  geometry.setIndex(order);
  geometry.computeVertexNormals();
  // The texture repeats every 7 meters, laid flat from above.
  const uv = new Float32Array(side * side * 2);
  for (let i = 0; i < side * side; i++) { uv[i * 2] = spots[i * 3] / 7; uv[i * 2 + 1] = -spots[i * 3 + 2] / 7; }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));

  const material = new THREE.MeshLambertMaterial({ map: textures.ground, normalMap: textures.groundNormal });
  material.normalScale.set(0.9, 0.9);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float sunlight; varying float vSunlight; varying vec3 vPlace; varying vec3 vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSunlight = sunlight; vPlace = position; vUp = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSunlight; varying vec3 vPlace; varying vec3 vUp; float blur = 0.0;')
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
        vec3 dirt = small * (0.35 + medium * 1.3) * (0.4 + large * 2.4) * vec3(1.08, 0.92, 0.86);
        vec2 side = vec2((vPlace.x + vPlace.z) * 0.031, vPlace.y * 0.055), sideX = dFdx(side), sideY = dFdy(side);
        if (cliff > 0.0) {                           // most ground is not a cliff, so skip this there
          float level = vPlace.y + large.r * 16.0 + medium.r * 3.0;
          float bands = (sin(level * 0.21) + 0.6 * sin(level * 0.47 + 1.7)) * 0.3 + 0.5;
          vec3 rock = textureGrad(map, side, sideX, sideY).rgb;
          rock = (0.09 + rock * 0.62) * mix(vec3(0.72, 0.42, 0.34), vec3(1.12, 0.82, 0.68), bands);
          dirt = mix(dirt, rock, cliff);
        }
        diffuseColor.rgb *= dirt * 1.7;`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= vSunlight;');
  };
  // Cut into tiles that share the same points. Tiles out of view are skipped, which helps most in the scope.
  const group = new THREE.Group(), wide = GRID / TILES, box = new THREE.Box3(), p = new THREE.Vector3();
  for (let tj = 0; tj < TILES; tj++) for (let ti = 0; ti < TILES; ti++) {
    const tile = new THREE.BufferGeometry(), part = [];
    for (const [name, data] of Object.entries(geometry.attributes)) tile.setAttribute(name, data);
    box.makeEmpty();
    for (let j = tj * wide; j < (tj + 1) * wide; j++) {
      const from = (j * GRID + ti * wide) * 6;
      for (let n = from; n < from + wide * 6; n++) { part.push(order[n]); box.expandByPoint(p.fromArray(spots, order[n] * 3)); }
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
