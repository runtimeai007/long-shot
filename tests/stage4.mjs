// Automatic checks for stage 4 (Mission 1): node tests/stage4.mjs PART [folder for screenshots]
// PART is mission, failing, robots or screens. The parts are independent, so they can run at the same time.
import { part, page, check, frames, tap, state, shot, openGame, goDown, finish } from './harness.mjs';
import { addPlayer } from './player.mjs';

await openGame();
await addPlayer();

if (part === 'mission') {
  await tap(0); await tap(0); await shot('s4-brief');
  check('the menu opens the briefing', (await state()).screen === 'brief' && (await page.locator('#brief-goals li').count()) === 3);
  await tap(13); await tap(14);
  check('the level can be chosen with the controller', await page.evaluate(() => game.settings.get('level')) === 'easy');
  await tap(12); await tap(0); await frames(5);
  check('the mission starts at the firing line', (await state()).playing && (await state()).pos.x === 45);
  await page.waitForTimeout(500); await shot('s4-start');
  const run = await page.evaluate(() => play({ skill: 0.7 }));
  await frames(5);
  console.log('      skilled player:', JSON.stringify(run));
  check('a decent player finishes the mission', run.screen === 'end' && (await page.textContent('#end-stamp')) === 'Complete', run);
  check('missed shots cost the star', run.score.misses > 0 && !(await page.evaluate(() => document.querySelector('#end-stars li:nth-child(2)').classList.contains('won'))), run);
  await page.waitForTimeout(300); await shot('s4-end');
  await goDown('btn-again'); await tap(0); await frames(3); await tap(0); await frames(6);      // and A skips the flight
  check('play again starts over', (await state()).playing && await page.evaluate(() => game.mission.index < 5 && game.mission.score.shots === 0));
  const best = await page.evaluate(() => play({ skill: 1, seed: 9 })); await frames(5);
  console.log('      perfect player:', JSON.stringify({ ...best, log: 0 }));
  check('a perfect run earns the star', best.score.misses === 0 && await page.evaluate(() => document.querySelector('#end-stars li:nth-child(2)').classList.contains('won')), best);
  await shot('s4-star');
  const normal = await page.evaluate(() => { game.settings.set('level', 'normal'); game.startMission(game.missions[0]); return play({ skill: 0.9, seed: 3 }); }); await frames(5);
  console.log('      good player on normal:', JSON.stringify({ ...normal, log: 0 }));
  check('a good player can beat normal', normal.screen === 'end' && (await page.textContent('#end-stamp')) === 'Complete', normal);
  await goDown('btn-end-menu'); await tap(0);
  check('back to the menu', (await state()).screen === 'menu');
  await goDown('btn-missions'); await tap(0); await goDown('btn-range'); await tap(0);
  await frames(5);
  check('the practice range still works after a mission', (await state()).playing && await page.isHidden('#objective') && await page.isHidden('#vitals'));
}

if (part === 'failing') {
  await tap(0); await tap(0); await tap(0); await frames(3);
  await page.evaluate(() => play({ until: () => game.mission.step?.task === 'Drop the armed scouts' && game.drones.alive > 0 }));
  const before = await page.evaluate(() => ({ ...game.mission.saved.score, index: game.mission.saved.index }));
  const idle = await page.evaluate(() => play({ idle: true, seconds: 180 })); await frames(5);
  console.log('      standing still:', JSON.stringify(idle));
  check('standing still in the open fails', idle.screen === 'end' && (await page.textContent('#end-stamp')) === 'Failed', idle);
  check('it does not fail too quickly', idle.t > 15, idle);
  await shot('s4-failed');
  await tap(0); await frames(5);
  const back = await page.evaluate(() => ({ score: game.mission.score, index: game.mission.index, health: game.vitals.health, drones: game.drones.alive, x: game.player.pos.x, ammo: game.weapon.ammo }));
  check('try again returns to the checkpoint', (await state()).playing && back.index >= before.index && back.health === 100 && back.x === 45 && back.ammo === 5 && back.score.shots === before.shots, { back, before });

  await page.evaluate(() => play({ until: () => game.mission.step?.defend }));
  const lost = await page.evaluate(() => { Object.assign(game.vitals, { hit() {} }); return play({ idle: true, seconds: 300 }); }); await frames(5);
  console.log('      ignoring the beacon:', JSON.stringify({ t: lost.t, beacon: lost.beacon }));
  check('the beacon can be lost', lost.beacon === 0 && lost.t > 20 && (await page.textContent('#end-text')).includes('beacon'), lost);
  await tap(0); await tap(9); await frames(3);
  check('pause offers the checkpoint', await page.isVisible('#btn-checkpoint'));
  await tap(13); await tap(0); await frames(3);
  check('restart from the pause menu', (await state()).playing);
  await tap(9); for (let i = 0; i < 4; i++) await tap(13); await tap(0); await frames(3);
  check('quit to the menu', (await state()).screen === 'menu' && await page.evaluate(() => game.mission === null && game.drones.alive === 0));
}

