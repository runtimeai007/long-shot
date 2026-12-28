// Checks for stage 9: starts and ends of missions, the mine, the buggy, the bikes and Mission 4.
// node tests/stage9.mjs PART SHOTS, with PART: starts, place, driving, bikes, yard, mission, coming-back
import { part, page, check, frames, tap, goDown, shot, openGame, finish } from './harness.mjs';
import { addPlayer } from './player.mjs';

const done = { points: 900, missions: Object.fromEntries(['first-light', 'lifeline', 'quiet-climb'].map((id) => [id, { done: true, star: false, hard: false, time: 500, accuracy: 60 }])), plates: [], owned: [], fitted: {}, checkpoint: null };
await openGame();
await addPlayer();
const text = (id) => page.evaluate((id) => document.getElementById(id).textContent.trim(), id);
const start = (level = 'normal') => page.evaluate(async (level) => { game.settings.set('level', level); await game.startMission(game.missions[3]); }, level);
// Starts Mission 4 again at a step with a checkpoint
const jump = (index, guns = ['surveyor', 'spark', 'scatter']) => page.evaluate(({ index, guns }) => {
  const m = game.mission; game.radio.clear(); game.arms.carried = guns;
  m.saved = { index, at: m.data.steps[index].at, guns: [...guns], objective: 1, score: { ...m.score }, zero: 100, zoomStep: 0, spare: { ...m.data.spare } };
  m.restart();
}, { index, guns });
const spots = () => page.evaluate(() => game.mission.data.steps.map((s, i) => (s.checkpoint ? i : -1)).filter((i) => i >= 0));
// go(seconds, actions, each) lets time pass
const lab = () => page.evaluate(() => {
  game.graphics.draw = () => {};
  window.go = (s, actions = {}, each) => { for (let i = 0; i < s * 60 && game.input.playing; i++) { if (game.drive.active) game.drive.place(1, { up: 0, side: 0 }); game.tick(1 / 60, { ...still, ...(typeof actions === 'function' ? actions() : actions) }); if (each?.()) break; } };
  // Hands on the wheel: stays in the middle of the road
  window.steer = (extra = {}) => () => { const c = game.world.buggy, x = c.pos.x + c.dir * 16, want = Math.atan2(c.pos.x - x, c.pos.z - game.world.roadZ(x)), d = ((want - c.turn + 9.42478) % 6.28319) - 3.14159; return { moveX: Math.max(-1, Math.min(1, -d * 3)), ...extra }; };
});

if (part === 'starts') {
  await page.evaluate((done) => { localStorage.setItem('longshot.progress', JSON.stringify(done)); }, done);
  await page.reload(); await page.waitForFunction(() => window.gameReady && game.rifle.loaded && game.drones.loaded);
  await page.evaluate(() => plug()); await frames();
  check('every mission has a start with a place, two lines and a flight, and an ending', await page.evaluate(() => game.missions.filter((m) => m.steps).every((m) => m.intro.place && m.intro.note && m.intro.say.length === 2 && m.intro.shots.length >= 1 && m.ending)));
  check('every ending says where she goes next', await page.evaluate(() => game.missions.filter((m) => m.steps).every((m) => /Next stop/.test(m.ending))));
  await tap(0); await goDown('btn-missions'); await tap(0); await goDown('mission-4'); await shot('s9-list');
  check('Mission 4 is open after Mission 3', await page.evaluate(() => document.activeElement.id === 'mission-4'));
  await tap(0); await page.waitForTimeout(500); await shot('s9-brief');
  check('the briefing shows a map', await page.evaluate(() => document.getElementById('brief-map').getBoundingClientRect().width > 100 && game.ui.screen === 'brief'));
  await goDown('btn-begin'); await tap(0);
  await page.waitForFunction(() => game.intro.on, null, { timeout: 40000 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('place-card')).opacity > 0.9, null, { timeout: 20000 });
  await shot('s9-intro');
  check('the start shows the name of the place', await text('card-place') === 'The Old Mine Road' && !!await text('card-note'));
  check('Juno explains why she is there', /Pip is stuck/.test(await page.evaluate(() => document.getElementById('subtitle').textContent)));
  const before = await page.evaluate(() => ({ step: game.mission.index, x: game.world.buggy.pos.x }));
  await page.waitForTimeout(1500);
  check('nothing starts during the flight', await page.evaluate((b) => game.mission.index === b.step && Math.abs(game.world.buggy.pos.x - b.x) < 0.5, before));
  await tap(0); await page.waitForFunction(() => !game.intro.on, null, { timeout: 15000 });
  check('A skips the flight', await page.evaluate(() => !document.body.classList.contains('flying') && game.drive.active));
  await page.waitForTimeout(1200);
  check('then the buggy drives', await page.evaluate((b) => game.world.buggy.pos.x < b.x - 1, before));
  await shot('s9-drive');
  // The end page has a button to the next mission
  await page.evaluate(async () => { await game.startMission(game.missions[0]); const m = game.mission; game.radio.clear(); game.robots.clear(); m.index = m.data.steps.length - 1; m.next(); });
  await page.waitForTimeout(1600); await shot('s9-end');
  check('the end page says what comes next', /Next stop: Rust Canyon/.test(await text('end-text')) && /Lifeline|Next/.test(await text('btn-next')) && await page.evaluate(() => !document.getElementById('btn-next').hidden && game.ui.screen === 'end'));
  await goDown('btn-next'); await tap(0); await page.waitForTimeout(600);
  check('Next mission opens the next briefing', await page.evaluate(() => game.ui.screen === 'brief' && document.getElementById('screen-brief').textContent.includes('Lifeline')));
  await shot('s9-next');
}

