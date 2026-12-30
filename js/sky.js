// The sky: colors, clouds, stars, the ringed planet and a small moon.
import * as THREE from 'three';
import { skyCode } from './atmosphere.js';
import { layers, makeRandom } from './noise.js';

const FAR = 1500;                     // the sky follows the camera, so this is never reached

function cloudTexture() {
  const size = 256, data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = 128 + 190 * layers((x / size) * 4, (y / size) * 4, 5, 4);
    data.fill(Math.max(0, Math.min(255, n)), (y * size + x) * 4, (y * size + x) * 4 + 4);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// Everything here is drawn last and pushed to the farthest depth, so the sky is only
// painted where nothing else covers it.
export function makeSky(look) {
  const sky = new THREE.Group();
  const sun = new THREE.Vector3(...look.sun).normalize();
  const code = skyCode(look), clouds = cloudTexture(), time = { value: 0 };
  const shared = { sun: { value: sun }, clouds: { value: clouds }, time };
  const layer = (shape, options, order) => {
    const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({ depthWrite: false, fog: false, ...options }));
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    sky.add(mesh);
    return mesh;
  };

  // Northern lights: curtains that follow the winding edges in the cloud picture. Fourteen looks, each a little higher up, make them tall.
  const color = (c) => `vec3(${c.map((n) => n.toFixed(3)).join(', ')})`;
  const aurora = look.aurora ? `
      vec3 aurora(vec3 d) {
        if (d.y < 0.02) return vec3(0.0);
        vec3 sum = vec3(0.0);
        // Close to the horizon the looks lie far apart, so there the curtains are thicker, and a little grain hides the steps
        float thick = mix(0.075, 0.034, smoothstep(0.05, 0.42, d.y)), grain = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))));
        for (int i = 0; i < 14; i++) {
          float up = (float(i) + grain) / 14.0;
          vec2 p = d.xz * (0.8 + up * 0.5) / (d.y + 0.2) + vec2(4.3, 1.7);
          float bend = texture2D(clouds, p * vec2(0.045, 0.1) + time * vec2(0.0011, 0.0004)).r + 0.16 * texture2D(clouds, p * 0.31 + time * 0.002).r;
          float line = 1.0 - smoothstep(0.0, thick, abs(bend - 0.58)); line += 0.6 * (1.0 - smoothstep(0.0, thick, abs(bend - 0.74)));
          float rays = 0.15 + 1.7 * pow(texture2D(clouds, p * vec2(0.9, 0.22) + time * vec2(0.006, -0.002)).r, 1.6);
          sum += mix(${color(look.aurora[0])}, ${color(look.aurora[1])}, smoothstep(0.1, 0.85, up)) * line * rays * (1.0 - up * 0.7);
        }
        return sum * 0.26 * smoothstep(0.02, 0.2, d.y);
      }` : '';

  layer(new THREE.SphereGeometry(FAR, 32, 24), {
    side: THREE.BackSide, uniforms: shared,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.9999999; }',
    fragmentShader: `
      uniform vec3 sun; uniform sampler2D clouds; uniform float time; varying vec3 vDir;
      ${code}${aurora}
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = airColor(d);
        float s = max(dot(d, sun), 0.0);
        // Long thin clouds, brighter toward the sun
        vec2 at = d.xz / (max(d.y, 0.0) + 0.16) * vec2(0.075, 0.2);
        float puff = texture2D(clouds, at + time * vec2(0.0006, 0.0002)).r * 0.65 + texture2D(clouds, at * 2.7 - time * 0.0004).r * 0.35;
        float there = smoothstep(0.5, 0.82, puff) * smoothstep(0.015, 0.14, d.y) * (1.0 - smoothstep(0.35, 0.8, d.y));
        vec3 lit = vec3(${look.cloud}) * (0.32 + 1.1 * pow(s, 5.0));
        c = mix(c, lit, there * 0.6);${look.aurora ? '\n        c += aurora(d);' : ''}
        c += vec3(${look.halo || '1.0, 0.72, 0.42'}) * (pow(s, 90.0) * 0.55 + pow(s, 900.0) * 1.3);
        c += vec3(${look.disc || '14.0, 12.04, 9.24'}) * smoothstep(0.99955, 0.99975, s);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }, 10);

  // ---------- Stars ----------
  const { direction, size, tilt } = look.planet;
  const toPlanet = new THREE.Vector3(...direction).normalize();
  const radius = FAR * Math.tan(THREE.MathUtils.degToRad(size));
  const hidden = Math.cos(THREE.MathUtils.degToRad(size + 0.5));
  const random = makeRandom(7), spots = [], shine = [], dir = new THREE.Vector3();
  while (shine.length < 1500) {
    const angle = random() * Math.PI * 2;
    dir.set(0, 0.08 + random() * 0.92, 0);
    const flat = Math.sqrt(1 - dir.y * dir.y);
    dir.x = Math.cos(angle) * flat; dir.z = Math.sin(angle) * flat;
    if (dir.dot(toPlanet) > hidden) continue;                  // behind the planet
    const fade = Math.min(1, dir.y * 1.7) * (1 - 0.85 * Math.max(0, dir.dot(sun)));
    spots.push(dir.x * FAR, dir.y * FAR, dir.z * FAR);
    shine.push(fade * (0.15 + random() ** 6 * 1.6) * look.stars);
  }
  const starShape = new THREE.BufferGeometry();
  starShape.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  starShape.setAttribute('shine', new THREE.Float32BufferAttribute(shine, 1));
  const stars = new THREE.Points(starShape, new THREE.ShaderMaterial({
    // Not marked transparent, because those are drawn last and would show through the hills.
    depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float shine; varying float vShine;
      void main() { vShine = shine; gl_PointSize = 1.6 + min(shine, 1.2) * 1.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.9999999; }`,
    fragmentShader: 'varying float vShine; void main() { gl_FragColor = vec4(vec3(0.8, 0.9, 1.0) * vShine * smoothstep(0.55, 0.15, length(gl_PointCoord - 0.5)), 1.0); }',
  }));
  stars.renderOrder = 11;
  stars.frustumCulled = false;
  sky.add(stars);

  // ---------- Planet and rings ----------
  const center = toPlanet.clone().multiplyScalar(FAR);
  const pole = new THREE.Vector3(Math.sin(tilt[1]), 1, Math.sin(tilt[0]) + 0.25).normalize();
  const planetInfo = { ...shared, center: { value: center }, pole: { value: pole }, radius: { value: radius } };
  const placed = 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.9999999; }';
  // How much ring there is at a distance r from the middle (1 = the planet's edge)
  const ringCode = `
    uniform vec3 sun, center, pole; uniform float radius, time; uniform sampler2D clouds;
    float ringAt(float r) {
      float t = (r - 1.32) / 1.05;
      if (t < 0.0 || t > 1.0) return 0.0;
      float fine = texture2D(clouds, vec2(t * 1.7, 0.31)).r * 0.75 + texture2D(clouds, vec2(t * 7.0, 0.77)).r * 0.45;
      float gap = smoothstep(0.0, 0.012, abs(t - 0.62) - 0.022) * smoothstep(0.0, 0.006, abs(t - 0.86) - 0.006);
      return fine * gap * smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.93, t);
    }`;

  layer(new THREE.SphereGeometry(radius, 72, 48).translate(center.x, center.y, center.z), {
    uniforms: planetInfo, vertexShader: placed,
    fragmentShader: `${ringCode} ${code}
      varying vec3 vAt;
      void main() {
        vec3 n = normalize(vAt - center), look = normalize(vAt);
        float up = dot(n, pole);
        vec3 side = normalize(cross(pole, vec3(0.31, 0.0, 0.95)));
        vec2 at = vec2(atan(dot(n, side), dot(n, cross(pole, side))) * 0.32 + time * 0.0004, up);
        float swirl = texture2D(clouds, at * vec2(2.0, 3.0)).r - 0.5;
        float fine = texture2D(clouds, at * vec2(3.0, 14.0) + swirl * 0.15).r - 0.5;
        float band = up * 9.0 + swirl * 0.9;
        float stripes = 0.5 + 0.5 * sin(band * 2.1 + 1.0) * cos(band * 0.9);
        vec3 c = mix(vec3(0.27, 0.115, 0.075), vec3(0.68, 0.43, 0.26), smoothstep(0.12, 0.9, stripes));
        c = mix(c, vec3(0.75, 0.62, 0.5), smoothstep(0.55, 0.62, stripes) * smoothstep(0.7, 0.62, stripes) * 0.7);
        c = mix(c, vec3(0.3, 0.2, 0.24), smoothstep(0.4, 1.0, abs(up)));
        c *= 1.0 + fine * 0.9;
        float day = dot(n, sun);
        float lit = smoothstep(-0.08, 0.55, day);
        // The ring's shadow falls across the planet
        float along = -dot(vAt - center, pole) / dot(sun, pole);
        if (along > 0.0) lit *= 1.0 - 0.75 * min(1.0, ringAt(length(vAt - center + sun * along) / radius));
        float rim = pow(max(1.0 - max(dot(n, -look), 0.0), 0.0), 3.0);
        vec3 air = airColor(look);
        vec3 result = air * 0.85 + c * lit * ${(look.planet.light ?? 0.95).toFixed(3)} + vec3(0.9, 0.55, 0.45) * rim * smoothstep(-0.25, 0.5, day) * 0.3;
        gl_FragColor = vec4(mix(result, air, 0.55 * exp(-max(look.y, 0.0) * 9.0)), 1.0);
      }`,
  }, 12);

  const rings = new THREE.RingGeometry(radius * 1.3, radius * 2.4, 180, 1);
  rings.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), pole));
  rings.translate(center.x, center.y, center.z);
  layer(rings, {
    uniforms: planetInfo, vertexShader: placed, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    fragmentShader: `${ringCode}
      varying vec3 vAt;
      void main() {
        vec3 look = normalize(vAt), from = vAt - center;
        // Skip the part of the ring behind the planet
        float middle = dot(center, look), miss = dot(center, center) - middle * middle;
        if (miss < radius * radius && length(vAt) > middle) discard;
        float amount = ringAt(length(from) / radius);
        // The planet's shadow falls across the ring
        float away = dot(from, sun);
        if (away < 0.0) amount *= smoothstep(0.97, 1.03, length(from - sun * away) / radius) * 0.94 + 0.06;
        amount *= smoothstep(0.0, 0.12, look.y);
        gl_FragColor = vec4(vec3(0.82, 0.6, 0.46) * amount * 0.4, 1.0);
      }`,
  }, 13);

  // ---------- A small moon ----------
  const moonAt = new THREE.Vector3(...(look.moon || [0.62, 0.5, 0.52])).normalize().multiplyScalar(FAR);
  layer(new THREE.SphereGeometry(26, 28, 20).translate(moonAt.x, moonAt.y, moonAt.z), {
    uniforms: { ...shared, center: { value: moonAt } }, vertexShader: placed,
    fragmentShader: `uniform vec3 sun, center; uniform sampler2D clouds; varying vec3 vAt; ${code}
      void main() {
        vec3 n = normalize(vAt - center);
        float spots = texture2D(clouds, n.xy * 0.45).r * texture2D(clouds, n.zy * 1.1).r * 2.2 + 0.35;
        gl_FragColor = vec4(airColor(normalize(vAt)) + vec3(0.8, 0.76, 0.74) * spots * smoothstep(-0.03, 0.35, dot(n, sun)), 1.0);
      }`,
  }, 14);

  return {
    group: sky, clouds,
    update(dt, camera) { time.value += dt; sky.position.copy(camera.position); },
  };
}