if (part === 'robots') {
  // Every radio line has a recording of the right length that this browser can play.
  const voices = await page.evaluate(async () => {
    const { VOICES } = await import('./data/voices.js'), said = [], wrong = [];
    const look = (v) => { if (!v || typeof v !== 'object') return;
      for (const [k, x] of Object.entries(v)) if (['say', 'backupSay'].includes(k) && Array.isArray(x[0])) said.push(...x.map((l) => l[1])); else look(x); };
    look(game.missions);
    const ctx = new OfflineAudioContext(1, 1, 24000);
    for (const text of new Set(said)) {
      const v = VOICES[text];
      const sound = v && await fetch('assets/voices/' + v.file).then((r) => r.arrayBuffer()).then((d) => ctx.decodeAudioData(d)).catch(() => null);
      if (!sound || Math.abs(sound.duration - v.seconds) > 0.15) wrong.push([text, v?.seconds, sound?.duration]);
    }
    return { count: said.length, wrong };
  });
  check('every radio line has a working recording', voices.count >= 28 && voices.wrong.length === 0, voices);

  await page.evaluate(() => game.startRange()); await frames(3);
  const r = await page.evaluate(() => {
    const out = {}, { drones, bullets, bolts, vitals, player, world, camera } = game, def = { from: [150, 20, 12], around: [150, 14, 12], roam: [5, 2, 5] };
    const go = (secs) => { for (let i = 0; i < secs * 60; i++) { drones.update(1 / 60, () => new V(45, 1.4, 12)); bolts.update(1 / 60, player); } };
    let d = drones.add(def); go(3);
    const eye = new V(45, 2, 12), shoot = (at) => bullets.firstHit(eye, eye.clone().lerp(at, 1.1));
    for (let i = 0; i < 600 && d.wait < 1; i++) go(1 / 60);
    go(0.8);
    const sensor = shoot(d.sensor);
    out.sensor = [sensor?.kind, sensor?.area];
    out.broke = d.takeHit('sensor', sensor.point);
    d = drones.add(def); go(3);
    out.body = [d.takeHit('body', eye), d.takeHit('body', eye), d.takeHit('body', eye)];
    go(0.1); out.left = drones.alive; out.pieces = drones.wrecks.list[0].pieces.length;
    const before = world.stage.children.length; go(10); out.cleaned = before - world.stage.children.length; out.wrecks = drones.wrecks.list.length;

    // Every flight path in the mission stays out of the buildings and above the ground.
    let inside = 0, low = 99;
    for (const step of game.missions[0].steps) for (const def of [...(step.scouts || []), ...(step.backup || []), ...(step.ambush || []), ...(step.waves || []).flatMap((w) => w.scouts)]) {
      const one = drones.add({ ...def, armed: false });
      for (let i = 0; i < 60 * 45; i++) {
        drones.update(1 / 60, () => new V(0, 2, -16));
        const p = one.center;
        if (world.solids.some((b) => p.x > b.min.x - 1 && p.x < b.max.x + 1 && p.y > b.min.y - 1 && p.y < b.max.y + 1 && p.z > b.min.z - 1 && p.z < b.max.z + 1)) inside++;
        low = Math.min(low, p.y - world.groundAt(p.x, p.z));
      }
      drones.clear();
    }
    Object.assign(out, { inside, low });

    // Bolts: hit Wren in the open, miss her when she crouches behind the wall, and can be dodged.
    const data = { boltSpeed: 42, boltDamage: 20, objectDamage: 2 };
    const fire = (move = 0) => {
      vitals.refill(); let hits = 0; const real = vitals.hit; vitals.hit = () => hits++;
      const from = new V(130, 13, 5), chest = new V(player.pos.x, player.pos.y + player.height * 0.56, player.pos.z);
      bolts.fire(from, chest.sub(from).normalize(), data);
      for (let i = 0; i < 240; i++) { player.pos.z += move / 60; bolts.update(1 / 60, player); }
      vitals.hit = real; return hits;
    };
    player.place(47.3, 0.4, 12, 0); out.open = fire();
    player.crouching = true; out.cover = fire();
    player.crouching = false; out.dodge = fire(1.5);

    vitals.refill(); vitals.hit(150, eye); out.hurt = [vitals.shield, vitals.health];
    for (let i = 0; i < 60 * 3; i++) vitals.update(1 / 60); out.waits = vitals.shield;
    for (let i = 0; i < 60 * 4; i++) vitals.update(1 / 60); out.back = [vitals.shield, vitals.health];
    return out;
  });
  check('a sensor hit is recognized and breaks a scout', r.sensor.join() === 'robot,sensor' && r.broke, r);
  check('the body takes three hits', r.body.join() === 'false,false,true', r);
  check('a broken scout falls apart and is cleaned up', r.left === 0 && r.pieces >= 7 && r.wrecks === 0 && r.cleaned >= r.pieces, r);
  check('scouts never fly through buildings or the ground', r.inside === 0 && r.low > 4.5, r);
  check('bolts hit Wren in the open', r.open === 1, r);
  check('crouching behind the wall protects', r.cover === 0, r);
  check('walking dodges a bolt', r.dodge === 0, r);
  check('damage goes to the shield first', r.hurt.join() === '0,50', r);
  check('the shield comes back, health does not', r.waits === 0 && r.back.join() === '100,50', r);

  // Miss advice for a scout to the left: a shot 1 m to the right of it
  const text = await page.evaluate(() => new Promise((ok) => {
    const { bullets, drones } = game, d = drones.add({ from: [150, 14, -30], around: [150, 14, -30], roam: [1, 1, 1] });
    drones.update = () => {};
    const from = new V(45, 14, 12), to = d.center.clone().sub(from).normalize(), right = new V(-to.z, 0, to.x);
    const dir = d.center.clone().addScaledVector(right, 1.5).sub(from).normalize();
    game.wind.update = () => { game.wind.x = game.wind.z = 0; };
    bullets.fire(from, dir, { muzzleSpeed: 700, drag: 0 }, d);
    const start = performance.now(), look = setInterval(() => { const said = document.getElementById('toast').textContent; if (said || performance.now() - start > 15000) { clearInterval(look); ok(said); } }, 50);
  }));
  check('misses are explained for scouts too', /1\.\d m right/.test(text), text);
}

