// Under water: deep blue, with rays of light, bubbles, and the factory shining through the surface from above.
// The surface is a window: straight up you see the world outside, bent by the waves. Further to the side it is a mirror.
import * as THREE from 'three';
import { DEEP } from '../data/leap.js';
import { skyCode, useAir } from './atmosphere.js';
import { makeRandom } from './noise.js';
import { makeGlows } from './factory.js';
import { makeWren } from './wren.js';

const RAYS = 44;
const V = (a) => new THREE.Vector3(...a);

// The net of light that waves throw on the ground of a pool, as a picture that repeats
function netPicture() {
  const size = 256, data = new Uint8Array(size * size * 4), full = Math.PI * 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = x / size * full - 250, py = y / size * full - 250; let ix = px, iy = py, c = 1;
    for (let n = 0; n < 5; n++) {
      const t = 0.9 * (1 - 3.5 / (n + 1)) + 3.1, nx = px + Math.cos(t - ix) + Math.sin(t + iy), ny = py + Math.sin(t - iy) + Math.cos(t + ix);
      ix = nx; iy = ny;
      c += 1 / Math.hypot(px / (Math.sin(ix + t) / 0.005), py / (Math.cos(iy + t) / 0.005));
    }
    const v = Math.min(1, Math.abs(1.17 - (c / 5) ** 1.4) ** 8);
    data.fill(v * 255, (y * size + x) * 4, (y * size + x) * 4 + 4);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
  return map;
}

