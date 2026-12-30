// The places in the game. Each has its own land, sky, buildings and light.
// The world always shows one of them, and everything else asks the world where the ground and walls are.
import * as THREE from 'three';
import { AURORA, DUSK, DUST, GOLDEN, NIGHTSHIFT, SUNRISE } from '../data/looks.js';
import { FIRING_LINE } from '../data/range.js';
import { useAir } from './atmosphere.js';
import { makeSky } from './sky.js';
import { flatness, makeTerrain, outpostMap, canyonMap, mineMap, mountainMap, plantMap, valleyMap } from './terrain.js';
import { makeOutpost } from './outpost.js';
import { makeCanyon } from './canyon.js';
import { makeMountain } from './mountain.js';
import { makeMine } from './mine.js';
import { makePlant } from './plant.js';
import { makeRoof } from './roof.js';
import { makeValley } from './valley.js';
import { loadWren } from './wren.js';
import { makeRocks, makeDust } from './scenery.js';
import { CAMP, PATH, nearest, onPath } from '../data/mountain.js';
import * as MINE from '../data/mine.js';
import { HILL } from '../data/plant.js';
import { keepOn } from '../data/path.js';
import * as VALLEY from '../data/valley.js';
import { backEdge, frontEdge, roadZ, START, WALK, ledgeHeight, CHASM } from '../data/canyon.js';

function loadTexture(file, isColor) {
  const map = new THREE.TextureLoader().load(file);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 2;
  if (isColor) map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
// Most places share the same dirt. The valley has snow.
const DIRT = ['assets/textures/ground.jpg', 'assets/textures/ground_normal.jpg'], grounds = new Map();
function groundOf({ ground: files = DIRT }) {
  if (!grounds.has(files)) grounds.set(files, { ground: loadTexture(files[0], true), groundNormal: loadTexture(files[1], false) });
  return grounds.get(files);
}

// The parts every place has: sky, ground, sun, stones and dust.
// light: what the sun's shadows cover. build(scene, terrain) adds the buildings and returns what is special here.
function makePlace({ look, map, light, stones, build }) {
  const textures = groundOf(look);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xffffff, 0.001);    // turns fog on; its color comes from atmosphere.js
  const sky = makeSky(look);
  const terrain = makeTerrain(look, textures, map);
  scene.add(sky.group, terrain.group);

  const sun = new THREE.DirectionalLight(new THREE.Color(...look.sunColor), look.sunPower);
  sun.target.position.set(...light.at);
  sun.position.set(...look.sun).normalize().multiplyScalar(light.far || 170).add(sun.target.position);
  Object.assign(sun.shadow.camera, { near: 1, far: 400, ...light.box });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.08;
  // Nothing big moves here, so shadows are drawn once and kept. This saves a lot of work every frame.
  sun.shadow.autoUpdate = false;
  scene.add(sun, sun.target, new THREE.HemisphereLight(new THREE.Color(...look.skyFill), new THREE.Color(...look.groundFill), look.fillPower));

  const built = build(scene, terrain, look, sky);
  const { rocks, pebbles, material: rockLook } = makeRocks(scene, terrain, textures, built.solids, { color: look.boulder, ...stones });
  const dust = makeDust(scene, look.dust, look.snow);
  return {
    move() {},                                       // things that move while playing
    ...built,
    scene, sun, rocks, look, sky,
    groundAt: terrain.groundAt,
    groundHit: terrain.groundHit,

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
      if (map.long) {                                // the mine: things too far away to see through the dust are not drawn
        const { x } = camera.position;
        for (const mesh of pebbles) mesh.visible = x < 600;
        for (const tile of terrain.group.children) if (tile.geometry?.boundingBox) tile.visible = x > 110 || tile.geometry.boundingBox.min.x < x + 1200;
      }
      sky.update(dt, camera);
      built.update(dt, camera, wind);
      dust.update(dt, wind, pixelsHigh);
    },
  };
}

