// Checks the 3D models made for the missions: they load, have the right size, and their moving parts move well.
// node tests/models.mjs models SHOTS     the Mission 3 models in assets/mission3
// node tests/models.mjs mission4 SHOTS   the Mission 4 models in assets/mission4
// SHOTS: a folder for pictures taken inside the game
import { page, part, check, frames, shot, openGame, finish } from './harness.mjs';

await openGame();
if (part === 'mission4') { await mission4(); await finish(); }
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

// ---------- Mission 4 ----------
async function mission4() {
  const r = await page.evaluate(async () => {
    const THREE = await import('three'), { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const loader = new GLTFLoader(), out = {}, models = window.models = {}, box = new THREE.Box3(), v = new THREE.Vector3();
    for (const name of ['buggy', 'robot-bike', 'pip', 'tunnel', 'water-pump', 'giant-drill', 'mine-cart', 'rails', 'barrel-blue', 'barrel-rust', 'beam', 'roof-support', 'lantern', 'work-light']) {
      const file = models[name] = await loader.loadAsync(`assets/mission4/${name}.glb`); let triangles = 0;
      box.setFromObject(file.scene, true);
      file.scene.traverse((o) => { if (o.isMesh) { triangles += o.geometry.index.count / 3; o.castShadow = o.receiveShadow = true; } });
      out[name] = { size: box.getSize(v).toArray().map((x) => +x.toFixed(2)), bottom: +box.min.y.toFixed(3), triangles, clips: file.animations.map((c) => c.name) };
    }
    // Wheels: they stand on the ground, stay in place while they turn, and turn about their middle
    const wheels = (name, parts) => parts.map((part) => {
      const scene = models[name].scene, wheel = scene.getObjectByName(part), radius = scene.getObjectByName(name).userData.wheelRadius, spot = () => { scene.updateMatrixWorld(true); return wheel.getWorldPosition(new THREE.Vector3()); };
      const rest = spot(), start = wheel.rotation.x, lows = [];
      for (let i = 0; i < 24; i++) { wheel.rotation.x = start + i * Math.PI / 12; spot(); lows.push(box.setFromObject(wheel, true).min.y); }
      wheel.rotation.x = start; spot();
      return { part, high: rest.y - radius, low: Math.min(...lows), most: Math.max(...lows) };
    });
    out.wheels = [...wheels('buggy', ['wheel_front_left', 'wheel_front_right', 'wheel_rear_left', 'wheel_rear_right']), ...wheels('robot-bike', ['wheel_front', 'wheel_rear']), ...wheels('mine-cart', ['axle_front', 'axle_rear'])];
    // Steering to the left: the front of each front wheel goes toward +x
    const steer = (name, joint, wheel) => {
      const scene = models[name].scene, node = scene.getObjectByName(joint), ahead = new THREE.Object3D(); ahead.position.z = 1; node.add(ahead);
      const from = () => { scene.updateMatrixWorld(true); return ahead.getWorldPosition(new THREE.Vector3()).sub(node.getWorldPosition(new THREE.Vector3())); };
      node.rotation.y = 0.4; const way = from(); node.rotation.y = 0; from(); ahead.removeFromParent();
      return { name, joint, x: way.x, wheel: !!node.getObjectByName(wheel) };
    };
    out.steer = [steer('buggy', 'steer_left', 'wheel_front_left'), steer('buggy', 'steer_right', 'wheel_front_right'), steer('robot-bike', 'steer', 'wheel_front')];
    // Pip's colors can change, and his raised hand stays clear of his head
    const pip = models.pip.scene, paints = new Set(); pip.traverse((o) => { if (o.isMesh) paints.add(o.material.name); });
    const mixer = new THREE.AnimationMixer(pip), wave = models.pip.animations.find((c) => c.name === 'Wave'), action = mixer.clipAction(wave), at = [];
    const points = (node) => { const list = []; node.traverse((o) => { if (o.isMesh) for (let i = 0; i < o.geometry.attributes.position.count; i += 2) list.push(new THREE.Vector3().fromBufferAttribute(o.geometry.attributes.position, i).applyMatrix4(o.matrixWorld)); }); return list; };
    action.play(); let gap = 9, top = 0;
    for (let i = 4; i < 20; i++) {
      mixer.setTime(wave.duration * i / 24); pip.updateMatrixWorld(true);
      const head = points(pip.getObjectByName('head')); for (const p of points(pip.getObjectByName('arm_right'))) { top = Math.max(top, p.y); if (p.y > 0.36) for (const q of head) gap = Math.min(gap, p.distanceTo(q)); }
    }
    action.stop(); mixer.uncacheRoot(pip);
    out.hello = { paints: [...paints], gap, top };
    return out;
  });
  const { wheels, steer, hello, ...models } = r;
  for (const [name, m] of Object.entries(models)) console.log('      ' + name.padEnd(16), JSON.stringify(m));
  // Rock, posts, rail ties and pipes go into the ground on purpose. The cart's wheels have rims that hang beside the rail.
  const buried = { tunnel: 0.31, 'mine-cart': 0.031, 'water-pump': 0.09, rails: 0.07, 'roof-support': 0.05 };
  check('every model stands on the ground', Object.entries(models).every(([name, m]) => m.bottom > -(buried[name] || 0.01) && m.bottom < 0.01), models);
  check('the whole set is under 55,000 triangles', Object.values(models).reduce((sum, m) => sum + m.triangles, 0) < 55000);
  check('the buggy is the size of a car and the drill is a giant', models.buggy.size[2] > 3.4 && models.buggy.size[2] < 4.4 && models['giant-drill'].size[2] > 7, [models.buggy, models['giant-drill']]);
  check('wheels stand on the ground at every turn', wheels.every((w) => Math.abs(w.high) < 0.001 && w.low > (w.part.startsWith('axle') ? -0.031 : -0.008) && w.most < 0.03), wheels);
  check('front wheels steer to the left with +y', steer.every((s) => s.x > 0.3 && s.wheel), steer);
  check('Pip can change color and wave', ['body_color', 'eye_color', 'scarf_color'].every((n) => hello.paints.includes(n)) && models.pip.clips.join() === 'Idle,Wave,Walk', hello);
  check('his waving hand stays clear of his head', hello.gap > 0.01 && hello.top > 0.38, hello);
  check('the pump and the drill can run', models['water-pump'].clips.join() === 'Run' && models['giant-drill'].clips.join() === 'Drill');

  // Pictures inside the game, out on the open ground
  await page.addStyleTag({ content: 'body > :not(canvas) { visibility: hidden !important }' });
  await page.evaluate(async () => {
    const THREE = await import('three'), { world } = game;
    let X = 0, Z = 0, most = -1;
    for (let x = -64; x < 70; x += 4) for (let z = -64; z < 70; z += 4) {
      const room = Math.min(...world.solids.map((s) => Math.hypot(Math.max(s.min.x - x, 0, x - s.max.x), Math.max(s.min.z - z, 0, z - s.max.z)))) - Math.hypot(x, z) * 0.02;
      if (room > most) { most = room; X = x; Z = z; }
    }
    const put = (name, x, z, turn = 0, up = 0) => { const it = models[name].scene.clone(); it.position.set(X + x, world.groundAt(X + x, Z + z) + up, Z + z); it.rotation.y = turn; world.scene.add(it); return it; };
    const play = (it, name, clip, time) => { const mixer = new THREE.AnimationMixer(it); mixer.clipAction(models[name].animations.find((c) => c.name === clip)).play(); mixer.setTime(time); };
    put('tunnel', 0, -8); for (let i = 0; i < 4; i++) put('rails', 0, 1 - i * 3); put('mine-cart', 0, -2, 0, 0.17);
    const buggy = put('buggy', -4.2, 1.5, 0.5); for (const n of ['steer_left', 'steer_right']) buggy.getObjectByName(n).rotation.y = 0.4;
    const bike = put('robot-bike', -1.6, 4.4, 0.35); bike.getObjectByName('steer').rotation.y = 0.35; put('robot-bike', -7.5, 4.5, 1.2);
    put('water-pump', 6.6, -2, -0.3); put('giant-drill', -9.5, -5, 0.35); put('barrel-blue', 3, 0.6); put('barrel-rust', 3.7, 0.1); put('beam', 5.4, 2.2, 0.2); put('lantern', 2.8, 3.4); put('work-light', 3.8, 2.6, -0.4); put('roof-support', 11.5, -2, -0.4);
    play(put('pip', 1.7, 3.9, 0.1), 'pip', 'Wave', 1.1); play(put('pip', 2.2, 5.0, -0.5), 'pip', 'Idle', 0.8); play(put('pip', 1.1, 5.1, 0.6), 'pip', 'Walk', 0.15);
    const other = (it, body, scarf) => it.traverse((o) => { if (o.isMesh && ['body_color', 'scarf_color'].includes(o.material.name)) { o.material = o.material.clone(); o.material.color.set(o.material.name === 'body_color' ? body : scarf); } });
    const friends = world.scene.children.slice(-2); other(friends[0], '#58b7a6', '#e8c14a'); other(friends[1], '#d9705f', '#5f97a6');
    window.view = (from, to) => { world.scenic = (t, camera) => { camera.position.set(X + from[0], world.groundAt(X, Z) + from[1], Z + from[2]); camera.lookAt(X + to[0], world.groundAt(X, Z) + to[1], Z + to[2]); }; };
    const eye = buggy.getObjectByName('driver_eye'); buggy.updateMatrixWorld(true); const a = eye.getWorldPosition(new THREE.Vector3()), b = eye.localToWorld(new THREE.Vector3(0, -0.22, 1));
    window.drive = () => { world.scenic = (t, camera) => { camera.position.copy(a); camera.lookAt(b); }; };
    world.sun.shadow.needsUpdate = true;
  });
  for (const [name, from, to] of [['set', [2, 4.5, 17], [-0.8, 1.6, -4]], ['buggy', [-1.9, 1.7, 5.6], [-4.3, 0.8, 1.4]], ['buggy-back', [-6.8, 2, -2.3], [-4.2, 0.9, 1.4]], ['bike', [0.4, 1.0, 7], [-1.6, 0.6, 4.4]], ['pip', [1.9, 0.75, 6.9], [1.65, 0.38, 4.4]], ['tunnel', [1.2, 1.7, 3.5], [0, 2, -8]], ['pump', [5.4, 1.7, 3], [6.5, 1.2, -2]], ['drill', [-6.3, 1.7, 4.2], [-9.2, 1.8, -4]], ['small', [2.6, 1.6, 6], [3.8, 0.5, 1]]]) {
    await page.evaluate(([from, to]) => view(from, to), [from, to]); await frames(4); await shot('mission4-' + name);
  }
  await page.evaluate(() => drive()); await frames(4); await shot('mission4-driver');
}
