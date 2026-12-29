// Checks for step 4 of The Leap: the roof, the run to the edge, the jump and the fall, inside Mission 5.
// node tests/stage13.mjs PART SHOTS, with PART: place, run, edge, fall, scarf, music, water, end, looks
import { part, page, check, frames, shot, openGame, finish } from './harness.mjs';
import { addPlayer } from './player.mjs';

await openGame();
await addPlayer();
// Starts Mission 5 at checkpoint n: 7 is the lift house on the roof, 8 is the corner halfway, 9 is the edge
const start = (n = 7, level = 'normal') => page.evaluate(async ({ n, level }) => {
  const data = game.missions[4], marks = data.steps.map((s, i) => (s.checkpoint ? i : -1)).filter((i) => i >= 0), at = data.steps[marks[n]].at;
  await game.startMission(data, level); game.startMission(data, level, { index: marks[n], at, guns: ['surveyor', 'carbine', 'arc'], objective: 4, score: {}, zero: 100, zoomStep: 0 });
  window.draw ||= game.graphics.draw; game.graphics.draw = () => {};
  window.go = (s, actions = {}, each) => { for (let i = 0; i < s * 60 && game.input.playing; i++) { game.tick(1 / 60, { ...still, ...(typeof actions === 'function' ? actions() : actions) }); if (each?.()) return i / 60; } return s; };
  window.put = (along, side = 0) => { const p = game.spot(along, side); game.player.place(p.x, game.world.groundAt(p.x, p.z), p.z, p.turn); };
  game.spot = (await import('./data/roof.js')).spotAt;
  // From the edge into the jump. at: seconds in the air
  window.leap = (at = 0, press = true) => { game.robots.clear(); game.player.place(1, 180.25, 12, Math.PI); game.mission.index = data.steps.findIndex((s) => s.jump) - 1; game.mission.next(); if (press) go(30, () => ({ jump: game.jump.asked === 'jump' }), () => game.jump.phase === 'air' && game.jump.time >= at); };
}, { n, level });

if (part === 'place') {
  await start();
  check('the roof is ready when the mission starts', await page.evaluate(() => game.world.name === 'leap' && game.input.playing && Math.abs(game.player.pos.y - 179.95) < 0.05));
  const costs = await page.evaluate(() => {
    const { world, graphics: g, camera, input, jump } = game, info = g.renderer.info, out = {}; input.playing = false; info.autoReset = false;
    const cost = (name) => { info.reset(); world.update(1 / 60, camera, game.wind, 720); world.before(g.renderer, camera); const mirror = [info.render.triangles, info.render.calls]; draw.call(g); draw.call(g); const both = info.render.triangles; info.reset(); world.before(g.renderer, camera); draw.call(g); out[name] = [info.render.triangles, info.render.calls, mirror, both]; };
    const look = (name, a, b) => { camera.up.set(0, 1, 0); camera.position.set(...a); camera.lookAt(...b); camera.updateMatrixWorld(true); cost(name); };
    look('lift', [-74, 181.6, -82], [0, 180, -80]); look('corner', [-14, 181.6, -80], [0, 180, 0]); look('back', [0, 182, 20], [0, 181, -60]); look('sea', [-72, 46, 190], [20, 104, 0]);
    input.playing = true; for (const t of [0.5, 2.2, 6, 9, 13]) { leap(t); camera.fov = jump.view(); camera.updateProjectionMatrix(); cost('air ' + t); jump.stop(); }
    return out;
  });
  const list = Object.entries(costs);
  check('every view stays under 300,000 triangles, with the mirror in the sea', list.every(([, c]) => c[0] < 300000), costs);
  check('and under 220 draw calls', list.every(([, c]) => c[1] < 220), costs);
  console.log('      ' + list.map(([n, c]) => `${n} ${Math.round(c[0] / 1000)}k/${c[1]}`).join('  '));
}

