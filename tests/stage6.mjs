// Automatic checks for the new guns, ranks and music: node tests/stage6.mjs PART [folder for screenshots]
// PART is carbine, scatter, hands or ranks. The parts are independent, so they can run at the same time.
import { part, page, check, frames, tap, axes, state, shot, openGame, enterRange, finish } from './harness.mjs';
import { addPlayer } from './player.mjs';

const text = (id) => page.textContent('#' + id);
const gun = () => page.evaluate(() => { const w = game.weapon; return { held: game.arms.held, ammo: w.ammo, heat: w.heat, job: w.job?.kind, move: w.job?.move, aiming: w.aiming, scoped: w.scoped,
  rounds: document.querySelectorAll('#hud-ammo svg').length, scouts: game.drones.list.filter((d) => d.trainee).length }; });
// Takes out a gun on the practice range by pressing RB.
const take = async (presses) => { for (let i = 0; i < presses; i++) { await tap(5); await page.waitForTimeout(800); } };

await openGame();
await addPlayer();

// Runs a weapon in small steps, without the controller. Returns every step the hands took, with the ammo.
await page.evaluate(() => {
  window.quiet = { ...still, trigger: false };
  window.calm = { speed: { x: 0, z: 0 }, onGround: true, crouching: false, turn: 0, tilt: 0 };
  window.run = (id, ammo, actions, seconds, each = () => {}) => {
    const w = game.arms.list[id].weapon, log = [], real = w.on.step, fired = [], fire = w.on.fire;
    Object.assign(w, { ammo, job: null, heat: 0, rested: 9 });
    w.on.step = (step) => log.push(step + ':' + w.ammo);
    w.on.fire = () => fired.push(t);
    let t = 0;
    for (; t < seconds; t += 1 / 60) { w.update(1 / 60, { ...quiet, ...actions(t) }, calm); each(w, t); }
    w.on.step = real; w.on.fire = fire;
    return { log: log.join(' '), fired: fired.length, ammo: w.ammo, job: w.job?.kind, heat: w.heat };
  };
});

