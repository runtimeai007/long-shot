// Checks for stage 7: Rust Canyon, the convoy, rollers, the bridge and Mission 2.
// node tests/stage7.mjs PART SHOTS, with PART: place, robots, mission, coming-back
import { part, page, check, frames, tap, state, shot, openGame, enterRange, finish } from './harness.mjs';
import { addPlayer } from './player.mjs';

await openGame();
await addPlayer();
const start = (level = 'normal') => page.evaluate(async (level) => { game.settings.set('level', level); await game.startMission(game.missions[1]); }, level);

if (part === 'place') {
  await start(); await frames(4); await shot('s7-start');
  check('Mission 2 starts in the canyon', await page.evaluate(() => game.world.name === 'canyon' && game.input.playing && game.mission.data.id === 'lifeline'));
  const r = await page.evaluate(() => {
    const { world, player, graphics: g } = game, out = {}, info = g.renderer.info;
    game.mission.update = () => {};
    const count = () => { info.autoReset = false; info.reset(); g.draw(); const made = info.render.triangles, calls = info.render.calls; info.autoReset = true; return { made, calls }; };
    // The most work: the view from the cliff, along the canyon, with the convoy
    out.costs = [[42, 52.2, 110, -20], [-46, 52.2, -133, -36], [-117, -24, -60, -30]].map(([x, z, tx, tz]) => {
      world.convoy.place(x > 0 ? 110 : -113);
      player.place(x, world.groundAt(x, z), z, Math.atan2(x - tx, z - tz)); player.placeCamera(0, { up: 0, side: 0 });
      return count();
    });
    // Walk the whole way, right along the edge: nothing may stop Wren, and she can not fall off.
    const walk = (path, x, z, side = 0) => {
      player.place(x, world.groundAt(x, z), z, 0); let t = 0, lowest = 99;
      for (const [gx, gz] of path) for (; t < 200 && Math.hypot(player.pos.x - gx, player.pos.z - gz) > 2.5; t += 1 / 60) {
        player.turn = Math.atan2(player.pos.x - gx, player.pos.z - gz) + side;
        player.step({ ...still, moveY: -1, sprint: true, moveX: Math.hypot(player.speed.x, player.speed.z) < 0.5 ? 0.8 : 0 }, 1 / 60);
        lowest = Math.min(lowest, player.pos.y - world.groundAt(player.pos.x, player.pos.z));
      }
      return { t: Math.round(t), lowest, end: { ...player.pos } };
    };
    out.edge = walk([[42, 51.3], [-46, 51.3], [-112, 6], [-121, -23.5]], 163, 51.3);
    // Pushing into the cliff edge for a while
    player.place(20, world.groundAt(20, 52), 52, 0);
    for (let i = 0; i < 600; i++) player.step({ ...still, moveY: -1, sprint: true, jump: i % 50 === 0 }, 1 / 60);
    out.kept = player.pos.z > 50.9 && Math.abs(player.pos.y - world.groundAt(player.pos.x, player.pos.z)) < 1.6;
    return out;
  });
  check('less than 300,000 triangles are drawn', r.costs.every((c) => c.made < 300000 && c.calls < 320), r.costs);
  console.log('      cost:', JSON.stringify(r.costs));
  check('Wren can run along the edge to the winch', r.edge.t < 90 && r.edge.lowest > -0.5, r.edge);
  check('she can not fall off the ledge', r.kept, r);
  // Back to the outpost
  await page.evaluate(() => { game.startMission(game.missions[0]); }); await frames(4); await shot('s7-outpost');
  check('Mission 1 is back at the outpost', await page.evaluate(() => game.world.name === 'outpost' && game.world.scene.children.includes(game.world.stage)));
}