if (part === 'screens') {
  await tap(0); await shot('s4-menu'); await tap(0); await tap(0);
  await page.waitForTimeout(900);
  check('radio subtitle is shown', (await page.textContent('#subtitle')).startsWith('Juno'), await page.textContent('#subtitle'));
  await tap(9); await tap(9); await page.waitForTimeout(300);
  check('a radio line starts again after a pause', (await page.textContent('#subtitle')).includes('Good morning, moon'));      // the flight over the outpost, at the start
  await tap(0); await frames(6);                     // A skips it
  await page.evaluate(() => { game.radio.clear(); play({ until: () => game.mission.step?.task?.includes('before the alarm') }); });
  await page.evaluate(() => { play({ idle: true, seconds: 14 }); }); await frames(4); await shot('s4-scouts');
  check('signs show the scouts', (await page.locator('.marker:not([hidden])').count()) >= 2);
  // Look at a scout through the scope
  await page.evaluate(() => { press(6, 1); game.weapon.zoomStep = 2; game.weapon.zero = 150; game.weapon.data.swayMils = 0; const d = game.drones.list[0]; d.update = () => {}; d.face(game.camera.position, 1); d.model.updateMatrixWorld();
    const c = game.camera.position; game.player.turn = Math.atan2(c.x - d.center.x, c.z - d.center.z) - 0.004; game.player.tilt = Math.atan2(d.center.y - c.y, Math.hypot(d.center.x - c.x, d.center.z - c.z)) - 0.003; });
  await page.waitForTimeout(700); await shot('s4-scope');
  await page.evaluate(() => { const d = game.drones.list[0]; game.bullets.onRobotHit({ target: d, point: d.center, distance: 130, broke: d.takeHit('sensor', d.center.clone()), area: 'sensor' }); });
  await page.waitForTimeout(450); await shot('s4-burst');
  await page.evaluate(() => { press(6, 0); game.drones.breakAll(); play({ until: () => game.mission.step?.task === 'Drop the armed scouts' && game.bolts.flying > 1 }); });
  await page.evaluate(() => game.vitals.hit(60, new V(60, 5, -40))); await frames(2); await shot('s4-bolts');
  await page.evaluate(() => { game.drones.breakAll(); play({ until: () => game.mission.step?.defend && game.mission.time > 20 }); }); await frames(3); await shot('s4-defend');
  await page.evaluate(() => { play({ until: () => game.mission.step?.beam && game.mission.time > 0.9 }); game.player.place(20, 0, 6, 0.75); game.player.tilt = 0.25; }); await frames(3); await shot('s4-beam');
  await page.evaluate(() => game.settings.set('subtitles', 'large'));
  check('subtitles can be made larger', await page.evaluate(() => Math.round(parseFloat(getComputedStyle(document.getElementById('subtitle')).fontSize))) === 30);
}

await finish();
