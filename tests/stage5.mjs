// Automatic checks for stage 5 (saving, menus, workbench, sidearm): node tests/stage5.mjs PART [folder for screenshots]
// PART is saving, damaged, bench, sidearm or buttons. The parts are independent, so they can run at the same time.
import { part, page, check, frames, tap, axes, state, shot, openGame, enterRange, goDown, finish } from './harness.mjs';
import { addPlayer } from './player.mjs';

const text = (id) => page.textContent('#' + id);
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('longshot.progress')));
// Closes the page and opens it again, like the next day.
const comeBack = async () => { await openGame(); await addPlayer(); await tap(0); };
const clear = async (data) => { await page.evaluate((d) => localStorage.setItem('longshot.progress', d), typeof data === 'string' ? data : JSON.stringify(data)); };

await openGame();
await addPlayer();

if (part === 'saving') {
  await tap(0); let s = await state();
  check('a new player has nothing to continue', s.focus === 'btn-new' && await page.isHidden('#btn-continue'), s);
  await tap(0); check('a new game starts right away', (await state()).screen === 'brief');
  await tap(13); await tap(14); await tap(12); await tap(0); await frames(3);
  await page.evaluate(() => play({ skill: 0.8, until: () => game.mission.objective === 1 && game.mission.step?.scouts }));
  const before = await page.evaluate(() => ({ index: game.mission.saved.index, score: game.mission.saved.score, level: game.mission.game.level }));
  check('the mission has reached a later checkpoint', before.index > 5 && before.score.shots > 0, before);

  await page.evaluate(() => game.settings.set('level', 'hard'));
  await comeBack(); s = await state();
  check('Continue is offered first after closing the page', s.focus === 'btn-continue', s);
  await tap(0); await frames(3);
  const now = await page.evaluate(() => ({ index: game.mission.saved.index, score: game.mission.saved.score, level: game.mission.game.level, playing: game.input.playing }));
  check('Continue goes to the same checkpoint, score and level', now.playing && now.index === before.index && now.level === before.level && now.level === 'easy' && JSON.stringify(now.score) === JSON.stringify(before.score), { now, before });

  await page.evaluate(() => { game.settings.set('level', 'easy'); game.startMission(game.missions[0]); play({ skill: 1, seed: 9 }); }); await frames(5);
  await page.waitForTimeout(700); await shot('s5-end');
  check('finishing shows the points and stars', (await state()).screen === 'end' && /Points\+\d+/.test(await text('end-points')) && (await page.locator('#end-stars .won').count()) === 2, await text('end-points'));
  const won = await saved();
  check('points, stars and time are saved', won.points > 200 && won.missions['first-light'].done && won.missions['first-light'].star && !won.missions['first-light'].hard && won.checkpoint === null, won);

  await comeBack(); await tap(0); s = await state();
  check('with no checkpoint, Continue opens the missions', s.screen === 'missions' && s.focus === 'mission-1', s);
  await shot('s5-missions');
  check('progress survives closing the page', JSON.stringify(await saved()) === JSON.stringify(won) && (await page.locator('#missions-stars .won').count()) === 2);
  check('finishing Mission 1 opens Mission 2', await page.evaluate(() => { const b = document.getElementById('mission-2'); return b.textContent.includes('Lifeline') && !b.classList.contains('locked'); }));
  await goDown('mission-5'); await tap(0);
  check('a mission that is not open does nothing', (await state()).screen === 'missions' && (await text('missions-note')).length > 10, await text('missions-note'));

  await tap(1); await tap(13); await tap(0); s = await state();
  check('New game asks first, with the safe answer chosen', s.screen === 'new' && s.focus === 'btn-new-no', s);
  await shot('s5-new'); await tap(0);
  check('keeping it loses nothing', (await state()).screen === 'menu' && JSON.stringify(await saved()) === JSON.stringify(won));
  await tap(0); await tap(13); await tap(0); const gone = await saved();
  check('erasing starts fresh', (await state()).screen === 'brief' && gone.points === 0 && Object.keys(gone.missions).length === 0, gone);
}