if (part === 'carbine') {
  await enterRange(); await take(2); let g = await gun();
  check('RB twice takes out the Pulse carbine', g.held === 'carbine' && g.rounds === 30 && await page.isVisible('#hud-heat'), g);
  await page.waitForFunction(() => game.drones.list.filter((d) => d.trainee).length === 3, null, { timeout: 30000 });
  check('three scouts fly in for practice, unarmed', await page.evaluate(() => game.drones.list.every((d) => !d.armed)));
  await page.evaluate(() => press(7, 1)); await page.waitForTimeout(1500); g = await gun(); await shot('s6-carbine');
  check('holding the trigger keeps firing', g.ammo <= 27, g);
  await page.evaluate(() => press(7, 0)); await frames(3); const left = (await gun()).ammo; await page.waitForTimeout(500);
  check('letting go stops it', (await gun()).ammo === left);

  const w = await page.evaluate(() => ({
    second: run('carbine', 30, (t) => ({ trigger: t < 1 }), 1),
    long: run('carbine', 30, () => ({ trigger: true }), 3),
    bursts: run('carbine', 30, (t) => ({ trigger: t % 1 < 0.5 }), 5),
    rest: run('carbine', 30, (t) => ({ trigger: t < 1 }), 4),
    reload: run('carbine', 5, (t) => ({ reload: t === 0 }), 3), empty: run('carbine', 0, (t) => ({ reload: t === 0 }), 4),
    rifle: run('surveyor', 5, () => ({ trigger: true }), 1),
  }));
  check('about ten shots a second', w.second.fired >= 9 && w.second.fired <= 12, w.second);
  check('firing too long overheats it, and it has to cool', w.long.log.includes('ventOpen') && w.long.fired < 30 && w.long.fired > 16, w.long);
  check('short bursts never overheat', !w.bursts.log.includes('vent') && w.bursts.fired > 20, w.bursts);
  check('it cools down by itself', w.rest.heat === 0, w.rest);
  check('its reload goes in order', w.reload.log === 'magOut:5 pouch:5 magIn:30 magTap:30', w.reload);
  check('an empty one needs its handle pulled', w.empty.log === 'magOut:0 pouch:0 magIn:0 magTap:0 chargeBack:0 chargeFront:30', w.empty);
  check('holding the trigger does nothing for the rifle', w.rifle.fired === 0, w.rifle);

  // Real hits
  const hits = await page.evaluate(() => {
    const { drones } = game, { data } = game.arms.list.carbine.weapon;
    const count = (area) => { const d = drones.add({ from: [150, 20, 12], around: [150, 14, 12], roam: [5, 2, 5] }); let n = 1; while (!d.takeHit(area, d.center.clone(), data.power)) n++; return n; };
    return [count('body'), count('sensor')];
  });
  check('five hits on the body, or two on the eye', hits.join() === '5,2', hits);

  // A slightly late, shaky hand must still be able to break a flying scout quickly.
  const fight = await page.evaluate(() => {
    const { player, arms, drones, camera, aimHelp } = game, w = arms.list.carbine.weapon, real = Math.random, times = [];
    game.input.playing = false; arms.held = 'carbine';
    for (let seed = 1; seed <= 9; seed++) {
      let s = seed * 7919, t = 0; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      drones.clear(); Object.assign(w, { ammo: 30, heat: 0, job: null }); player.place(45, 0.4, 12, -Math.PI / 2);
      const d = drones.add({ from: [95, 14, 12], around: [95, 12, 12], roam: [8, 3, 14] }), past = []; Object.assign(d, { trainee: true, arrived: true, wait: 0.2 });
      for (; t < 15 && !d.dead; t += 1 / 60) {
        past.push(d.center.clone());
        const at = past[Math.max(0, past.length - 11)], e = camera.position, a = { ...quiet, scope: true, trigger: w.heat < 0.92 };
        let side = Math.atan2(e.x - at.x, e.z - at.z) + Math.sin(t * 3.1 + seed) * 0.012 - player.turn; side = Math.atan2(Math.sin(side), Math.cos(side));
        a.turnRate = -side * 9; a.tiltRate = -(Math.atan2(at.y - e.y, Math.hypot(at.x - e.x, at.z - e.z)) + Math.sin(t * 2.3) * 0.007 - player.tilt) * 9;
        player.placeCamera(0, w.offset); aimHelp.apply(a, player, camera.position, w.data.aimHelp); game.tick(1 / 60, a);
      }
      times.push(+t.toFixed(1));
    }
    Math.random = real; drones.clear(); game.input.playing = true;
    // The help slows the stick on a robot, does nothing without one, and never turns by itself.
    const act = () => ({ ...quiet, scope: true, turnRate: 1, tiltRate: 0 }), d = drones.add({ from: [95, 12, 12], around: [95, 12, 12], roam: [1, 1, 1] }), eye = camera.position.clone().set(45, 12, 12), out = {};
    const look = (turn) => { const a = act(); aimHelp.last = null; aimHelp.apply(a, { turn, tilt: 0 }, eye, w.data.aimHelp); return [a.turnRate, a.turnBy]; };
    out.on = look(-Math.PI / 2); out.off = look(-Math.PI / 2 + 0.3); drones.clear();
    return { times, ...out };
  });
  check('a shaky hand breaks a scout within a few seconds', fight.times.sort((a, b) => a - b)[4] < 2.5 && fight.times[8] < 8, fight);
  check('aim help only slows the stick near a robot', fight.on[0] < 0.7 && fight.on[1] === 0 && fight.off[0] === 1, fight);
  await tap(4); await page.waitForTimeout(800); await tap(4); await page.waitForTimeout(800); g = await gun();
  check('LB goes back, and the practice scouts leave', g.held === 'surveyor' && g.scouts === 0 && await page.isHidden('#hud-heat'), g);

  // Missions only give the guns that belong to them.
  await page.evaluate(() => game.startMission(game.missions[0]));
  const seen = await page.evaluate(() => Array.from({ length: 4 }, () => { game.arms.next(); for (let i = 0; i < 60; i++) game.arms.update(1 / 60, quiet, calm); return game.arms.held; }));
  check('mission 1 has only the rifle and the Spark', seen.join() === 'spark,surveyor,spark,surveyor', seen);
}

