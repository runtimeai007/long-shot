// Checks for step 3 of The Leap: the factory, the lamps and cameras, night vision, the Shield unit, the Arc launcher and Mission 5.
// node tests/stage12.mjs PART SHOTS, with PART: place, dark, arc, shields, robots, ride, mission, coming-back
import { part, page, check, frames, shot, tap, goDown, openGame, finish } from './harness.mjs';
import { addPlayer } from './player.mjs';

await openGame();
await addPlayer();
const start = (level = 'normal') => page.evaluate(async (level) => { game.settings.set('level', level); await game.startMission(game.missions[4]); }, level);
// Starts Mission 5 again at checkpoint n: 0 hill, 1 hall, 2 Arc launcher, 3 dark hall, 4 Pip's box, 5 platform, 6 lift, 7 roof, 8 its corner, 9 edge
const jump = (n) => page.evaluate((n) => {
  const m = game.mission, index = m.data.steps.map((s, i) => (s.checkpoint ? i : -1)).filter((i) => i >= 0)[n], guns = n > 1 ? ['surveyor', 'carbine', 'arc'] : ['surveyor', 'carbine'];
  game.radio.clear(); game.arms.carried = guns;
  m.saved = { index, at: m.data.steps[index].at, guns: [...guns], objective: 0, score: { ...m.score }, zero: 100, zoomStep: 0 };
  m.restart();
  return index;
}, n);
const lab = () => page.evaluate(() => {
  game.graphics.draw = () => {};
  window.go = (s, actions = {}, each) => { for (let i = 0; i < s * 60 && game.input.playing; i++) { game.tick(1 / 60, { ...still, ...(typeof actions === 'function' ? actions() : actions) }); if (each?.()) break; } };
  window.put = (x, y, z, turn = 0, tilt = 0) => { game.player.place(x, y, z, turn); game.player.tilt = tilt; };
  // Looks straight at a point
  window.aimAt = (p) => { const e = game.camera.position; game.player.placeCamera(0, game.arms.weapon.offset); game.player.turn = Math.atan2(e.x - p.x, e.z - p.z) + game.arms.weapon.offset.side; game.player.tilt = Math.atan2(p.y - e.y, Math.hypot(p.x - e.x, p.z - e.z)) - game.arms.weapon.offset.up; };
  window.calm = () => game.walkers.list.forEach((w) => { w.dead = true; });
});

if (part === 'place') {
  await start(); await frames(4);
  check('Mission 5 starts on the hill, at night', await page.evaluate(() => game.world.name === 'factory' && game.mission.data.id === 'night-shift' && game.input.playing && game.player.pos.y > 8));
  await shot('s12-hill');
  const costs = await page.evaluate(async () => {
    const { world, graphics: g, mission, camera, input, player } = game, info = g.renderer.info, out = [];
    mission.update = () => {}; input.playing = false;
    const look = (a, b) => { player.place(a[0], a[1] - 1.7, a[2], 0); camera.position.set(...a); camera.lookAt(...b); camera.updateMatrixWorld(true); world.update(1 / 60, camera, game.wind, 720); info.autoReset = false; info.reset(); g.draw(); out.push([a.join(), info.render.triangles, info.render.calls]); info.autoReset = true; };
    look([2, 15, 116], [0, 30, -60]); look([-20, 2, 60], [0, 5, 0]); look([-36, 2, -5], [20, 3, -60]); look([38, 7, -28], [-30, 1, -60]); look([0, 6.7, -80], [0, 2, -10]); look([0, 6.7, -84], [0, 6, -200]); look([0, 8, -212], [0, 90, -212]);
    return out;
  });
  check('every view stays under 300,000 triangles', costs.every(([, t]) => t < 300000), costs);
  check('and under 220 draw calls', costs.every(([, , c]) => c < 220), costs);
  console.log('      ' + costs.map(([, t, c]) => `${Math.round(t / 1000)}k/${c}`).join('  '));
}