if (part === 'damaged') {
  // Practice plates give points once
  const plates = await page.evaluate(() => { const p = game.progress; return [p.hitPlate(800), p.hitPlate(800), p.hitPlate(50), p.data.points]; });
  check('each plate gives points once', plates.join() === '80,0,5,85', plates);

  // Rank steps
  const ranks = await page.evaluate(async () => { const { rankAt } = await import('./data/ranks.js'); return [0, 399, 400, 5999, 6000, 99999].map(rankAt); });
  check('ranks start at the right points', ranks.join() === '0,0,1,4,5,5', ranks);

  // Damaged saves must never stop the game
  for (const bad of ['{{{', 'null', '[]', '"x"', '{"points":"many","missions":[1],"plates":{},"owned":[5,"a.b","surveyor.scope.none"],"fitted":{"surveyor":7}}',
    '{"points":-5,"missions":{"first-light":7},"fitted":{"surveyor":{"scope":"long","wrap":"ghost"}},"checkpoint":{"mission":"first-light","level":"easy","steps":1,"saved":{"index":99}}}']) {
    await clear(bad);
    const p = await page.evaluate(async () => { const { Progress } = await import('./js/progress.js'), p = new Progress(); return { points: p.data.points, stars: p.stars, rank: p.rankView.name, scope: p.setup('surveyor').scope.id, spot: p.data.checkpoint }; });
    check('a damaged save is cleaned up: ' + bad.slice(0, 24), p.points === 0 && p.stars === 0 && p.rank === 'Rookie' && p.scope === 'field' && !p.spot, p);
  }
  await comeBack();                                    // the last and worst one, for real
  check('the game starts with a damaged save', (await state()).screen === 'menu' && await page.evaluate(() => game.weapon.data.zooms.length === 4));
}

