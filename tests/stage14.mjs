// Checks for stage 14: Cold Valley, the camp, the first antenna and Mission 6.
// node tests/stage14.mjs PART SHOTS, with PART: place, camp, antenna, cannon, far, mission, coming-back
import { part, page, check, frames, tap, shot, openGame, finish } from './harness.mjs';
import { addPlayer } from './player.mjs';

await openGame();
await addPlayer();
const start = (level = 'normal') => page.evaluate(async (level) => { game.settings.set('level', level); await game.startMission(game.missions[5]); }, level);
// go(seconds) lets time pass without drawing. to(task) jumps to the checkpoint before a step
const lab = () => page.evaluate(() => {
  const { player, mission } = game;
  game.input.playing = false; window.drawn = game.graphics.draw; game.graphics.draw = () => {};
  window.go = (s, actions = {}, each) => { for (let i = 0; i < s * 60; i++) { player.placeCamera(0, { up: 0, side: 0 }); game.tick(1 / 60, { ...still, ...actions }); each?.(); } };
  window.to = (key) => { const { steps } = mission.data, at = steps.findIndex((s) => s[key]), save = steps.slice(0, at).findLastIndex((s) => s.checkpoint); mission.objective = steps.slice(0, save).findLast((s) => s.objective !== undefined).objective; mission.index = save - 1; mission.saved = null; mission.next(); game.radio.clear(); while (!mission.step[key]) mission.next(); game.radio.clear(); };
});
const show = async (name) => { await page.evaluate(() => { game.graphics.draw = drawn; }); await frames(3); await shot(name); await page.evaluate(() => { game.graphics.draw = () => {}; }); };

if (part === 'place') {
  await start(); await frames(5); await shot('s14-start');
  check('Mission 6 starts in the valley', await page.evaluate(() => game.world.name === 'valley' && game.input.playing && game.mission.data.id === 'cold-signal' && game.walkers.loaded));
  await lab();
  const r = await page.evaluate(async () => {
    const { PATH, TOWERS, REST, nearest } = await import('./data/valley.js'), { world, player, walkers, drones } = game, g = game.graphics, info = g.renderer.info, out = {};
    game.mission.update = () => {}; world.setCamp(2);
    window.drawn.call(g); player.placeCamera(0, { up: 0, side: 0 });
    const count = () => { info.autoReset = false; info.reset(); window.drawn.call(g); const made = info.render.triangles, calls = info.render.calls; info.autoReset = true; return { made, calls }; };
    // The most work: the whole valley, with an attack going on
    for (let i = 0; i < 5; i++) walkers.add({ walk: [[-15 + i * 6, -30 - i]], wait: 1e9 });
    for (const x of [-12, 12]) drones.add({ from: [x, 8, -30], around: [x, 8, -30], roam: [2, 1, 2] });
    out.costs = [[0, -12, 0], [60, 89, 0.55], [0, 14, 0.2], [0, 0, 2.6], [0, 0, 1.4], [0, 0, -1.4]].map(([x, z, turn]) => { player.place(x, world.groundAt(x, z), z, turn); player.placeCamera(0, { up: 0, side: 0 }); walkers.update(0.01, { ...player.pos, height: 1.8 }); world.update(0.01, game.camera, game.wind, 720); return count(); });
    walkers.empty(); drones.clear();
    // Up the path, in the middle and along both edges
    out.walks = [0, -1, 1].map((side) => {
      player.place(PATH[0][0], world.groundAt(PATH[0][0], PATH[0][1]), PATH[0][1], 0);
      let i = 1, t = 0;
      for (; t < 90 && i < PATH.length; t += 0.1) {
        const [x, z, , wide] = PATH[i], [ax, az] = PATH[i - 1], l = Math.hypot(x - ax, z - az), off = i === PATH.length - 1 ? 0 : side, tx = x + ((z - az) / l) * off * wide * 0.6, tz = z - ((x - ax) / l) * off * wide * 0.6;
        if (Math.hypot(tx - player.pos.x, tz - player.pos.z) < 2.4) { i++; continue; }
        player.turn = Math.atan2(player.pos.x - tx, player.pos.z - tz); go(0.1, { moveY: -1, sprint: true });
      }
      return [i === PATH.length, Math.round(t)];
    });
    // She cannot leave the camp, not even by jumping. Only the path leads down again.
    player.place(0, world.groundAt(0, 0), 0, 0); out.far = -99;
    for (let k = 0; k < 7; k++) { player.turn = -1.5 + k * 0.55; go(7, { moveY: -1, sprint: true, jump: k % 2 > 0 }, () => { const n = nearest(player.pos.x, player.pos.z); out.far = Math.max(out.far, n.off - n.wide); }); player.place(0, world.groundAt(0, 0), 0, 0); }
    // From the crates: the way to every antenna is free, and how far they are
    player.place(REST.x, world.groundAt(REST.x, -12.2), -12.2, 0); player.placeCamera(0, { up: 0, side: 0 });
    const eye = game.camera.position.clone(), V = eye.constructor;
    out.seen = TOWERS.map((t, i) => { const y = world.towers[i].home.position.y; return { far: Math.round(Math.hypot(t.x - eye.x, t.z - eye.z)), free: [5, 16, 29].map((h) => world.groundHit(eye, new V(t.x, y + h, t.z)) === null && !game.bullets.firstHit(eye, eye.clone().lerp(new V(t.x, y + h, t.z), 0.985))) }; });
    return out;
  });
  check('never too much to draw', r.costs.every((c) => c.made < 300000 && c.calls < 220), r.costs);
  console.log('      ', JSON.stringify(r.costs));
  check('Wren can walk up to the camp', r.walks.every(([ok]) => ok), r.walks);
  check('she cannot leave it', r.far < 0.1 && r.far > -1, r.far);
  check('the antennas are about 500, 850 and 1,200 m away', [500, 850, 1200].every((far, i) => Math.abs(r.seen[i].far - far) < 25), r.seen);
  check('and she can see all three', r.seen.every((s) => s.free.every(Boolean)), r.seen);
  for (const [name, x, z, turn] of [['ridge', 0, 6, 0.1], ['camp', 7, 11, 0.7]]) { await page.evaluate(([x, z, turn]) => { game.player.place(x, game.world.groundAt(x, z), z, turn); game.input.playing = true; }, [x, z, turn]); await show('s14-' + name); await page.evaluate(() => { game.input.playing = false; }); }
}