if (part === 'run') {
  await start();
  const r = await page.evaluate(() => {
    const { player, world, vitals, walkers, robots } = game, out = {}, calm = () => robots.clear(), hits = []; const real = vitals.hit.bind(vitals); vitals.hit = (n) => { hits.push(n); };
    const right = () => { const n = world.along(player.pos); return n; };
    out.shut = !!player.hits(-71.1, 179.96, -82); go(3); out.open = !player.hits(-71.1, 179.96, -82);
    // Pipes have to be jumped over, ducts need ducking, walls stop her
    const run = (from, side, seconds, more = {}) => { put(from, side); player.tilt = 0; if (player.crouching) go(0.05, { crouch: true }); if (more.low) go(0.05, { crouch: true }); go(seconds, { moveY: -1, sprint: !more.low, jump: false }, () => { calm(); if (more.hop && right() > more.hop) { more.hop = 0; go(0.02, { moveY: -1, sprint: true, jump: true }); } }); return +right().toFixed(1); };
    out.pipe = run(12, 5, 2); out.hopped = run(12, 5, 2, { hop: 15.4 }); out.duct = run(33, 0.5, 2); out.ducked = run(33, 0.5, 2.5, { low: true }); if (player.crouching) go(0.05, { crouch: true }); out.wall = run(24, -4, 1);
    // She stays on the roof, also in the corners
    out.off = 0; for (let a = 4; a < 150; a += 3) for (const s of [-30, 30]) { put(a, s); go(0.05); const { x, y, z } = player.pos; if (y < 179.9 || Math.abs(world.onPath(x, z) ? 0 : 1)) out.off++; }
    // Fire hurts, blue does not
    calm(); hits.length = 0; put(31.5, 0); go(4, {}, calm); out.jet = hits.length; hits.length = 0; world.fire.on = false; put(63, 0); go(3, {}, () => { calm(); world.fire.on = false; }); out.safe = hits.length;
    vitals.hit = real; return out;
  });
  check('the door of the lift opens', r.shut && r.open, r);
  check('a pipe stops her until she jumps', r.pipe < 17 && r.hopped > 18.5, r);
  check('a duct stops her until she ducks', r.duct < 36.5 && r.ducked > 37.5, r);
  check('a wall is a wall', r.wall < 27, r);
  check('she cannot fall off or leave the way', r.off === 0, r);
  check('orange fire hurts, and beside it she is safe', r.jet >= 1 && r.safe === 0, r);
  // The explosions come after her, and they can catch her
  await start();
  const f = await page.evaluate(() => {
    const { world, robots, mission, player } = game, out = {}; let blasts = 0; const old = world.on.blast; world.on.blast = (at) => { blasts++; old(at); };
    go(2, {}, () => robots.clear()); out.before = world.fire.on; put(8); go(6, {}, () => robots.clear()); out.at = world.fire.at; out.blasts = blasts; const s = go(40, {}, () => { robots.clear(); return mission.over; }); out.caught = s; world.on.blast = old; return out;
  });
  check('explosions start when she runs, and come closer', !f.before && f.at > -4 && f.blasts > 8, f);
  check('standing still in the fire is not a good idea', f.caught > 1 && f.caught < 20, f);
  // What it costs her, and the checkpoint halfway
  await start();
  const h = await page.evaluate(() => { const { vitals, world, robots } = game, out = {}, old = vitals.hit; let hurt = []; vitals.hit = function (d, from) { hurt.push(d); return old.call(this, d, from); }; const calm = () => { robots.clear(); world.fire.on = false; }; go(2, {}, calm); put(31.5, 0); go(3, {}, calm); vitals.hit = old; out.hurt = hurt; return out; });
  check('a jet of fire hurts, but not too much', h.hurt.length > 0 && h.hurt.every((d) => d === 13), h);
  await start(8);
  const c = await page.evaluate(() => { const { world, robots, player } = game, out = { at: world.along(player.pos), before: world.fire.at }; go(3, {}, () => robots.clear()); out.on = world.fire.on; out.gap = world.along(player.pos) - world.fire.at; return out; });
  check('halfway there is a checkpoint, and the fire starts well behind her again', Math.abs(c.at - 84.5) < 2 && c.on && c.gap > 12 && c.gap < 26, c);
  // And the whole run
  await start();
  const run = await page.evaluate(() => { let r, tries = 0; do { r = play({ skill: 0.9, speed: 1.2, seconds: 200, seed: 5 + tries * 7, until: () => game.jump.on }); if (game.jump.on) break; document.getElementById('btn-retry').click(); } while (++tries < 4); return { tries, t: r.t, on: game.jump.on, robots: game.robots.list.length }; });
  check('the whole roof can be run, and the jump starts at its end', run.on, run);
}

