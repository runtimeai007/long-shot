// The dust storm of Mission 4: a wall of sand as high as a mountain, and flying sand once it is here.
// How thick the sand is changes all the time: it gets hard to see, clears up for a moment, and starts again.
import * as THREE from 'three';
import { skyCode } from './atmosphere.js';

const HIGH = 780, BEND = 0.00022;                     // of the wall: meters high, and how much it curves around the player
const THICK = 0.045;                                  // how quickly things disappear in the worst of it
const SHEETS = 7;

export function makeStorm(scene, look, clouds) {
  const sand = new THREE.Color(...look.storm), code = skyCode(look);
  scene.fog.color.copy(sand);
  // The wall. x is where it stands, and everything west of that is inside the storm.
  const shape = new THREE.PlaneGeometry(1, 1, 48, 10), info = { time: { value: 0 }, clouds: { value: clouds }, sand: { value: sand }, show: { value: 1 }, wallX: { value: -700 } };
  const wall = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: info,
    vertexShader: `uniform float wallX; varying vec2 vAt; varying vec3 vPlace;
      void main() {
        vec3 p = vec3(wallX, (position.y + 0.5) * ${HIGH.toFixed(1)} - 60.0, cameraPosition.z + position.x * 4600.0);
        float side = p.z - cameraPosition.z;
        p.x += side * side * ${BEND} - (position.y + 0.5) * (position.y + 0.5) * 130.0;
        vAt = vec2(p.z, p.y); vPlace = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform sampler2D clouds; uniform vec3 sand; uniform float time, show; varying vec2 vAt; varying vec3 vPlace;
      ${code}
      void main() {
        vec3 away = vPlace - cameraPosition; float far = length(away); vec3 d = away / far;
        // Three layers of clouds that roll upward make it boil
        float a = texture2D(clouds, vAt * vec2(0.0011, 0.0016) + vec2(time * 0.0016, -time * 0.0042)).r;
        float b = texture2D(clouds, vAt * vec2(0.0034, 0.0042) + vec2(-time * 0.003, -time * 0.009) + a * 0.35).r;
        float c = texture2D(clouds, vAt * vec2(0.011, 0.013) + vec2(time * 0.005, -time * 0.02) + b * 0.3).r;
        float puff = a * 0.5 + b * 0.33 + c * 0.17, high = clamp((vAt.y + 60.0) / ${HIGH.toFixed(1)}, 0.0, 1.0);
        float there = smoothstep(0.0, 0.12, 1.0 - high - (1.0 - puff) * 0.5);
        vec3 color = sand * sandLight(d) * mix(0.3, 1.5, smoothstep(0.36, 0.68, puff)) * mix(0.62, 1.25, high);
        color = mix(color, airColor(normalize(vec3(d.x, max(d.y, 0.015), d.z))), 1.0 - exp(-far * 0.00016));
        gl_FragColor = vec4(color, there * show);
      }`,
  }));
  wall.frustumCulled = false;
  wall.renderOrder = 20;
  // Hides the sky when there is sand in the air
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1300, 20, 12), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false, uniforms: { sand: { value: sand }, thick: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position.z = gl_Position.w * 0.9999998; }',
    fragmentShader: `uniform vec3 sand; uniform float thick; varying vec3 vDir;
      ${code}
      void main() { vec3 d = normalize(vDir); gl_FragColor = vec4(sand * sandLight(d), (1.0 - exp(-1300.0 * thick)) * mix(1.0, 1.0 - exp(-90.0 * thick), smoothstep(0.02, 0.7, d.y))); }`,
  }));
  dome.frustumCulled = false;
  dome.renderOrder = 19;
  // Sheets of sand that blow past close by
  const sheet = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, color: sand.clone().multiplyScalar(1.15), alphaMap: softCloud(), opacity: 0 });
  const sheets = Array.from({ length: SHEETS }, (_, i) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 9), sheet);
    mesh.renderOrder = 21;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, spot: new THREE.Vector3((i / SHEETS) * 90, 1 + (i % 3) * 1.4, (i * 37) % 60) };
  });
  scene.add(wall, dome);
  let time = 0, level = 0, goal = 0, wallGoal = -700, pace = 0;
  const storm = {
    thick: 0, inside: false,
    get level() { return level; },
    get wall() { return info.wallX.value; },
    // level: 0 clear air to 1 the worst. at: where the wall stands. to and speed: it moves there
    set({ level: to = goal, at, to: end, speed = 0 } = {}, now = false) {
      goal = to;
      if (now) level = to;
      if (at !== undefined) { info.wallX.value = at; wallGoal = at; }
      if (end !== undefined) { wallGoal = end; pace = speed; }
    },
    // Not called while the game is paused
    move(dt) {
      time += dt;
      level += Math.max(-dt * 0.25, Math.min(dt * 0.12, goal - level));
      const { wallX } = info;
      wallX.value += Math.max(-pace * dt, Math.min(pace * dt, wallGoal - wallX.value));
    },
    update(dt, camera, wind) {
      info.time.value += dt;
      // Gusts: slow waves that never come at the same moment twice
      const gust = 0.5 + 0.5 * Math.sin(time * 0.41 + 1.3 * Math.sin(time * 0.13)), calm = 0.16 + 0.84 * gust ** 1.4;
      const deep = THREE.MathUtils.clamp((info.wallX.value + 30 - camera.position.x) / 110, 0, 1);      // how far into the wall
      storm.inside = deep > 0.35;
      storm.gust = gust;
      const thick = 0.00012 + THICK * Math.max(level * level * calm, deep * (0.6 + 0.4 * gust));
      storm.thick += (thick - storm.thick) * (dt ? 1 - Math.exp(-dt * 2.5) : 1);
      scene.fog.density = storm.thick;
      dome.material.uniforms.thick.value = storm.thick;
      info.show.value = (1 - THREE.MathUtils.smoothstep(deep, 0.05, 0.6)) * Math.exp(-420 * Math.max(0, storm.thick - 0.001));
      wall.visible = info.show.value > 0.01;
      const strong = Math.min(1, storm.thick / 0.02);
      sheet.opacity = strong * 0.34;
      for (const { mesh, spot } of sheets) {
        mesh.visible = strong > 0.05;
        if (!mesh.visible) continue;
        spot.x += (wind.x * 2.2 + 4) * dt; spot.z += wind.z * 2.6 * dt;
        const wrap = (v, size) => THREE.MathUtils.euclideanModulo(v, size) - size / 2;
        mesh.position.set(camera.position.x + wrap(spot.x - camera.position.x, 90), camera.position.y - 1.2 + spot.y, camera.position.z + wrap(spot.z - camera.position.z, 60));
        mesh.lookAt(camera.position.x, mesh.position.y, camera.position.z);
        mesh.visible = mesh.position.distanceTo(camera.position) > 9;
      }
    },
  };
  return storm;
}

// A soft, torn cloud for the sheets
function softCloud() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 70; i++) {
    const x = 128 + (Math.sin(i * 12.9) * 0.5) * 170, y = 64 + (Math.sin(i * 78.2) * 0.5) * 56, r = 14 + (i % 7) * 6, fade = ctx.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, 'rgba(255,255,255,0.13)'); fade.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fade; ctx.fillRect(x - r * 2, y - r, r * 4, r * 2);
  }
  return new THREE.CanvasTexture(canvas);
}
