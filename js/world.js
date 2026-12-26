// The practice area, made from simple shapes. Stage 3 replaces it with the real look.
import * as THREE from 'three';
import { FIRING_LINE } from '../data/range.js';

const SUN_DIRECTION = new THREE.Vector3(-0.62, 0.3, -0.72).normalize();
const HORIZON = 0xb98a7c;

// Repeatable random numbers, so the area looks the same every time.
function makeRandom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function makeSky() {
  const sky = new THREE.Group();                     // follows the camera, so it is never reached
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1500, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        low: { value: new THREE.Color(HORIZON) },
        middle: { value: new THREE.Color(0x3f5f86) },
        high: { value: new THREE.Color(0x0b1730) },
        sun: { value: SUN_DIRECTION },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 low, middle, high, sun;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = max(d.y, 0.0);
          vec3 c = mix(low, middle, smoothstep(0.0, 0.22, h));
          c = mix(c, high, smoothstep(0.15, 0.75, h));
          float s = max(dot(d, sun), 0.0);
          c += vec3(1.0, 0.5, 0.25) * pow(s, 6.0) * 0.28;
          c += vec3(1.0, 0.85, 0.65) * smoothstep(0.9993, 0.9997, s) * 5.0;
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
  dome.renderOrder = -3;
  sky.add(dome);

  const random = makeRandom(7);
  const points = [];
  for (let i = 0; i < 900; i++) {
    const angle = random() * Math.PI * 2, up = 0.25 + random() * 0.75;
    const flat = Math.sqrt(1 - up * up);
    points.push(Math.cos(angle) * flat * 1400, up * 1400, Math.sin(angle) * flat * 1400);
  }
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)),
    new THREE.PointsMaterial({ color: 0xcfe0ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.7, fog: false, depthWrite: false }));
  stars.renderOrder = -2;
  sky.add(stars);

  // The ringed planet
  const planet = new THREE.Group();
  const bands = makeStripes(8, 256, (t, r) => {
    const v = 0.55 + 0.25 * Math.sin(t * 23) + 0.12 * Math.sin(t * 61) + r * 0.05;
    return [120 + v * 95, 105 + v * 80, 110 + v * 70, 255];
  });
  planet.add(new THREE.Mesh(
    new THREE.SphereGeometry(190, 64, 40),
    new THREE.MeshLambertMaterial({ map: bands, fog: false })));
  const ringShape = new THREE.RingGeometry(250, 420, 128, 1);
  const at = ringShape.attributes.position, uv = ringShape.attributes.uv;
  for (let i = 0; i < at.count; i++) uv.setXY(i, 0.5, (Math.hypot(at.getX(i), at.getY(i)) - 250) / 170);
  const ringMap = makeStripes(8, 256, (t, r) => {
    const gap = t > 0.58 && t < 0.65 ? 0.05 : 1;
    const edge = Math.min(1, t * 8, (1 - t) * 8);
    return [226, 205, 190, 255 * gap * edge * (0.4 + 0.25 * Math.sin(t * 47) + r * 0.15)];
  });
  const ring = new THREE.Mesh(ringShape, new THREE.MeshBasicMaterial({
    map: ringMap, color: 0xb0a8a8, transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false }));
  ring.rotation.x = Math.PI / 2;
  planet.add(ring);
  planet.position.set(520, 430, -1000);
  planet.rotation.set(0.32, 0, -0.38);
  sky.add(planet);
  return sky;
}

