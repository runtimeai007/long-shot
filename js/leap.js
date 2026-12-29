// THE LEAP: the factory from the sea side, Wren, and the cameras. It works like the other places (js/world.js),
// so js/graphics.js can draw it. For now it holds four test pictures (data/leap.js) that can be looked at in leap.html.
import * as THREE from 'three';
import { NIGHT, SHOTS } from '../data/leap.js';
import { useAir } from './atmosphere.js';
import { makeSky } from './sky.js';
import { makeFactory, makeGlows } from './factory.js';
import { makeWater, waveSlopes } from './water.js';
import { makeBeam, makeMist } from './mist.js';
import { makeWren } from './wren.js';
import { makeDeep } from './deep.js';

const V = (a) => new THREE.Vector3(...a);

export async function makeLeap() {
  useAir(NIGHT);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xffffff, 0.001);
  const sky = makeSky(NIGHT), slopes = waveSlopes(), time = { value: 0 };
  scene.add(sky.group);
  const sun = new THREE.DirectionalLight(new THREE.Color(...NIGHT.sunColor), NIGHT.sunPower);
  Object.assign(sun.shadow.camera, { near: 1, far: 900 });
  // The robots that stop at the edge of the roof and look down after her: from far away only their red eyes
  const watchers = makeGlows(Array.from({ length: 13 }, (_, i) => ({ at: [-13.2 + i * 2.2 + Math.sin(i * 7) * 0.5, 181.75 + Math.sin(i * 5) * 0.12, 24.2], color: [2.4, 0.1, 0.04], size: 1.5 })));
  scene.add(watchers);
  // The blue light on Wren. In the ending it shows where she is when the camera is far away (js/dive.js).
  const beacon = makeGlows([{ at: [0, 0, 0], color: [0.3, 0.75, 1.3], size: 1 }]);
  beacon.material.uniforms = watchers.info; beacon.visible = false; scene.add(beacon);
  sun.shadow.autoUpdate = false;
  scene.add(sun, sun.target, new THREE.HemisphereLight(new THREE.Color(...NIGHT.skyFill), new THREE.Color(...NIGHT.groundFill), NIGHT.fillPower));
  const factory = makeFactory(sky.clouds);
  scene.add(factory.group);
  const water = makeWater(scene, NIGHT, slopes, sky.clouds);

  // Orange mist around the furnace and the lamps, cold mist over the sea, steam above the chimneys
  const puffs = [], puff = (x, y, z, w, h, color, thick) => puffs.push({ at: [x, y, z], size: [w, h], color, thick });
  for (const [x, y, z, s, k] of [[62, 104, 26, 150, 0.7], [62, 60, 40, 170, 0.5], [30, 30, 40, 200, 0.35], [-89, 100, 30, 120, 0.45], [120, 40, 50, 200, 0.3], [-150, 30, 110, 210, 0.28], [250, 40, 90, 230, 0.26]]) puff(x, y, z, s, s * 0.8, [0.62 * k, 0.225 * k, 0.05 * k], 0.55);
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 60 + i * 21; puff(Math.sin(a) * r * 1.2, 7 + (i % 3) * 5, 60 + Math.abs(Math.cos(a)) * r, 190, 34, [0.045, 0.07, 0.115], 0.42); }
  for (const [x, z, top] of [[-28, -136, 352], [-4, -140, 330], [150, -178, 388], [206, -80, 262], [-172, -110, 300], [286, -60, 224]]) for (let i = 0; i < 6; i++) puff(x + i * i * 4.5 + 4, top + 12 + i * 19, z - i * 5, 26 + i * 25, 30 + i * 21, i < 2 ? [0.17, 0.085, 0.05] : [0.05, 0.056, 0.08], 0.62 - i * 0.07);
  const mist = makeMist(puffs, sky.clouds);
  scene.add(mist);

  const beams = [];
  const beam = (...a) => { const b = makeBeam(...a, sky.clouds, time); scene.add(b); beams.push(b); return b; };

  const wren = await makeWren(scene);
  const rim = new THREE.PointLight(0xff8a3c, 0, 14, 1.8), cool = new THREE.PointLight(0x8fc4ff, 0, 14, 1.8);
  scene.add(rim, cool);

  let shot = null, preset = null, clock = 0;
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 5000);
  camera.layers.enable(1);
  const stage = {
    scene, sun, sky, water, factory, wren, camera, beams, watchers, beacon, rim, cool, time, beam, deep: null, extras: new THREE.Group(), mist,
    get shot() { return shot; },
    // Metal shows a small, blurry copy of the night
    addReflections(renderer) {
      const maker = new THREE.PMREMGenerator(renderer), only = new THREE.Scene();
      const glow = (x, y, z, w, h, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false })); m.material.color.setRGB(...c); m.position.set(x, y, z); m.lookAt(0, 0, 0); only.add(m); };
      only.add(sky.group);
      glow(60, -10, -90, 60, 70, [1.6, 0.6, 0.14]); glow(-80, -20, -70, 40, 60, [0.8, 0.3, 0.08]); glow(0, -60, 0, 160, 160, [0.02, 0.035, 0.05]);
      sky.group.position.set(0, 0, 0);
      scene.environment = maker.fromScene(only, 0, 1, 4000).texture;
      scene.environmentIntensity = 0.6;
      scene.add(sky.group);
      maker.dispose();
    },
    setDetail(to) { preset = to; mist.visible = true; },
    async show(name, renderer) {
      shot = SHOTS[name];
      clock = shot.time || 0; time.value = clock;
      if (shot.deep && !this.deep) this.deep = await makeDeep(this, renderer);
      if (shot.deep) return this.deep.start(shot);
      const { look } = shot;
      sun.target.position.copy(V(shot.light.at)); sun.position.copy(V(NIGHT.sun).normalize().multiplyScalar(420)).add(sun.target.position);
      wren.light.visible = true; wren.light.scale.setScalar(shot.wren.glow || 0.5);
      const w = shot.light.wide; Object.assign(sun.shadow.camera, { left: -w, right: w, top: w, bottom: -w }); sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.bias = -0.0002 - w * 0.000004; sun.shadow.normalBias = 0.02 + w * 0.0022;
      beams.forEach((b) => scene.remove(b)); beams.length = 0;
      for (const b of shot.beams || []) beam(b.from, b.to || V(b.from).lerp(V(shot.wren.at), b.past).toArray(), b.start, b.end, b.color, b.power);
      wren.whole.position.copy(V(shot.wren.at)); wren.whole.rotation.set(...shot.wren.turn.map((d) => d * Math.PI / 180), 'YXZ');
      if (shot.wren.clip) { wren.pose({}); wren.clip(...shot.wren.clip); if (shot.wren.pose) wren.add(shot.wren.pose); } else wren.pose(shot.wren.pose);
      wren.wet.value = shot.wren.wet || 0;
      wren.settle(2.6, V(shot.wren.wind), shot.wren.pull ?? 9.8, shot.wren.drag ?? 5.5);
      for (const [lamp, key] of [[rim, 'rim'], [cool, 'cool']]) { const l = shot[key]; lamp.intensity = l ? l.power : 0; if (l) { lamp.position.copy(V(l.at)); lamp.distance = l.reach || 14; } }
      const ring = shot.ring; water.info.ring.value.set(...(ring || [0, 0, 0, 0])); water.info.choppy.value = shot.choppy ?? 1;
      if (this.special) { scene.remove(this.special); this.special = null; }
      if (shot.special) { this.special = SPECIAL[shot.special](this, shot); scene.add(this.special); }
      watchers.visible = !!shot.watched;
      this.place(0);
      sun.shadow.needsUpdate = true;
    },
    // Puts the camera there. t: seconds since the start, for a slow drift
    place(t) {
      const { eye } = shot;
      camera.position.copy(V(eye.at)); if (eye.drift) camera.position.addScaledVector(V(eye.drift), Math.sin(t * 0.25));
      camera.up.set(Math.sin((eye.roll || 0) * Math.PI / 180), Math.cos((eye.roll || 0) * Math.PI / 180), 0);
      camera.lookAt(V(eye.look)); camera.fov = eye.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    },
    // eye: another camera than its own, for the game
    update(dt, eye = camera) {
      clock += dt; time.value = clock;
      if (shot?.deep) return this.deep.update(dt, clock);
      water.info.time.value = clock; factory.fire.uniforms.time.value = clock; factory.dots.info.time.value = watchers.info.time.value = clock; mist.time.value = clock;
      sky.update(dt, eye);
      if (dt && shot && !shot.wren.far) { wren.blow(Math.min(dt, 1 / 60), clock, V(shot.wren.wind), shot.wren.pull ?? 9.8, shot.wren.drag ?? 5.5); wren.drawCloth(); }
    },
    // Before every picture
    before(renderer, eye = camera) {
      if (shot?.deep || this.diving) return;                // under water nobody sees the sea from above
      const { width, height } = renderer.domElement, half = preset?.mirror ?? 0.5;                  // how detailed the mirror picture is
      water.resize(width * half, height * half);
      factory.dots.info.tall.value = watchers.info.tall.value = height * half; const shown = wren.whole.visible; wren.whole.visible = shown && !!(shot?.wren.mirror || this.mirrored);
      // The very first mirror picture also needs the moon's shadows. They are drawn again after it, with the small parts.
      const first = sun.castShadow && !sun.shadow.map; if (first) { renderer.shadowMap.needsUpdate = true; sun.shadow.needsUpdate = true; }
      water.reflect(renderer, eye);
      if (first) sun.shadow.needsUpdate = true;
      wren.whole.visible = shown;
      factory.dots.info.tall.value = watchers.info.tall.value = height;
    },
    get view() { return shot?.deep ? this.deep.scene : scene; },
  };
  return stage;
}

// Things that only one shot has
const SPECIAL = {};