if (part === 'place') {
  await start(); await frames(4);
  check('Mission 4 starts on the road, in the buggy', await page.evaluate(() => game.world.name === 'mine' && game.drive.active && game.mission.data.id === 'dust-wall' && game.input.playing));
  const r = await page.evaluate(async () => {
    const { world, graphics: g, mission, camera, input } = game, info = g.renderer.info, out = { costs: [] };
    mission.update = () => {}; input.playing = false;
    const look = (a, b) => { camera.position.set(a[0], (world.groundAt(a[0], a[2]) || 0) + a[1], a[2]); camera.lookAt(b[0], (world.groundAt(b[0], b[2]) || 0) + b[1], b[2]); camera.updateMatrixWorld(true); world.update(1 / 60, camera, game.wind, 720); };
    const cost = () => { info.autoReset = false; info.reset(); g.draw(); const all = [info.render.triangles, info.render.calls]; info.autoReset = true; return all; };
    for (const x of [2990, 2500, 2000, 1500, 1050, 700, 400, 180, 60]) for (const dir of [-1, 1]) { const z = world.roadZ(x); look([x - dir * 7, 3, z], [x + dir * 60, 1, world.roadZ(x + dir * 60)]); out.costs.push([x, dir, ...cost()]); }
    for (const [a, b] of [[[60, 2, 50], [-60, 2, -20]], [[-100, 2, 50], [0, 2, -40]], [[-50, 2, -50], [-20, 8, -390]], [[30, 2, -50], [-80, 3, 30]], [[-60, 2, 40], [30, 3, -30]]]) { look(a, b); out.costs.push([a[0], 'yard', ...cost()]); }
    return out;
  });
  const most = (k) => Math.max(...r.costs.map((c) => c[k]));
  check('fewer than 300,000 triangles in every picture', most(2) < 300000, r.costs);
  check('fewer than 320 draw calls in every picture', most(3) < 320, r.costs);
  console.log('most triangles', most(2), 'most calls', most(3));
  check('every valve can be seen from the fence', await page.evaluate(() => { const V = game.camera.position.constructor; return game.world.locks.every((l) => [[-50, -53], [-60, -58], [-30, -58]].every(([x, z]) => game.world.groundHit(new V(x, game.world.groundAt(x, z) + 1.68, z), l.center) === null)); }));
  // On foot, every place of the mission can be reached
  check('she can walk to every place in the yard', await page.evaluate(() => { const { player, world, mission } = game, bad = [];
    const goals = [...mission.data.steps.filter((s) => s.use || s.go).map((s) => [s.use || s.go, s.within]), ...world.friends.slice(0, 3).map((f) => [{ x: f.center.x, z: f.center.z }, 3.4])];
    player.place(27, world.groundAt(27, 3), 3, 0); if (world.buggy.driving) world.buggy.parking = null;
    for (const [to, within] of goals) { let t = 0, stuck = 0, side = 1; for (; t < 60 && Math.hypot(player.pos.x - to.x, player.pos.z - to.z) > within; t += 1 / 60) { player.turn = Math.atan2(player.pos.x - to.x, player.pos.z - to.z); if (Math.hypot(player.speed.x, player.speed.z) < 0.6 && stuck <= 0) { stuck = 1.2; side = -side; } player.step({ ...still, moveY: stuck > 0 ? 0.3 : -1, moveX: (stuck -= 1 / 60) > 0 ? side : 0, sprint: true }, 1 / 60); } if (t >= 60) bad.push([to.x, to.z]); }
    return bad.length === 0 || JSON.stringify(bad); }) === true);
}