if (part === 'camp') {
  await start(); await lab();
  const r = await page.evaluate(() => {
    const { world, player, mission, arms } = game, out = {}, stand = (x, z, turn = 0) => player.place(x, world.groundAt(x, z), z, turn), task = () => mission.step.task;
    out.empty = world.solids.filter((b) => b.min.y < -900).length;
    stand(0, 2); go(0.2); game.radio.clear(); go(0.5); out.first = task();
    stand(-5, 5.5); go(1.5, { use: true }); out.second = task(); out.tent = world.solids.filter((b) => b.min.y < -900).length;
    stand(-3, 3.8); go(1.2, { use: true }); game.radio.clear(); go(0.3); out.third = task(); out.all = world.solids.filter((b) => b.min.y < -900).length;
    // Sway: standing, crouching, and with the rifle on the crates
    const sway = () => { const { weapon } = arms; let most = 0; go(1.5, { scope: true }); go(8, { scope: true }, () => { most = Math.max(most, Math.hypot(weapon.offset.up, weapon.offset.side) * 1000); }); return most; };
    mission.update = () => {};
    stand(5, 4); out.stands = sway(); out.off = player.rested;
    stand(0, -12.2); out.rests = sway(); out.on = player.rested;
    delete mission.update; go(0.3, { scope: true }); out.next = mission.step.task || 'talk'; out.objective = mission.objective;
    return out;
  });
  check('first the tent, then the heater, then the rifle', r.first === 'Put up the tent' && r.second === 'Light the heater' && r.third === 'Rest the rifle on the crates', r);
  check('things appear one by one', r.empty === 3 && r.tent === 2 && r.all === 1, r)   // the last one is the rail cannon, which comes later;
  check('on the crates the rifle hardly sways', r.on && !r.off && r.rests < r.stands * 0.35, r);
  check('then the antenna is next', r.objective === 1, r);
}