if (part === 'scatter') {
  await enterRange(); await tap(4); await page.waitForTimeout(800); await tap(4); await page.waitForTimeout(800); let g = await gun();
  check('LB twice takes out the Scatter blaster', g.held === 'scatter' && g.rounds === 6, g);
  await tap(7); await page.waitForTimeout(900); g = await gun(); await shot('s6-scatter');
  check('one shot, eight pellets, one red shell', g.ammo === 5 && await page.evaluate(() => game.casings.list.filter((c) => c.mesh.visible && c.round === 'scatter').length === 1), g);
  const w = await page.evaluate(() => {
    const out = {
      shot: run('scatter', 6, (t) => ({ fire: t === 0 }), 1), held: run('scatter', 6, () => ({ trigger: true }), 2),
      reload: run('scatter', 3, (t) => ({ reload: t === 0 }), 3), empty: run('scatter', 0, (t) => ({ reload: t === 0 }), 5),
      stop: run('scatter', 2, (t) => ({ reload: t === 0, fire: Math.abs(t - 0.9) < 0.005 }), 3),
    };
    // Damage close by and far away, and misses that count once for each shot
    const { drones, bullets, camera, wind } = game, V = camera.position.constructor, misses = [], { onMiss, onRobotHit } = bullets;
    wind.update = () => { wind.x = wind.z = wind.speed = 0; };
    bullets.onMiss = () => misses.push(1); bullets.onRobotHit = () => {};
    const at = (far) => { let broken = 0; for (let i = 0; i < 20; i++) {
      drones.clear(); bullets.clear();
      const from = new V(60, 60, 12), d = drones.add({ from: [60 + far, 40, 12], around: [60 + far, 40, 12], roam: [1, 1, 1] }); d.model.position.set(60 + far, 60, 12); d.sensor.set(60 + far, 60, 13);
      bullets.fire(from, new V(1, 0, 0), game.arms.list.scatter.weapon.data, d);
      for (let n = 0; n < 120; n++) bullets.step(1 / 120, wind);
      if (d.dead) broken++; } return broken; };
    out.near = at(12); out.middle = at(30); out.far = at(70); misses.length = 0;
    drones.clear(); bullets.fire(new V(60, 60, 12), new V(0, 1, 0), game.arms.list.scatter.weapon.data, null);
    for (let n = 0; n < 120; n++) bullets.step(1 / 120, wind);
    out.misses = misses.length; out.live = bullets.live.length;
    Object.assign(bullets, { onMiss, onRobotHit }); return out;
  });
  check('it has to be pumped', w.shot.log === 'pumpBack:5 pumpFront:5' && w.held.fired === 0, w);
  check('shells go in one by one', w.reload.log === 'shellIn:4 shellIn:5 shellIn:6' && w.reload.job === undefined, w.reload);
  check('an empty one gets pumped at the end', w.empty.log === 'shellIn:1 shellIn:2 shellIn:3 shellIn:4 shellIn:5 shellIn:6 pumpBack:6 pumpFront:6', w.empty);
  check('pulling the trigger stops the loading', w.stop.ammo === 3 || w.stop.ammo === 4, w.stop);
  check('deadly up close, weak far away', w.near === 20 && w.middle < 20 && w.far === 0, w);
  check('eight pellets that hit nothing are one miss', w.misses === 1 && w.live === 0, w);
}

