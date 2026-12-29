// The sea at night. It is a mirror: the big shapes and lamps of the factory are drawn a second time, upside down and
// at half detail, and the waves bend that picture. Small lamps become long shaking stripes, like on real water.
import * as THREE from 'three';
import { UP_AT } from '../data/sea.js';
import { skyCode } from './atmosphere.js';
import { makeRandom } from './noise.js';

// The slope of small waves, as a picture that repeats
export function waveSlopes(size = 256, seed = 3) {
  const random = makeRandom(seed), waves = [];
  for (let i = 0; i < 46; i++) {
    const long = 2 + Math.floor(random() ** 1.7 * 22), angle = (random() - 0.5) * 2.7 + 0.7;
    const kx = Math.round(Math.cos(angle) * long), ky = Math.round(Math.sin(angle) * long);
    if (kx || ky) waves.push([kx, ky, random() * 6.283, 1 / Math.hypot(kx, ky) ** 0.75]);
  }
  const slopes = new Float32Array(size * size * 2); let top = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let sx = 0, sy = 0;
    for (const [kx, ky, start, high] of waves) { const c = Math.cos((kx * x + ky * y) / size * 6.283185 + start) * high; sx += c * kx * 0.1; sy += c * ky * 0.1; }
    slopes[(y * size + x) * 2] = sx; slopes[(y * size + x) * 2 + 1] = sy; top = Math.max(top, Math.abs(sx), Math.abs(sy));
  }
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) data.set([128 + slopes[i * 2] / top * 127, 128 + slopes[i * 2 + 1] / top * 127, 0, 255], i * 4);
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

// One huge square is not exact enough: close to the camera its height would be wrong by a hand. So the pieces are small where
// Wren comes up (UP_AT) and get bigger farther away.
function seaShape() {
  const far = [0, 1.5, 4, 10, 30, 100, 400, 3000], steps = [...far.slice(1).reverse().map((v) => -v), ...far], n = steps.length;
  const shape = new THREE.PlaneGeometry(1, 1, n - 1, n - 1), { position } = shape.attributes;
  for (let i = 0; i < position.count; i++) position.setXYZ(i, UP_AT[0] + steps[i % n], 0, UP_AT[1] + steps[Math.floor(i / n)]);
  return shape;
}