if (part === 'driving') {
  await start(); await lab();
  const r = await page.evaluate(() => {
    const { world, mission, chasers, vitals } = game, car = world.buggy, out = {}; mission.update = () => {}; vitals.hit = () => {};
    const fresh = (x, speed = 26, dir = -1) => { chasers.clear(); car.reset({ x, dir, speed }); };
    fresh(2900); go(5, steer()); out.cruise = car.speed; out.moved = 2900 - car.pos.x; out.off = Math.abs(car.pos.z - world.roadZ(car.pos.x));
    fresh(2900); go(1, { moveX: -1 }); const left = car.pos.z - world.roadZ(car.pos.x); fresh(2900); go(1, { moveX: 1 }); out.sides = [left, car.pos.z - world.roadZ(car.pos.x)];
    fresh(2900); go(2, steer({ boost: true })); out.boost = car.speed; out.used = car.boost;
    fresh(2900); go(8, { moveX: 1 }); out.wild = Math.abs(car.pos.z - world.roadZ(car.pos.x));
    fresh(300); go(9, () => steer({ boost: car.pos.x < 215 })()); out.jump = car.pos.x; out.fell = car.pos.y < -3;
    let fell = 0; const old = car.on.fell; car.on.fell = () => { fell++; }; fresh(230, 12); car.boost = 0; go(9, steer({ brake: true, moveY: 1 })); out.slowFell = fell; car.on.fell = old;
    // Straight into every rock and wreck, both ways: it must slide around, not stick to it
    out.stuck = []; for (const dir of [1, -1]) for (const rock of world.bumps.filter((b) => b.kind !== 'barrel' && b.x > 200)) for (const aside of [-1, 0, 1]) {
      car.reset({ x: rock.x - dir * 12, dir, speed: 38 }); car.pos.z = rock.z + aside; car.turn = Math.atan2(-dir, 0); car.vel.set(dir * 38, 0, 0); let s = 0;
      for (; s < 6 && (car.pos.x - rock.x) * dir < 8; s += 1 / 120) { car.control({ moveX: 0, moveY: 0, boost: false }); car.step(1 / 120); }
      if (s > 3) out.stuck.push([Math.round(rock.x), dir, aside, s]);
    }
    // On the way out nobody falls into the gap, even with an empty boost
    let out2 = 0; car.on.fell = () => { out2++; }; car.reset({ x: 32, dir: 1 }); for (let i = 0; i < 9 * 120 && car.pos.x < 200; i++) { car.boost = 0; car.control({ moveX: 0, moveY: 0, boost: false }); car.step(1 / 120); } car.on.fell = old; out.wayOut = car.pos.x > 190 && !out2;
    let turned = 0; fresh(1500); car.turn += Math.PI; go(4, {}, () => { turned = car.pos.x; }); out.back = turned < 1500;
    return out;
  });
  check('it drives by itself at a steady speed', r.cruise > 20 && r.cruise < 32 && r.moved > 90, r);
  check('steering keeps it on the road', r.off < 2, r);
  check('left goes left and right goes right', r.sides[0] > 1 && r.sides[1] < -1 || r.sides[0] < -1 && r.sides[1] > 1, r);
  check('boost is much faster and gets used up', r.boost > 33 && r.used < 2.4, r);
  check('it cannot leave the canyon', r.wild < 32, r);
  check('with boost it jumps over the gap', r.jump < 110 && !r.fell, r);
  check('it never gets stuck on a rock', r.stuck.length === 0, r.stuck);
  check('the way out works without boost', r.wayOut, r);
  check('it turns around by itself when it goes the wrong way', r.back, r);
}