if (part === 'edge') {
  await start(9);
  const r = await page.evaluate(() => {
    const { jump, wren } = { ...game, wren: game.world.places.leap.wren }, { camera } = game, out = {}; leap(0, false); out.phase = jump.phase; let biggest = 0, last = null; const v = camera.position.clone();
    game.player.placeCamera(0, { up: 0, side: 0 });
    go(6, {}, () => { jump.view(); if (last) biggest = Math.max(biggest, camera.position.distanceTo(last)); last = camera.position.clone(); return jump.asked === 'jump'; });
    out.step = biggest; out.asked = jump.asked; out.seen = wren.whole.visible; out.guards = jump.guards.filter((g) => g.model.visible).length; out.alone = game.robots.list.length;
    go(12); out.waits = jump.phase; go(0.02, { jump: true }); out.jumped = jump.phase; void v; return out;
  });
  check('she runs to the edge and waits there for the button', r.phase === 'run' && r.asked === 'jump' && r.waits === 'edge', r);
  check('the camera never makes a cut on the way out of her eyes', r.step < 0.35, r);
  check('she is seen, and robots come after her that cannot shoot', r.seen && r.guards === 5 && r.alone === 0, r);
  check('a press of A makes her jump', r.jumped === 'air', r);
  check('the button is asked for on the screen', await page.evaluate(async () => { game.input.device = 'pad'; game.jump.stop(); leap(0, false); go(5, {}, () => game.jump.asked === 'jump'); await new Promise((ok) => setTimeout(ok, 400)); const el = document.getElementById('ask'); return el.textContent.includes('Jump') && getComputedStyle(el).display !== 'none'; }));
}

if (part === 'fall') {
  await start(9);
  const r = await page.evaluate(async () => {
    const { jump, camera } = game, { solids } = game.world, wren = game.world.places.leap.wren, out = { step: 0, turn: 0, inWall: 0, hidden: 0, small: [], near: 99 }, path = []; const { AIR_TIME } = await import('./data/roof.js');
    leap(0); let last = null, q = null; const names = new Set(), real = jump.acting.show.bind(jump.acting); jump.acting.show = (n, ...a) => { names.add(n); return real(n, ...a); };
    go(20, {}, () => {
      if (jump.phase !== 'air') return true;
      camera.fov = jump.view(); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      const { x, y, z } = camera.position, hip = jump.hip, moved = camera.position.clone().sub(hip);
      if (last) { out.step = Math.max(out.step, moved.distanceTo(last)); out.turn = Math.max(out.turn, camera.quaternion.angleTo(q)); }
      last = moved; q = camera.quaternion.clone(); path.push(jump.acting.place.y);
      // Not inside the factory: the tower, the wall, or anything solid
      if (Math.abs(x) < 9 && z < 25.4 && y < 180.2 || z < 0.5 && y < 179.9 || solids.some((b) => x > b.min.x && x < b.max.x && y > b.min.y && y < b.max.y && z > b.min.z && z < b.max.z)) out.inWall++;
      // Her middle is in the picture, and she is not tiny
      const p = hip.clone().project(camera); if (Math.abs(p.x) > 0.75 || Math.abs(p.y) > 0.72 || p.z > 1) out.hidden++;
      const share = 1.7 / (2 * Math.tan(camera.fov * Math.PI / 360) * moved.length()); if (share < 0.2) out.small.push([+jump.time.toFixed(1), +share.toFixed(2)]);
      out.near = Math.min(out.near, moved.length());
    });
    out.phase = jump.phase; out.seconds = +(path.length / 60).toFixed(1); out.end = path.at(-1); out.long = AIR_TIME; out.names = [...names].join(' '); out.falls = path.every((y, i) => !i || y <= path[i - 1] + 1e-6); return out;
  });
  check('she jumps, flips, falls, turns and dives', ['leap', 'flip', 'drop', 'fall', 'turn', 'dive'].every((n) => r.names.includes(n)), r);
  check('the fall is long and ends in the sea', r.seconds > 13 && r.end < 1.5 && r.falls && r.phase === 'splash', r);
  check('one camera move without a cut', r.step < 0.2 && r.turn < 0.12, r);
  check('the camera never goes through a wall', r.inWall === 0, r);
  check('she is always in the picture and never tiny', r.hidden === 0 && r.small.length === 0, r);
}