if (part === 'dark') {
  await start(); await lab();
  const r = await page.evaluate(() => {
    const { world: { plant }, night, walkers, mission, player, arms } = game, { lamps } = plant, out = {};
    out.left = lamps.left?.(['path', 'cameras']) ?? mission.locks(mission.step || {}).length;
    go(4); out.wants = mission.locks(mission.step).length;
    // The meter: under a lamp of the path and far from every lamp
    const lamp = lamps.lamps.find((l) => l.group === 'path');
    put(lamp.x, 0, lamp.z); game.player.settle?.(); out.bright = night.light; lamp.takeHit('out', lamp.center, 9); out.gone = night.light;
    // Night vision goes on and off
    go(0.05, { night: true }); go(0.5); out.on = night.goggles && document.getElementById('goggles').classList.contains('on');
    go(0.05, { night: true }); go(0.5); out.off = !night.goggles;
    return out;
  });
  check('it asks for the lamps and cameras by the path', r.wants >= 6 && r.wants <= 9, r);
  check('a broken lamp makes it dark', r.bright > 0.6 && r.gone < r.bright - 0.4, r);
  check('night vision goes on and off', r.on && r.off, r);
  // Walkers see her worse in the dark
  await jump(3); const seen = await page.evaluate(() => { const w = game.walkers.list.find((q) => !q.plate && !q.dead), wren = { x: w.pos.x, y: 0, z: w.pos.z, height: 1.7 }, at = (light) => { let far = 0; for (let d = 2; d < 60; d++) { const p = { ...wren, x: w.pos.x + w.facing.x * d, z: w.pos.z + w.facing.z * d, light }; const clear = w.owner.clear; w.owner.clear = () => true; if (w.sees(p, 1 / 60) > 0) far = d; w.owner.clear = clear; } return far; }; go(0.2); return [at(1), at(0)]; });
  check('they see her much later in the dark', seen[0] > 20 && seen[1] < seen[0] * 0.5, seen);
  // A camera that sees her in the light calls the alarm, once in a while
  await jump(0);
  const cam = await page.evaluate(() => {
    const { world: { plant }, mission } = game; go(1); calm(); const c = plant.lamps.cameras.find((q) => q.group === 'cameras'), lamp = plant.lamps.lamps.filter((l) => l.group === 'path').sort((p, q) => p.center.distanceTo(c.center) - q.center.distanceTo(c.center));
    let hit = null; for (const l of lamp) { if (mission.score.alarms) break; mission.over = false; put(l.x + 1, 0, l.z + 1); game.vitals.refill(); go(9, {}, () => { calm(); return mission.score.alarms > 0; }); if (mission.score.alarms) hit = [l.x, l.z]; }
    return { alarms: mission.score.alarms, hit };
  });
  check('a camera calls the alarm when it sees her in the light', cam.alarms === 1, cam);
}

if (part === 'arc') {
  await start(); await lab(); await jump(2);
  const r = await page.evaluate(() => {
    const { walkers, arms, world: { plant } } = game, out = {}; go(0.5); arms.take('arc'); go(2);
    const w = walkers.list.find((q) => q.plate); w.pos.set(8, 0, -59.6); w.turn = 0; put(8, 0, -52); go(0.1); aimAt(w.center); go(0.05, { fire: true }); go(0.4);
    Object.assign(out, { held: arms.held, left: arms.weapon.ammo, stunned: w.stunned > 0, shield: !!w.plate, health: w.dead });
    // It loads itself
    calm(); go(9.5); out.after = arms.weapon.ammo; out.reload = arms.weapon.job;
    // Cameras go blind for a while
    const cam = plant.lamps.cameras.find((c) => !c.dead);
    game.night.zap({ point: cam.center.clone(), from: null }, { reach: 5, stun: 5 }); out.blind = cam.blind > 0;
    return out;
  });
  check('the Arc launcher stuns a Shield unit and drops its shield', r.held === 'arc' && r.stunned && !r.shield && r.left === 2, r);
  check('it loads itself after a while', r.after === 3, r);
  check('cameras go blind', r.blind, r);
  check('it hangs at the workbench and on the practice range', await page.evaluate(() => !!game.arms.list.arc));
}