if (part === 'bikes') {
  await start(); await lab();
  const r = await page.evaluate(() => {
    const { world, mission, chasers, vitals, drive } = game, car = world.buggy, out = {}; mission.update = () => {};
    let hits = 0; const hurt = vitals.hit.bind(vitals); vitals.hit = () => { hits++; };
    const fresh = (x = 2900) => { chasers.clear(); game.bolts.clear(); car.reset({ x, dir: -1, speed: 26 }); hits = 0; };
    fresh(); const ram = chasers.add({ role: 'ram', from: [-40, 5] }); go(12, steer(), () => hits > 0); out.rams = hits;
    fresh(); chasers.add({ role: 'shoot', from: [-10, 3] }); go(14, steer(), () => hits > 0); out.shoots = hits;
    fresh(); chasers.add({ role: 'drop', from: [20, 0] }); let mines = 0; go(6, steer(), () => { mines = Math.max(mines, chasers.mines.length); }); out.mines = mines;
    // The roof gun breaks a bike beside the buggy
    fresh(); const b = chasers.add({ role: 'shoot', from: [10, 3] }); let t = 0;
    go(14, () => { const eye = game.camera.position, at = b.center; game.player.turn = Math.atan2(eye.x - at.x, eye.z - at.z); game.player.tilt = Math.atan2(at.y - eye.y, Math.hypot(at.x - eye.x, at.z - eye.z)); return steer({ trigger: drive.gun.heat < 0.85 })(); }, () => { t += 1 / 60; return b.dead; });
    out.shot = b.dead; out.time = t; out.bikes = mission.score.bikes;
    // One charge in the yard hurts only once, and a wall stops it
    chasers.clear(); vitals.hit = hurt;
    return out;
  });
  check('a bike rams the buggy', r.rams > 0, r);
  check('a gun bike shoots at the buggy', r.shoots > 0, r);
  check('another one drops mines', r.mines > 0, r);
  check('the roof gun breaks a bike in a few seconds', r.shot && r.time < 12, r);
  check('it counts for the score', r.bikes >= 1, r);
  await jump((await spots())[3]);
  const y = await page.evaluate(() => {
    const { chasers, vitals, mission, world, player } = game, out = { hits: 0, stuck: 0 }; mission.update = () => {}; game.bolts.clear();
    const hurt = vitals.hit.bind(vitals), gored = chasers.on.gored; out.other = 0; vitals.hit = () => { out.other++; };      // shots of gun bikes do not count here
    chasers.on.gored = (bike, damage) => { out.hits++; gored(bike, damage); };
    chasers.clear(); player.place(-30, world.groundAt(-30, 20), 20, 0); let charges = 0; const b = chasers.add({ role: 'ram', from: [-30, 50] }); b.tough = 1e9;      // so it does not break on a wall before it hits her
    let was = ''; go(70, {}, () => { if (b.state === 'charge' && was !== 'charge') charges++; was = b.state; }); out.charges = charges; out.once = out.hits <= charges && out.hits > 0;
    // Inside the legs of the old tower it must not stay caught
    chasers.clear(); player.place(-69, world.groundAt(-69, 0), 0, 0); const c = chasers.add({ role: 'shoot', from: [-80, -22] }); let far = 0; go(12, {}, () => { far = Math.max(far, Math.hypot(c.center.x + 80, c.center.z + 22)); }); out.free = far;
    chasers.clear(); vitals.hit = hurt; chasers.on.gored = gored; return out;
  });
  console.log('      in the yard:', JSON.stringify(y));
  check('in the yard a bike charges, and one charge hurts only once', y.once && y.charges > 0, y);
  check('no bike stays caught in the old tower', y.free > 8, y);
}

if (part === 'yard') {
  await start(); await lab(); const at = await spots();
  await jump(at[3], ['surveyor', 'spark']);
  const r = await page.evaluate(() => {
    const { world, player, mission, arms, vitals } = game, out = {}; const put = (x, z) => player.place(x, world.groundAt(x, z), z, 0);
    out.foot = !game.drive.active; go(1);
    const crate = mission.data.steps.find((s) => s.opens).use; put(crate.x, crate.z + 2); go(2.5, { use: true }); out.scatter = arms.carried.includes('scatter');
    arms.take('surveyor'); const w = arms.list.surveyor.weapon; out.spare = [w.spare, w.ammo];
    w.ammo = 1; go(6, { reload: true }); out.after = [w.spare, w.ammo];
    const box = world.ammo[0]; put(box.x, box.z + 1); w.spare = 2; go(1.5, { use: true }); out.filled = w.spare; out.boxes = mission.score.boxes; out.closed = box.wait > 0;
    vitals.health = 40; return out;
  });
  check('she gets out and finds the Scatter blaster', r.foot && r.scatter, r);
  check('rounds are limited, and a reload takes them from her pockets', r.after[1] === 5 && r.after[0] === r.spare[0] - 4, r);
  check('an ammo box fills her pockets, counts, and closes for a while', r.filled > 2 && r.boxes === 1 && r.closed, r);
  await jump(at[4]);
  const f = await page.evaluate(() => { const { world, player, vitals, mission } = game; vitals.health = 30; const { x, z } = world.friends[1].center; mission.index = mission.data.steps.findIndex((s) => s.find === 1) - 1; mission.next(); player.place(x + 1.5, world.groundAt(x + 1.5, z), z, 0); go(0.3); return [vitals.health, mission.step.find]; });
  check('a found friend patches her up', f[0] === 100 && f[1] === 2, f);
}

