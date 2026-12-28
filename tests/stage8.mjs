// Checks for stage 8: Needle Mountain, the walkers, sneaking, the Longbow and Mission 3.
// node tests/stage8.mjs PART SHOTS, with PART: place, walkers, alarm, longbow, mission, coming-back
import { part, page, check, frames, tap, shot, openGame, enterRange, finish } from './harness.mjs';
import { addPlayer } from './player.mjs';

if (part === 'coming-back') {                        // buttons saved before marking existed, with aim moved to Y
  await page.addInitScript(() => { if (!localStorage.getItem('longshot.buttons')) localStorage.setItem('longshot.buttons', JSON.stringify({ aim: 3, fire: 7, breath: 10, reload: 2, swap: 5, swapBack: 4, crouch: 1, jump: 0, zoomIn: 15, zoomOut: 14, zeroUp: 12, zeroDown: 13 })); });
}
await openGame();
await addPlayer();
const start = (level = 'normal') => page.evaluate(async (level) => { game.settings.set('level', level); await game.startMission(game.missions[2]); }, level);
// An empty mountain: go(seconds) lets time pass, put(x, z) places Wren there
const lab = () => page.evaluate(() => {
  const { world, player, mission, robots, stealth, walkers } = game;
  game.input.playing = false; game.graphics.draw = () => {};
  mission.update = () => {}; robots.clear(); stealth.clear(); game.radio.clear();
  window.go = (s, actions = {}, each) => { for (let i = 0; i < s * 60; i++) { player.placeCamera(0, { up: 0, side: 0 }); game.tick(1 / 60, { ...still, ...actions }); each?.(); } };
  window.put = (x, z, crouch = false) => { player.place(x, world.groundAt(x, z), z, 0); player.crouching = crouch; game.vitals.refill(); };
  window.one = (def) => { robots.clear(); stealth.clear(); return walkers.add({ wait: 1e9, ...def }); };
});

