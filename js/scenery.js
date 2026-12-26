// Loose things on the ground: stones, boulders and drifting dust.
import * as THREE from 'three';
import { FIRING_LINE } from '../data/range.js';
import { flatness } from './terrain.js';
import { makeRandom, noise } from './noise.js';

// A lumpy rock, made by pushing the points of a ball in and out
function rockShape(detail, seed) {
  const shape = new THREE.IcosahedronGeometry(1, detail), at = shape.attributes.position, p = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i);
    const lump = 1 + 0.55 * noise(p.x * 1.3 + seed, p.y * 1.3 + p.z * 0.9 + seed) + 0.2 * noise(p.x * 3.4 + seed, p.z * 3.4 - p.y);
    p.multiplyScalar(lump);
    p.y = Math.max(p.y * 0.8, -0.35);
    at.setXYZ(i, p.x, p.y, p.z);
  }
  shape.computeVertexNormals();
  const uv = shape.attributes.uv;
  for (let i = 0; i < at.count; i++) uv.setXY(i, (at.getX(i) + at.getY(i) * 0.6) * 0.5, (at.getZ(i) + at.getY(i) * 0.7) * 0.5);
  return shape;
}

export function makeRocks(scene, terrain, textures, solids) {
  const look = new THREE.MeshLambertMaterial({ map: textures.ground, normalMap: textures.groundNormal, color: new THREE.Color(1.15, 0.92, 0.84) });
  const random = makeRandom(31), place = new THREE.Object3D(), tint = new THREE.Color(), big = [];
  const line = FIRING_LINE;

  function scatter(count, detail, seed, pick, solid) {
    const mesh = new THREE.InstancedMesh(rockShape(detail, seed), look, count);
    for (let i = 0; i < count; i++) {
      const { x, z, size } = pick();
      place.position.set(x, terrain.groundAt(x, z) - size * 0.1, z);
      place.rotation.set((random() - 0.5) * 0.4, random() * 7, (random() - 0.5) * 0.4);
      place.scale.set(size * (0.8 + random() * 0.5), size * (0.6 + random() * 0.6), size * (0.8 + random() * 0.5));
      place.updateMatrix();
      mesh.setMatrixAt(i, place.matrix);
      const shade = (0.75 + random() * 0.4) * (0.35 + 0.65 * terrain.sunlight(x, place.position.y + size, z));
      mesh.setColorAt(i, tint.setRGB(shade, shade * 0.97, shade * 0.95));
      if (solid && Math.hypot(x, z) < 150) {
        const w = size * 0.75, y = place.position.y;
        solids.push({ min: { x: x - w, y: y - 1, z: z - w }, max: { x: x + w, y: y + size * 0.55, z: z + w } });
      }
    }
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    mesh.castShadow = solid;
    scene.add(mesh);
    if (solid) big.push(mesh);
  }

  // Small stones near the player and down the lane, too small to hide a target
  const pebble = () => {
    for (;;) {
      const down = random() < 0.55;
      const x = down ? 52 + random() ** 1.6 * 330 : -70 + random() * 150, z = down ? line.z + (random() - 0.5) * (50 + x * 0.3) : -75 + random() * 150;
      if (solids.some((s) => x > s.min.x - 0.6 && x < s.max.x + 0.6 && z > s.min.z - 0.6 && z < s.max.z + 0.6)) continue;
      return { x, z, size: 0.06 + random() ** 4 * 0.42 };
    }
  };
  // Boulders only where the ground is no longer flat
  const boulder = () => {
    for (;;) {
      const angle = random() * Math.PI * 2, away = 60 + random() ** 1.5 * 640, x = 60 + Math.cos(angle) * away, z = Math.sin(angle) * away;
      if (flatness(x, z) > 0.75) continue;
      return { x, z, size: 1 + random() ** 3 * 7 };
    }
  };
  scatter(420, 1, 3, pebble, false);
  scatter(420, 1, 9, pebble, false);
  scatter(90, 3, 5, boulder, true);
  scatter(90, 3, 14, boulder, true);
  return { rocks: big, material: look };
}

// Dust that drifts with the real wind, so it can be used to read it
export function makeDust(scene) {
  const COUNT = 420, box = new THREE.Vector3(70, 9, 70), random = makeRandom(77);
  const spots = new Float32Array(COUNT * 3), sizes = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    spots.set([random() * box.x, random() ** 1.7 * box.y, random() * box.z], i * 3);
    sizes[i] = 0.4 + random() ** 3 * 1.5;
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  shape.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  const drift = new THREE.Vector3(), info = { drift: { value: drift }, box: { value: box }, high: { value: 1 }, time: { value: 0 } };
  const dust = new THREE.Points(shape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: info,
    vertexShader: `
      attribute float size; uniform vec3 drift, box; uniform float high, time; varying float vShow;
      void main() {
        vec3 p = position + drift;
        p.xz = mod(p.xz - cameraPosition.xz, box.xz) - box.xz * 0.5 + cameraPosition.xz;
        p.y += sin(time * 0.7 + position.x * 3.0) * 0.25;
        vec4 view = viewMatrix * vec4(p, 1.0);
        float away = length(view.xyz);
        vShow = smoothstep(1.2, 5.0, away) * smoothstep(34.0, 18.0, away) * smoothstep(9.0, 3.0, p.y);
        gl_PointSize = clamp(size * 0.03 * high * projectionMatrix[1][1] / away, 1.0, 14.0);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying float vShow;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(vec3(1.5, 0.95, 0.65), smoothstep(0.5, 0.1, d) * vShow * 0.4);
      }`,
  }));
  dust.frustumCulled = false;
  scene.add(dust);
  return {
    dust,
    update(dt, wind, pixelsHigh) {
      info.time.value += dt;
      info.high.value = pixelsHigh / 2;
      drift.x = (drift.x + wind.x * dt) % box.x;
      drift.z = (drift.z + wind.z * dt) % box.z;
    },
  };
}