if (part === 'bench') {
  await clear({ points: 1300, missions: { 'first-light': { done: true, star: true, hard: false, time: 300, accuracy: 90 } }, plates: [], owned: [], fitted: {}, checkpoint: null });
  await comeBack();
  for (const button of [13, 13, 13, 0]) await tap(button);
  let s = await state();
  check('the menu opens the workbench', s.screen === 'bench' && s.focus === 'bench-weapon', s);
  const row = () => page.evaluate(() => ({ zooms: game.arms.rifle.weapon.data.zooms.at(-1), stars: game.progress.stars, name: document.getElementById('bench-name').textContent, fitted: !document.getElementById('bench-stamp').hidden,
    scope: game.progress.setup('surveyor').scope.id, wood: game.progress.setup('surveyor').wood.id, seen: Object.entries(game.rifle.scopes).filter(([, g]) => g.visible).map(([k]) => k).join() }));
  const turn = () => page.evaluate(() => game.bench.turn), first = await turn();
  await axes([0, 0, 1, 0]); await page.waitForTimeout(300); await axes([0, 0, 0, 0]);
  check('the right stick turns the gun', (await turn()) > first + 0.2);

  await tap(13); await tap(15); await tap(15); let r = await row();
  check('looking at a scope shows it before buying', r.name === 'Long glass' && r.seen === 'long' && r.scope === 'field' && !r.fitted, r);
  check('bars show better and worse', (await page.locator('#bench-stats .more').evaluateAll((els) => els.filter((e) => e.offsetWidth > 2).length)) === 1 && (await page.locator('#bench-stats .less').count()) === 3);
  await page.waitForTimeout(700); await shot('s5-scope');
  await tap(13); await tap(12); r = await row();
  check('leaving a slot puts back what was fitted', r.seen === 'field' && r.zooms === 18, r);
  await tap(15); await tap(0); r = await row();
  check('buying costs stars and fits it', r.scope === 'quick' && r.fitted && r.stars === 1 && r.zooms === 8, r);
  await tap(15); await tap(0); r = await row();
  check('too few stars buys nothing', r.scope === 'quick' && r.stars === 1 && !r.fitted, r);
  await tap(14); await tap(14); await tap(0); await tap(15); await tap(0); r = await row();
  check('swapping back is free', r.scope === 'quick' && r.stars === 1, r);

  await tap(13); await tap(15); await tap(15); await page.waitForTimeout(700); await shot('s5-reticle');
  await tap(13); await tap(13); await tap(15); r = await row();
  check('looks unlocked by rank go on and are saved without another button', r.wood === 'birch' && r.stars === 1 && (await saved()).fitted.surveyor.wood === 'birch', r);
  check('it says that it is saved', (await text('bench-stamp')) === 'Saved' && await page.isVisible('#bench-stamp'));
  await tap(15); await tap(0); r = await row();
  check('a locked look says so', (await text('bench-stamp')) === 'Locked' && await page.isVisible('#bench-stamp'));
  check('looks need the right rank', r.wood === 'birch' && r.name === 'Cherry' && (await text('bench-price')).includes('Sharpshooter'), [r, await text('bench-price')]);
  await page.waitForTimeout(500); await shot('s5-wood');

  // Try something that is not bought, then come back
  for (const button of [12, 12, 12, 15]) await tap(button);
  await page.evaluate(() => document.getElementById('btn-bench-try').click()); await frames(4);
  let t = await page.evaluate(() => ({ playing: game.input.playing, zooms: game.weapon.data.zooms.at(-1), hands: game.rifle.hands.every((h) => h.visible), home: game.rifle.gun.parent === game.rifle.holder }));
  check('a gun can be tried before buying', t.playing && t.zooms === 28 && t.hands && t.home, t);
  await tap(9); await tap(12); await tap(0); await frames(3); r = await row();
  check('quitting returns to the bench, without the unpaid scope', (await state()).screen === 'bench' && r.scope === 'quick' && r.seen === 'quick' && r.zooms === 8, r);
  await tap(1);
  check('B leaves the bench', (await state()).screen === 'menu' && await page.evaluate(() => game.rifle.gun.parent === game.rifle.holder));

  await comeBack(); r = await row();
  check('the gun is the same after closing the page', r.scope === 'quick' && r.wood === 'birch' && r.zooms === 8 && r.stars === 1, r);

  // Every choice in the data can be shown, and every scope is a trade.
  const all = await page.evaluate(async () => {
    const { SLOTS } = await import('./data/mods.js'), { WEAPONS } = await import('./data/weapons.js'), wrong = [];
    for (const [weapon, slots] of Object.entries(SLOTS)) for (const slot of slots) {
      if (slot.mods[0].stars || slot.mods[0].rank) wrong.push('first choice is not free: ' + slot.id);
      if (new Set(slot.mods.map((m) => m.id)).size !== slot.mods.length) wrong.push('same id twice: ' + slot.id);
      for (const mod of slot.mods) {
        game.arms.show(weapon, { ...game.progress.setup(weapon), [slot.id]: mod });
        for (const key of Object.keys(mod.change || {})) if (!(key in WEAPONS[weapon])) wrong.push(mod.id + ' changes ' + key);
      }
    }
    game.arms.fitAll(); return wrong;
  });
  check('all mods are written correctly', all.length === 0, all);
}