const clamp = THREE.MathUtils.clamp;
const PLACES = {
  outpost: { look: SUNRISE, map: outpostMap, light: { at: [8, 0, 2], box: { left: -88, right: 88, top: 62, bottom: -40 } },
    stones: {
      near: (x, z) => Math.hypot(x, z) < 150,
      // Small stones near the player and down the lane, too small to hide a target
      pebble(random, solids) {
        for (;;) {
          const down = random() < 0.55;
          const x = down ? 52 + random() ** 1.6 * 330 : -70 + random() * 150, z = down ? FIRING_LINE.z + (random() - 0.5) * (50 + x * 0.3) : -75 + random() * 150;
          if (solids.some((s) => x > s.min.x - 0.6 && x < s.max.x + 0.6 && z > s.min.z - 0.6 && z < s.max.z + 0.6)) continue;
          return { x, z, size: 0.06 + random() ** 4 * 0.42 };
        }
      },
      // Boulders only where the ground is no longer flat
      boulder(random) {
        for (;;) {
          const angle = random() * Math.PI * 2, away = 60 + random() ** 1.5 * 640, x = 60 + Math.cos(angle) * away, z = Math.sin(angle) * away;
          if (flatness(x, z) > 0.75) continue;
          return { x, z, size: 1 + random() ** 3 * 7 };
        }
      },
    },
    build(scene, terrain) {
      const outpost = makeOutpost(scene, terrain.groundAt);
      return { ...outpost, reset() { outpost.setBeacon(1); },
        spawn: { ...FIRING_LINE }, spawnTurn: -Math.PI / 2,        // facing down the range
        // Wren can walk this far from the middle
        keep(pos) { pos.x = clamp(pos.x, -85, 85); pos.z = clamp(pos.z, -85, 85); },
        // Behind the menus: a slow look over the base, with the ringed planet above it
        scenic(seconds, camera) {
          const drift = Math.sin(seconds * 0.05);
          camera.position.set(-34 + drift * 3, 7, 44 + drift * 2);
          camera.lookAt(60, 17, -16);
        } };
    } },

  canyon: { look: GOLDEN, map: canyonMap, light: { at: [20, 20, 30], far: 260, box: { left: -120, right: 120, top: 130, bottom: -130, far: 520 } },
    stones: {
      near: (x, z) => x > -170 && x < 200 && z < 75 && z > -40,
      pebble(random) {
        for (;;) {
          const x = -128 + random() * 300, ledge = random() < 0.6, z = ledge ? frontEdge(x) + 1 + random() * (backEdge(x) - frontEdge(x) + 5) : roadZ(x) + (random() - 0.5) * 90;
          if (!ledge && Math.abs(z - roadZ(x)) < 6.5) continue;
          return { x, z, size: 0.06 + random() ** 3 * (ledge ? 0.3 : 0.8) };
        }
      },
      // Boulders lie along the bottom of the walls and up on the plateaus, never on the road or the ledge.
      boulder(random) {
        for (;;) {
          const x = -420 + random() * 1000, place = random();
          const z = place < 0.3 ? roadZ(x) - 30 - random() * 34 : place < 0.5 ? roadZ(x) + 20 + random() * 26 : place < 0.75 ? 84 + random() ** 2 * 300 : -125 - random() ** 2 * 300;
          if (Math.abs(x - CHASM.x) < CHASM.half + 9 || (x < -95 && x > -135 && z > -20 && z < 70)) continue;
          return { x, z, size: place < 0.5 ? 0.9 + random() ** 3 * 4.5 : 1.5 + random() ** 3 * 8 };
        }
      },
    },
    build(scene, terrain) {
      return { ...makeCanyon(scene, terrain.groundAt),
        spawn: { x: START.x, y: ledgeHeight(START.x), z: START.z }, spawnTurn: Math.PI / 2,
        keep(pos, old) {
          pos.x = clamp(pos.x, WALK.from, WALK.to);
          let z = clamp(pos.z, frontEdge(pos.x), backEdge(pos.x));
          if (Math.abs(z - pos.z) > 0.6) { pos.x = old.x; z = clamp(pos.z, frontEdge(pos.x), backEdge(pos.x)); }   // walked into the end of the wall
          pos.z = z;
        },
        scenic(seconds, camera) {
          const drift = Math.sin(seconds * 0.05);
          camera.position.set(-78 + drift * 3, 21, 40 + drift * 2);
          camera.lookAt(-124, 13, -16);
        } };
    } },

  mountain: { look: DUSK, map: mountainMap, light: { at: [-40, 36, 6], far: 260, box: { left: -180, right: 180, top: 150, bottom: -130, far: 560 } },
    stones: {
      few: 0.6,
      near: (x, z) => nearest(x, z).off < 34,
      // Small stones on and beside the path
      pebble(random) {
        const i = Math.floor(random() * (PATH.length - 1)), t = random(), [ax, az, , ar] = PATH[i], [bx, bz, , br] = PATH[i + 1], angle = random() * 7, away = Math.sqrt(random()) * (ar + (br - ar) * t + 4);
        return { x: ax + (bx - ax) * t + Math.cos(angle) * away, z: az + (bz - az) * t + Math.sin(angle) * away, size: 0.05 + random() ** 3 * 0.34 };
      },
      // Boulders lie on the slopes, never on the path or in front of the view from the ledge
      boulder(random) {
        for (;;) {
          const x = -40 + (random() - 0.5) * 520, z = 5 + (random() - 0.5) * 480, { off, wide } = nearest(x, z), size = 0.8 + random() ** 3 * 5.5;
          if (off < wide + 2 + size * 1.1 || (x > 40 && z < 0)) continue;
          return { x, z, size };
        }
      },
    },
    build(scene, terrain) {
      return { ...makeMountain(scene, terrain.groundAt),
        onPath, spawn: { ...CAMP, y: terrain.groundAt(CAMP.x, CAMP.z) }, spawnTurn: -1.34,
        keep: (pos) => keepOn(PATH, pos),
        scenic(seconds, camera) {
          const drift = Math.sin(seconds * 0.05);
          camera.position.set(-52 + drift * 3, 72.5, -31 + drift * 2);
          camera.lookAt(-84, 84, -106);
        } };
    } },

  mine: { look: DUST, map: mineMap, light: { at: [-20, 0, 0], far: 240, box: { left: -110, right: 110, top: 90, bottom: -90, far: 480 } },
    stones: {
      few: 0.6, small: 0.35, round: 2,
      near: () => false,
      pebble(random) {
        for (;;) { const x = -114 + random() * 200, z = -66 + random() * 132; if (Math.abs(z) > 5 || x < 40) return { x, z, size: 0.05 + random() ** 4 * 0.3 }; }
      },
      // Boulders out in the desert, where the buggy cannot go, and none in the view to the valves
      boulder(random) {
        for (;;) {
          const x = -400 + random() ** 1.3 * 3700, off = (random() < 0.5 ? -1 : 1) * (MINE.EDGE + 9 + random() ** 2 * 220), z = MINE.roadZ(x) + off;
          if (x < 190 && x > -150 && z > -430 && z < 74) continue;
          return { x, z, size: 1 + random() ** 3 * 6 };
        }
      },
    },
    build(scene, terrain, look, sky) {
      const { YARD, STEP_OUT } = MINE;
      return { ...makeMine(scene, terrain.groundAt, look, sky.clouds),
        spawn: { x: STEP_OUT.x, y: terrain.groundAt(STEP_OUT.x, STEP_OUT.z), z: STEP_OUT.z }, spawnTurn: STEP_OUT.turn,
        keep(pos) { pos.x = clamp(pos.x, YARD.left, YARD.right); pos.z = clamp(pos.z, YARD.top, YARD.bottom); },
        scenic(seconds, camera) {
          const drift = Math.sin(seconds * 0.05);
          camera.position.set(38 + drift * 3, 6.5, 30 + drift * 2);
          camera.lookAt(-40, 5, -6);
        } };
    } },

  factory: { look: NIGHTSHIFT, map: plantMap, light: { at: [0, 0, 46], far: 240, box: { left: -90, right: 90, top: 80, bottom: -80, far: 480 } },
    stones: {
      few: 0.5, small: 0.4, round: 2,
      near: () => false,
      pebble(random) { return { x: HILL.x + (random() - 0.5) * 60, z: 90 + random() * 40, size: 0.05 + random() ** 3 * 0.3 }; },
      // Boulders on the rough land around the factory, and none in Wren's view
      boulder(random) {
        for (;;) {
          const x = (random() - 0.5) * 420, z = 40 + random() * 200;
          if (Math.abs(x) < 66 && z < 128 || Math.abs(x) < 18 && z < 160) continue;
          return { x, z, size: 1 + random() ** 3 * 5 };
        }
      },
    },
    build(scene, terrain, look, sky) {
      const plant = makePlant(scene, terrain, look, sky);      // its numbers change while playing: ask world.plant for them
      return { ...plant, plant,
        spawn: { x: HILL.x, y: terrain.groundAt(HILL.x, HILL.z), z: HILL.z }, spawnTurn: 0,
        scenic(seconds, camera) {
          const drift = Math.sin(seconds * 0.05);
          camera.position.set(34 + drift * 3, 15, 104 + drift * 2);
          camera.lookAt(-10, 22, -30);
        } };
    } },

  valley: { look: AURORA, map: valleyMap, light: { at: [10, 34, 20], far: 200, box: { left: -72, right: 72, top: 72, bottom: -72, far: 420 } },
    stones: {
      few: 0.5, small: 0.3, round: 2,
      near: () => false,
      pebble(random) { const i = Math.floor(random() * 4), t = random(), [ax, az] = VALLEY.PATH[i], [bx, bz] = VALLEY.PATH[i + 1]; return { x: ax + (bx - ax) * t + (random() - 0.5) * 34, z: az + (bz - az) * t + (random() - 0.5) * 34, size: 0.05 + random() ** 3 * 0.25 }; },
      // Boulders at the feet of the mountains, far from everything that matters
      boulder(random) {
        for (;;) {
          const x = (random() - 0.5) * 1300, z = 150 - random() * 1500;
          if (Math.abs(x) < 300 || VALLEY.TOWERS.some((t) => Math.hypot(x - t.x, z - t.z) < 90)) continue;
          return { x, z, size: 2 + random() ** 3 * 9 };
        }
      },
    },
    build(scene, terrain) {
      const { START, CAMP } = VALLEY;
      return { ...makeValley(scene, terrain),
        spawn: { x: START.x, y: terrain.groundAt(START.x, START.z), z: START.z }, spawnTurn: START.turn,
        keep: (pos) => keepOn(VALLEY.PATH, pos),
        scenic(seconds, camera) {
          const drift = Math.sin(seconds * 0.05);
          camera.position.set(8 + drift * 2, terrain.groundAt(CAMP.x, CAMP.z) + 3.4, 15 + drift);
          camera.lookAt(-14, 41, -60);
        } };
    } },
};

export class World {
  constructor() {
    this.places = {};
    this.stage = new THREE.Group();                  // Wren, robots, bullets and smoke: they move along to the next place
    this.go('outpost');
  }

  // Building a place takes a moment, so it is only done the first time Wren goes there.
  has(name) { return !!this.places[name]; }
  // The roof has Wren's own model in it, which has to be there first. After that nothing waits, so no picture is drawn halfway.
  async loadRoof() { await loadWren(); this.places.leap ||= await makeRoof(); }
  go(name) {
    const { look, map, ...rest } = PLACES[name] || this.places[name];
    useAir(look);                                    // must run before any material is made
    this.places[name] ||= makePlace({ look, map: map(look), ...rest });
    for (const key of Object.keys(this.places[this.name] || {})) delete this[key];
    Object.assign(this, this.places[name], { name });
    this.scene.add(this.stage);
  }
}