if (part === 'antenna') {
  await start(); await lab();
  const r = await page.evaluate(async () => {
    const { world, player, mission, arms, bullets, robots } = game, out = {}, tower = world.towers[0];
    to('locks'); out.task = mission.step.task; out.guns = arms.carried.join(); out.held = arms.held;
    // The spot on the dish moves
    const last = tower.weak[2], from = last.center.clone(); let swing = 0;
    game.vitals.hit = () => {};
    go(20, {}, () => { swing = Math.max(swing, last.center.distanceTo(from)); }); out.swing = swing;
    out.none = robots.drones.list.length;
    // A real shot at each one, from the crates, with the zero at 500
    const { weapon } = arms, V = from.constructor, hits = [];
    for (const w of tower.weak) {
      for (let tries = 0; tries < 4 && !w.dead; tries++) {
        weapon.zero = 500; weapon.ammo = 3; weapon.job = null;
        go(0.6, { scope: true });
        const was = w.center.clone(); go(0.1, { scope: true });
        const eye = game.camera.position, speed = w.center.clone().sub(was).multiplyScalar(10), aim = w.center.clone().addScaledVector(speed, eye.distanceTo(w.center) / 960);
        player.turn = Math.atan2(eye.x - aim.x, eye.z - aim.z) + weapon.offset.side; player.tilt = Math.atan2(aim.y - eye.y, Math.hypot(aim.x - eye.x, aim.z - eye.z)) - weapon.offset.up;
        player.placeCamera(0, weapon.offset); weapon.fire(); go(1.2, { scope: true }); robots.drones.clear();
        hits.push(w.dead);
      }
    }
    out.hits = hits; out.state = tower.state; out.wasted = mission.score.wasted; out.longest = Math.round(mission.score.longest);
    return out;
  });
  check('the Longbow is there from the start', r.guns === 'longbow,carbine,surveyor' && r.held === 'longbow', r);
  check('one weak spot swings with the dish', r.swing > 4 && r.swing < 14, r.swing);
  check('nobody comes before the first hit', r.none === 0, r.none);
  check('all three can be hit from the crates', r.state !== 'stands' && r.hits.filter(Boolean).length === 3, r);
  await page.evaluate(() => { const { player, world } = game; player.place(0, world.groundAt(0, -12.2), -12.2, 0.166); player.tilt = -0.035; game.arms.weapon.raise = 0; });
  const f = await page.evaluate(() => { let t = 0; const { towers } = game.world; while (towers[0].state !== 'lies' && t < 20) { go(0.1); t += 0.1; if (t > 2.6 && towers[0].lean > 0.7) break; } return { t, lean: towers[0].lean }; });
  await page.evaluate(() => { const { weapon } = game.arms; weapon.raise = 1; weapon.zoomStep = 1; game.input.playing = true; game.tick = game.tick; }); await show('s14-falling'); await page.evaluate(() => { game.input.playing = false; });
  const d = await page.evaluate(() => { const { towers } = game.world; let t = 0; while (towers[0].state !== 'lies' && t < 20) { go(0.1); t += 0.1; } const top = towers[0].dish.getWorldPosition(new V()); go(5); game.radio.clear(); go(1);
    return { t, top: top.y - game.world.groundAt(top.x, top.z), solid: towers[0].box.max.y < -900, objective: game.mission.objective, others: towers.slice(1).every((w) => w.state === 'stands') }; });
  check('the antenna falls in a few seconds', f.t + d.t > 2.5 && f.t + d.t < 9, [f, d]);
  check('and lies in the snow', d.top > -3 && d.top < 7 && d.solid && d.others, d);
  check('then the robots come', d.objective === 2, d);
}

