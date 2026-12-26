// Puts the place together: sky, ground, outpost, rocks, dust and light.
import * as THREE from 'three';
import { SUNRISE } from '../data/looks.js';
import { FIRING_LINE } from '../data/range.js';
import { useAir } from './atmosphere.js';
import { makeSky } from './sky.js';
import { makeTerrain } from './terrain.js';
import { makeOutpost } from './outpost.js';
import { makeRocks, makeDust } from './scenery.js';

function loadTexture(file, isColor) {
  const map = new THREE.TextureLoader().load(file);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 2;
  if (isColor) map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function makeWorld() {
  const look = SUNRISE;
  useAir(look);                                      // must run before any material is made
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xffffff, 0.001);    // turns fog on; its color comes from atmosphere.js

  const textures = { ground: loadTexture('assets/textures/ground.jpg', true), groundNormal: loadTexture('assets/textures/ground_normal.jpg', false) };
  const sky = makeSky(look);
  const terrain = makeTerrain(look, textures);
  scene.add(sky.group, terrain.group);

  const toSun = new THREE.Vector3(...look.sun).normalize();
  const sun = new THREE.DirectionalLight(new THREE.Color(...look.sunColor), look.sunPower);
  sun.target.position.set(8, 0, 2);
  sun.position.copy(toSun).multiplyScalar(170).add(sun.target.position);
  Object.assign(sun.shadow.camera, { left: -88, right: 88, top: 62, bottom: -40, near: 1, far: 400 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.08;
  // Nothing big moves here, so shadows are drawn once and kept. This saves a lot of work every frame.
  sun.shadow.autoUpdate = false;
  scene.add(sun, sun.target, new THREE.HemisphereLight(new THREE.Color(...look.skyFill), new THREE.Color(...look.groundFill), look.fillPower));

  const outpost = makeOutpost(scene, terrain.groundAt);
  const { rocks, material: rockLook } = makeRocks(scene, terrain, textures, outpost.solids);
  const dust = makeDust(scene);

  return {
    scene, sun, rocks, look, sky,
    solids: outpost.solids,
    beaconBox: outpost.beaconBox,
    setBeacon: outpost.setBeacon,
    groundAt: terrain.groundAt,
    groundHit: terrain.groundHit,
    edge: 85,                                        // Wren can walk this far from the middle
    spawn: { ...FIRING_LINE },
    spawnTurn: -Math.PI / 2,                         // facing down the range

    // Metal and white panels reflect a small, blurry copy of the sky.
    addReflections(renderer) {
      const maker = new THREE.PMREMGenerator(renderer), only = new THREE.Scene();
      only.add(sky.group);
      scene.environment = maker.fromScene(only, 0, 1, 4000).texture;
      scene.environmentIntensity = 0.55;
      scene.add(sky.group);
      maker.dispose();
    },
    setDetail(preset) {
      dust.dust.visible = preset.dust;
      for (const material of [terrain.material, rockLook]) {
        material.normalMap = preset.bumps ? textures.groundNormal : null;
        material.defines = preset.bumps ? {} : { SIMPLE_GROUND: '' };
        material.needsUpdate = true;
      }
    },
    update(dt, camera, wind, pixelsHigh) {
      sky.update(dt, camera);
      outpost.update(dt);
      dust.update(dt, wind, pixelsHigh);
    },
  };
}