if (part === 'hands') {
  // Every move of every gun starts and ends where the next one takes over, and nothing jumps.
  const all = await page.evaluate(() => {
    const out = {};
    for (const [id, { weapon, model }] of Object.entries(game.arms.list)) {
      model.low = 0; Object.assign(weapon, { raise: 0, job: null, heat: 0 }); game.arms.held = id;
      const look = () => { model.spring.still(); model.back = 0; model.update(0, weapon, calm); return [model.left, model.right, model.gun].flatMap((o) => [...o.position.toArray(), ...o.quaternion.toArray()]); };
      const off = (a, b) => { let most = 0; for (let i = 0; i < a.length; i += 7) { for (let k = 0; k < 3; k++) most = Math.max(most, Math.abs(a[i + k] - b[i + k])); most = Math.max(most, 1 - Math.abs(a[i + 3] * b[i + 3] + a[i + 4] * b[i + 4] + a[i + 5] * b[i + 5] + a[i + 6] * b[i + 6])); } return most; };
      const home = look();
      for (const [name, start] of [['reload', 1], ['empty', 0], ['shot', 0], ['vent', 0]]) {
        if (name === 'vent' && !weapon.data.moves.vent || weapon.data.charge && name !== 'shot') continue;   // the Arc launcher loads itself
        Object.assign(weapon, { ammo: name === 'shot' ? 5 : start, job: null, heat: 0 });
        const quietStep = weapon.on.step, quietFire = weapon.on.fire; weapon.on.step = weapon.on.fire = () => {};
        if (name === 'vent') weapon.start('vent', 'vent'); else weapon.update(1 / 60, { ...quiet, [name === 'shot' ? 'fire' : 'reload']: true }, calm);
        const part = model.magazine || model.cell || model.pack || model.pump || model.gun, spot = () => (part.visible ? part.position.clone() : null);
        let last = home, jump = 0, when = 0, t = 0, before = spot(), leap = 0;
        for (; t < 8; t += 1 / 60) { const now = look(), d = off(now, last); if (d > jump) { jump = d; when = t; } last = now;
          const at = spot(); if (at && before) leap = Math.max(leap, at.distanceTo(before)); before = at; if (!weapon.job) break; weapon.update(1 / 60, quiet, calm); }
        weapon.on.step = quietStep; weapon.on.fire = quietFire;
        out[`${id} ${name}`] = { jump: +jump.toFixed(4), leap: +leap.toFixed(4), when: +when.toFixed(2), end: +off(look(), home).toFixed(5), seconds: +t.toFixed(2) };
      }
    }
    return out;
  });
  for (const [name, r] of Object.entries(all)) check(`${name}: smooth, and ends at rest`, r.jump < 0.075 && r.leap < 0.075 && r.end < 0.001, r);
  // Real hands: every way to hold something is known, and every fingertip is close to what it holds.
  const hands = await page.evaluate(async () => {
    const { GRIPS } = await import('./data/grips.js'), out = { ready: true, unknown: [], far: [] }, V = game.camera.position.constructor;
    for (const [id, { weapon, model }] of Object.entries(game.arms.list)) {
      out.ready &&= model.left.ready && model.right.ready;
      out.unknown.push(...Object.keys(model.tips).filter((name) => !GRIPS[name]), ...[model.leftHome, model.rightHome].map((p) => p.hold).filter((name) => !model.tips[name]));
      Object.assign(weapon, { job: null, raise: 0 }); model.low = 0; model.spring.still(); model.update(0, weapon, calm); model.holder.updateMatrixWorld(true);
      for (const hand of [model.left, model.right]) hand.joints.forEach((finger, f) => { const tip = hand.worldToLocal(finger.at(-1).bone.getWorldPosition(new V())); if (f && tip.length() > 0.125) out.far.push(`${id} ${f} ${tip.length().toFixed(3)}`); });
    }
    return out;
  });
  check('the hands are there, and every finger holds on', hands.ready && !hands.unknown.length && !hands.far.length, hands);
  // A push makes a gun move, then it comes to rest by itself.
  const spring = await page.evaluate(() => { const { model, weapon } = game.arms.list.surveyor; weapon.job = null; model.low = 0; model.spring.still(); model.step('magIn'); let most = 0;
    for (let i = 0; i < 90; i++) { model.update(1 / 60, weapon, calm); most = Math.max(most, Math.abs(model.spring.at[1])); } return { most, end: Math.max(...model.spring.at.map(Math.abs)) }; });
  check('a click gives the gun a push that settles', spring.most > 0.005 && spring.most < 0.05 && spring.end < 0.0005, spring);
  // Every step in the data has a sound.
  await page.mouse.click(900, 300); await page.waitForTimeout(700);
  const silent = await page.evaluate(async () => { const { WEAPONS } = await import('./data/weapons.js'); const { sound } = game; if (!sound.ready) return ['no sound']; await sound.foley.ready;
    const steps = new Set(Object.entries(WEAPONS).flatMap(([id, w]) => Object.values(w.moves).flatMap((m) => Object.keys(m.steps).map((s) => `${id}-${s}`))).concat('any-swap')); sound.pulse(0.5); sound.boom(); sound.steam(); sound.tick(); sound.casing('scatter');
    return [...steps].filter((s) => { const [gun, step] = s.split('-'); sound.handle(step, gun); const made = sound.foley[s.replace('longbow', 'surveyor')]; return made?.length !== 2 || !made.every((b) => { const top = Math.max(...b.getChannelData(0)); return top > 0.05 && top < 0.95; }); }); });
  check('every hand step of every gun has two recordings, never too loud', silent.length === 0, silent);
}