if (part === 'cannon') {
  await start(); await lab();
  const r = await page.evaluate(() => {
    const { world, player, mission, arms, robots, walkers, bullets } = game, out = {}, { steps } = mission.data, hush = () => game.radio.clear();
    const look = (x, z, c, up = 0) => { player.place(x, world.groundAt(x, z), z, 0); player.turn = Math.atan2(player.pos.x - c.x, player.pos.z - c.z); player.tilt = Math.atan2(c.y + up - player.pos.y - 1.68, Math.hypot(c.x - player.pos.x, c.z - player.pos.z)); };
    window.look = look;
    mission.index = steps.findIndex((s) => s.takes) - 5; mission.next(); out.before = [world.cannon.state, arms.carried.includes('rail')];
    let t = 0; while (world.cannon.state !== 'falls' && t < 20) { go(0.1); t += 0.1; if (t > 1) hush(); } out.task = mission.step.task;
    out.fall = 0; while (world.cannon.state === 'falls' && out.fall < 20) { go(0.1); out.fall += 0.1; if (out.fall > 2.9 && out.fall < 3) { look(-3, 9, world.cannon.center, 1); window.half = true; break; } }
    return out;
  });
  await page.evaluate(() => { game.input.playing = true; }); await show('s14-parachute'); await page.evaluate(() => { game.input.playing = false; });
  const q = await page.evaluate(() => {
    const { world, player, mission, arms, robots, walkers, bullets } = game, out = {}, hush = () => game.radio.clear();
    let t = 0; while (world.cannon.state === 'falls' && t < 20) { go(0.1); t += 0.1; } out.fall = t; out.solid = player.hits(6.5, world.groundAt(6.5, 1.5) + 0.3, 1.5, 1.4);
    look(4.6, 3, world.cannon.center); hush(); go(1.3, { use: true }); hush(); go(1.2); out.took = [world.cannon.state, arms.held, arms.carried.join()];
    hush(); go(0.3); out.task = mission.step.task;
    mission.update = () => {}; game.vitals.hit = () => {};
    const { weapon } = arms.list.rail, hit = [], { onRobotHit } = bullets, { onMiss } = bullets; let missed = 0; bullets.onRobotHit = (q) => { hit.push([q.area, !!q.broke, q.count || 0]); onRobotHit(q); }; bullets.onMiss = (q) => { missed++; out.faded = q.faded; onMiss(q); };
    // Letting go too early does nothing. Full, it fires when the trigger is let go, and not before.
    player.turn = 2.6; player.tilt = 0.5; const shots = mission.score.shots;
    go(0.6, { trigger: true }); go(0.5); out.early = [mission.score.shots - shots, weapon.charge];
    go(2, { trigger: true }); out.full = [mission.score.shots - shots, weapon.charge]; go(0.05); out.fired = [mission.score.shots - shots, weapon.charge]; go(1.5);
    // Changing the gun while it fills does not fire it
    go(1.4, { trigger: true }); go(1 / 60, { trigger: true, swap: 1 }); go(1); out.swapped = [mission.score.shots - shots, arms.held]; arms.take('rail'); go(1);
    // Three Shield units in a row, shields up: one shot breaks them all. The Longbow does nothing.
    const volley = (gun) => {
      walkers.empty(); const list = [8, 4, 0].map((z) => { walkers.add({ shield: true, walk: [[-1, z]], look: 0, wait: 1e9 }); return walkers.list.at(-1); });
      for (const w of list) Object.defineProperty(w, 'open', { get: () => false });
      player.place(9, world.groundAt(9, 8), 8, 0); go(0.1); hit.length = 0;
      const from = list[0].center.clone(), dir = list[2].center.clone().sub(from).normalize(); bullets.fire(from.addScaledVector(dir, -5), dir, arms.list[gun].weapon.data, null); go(0.3);
      const made = hit.slice(); hit.left = list.filter((w) => !w.dead).length; walkers.empty(); return made;
    };
    out.row = volley('rail'); out.left = hit.left; out.longbow = volley('longbow');
    out.both = [bullets.beams.length, missed];
    // On the steel antenna the Longbow only goes ping
    const spot = world.towers[1].weak[0]; hit.length = 0; world.reset({ camp: 2, fallen: 1, cannon: 'taken' }); go(0.1); out.asleep = world.locks.map((l) => +!!l.asleep).join('');
    const V = spot.center.constructor, from = spot.center.clone().add(new V(0, 0, 30)), past = spot.center.clone().add(new V(0, 0, -1)); out.areas = [robots.hit(from, past)?.area, robots.hit(from, past, new Set())?.area];
    out.ping = spot.takeHit('steel'); out.dead = spot.dead;
    return out;
  });
  check('nothing hangs in the sky before its turn', r.before[0] === 'none' && !r.before[1] && r.task === 'Look up!', r);
  check('it floats down in 5 to 10 seconds, and stands in the way after that', r.fall + q.fall > 5 && r.fall + q.fall < 10 && q.solid, [r.fall, q.fall, q.solid]);
  check('Wren takes it, and the steel antenna is next', q.took[0] === 'taken' && q.took[1] === 'rail' && q.took[2].endsWith('rail') && q.task === 'Break the steel antenna', q);
  check('letting go too early does nothing', q.early[0] === 0 && q.early[1] === 0, q.early);
  check('full, it waits until the trigger is let go', q.full[0] === 0 && q.full[1] === 1 && q.fired[0] === 1 && q.fired[1] === 0, q);
  check('changing the gun does not fire it', q.swapped[0] === 1 && q.swapped[1] !== 'rail', q.swapped);
  check('one shot breaks three Shield units in a row', q.row.length === 3 && q.row.every(([, broke], i) => broke) && q.row[2][2] === 3 && q.left === 0, [q.row, q.left]);
  check('the Longbow stops at the first shield', q.longbow.length === 1 && q.longbow[0][0] === 'shield' && !q.longbow[0][1], q.longbow);
  check('only the next antenna can be hit', q.asleep === '111000111' , q.asleep);
  check('its steel stops bullets, but not the cannon', q.areas.join() === 'steel,body' && !q.ping && !q.dead, q);
}