// The scarf: it moves with her, softly, however fast the game runs
if (part === 'scarf') {
  await start(9);
  const r = await page.evaluate(() => {
    const { jump } = game, out = {}, idle = { moveX: 0, moveY: 0, turnRate: 0, tiltRate: 0, turnBy: 0, tiltBy: 0, swap: 0, zoomBy: 0, dialBy: 0 }; let seed = 5; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [name, step] of [['60', () => 1 / 60 + (random() - 0.5) * 0.002], ['30 to 60', () => 1 / 60 + random() / 60], ['144', () => 1 / 144]]) {
      jump.stop(); jump.start(null, false); const [scarf] = jump.wren.strips, count = scarf.rows * scarf.cols, shakes = []; let last = null, was = null, when = '', fast = 0, far = 0, stretch = 0;
      for (let i = 0; i < 4000; i++) {
        const dt = step(); jump.update(dt, { ...idle, jump: jump.phase === 'edge' && jump.time > 1 }); if (jump.phase === 'splash') break;
        const { x, y, z } = jump.wren.whole.position, spots = Array.from(scarf.now.slice(0, count * 3), (v, k) => v - [x, y, z][k % 3]); let shake = 0;
        for (let k = 0; k < count * 3; k += 3) far = Math.max(far, Math.hypot(spots[k], spots[k + 1], spots[k + 2]));
        for (let k = scarf.cols * 3; k < count * 3; k += 3) { const j = k - scarf.cols * 3; stretch = Math.max(stretch, Math.hypot(spots[k] - spots[j], spots[k + 1] - spots[j + 1], spots[k + 2] - spots[j + 2]) / scarf.step); }
        if (last) { const speed = spots.map((v, k) => (v - last[k]) / dt); for (let k = 0; k < count * 3; k += 3) { const v = Math.hypot(speed[k], speed[k + 1], speed[k + 2]); if (v > fast) { fast = v; when = `${jump.phase} ${jump.time.toFixed(2)} row ${k / 3 / scarf.cols | 0}`; } if (was) shake = Math.max(shake, Math.hypot(speed[k] - was[k], speed[k + 1] - was[k + 1], speed[k + 2] - was[k + 2])); } was = speed; shakes.push(shake); }
        last = spots;
      }
      out[name] = { fast: +fast.toFixed(1), when, shake: +shakes.sort((a, b) => a - b)[shakes.length >> 1].toFixed(2), most: +shakes.at(-1).toFixed(1), far: +far.toFixed(2), stretch: +stretch.toFixed(2) }; jump.stop();
    }
    return out;
  });
  check('the scarf does not shake, at any speed of the game', Object.values(r).every((v) => v.shake < 2.5 && v.most < 14), r);
  check('it never shoots away or gets longer', Object.values(r).every((v) => v.fast < 24 && v.far < 3.6 && v.stretch < 1.2), r);
}