if (part === 'sidearm') {
  await enterRange();
  const gun = () => page.evaluate(() => ({ held: game.arms.held, busy: !!game.arms.swap, ammo: game.weapon.ammo, cells: document.querySelectorAll('#hud-ammo svg').length, aiming: game.weapon.aiming, scoped: game.weapon.scoped,
    seen: Object.entries(game.arms.list).filter(([, g]) => g.model.holder.visible).map(([k]) => k).join() }));
  await tap(5); await page.waitForTimeout(900); let g = await gun();
  check('RB takes out the Spark', g.held === 'spark' && g.seen === 'spark' && g.cells === 10 && !g.busy, g);
  await shot('s5-spark');
  await page.evaluate(() => press(6, 1)); await page.waitForTimeout(700); g = await gun();
  check('it aims with its sights, not a scope', g.aiming && !g.scoped && await page.isHidden('#scope') && await page.isHidden('#aim-dot'), g);
  await tap(7); await page.waitForTimeout(400); await tap(7); await frames(3); g = await gun();
  check('each pull fires once, without a bolt', g.ammo === 8, g);
  await shot('s5-spark-aim');
  await page.evaluate(() => press(6, 0)); await tap(4); await page.waitForTimeout(900); g = await gun();
  check('LB goes back to the rifle', g.held === 'surveyor' && g.seen === 'surveyor' && g.ammo === 5 && g.cells === 5, g);

  const w = await page.evaluate(() => {
    const out = {}, { arms, drones } = game, { weapon, model } = arms.list.spark, still2 = { speed: { x: 0, z: 0 }, onGround: true, crouching: false };
    // Scouts need six body hits or two in the eye
    const count = (area) => { const d = drones.add({ from: [150, 20, 12], around: [150, 14, 12], roam: [5, 2, 5] }); let n = 1; while (!d.takeHit(area, d.center.clone(), weapon.data.power)) n++; return n; };
    out.body = count('body'); out.eye = count('sensor'); drones.clear();
    // The sights point where the shot goes, at the distance it is set for
    weapon.data.aimSpreadMils = 0;
    // The reload starts and ends at rest, and nothing jumps
    arms.held = 'spark'; model.low = 0; weapon.raise = 0;
    const m = weapon.data.moves.reload, look = (time) => { weapon.job = time === null ? null : { kind: 'reload', move: 'reload', time, total: m.time, steps: m.steps, done: new Set(Object.keys(m.steps)) }; model.back = 0; model.update(0, weapon, still2);
      return [model.left.position, model.right.position, model.gun.position].flatMap((v) => v.toArray()); };
    const home = look(null), off = (a, b) => Math.max(...a.map((n, i) => Math.abs(n - b[i])));
    out.ends = [off(look(0), home), off(look(m.time), home)];
    out.jump = 0; let last = look(0); for (let t = 0; t < m.time; t += 1 / 60) { const now = look(t); out.jump = Math.max(out.jump, off(now, last)); last = now; }
    // A reload only counts once the new battery is in
    weapon.job = null; weapon.ammo = 0; arms.carried = ['surveyor', 'spark']; const none = { zoomBy: 0, dialBy: 0 };
    weapon.update(1 / 60, { ...none, reload: true }, still2);
    for (let i = 0; i < 40; i++) weapon.update(1 / 60, none, still2);
    out.half = weapon.ammo; arms.next(); out.dropped = weapon.job === null;
    for (let i = 0; i < 60; i++) arms.update(1 / 60, none, still2);
    out.after = [arms.held, weapon.ammo];
    return out;
  });
  check('it is weaker than the rifle', w.body === 6 && w.eye === 2, w);
  check('the reload starts and ends at rest', w.ends.every((n) => n < 0.001) && w.jump < 0.12, w);
  check('switching guns stops an unfinished reload', w.half === 0 && w.dropped && w.after.join() === 'surveyor,0', w);

  // Hits a plate for real, at the distance its sights are set for
  await page.evaluate(() => { const { arms, player, targets, wind } = game; arms.held = 'spark'; arms.swap = null; const weapon = arms.weapon; weapon.data.swayMils = 0; weapon.data.aimSpreadMils = 0; weapon.ammo = 10; weapon.job = null;
    wind.update = () => { wind.x = wind.z = wind.speed = 0; };
    const c = targets.list.find((t) => t.distance === 50).center, y = player.pos.y + player.eye;
    player.turn = Math.atan2(player.pos.x - c.x, player.pos.z - c.z); player.tilt = Math.atan2(c.y - y, Math.hypot(c.x - player.pos.x, c.z - player.pos.z)); press(6, 1); });
  await page.waitForTimeout(700); await tap(7);
  await page.waitForFunction(() => game.bullets.live.length === 0, null, { timeout: 15000 }); await frames(2);
  check('it hits the 50 m plate, for points', (await text('toast')).startsWith('Hit at 50 m  +5'), await text('toast'));
  await page.evaluate(() => { press(6, 0); game.arms.reset(200, 1); });
  g = await page.evaluate(() => [game.arms.held, game.weapon.zero, game.weapon.zoomStep, game.arms.list.spark.weapon.ammo]);
  check('a checkpoint gives back the rifle and full ammo', g.join() === 'surveyor,200,1,10', g);
}