if (part === 'mission') {
  const runs = [];
  await page.evaluate(() => { game.graphics.draw = () => {}; });
  await start('easy');
  const run = await page.evaluate(() => { let tries = 0, r; do { r = play({ skill: 0.9, speed: 1.2, seconds: 900, seed: 3 + tries * 7 }); if (/Complete/.test(document.getElementById('end-stamp').textContent) && r.screen === 'end') break; document.getElementById('btn-retry').click(); } while (++tries < 5); return { tries, t: r.t, screen: r.screen, score: r.score, end: document.getElementById('end-stamp').textContent, index: game.mission.index }; });
  runs.push(run); await frames(4); await shot('s9-complete');
  check('the whole mission can be finished', run.screen === 'end' && /Complete/.test(run.end), run);
  check('bikes and friends count', run.score.bikes > 20, run.score);
  check('it is saved', await page.evaluate(() => game.progress.mission('dust-wall').done));
  check('the star is for not opening a box', await page.evaluate((boxes) => game.progress.mission('dust-wall').star === (boxes === 0), run.score.boxes), run.score);
}

if (part === 'coming-back') {
  await start(); await lab(); const at = await spots(), bad = [];
  for (const index of at) {
    await jump(index, index < 20 ? ['surveyor', 'spark'] : undefined);
    const r = await page.evaluate(() => { const { mission, player, world, drive, robots } = game; go(1.5, () => (drive.active ? steer()() : {})); return { index: mission.index, over: mission.over, driving: drive.active, y: player.pos.y - world.groundAt(player.pos.x, player.pos.z), carY: world.buggy.pos.y, health: game.vitals.health }; });
    if (r.over || r.index < index || !r.driving && Math.abs(r.y) > 0.4) bad.push([index, r]);
  }
  check('every checkpoint can be started again', bad.length === 0, bad);
  // Continue after closing the game
  await jump(at[5]); await page.evaluate(() => { const m = game.mission; game.arms.list.surveyor.weapon.spare = 7; m.index = m.saved.index; m.saveHere(m.step); });
  await page.reload(); await page.waitForFunction(() => window.gameReady && game.rifle.loaded && game.drones.loaded); await page.evaluate(() => plug()); await frames(); await tap(0); await goDown('btn-continue'); await tap(0);
  await page.waitForFunction(() => game.mission?.data.id === 'dust-wall' && game.input.playing, null, { timeout: 40000 }); await frames(3);
  const r = await page.evaluate(() => ({ spare: game.arms.list.surveyor.weapon.spare, guns: game.arms.carried.length, world: game.world.name }));
  check('Continue brings back the place, the guns and the rounds', r.world === 'mine' && r.guns === 3 && r.spare === 7, r);
  await shot('s9-continue');
  // A save from before the escape had checkpoints of its own (51 steps) still works
  const old = await page.evaluate(async () => { const { progress, missions } = game, data = missions[3], index = data.steps.findIndex((s) => s.checkpoint && s.set?.ride);
    progress.keepCheckpoint(data.id, 'normal', 51, { index, at: data.steps[index].at, guns: ['surveyor', 'spark', 'scatter'], objective: 3, score: {}, zero: 100, zoomStep: 0, spare: {} });
    const c = progress.checkpointIn(missions); if (!c) return null; await game.startMission(c.data, c.level, c.saved); return { driving: game.world.buggy.driving, x: game.world.buggy.pos.x }; });
  check('an old save at the escape still works', old?.driving && old.x < 60, old);
}
await finish();
