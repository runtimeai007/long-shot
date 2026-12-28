// Works out how Wren's fingers close around each gun, and writes data/grips.js.
// Run it after changing a gun's shape or a pose with a "hold" name: node tools/fit-hands.mjs GUN [PICTURE.png]
// GUN is surveyor, spark, carbine or scatter. It also says how far each palm is from the gun ("press").
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const [, , gun, picture] = process.argv;
process.argv[3] = '';
const { page, openGame, browser } = await import('../tests/harness.mjs');
const file = fileURLToPath(new URL('../data/grips.js', import.meta.url));
const { GRIPS } = await import('../data/grips.js');
await openGame();
await page.waitForFunction(() => game.arms.list.spark.model.left.ready && game.arms.list.surveyor.model.loaded);

const result = await page.evaluate(async ({ gun, wantPicture }) => {
  const T = await import('three'), { model } = game.arms.list[gun], { GRIPS } = await import('./data/grips.js');
  const V = (...n) => new T.Vector3(...n), DOWN = 0.0015;      // how deep the leather is pressed in
  game.graphics.draw = () => {}; game.arms.draw = () => {};
  model.rest(); model.holder.visible = true; model.holder.position.set(0, 0, 0); model.holder.quaternion.identity();
  const { gun: root } = model;
  let seed = 5; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // Dots all over everything that is not a hand
  const dots = (from, skip) => {
    const list = [], inverse = new T.Matrix4();
    model.holder.updateMatrixWorld(true); inverse.copy(root.matrixWorld).invert();
    from.traverse((mesh) => {
      if (!mesh.isMesh || mesh === model.flash) return;
      for (let p = mesh; p; p = p.parent) { if (skip.includes(p) || (!p.visible && p !== model.holder && p !== root)) return; if (p === from) break; }
      const g = mesh.geometry, at = g.attributes.position, m = inverse.clone().multiply(mesh.matrixWorld), a = V(), b = V(), c = V(), n = g.index ? g.index.count : at.count;
      for (let i = 0; i < n; i += 3) {
        [a, b, c].forEach((v, k) => { const j = g.index ? g.index.getX(i + k) : i + k; if (mesh.isSkinnedMesh) mesh.getVertexPosition(j, v); else v.fromBufferAttribute(at, j); v.applyMatrix4(m); });
        const e = b.clone().sub(a), f = c.clone().sub(a), many = Math.min(500, Math.ceil(e.clone().cross(f).length() / 2 / 0.0000045));
        for (let k = 0; k < many; k++) { let u = random(), w = random(); if (u + w > 1) { u = 1 - u; w = 1 - w; } list.push(a.clone().addScaledVector(e, u).addScaledVector(f, w)); }
      }
    });
    return list;
  };

  const grabs = [[model.left, model.leftHome], [model.right, model.rightHome], ...(model.grabs || []).map(([side, pose, setup]) => [model[side], typeof pose === 'function' ? pose() : pose, setup])];
  const out = {}, notes = {};
  for (const [hand, pose, setup] of [...grabs].reverse()) {
    if (GRIPS[pose.hold]?.done || !model.tips?.[pose.hold]) continue;
    model.rest(); setup?.();
    model.setHand(hand, pose);
    const { joints } = hand, side = hand === model.left ? 1 : -1, other = hand === model.left ? model.right : model.left, spec = model.tips[pose.hold];
    if (spec.over) { other.bend(out[spec.over]); }
    const cloud = [...(spec.alone ? [] : dots(root, [model.left, model.right, model.old].filter(Boolean))), ...(spec.over ? dots(other, []) : []), ...(spec.held ? dots(spec.held(), []) : [])];
    const inHand = new T.Matrix4().compose(hand.position, hand.quaternion, V(1, 1, 1)).invert();
    const near = cloud.map((p) => p.applyMatrix4(inHand)).map((p) => (p.x *= side, p)).filter((p) => p.length() < 0.16);
    // How far the palm can move up until it touches. The base of the thumb is soft.
    const flat = JSON.parse(JSON.stringify(GRIPS.open)); hand.bend(flat); model.holder.updateMatrixWorld(true);
    let press = 1;
    { const glove = hand.getObjectByName('glove'), high = new Map(), v = V(), cell = 0.005, back = hand.matrixWorld.clone().invert();
      const { skinIndex, skinWeight } = glove.geometry.attributes, names = glove.skeleton.bones.map((b) => b.name);
      for (let i = 0; i < skinIndex.count; i++) {
        const name = names[skinIndex.getX(i)]; if (skinWeight.getX(i) > 0.5 && !/metacarpal|proximal/.test(name)) continue; if (/thumb/.test(name)) continue;
        glove.getVertexPosition(i, v).applyMatrix4(glove.matrixWorld).applyMatrix4(back); v.x *= side; if (v.x > 0.035) continue;
        const key = `${Math.round(v.x / cell)},${Math.round(v.z / cell)}`; high.set(key, Math.max(high.get(key) ?? -1, v.y)); }
      for (const p of near) { const h = high.get(`${Math.round(p.x / cell)},${Math.round(p.z / cell)}`); if (h !== undefined && p.y > h - 0.03) press = Math.min(press, p.y - h); } }
    press = press === 1 ? 0 : press + DOWN;
    if (spec.press === false) press = 0;
    for (const p of near) p.y -= press;                       // as if the hand had moved
    const local = (v) => { v.applyMatrix4(hand.matrixWorld.clone().invert()); v.x *= side; return v; };
    const goal = (at) => { const p = V(...at).applyMatrix4(inHand); p.x *= side; p.y -= press; return p; };

    const grip = flat.map((f) => [...f]);
    const spots = (f) => { hand.bend(grip); joints[f][0].bone.updateWorldMatrix(true, true); const chain = joints[f].map(({ bone }) => local(bone.getWorldPosition(V()))); const last = joints[f].at(-1).bone.children.find((c) => c.isBone); chain.push(local(last.getWorldPosition(V()))); return chain; };
    const RADIUS = [[0.012, 0.0095, 0.0085], [0.0088, 0.008, 0.0072], [0.0088, 0.008, 0.0072], [0.0085, 0.0077, 0.007], [0.0076, 0.0068, 0.0062]];
    // How deep each part of a finger is in something, in meters
    const e = V(), w = V();
    const gapOf = (a, b, r) => { e.subVectors(b, a); const long = e.lengthSq(); let least = 1; for (const p of near) { w.subVectors(p, a); const t = Math.max(0, Math.min(1, w.dot(e) / long)), d = (w.x - e.x * t) ** 2 + (w.y - e.y * t) ** 2 + (w.z - e.z * t) ** 2; if (d < least) least = d; } return Math.sqrt(least) - r; };

    // Fingers side by side, not spread
    for (let f = 1; f < 5; f++) { let best = [9, 0]; const want = [0, 0.05, 0, -0.04, -0.1][f]; for (let lean = -0.5; lean <= 0.5; lean += 0.02) { grip[f][0] = lean; const [a, b] = spots(f), d = b.sub(a), miss = Math.abs(Math.atan2(-d.z, d.x) - want + (spec.aside || 0)); if (miss < best[0]) best = [miss, lean]; } grip[f][0] = best[1]; }
    const seek = (f, at) => {
      const target = goal(at), low = f ? [-0.35, -0.3, 0, 0] : [-0.8, -0.5, -0.2, -0.3], high = f ? [0.35, 1.5, 1.7, 0.9] : [0.8, 0.9, 0.9, 1.1];
      const cost = (n) => { grip[f] = n; const chain = spots(f); let c = chain.at(-1).distanceTo(target) * 300; for (let j = f ? 0 : 1; j < chain.length - 1; j++) c += Math.max(0, -gapOf(chain[j], chain[j + 1], RADIUS[f][j] - (f === 1 ? 0.0045 : 0.001))) * 900; return c + 0.05 * n.reduce((s, x) => s + x * x, 0) + (f ? 0.6 * Math.max(0, n[3] - n[2]) : 0); };
      let best = [...grip[f]], score = cost(best);
      for (let i = 0; i < 700; i++) { const wide = i < 250 ? 1 : 0.25 * (1 - i / 720), n = low.map((l, k) => Math.max(l, Math.min(high[k], i < 250 ? l + (high[k] - l) * random() : best[k] + (random() - 0.5) * (high[k] - l) * wide))); const c = cost(n); if (c < score) { score = c; best = n; } }
      grip[f] = best; return +(spots(f).at(-1).distanceTo(target) * 1000).toFixed(1);
    };
    const miss = {};
    const wrap = (f) => {                                     // all joints close until their part touches
      grip[f] = [grip[f][0], -0.15, 0.05, 0.03];
      const stopped = [false, false, false], most = spec.most || [1.45, 1.75, 1.0], pace = [0.022, 0.026, 0.016];
      for (let i = 0; i < 90 && !stopped.every(Boolean); i++) {
        const before = [...grip[f]];
        for (let j = 0; j < 3; j++) if (!stopped[j]) grip[f][j + 1] = Math.min(most[j], grip[f][j + 1] + pace[j]);
        const chain = spots(f);
        for (let j = 2; j >= 0; j--) if (gapOf(chain[j], chain[j + 1], RADIUS[f][j] - 0.0012) < 0) { for (let k = 0; k <= j; k++) { if (!stopped[k]) grip[f][k + 1] = before[k + 1]; stopped[k] = true; } break; }
        for (let j = 0; j < 3; j++) if (grip[f][j + 1] >= most[j]) stopped[j] = true;
      }
    };
    for (let f = 4; f >= 1; f--) { if (spec.index && f === 1) miss.index = seek(1, spec.index); else if (spec[`f${f}`]) miss[`f${f}`] = seek(f, spec[`f${f}`]); else wrap(f); }
    if (spec.thumbInHand) { const p = V(...spec.thumbInHand); p.x *= side; spec.thumb = p.applyMatrix4(hand.matrix).toArray(); }
    if (spec.thumb) miss.thumb = seek(0, spec.thumb);
    out[pose.hold] = grip.map((f) => f.map((n) => +n.toFixed(2)));
    const shift = V(0, press, 0).applyQuaternion(hand.quaternion);
    notes[pose.hold] = { press: +(press * 1000).toFixed(1), at: pose.at.map((n, i) => +(n + shift.getComponent(i)).toFixed(4)), miss };
  }
  let image = null;
  if (wantPicture) {
    const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), s = new T.Scene(), cam = new T.PerspectiveCamera(28, 4 / 3, 0.01, 10), light = new T.DirectionalLight(0xfff0dd, 3);
    const rows = grabs.filter(([, p]) => out[p.hold]); r.setSize(1600, 400 * rows.length); r.toneMapping = T.ACESFilmicToneMapping; r.autoClear = false; r.setScissorTest(true);
    s.background = new T.Color(0x8a8f98); s.add(model.holder, light, new T.HemisphereLight(0xcfe0ff, 0x8a6a50, 1.8));
    rows.forEach(([hand, pose, setup], row) => {
      model.rest(); setup?.(); if (model.tips[pose.hold].held) model.tips[pose.hold].held().visible = true;
      for (const [h, p] of [[model.left, model.leftHome], [model.right, model.rightHome], [hand, pose]]) { model.setHand(h, p); if (out[p.hold]) { h.position.fromArray(notes[p.hold].at); h.bend(out[p.hold]); } }
      model.aimArm(model.left, model.leftArm, model.leftHome); model.aimArm(model.right, model.rightArm, model.rightHome);
      s.updateMatrixWorld(true); const c = hand.position.clone();
      [[-1, 0.35, 0.5], [1, 0.35, 0.3], [0, 0.45, 1], [-0.3, -1, 0.25]].forEach((d, i) => { const x = i * 400, y = 400 * (rows.length - 1 - row); r.setViewport(x, y, 400, 400); r.setScissor(x, y, 400, 400); cam.aspect = 1; cam.updateProjectionMatrix(); cam.position.set(...d).normalize().multiplyScalar(0.62).add(c); cam.lookAt(c); light.position.copy(cam.position).add(V(0.1, 0.4, 0.1)); light.target.position.copy(c); light.target.updateMatrixWorld(); r.clear(); r.render(s, cam); });
    });
    image = r.domElement.toDataURL('image/png');
  }
  return { out, notes, image };
}, { gun, wantPicture: !!picture });

if (picture) await writeFile(picture, Buffer.from(result.image.split(',')[1], 'base64'));
console.log(gun, result.notes);
const all = { ...(await import(`${new URL('../data/grips.js', import.meta.url)}?now=${Date.now()}`)).GRIPS, ...result.out };   // another gun may have been saved meanwhile
const lines = Object.entries(all).map(([name, grip]) => `  ${name}: [${grip.map((f) => `[${f.join(', ')}]`).join(', ')}],`);
const text = (await readFile(file, 'utf8')).split('export const')[0];
await writeFile(file, `${text}export const GRIPS = {\n${lines.join('\n')}\n};\n`);
await browser.close();
process.exit();