function makeStripes(width, height, color) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(width, height);
  const random = makeRandom(3);
  for (let y = 0; y < height; y++) {
    const rgba = color(y / (height - 1), random());
    for (let x = 0; x < width; x++) image.data.set(rgba, (y * width + x) * 4);
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeGround() {
  // Speckled dust with a faint line every 10 meters, to help judge distance.
  const size = 512, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8b8380';
  ctx.fillRect(0, 0, size, size);
  const random = makeRandom(11);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = random() > 0.5 ? 'rgba(255,240,230,0.10)' : 'rgba(30,25,35,0.12)';
    const s = 1 + random() * 4;
    ctx.fillRect(random() * size, random() * size, s, s);
  }
  ctx.fillStyle = 'rgba(225,235,245,0.22)';
  ctx.fillRect(0, 0, size, 3);
  ctx.fillRect(0, 0, 3, size);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(200, 200);
  map.anisotropy = 8;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshLambertMaterial({ map }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  return ground;
}

export function makeWorld() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HORIZON, 160, 1700);
  const sky = makeSky();
  scene.add(sky, makeGround());

  const sun = new THREE.DirectionalLight(0xffd0a0, 3.2);
  sun.position.copy(SUN_DIRECTION).multiplyScalar(130);
  sun.position.x += 20;                              // shadows cover the towers and the firing line
  sun.target.position.set(20, 0, 0);
  scene.add(sun.target);
  Object.assign(sun.shadow.camera, { left: -66, right: 66, top: 66, bottom: -66, near: 1, far: 280 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.06;
  scene.add(sun, new THREE.HemisphereLight(0x9ab8e8, 0x6b5a55, 1.5));

  const white = new THREE.MeshLambertMaterial({ color: 0xdfe5ea });
  const gray = new THREE.MeshLambertMaterial({ color: 0x59636e });
  const rock = new THREE.MeshLambertMaterial({ color: 0x6f6462, flatShading: true });
  // Colors above 1 are brighter than white, which is what makes them glow.
  const blue = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.8, 4.2) });
  const orange = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.4, 0.25) });
  const boxShape = new THREE.BoxGeometry(1, 1, 1);
  const solids = [];

  // Adds a box whose bottom sits at height y. Solid boxes block Wren and can be stood on.
  function box(x, y, z, w, h, d, material, solid = true) {
    const mesh = new THREE.Mesh(boxShape, material);
    mesh.position.set(x, y + h / 2, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = mesh.receiveShadow = material !== blue && material !== orange;
    scene.add(mesh);
    if (solid) solids.push({ min: { x: x - w / 2, y, z: z - d / 2 }, max: { x: x + w / 2, y: y + h, z: z + d / 2 } });
    return mesh;
  }

  function tower(x, z, width, height) {
    box(x, 0, z, width + 1.2, 0.8, width + 1.2, gray);
    box(x, 0.8, z, width, height, width, white);
    box(x, height * 0.78, z, width + 0.12, 0.35, width + 0.12, blue, false);
    box(x, height + 0.8, z, width * 0.6, 1.4, width * 0.6, gray);
    box(x, height + 2.2, z, 0.16, 4, 0.16, gray, false);
  }
  tower(-15, -30, 6, 17);
  tower(17, -38, 8, 26);
  tower(-34, -12, 5, 11);
  tower(24, 42, 6, 14);

  // Landing pad with low edges and lights
  box(0, 0, -16, 13, 0.3, 13, gray);
  for (const x of [-6, 6]) for (const z of [-22, -10]) box(x, 0.3, z, 0.3, 0.22, 0.3, blue, false);

  // Crates to walk around, jump on and climb: 0.5, 1 and 2 meters tall
  box(5, 0, 1, 1.6, 0.5, 1.6, white);
  box(6.6, 0, 1, 1.6, 1, 1.6, white);
  box(8.4, 0, 1, 2, 2, 2, white);
  // A bar to crouch under
  box(-7.6, 0, 1, 0.3, 1.9, 1.2, gray);
  box(-4.4, 0, 1, 0.3, 1.9, 1.2, gray);
  box(-6, 1.35, 1, 2.9, 0.55, 1.2, white);

  // Firing line: a low deck with a wall to shoot over, standing or crouched
  const line = FIRING_LINE;
  box(line.x - 1, 0, line.z, 9, line.y, 13, gray);
  box(line.x + 3.2, line.y, line.z, 0.5, 0.75, 13, white);
  box(line.x + 3.2, line.y + 0.55, line.z, 0.54, 0.05, 13, blue, false);
  box(line.x - 4.4, line.y, line.z - 5.4, 1.4, 0.9, 1.4, white);
  box(line.x - 4.4, line.y, line.z + 5.4, 1.4, 0.9, 1.4, white);
  box(line.x - 4.4, line.y + 0.9, line.z + 5.4, 0.8, 0.4, 0.6, gray);

  // Orange beacon that turns, so stutter is easy to see
  const beacon = new THREE.Group();
  box(0, 0.3, -16, 1.4, 2.2, 1.4, white);
  for (const side of [-1, 1]) {
    const lamp = new THREE.Mesh(boxShape, orange);
    lamp.scale.set(0.9, 0.22, 0.3);
    lamp.position.x = side * 0.9;
    beacon.add(lamp);
  }
  beacon.position.set(0, 3, -16);
  scene.add(beacon);

  // Rocks near the edge and hills beyond it, drawn in one go to keep the frame rate up
  const random = makeRandom(21), place = new THREE.Object3D(), rocks = [];
  // Keeps the shooting lane open, so nothing hides a target.
  const inLane = (x, z, size) => x > 0 && Math.abs(z - line.z) < 14 + size * 1.1 + x * 0.17;
  function scatter(count, near, far, small, big, flatten) {
    const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), rock, count);
    for (let i = 0; i < count; i++) {
      let x, z, size;
      do {
        const angle = random() * Math.PI * 2, away = near + random() * (far - near);
        size = small + random() * (big - small);
        x = Math.cos(angle) * away;
        z = Math.sin(angle) * away;
      } while (x < 960 && inLane(x, z, size));
      place.position.set(x, -size * 0.15, z);
      place.rotation.set(0, random() * 6, 0);
      place.scale.set(size, size * flatten * (0.6 + random() * 0.8), size);
      place.updateMatrix();
      mesh.setMatrixAt(i, place.matrix);
    }
    mesh.computeBoundingSphere();
    rocks.push(mesh);
    scene.add(mesh);
  }
  scatter(60, 68, 130, 1, 4, 0.7);
  scatter(46, 330, 620, 40, 100, 0.55);
  scatter(40, 1080, 1300, 90, 190, 0.6);             // the far ridge behind the last target

  return {
    scene, sun, solids, rocks,
    edge: 60,                                        // Wren can walk this far from the middle
    spawn: { ...line },
    spawnTurn: -Math.PI / 2,                         // facing down the range
    update(dt, camera) {
      beacon.rotation.y += dt * 1.4;
      sky.position.copy(camera.position);
    },
  };
}