export function makeWater(scene, look, slopes, clouds) {
  const picture = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 });
  picture.texture.minFilter = THREE.LinearMipmapLinearFilter; picture.texture.generateMipmaps = true;
  const eye = new THREE.PerspectiveCamera(), toPicture = new THREE.Matrix4();
  const info = {
    mirror: { value: picture.texture }, slopes: { value: slopes }, clouds: { value: clouds }, toPicture: { value: toPicture }, time: { value: 0 },
    sun: { value: new THREE.Vector3(...look.sun).normalize() }, ring: { value: new THREE.Vector4(0, 0, 0, 0) },   // rings: x, z, how strong, how wide
    fires: { value: [new THREE.Vector4(62, 98, 34, 1), new THREE.Vector4(-89, 110, 24, 0.35)] }, choppy: { value: 1 },
  };
  const surface = new THREE.Mesh(seaShape(), new THREE.ShaderMaterial({
    fog: false, uniforms: info,
    vertexShader: `uniform mat4 toPicture; varying vec4 vAt; varying vec3 vSpot;
      void main() { vec4 p = modelMatrix * vec4(position, 1.0); vSpot = p.xyz; vAt = toPicture * p; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `uniform sampler2D mirror, slopes, clouds; uniform float time, choppy; uniform vec3 sun; uniform vec4 ring, fires[2];
      varying vec4 vAt; varying vec3 vSpot;
      ${skyCode(look)}
      vec2 slope(vec2 p) { return texture2D(slopes, p).rg * 2.0 - 1.0; }
      void main() {
        vec3 to = vSpot - cameraPosition; float far = length(to); vec3 d = to / far;
        vec2 p = vSpot.xz;
        // Long swell, waves, and small ripples that only show up close
        float gusts = smoothstep(0.3, 0.75, texture2D(clouds, p * 0.0016 + time * 0.0012).r);        // calm and rough patches
        vec2 s = slope(p * 0.0045 + time * vec2(0.0021, 0.0032)) * 0.10 + slope(p.yx * 0.017 - time * vec2(0.0062, 0.0045)) * 0.13
               + slope(p * 0.061 + time * vec2(0.014, -0.02)) * 0.16 * (0.5 + gusts) + slope(p.yx * 0.23 + time * vec2(-0.045, 0.05)) * 0.12 * (0.4 + gusts) * exp(-far * 0.004);
        s *= choppy;
        if (ring.z > 0.0) { vec2 c = p - ring.xy; float r = length(c) + 0.001; s += c / r * cos(r * 7.0 - time * 7.5) * ring.z * exp(-r / ring.w) * smoothstep(0.1, 0.5, r); }
        vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
        float facing = max(dot(-d, n), 0.0), flatness = max(-d.y, 0.0);
        float shine = 0.022 + 0.978 * pow(clamp(1.0 - facing, 0.0, 1.0), 5.0);
        shine = min(shine, 0.86);

        // The mirrored factory. Several looks up and down make long stripes out of small lights.
        vec2 at = vAt.xy / vAt.w; float grazing = 1.0 - flatness;
        vec2 bend = vec2(s.x * 0.16, s.y * 0.42 * (0.35 + grazing)) * (0.55 + 0.45 * exp(-far * 0.004));
        float tall = 0.055 * (0.25 + grazing) * choppy; vec3 seen = vec3(0.0); float sum = 0.0;
        for (int i = -3; i <= 3; i++) {
          float k = float(i) / 3.0, w = exp(-k * k * 1.6); vec2 q = at + bend + vec2(s.y * 0.05 * k, k * tall * (0.6 + 0.9 * abs(s.x) * 6.0));
          seen += texture2D(mirror, clamp(q, 0.002, 0.998), 0.6 + abs(k)).rgb * w; sum += w;
        }
        seen /= sum;
        // Looking straight down there is little mirror left, so the water itself has to be worth looking at
        vec3 deep = vec3(0.0016, 0.0085, 0.0165) * (0.7 + 0.8 * gusts);
        vec3 lit = vec3(0.0);
        for (int i = 0; i < 2; i++) { vec3 l = fires[i].xyz - vSpot; float r2 = dot(l, l); l /= sqrt(r2); vec3 h = normalize(l - d);
          lit += vec3(1.0, 0.36, 0.07) * fires[i].w * (pow(max(dot(n, h), 0.0), 190.0) * 26.0 + 0.10 * max(dot(n, l), 0.0)) * 5200.0 / (r2 + 5200.0) ; }
        vec3 h = normalize(sun - d); float glint = pow(max(dot(n, h), 0.0), 420.0) * 7.0 + pow(max(dot(n, h), 0.0), 60.0) * 0.10;
        vec3 c = deep + vec3(0.004, 0.012, 0.019) * max(0.0, s.x + s.y + 0.12) * 3.0;
        c = mix(c, seen, shine) + lit * (0.12 + shine) + vec3(0.5, 0.66, 0.95) * glint * (0.3 + 0.7 * gusts);
        // White foam where waves break against the walls
        float wall = max(max(-1.5 - vSpot.z, abs(vSpot.x - 11.0) - 145.0), 0.0) + max(0.0, vSpot.z);
        float tower = max(abs(vSpot.x) - 7.5, vSpot.z - 24.0);
        float close1 = min(wall, max(tower, -vSpot.z)), lace = texture2D(clouds, p * 0.09 + s * 0.5 + time * 0.01).r;
        c += vec3(0.10, 0.12, 0.15) * smoothstep(0.42, 0.7, lace) * exp(-max(close1, 0.0) * 0.28) * 0.9;
        // Far water melts into the air
        float lost = 1.0 - exp(-far * (${look.air.toFixed(6)} + ${(look.haze * 0.3).toFixed(6)}));
        gl_FragColor = vec4(mix(c, airColor(vec3(d.x, 0.015, d.z)), lost), 1.0);
      }`,
  }));
  surface.frustumCulled = false; surface.renderOrder = 2;   // after the walls, so it is only painted where it can be seen
  scene.add(surface);

  const plane = new THREE.Plane(), corner = new THREE.Vector4(), flip = new THREE.Vector3();
  return {
    surface, info, picture,
    resize(width, height) { picture.setSize(Math.max(8, Math.round(width)), Math.max(8, Math.round(height))); },
    // Draws the factory upside down. Call before the real picture.
    reflect(renderer, camera) {
      camera.updateMatrixWorld();
      flip.setFromMatrixPosition(camera.matrixWorld);
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      eye.position.set(flip.x, -flip.y, flip.z);
      eye.up.set(up.x, -up.y, up.z);
      eye.lookAt(eye.position.x + forward.x, eye.position.y - forward.y, eye.position.z + forward.z);
      eye.far = camera.far; eye.near = camera.near;
      eye.updateMatrixWorld();
      eye.projectionMatrix.copy(camera.projectionMatrix);
      toPicture.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
      // Cut off everything below the sea
      plane.set(new THREE.Vector3(0, 1, 0), 0.05).applyMatrix4(eye.matrixWorldInverse);
      const m = eye.projectionMatrix.elements, q = new THREE.Vector4();
      corner.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      q.set((Math.sign(corner.x) + m[8]) / m[0], (Math.sign(corner.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
      corner.multiplyScalar(2 / corner.dot(q));
      m[2] = corner.x; m[6] = corner.y; m[10] = corner.z + 1; m[14] = corner.w;
      surface.visible = false;
      const before = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(picture); renderer.clear(); renderer.render(scene, eye);
      renderer.setRenderTarget(before); renderer.shadowMap.autoUpdate = shadows;
      surface.visible = true;
    },
  };
}
