// The Foreman's factory from the outside, at night: walls as high as a mountain, thousands of windows, lamps, pipes,
// chimneys and a furnace. The walls are simple boxes. Their windows, plates, dirt and lamp light are painted by the
// graphics card (hullLook), so something this big is still quick to draw.
import * as THREE from 'three';
import { BAY, LEDGE, LEVEL, ROOF } from '../data/leap.js';
import { WAY, whereOn } from '../data/roof.js';
import { lend } from './atmosphere.js';
import { makeRandom } from './noise.js';

const ORANGE = new THREE.Color(1.0, 0.43, 0.1);
const LAMPS = 64;                                         // the pattern of lamps repeats after this many

// Which lamps are on, and how bright. The walls and the glowing dots both read this.
export function lampPattern() {
  const random = makeRandom(21), data = new Uint8Array(LAMPS * LAMPS * 4);
  for (let i = 0; i < LAMPS * LAMPS; i++) data.set([random() < 0.62 ? 120 + random() * 135 : 0, random() * 255, random() * 255, random() * 255], i * 4);
  const map = new THREE.DataTexture(data, LAMPS, LAMPS);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}
const wrap = (n) => ((n % LAMPS) + LAMPS) % LAMPS;

// around: for round things, where a position along the wall has to follow the curve
export function hullLook(lamps, clouds, around = false, windows = true) {
  const look = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.35 });
  look.onBeforeCompile = (shader) => {
    lend(shader);
    Object.assign(shader.uniforms, { lamps: { value: lamps }, clouds: { value: clouds } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot, vOut; varying float vRound;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 spot = vec4(transformed, 1.0); vec3 facing = normal; vRound = 1.0;
        #ifdef USE_INSTANCING
          spot = instanceMatrix * spot;
          vec3 big = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          facing = mat3(instanceMatrix) * (facing / (big * big)); vRound = big.x;
        #endif
        vSpot = (modelMatrix * spot).xyz; vOut = normalize(mat3(modelMatrix) * facing);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSpot, vOut; varying float vRound; uniform sampler2D lamps, clouds;
      float luck(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      // How much of this pixel is covered by a strip that comes back every "gap" meters
      float strip(float at, float gap, float from, float to, float blur) {
        float x = mod(at, gap); blur = max(blur, 0.001);
        return clamp((x - from) / blur + 0.5, 0.0, 1.0) * clamp((to - x) / blur + 0.5, 0.0, 1.0);
      }`)
      .replace('#include <map_fragment>', `
        vec3 out1 = normalize(vOut); bool flat1 = abs(out1.y) > 0.7;
        bool sideways = abs(out1.x) > abs(out1.z);
        float side = flat1 ? 7.0 : sideways ? (out1.x > 0.0 ? 1.0 : 2.0) : (out1.z > 0.0 ? 3.0 : 4.0);
        vec2 at = flat1 ? vSpot.xz : vec2(sideways ? vSpot.z : vSpot.x, vSpot.y);
        ${around ? 'if (!flat1) { at.x = (atan(out1.x, out1.z) + 3.14159) * vRound; side = 5.0; }' : ''}
        vec2 wide = fwidth(at) + 1e-4; ${around ? 'wide.x = min(wide.x, wide.y * 4.0 + 0.05);' : ''}
        float px = max(wide.x, wide.y);

        // Steel plates of different grays, with dark lines between them
        vec2 plate = floor(at / vec2(6.0, 5.0) + vec2(0.5 * mod(floor(at.y / 5.0), 2.0), 0.0));
        float near1 = 1.0 - smoothstep(1.2, 4.0, px);
        float tone = mix(0.5, luck(plate + side * 17.0), near1), big1 = luck(floor(at / vec2(24.0, 30.0)) + side * 5.0);
        float dirt = texture2D(clouds, at * vec2(0.021, 0.0045) + side * 0.13).r, spots = texture2D(clouds, at * 0.06 + 0.4).r;
        vec3 steel = mix(vec3(0.040, 0.050, 0.064), vec3(0.092, 0.102, 0.115), tone * 0.55 + big1 * 0.45);
        steel = mix(steel, vec3(0.075, 0.040, 0.022), smoothstep(0.5, 0.8, dirt * 0.7 + spots * 0.4) * 0.75);
        float lines = max(strip(at.x + 3.0 * mod(floor(at.y / 5.0), 2.0), 6.0, 0.0, 0.14, wide.x), strip(at.y, 5.0, 0.0, 0.16, wide.y));
        steel *= 1.0 - 0.6 * lines * near1;
        steel *= 0.7 + 0.5 * spots;
        if (!flat1) steel *= mix(0.35, 1.0, smoothstep(0.0, 9.0, vSpot.y + 3.0 * spots));          // wet and dark at the waterline
        if (flat1 && abs(vSpot.y - ${(ROOF + 0.25).toFixed(2)}) < 0.4 && vSpot.z > -30.0) {
          float rim = min(8.7 - abs(vSpot.x), 25.2 - vSpot.z);
          float stripe = (vSpot.x + vSpot.z) * 0.62, soft = px * 0.9, paint = smoothstep(0.12, 0.12 + soft, rim) * smoothstep(0.85, 0.85 - soft, rim) * clamp((0.25 - abs(fract(stripe) - 0.5)) / (soft * 0.62) + 0.5, 0.0, 1.0) * smoothstep(0.24, 0.36, texture2D(clouds, at * 0.23).r) * (0.6 + 0.5 * spots);
          steel = mix(steel, vec3(0.40, 0.20, 0.02), paint * 0.85);
          float grid = max(strip(at.x, 0.5, 0.0, 0.05, wide.x), strip(at.y, 0.5, 0.0, 0.05, wide.y)); steel *= 1.0 - 0.28 * grid * step(0.85, rim);
        }
        diffuseColor.rgb = steel;

        // Windows: rows of small lights. Whole blocks have none, others have many. They show how big it all is.
        vec3 shine = vec3(0.0);
        if (!flat1) {
          float row = floor(at.y / 3.0);
          vec2 block = floor(vec2(at.x / 24.0, at.y / 15.0));
          float busy = luck(block * 1.7 + side * 3.1), column = floor(at.x / 1.5);
          float used = smoothstep(0.56, 0.6, busy);
          float share = 0.16 + 0.62 * luck(block + 9.0) * luck(block * 2.3 + 1.0), glass = strip(at.x, 1.5, 0.34, 1.16, wide.x) * strip(at.y, 3.0, 0.9, 2.2, wide.y);
          float on = step(luck(vec2(column, row) + side * 31.0), share);
          float light = mix(on * glass, share * 0.24, smoothstep(1.0, 2.4, px)) * used;
          ${windows ? '' : 'light = 0.0; used = 0.0;'}
          vec3 warm = mix(mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.58, 0.24), luck(block + 1.7)), vec3(0.45, 0.78, 1.0), step(0.87, luck(block + 4.0)));
          shine += warm * light * (0.25 + 1.3 * luck(vec2(column, row) * 1.3 + 2.0)) * 1.1;
          diffuseColor.rgb *= 1.0 - 0.75 * glass * used * near1;
        }
        // Lamps under the walkways throw a pool of light down the wall
        if (!flat1) {
          float bay = floor(at.x / ${BAY.toFixed(1)}), level = floor(at.y / ${LEVEL.toFixed(1)});
          vec3 pool = vec3(0.0);
          for (int i = -1; i <= 1; i++) for (int j = 0; j <= 1; j++) {
            vec2 cell = vec2(bay + float(i), level + float(j));
            vec4 lamp = texture2D(lamps, (cell + vec2(side * 9.0, side * 7.0) + 0.5) / ${LAMPS.toFixed(1)});
            vec2 off = at - (cell + vec2(0.5, 0.965)) * vec2(${BAY.toFixed(1)}, ${LEVEL.toFixed(1)});
            float far = dot(off, off) + 5.0, down = smoothstep(2.5, -3.0, off.y);
            pool += mix(vec3(1.0, 0.4, 0.09), vec3(1.0, 0.62, 0.3), lamp.g) * lamp.r * down * (3.2 / far + 60.0 / (far * far) + 0.004);
          }
          shine += pool * (diffuseColor.rgb + 0.006) * 26.0;
        }`)
      // Something this big does not need the real reflections of the night. The color of the air is close enough and far cheaper.
      .replace('#include <lights_fragment_maps>', `
        vec3 back = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); float above = inverseTransformDirection(geometryNormal, viewMatrix).y;
        irradiance += mix(vec3(0.034, 0.030, 0.034), vec3(0.036, 0.047, 0.078), 0.5 + 0.5 * above) * 2.2;
        radiance += airColor(back) * (0.15 + 0.45 * smoothstep(-0.35, 0.15, back.y));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += shine;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness + (spots - 0.5) * 0.35, 0.25, 1.0); if (flat1) roughnessFactor = mix(roughnessFactor, 0.12, smoothstep(0.52, 0.66, texture2D(clouds, at * 0.045 + 0.2).r));   // puddles');
  };
  look.customProgramCacheKey = () => THREE.Material.prototype.customProgramCacheKey.call(look) + around + windows;
  return look;
}