if (part === 'shields') {
  await start(); await lab(); await jump(2);
  const r = await page.evaluate(() => {
    const { walkers, arms } = game, out = {}; go(0.5); const w = walkers.list.find((q) => q.plate), V = w.center.constructor, cross = (from, to) => w.crossing(new V(...from), new V(...to))?.area;
    w.change('patrol'); w.turn = 0; w.settle(); w.model.updateMatrixWorld(true);
    const { x, z } = w.pos, front = w.facing.z > 0 ? 1 : -1;
    out.front = cross([x, 1.7, z + front * 8], [x, 1.5, z]); out.back = cross([x, 1.8, z - front * 8], [x, 1.8, z]); out.hits = w.hits; w.takeHit('shield', w.center, 9); out.same = w.hits === out.hits && !w.dead;
    // Behind the raised shield the eye is safe. To shoot, it lowers the shield.
    const eye = () => { w.stunned = 0; w.settle(); const e = w.eyeAt, d = w.facing; return cross([e.x + d.x * 9, e.y + d.y * 9, e.z + d.z * 9], [e.x - d.x, e.y - d.y, e.z - d.z]); }, high = () => w.plate.getWorldPosition(new V()).y;
    w.aim = 0; out.safe = eye(); const was = high(); w.aim = 0.4; out.free = eye(); for (let i = 0; i < 40; i++) { w.stunned = 5; w.update(1 / 60, { x: w.pos.x, y: 0, z: w.pos.z + 200, height: 1.8, vx: 0, vz: 0 }); } out.down = was - high(); w.aim = 0; w.turn = 0; w.settle();
    w.zap(3); w.settle(); out.open = cross([x, 1.7, z + front * 8], [x, 1.5, z]); return out;
  });
  check('bullets from the front hit the shield', r.front === 'shield' && r.same, r);
  check('its eye is free only while the shield is down', r.safe === 'shield' && r.free === 'eye' && r.down > 0.2, r);
  check('from behind it is open', r.back && r.back !== 'shield', r);
  check('without a shield it can be hit from the front', r.open && r.open !== 'shield', r);
}

if (part === 'robots') {
  await start(); await lab();
  // The way around machines and belts
  await jump(1);
  const r = await page.evaluate(() => {
    go(0.2); const { walkers } = game, bad = [];
    for (const [from, to] of [[[16.4, -47.2], [-20, -30]], [[-36, -10], [22, -58]], [[-40, -58], [36, -20]], [[30, -70], [-30, -70]]]) {
      const way = walkers.route({ x: from[0], z: from[1] }, { x: to[0], z: to[1] }), end = way.at(-1);
      if (!end || Math.hypot(end[0] - to[0], end[1] - to[1]) > 2.5) bad.push([from, to, way.length, end]);
    }
    // One robot walks all the way to a place where it can shoot
    calm(); put(-22, 0, -27); const w = walkers.add({ walk: [[16.4, -47.2]] }); w.hunts = true; w.change('hunt'); let shot = 0; game.vitals.hit = () => {};
    go(40, {}, () => { if (w.left > 0) shot++; return shot > 0; });
    return { bad, shot, at: [w.pos.x, w.pos.z] };
  });
  check('there is a way around every machine', r.bad.length === 0, r.bad);
  check('a robot behind a belt gets to her', r.shot > 0, r);
  // Belts bring robots, and a red switch stops the belt
  await jump(4);
  const b = await page.evaluate(() => {
    const { walkers, world: { plant } } = game, out = {}; game.vitals.hit = () => {}; go(3); const s = plant.lamps.switches[0]; let rider = null;
    go(20, {}, () => { rider = walkers.list.find((w) => w.belt && w.rides === 4); return !!rider; }); const x0 = rider?.pos.x; go(1); out.moves = Math.abs(rider.pos.x - x0); s.takeHit('out', s.center, 9); go(0.2); const x1 = rider.pos.x; go(1); out.stops = Math.abs(rider.pos.x - x1);
    go(90, {}, () => !game.mission.step?.copies); out.all = walkers.list.length; out.up = Math.max(...walkers.list.map((w) => w.pos.y)); out.step = game.mission.index; return out;
  });
  check('a belt brings a robot, and its red switch stops it', b.moves > 1 && b.stops < 0.1, b);
  check('robots take the stairs', b.up > 4.5, b);
  check('there are not endless robots', b.all < 14, b);
}