if (part === 'robots') {
  await start();
  const r = await page.evaluate(() => {
    const { world, player, vitals, robots, rollers, drones, mission } = game, out = {}, go = (s, each) => { for (let i = 0; i < s * 60; i++) { mission.update = () => {}; game.tick(1 / 60, { ...still }); each?.(); } };
    world.reset({ convoy: 0 }); player.place(42, world.groundAt(42, 52.2), 52.2, 0);
    // A roller runs along the road, on the ground, and explodes at the convoy.
    const one = rollers.add({ from: [150] }); let off = 0, away = 0, beeps = 0;
    const beep = game.sound.beep; game.sound.beep = () => beeps++;
    go(20, () => { if (!one.dead) { off = Math.max(off, Math.abs(one.center.y - world.groundAt(one.center.x, one.center.z) - one.data.radius)); } });
    game.sound.beep = beep;
    out.reached = [one.dead, mission.health, robots.alive, beeps > 10]; out.off = off;
    // One hit, and the ones beside it go too, but not the one far away.
    const [a, b, c] = [100, 104, 160].map((x) => rollers.add({ from: [x] })); a.takeHit('body', a.center, 1); go(0.5);
    out.chain = [a.dead, b.dead, c.dead]; rollers.clear();
    const weak = rollers.add({ from: [100] }); { const { power } = game.arms.list.carbine.weapon.data; out.carbine = [weak.takeHit('body', weak.center, power), weak.takeHit('body', weak.center, power)]; }
    // One that hunts Wren
    player.place(-113, world.groundAt(-113, 8), 8, 0); vitals.refill();
    const hunter = rollers.add({ from: [-60], prey: 'wren' }); let least = 200; go(12, () => { least = Math.min(least, vitals.shield + vitals.health); }); out.wren = [hunter.dead, least < 160];
    vitals.refill();
    // Bullets find rollers, locks and scouts
    const V = game.camera.position.constructor, far = (p) => p.clone().add(new V(0, 3, 40)), hit = (t) => { const from = far(t.center); return robots.hit(from, t.center.clone().multiplyScalar(2).sub(from))?.target === t; };
    const target = rollers.add({ from: [60] }); out.found = [hit(target), world.locks.every((lock) => hit(lock))]; rollers.clear();
    // The big one takes many hits
    const big = rollers.add({ from: [300], big: true }); let n = 0; while (!big.takeHit('body', big.center, 1) && n < 60) n++; out.big = n;
    robots.clear();
    // Every flight path stays out of the walls and above the ground, with the convoy where it is then.
    let inside = 0, low = 99, place = 420; const bad = [];
    for (const [index, step] of game.missions[1].steps.entries()) {
      if (step.set) place = step.set.convoy;
      const defs = [...(step.scouts || []), ...(step.ambush || []), ...(step.waves || []).flatMap((w) => w.scouts || [])];
      const spots = step.arrive === 170 ? [380, 280, 180] : step.arrive === 41 ? [150, 45] : [place];
      for (const def of defs) for (const x of def.with ? spots : spots.slice(0, 1)) {
        world.convoy.place(x);
        const d = drones.add({ ...def, armed: false });
        for (let i = 0; i < 60 * 25; i++) {
          drones.update(1 / 60, () => new V(0, 2, -16));
          const p = d.center, over = p.y - world.groundAt(p.x, p.z);
          if (over < low) low = over;
          const hits = over < 1 || world.solids.some((b) => p.x > b.min.x - 1 && p.x < b.max.x + 1 && p.y > b.min.y - 1 && p.y < b.max.y + 1 && p.z > b.min.z - 1 && p.z < b.max.z + 1);
          if (hits) { inside++; if (bad.length < 6 && bad.at(-1)?.around !== def.around) bad.push({ index, around: def.around, convoy: x, at: [p.x | 0, p.y | 0, p.z | 0] }); }
        }
        drones.clear();
      }
    }
    Object.assign(out, { inside, low, bad });
    // Scouts keep their place beside the convoy while it drives.
    world.convoy.place(300); world.convoy.drive(200, 6);
    const guard = drones.add({ with: 'convoy', from: [30, 30, -30], around: [0, 14, -18], roam: [2, 1, 2] });
    for (let i = 0; i < 60 * 12; i++) { world.move(1 / 60); drones.update(1 / 60, () => new V(0, 2, -16)); }
    out.follows = Math.abs(guard.center.x - world.convoy.middle.x); drones.clear();
    return out;
  });
  check('a roller follows the ground and explodes at the convoy', r.reached[0] && r.reached[1] < 100 && r.reached[1] > 80 && r.reached[2] === 0 && r.reached[3] && r.off < 1.2, r);
  check('one blast sets off its neighbors', r.chain.join() === 'true,true,false', r);
  check('two carbine hits stop a roller', r.carbine.join() === 'false,true', r);
  check('a roller can hunt Wren', r.wren.join() === 'true,true', r);
  check('bullets find rollers and all four locks', r.found.join() === 'true,true', r);
  check('the big one takes many hits', r.big > 6 && r.big < 20, r);
  check('no scout flies through the ground or a wall', r.inside === 0, r);
  check('scouts fly along with the convoy', r.follows < 8, r);
  // The new pistol shot
  const s = await page.evaluate(async () => { game.sound.start(); await game.sound.foley.ready; const v = game.sound.foley['spark-fire']; return v.map((b) => [b.duration, Math.max(...b.getChannelData(0))]); });
  check('the pistol has three recorded shots', s.length === 3 && s.every(([long, loud]) => long > 0.5 && loud > 0.4), s);
}