if (part === 'far') {
  await start(); await lab();
  const r = await page.evaluate(() => {
    const { world, player, mission, arms, robots, walkers, wind } = game, out = {}, { steps } = mission.data; game.vitals.hit = () => {};
    for (const [n, gun, speed] of [[1, 'rail', 1500], [2, 'longbow', 1000]]) {
      arms.carried = ['longbow', 'carbine', 'surveyor', 'rail'];
      mission.index = steps.findIndex((s) => s.locks?.[0] === `antenna${n + 1}`) - 1; while (!steps[mission.index].checkpoint) mission.index--; mission.index--; mission.saved = null; mission.next(); arms.carried = ['longbow', 'carbine', 'surveyor', 'rail']; arms.held = gun; for (let i = 0; i < 8 && !mission.step.locks; i++) { game.radio.clear(); go(0.1); }
      const { weapon } = arms, tower = world.towers[n], tries = []; let drift = 0; out['task' + n] = mission.step.task;
      for (const w of tower.weak) {
        for (let k = 0; k < 6 && !w.dead; k++) {
          player.place(0, world.groundAt(0, -12.2), -12.2, 0); weapon.ammo = weapon.data.magazine; weapon.job = null; weapon.zero = n === 1 ? 850 : 1200;
          go(1.5, { scope: true, trigger: gun === 'rail' });
          const was = w.center.clone(); go(0.1, { scope: true, trigger: gun === 'rail' });
          const eye = game.camera.position, far = eye.distanceTo(w.center), { drag } = weapon.data, flight = (Math.exp(drag * far) - 1) / (drag * speed), late = flight - far / speed;
          const aim = w.center.clone().addScaledVector(w.center.clone().sub(was).multiplyScalar(10), flight); aim.x -= wind.x * late; aim.z -= wind.z * late; drift = Math.max(drift, Math.abs(wind.x * late));
          player.turn = Math.atan2(eye.x - aim.x, eye.z - aim.z) + weapon.offset.side; player.tilt = Math.atan2(aim.y - eye.y, Math.hypot(aim.x - eye.x, aim.z - eye.z)) - weapon.offset.up;
          player.placeCamera(0, weapon.offset); weapon.charge = 0; weapon.fire(); go(1.9, { scope: true }); robots.drones.clear(); walkers.empty(); game.radio.clear(); tries.push(w.dead);
        }
      }
      out[n] = { tries, state: tower.state, drift, longest: Math.round(mission.score.longest), wasted: mission.score.wasted };
      if (n === 1) { const at = world.towers[2].weak[0].center; out.reach = Math.round(game.camera.position.distanceTo(at)); }
      let t = 0; while (tower.state !== 'lies' && t < 15) { go(0.1); t += 0.1; } out[n].fell = tower.state;
      if (n === 2) { go(4); game.radio.clear(); go(2); out.end = game.ui.screen; }
    }
    return out;
  });
  console.log('      ', JSON.stringify(r));
  check('the steel antenna can be hit with the cannon', r[1].tries.filter(Boolean).length === 3 && r[1].fell === 'lies', r[1]);
  check('the last one can be hit with the Longbow', r[2].tries.filter(Boolean).length === 3 && r[2].fell === 'lies', r[2]);
  check('from about 1,200 meters', r[2].longest > 1170, r[2].longest);
}