if (part === 'buttons') {
  const map = () => page.evaluate(() => game.buttons.map);
  for (const button of [0, 13, 13, 13, 13, 0]) await tap(button);
  check('settings open from the menu', (await state()).screen === 'settings');
  const fits = await page.evaluate(() => { const box = document.getElementById('screen-settings'); return box.scrollHeight <= box.clientHeight; });
  check('settings fit on the screen', fits); await shot('s5-settings');
  check('music, effects and voices each have a slider', await page.evaluate(() => ['music', 'volume', 'voice'].every((k) => document.getElementById('set-' + k)?.type === 'range')));
  await tap(12); await tap(14); await tap(14); let s = await state();
  check('left and right move along the bottom row', s.focus === 'btn-set-controls', s);
  await tap(0); s = await state();
  check('controls open from settings', s.screen === 'controls', s);

  for (let i = 0; i < 4; i++) await tap(13);           // Fire
  await tap(0); await page.waitForTimeout(150); await shot('s5-press');
  check('it asks for a button', (await text('controls-rows')).includes('Press one'));
  await tap(1); let m = await map();
  check('B can be given to Fire, and Crouch gets RT', m.fire === 1 && m.crouch === 7 && (await state()).screen === 'controls', m);
  await tap(0); await tap(9); m = await map();
  check('Menu cancels, because it must always pause', m.fire === 1 && !(await text('controls-rows')).includes('Press one'), m);
  await tap(1); s = await state();
  check('B goes back to settings', s.screen === 'settings' && s.focus === 'btn-set-controls', s);

  await openGame(); await page.evaluate(() => plug()); await frames(); await enterRange();
  await page.evaluate(() => { game.weapon.job = null; }); await tap(1);
  check('the new button is remembered and fires', await page.evaluate(() => game.weapon.ammo) === 4);
  await tap(7); check('the traded button crouches', (await state()).crouch); await tap(7);
  await page.evaluate(() => press(6, 1)); await page.waitForTimeout(700);
  await page.evaluate(() => { game.tick(0, { ...{ zoomBy: 0, dialBy: 0 } }); });
  await page.evaluate(async () => { const { writeHint } = await import('./js/hints.js'); writeHint(document.getElementById('hint'), '[RT] Fire [L] Breath', (n) => game.buttons.rename(n)); });
  check('hints use the new name', (await text('hint')).startsWith('B Fire L'), await text('hint'));
  await page.evaluate(() => press(6, 0));

  await tap(9); await tap(13); await tap(0); await tap(13); await tap(0); m = await map();
  check('buttons can be reset', m.fire === 7 && m.crouch === 1, m);
  await tap(1); check('B goes back to the pause menu', (await state()).screen === 'pause');
  await page.evaluate(() => localStorage.setItem('longshot.buttons', '{"fire":9,"aim":9}')); await openGame(); m = await map();
  check('damaged buttons are repaired', m.fire === 7 && m.aim === 6, m);

  // Sound: each kind has its own volume, and menus play music.
  await page.mouse.click(900, 300); await page.waitForTimeout(700);
  const sound = await page.evaluate(async () => {
    const { sound, music, settings } = game, wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), out = { ready: sound.ready, menu: music.on };
    out.playing = music.next > sound.ctx.currentTime;
    settings.set('volume', 0); await wait(400); out.effects = sound.master.gain.value < 0.01; out.stillMusic = music.gain.gain.value > 0.03;
    settings.set('music', 0); await wait(800); out.off = music.gain.gain.value < 0.01;
    settings.set('music', 0.5); game.startRange(); await wait(1200); out.game = !music.on && music.gain.gain.value < 0.01;
    return out;
  });
  check('music plays in menus and has its own slider', Object.values(sound).every(Boolean), sound);
}

await finish();