if (part === 'mission') {
  await start();
  const r = await page.evaluate(() => {
    const out = { tries: 0, time: 0 };
    let run;
    do { run = play({ skill: 0.95, speed: 1.1, seed: 3 + out.tries * 7, seconds: 700 }); out.time += run.t; out.stamp = document.getElementById('end-stamp').textContent; out.tries++;
      if (out.stamp !== 'Complete') document.getElementById('btn-retry').click(); } while (out.stamp !== 'Complete' && out.tries < 3);
    return { ...out, screen: game.ui.screen, score: run.score, bridge: game.world.convoy.x, robots: game.robots.alive, guns: game.arms.carried, rows: [...document.querySelectorAll('#end-points div')].map((d) => d.textContent) };
  });
  console.log('      good player on normal:', JSON.stringify(r));
  check('a good player can finish Mission 2', r.stamp === 'Complete' && r.screen === 'end' && r.robots === 0, r);
  check('the convoy is across', r.bridge < -190, r);
  check('the carbine is found on the way', r.guns.join() === 'surveyor,spark,carbine', r);
  check('rollers give points', r.rows.some((row) => /rollers/.test(row)), r);
  await frames(5); await page.waitForTimeout(700); await shot('s7-end');
  await page.evaluate(() => { document.getElementById('btn-end-bench')?.click(); }); await frames(3);
}

if (part === 'coming-back') {
  await page.evaluate(() => { game.settings.set('level', 'normal'); }); await start();
  // Play up to the rollers, then let them win.
  const lost = await page.evaluate(() => {
    play({ skill: 1, speed: 1, seed: 5, until: () => game.mission.step?.task === 'Stop the rollers' });
    const at = game.mission.index; const run = play({ idle: true, seconds: 200 });
    return { at, stamp: document.getElementById('end-stamp').textContent, screen: run.screen, health: run.beacon };
  });
  check('the mission is lost when the convoy is stopped', lost.stamp === 'Failed' && lost.screen === 'end' && lost.health === 0, lost);
  await frames(3); await shot('s7-lost');
  await tap(0); await frames(3);
  const back = await page.evaluate(() => ({ playing: game.input.playing, x: game.world.convoy.x, health: game.mission.health, rollers: game.rollers.alive, guns: game.arms.carried.join() }));
  check('Try again goes back to the last checkpoint', back.playing && back.x > 150 && back.x < 170 && back.health === 100 && back.guns === 'surveyor,spark,carbine', back);
  // Close the page, and go on another day
  await page.reload(); await page.waitForFunction(() => window.gameReady && game.rifle.loaded && game.drones.loaded); await frames(3);
  await page.evaluate(() => { plug(); }); await frames();
  await tap(0); await tap(0);
  await page.waitForFunction(() => game.mission, null, { timeout: 25000 }).catch(() => {}); await frames(4);
  const later = await page.evaluate(() => ({ name: game.world.name, mission: game.mission?.data.id, x: game.world.convoy?.x, guns: game.arms.carried.join(), playing: game.input.playing }));
  check('Continue goes on in the canyon on another day', later.name === 'canyon' && later.mission === 'lifeline' && later.x > 150 && later.guns === 'surveyor,spark,carbine' && later.playing, later);
  await page.evaluate(() => { game.input.playing = false; }); 
  await addPlayer();
  await page.evaluate(() => { game.startMission(game.missions[0]); });
  check('and Mission 1 still starts after that', await page.evaluate(() => game.world.name === 'outpost' && game.mission.data.id === 'first-light' && game.arms.carried.join() === 'surveyor,spark'));
}

await finish();