if (part === 'mission') {
  await start();
  const r = await page.evaluate(async () => {
    const out = {}, { walkers, mission } = game, before = game.progress.data.points;
    out.first = play({ skill: 0.95, seconds: 400, until: () => !!mission.step?.hold }); out.at = mission.step?.task;
    // Dying brings everybody back, and the antenna still lies there
    play({ skill: 0.95, seconds: 12, until: () => walkers.list.length > 1 }); game.mission.fail('Test'); document.getElementById('btn-retry').click();
    out.again = [walkers.list.length, game.world.towers[0].state, game.mission.step.task || ''];
    // Nobody gets stuck on the way: without a shot from her, everyone reaches the camp
    game.vitals.hit = () => {}; out.come = [];
    const { steps } = mission.data;
    for (const [i, step] of steps.entries()) {
      if (!step.hold) continue;
      if (game.mission.step !== steps[i]) { walkers.empty(); game.robots.drones.clear(); game.mission.index = i - 2; game.mission.next(); }
      let n = 0;
      play({ idle: true, seconds: 130, until: () => ++n > 80 * 60 && n % 60 === 0 && walkers.list.every((w) => Math.hypot(w.pos.x, w.pos.z) < 45) });
      out.come.push(walkers.list.map((w) => Math.round(Math.hypot(w.pos.x, w.pos.z))));
    }
    delete game.vitals.hit; document.getElementById('btn-checkpoint').click();
    for (let tries = 0; tries < 6; tries++) { out.end = play({ skill: 0.95, seconds: 500, seed: 7 + tries * 5 }); if (document.getElementById('end-stamp').textContent === 'Complete' || game.input.playing) break; document.getElementById('btn-retry').click(); }
    out.stamp = document.getElementById('end-stamp').textContent; out.points = game.progress.data.points - before; out.saved = game.progress.mission('cold-signal');
    const { mission: m } = game; m.score.wasted = 0; const yes = m.result().star; m.score.wasted = 1; out.star = [yes, m.result().star];
    return out;
  });
  await frames(3); await shot('s14-end');
  check('it can be played up to the attack', r.at === 'Hold the camp', r.first);
  check('trying again starts the attack over', r.again[0] <= 2 && r.again[1] === 'lies' && r.again[2] === 'Hold the camp' || r.again[1] === 'lies' && r.again[2] === '', r.again);
  check('every walker finds its way to the camp', r.come.length === 4 && r.come.every((half) => half.length >= 5 && half.every((far) => far < 45)), r.come);
  check('the mission can be finished', r.stamp === 'Complete' && r.saved.done, r.end);
  check('the bonus star needs no misses on the last antenna', r.star[0] && !r.star[1], r.star);
  console.log('      ', JSON.stringify(r.end.score));
}

if (part === 'coming-back') {
  await start(); await lab();
  await page.evaluate(() => { to('hold'); game.graphics.draw = drawn; });
  await page.reload(); await page.waitForFunction(() => window.gameReady && game.drones.loaded); await addPlayer(); await tap(0); await frames(3);
  await page.click('#btn-continue'); await page.waitForFunction(() => game.mission && game.world.name === 'valley', null, { timeout: 40000 }); await frames(4); await shot('s14-back');
  const r = await page.evaluate(() => ({ state: game.world.towers.map((t) => t.state).join(), objective: game.mission.objective, guns: game.arms.carried.join(), z: Math.round(game.player.pos.z) }));
  check('Continue goes on at the camp, and the antenna is down', r.state === 'lies,stands,stands' && r.objective === 2 && r.guns === 'longbow,carbine,surveyor', r);
  // The snow belongs to the valley only
  await page.evaluate(() => { game.startMission(game.missions[1]); }); await page.waitForFunction(() => game.world.name === 'canyon', null, { timeout: 30000 }); await frames(3);
  check('the other places have dirt, and no crates to rest on', await page.evaluate(() => { game.input.playing = false; game.tick(1 / 60, { ...still }); return !game.player.rested && !game.world.look.snow && !game.world.towers; }));
}

await finish();