export async function makeDeep(stage, renderer) {
  // A picture of everything above the water, in all directions
  const around = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const eyes = new THREE.CubeCamera(0.5, 4000, around);
  eyes.position.set(0, 1.5, 64); eyes.layers.enable(1);
  stage.water.surface.visible = false; stage.wren.whole.visible = false; stage.wren.strips.forEach((s) => { s.mesh.visible = false; });
  stage.sky.group.position.copy(eyes.position); stage.factory.dots.info.tall.value = 512;
  stage.scene.add(eyes); eyes.update(renderer, stage.scene); stage.scene.remove(eyes);
  stage.water.surface.visible = stage.wren.whole.visible = true; stage.wren.strips.forEach((s) => { s.mesh.visible = true; });

  useAir(DEEP);
  const scene = new THREE.Scene(), code = skyCode(DEEP), net = netPicture(), time = { value: 0 }, { slopes, clouds } = stage.water.info;
  scene.fog = new THREE.FogExp2(0xffffff, 0.001);
  scene.environment = stage.scene.environment; scene.environmentIntensity = 0.25;
  const light = V(DEEP.sun).normalize();
  const sun = new THREE.DirectionalLight(new THREE.Color(...DEEP.sunColor), DEEP.sunPower);
  sun.position.copy(light).multiplyScalar(60);
  const fire = new THREE.DirectionalLight(0xff7a28, 1.5); fire.position.set(26, 34, -60);
  scene.add(sun, fire, new THREE.HemisphereLight(new THREE.Color(...DEEP.skyFill), new THREE.Color(...DEEP.groundFill), DEEP.fillPower));

  // The water far away
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position.z = gl_Position.w * 0.9999999; }',
    fragmentShader: `varying vec3 vDir; ${code} void main() { gl_FragColor = vec4(airColor(normalize(vDir)), 1.0); }` }));
  dome.frustumCulled = false; dome.renderOrder = -1;
  scene.add(dome);

  // The surface, seen from below
  const top = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
    fog: false, uniforms: { slopes, clouds, time, net: { value: net }, around: { value: around.texture } },
    vertexShader: 'varying vec3 vSpot; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vSpot = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform sampler2D slopes, clouds, net; uniform samplerCube around; uniform float time; varying vec3 vSpot;
      ${code}
      vec2 slope(vec2 p) { return texture2D(slopes, p).rg * 2.0 - 1.0; }
      void main() {
        vec3 to = vSpot - cameraPosition; float far = length(to); vec3 d = to / far; vec2 p = vSpot.xz;
        vec2 s = slope(p * 0.012 + time * vec2(0.004, 0.006)) * 0.20 + slope(p.yx * 0.045 - time * vec2(0.012, 0.009)) * 0.20 + slope(p * 0.16 + time * vec2(-0.03, 0.035)) * 0.13 * exp(-far * 0.02);
        vec3 n = normalize(vec3(s.x, -1.0, s.y));
        vec3 through = refract(d, n, 1.33), back = reflect(d, n);
        vec3 mirror = airColor(back) * vec3(0.5, 0.55, 0.62);
        vec3 c = mirror;
        if (dot(through, through) > 0.0) {
          float slant = clamp(dot(-n, through), 0.0, 1.0), bounce = 0.02 + 0.98 * pow(1.0 - slant, 5.0);
          vec3 world = textureLod(around, vec3(-through.x, max(through.y, 0.02), through.z), 0.8).rgb;
          world += textureLod(around, vec3(-through.x, max(through.y, 0.02), through.z), 3.5).rgb * 0.45;         // a soft glow around every light
          world *= vec3(1.25, 0.5, 0.15); world *= 0.95 / (1.0 + 0.35 * world.r);
          c = mix(world + vec3(0.001, 0.022, 0.045), mirror, bounce);
        }
        float bright = texture2D(net, p * 0.05 + s * 0.35 + time * 0.006).r;
        c += vec3(0.03, 0.17, 0.27) * bright * 0.45;
        gl_FragColor = vec4(mix(c, airColor(d), 1.0 - exp(-far * ${(DEEP.air * 0.62).toFixed(4)})), 1.0);
      }`,
  }));
  top.material.side = THREE.DoubleSide;
  scene.add(top);

  // The feet of the factory: huge round pillars that go down into the dark, with a lamp here and there
  const netLight = (material) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { net: { value: net }, time });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot, vOut;').replace('#include <fog_vertex>', `#include <fog_vertex>
        vec4 spot = vec4(transformed, 1.0); vec3 facing = objectNormal;
        #ifdef USE_INSTANCING
          spot = instanceMatrix * spot; facing = mat3(instanceMatrix) * facing;
        #endif
        vSpot = (modelMatrix * spot).xyz; vOut = normalize(mat3(modelMatrix) * facing);`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot, vOut; uniform sampler2D net; uniform float time;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec2 fall = vSpot.xz - vSpot.y * vec2(${(light.x / light.y).toFixed(3)}, ${(light.z / light.y).toFixed(3)});
          float dance = texture2D(net, fall * 0.11 + time * vec2(0.012, 0.008)).r + texture2D(net, fall * 0.07 - time * 0.01).r;
          totalEmissiveRadiance += diffuseColor.rgb * vec3(0.3, 0.8, 1.0) * dance * max(dot(normalize(vOut), vec3(${light.toArray().map((n) => n.toFixed(3)).join(', ')})) + 0.25, 0.0) * exp(vSpot.y * 0.045) * 2.4;`);
    };
    return material;
  };
  const random = makeRandom(9), stone = netLight(new THREE.MeshStandardMaterial({ color: 0x33454c, roughness: 0.9 })), pillars = [], lamps = [];
  const pillar = (x, z, r) => { pillars.push([x, z, r]); for (let i = 0; i < 4; i++) { const y = -5 - i * 11 - random() * 4, a = 0.5 + random() * 1.2 * (x < 0 ? 1 : -1); lamps.push({ at: [x + Math.sin(a) * (r + 0.8), y, z + Math.cos(a) * (r + 0.8)], color: [0.95, 0.36, 0.07], size: 3.2 }); } };
  for (const [x, z, r] of [[-26, 32, 5], [15, 27, 6], [-6, 14, 5], [38, 20, 6], [-48, 24, 6], [62, 24, 8], [-74, 30, 8]]) pillar(x, z, r);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.15, 1, 28, 1, true), stone, pillars.length), rings = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 28), stone, pillars.length * 4), spot = new THREE.Object3D();
  pillars.forEach(([x, z, r], i) => {
    spot.position.set(x, -60, z); spot.scale.set(r, 124, r); spot.updateMatrix(); posts.setMatrixAt(i, spot.matrix);
    for (let k = 0; k < 4; k++) { spot.position.set(x, -3 - k * 12, z); spot.scale.set(r * 1.16, 1.4, r * 1.16); spot.updateMatrix(); rings.setMatrixAt(i * 4 + k, spot.matrix); }
  });
  posts.frustumCulled = rings.frustumCulled = false;
  scene.add(posts, rings);
  const dots = makeGlows(lamps);
  dots.info.air.value = 0.035;
  scene.add(dots);

  // Rays: long soft shafts that hang from the surface along the light. They always turn their flat side to the camera.
  const shaft = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(2, 1), feet = [], looks = [];
  shaft.index = quad.index; shaft.setAttribute('position', quad.attributes.position); shaft.setAttribute('uv', quad.attributes.uv);
  for (let i = 0; i < RAYS; i++) {
    const warm = i % 4 === 3, a = random(), far = random();
    feet.push((a - 0.5) * 2 * (9 + far * 26) - 2, 63 - far * 46);                         // where it starts on the surface
    looks.push(0.5 + random() ** 2 * 2.6, 16 + random() * 22, 0.35 + random() * 0.65, warm ? 1 : 0);   // width, length, power, color
  }
  shaft.setAttribute('foot', new THREE.InstancedBufferAttribute(new Float32Array(feet), 2)); shaft.setAttribute('look', new THREE.InstancedBufferAttribute(new Float32Array(looks), 4));
  const rays = new THREE.Mesh(shaft, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide, uniforms: { clouds, time },
    vertexShader: `attribute vec2 foot; attribute vec4 look; uniform float time; varying vec2 vUv; varying vec4 vLook; varying float vFar, vSeed;
      void main() {
        vec3 down = look.w > 0.5 ? normalize(vec3(-0.18, -1.0, 0.42)) : -normalize(vec3(${light.toArray().map((n) => n.toFixed(3)).join(', ')})), start = vec3(foot.x + sin(time * 0.11 + foot.y) * 0.8, 0.0, foot.y);
        float along = 0.5 - position.y; vec3 p = start + down * along * look.y;
        vec3 side = normalize(cross(down, p - cameraPosition));
        p += side * position.x * look.x * (0.55 + along * 1.1);
        vUv = vec2(position.x, along); vLook = look; vSeed = foot.x * 0.37 + foot.y * 0.13;
        vec4 v = viewMatrix * vec4(p, 1.0); vFar = -v.z; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `uniform sampler2D clouds; uniform float time; varying vec2 vUv; varying vec4 vLook; varying float vFar, vSeed;
      void main() {
        float side = 1.0 - vUv.x * vUv.x, stripes = texture2D(clouds, vec2(vUv.x * 0.16 + vSeed, time * 0.012 + vUv.y * 0.02)).r;
        float breath = 0.6 + 0.4 * sin(time * 0.5 + vSeed * 9.0);
        float show = side * side * smoothstep(0.28, 0.72, stripes) * smoothstep(0.0, 0.06, vUv.y) * pow(max(1.0 - vUv.y, 0.0), 1.4) * breath * vLook.z * exp(-vFar * 0.028) * smoothstep(1.0, 5.0, vFar);
        gl_FragColor = vec4(mix(vec3(0.10, 0.46, 0.66), vec3(0.85, 0.30, 0.06), vLook.w) * show * 0.85, 1.0);
      }`,
  }));
  rays.frustumCulled = false; rays.renderOrder = 28;
  scene.add(rays);

  // Tiny things floating in the water
  const motes = new THREE.BufferGeometry(), at = [], size = [];
  for (let i = 0; i < 900; i++) { at.push((random() - 0.5) * 44, -random() * 30, 40 + random() * 36); size.push(0.25 + random() ** 3 * 1.1); }
  motes.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); motes.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
  const specks = new THREE.Points(motes, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { time, tall: dots.info.tall },
    vertexShader: `attribute float size; uniform float time, tall; varying float vShow;
      void main() { vec3 p = position + vec3(sin(time * 0.3 + position.y), sin(time * 0.21 + position.x) * 0.6, cos(time * 0.26 + position.z)) * 0.5; vec4 v = viewMatrix * vec4(p, 1.0); float far = -v.z;
        gl_Position = projectionMatrix * v; float wide = size * 0.032 * projectionMatrix[1][1] * tall / max(far, 0.2); gl_PointSize = clamp(wide, 1.0, 26.0); vShow = exp(-far * 0.07) * smoothstep(0.3, 1.4, far) * min(1.0, wide) / (1.0 + max(0.0, wide - 6.0) * 0.35) * exp(p.y * 0.04); }`,
    fragmentShader: 'varying float vShow; void main() { gl_FragColor = vec4(vec3(0.35, 0.75, 0.9) * vShow * 0.75 * smoothstep(1.0, 0.2, length(gl_PointCoord - 0.5) * 2.0), 1.0); }' }));
  specks.frustumCulled = false; specks.renderOrder = 29;
  scene.add(specks);

  const wren = await makeWren(scene);
  // Bubbles: round, bright at the rim, with a small shine. They come off her and wobble up.
  const BUBBLES = 700, ball = new THREE.InstancedBufferGeometry(), face = new THREE.PlaneGeometry(2, 2);
  ball.index = face.index; ball.setAttribute('position', face.attributes.position);
  const seeds = new Float32Array(BUBBLES * 4), kinds = new Float32Array(BUBBLES);
  for (let i = 0; i < BUBBLES; i++) { seeds.set([random(), random(), random(), random()], i * 4); kinds[i] = i < 230 ? 0 : i < 340 ? 1 : 2; }
  ball.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4)); ball.setAttribute('kind', new THREE.InstancedBufferAttribute(kinds, 1));
  // entry: where she went in. since: seconds ago. breath: how many bubbles come off her
  const home = { value: new THREE.Vector3() }, entry = { value: new THREE.Vector3() }, since = { value: 99 }, breath = { value: 1 };
  const bubbles = new THREE.Mesh(ball, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { time, home, entry, since, breath, around: { value: around.texture } },
    vertexShader: `attribute vec4 seed; attribute float kind; uniform float time, since, breath; uniform vec3 home, entry; varying vec2 vAt; varying float vFar, vHigh; varying vec3 vRight, vUp, vFront;
      void main() {
        float life = fract(seed.x + time * (0.10 + 0.08 * seed.y)), size = mix(0.008, 0.06, pow(seed.z, 3.0)) * (kind > 0.5 ? 1.25 : 1.0);
        vec3 p;
        if (kind < 0.5) {                                                              // from her
          float a = seed.w * 6.283, spread = (0.10 + 0.55 * life) * sqrt(seed.y);
          p = home + vec3(cos(a) * spread, -0.9 + life * 8.4, sin(a) * spread); size *= breath;
        } else if (kind > 1.5) {                                                       // the air she took down with her
          float born = seed.x * seed.x * 1.5, age = since - born, a = seed.w * 6.283, spread = (0.15 + 0.5 * seed.y) * (1.0 + age * 0.35);
          p = entry + vec3(cos(a) * spread, 0.3 - 9.4 * (1.0 - exp(-1.9 * born)) + age * (0.8 + 1.5 * seed.z) * (1.0 - 0.4 * exp(-age)), sin(a) * spread);
          size = mix(0.012, 0.15, pow(seed.z, 4.0)) * step(0.0, age) * smoothstep(0.0, -0.5, p.y); life = 0.6;
        } else p = vec3((seed.y - 0.5) * 34.0, -26.0 + life * 26.0, 44.0 + seed.w * 26.0);   // from below, all around
        p += vec3(sin(time * 3.1 + seed.x * 40.0), 0.0, cos(time * 2.7 + seed.y * 40.0)) * 0.05 * (0.4 + life);
        size *= 0.55 + 0.7 * life; p.y = min(p.y, -0.05);
        vec4 v = viewMatrix * vec4(p, 1.0); vFar = -v.z; vHigh = p.y;
        size *= smoothstep(0.0, 0.05, life) * smoothstep(0.4, 1.2, vFar);
        vAt = position.xy; v.xy += position.xy * size * vec2(1.0 + 0.10 * sin(time * 9.0 + seed.z * 30.0), 1.0);
        vRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vFront = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `uniform samplerCube around; varying vec2 vAt; varying float vFar, vHigh; varying vec3 vRight, vUp, vFront;
      ${code}
      void main() {
        float r2 = dot(vAt, vAt); if (r2 > 1.0) discard;
        float z = sqrt(1.0 - r2); vec3 n = vRight * vAt.x + vUp * vAt.y + vFront * z, bounce = reflect(-vFront, n);
        float rim = pow(1.0 - z, 1.7), edge = smoothstep(1.0, 0.92, r2);
        vec3 c = airColor(bounce) * 1.6 * rim + vec3(0.25, 0.75, 0.95) * rim * (0.35 + 0.65 * max(n.y, 0.0));
        c += vec3(0.7, 0.95, 1.0) * smoothstep(0.93, 0.985, dot(n, normalize(vec3(${light.toArray().map((x) => x.toFixed(2)).join(', ')}) + vFront))) * 1.5;
        c += vec3(1.0, 0.42, 0.1) * smoothstep(0.80, 0.97, dot(n, normalize(vec3(0.35, 0.3, -0.85) + vFront * 0.6))) * 0.7;
        float show = edge * exp(-vFar * 0.055) * exp(vHigh * 0.02);
        gl_FragColor = vec4(c * show, rim * 0.35 * show);
      }`,
  }));
  bubbles.frustumCulled = false; bubbles.renderOrder = 27;
  scene.add(bubbles);

  const rim = new THREE.PointLight(0x5fd0ff, 14, 9, 1.8), glow = new THREE.PointLight(0xff8a30, 2.2, 4, 1.8);
  scene.add(rim, glow);
  let shot = null;
  return {
    scene, wren, info: { time, home, entry, since, breath },
    // For the game (js/dive.js): the lamps and the bubbles go with her. t: seconds since she went in
    follow(at, t) {
      home.value.lerp(at, t < 0.1 ? 1 : 0.06); since.value = t; breath.value = 0.9 * Math.min(1, Math.max(0, (t - 1.6) / 1.5));
      rim.position.set(at.x - 1.4, at.y + 2.2, at.z - 0.6); glow.position.set(at.x + 0.6, at.y + 0.4, at.z + 0.9);
    },
    move(dt) { time.value += dt; dots.info.time.value = time.value; dots.info.tall.value = renderer.domElement.height; },
    start(to) {
      shot = to;
      wren.whole.position.copy(V(shot.wren.at)); wren.whole.rotation.set(...shot.wren.turn.map((d) => d * Math.PI / 180), 'YXZ');
      wren.pose({}); wren.clip(...shot.wren.clip); if (shot.wren.pose) wren.add(shot.wren.pose);
      wren.wet.value = 1; wren.light.scale.setScalar(shot.wren.glow || 0.5);
      wren.settle(4, V(shot.wren.wind), shot.wren.pull, shot.wren.drag);
      home.value.copy(wren.whole.position);
      rim.position.copy(wren.whole.position).add(new THREE.Vector3(-1.4, 2.2, -0.6)); glow.position.copy(wren.whole.position).add(new THREE.Vector3(0.6, 0.4, 0.9));
      stage.place(0); this.update(0, shot.time);
    },
    update(dt, clock) {
      time.value = clock;
      dots.info.time.value = clock; dots.info.tall.value = renderer.domElement.height;
      if (dt) { wren.blow(Math.min(dt, 1 / 60), clock * 0.35, V(shot.wren.wind), shot.wren.pull, shot.wren.drag); wren.drawCloth(); }
    },
  };
}