// Soft dots for lamps. Far away they never get smaller than a pixel or two, like real lights at night.
export function makeGlows(list, clouds) {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((l) => l.at), 3));
  shape.setAttribute('tint', new THREE.Float32BufferAttribute(list.flatMap((l) => l.color), 3));
  shape.setAttribute('size', new THREE.Float32BufferAttribute(list.map((l) => l.size), 1));
  shape.setAttribute('blink', new THREE.Float32BufferAttribute(list.map((l) => l.blink || 0), 1));
  const info = { tall: { value: 1080 }, time: { value: 0 }, air: { value: 0.0016 } };
  const dots = new THREE.Points(shape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: info,
    vertexShader: `attribute vec3 tint; attribute float size, blink; uniform float tall, time, air; varying vec3 vTint;
      void main() {
        vec4 at = modelViewMatrix * vec4(position, 1.0); float far = length(at.xyz);
        at.xyz *= 1.0 - min(0.5, size * 0.5 / far);                          // a bit in front of its wall
        gl_Position = projectionMatrix * at;
        float wide = size * projectionMatrix[1][1] * tall / max(far, 0.1);
        gl_PointSize = clamp(wide, 3.0, 420.0);
        float on = blink > 0.0 ? 0.08 + 0.92 * smoothstep(0.55, 1.0, sin(time * 2.6 + blink * 6.283)) : 1.0;
        vTint = tint * on * exp(-far * air) * min(1.0, pow(wide / 3.0, 1.2) + 0.12);
      }`,
    fragmentShader: `varying vec3 vTint;
      void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float core = smoothstep(0.2, 0.04, r), soft = max(0.0, 1.0 - r); gl_FragColor = vec4(vTint * (core * 5.0 + soft * soft * soft * 0.62), 1.0); }`,
  }));
  dots.frustumCulled = false;
  dots.renderOrder = 30;
  dots.info = info;
  return dots;
}

