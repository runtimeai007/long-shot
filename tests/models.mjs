// Checks the 3D models made for the missions: they load, have the right size, and their moving parts move well.
// node tests/models.mjs models SHOTS     the Mission 3 models in assets/mission3
// node tests/models.mjs mission4 SHOTS   the Mission 4 models in assets/mission4
// node tests/models.mjs mission5 SHOTS   the factory models in assets/mission5
// node tests/models.mjs mission6 SHOTS   the snow models in assets/mission6
// SHOTS: a folder for pictures taken inside the game
import { page, part, check, frames, shot, openGame, finish } from './harness.mjs';

await openGame();
if (part === 'mission4') { await mission4(); await finish(); }
if (part === 'mission5') { await mission5(); await finish(); }
if (part === 'mission6') { await mission6(); await finish(); }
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

// ---------- Missions 5 and 6 ----------
// Loads the models of a mission and moves every part that has a name.
// moving: model/part/how, where how is a way to turn (rx, ry, rz), a way to slide (x, y, z) or nothing for a part that only has a name.
// A part turns well when its turning point stays where it is, and lies on both the part and what it hangs on (near).
async function measure(folder, names, moving) {
  return page.evaluate(async ([folder, names, moving]) => {
    const THREE = await import('three'), { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const loader = new GLTFLoader(), models = window.models = {}, sizes = {}, box = new THREE.Box3(), v = new THREE.Vector3();
    for (const name of names) {
      const file = models[name] = await loader.loadAsync(`assets/${folder}/${name}.glb`); let triangles = 0; const glows = [];
      box.setFromObject(file.scene, true);
      file.scene.traverse((o) => { if (o.isMesh) { triangles += o.geometry.index.count / 3; o.castShadow = o.receiveShadow = true; if (o.material.emissiveIntensity * Math.max(...o.material.emissive.toArray()) > 1) glows.push(o.material.name); } });
      sizes[name] = { size: box.getSize(v).toArray().map((x) => +x.toFixed(2)), bottom: +box.min.y.toFixed(3), triangles, glows, clips: file.animations.map((c) => c.name) };
    }
    // The shapes of a node without the named nodes below it
    const own = (node) => { const b = new THREE.Box3(); if (node.isMesh) b.expandByObject(node, true); for (const kid of node.children) if (kid.isMesh && !kid.children.length) b.expandByObject(kid, true); return b; };
    const parts = moving.map((text) => {
      const [name, part, how] = text.split('/'), scene = models[name].scene, node = scene.getObjectByName(part);
      if (!node) return { text, missing: true };
      const look = () => { scene.updateMatrixWorld(true); return { at: node.getWorldPosition(new THREE.Vector3()), box: new THREE.Box3().setFromObject(node, true) }; };
      const rest = look(), up = own(node.parent), shape = rest.box, near = Math.max(shape.distanceToPoint(rest.at), up.isEmpty() ? 0 : up.distanceToPoint(rest.at));
      if (!how) return { text, near: 0, fixed: 0, moved: 1, solid: !shape.isEmpty() };
      const turn = how[0] === 'r', key = how[turn ? 1 : 0], was = node[turn ? 'rotation' : 'position'][key];
      // The widest change of any corner of the part, so round parts that spin in place count by their own marks
      const corners = () => { const list = []; node.traverse((o) => { if (o.isMesh) for (let i = 0; i < o.geometry.attributes.position.count; i += 7) list.push(new THREE.Vector3().fromBufferAttribute(o.geometry.attributes.position, i).applyMatrix4(o.matrixWorld)); }); return list; };
      const a = corners(); node[turn ? 'rotation' : 'position'][key] = was + 0.3; const then = look(), b = corners(); node[turn ? 'rotation' : 'position'][key] = was; look();
      return { text, near: +near.toFixed(3), fixed: turn ? then.at.distanceTo(rest.at) : 0, moved: Math.max(...a.map((p, i) => p.distanceTo(b[i]))), solid: !shape.isEmpty() };
    });
    return { sizes, parts };
  }, [folder, names, moving]);
}
function basics({ sizes, parts }, buried, most) {
  for (const [name, m] of Object.entries(sizes)) console.log('      ' + name.padEnd(16), JSON.stringify(m));
  const total = Object.values(sizes).reduce((sum, m) => sum + m.triangles, 0); console.log('      together', total, 'triangles');
  check('every model stands on the ground, or hangs from its wall or ceiling', Object.entries(sizes).every(([name, m]) => (name in buried ? Math.abs(m.bottom - buried[name]) < 0.03 : Math.abs(m.bottom) < 0.01)), sizes);
  check(`the whole set is under ${most} triangles`, total < most);
  check('every named part is there', parts.every((p) => !p.missing && p.solid), parts.filter((p) => p.missing || !p.solid));
  check('every moving part moves, about a point that sits where it is held', parts.every((p) => p.moved > 0.01 && p.fixed < 1e-6 && p.near < 0.08), parts.filter((p) => !(p.moved > 0.01 && p.fixed < 1e-6 && p.near < 0.08)));
}
// Out on the open ground. Fills in put(name, x, z, turn, up) and view(from, to), where 0 is the ground there.
async function outside() {
  await page.addStyleTag({ content: 'body > :not(canvas) { visibility: hidden !important }' });
  await page.evaluate(() => {
    const { world } = game; let X = 0, Z = 0, most = -1;
    for (let x = -64; x < 70; x += 4) for (let z = -64; z < 70; z += 4) {
      const room = Math.min(...world.solids.map((s) => Math.hypot(Math.max(s.min.x - x, 0, x - s.max.x), Math.max(s.min.z - z, 0, z - s.max.z)))) - Math.hypot(x, z) * 0.02;
      if (room > most) { most = room; X = x; Z = z; }
    }
    window.put = (name, x, z, turn = 0, up = 0) => { const it = models[name].scene.clone(); it.position.set(X + x, world.groundAt(X + x, Z + z) + up, Z + z); it.rotation.y = turn; world.scene.add(it); return it; };
    window.view = (from, to) => { world.scenic = (t, camera) => { camera.position.set(X + from[0], world.groundAt(X, Z) + from[1], Z + from[2]); camera.lookAt(X + to[0], world.groundAt(X, Z) + to[1], Z + to[2]); }; };
    world.sun.shadow.needsUpdate = true;
  });
}
async function pictures(folder, list) {
  for (const [name, from, to] of list) { await page.evaluate(([from, to]) => { game.world.sun.shadow.needsUpdate = true; view(from, to); }, [from, to]); await frames(4); await shot(folder + '-' + name); }
}

async function mission5() {
  const r = await measure('mission5', ['shield-unit', 'robot-arm', 'conveyor', 'half-robot', 'power-box', 'control-desk', 'walkway', 'stairs', 'factory-door', 'security-camera', 'factory-lamp'],
    ['shield-unit/shield', 'shield-unit/head/ry', 'shield-unit/eye', 'shield-unit/power_pack', 'shield-unit/arm_left/rx', 'shield-unit/arm_right/rx', ...['left', 'right'].flatMap((s) => ['thigh_', 'shin_', 'foot_'].map((n) => `shield-unit/${n}${s}/rx`)),
      'robot-arm/base', 'robot-arm/turret/ry', 'robot-arm/arm_lower/rx', 'robot-arm/arm_upper/rx', 'robot-arm/claw/ry', 'robot-arm/finger_left/x', 'robot-arm/finger_right/x', 'robot-arm/status_light', 'conveyor/belt/x',
      'power-box/coil', 'power-box/status_light', 'control-desk/screen', 'control-desk/lever', 'factory-door/door_left/x', 'factory-door/door_right/x', 'security-camera/head/ry', 'security-camera/lens', 'factory-lamp/lamp']);
  basics(r, { 'security-camera': -0.24, 'factory-lamp': -1 }, 20000);
  const more = await page.evaluate(async () => {
    const THREE = await import('three'), { scene, animations } = models['shield-unit'], mixer = new THREE.AnimationMixer(scene), walk = animations[0], box = new THREE.Box3(), at = new THREE.Vector3();
    mixer.clipAction(walk).play();
    const feet = ['left', 'right'].map((s) => scene.getObjectByName('foot_' + s)), meters = models['shield-unit'].scene.getObjectByName('shield-unit').userData.metersPerWalkCycle, steps = 96;
    let low = 9, high = -9, slide = 0, floating = 0, tilt = 0, before = [];
    for (let i = 0; i <= steps; i++) {
      mixer.setTime(walk.duration * (i % steps) / steps); scene.updateMatrixWorld(true);
      const lows = feet.map((foot) => { const y = box.setFromObject(foot, true).min.y; low = Math.min(low, y); high = Math.max(high, y); return y; }); floating = Math.max(floating, Math.min(...lows));
      const spots = feet.map((foot, k) => ({ z: foot.getWorldPosition(at).z + meters * i / steps, down: lows[k] < 0.004 }));
      spots.forEach((s, k) => { if (before[k]?.down && s.down && i < steps) slide = Math.max(slide, Math.abs(s.z - before[k].z)); }); before = spots;
    }
    mixer.stopAllAction(); mixer.uncacheRoot(scene);
    // Both ends of a piece that joins the next one
    const ends = (name, part) => { const s = models[name].scene; s.updateMatrixWorld(true); box.setFromObject(part ? s.getObjectByName(part) : s, true); return [box.min.x, box.max.x]; };
    // Both halves of the door at rest and wide open
    const door = models['factory-door'].scene, open = door.getObjectByName('factory-door').userData.openBy, half = (s) => box.setFromObject(door.getObjectByName('door_' + s), true).clone();
    const shut = half('left').max.x - half('right').min.x; door.getObjectByName('door_left').position.x -= open; door.getObjectByName('door_right').position.x += open; door.updateMatrixWorld(true);
    const wide = half('right').min.x - half('left').max.x; door.getObjectByName('door_left').position.x += open; door.getObjectByName('door_right').position.x -= open; door.updateMatrixWorld(true);
    const pack = models['shield-unit'].scene.getObjectByName('power_pack').getWorldPosition(new THREE.Vector3()), shield = models['shield-unit'].scene.getObjectByName('shield').getWorldPosition(new THREE.Vector3());
    return { walk: { low, high, floating, slide, speed: meters / walk.duration }, ends: [ends('walkway'), ends('conveyor'), ends('conveyor', 'belt')], stairs: ends('stairs'), door: { shut, wide }, pack: pack.z, shield: shield.z };
  });
  console.log('      ', JSON.stringify(more));
  const { sizes } = r, near = (a, b, by = 0.02) => Math.abs(a - b) < by;
  check('the Shield unit is 2.4 m and the arm 3.5 m tall', near(sizes['shield-unit'].size[1], 2.4) && near(sizes['robot-arm'].size[1], 3.5), sizes);
  check('his shield is in front and his weak spot behind', more.shield > 0.4 && more.pack < -0.3, more);
  check('his feet never sink in or leave the ground together', more.walk.low > -0.02 && more.walk.floating < 0.02 && more.walk.high > 0.08, more.walk);
  check('a foot on the ground does not slide', sizes['shield-unit'].clips.join() === 'Walk' && more.walk.slide < 0.004, more.walk);
  check('walkway and belt pieces fit end to end', more.ends.every(([a, b]) => near(a, -2, 0.002) && near(b, 2, 0.002)) && near(more.stairs[0], 0, 0.002), more);
  check('the door shuts and opens wide', near(more.door.shut, 0, 0.005) && more.door.wide > 4.6, more.door);
  check('lamps, coils, eyes and screens glow', Object.entries({ 'shield-unit': 'orange_glow', 'robot-arm': 'status_light', 'power-box': 'coil,status_light', 'control-desk': 'screen', 'factory-door': 'warning_lights', 'security-camera': 'lens', 'factory-lamp': 'lamp' }).every(([name, want]) => want.split(',').every((g) => sizes[name].glows.includes(g))), sizes);

  await outside();
  await page.evaluate(async () => {
    const THREE = await import('three');
    const walk = (x, z, turn, time) => { const it = put('shield-unit', x, z, turn), mixer = new THREE.AnimationMixer(it); mixer.clipAction(models['shield-unit'].animations[0]).play(); mixer.setTime(time); return it; };
    walk(-3.4, 5, 0.35, 0.1); walk(-0.6, 5.6, 2.75, 0.75);
    for (let i = 0; i < 3; i++) put('conveyor', -6 + i * 4, -1); for (const x of [-6.5, -3, 0.5]) put('half-robot', x, -1, 0, 0.8);
    const arm = put('robot-arm', -4.6, -3.4, 0.2); arm.getObjectByName('arm_lower').rotation.x = 0.25; arm.getObjectByName('turret').rotation.y = -0.4; put('robot-arm', -0.8, -3.4);
    put('power-box', 5, 3.2, -0.3); put('control-desk', 2.4, 3.6, 0.15); for (let i = 0; i < 2; i++) put('walkway', 4 + i * 4, -5); put('stairs', 10, -5);
    const door = put('factory-door', -3, -8); door.getObjectByName('door_left').position.x -= 1.2; door.getObjectByName('door_right').position.x += 1.2;
    put('security-camera', -5.6, -7.65, 0, 3.9).getObjectByName('head').rotation.y = 0.5; put('factory-lamp', 5.4, -5, 0, 2.8);
  });
  await pictures('mission5', [['set', [1.6, 3.2, 11.5], [0.7, 1.7, -4]], ['shield', [-0.9, 1.7, 9], [-2.6, 1.2, 5]], ['shield-back', [-1.4, 1.9, 9.4], [-0.7, 1.4, 5.4]], ['belt', [-1.2, 2.3, 3.4], [-3.4, 1.2, -2]], ['power', [4.2, 1.7, 7.4], [4, 1.3, 3.2]], ['desk', [2.7, 1.75, 5.7], [2.4, 1.1, 3.5]], ['walkway', [5, 1.7, 2.4], [6.8, 2.2, -5]], ['door', [-1.6, 3.2, -4.4], [-4.2, 2.6, -8]]]);
}

async function mission6() {
  const r = await measure('mission6', ['hunter', 'antenna-tower', 'rail-cannon', 'sled', 'pine-young', 'pine-tall', 'pine-old', 'tent', 'heater', 'crate', 'ice-rock-small', 'ice-rock-medium', 'ice-rock-large'],
    ['hunter/head/ry', 'hunter/eye', ...['left', 'right'].flatMap((s) => ['arm_', 'thigh_', 'shin_', 'foot_'].map((n) => `hunter/${n}${s}/rx`)), 'antenna-tower/dish/ry', 'antenna-tower/top_light', 'rail-cannon/cannon', 'rail-cannon/glow_rings', 'sled/steering/ry', 'sled/ski_left/ry', 'sled/ski_right/ry', 'sled/headlight', 'heater/glow']);
  basics(r, { 'antenna-tower': -0.12, sled: -0.02, 'pine-young': -0.08, 'pine-tall': -0.08, 'pine-old': -0.08, 'ice-rock-small': -0.06, 'ice-rock-medium': -0.156, 'ice-rock-large': -0.32 }, 26000);
  const { sizes } = r;
  check('the Hunter is thin, and has only its red eye', sizes.hunter.size[0] < 0.7 && sizes.hunter.size[1] > 2.1 && sizes.hunter.glows.join() === 'eye', sizes.hunter);
  check('the tower stands high above the pines', sizes['antenna-tower'].size[1] > 14 && sizes['antenna-tower'].size[1] > sizes['pine-old'].size[1] + 3, sizes);
  check('rings, heater and headlight glow', sizes['rail-cannon'].glows.includes('glow_rings') && sizes.heater.glows.includes('glow') && sizes.sled.glows.includes('headlight'), sizes);

  await outside();
  await page.evaluate(() => {
    const hunt = put('hunter', -2.6, 5, 0.4), turn = (it, part, r) => { it.getObjectByName(part).rotation.x = r; };
    for (const [part, r] of [['thigh_left', -0.35], ['shin_left', 0.1], ['foot_left', 0.25], ['thigh_right', 0.3], ['shin_right', -0.05], ['foot_right', -0.25], ['arm_left', 0.4], ['arm_right', -0.4]]) turn(hunt, part, r); hunt.getObjectByName('head').rotation.y = 0.35;
    put('hunter', -0.9, 4.4, -0.2); put('antenna-tower', -7, -9).getObjectByName('dish').rotation.y = 0.5; put('rail-cannon', 1.2, 4.2, 1.2);
    const sled = put('sled', 3.8, 3.4, -0.6); for (const [part, r] of [['steering', 0.35], ['ski_left', 0.35], ['ski_right', 0.35]]) sled.getObjectByName(part).rotation.y = r;
    put('tent', 6, -2, -0.35); put('heater', 4, 0.2); put('crate', 7.6, 1.2, 0.3); put('ice-rock-small', -4.6, 3); put('ice-rock-medium', -6.6, 1); put('ice-rock-large', 1, -6);
    put('pine-young', -3, -4); put('pine-tall', 9.6, -6); put('pine-old', 4, -10, 1); put('pine-young', -11, -1, 2); put('pine-tall', -13, -7, 1.4);
  });
  await pictures('mission6', [['set', [0.8, 2.4, 12], [-0.7, 3.2, -4]], ['hunter', [-1.2, 1.6, 8.6], [-1.9, 1.15, 4.6]], ['hunter-face', [-1.6, 1.9, 6.3], [-0.95, 1.95, 4.6]], ['cannon', [2.6, 1.8, 7.2], [1.1, 0.95, 4.1]], ['sled', [2.6, 1.7, 6.8], [3.7, 0.6, 3.3]], ['camp', [4, 1.7, 5.4], [5.6, 0.8, -1.5]], ['rocks', [-3, 1.7, 7], [-6, 0.6, 1.4]], ['trees', [0, 1.7, 3], [1.6, 4.4, -9]], ['tower', [-3, 1.7, 3], [-7, 9, -9]]]);
}