if (part === 'place') {
  await start(); await frames(4); await shot('s8-start');
  check('Mission 3 starts on the mountain', await page.evaluate(() => game.world.name === 'mountain' && game.input.playing && game.mission.data.id === 'quiet-climb' && game.walkers.loaded && game.walkers.list.length === 2));
  const r = await page.evaluate(async () => {
    const { PATH, LEDGE, POSTS } = await import('./data/mountain.js');
    const { world, player, graphics: g, walkers, mission } = game, out = {}, info = g.renderer.info;
    mission.update = () => {};
    const count = () => { info.autoReset = false; info.reset(); g.draw(); const made = info.render.triangles, calls = info.render.calls; info.autoReset = true; return { made, calls }; };
    // The most work: every guarded place, with its walkers and their lights
    out.costs = [['bend', -140, 110, -98, 100], ['boulders', -46, 101, -10, 97], ['relay', 60, 86, 98, 50], ['lookouts', 86, -8, 60, -300], ['camp', -28, -29, -66, -46], ['camp', -73, -80, -56, -40]].map(([patrol, x, z, tx, tz]) => {
      mission.sendPatrols([patrol]);
      player.place(x, world.groundAt(x, z), z, Math.atan2(x - tx, z - tz)); player.placeCamera(0, { up: 0, side: 0 });
      return count();
    });
    walkers.empty();
    // All the way up, in the middle and along both edges
    const climb = (side) => {
      const spots = PATH.map(([x, z, , wide], i) => { const [ax, az] = PATH[Math.max(0, i - 1)], [bx, bz] = PATH[Math.min(PATH.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az), off = i === 8 ? 0 : side * (wide - 0.5); return [x + ((bz - az) / l) * off, z - ((bx - ax) / l) * off]; }).slice(0, -1);
      player.place(spots[0][0], world.groundAt(...spots[0]), spots[0][1], 0); let t = 0, lowest = 99, stuck = 0, turned = 1;
      for (const [gx, gz] of spots) for (const end = t + 60; t < end && Math.hypot(player.pos.x - gx, player.pos.z - gz) > 4; t += 1 / 60) {
        player.turn = Math.atan2(player.pos.x - gx, player.pos.z - gz);
        if (Math.hypot(player.speed.x, player.speed.z) < 0.6 && stuck <= 0) { stuck = 1.4; turned = -turned; }
        player.step({ ...still, moveY: stuck > 0 ? 0.3 : -1, sprint: true, moveX: (stuck -= 1 / 60) > 0 ? turned : 0 }, 1 / 60);
        lowest = Math.min(lowest, player.pos.y - world.groundAt(player.pos.x, player.pos.z));
      }
      return { t: Math.round(t), lowest: +lowest.toFixed(2), end: [Math.round(player.pos.x), Math.round(player.pos.y), Math.round(player.pos.z)] };
    };
    world.setGate(1); for (let i = 0; i < 240; i++) world.move(1 / 60);
    out.climbs = [0, 1, -1].map(climb);
    // The gate stops her until it is open
    world.reset();
    const through = () => { player.place(101, world.groundAt(101, 40), 40, 0); for (let i = 0; i < 240; i++) player.step({ ...still, moveY: -1 }, 1 / 60); return player.pos.z < 34; };
    out.gate = [through()]; world.setGate(1); for (let i = 0; i < 240; i++) world.move(1 / 60); out.gate.push(through());
    // The lookouts can be seen from the ledge, also when crouching
    out.seen = POSTS.map(([x, z]) => [1.7, 1.05].map((high) => { const V = game.camera.position.constructor; return walkers.clear(new V(LEDGE.x, world.groundAt(LEDGE.x, LEDGE.z) + high, LEDGE.z), new V(x, world.groundAt(x, z) + 1.4, z)); }));
    return out;
  });
  check('less than 300,000 triangles are drawn', r.costs.every((c) => c.made < 300000 && c.calls < 320), r.costs);
  console.log('      cost:', JSON.stringify(r.costs));
  check('Wren can walk all the way up, also along the edges', r.climbs.every((c) => c.t < 200 && c.lowest > -0.5 && c.end[1] > 66), r.climbs);
  check('the gate stops her until it opens', !r.gate[0] && r.gate[1], r.gate);
  check('the lookouts can be seen from the ledge', r.seen.flat().every(Boolean), r.seen);
}

if (part === 'walkers') {
  await start(); await lab();
  const r = await page.evaluate(() => {
    const { walkers, player, world, arms } = game, out = {}, V = game.camera.position.constructor;
    // ---------- Eyes ---------- A walker on open ground looks along the path, toward Wren.
    const look = (far, { crouch = false, behind = false, seconds = 6 } = {}) => { const w = one({ walk: [[-86, 100]], look: behind ? Math.PI / 2 : -Math.PI / 2 }); put(-86 - far, 100 + far * 0.1, crouch); let t = 0; go(seconds, {}, () => { if (w.state !== 'hunt') t += 1 / 60; }); return [w.state, +t.toFixed(1)]; };
    const often = (far) => Array.from({ length: 16 }, () => look(far)).reduce((sum, [state, t]) => [state === 'hunt' ? sum[0] : state, sum[1] + t / 16], ['hunt', 0]); out.near = often(10); out.middle = often(34); out.crouched = look(27, { crouch: true }); out.behind = look(16, { behind: true });
    // Behind a big rock, and behind a fence
    { const w = one({ walk: [[-86, 101]], look: -Math.PI / 2 }); put(-101.5, 105.6, true); go(5); out.rock = w.state; }
    { const w = one({ walk: [[88, 74]], look: Math.PI }); put(88, 60); go(3); out.fence = w.state; }
    // ---------- Ears ---------- Wren is behind it.
    const listen = (far, actions, crouch) => { const w = one({ walk: [[-86, 100]], look: Math.PI / 2 }); put(-86 - far, 100, crouch); player.turn = -Math.PI / 2; let heard = false; go(1.2, actions, () => { if (!w.calm) heard = true; }); return heard; };
    out.ears = { sprint: listen(17, { moveY: -1, sprint: true }), far: listen(34, { moveY: -1, sprint: true }), walk: listen(8.5, { moveY: -1 }), walkFar: listen(16, { moveY: -1 }), sneak: listen(6, { moveY: -1 }, true) };
    const bang = (gun, far) => { const w = one({ walk: [[-86, 100]], look: Math.PI / 2 }); put(-86 - far, 104); arms.held = gun; arms.weapon.reset(); player.turn = 0; player.tilt = 1.2; go(0.1); go(0.1, { fire: true, trigger: true }); const heard = !w.calm; arms.held = 'surveyor'; return heard; };
    out.guns = { quiet: bang('surveyor', 14), carbine: bang('carbine', 45), longbow: bang('longbow', 60) };
    // A bullet into the ground beside it makes it look there, then it calms down again.
    { const w = one({ walk: [[-86, 100], [-80, 100]] }); put(-160, 114, true); game.stealth.impact(new V(-86, world.groundAt(-86, 94), 94)); const moods = new Set(); go(40, {}, () => moods.add(w.state)); out.lure = [[...moods].join(), w.state]; }
    // ---------- Damage ----------
    const hits = (area, power) => { const w = one({ walk: [[-86, 100]] }); let n = 0; while (!w.dead && n < 50) { n++; w.takeHit(area, w.center, power); } return n; };
    const { surveyor, carbine, longbow } = arms.list; out.damage = { rifle: ['pack', 'eye', 'body'].map((a) => hits(a, surveyor.weapon.data.power)), carbine: hits('body', carbine.weapon.data.power), longbow: hits('body', longbow.weapon.data.power) };
    // A dark battery leaves it helpless for a moment, unseen. The second shot in time, and nobody was spotted.
    { game.mission.score.spotted = 0; const { stun } = walkers.data; let w = one({ walk: [[-86, 100]], look: Math.PI / 2 }); put(-120, 100, true); w.takeHit('pack', w.sensor, 1); go(stun - 0.3); const helpless = [w.state, game.mission.score.spotted]; w.takeHit('pack', w.sensor, 1); out.quickly = [...helpless, w.dead, game.mission.score.spotted];
      w = one({ walk: [[-86, 100]], look: Math.PI / 2 }); w.takeHit('pack', w.sensor, 1); go(stun + 0.2); out.slowly = [w.state, game.mission.score.spotted]; }
    // Steady hits on the armor do not keep it from shooting. A hit in the eye does, but not every time.
    { const w = one({ walk: [[-86, 100]], look: -Math.PI / 2, hits: 0 }); w.data = { ...w.data, hits: 999 }; put(-100, 100); w.spot(); let fired = 0; const f = walkers.on.fire; walkers.on.fire = () => { fired++; }; go(6, {}, () => w.takeHit('body', w.center, 0.1)); const armor = fired; while (!w.aim) go(1 / 60); w.steady = 0; w.takeHit('eye', w.eyeAt, 0.1); out.stream = [armor, w.stunned > 0, w.aim]; walkers.on.fire = f; }
    // One that finds her calls the ones close by
    { game.robots.clear(); const a = walkers.add({ walk: [[-86, 100]], look: -Math.PI / 2, wait: 1e9 }), b = walkers.add({ walk: [[-74, 101]], look: Math.PI / 2, wait: 1e9 }); put(-100, 100); a.spot(); go(0.1); out.shout = b.state; }
    // Bullets find the right part, from behind and from the front
    { const w = one({ walk: [[-86, 100]], look: Math.PI / 2 }); go(0.1); const from = (x, at) => { const a = new V(-86 + x, at.y, at.z), b = new V(-86 - x, at.y, at.z); return walkers.hit(a, b)?.area; }; out.areas = [from(-20, w.sensor), from(20, w.eyeAt), from(20, new V(0, w.pos.y + 0.8, w.pos.z + 0.2))]; }
    // It breaks into pieces that are cleaned up
    { game.robots.clear(); const before = world.stage.children.length, w = one({ walk: [[-86, 100]] }); w.break(); go(0.2); out.pieces = walkers.wrecks.list[0]?.pieces.length; go(10); out.clean = [walkers.wrecks.list.length, world.stage.children.length - before]; }
    return out;
  });
  check('it finds Wren in front of it, faster when she is close', r.near[0] === 'hunt' && r.middle[0] === 'hunt' && r.near[1] < r.middle[1] && r.near[1] > 0.4, [r.near, r.middle]);
  check('it does not see her crouched far away, or behind it', r.crouched[0] === 'patrol' && r.behind[0] === 'patrol', [r.crouched, r.behind]);
  check('rocks hide her, a fence does not', r.rock === 'patrol' && r.fence === 'hunt', [r.rock, r.fence]);
  check('it hears running and walking, but not sneaking', r.ears.sprint && !r.ears.far && r.ears.walk && !r.ears.walkFar && !r.ears.sneak, r.ears);
  check('the muffled rifle is quiet, other guns are not', !r.guns.quiet && r.guns.carbine && r.guns.longbow, r.guns);
  check('a shot nearby lures it away, then it calms down', /look.*search|search.*look/.test(r.lure[0]) && r.lure[1] === 'patrol', r.lure);
  check('two rifle shots in the back break it, from the front it takes more', r.damage.rifle.join() === '2,4,11' && r.damage.carbine > 15 && r.damage.longbow === 1, r.damage);
  check('two quick shots in the back are silent, slow ones are not', r.quickly.join() === 'look,0,true,0' && r.slowly.join() === 'hunt,1', [r.quickly, r.slowly]);
  check('hits on the armor do not stop its shots, the eye does', r.stream[0] >= 3 && r.stream[1] && r.stream[2] === 0, r.stream);
  check('a walker that finds her calls the others', r.shout === 'look', r.shout);
  check('bullets hit the pack, the eye and the body', r.areas.join() === 'pack,eye,body', r.areas);
  check('a broken walker falls apart and is cleaned up', r.pieces >= 9 && r.clean[0] === 0 && r.clean[1] === 0, [r.pieces, r.clean]);
  // Every patrol on every level: it keeps moving, and never walks into a rock or off the path.
  const walk = await page.evaluate(() => {
    const { walkers, mission, world } = game, out = {};
    mission.game.level = 'hard';
    for (const name of Object.keys(mission.data.patrols)) {
      game.robots.clear(); mission.sendPatrols([name]); put(-172, 118, true);
      const list = walkers.list.map((w) => ({ w, went: 0, x: w.pos.x, z: w.pos.z, in: 0, ends: w.walk.map(() => 0) }));
      for (let i = 0; i < 90 * 20; i++) {
        walkers.update(1 / 20, { x: -172, y: 0, z: 118, height: 1.15, crouching: true });
        for (const one of list) { const { pos } = one.w; one.went += Math.hypot(pos.x - one.x, pos.z - one.z); one.x = pos.x; one.z = pos.z; one.w.walk.forEach(([x, z], k) => { if (Math.hypot(pos.x - x, pos.z - z) < 0.6) one.ends[k]++; });
          if (world.solids.some(({ min, max }) => pos.x > min.x && pos.x < max.x && pos.z > min.z && pos.z < max.z && pos.y + 1 > min.y && pos.y + 0.5 < max.y)) one.in++; }
      }
      out[name] = list.map((o) => [Math.round(o.went), o.in, o.ends.every(Boolean)]);
    }
    return out;
  });
  check('every patrol walks its whole round and never through things', Object.values(walk).flat().every(([went, inside, all]) => went > 8 && inside === 0 && all), walk);
}

if (part === 'alarm') {
  await start(); await lab();
  const r = await page.evaluate(() => {
    const { walkers, drones, mission, vitals, stealth, player, camera, world } = game, out = {}, V = camera.position.constructor;
    // Found: red eye, bolts, then the alarm and two scouts
    mission.score.spotted = 0;
    let w = one({ walk: [[-86, 100]], look: -Math.PI / 2 }); put(-104, 100); let least = 200, bar = 0, down = 0, calls = 0; const fail = mission.on.failed; mission.on.failed = () => {};
    go(6, {}, () => { least = Math.min(least, vitals.shield + vitals.health); vitals.health = Math.max(50, vitals.health); if (stealth.bar) bar++; });
    out.found = [w.state, least < 200, bar > 60, mission.score.spotted, drones.list.length]; go(5, {}, () => { vitals.health = 100; });
    out.alarm = [drones.list.length, drones.list.every((d) => d.armed)];
    // Break it in time: no scouts
    w = one({ walk: [[-86, 100]], look: -Math.PI / 2 }); put(-104, 100); go(4, {}, () => { vitals.health = 100; }); const hot = w.state; w.break(); go(9); out.saved = [hot, drones.list.length, stealth.bar];
    // Out of sight for a while: it searches, then goes back to its round.
    w = one({ walk: [[-86, 100], [-82, 100]], wait: 2, look: -Math.PI / 2 }); put(-104, 100); go(4, {}, () => { vitals.health = 100; }); put(-172, 118, true); const moods = []; go(60, {}, () => { if (moods.at(-1) !== w.state) moods.push(w.state); }); out.forgets = moods.join();
    // It comes closer when it can not see her well, and stays out of her face.
    // ---------- Marking ----------
    drones.clear(); w = one({ walk: [[-86, 100]], look: Math.PI / 2 }); put(-110, 100, true); const aim = (off = 0) => { player.placeCamera(0, { up: 0, side: 0 }); const e = camera.position; player.turn = Math.atan2(e.x - w.center.x, e.z - w.center.z) + off; player.tilt = Math.atan2(w.center.y - e.y, Math.hypot(e.x - w.center.x, e.z - w.center.z)); };
    aim(0.4); go(0.1, { mark: true }); const missed = w.marked; aim(); go(0.1, { mark: true }); out.marked = [missed, w.marked, stealth.signs(camera.position).map((s) => s.kind + s.label).join()];
    w.marked = false; put(-114, 110, true); w.pos.set(-104, 0, 104); w.settle(); player.placeCamera(0, { up: 0, side: 0 }); out.hidden = walkers.clear(camera.position, w.center);
    // ---------- Lookouts ---------- Bullets close by wake one up in the end.
    robotsClear(); mission.sendPatrols(['lookouts']); const far = walkers.list[0]; put(86, -8); go(20); out.lookout = [far.state]; let n = 0; while (far.state !== 'hunt' && n < 20) { n++; stealth.impact(far.center); go(0.2); } out.lookout.push(n, far.dead);
    // Awake, they shoot back, and one that falls wakes the others. That does not cost the star.
    robotsClear(); mission.sendPatrols(['lookouts']); mission.score.spotted = 0; put(86, -8); vitals.refill(); walkers.list[1].break(); let took = false, shots = 0; const fire = walkers.on.fire; walkers.on.fire = (...a) => { shots++; fire(...a); }; go(14, {}, () => { took ||= vitals.shield < 100; vitals.health = 100; }); walkers.on.fire = fire; out.snipers = [walkers.list.every((x) => x.state === 'hunt'), shots, took, mission.score.spotted, stealth.bar]; vitals.refill(); game.bolts.clear();
    // Wren keeps moving below the tower: some bolts still find her. Before, almost all of them hit the mountain.
    robotsClear(); mission.loud = true; put(-75, -76); walkers.add({ climbs: [-57, -84], walk: [[-66, -89]] }); walkers.add({ climbs: [-104, -92], walk: [[-93, -96]] }); { let fired = 0, hits = 0, t = 0; const { hit } = vitals, f = walkers.on.fire; vitals.hit = () => { hits++; }; walkers.on.fire = (...a) => { fired++; f(...a); }; for (; t < 14; t += 0.9) go(0.9, { moveX: Math.round(t / 0.9) % 2 ? 1 : -1 }); vitals.hit = hit; walkers.on.fire = f; out.moving = [fired, hits]; }
    // One that is after the tower hits the tower, until Wren shoots it
    robotsClear(); put(-75, -64); { const { friendHit } = mission; let tower = 0; mission.friendHit = () => { tower++; }; const c = walkers.add({ climbs: [-104, -92], walk: [[-93, -96]], prey: 'beacon' }); go(12); c.takeHit('body', c.center, 1); out.prey = [tower, c.prey]; mission.friendHit = friendHit; }
    // ---------- Climbers ---------- They come up over the edge and shoot.
    robotsClear(); mission.loud = true; mission.score.spotted = 0; put(-80, -90); const def = mission.data.steps.find((s) => s.waves).waves.flatMap((v) => v.climbers || []); for (const d of def) walkers.add(d); const low = walkers.list.map((c) => c.pos.y - world.groundAt(...c.walk[0]));
    let hurt = false; go(12, {}, () => { hurt ||= vitals.shield < 100; vitals.health = 100; }); out.climb = [Math.max(...low) < -4, walkers.list.every((c) => c.climb === 0 && Math.abs(c.pos.y - world.groundAt(c.pos.x, c.pos.z)) < 0.3), hurt, mission.score.spotted];
    walkers.switchOff(); go(1); const still_ = walkers.list.map((c) => c.pos.x); vitals.refill(); game.bolts.clear(); go(3); out.off = walkers.list.every((c, i) => c.state === 'off' && Math.abs(c.pos.x - still_[i]) < 0.01) && vitals.shield === 100 && walkers.alive === 0;
    function robotsClear() { game.robots.clear(); stealth.clear(); }
    return out;
  });
  check('a walker that finds Wren shoots, and the bar counts down', r.found[0] === 'hunt' && r.found[1] && r.found[2] && r.found[3] === 1 && r.found[4] === 0, r.found);
  check('then two armed scouts come', r.alarm[0] === 2 && r.alarm[1], r.alarm);
  check('breaking it in time stops the alarm', r.saved[0] === 'hunt' && r.saved[1] === 0 && !r.saved[2], r.saved);
  check('it loses Wren, searches and goes back', r.forgets === 'hunt,search,patrol', r.forgets);
  check('Y marks only the walker she looks at', !r.marked[0] && r.marked[1] && /^mark\d+ m$/.test(r.marked[2]), r.marked);
  check('lookouts wake up after a few close misses', r.lookout[0] === 'patrol' && r.lookout[1] >= 3 && r.lookout[1] <= 5 && !r.lookout[2], r.lookout);
  check('awake lookouts shoot back, without costing the star', r.snipers[0] && r.snipers[1] >= 4 && r.snipers[2] && r.snipers[3] === 0 && !r.snipers[4], r.snipers);
  check('walkers also hit a Wren who keeps moving', r.moving[0] > 8 && r.moving[1] / r.moving[0] > 0.2 && r.moving[1] / r.moving[0] < 0.85, r.moving);
  check('some climbers shoot the tower, until they are hit', r.prey[0] >= 6 && r.prey[1] === null, r.prey);
  check('climbers come over the edge, fight, and do not cost the star', r.climb[0] && r.climb[1] && r.climb[2] && r.climb[3] === 0, r.climb);
  check('switched off, they stand still and stop shooting', r.off, r);
  // The signs on screen: an eye that fills up, then a red one
  await page.evaluate(() => { game.mission.view = () => ({ key: 1, task: 'Test', bars: [], hint: '', markers: game.stealth.signs(game.camera.position) }); const w = one({ walk: [[-86, 100]], look: -Math.PI / 2 }); put(-99, 100, true); w.aware = 0.6; w.change('look'); w.update = () => {}; game.player.placeCamera(0, { up: 0, side: 0 }); game.player.turn = -Math.PI / 2; game.player.tilt = 0.05; delete game.graphics.draw; game.input.device = 'pad'; game.input.playing = true; });
  await frames(5); await shot('s8-sign');
  const sign = await page.evaluate(() => { const m = [...document.querySelectorAll('.marker')].find((e) => !e.hidden); return m && [m.dataset.kind, getComputedStyle(m).getPropertyValue('--fill'), getComputedStyle(m.firstChild).maskImage.slice(0, 9)]; });
  check('a yellow eye shows how much it noticed', sign?.[0] === 'look' && sign[1] === '60%' && sign[2] === 'url("data', sign);
}

if (part === 'longbow') {
  await page.evaluate(() => { game.startRange(); }); await frames(3);
  const r = await page.evaluate(() => {
    const { arms, targets, player, casings, camera } = game, out = {}, { weapon } = arms.list.longbow, V = camera.position.constructor;
    game.input.playing = false; game.graphics.draw = () => {}; player.crouching = true; game.wind.update = () => {}; game.wind.x = game.wind.z = game.wind.speed = 0;
    const go = (s, act = {}, each) => { for (let i = 0; i < s * 60; i++) { game.tick(1 / 60, { ...still, scope: true, holdBreath: true, ...act }); player.placeCamera(0, weapon.offset); each?.(); } };
    arms.take('longbow'); go(2); out.start = [arms.held, weapon.ammo, weapon.zero];
    const heard = []; const was = game.sound.handle; game.sound.handle = (step, gun) => { heard.push(step); was.call(game.sound, step, gun); };
    // One shot at the farthest plate, with the zero on its distance
    const plate = targets.list.reduce((a, b) => (b.distance > a.distance ? b : a)); weapon.zero = plate.distance; weapon.breath = 1; go(0.4);
    const aim = () => { player.placeCamera(0, { up: 0, side: 0 }); const e = camera.position, c = plate.center; player.turn = Math.atan2(e.x - c.x, e.z - c.z) + weapon.offset.side; player.tilt = Math.atan2(c.y - e.y, Math.hypot(e.x - c.x, e.z - c.z)) - weapon.offset.up; player.placeCamera(0, weapon.offset); };
    let hit = 0; const on = game.bullets.onHit; game.bullets.onHit = (h) => { if (h.target === plate) hit++; on(h); };
    aim(); go(1 / 60, { fire: true }); let busy = 0; go(4, {}, () => { if (weapon.job) busy += 1 / 60; }); out.shot = [plate.distance, hit, weapon.ammo, +busy.toFixed(1)]; out.shells = casings.list.filter((c) => c.mesh.visible && c.round === 'lance').length;
    aim(); go(1 / 60, { fire: true }); go(2.2); aim(); go(1 / 60, { fire: true }); go(2.2); out.empty = weapon.ammo; go(1 / 60, { fire: true }); let t = 0; go(6, {}, () => { if (weapon.job) t += 1 / 60; }); out.full = [weapon.ammo, +t.toFixed(1)]; out.steps = [...new Set(heard)].length;
    game.sound.handle = was; return out;
  });
  check('the Longbow is on the range with three rounds', r.start.join() === 'longbow,3,200', r.start);
  check('it hits the farthest plate, and the bolt takes a while', r.shot[1] === 1 && r.shot[2] === 2 && r.shot[3] >= 1.6 && r.shells === 1, r);
  check('empty, it reloads by itself, slowly', r.empty === 0 && r.full[0] === 3 && r.full[1] > 5 && r.steps === 8, r);
  await page.evaluate(() => { document.body.dataset.x = 1; game.ui.show(null); });
  const b = await page.evaluate(() => { game.benchPage.open('longbow'); const slots = game.progress.setup('longbow'); const out = { slots: Object.keys(slots).join(), price: document.getElementById('bench-price').textContent }; game.benchPage.change('metal', 1); game.benchPage.close(); return out; });
  check('it is on the workbench, and says where to find it', b.slots === 'wrap,wood,metal' && b.price === 'Found in Mission 3', b);
}

if (part === 'mission') {
  await start();
  const r = await page.evaluate(async () => {
    const { walkers } = game, out = {}, own = () => [game.mission.step.task, walkers.list.filter((w) => !w.dead).length];
    const before = game.progress.data.points;
    // Dying at the relay brings all of its walkers back.
    out.first = play({ skill: 0.95, seconds: 400, until: () => game.mission.step?.task === 'Hack the relay' }); out.relay = own();
    walkers.list[0].break(); game.mission.fail('Test'); document.getElementById('btn-retry').click(); out.again = [...own(), game.arms.carried.join()];
    out.gun = play({ skill: 0.95, seconds: 300, seed: 5, until: () => game.mission.step?.task === 'Drop the lookouts' }); out.ledge = [...own(), game.arms.carried.join(), game.arms.swap?.to || game.arms.held, game.score];
    for (let tries = 0; tries < 6; tries++) { out.end = play({ skill: 0.95, seconds: 500, seed: 7 + tries * 5 }); if (document.getElementById('end-stamp').textContent === 'Complete' || game.input.playing) break; document.getElementById('btn-retry').click(); }
    out.stamp = document.getElementById('end-stamp').textContent; out.points = game.progress.data.points - before; out.tally = document.getElementById('end-tally').innerText; out.saved = game.progress.mission('quiet-climb'); out.off = walkers.list.every((w) => w.state === 'off');
    return out;
  });
  await frames(3); await shot('s8-end');
  check('it can be played up to the relay', r.first.screen === null || r.relay[0] === 'Hack the relay', r.first);
  check('trying again brings the walkers back', r.relay[1] >= 3 && r.again[1] === 4, [r.relay, r.again]);
  check('the case holds the Longbow', r.ledge[0] === 'Drop the lookouts' && r.ledge[2] === 'surveyor,carbine,longbow' && r.ledge[3] === 'longbow', r.ledge);
  check('the mission can be finished', r.stamp === 'Complete' && r.saved.done, r.end);
  check('walkers give points', r.points > 250 && /walkers/i.test(r.tally), [r.points, r.tally]);
  check('at the end every walker is switched off', r.off, r.off);
  console.log('      ', JSON.stringify(r.end.score));
  // The star: only when nobody saw her before the tower woke up
  const star = await page.evaluate(() => { const { mission } = game; mission.score.spotted = 0; const yes = mission.result().star; mission.score.spotted = 1; return [yes, mission.result().star]; });
  check('the bonus star needs a quiet climb', star[0] && !star[1], star);
}

if (part === 'coming-back') {
  const buttons = await page.evaluate(() => ({ ...game.buttons.map }));
  check('old button choices stay, and marking gets a free button', buttons.aim === 3 && buttons.mark === 6 || buttons.aim === 3 && ![3, 9].includes(buttons.mark) && new Set(Object.values(buttons)).size === Object.keys(buttons).length, buttons);
  await start();
  // Save at the ledge, close the game, and go on from the menu.
  await page.evaluate(() => { const { mission } = game; mission.index = mission.data.steps.findIndex((s) => s.walkers) - 3; mission.objective = 1; game.arms.carried.push('longbow'); mission.next(); });
  await page.reload(); await page.waitForFunction(() => window.gameReady && game.drones.loaded); await addPlayer(); await tap(0); await frames(3);
  await page.click('#btn-continue'); await page.waitForFunction(() => game.mission && game.world.name === 'mountain', null, { timeout: 30000 }); await frames(4); await shot('s8-back');
  const r = await page.evaluate(() => { game.input.playing = true; for (let i = 0; i < 200; i++) game.tick(1 / 60, { ...still }); const { mission, arms, walkers, player, world } = game; const solid = world.solids.some((b) => b.min.y < -900); return { at: [Math.round(player.pos.x), Math.round(player.pos.z)], guns: arms.carried.join(), far: walkers.list.filter((w) => w.far).length, gate: solid, objective: mission.objective }; });
  check('Continue goes on at the ledge, with the gun, the lookouts and an open gate', r.at.join() === '86,-8' && r.guns === 'surveyor,carbine,longbow' && r.far === 3 && r.gate && r.objective === 1, r);
  await page.evaluate(() => { game.startMission(game.missions[1]); }); await page.waitForFunction(() => game.world.name === 'canyon', null, { timeout: 30000 }); await frames(3);
  check('the other missions have no walkers and a loud rifle', await page.evaluate(() => game.walkers.list.length === 0 && !game.mission.data.quiet));
}

await finish();