// The music: run, edge, drop, silence. It stops in a pause and follows the slider.
if (part === 'music') {
  await page.mouse.click(5, 5); await start(9);
  const r = await page.evaluate(async () => {
    const { score, jump, sound, settings, input } = game, out = {}, wait = (ms) => new Promise((ok) => setTimeout(ok, ms)); game.radio.say = () => {};
    sound.start(); await score.load(); out.files = Object.fromEntries(Object.entries(score.files).map(([k, b]) => [k, +b.duration.toFixed(2)])); out.ready = sound.ready;
    const now = () => { game.followScore(); return score.now ? score.part : ''; }, heard = async () => { const a = new AnalyserNode(sound.ctx, { fftSize: 8192 }), d = new Float32Array(8192); score.now?.gain.connect(a); await wait(260); a.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length); };
    leap(0, false); out.run = now(); out.runLoud = await heard();
    settings.set('music', 0); now(); await wait(500); out.off = await heard(); settings.set('music', 0.5); now(); await wait(300);
    input.playing = false; out.paused = now(); const spot = score.from; await wait(200); input.playing = true; out.again = now(); out.sameSpot = Math.abs(score.at - spot) < 0.1;
    go(6, {}, () => jump.phase === 'edge'); out.edge = now(); go(1); go(0.05, { jump: true }); out.air = now(); out.start = +(score.at - jump.time).toFixed(2);
    // The game was slower than the music
    go(3); now(); out.follows = +(score.at - jump.time).toFixed(2); await wait(300); out.dropLoud = await heard();
    go(20, {}, () => jump.phase === 'splash'); out.gone = now(); go(2); out.gone += now(); go(20, {}, () => jump.dive.music > 1); out.sea = now(); go(8); now(); out.big = +(score.at - jump.dive.music).toFixed(2); await wait(300); out.bigLoud = await heard(); go(40, {}, () => jump.phase === 'gone'); out.dark = now(); go(8, {}, () => game.ui.screen === 'end'); out.end = now();
    const d = score.files.drop, x = d.getChannelData(0), loud = (from, to) => { let sum = 0; for (let i = Math.floor(from * d.sampleRate); i < to * d.sampleRate; i++) sum += x[i] ** 2; return Math.sqrt(sum / ((to - from) * d.sampleRate)); }; const { SILENT_AT, AIR_TIME } = await import('./data/roof.js');
    out.hold = +(loud(1.4, 1.48) / loud(1.5, 1.9)).toFixed(3); out.silent = +(loud(SILENT_AT + 0.6, SILENT_AT + 1.1) / loud(6, 9)).toFixed(3); out.quiet = +(AIR_TIME - SILENT_AT).toFixed(2);
    return out;
  });
  check('all four parts are there', Object.keys(r.files).length === 4 && r.ready, r);
  check('run, edge, drop, and silence in the water', r.run === 'run' && r.edge === 'edge' && r.air === 'drop' && r.gone === '' && r.end === '', r);
  check('the ending has its own music, with the picture and until it is dark', r.sea === 'end' && r.dark === 'end' && Math.abs(r.big) < 0.15 && r.bigLoud > 0.01, r);
  check('it can be heard, and the slider turns it off', r.runLoud > 0.01 && r.dropLoud > 0.01 && r.off < 0.001, r);
  check('a pause stops it, and it goes on from the same spot', r.paused === '' && r.again === 'run' && r.sameSpot, r);
  check('the drop stays with the picture', Math.abs(r.start) < 0.15 && Math.abs(r.follows) < 0.15, r);
  check('nothing for a moment, then the hit, and silence before the water', r.hold < 0.1 && r.silent < 0.05 && r.quiet > 1, r);
}