if (part === 'ranks') {
  await tap(0);
  for (let i = 0; i < 3; i++) await tap(13);
  const fits = (id) => page.evaluate(async (id) => { await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {})));   // stamps are big while they fall
    const box = document.getElementById(id); return box.scrollHeight <= box.clientHeight && [...box.querySelectorAll('.paper, .plate')].every((p) => { const r = p.getBoundingClientRect(); return p.hidden || (r.right <= innerWidth && r.bottom <= innerHeight + 1); }); }, id);
  check('the menu says how far the next rank is', (await page.textContent('#screen-menu .rank small')) === '400 points to Spotter' && await fits('screen-menu'));
  await shot('s6-menu');
  await page.evaluate(() => { document.getElementById('btn-continue').hidden = false; });
  check('the menu also fits with Continue on it', await fits('screen-menu')); await shot('s6-menu7');
  await tap(0); let s = await state();
  check('the menu opens the rank page', s.screen === 'rank' && await fits('screen-rank'), s);
  await page.waitForTimeout(300); await shot('s6-rank');
  check('it shows six ranks and what they unlock', (await page.locator('#rank-steps li').count()) === 6 && (await page.locator('#rank-steps .now b').textContent()) === 'Rookie' && (await page.locator('#rank-steps li:nth-child(2) i').count()) >= 4);
  await tap(1); s = await state();
  check('B goes back to the menu', s.screen === 'menu' && s.focus === 'btn-rank', s);

  // Practice gives points and says so once.
  await page.evaluate(() => { game.startRange(); game.bullets.onHit({ target: game.targets.list[0], point: game.targets.list[0].center.clone(), distance: 50, first: true }); game.tick(1 / 60, still); });
  check('the first points explain themselves', (await text('hint')).includes('Points raise your rank'), await text('hint'));
  await page.evaluate(() => { for (let i = 0; i < 480; i++) game.tick(1 / 60, still); });
  check('then the normal hints go on', !(await text('hint')).includes('Points'));

  // The result page adds up.
  const end = await page.evaluate(() => { game.settings.set('level', 'hard'); game.startMission(game.missions[0], 'hard'); game.mission.on.done({ star: true, scouts: 19, eyes: 12, accuracy: 100, time: 330, longest: 312, shots: 40, misses: 0 });
    return { points: game.progress.data.points, rows: [...document.querySelectorAll('#end-points div')].map((d) => d.textContent), rank: document.getElementById('end-rank').textContent }; });
  await page.waitForTimeout(800); await shot('s6-end');
  check('the result page shows where the points come from', end.rows.join('|') === 'Finished+250|Bonus star+150|19 scouts+190|12 eye shots+60|Accuracy+100|Hard× 1.6|Points+1200' && end.points === 1205, end);
  check('a new rank is announced', end.rank.startsWith('New rank: Marksman!') && await fits('screen-end'), end);
  await page.evaluate(() => { document.getElementById('btn-end-bench').click(); }); await frames(3);
  await page.evaluate(() => { for (let i = 0; i < 9 && game.benchPage.weapon !== 'carbine'; i++) game.benchPage.change('weapon', 1); });
  check('the bench says where the new gun is found', (await text('bench-name')) === 'Pulse carbine' && (await text('bench-price')) === 'Found in Mission 2');
  await page.evaluate(() => { game.benchPage.change('wood', 1); game.benchPage.change('wood', 1); }); await page.waitForTimeout(500); await shot('s6-bench');
  check('a locked look says how many points are missing', (await text('bench-price')) === 'Sharpshooter, 795 points to go', await text('bench-price'));

  // Music: each tune plays, changes at once, and stops with the game.
  await page.mouse.click(1000, 200); await page.waitForTimeout(500);
  const music = await page.evaluate(async () => {
    const { music, settings, sound } = game, wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), out = { first: settings.get('menuTune') };
    for (const tune of ['watch', 'gear', 'sky']) { settings.set('menuTune', tune); const band = music.band; await wait(900); out[tune] = music.on && music.bar >= 1 && band !== null && music.next > sound.ctx.currentTime; }
    out.top = music.gain.gain.value; out.level = music.gain.gain.value > 0.03; return out;
  });
  check('Gear up is the normal tune, and quiet', music.first === 'gear' && music.top < 0.15, music);
  check('all three tunes play', Object.values(music).every(Boolean), music);
}

if (part === 'ranks') {
  // What he picks at the workbench is still there after closing the game, on every gun.
  const picked = await page.evaluate(() => { document.getElementById('btn-bench')?.click(); const out = {};
    for (const id of Object.keys(game.arms.list)) { while (game.benchPage.weapon !== id) game.benchPage.change('weapon', 1); game.benchPage.change('metal', 1); if (id === 'surveyor') game.benchPage.change('wrap', 1); out[id] = game.benchPage.showing.metal.id; }
    return out; });
  await openGame();
  const kept = await page.evaluate(() => ({ metal: Object.fromEntries(Object.keys(game.arms.list).map((id) => [id, game.arms.setups[id].metal.id])), wrap: game.arms.setups.surveyor.wrap.id, points: game.progress.data.points }));
  check('looks picked at the bench are still on all four guns the next day', JSON.stringify(kept.metal) === JSON.stringify(picked) && kept.wrap === 'none' && kept.points === 1205, { picked, kept });
}

await finish();