if (part === 'ride') {
  await start(); await lab(); await jump(5);
  const r = await page.evaluate(() => {
    const { world: { plant }, walkers, player, vitals } = game, out = { stops: [] }; const real = vitals.hit.bind(vitals); let bumps = 0; vitals.hit = () => { bumps++; };
    go(0.5); go(4, { moveY: -1 }, () => plant.riding); out.riding = plant.riding;
    // It waits at the first door until the robots there are broken and the switch is hit
    go(50, {}, () => plant.held); out.held = !!plant.held; out.locked = plant.lamps.doors[0].locked; go(25); const at = plant.along; out.waits = Math.abs(at - plant.doors[0].stop) < 0.6 && plant.speed === 0 && Math.abs(player.pos.y - 5) < 0.1; walkers.list.forEach((w) => { if (!w.dead) w.break?.(); }); calm(); go(0.5); out.unlocked = !plant.lamps.doors[0].locked;
    plant.lamps.doors[0].takeHit('out', plant.lamps.doors[0].center, 9); go(5); out.goes = plant.along > at + 2; out.bumps = bumps;
    let least = 9; go(200, {}, () => { calm(); plant.lamps.doors.forEach((d) => { if (!d.dead && !d.locked && plant.held) d.takeHit('out', d.center, 9); }); least = Math.min(least, player.pos.y); out.high = Math.max(out.high || 0, plant.along); return game.world.name === 'leap'; });
    out.top = player.pos.y; out.least = least; out.along = plant.along; vitals.hit = real; return out;
  });
  check('the platform starts when she steps on it', r.riding, r);
  check('the door stays shut until the robots are broken', r.held && r.locked && r.unlocked && r.goes, r);
  check('it really waits there, and she stays on it', r.waits, r);
  check('low bars hit her when she does not duck', r.bumps > 0, r);
  check('it brings her up to the roof and never drops her', r.top > 179 && r.least > 4.9 && r.along > 277, r);
}

if (part === 'mission') {
  await start(); await lab();
  const run = await page.evaluate(() => { let tries = 0, r; do { r = play({ skill: 0.9, speed: 1.2, seconds: 900, seed: 3 + tries * 7 }); if (r.screen !== 'end' || /Complete/.test(document.getElementById('end-stamp').textContent)) break; document.getElementById('btn-retry').click(); } while (++tries < 5); return { tries, t: r.t, screen: r.screen, score: r.score, end: document.getElementById('end-stamp').textContent, task: game.mission.step?.task }; });
  await frames(4); await shot('s12-complete');
  check('the whole mission can be finished', run.screen === 'end' && /Complete/.test(run.end), run);
  check('it is saved', await page.evaluate(() => game.progress.mission('night-shift').done));
  check('the star is for no alarm before the plans', await page.evaluate((n) => game.progress.mission('night-shift').star === (n === 0), run.score.alarms), run.score);
}

if (part === 'coming-back') {
  await start('hard'); await lab(); const bad = [];
  for (let n = 0; n < 9; n++) {
    const index = await jump(n), r = await page.evaluate(() => { const { mission, player, world, vitals } = game; go(1.5); return { index: mission.index, over: mission.over, y: player.pos.y - (world.floorAt ? world.floorAt(player.pos.x, player.pos.z, player.pos.y + 0.2) : 0), at: { ...player.pos }, health: vitals.health, guns: game.arms.carried.length }; });
    if (r.over || r.index < index || r.health < 100 || n < 5 && Math.abs(r.y) > 0.4) bad.push([n, r]);
  }
  check('every checkpoint can be started again', bad.length === 0, bad);
  // Continue after closing the game
  await jump(3); await page.evaluate(() => { const m = game.mission; m.index = m.saved.index; m.saveHere(m.step); });
  await page.reload(); await page.waitForFunction(() => window.gameReady && game.rifle.loaded && game.drones.loaded); await page.evaluate(() => plug()); await frames(); await tap(0); await goDown('btn-continue'); await tap(0);
  await page.waitForFunction(() => game.mission?.data.id === 'night-shift' && game.input.playing, null, { timeout: 40000 }); await frames(3);
  const r = await page.evaluate(() => ({ guns: game.arms.carried, dark: game.world.plant.dark, world: game.world.name }));
  check('Continue brings back the dark hall and the guns', r.world === 'factory' && r.guns.includes('arc') && r.dark, r);
  await shot('s12-continue');
}
await finish();