// Under water, up again, the first breath, and the camera flies away
if (part === 'water') {
  await start(9);
  const r = await page.evaluate(async () => {
    const { jump, camera } = game, { dive } = jump, out = { under: 0, up: 0, step: 0, turn: 0, wet: 0, dry: 0, hidden: [], shake: 0, stretch: 0, fly: 0, foam: [] }, { UNDER_TIME, UP_TIME, ENDING } = await import('./data/sea.js'), moves = new Set();
    leap(13.6); let last = null, q = null, part = '', before = null, speed = null; const { info } = dive.veil;
    go(60, {}, () => {
      if (jump.phase === 'gone') return true;
      camera.fov = jump.view(); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      const covered = info.much.value >= 0.97 && (info.line.value < -0.9 || info.line.value > 1.05);
      if (jump.phase === 'splash') { out.foam[0] = covered; return false; }
      if (jump.phase !== 'sea') return false;
      if (dive.part !== part) { if (part) out.foam[2] = covered; else out.foam[1] = covered; part = dive.part; last = before = speed = null; }
      const acting = part === 'under' ? dive.low : dive.acting, wren = part === 'under' ? dive.deep.wren : dive.place.wren, hip = wren.whole.position; moves.add(acting.move); out[part] += 1 / 60;
      if (part === 'under' ? camera.position.y > -0.05 : camera.position.y < 0.03) out[part === 'under' ? 'dry' : 'wet']++;
      const moved = camera.position.clone().sub(part === 'under' ? hip : { x: 0, y: 0, z: 0 }); if (last) { const far = moved.distanceTo(last); if (part === 'up' && dive.time > ENDING.away) out.fly = Math.max(out.fly, far / camera.position.distanceTo(hip)); else out.step = Math.max(out.step, far); out.turn = Math.max(out.turn, camera.quaternion.angleTo(q)); } last = moved; q = camera.quaternion.clone();
      const p = wren.bones.Head.getWorldPosition(hip.clone()).project(camera); if ((Math.abs(p.x) > 0.8 || Math.abs(p.y) > 0.8 || p.z > 1) && dive.time > 0.7) out.hidden.push([part, +dive.time.toFixed(1), +p.x.toFixed(2), +p.y.toFixed(2)]);
      const [s] = wren.strips, now = Array.from(s.now, (v, k) => v - [hip.x, hip.y, hip.z][k % 3]);
      for (let k = s.cols * 3; k < now.length; k += 3) { const j = k - s.cols * 3; out.stretch = Math.max(out.stretch, Math.hypot(now[k] - now[j], now[k + 1] - now[j + 1], now[k + 2] - now[j + 2]) / s.step); }
      if (before) { const v = now.map((x, k) => (x - before[k]) * 60); if (speed && dive.time > 0.3) for (let k = 0; k < v.length; k += 3) out.shake = Math.max(out.shake, Math.hypot(v[k] - speed[k], v[k + 1] - speed[k + 1], v[k + 2] - speed[k + 2])); speed = v; } before = now;
    });
    out.phase = jump.phase; out.moves = [...moves].join(' '); out.long = [UNDER_TIME, UP_TIME]; out.few = out.hidden.slice(0, 6); out.hidden = out.hidden.length; return out;
  });
  check('she sinks, swims, breathes and treads water', r.moves === 'sink swim surface tread' && r.phase === 'gone' && Math.abs(r.under - r.long[0]) < 0.1 && Math.abs(r.up - r.long[1]) < 0.1, r);
  check('foam covers the picture whenever it changes to the other scene', r.foam.every(Boolean) && r.foam.length === 3, r);
  check('the camera moves softly, below the water and then above it', r.step < 0.2 && r.turn < 0.08 && r.wet === 0 && r.dry === 0, r);
  check('it flies away softly too', r.fly > 0.001 && r.fly < 0.012, r);
  check('her head stays in the picture', r.hidden === 0, r);
  check('the scarf stays calm under water', r.shake < 8 && r.stretch < 1.2, r);
  // What it costs, on every level
  for (const level of ['low', 'medium', 'high']) {
    await page.evaluate((level) => { game.settings.set('graphics', level); }, level); await start(9);
    const c = await page.evaluate(() => { const { jump, graphics, world, camera } = game, { info } = graphics.renderer, out = {}; info.autoReset = false; leap(13.9);
      const measure = (name, t, as = name) => { go(40, {}, () => jump.dive.part === name && jump.dive.time > t); camera.fov = jump.view(); camera.updateProjectionMatrix(); for (let i = 0; i < 2; i++) { info.reset(); graphics.show(jump.dive.scene || undefined); world.update(1 / 60, camera, game.wind, 720); world.stage.visible = false; world.before(graphics.renderer, camera); world.stage.visible = true; draw.call(graphics); } out[as] = [info.render.triangles, info.render.calls]; };
      measure('under', 3); measure('up', 1.5); measure('up', 14, 'away'); measure('up', 23, 'far'); info.autoReset = true; graphics.show(); return out; });
    check(`${level}: under 300,000 triangles and 170 draw calls`, Object.values(c).every(([t, n]) => t > 5000 && t < 300000 && n < 170), c);
  }
}