export function makeFactory(clouds) {
  const group = new THREE.Group(), random = makeRandom(5), lamps = lampPattern();
  const boxes = [], small = [], rounds = [], pipes = [], glows = [];
  const box = (x0, x1, y0, y1, z0, z1, list = boxes) => list.push([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0]);
  const round = (x, z, y0, y1, r, list = rounds, lean = null) => list.push([x, (y0 + y1) / 2, z, r, y1 - y0, r, lean]);
  const between = (a, b) => a + (b - a) * random();

  // ---------- A block of the factory, with walkways, ribs, pipes, machines and lamps on the sides that can be seen ----------
  const inFire = (a, b, y0, y1) => y1 > 40 && y0 < 157 && ((b > 39 && a < 85) || (b > -97 && a < -81));   // nothing hangs in front of the furnace
  const block = (x0, x1, top, z0, z1, sides = 'zXx', rich = 1) => {
    box(x0, x1, -4, top, z0, z1);
    box(x0 - 1.2, x1 + 1.2, top - 1.4, top + 0.25, z0 - 1.2, z1 + 1.2);                                   // the edge of the roof
    for (const s of sides) {
      const alongX = s === 'z' || s === 'Z', from = alongX ? x0 : z0, to = alongX ? x1 : z1, wall = { z: z1, Z: z0, x: x0, X: x1 }[s], out = s === 'z' || s === 'X' ? 1 : -1;
      const side = { X: 1, x: 2, z: 3, Z: 4 }[s];
      // a box on this wall: along from..to, height, and how far it sticks out
      const free = (a, b, y0, y1) => !(s === 'z' && z1 === 0 && inFire(a, b, y0, y1));
      const put = (a, b, y0, y1, d, list = boxes, start = 0) => { if (!free(a, b, y0, y1)) return; const p = wall + out * start, q = wall + out * d; alongX ? box(a, b, y0, y1, Math.min(p, q), Math.max(p, q), list) : box(Math.min(p, q), Math.max(p, q), y0, y1, a, b, list); };
      const pipe = (a, y0, y1, d, r) => free(a - r, a + r, y0, y1) && (alongX ? round(a, wall + out * d, y0, y1, r, pipes) : round(wall + out * d, a, y0, y1, r, pipes));
      for (let y = LEVEL; y < top - 6; y += LEVEL) {
        for (const [a, b] of alongX && z1 === 0 && inFire(from, to, y, y) ? [[from, -97], [-81, 39], [85, to]] : [[from, to]]) { put(a, b, y - 0.5, y, 2.6); put(a, b, y + 1.05, y + 1.15, 2.6, small, 2.5); }   // floor and rail
        for (let a = Math.ceil(from / 4) * 4; a < to; a += 4) if (rich > 0.6) put(a - 0.05, a + 0.05, y, y + 1.1, 2.58, small, 2.48);
      }
      for (let a = Math.ceil(from / BAY) * BAY; a <= to; a += BAY) {
        if (random() < 0.85) put(a - 0.9, a + 0.9, -4, top - between(0, 30) * (random() < 0.3), 1.9);
        const bay = Math.floor(a / BAY + 0.001);
        for (let y = 0; y < top - LEVEL * 0.9; y += LEVEL) {
          const on = lamps.image.data[(wrap(y / LEVEL + side * 7) * LAMPS + wrap(bay + side * 9)) * 4] / 255;
          const g = lamps.image.data[(wrap(y / LEVEL + side * 7) * LAMPS + wrap(bay + side * 9)) * 4 + 1] / 255;
          const u = (bay + 0.5) * BAY, h = y + LEVEL * 0.965;
          if (!on || u < from + 1 || u > to - 1 || !free(u - 1, u + 1, h - 1, h)) continue;
          glows.push({ at: alongX ? [u, h, wall + out * 1.7] : [wall + out * 1.7, h, u], color: [on * 1.0, on * (0.4 + 0.22 * g), on * (0.09 + 0.2 * g)], size: 4.2 });
          put(u - 0.5, u + 0.5, h, h + 0.4, 2.2, small, 1.2);
        }
        // Bundles of pipes that run up the wall
        if (random() < 0.42 * rich) { const count = 2 + Math.floor(random() * 4), start = a + between(3, 12), end = top - between(0, top * 0.5), r = between(0.35, 0.9); for (let i = 0; i < count; i++) if (start + i * r * 2.6 < to - 1) pipe(start + i * r * 2.6, -4, end - i * 3, 1.2 + r, r); }
      }
      // Machines, vents and boxes
      const count = Math.round(((to - from) * top) / 210 * rich);
      for (let i = 0; i < count; i++) {
        const w = between(0.8, 6), h = between(0.8, 4.5) * (random() < 0.12 ? 2.4 : 1), a = between(from + 1, Math.max(from + 1.1, to - 1 - w)), y = between(3, top - h - 2);
        put(a, Math.min(to - 0.5, a + w), y, y + h, between(0.5, 2.6), small);
      }
    }
  };

  // Tanks, vents, masts and small houses on a roof, so its outline is not a straight line
  const clutter = (x0, x1, y, z0, z1, count) => {
    for (let i = 0; i < count; i++) {
      const x = between(x0 + 3, x1 - 3), z = between(z0 + 3, z1 - 3), kind = random();
      const keep = [boxes, rounds, pipes, small, glows].map((list) => list.length), { off } = whereOn(x, z);
      if (kind < 0.42) { const w = between(3, 11), h = between(2, 8), d = between(3, 9); box(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2); if (h > 5) box(x - w * 0.3, x + w * 0.2, y + h, y + h * 1.5, z - d * 0.3, z + d * 0.3); }
      else if (kind < 0.66) { const r = between(1.4, 3.8), h = between(4, 13); round(x, z, y, y + h, r); round(x, z, y + h, y + h + 0.8, r * 1.12); }
      else if (kind < 0.86) { const h = between(14, 38); round(x, z, y, y + h, 0.32, pipes); round(x, z, y, y + h * 0.55, 0.6, pipes); box(x - 2, x + 2, y + h * 0.7, y + h * 0.7 + 0.3, z - 0.15, z + 0.15, small); glows.push({ at: [x, y + h + 0.4, z], color: [1.5, 0.09, 0.05], size: 5, blink: 0.1 + random() * 0.9 }); }
      else { const h = between(5, 9), l = between(10, 22); box(x - l / 2, x + l / 2, y + h, y + h + 1.6, z - 0.8, z + 0.8); for (const k of [-0.4, 0, 0.4]) box(x + l * k - 0.3, x + l * k + 0.3, y, y + h, z - 0.3, z + 0.3); }
      // Nothing stands in the way of Wren's run. It is still worked out, so that everything after it stays where it was.
      const reach = kind < 0.42 ? 6 : kind < 0.66 ? 4.5 : kind < 0.86 ? 2.5 : Math.abs(z - WAY.spots[0][1]) < 12 ? 12 : 4;
      if (y === ROOF && off < WAY.half + 2 + reach) [boxes, rounds, pipes, small, glows].forEach((list, k) => { list.length = keep[k]; });
    }
  };
  clutter(-126, -12, ROOF, -100, -4, 26); clutter(12, 148, ROOF, -100, -4, 30); clutter(-230, -130, 128, -130, 92, 26); clutter(-220, -142, 92, 98, 165, 12); clutter(-210, -154, 54, 170, 224, 10);
  clutter(152, 234, 142, -110, 30, 18); clutter(238, 328, 96, -100, 58, 18); clutter(332, 418, 58, -90, 36, 14);
  for (const [x0, x1, y, z0, z1] of [[-104, -52, 268, -190, -112], [30, 96, 312, -210, -118], [112, 140, 236, -160, -112], [-196, -146, 214, -210, -142], [176, 226, 232, -220, -124], [-40, 18, 222, -180, -112]]) clutter(x0, x1, y, z0, z1, 9);
  // The big wall, and the tower that Wren jumps from
  block(-128, 150, ROOF - 0.3, -110, 0, 'z');
  block(LEDGE.x - LEDGE.wide / 2, LEDGE.x + LEDGE.wide / 2, ROOF, -30, LEDGE.out, 'zXx');
  // Left: a lower arm that reaches into the sea, in steps
  block(-232, -128, 128, -140, 96, 'zXx'); block(-222, -140, 92, 96, 168, 'zXx'); block(-212, -152, 54, 168, 226, 'zXx');
  // Right: halls that get lower
  block(150, 236, 142, -120, 34, 'zXx'); block(236, 330, 96, -110, 62, 'zXx'); block(330, 420, 58, -100, 40, 'zXx');
  // Behind: towers that go much higher than the roof
  block(-104, -52, 268, -190, -112, 'zXx', 0.5); block(30, 96, 312, -210, -118, 'zXx', 0.5); block(112, 140, 236, -160, -112, 'zXx', 0.5); block(-196, -146, 214, -210, -142, 'zXx', 0.5); block(176, 226, 232, -220, -124, 'zXx', 0.5);
  block(-40, 18, 222, -180, -112, 'zXx', 0.5); block(-300, -236, 160, -190, -30, 'zX', 0.5); block(262, 318, 182, -200, -112, 'zx', 0.5);
  // Chimneys with rings and red lights
  for (const [x, z, top, r] of [[-28, -136, 352, 9], [-4, -140, 330, 7.5], [150, -178, 388, 11], [206, -80, 262, 7], [-172, -110, 300, 9], [-212, 20, 212, 6.5], [286, -60, 224, 7.5]]) {
    round(x, z, 0, top, r); round(x, z, top - 6, top + 1, r * 1.16);
    for (let y = 60; y < top - 20; y += 46) round(x, z, y, y + 2.2, r * 1.14);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6; for (const y of [top - 8, top - 64]) glows.push({ at: [x + Math.cos(a) * r * 1.25, y, z + Math.sin(a) * r * 1.25], color: [1.5, 0.09, 0.05], size: 7, blink: 0.3 + (x % 7) * 0.1 }); }
  }
  // Cooling towers with a waist, far wider than the chimneys
  const curve = Array.from({ length: 13 }, (_, i) => { const h = i / 12; return new THREE.Vector2(0.66 + 1.05 * (h - 0.72) ** 2 * (h < 0.72 ? 0.78 : 1.6), h); });
  const coolers = [[-292, 96, 150, 44], [372, -30, 170, 52], [468, -90, 140, 44]];
  for (const [x, z, top, r] of coolers) for (let i = 0; i < 7; i++) { const a = i * 0.7 - 2.1; glows.push({ at: [x + Math.sin(a) * r * 0.76, top, z + Math.cos(a) * r * 0.76], color: [1.5, 0.09, 0.05], size: 6, blink: 0.5 }); }
  // Round tanks at the water
  for (const [x, z, top, r] of [[62, 20, 46, 13], [96, 22, 38, 12], [-60, 18, 40, 12], [190, 56, 44, 15], [274, 84, 34, 14], [-96, 26, 58, 14]]) { round(x, z, -4, top, r); round(x, z, top, top + 1.4, r * 1.04); round(x, z, top * 0.55, top * 0.55 + 1, r * 1.05); for (let i = 0; i < 5; i++) { const a = i * 0.8 - 1.6; glows.push({ at: [x + Math.sin(a) * r * 1.12, top - 2, z + Math.cos(a) * r * 1.12], color: [0.9, 0.4, 0.1], size: 3.6 }); } }
  // Cranes that hang over the sea
  for (const [x, y, z, reach] of [[-180, 128, 60, 74], [204, 142, 10, 82], [-178, 92, 150, 50]]) {
    box(x - 2.5, x + 2.5, y, y + 34, z - 2.5, z + 2.5); box(x - 1.6, x + 1.6, y + 29, y + 32, z - 22, z + reach); box(x - 0.6, x + 0.6, y + 38, y + 39, z - 8, z + reach * 0.5); box(x - 0.8, x + 0.8, y + 30, y + 44, z - 0.8, z + 0.8);
    box(x - 0.12, x + 0.12, y - 26, y + 29, z + reach - 6.1, z + reach - 5.9, small); box(x - 2.4, x + 2.4, y - 30, y - 26, z + reach - 9, z + reach - 3, small);
    glows.push({ at: [x, y + 33, z + reach], color: [1.6, 0.1, 0.05], size: 7, blink: 0.7 }, { at: [x, y + 45, z], color: [1.6, 0.1, 0.05], size: 7, blink: 0.2 });
  }
  // Bridges between the towers, far up
  for (const [x0, x1, y, z] of [[-52, 30, 244, -150], [96, 176, 210, -160], [-146, -104, 190, -165]]) { box(x0, x1, y, y + 7, z, z + 7); for (let x = x0 + 5; x < x1; x += 12) glows.push({ at: [x, y - 0.6, z + 7.4], color: [1, 0.5, 0.16], size: 4 }); }
  // Platforms and buoys out at sea: small lights that show how far it goes on
  for (const [x, z, w, h] of [[-120, 420, 22, 16], [170, 520, 30, 24], [40, 780, 26, 20], [-330, 640, 36, 30], [420, 860, 40, 34], [-140, 1050, 36, 30]]) {
    box(x - w / 2, x + w / 2, h * 0.5, h * 0.62, z - w / 2, z + w / 2); box(x - w * 0.28, x + w * 0.22, h * 0.62, h * 1.3, z - w * 0.25, z + w * 0.25); round(x + w * 0.3, z, h * 0.6, h * 2.6, w * 0.035);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { round(x + a * w * 0.42, z + b * w * 0.42, -4, h * 0.5, w * 0.05); glows.push({ at: [x + a * w * 0.5, h * 0.66, z + b * w * 0.5], color: [1.1, 0.5, 0.14], size: 6 }); }
    glows.push({ at: [x + w * 0.3, h * 2.65, z], color: [1.7, 0.1, 0.05], size: 9, blink: 0.4 });
  }

  // ---------- The furnace: a tall gate full of fire in the big wall ----------
  const fire = new THREE.ShaderMaterial({
    fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), clouds: { value: clouds }, time: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vSpot;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv; vSpot = (modelMatrix * vec4(position, 1.0)).xyz;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D clouds; uniform float time; varying vec2 vUv; varying vec3 vSpot;
      #include <fog_pars_fragment>
      void main() {
        vec2 at = vec2(vSpot.x + vSpot.z, vSpot.y);
        float a = texture2D(clouds, at * vec2(0.03, 0.012) - vec2(0.0, time * 0.035)).r, b = texture2D(clouds, at * vec2(0.09, 0.04) + vec2(a * 0.4, -time * 0.09)).r;
        float hot = clamp((a * 0.6 + b * 0.5) * 1.5 - 0.25 + 0.35 * (1.0 - vUv.y), 0.0, 1.4);
        vec3 c = mix(vec3(0.5, 0.05, 0.0), vec3(1.0, 0.3, 0.03), smoothstep(0.1, 0.6, hot)); c = mix(c, vec3(1.0, 0.72, 0.3), smoothstep(0.6, 1.1, hot));
        float bars = smoothstep(0.10, 0.15, abs(fract(at.x / 7.0) - 0.5) * 2.0) * smoothstep(0.05, 0.075, abs(fract(at.y / 24.0) - 0.5) * 2.0);   // steel bars in front of it
        gl_FragColor = vec4(c * vec3(1.0, 0.8, 0.6) * (0.35 + 1.9 * hot) * mix(0.06, 1.0, bars), 1.0);
        #include <fog_fragment>
      }`,
  });
  const lights = [], gate = (x0, x1, y0, y1, z, turn = 0) => {
    const w = x1 - x0, mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, y1 - y0), fire);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); mesh.rotation.y = turn;
    group.add(mesh);
  };
  gate(44, 80, 46, 152, 0.35); gate(-94, -84, 70, 150, 0.35);
  for (const [a, b, c, d] of [[39, 44, 41, 157], [80, 85, 41, 157], [39, 85, 152, 157], [39, 85, 40, 46], [-97, -94, 66, 154], [-84, -81, 66, 154], [-97, -81, 150, 154], [-97, -81, 66, 70]]) box(a, b, c, d, 0, 5);
  const lamp = (x, y, z, power, reach, color = ORANGE) => { const l = new THREE.PointLight(color, power, reach, 1.6); l.position.set(x, y, z); group.add(l); lights.push(l); };
  lamp(62, 92, 30, 2300, 380, new THREE.Color(1.0, 0.33, 0.055)); lamp(-89, 110, 20, 800, 220, new THREE.Color(1.0, 0.33, 0.055));

  // ---------- The roof of her tower: stripes at the edge, broken rails, lamps, vents ----------
  const { x: mid, wide, out } = LEDGE, R = ROOF + 0.25;
  const edge = wide / 2 + 1.2, end = out + 1.2;
  for (const s of [-1, 1]) { for (let z = -26; z < end - 3; z += 3) if (random() < 0.86) box(mid + s * edge - 0.06, mid + s * edge + 0.06, R, R + 1.1, z, z + 0.12, small); box(mid + s * edge - 0.05, mid + s * edge + 0.05, R + 1.0, R + 1.1, -26, end - 5.5, small); box(mid + s * edge - 0.03, mid + s * edge + 0.03, R + 0.52, R + 0.58, -26, end - 8, small); }
  for (const [x, z, w, h, d] of [[-5.2, 3, 2.6, 1.7, 3.4], [5.4, -4, 2.2, 2.6, 5], [-5.6, -9, 1.8, 1.2, 1.8], [5.8, 9, 1.2, 0.9, 1.6]]) box(mid + x - w / 2, mid + x + w / 2, R, R + h, z - d / 2, z + d / 2, small);
  for (const [x, z] of [[-edge + 0.3, end - 0.5], [edge - 0.3, end - 0.5], [-edge + 0.3, 8], [edge - 0.3, 3]]) { round(mid + x, z, R, R + 1.5, 0.07, pipes); glows.push({ at: [mid + x, R + 1.6, z], color: [1.3, 0.4, 0.05], size: 1.7 }); }

  // ---------- Drawing it all with a few big calls ----------
  const spot = new THREE.Object3D(), many = (list, shape, look, mirror, shadow = true) => {
    const mesh = new THREE.InstancedMesh(shape, look, list.length);
    list.forEach(([x, y, z, w, h, d], i) => { spot.position.set(x, y, z); spot.scale.set(w, h, d); spot.updateMatrix(); mesh.setMatrixAt(i, spot.matrix); });
    mesh.castShadow = mesh.receiveShadow = shadow;
    mesh.frustumCulled = false;
    if (!mirror) mesh.layers.set(1);                      // too small to see in the water
    group.add(mesh);
    return mesh;
  };
  const wall = hullLook(lamps, clouds), curved = hullLook(lamps, clouds, true), plain = hullLook(lamps, clouds, false, false), piping = hullLook(lamps, clouds, true, false);
  plain.color.setRGB(1.7, 1.6, 1.5); piping.color.setRGB(1.5, 1.5, 1.5);
  const big = [many(boxes, new THREE.BoxGeometry(1, 1, 1), wall, true)];
  many(small, new THREE.BoxGeometry(1, 1, 1), plain, false);
  big.push(many(rounds, new THREE.CylinderGeometry(1, 1, 1, 28), curved, true));
  many(pipes, new THREE.CylinderGeometry(1, 1, 1, 8, 1, true), piping, false);
  many(coolers.map(([x, z, top, r]) => [x, 0, z, r, top, r]), new THREE.LatheGeometry(curve, 48), Object.assign(hullLook(lamps, clouds, true, false), { side: THREE.DoubleSide }), true);
  // The walls are painted last, and first only their depth is drawn. So nothing is painted that something else covers.
  const flat = new THREE.MeshBasicMaterial({ colorWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 });
  for (const mesh of big) { const first = new THREE.InstancedMesh(mesh.geometry, flat, mesh.count); first.instanceMatrix = mesh.instanceMatrix; first.frustumCulled = false; first.renderOrder = -10; first.layers.set(1); mesh.renderOrder = 1; group.add(first); }   // layer 1: not in the mirror picture of the sea
  const dots = makeGlows(glows);
  group.add(dots);
  return { group, lights, dots, fire, parts: { boxes, rounds }, count: { boxes: boxes.length, small: small.length, rounds: rounds.length, pipes: pipes.length, glows: glows.length } };
}
