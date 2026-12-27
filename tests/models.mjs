// Checks the Mission 3 models in assets/mission3: they load, have the right size, and the walker's feet stay on the ground.
// node tests/models.mjs models SHOTS   (SHOTS: a folder for pictures taken inside the game)
import { page, check, frames, shot, openGame, finish } from './harness.mjs';

await openGame();
const r = await page.evaluate(async () => {
  const THREE = await import('three'), { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const loader = new GLTFLoader(), out = {}, models = window.models = {};
  for (const name of ['walker', 'radio-tower', 'guard-hut', 'fence', 'fence-post', 'control-panel', 'rock-large', 'rock-medium', 'rock-small', 'dead-tree-tall', 'dead-tree-short']) {
    const file = models[name] = await loader.loadAsync(`assets/mission3/${name}.glb`), box = new THREE.Box3().setFromObject(file.scene, true);
    let triangles = 0;
    file.scene.traverse((o) => { if (o.isMesh) { triangles += o.geometry.index.count / 3; o.castShadow = o.receiveShadow = true; } });
    out[name] = { size: box.getSize(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)), bottom: +box.min.y.toFixed(3), triangles, clips: file.animations.map((c) => c.name) };
  }
  // The walk: how deep feet sink, how high they lift, and how much a foot on the ground slides
  const { scene, animations } = models.walker, mixer = new THREE.AnimationMixer(scene), walk = animations.find((c) => c.name === 'Walk');
  mixer.clipAction(walk).play();
  const feet = ['left', 'right'].map((s) => scene.getObjectByName('ankle_' + s)), box = new THREE.Box3(), at = new THREE.Vector3();
  const meters = scene.getObjectByName('walker').userData.metersPerWalkCycle, steps = 96;
  let low = 9, high = -9, slide = 0, floating = 0, before = [];
  for (let i = 0; i <= steps; i++) {
    mixer.setTime(walk.duration * (i % steps) / steps); scene.updateMatrixWorld(true);
    const lows = feet.map((foot) => { const y = box.setFromObject(foot, true).min.y; low = Math.min(low, y); high = Math.max(high, y); return y; });
    floating = Math.max(floating, Math.min(...lows));
    const spots = feet.map((foot, k) => ({ z: foot.getWorldPosition(at).z + meters * i / steps, down: lows[k] < 0.004 }));
    spots.forEach((s, k) => { if (before[k]?.down && s.down && i < steps) slide = Math.max(slide, Math.abs(s.z - before[k].z)); });
    before = spots;
  }
  out.walk = { seconds: walk.duration, low, high, floating, slide };
  return out;
});
for (const [name, m] of Object.entries(r)) console.log('      ' + name.padEnd(16), JSON.stringify(m));
const { walk, ...models } = r;
check('every model stands on the ground', Object.values(models).every((m) => m.bottom > -0.6 && m.bottom < 0.02), models);
check('the whole set is under 20,000 triangles', Object.values(models).reduce((sum, m) => sum + m.triangles, 0) < 20000);
check('the walker is 2 to 3 m tall and can walk and guard', models.walker.size[1] > 2 && models.walker.size[1] < 3 && models.walker.clips.join() === 'Walk,Guard', models.walker);
check('feet never sink in or leave the ground together', walk.low > -0.02 && walk.floating < 0.02 && walk.high > 0.1, walk);
check('a foot on the ground does not slide', walk.slide < 0.004, walk);

// Pictures inside the game, at the outpost
await page.addStyleTag({ content: 'body > :not(canvas) { visibility: hidden !important }' });
await page.evaluate(async () => {
  const THREE = await import('three'), { world } = game;
  // The most open place on the flat ground
  let X = 0, Z = 0, most = -1;
  for (let x = -64; x < 70; x += 4) for (let z = -64; z < 70; z += 4) {
    const room = Math.min(...world.solids.map((s) => Math.hypot(Math.max(s.min.x - x, 0, x - s.max.x), Math.max(s.min.z - z, 0, z - s.max.z)))) - Math.hypot(x, z) * 0.02;
    if (room > most) { most = room; X = x; Z = z; }
  }
  const put = (name, x, z, turn = 0) => { const it = models[name].scene.clone(); it.position.set(X + x, world.groundAt(X + x, Z + z), Z + z); it.rotation.y = turn; world.scene.add(it); return it; };
  put('radio-tower', -4, -12); put('guard-hut', 6, -4); for (let i = 0; i < 4; i++) put('fence', 9 + i * 3, 1); put('fence-post', 21, 1);
  put('control-panel', 2.4, -1); put('rock-large', -7, -2); put('rock-medium', -4.4, 2); put('rock-small', -2.6, 3); put('dead-tree-tall', -9, 2); put('dead-tree-short', -6.4, 4.5);
  window.walkers = [[0, 2, 0.3], [-1.6, 5.6, 2.6], [5, 5.4, 1.57]].map(([x, z, turn], i) => {
    const it = put('walker', x, z, turn), mixer = new THREE.AnimationMixer(it);
    mixer.clipAction(models.walker.animations[i === 0 ? 1 : 0]).play(); mixer.setTime(i * 0.35); return it;
  });
  window.view = (from, to) => { world.scenic = (t, camera) => { camera.position.set(X + from[0], from[1], Z + from[2]); camera.lookAt(X + to[0], to[1], Z + to[2]); }; };
  world.sun.shadow.needsUpdate = true;
});
for (const [name, from, to] of [['set', [4, 4, 24], [2, 5, -4]], ['walkers', [4.6, 1.7, 9.5], [0.8, 1.2, 4]], ['base', [3, 1.7, 3.4], [6.5, 1.3, -4]], ['panel', [2.9, 1.75, 1.2], [2.3, 1, -1]], ['nature', [-3.6, 1.7, 9], [-6.8, 1.9, 0]], ['tower', [0, 1.7, 4], [-4, 11, -12]]]) {
  await page.evaluate(([from, to]) => view(from, to), [from, to]); await frames(4); await shot('models-' + name);
}
await finish();