if (part === 'end') {
  await start(9);
  const r = await page.evaluate(() => {
    const { jump, progress } = game, out = {}; out.before = progress.mission('night-shift').done; leap(0);
    // The first time, holding A does nothing
    go(3, { boost: true }); out.first = [jump.phase, jump.asked]; go(14, {}, () => jump.phase === 'splash'); go(8, { boost: true }); out.first.push(jump.phase, jump.asked);
    // The ending: what they say, her light, and nothing but black before the page comes
    const said = [], { radio } = game, curtain = document.getElementById('curtain'), { start } = radio; radio.start = (line) => { said.push([line.who, line.text, +jump.dive.time.toFixed(1)]); start.call(radio, line); };
    go(40, {}, () => jump.phase === 'gone'); delete radio.start; out.said = said; out.light = jump.dive.stage.beacon.visible; out.black = curtain.style.opacity; out.lasts = jump.over; out.screen = game.ui.screen; go(6, {}, () => game.ui.screen === 'end'); out.after = game.ui.screen; out.stamp = document.getElementById('end-stamp').textContent; out.done = progress.mission('night-shift').done; out.on = jump.on; return out;
  });
  check('Mission Complete only comes after the water', !r.before && r.screen !== 'end' && r.after === 'end' && /Complete/.test(r.stamp) && r.done && !r.on, r);
  check('the first time it cannot be skipped', r.first.join() === 'air,,sea,', r);
  const [pip, wren] = r.said;
  check('Pip and Wren talk, and only then the camera flies away', r.said.length === 2 && pip[0] === 'Pip' && wren[0] === 'Wren' && wren[2] > 5 && wren[2] < 7.5, r.said);
  check('far away her light still shows where she is, and it goes dark before the page comes', r.light && r.black === '1' && r.lasts > 3, r);
  await page.waitForTimeout(3000); await page.evaluate(() => { game.graphics.draw = draw; }); await frames(3); await shot('s13-end');
  check('the page after it is not dark', await page.evaluate(() => +getComputedStyle(document.getElementById('curtain')).opacity < 0.05));
  await start(9);
  const s = await page.evaluate(() => { const { jump } = game, out = {}; leap(1); go(0.1); out.asked = jump.asked; go(0.5, { boost: true }); go(0.1); out.short = jump.phase; const t = go(3, { boost: true }, () => jump.phase === 'gone'); out.t = t; go(4, {}, () => game.ui.screen === 'end'); out.screen = game.ui.screen; return out; });
  check('later, holding A skips it', s.asked === 'skip' && s.short === 'air' && s.t < 1.3 && s.screen === 'end', s);
  await start(9);
  const w = await page.evaluate(() => { const { jump } = game, out = {}; leap(13); go(6, {}, () => jump.phase === 'sea' && jump.time > 2); go(0.1); out.asked = jump.asked; out.t = go(3, { boost: true }, () => jump.phase === 'gone'); go(4, {}, () => game.ui.screen === 'end'); out.screen = game.ui.screen; out.part = jump.dive.part; out.scene = !!jump.dive.scene; return out; });
  check('under water it can be skipped too', w.asked === 'skip' && w.t < 1.3 && w.screen === 'end' && w.part === '' && !w.scene, w);
  // Leaving in the middle puts everything back
  await start(9);
  const u = await page.evaluate(async () => { leap(13); go(6, {}, () => game.jump.phase === 'sea' && game.jump.time > 3); await game.startMission(game.missions[4], 'normal'); go(0.5); const { leap: roof } = game.world.places; return { name: game.world.name, on: game.jump.on, part: game.jump.dive.part, diving: roof.leap.diving, foam: game.jump.dive.veil.visible, up: game.camera.up.y, light: roof.leap.beacon.visible }; });
  check('starting again under water leaves nothing behind', u.name === 'factory' && !u.on && u.part === '' && !u.diving && !u.foam && !u.light && u.up === 1, u);
  await start(9);
  const v = await page.evaluate(() => { const { jump } = game, out = {}; leap(13); go(40, {}, () => jump.dive.part === 'up' && jump.dive.time > 15); out.t = go(3, { boost: true }, () => jump.phase === 'gone'); out.skipped = jump.skipped; go(4, {}, () => game.ui.screen === 'end'); out.screen = game.ui.screen; out.light = jump.dive.stage.beacon.visible; out.beams = jump.dive.lights.some((l) => l.beam.visible); return out; });
  check('the ending can be skipped too, and its lights go out', v.t < 1.3 && v.skipped && v.screen === 'end' && !v.light && !v.beams, v);
  await start(9);
  check('no title is left over the jump', await page.evaluate(() => { const box = document.getElementById('place-card'); box.classList.add('on'); leap(0); return !box.classList.contains('on'); }));
  await start(9);
  const q = await page.evaluate(async () => { leap(5); await game.startMission(game.missions[4], 'normal'); go(0.5); const { leap: roof } = game.world.places; return { name: game.world.name, on: game.jump.on, body: document.body.className, film: roof.film, up: game.camera.up.toArray(), guards: game.jump.guards.length }; });
  check('starting again in the middle of the jump leaves nothing behind', q.name === 'factory' && !q.on && !/leaping|flying/.test(q.body) && !q.film && q.up[1] === 1 && q.guards === 0, q);
}

if (part === 'looks') {
  // The picture gets smaller when the computer is too slow, but not when that does not help
  await start(9);
  const k = await page.evaluate(() => {
    const { graphics } = game, out = {}, run = (fps, seconds) => { for (let t = 0; t < seconds;) { const f = fps(); graphics.keepUp(1 / f); t += 1 / f; } return +graphics.less.toFixed(2); };
    game.settings.set('graphics', 'medium'); graphics.apply(); out.fine = run(() => 60, 10); out.slow = run(() => 44 / graphics.less ** 1.2, 25);
    graphics.apply(); out.back = graphics.less; out.screen = run(() => 50, 25);                                   // a screen that only shows 50
    graphics.apply('high'); out.high = run(() => 40, 10); graphics.apply('medium');
    leap(3); const rt = graphics.composer.renderTarget1; graphics.setScoped(false, game.jump.barred); out.bars = [rt.scissorTest, rt.scissor.w / rt.height]; graphics.setScoped(false, false); out.whole = rt.scissorTest; return out;
  });
  check('a slow computer gets a slightly smaller picture', k.fine === 1 && k.slow < 0.85 && k.slow >= 0.7 && k.back === 1 && k.screen === 1 && k.high === 1, k);
  check('nothing is painted behind the black bars', k.bars[0] && Math.abs(k.bars[1] - 0.79) < 0.01 && !k.whole, k);
  for (const level of ['low', 'high']) {
    await page.evaluate((level) => { game.settings.set('graphics', level); }, level);
    await start(9); await page.evaluate(() => { game.graphics.draw = draw; });
    await page.evaluate(() => { leap(6.4); window.held = game.tick; game.input.playing = false; }); await frames(4); await shot('s13-fall-' + level);
    check('the fall is drawn on ' + level, await page.evaluate(() => game.jump.phase === 'air'));
  }
}
await finish();
