// Automatic checks for stage 2: node tests/stage2.mjs PART [folder for screenshots]
// PART is scope, shooting or extras. The parts are independent, so they can run at the same time.
import { part, page, check, frames, tap, axes, state, shot, startWithPad, finish } from './harness.mjs';

const RT = 7, LT = 6, L3 = 10;
const press = (i, v) => page.evaluate(([i, v]) => press(i, v), [i, v]);
const gun = () => page.evaluate(() => { const w = game.weapon; return { raise: w.raise, scoped: w.scoped, zoom: w.zoom, zero: w.zero, ammo: w.ammo,
  breath: w.breath, holding: w.holding, winded: w.winded, job: w.job?.kind, fov: w.fov }; });
const text = (id) => page.textContent('#' + id);
// Points Wren at a target, or a bit off it, with sway and wind switched off.
const aim = (distance, up = 0, right = 0) => page.evaluate(([distance, up, right]) => {
  const { player, targets, weapon, wind } = game;
  weapon.data.swayMils = 0;
  wind.update = () => { wind.x = wind.z = wind.speed = 0; };
  weapon.zero = Math.min(800, distance);
  const t = targets.list.find((t) => t.distance === distance);
  const eye = { x: player.pos.x, y: player.pos.y + player.eye, z: player.pos.z };
  const dx = t.center.x - eye.x, dy = t.center.y + up - eye.y, dz = t.center.z + right - eye.z;
  player.turn = Math.atan2(-dx, -dz);
  player.tilt = Math.atan2(dy, Math.hypot(dx, dz));
}, [distance, up, right]);

await startWithPad();

if (part === 'scope') {
  await page.waitForTimeout(400); await shot('s2-hip');
  check('first hint teaches the scope', (await text('hint')).includes('LT'));
  await press(LT, 1); await page.waitForTimeout(700);
  let g = await gun();
  check('left trigger scopes in at 4x', g.scoped && g.zoom === 4, g);
  check('reticle is shown and the rifle is hidden', await page.isVisible('#scope') && !(await page.evaluate(() => game.rifle.holder.visible)));
  check('zoom is true to its number', Math.abs(Math.tan(70 * Math.PI / 360) / Math.tan(g.fov * Math.PI / 360) - 4) < 0.001, g);
  await tap(15); await tap(15); await tap(12); await tap(12); g = await gun();
  check('D-pad changes zoom and zero', g.zoom === 12 && g.zero === 200, g);
  for (let i = 0; i < 3; i++) await tap(15);
  check('zoom stops at its limit', (await gun()).zoom === 18);
  await aim(300); await page.waitForTimeout(500); await shot('s2-scope18');
  check('distance is measured', Math.abs(parseInt(await text('info-range')) - 303) <= 2, await text('info-range'));
  await tap(14); await tap(14); await frames(3); await shot('s2-scope8');

  // Aim wander, measured without a frame-rate effect by running the weapon directly.
  const wander = await page.evaluate(() => {
    const w = game.weapon, still = { speed: { x: 0, z: 0 }, crouching: false };
    w.data.swayMils = 1.7;
    const none = { scope: true, zoomBy: 0, dialBy: 0 };
    const size = (actions, player, secs) => { let most = 0; for (let i = 0; i < secs * 120; i++) { w.update(1 / 120, { ...none, ...actions }, player); if (i > 60) most = Math.max(most, Math.hypot(w.offset.up, w.offset.side)); } return most * 1000; };
    const out = { stand: size({}, still, 8), crouch: size({}, { ...still, crouching: true }, 8), walk: size({}, { ...still, speed: { x: 2, z: 0 } }, 8) };
    w.breath = 1; out.held = size({ holdBreath: true }, still, 3);
    size({ holdBreath: true }, still, 3); out.breath = w.breath; out.winded = w.winded; out.holding = w.holding;
    size({}, still, 5); out.recovered = w.breath === 1 && !w.winded;
    return out;
  });
  check('holding breath steadies the aim', wander.held < wander.stand * 0.35, wander);
  check('crouching steadies and walking unsettles', wander.crouch < wander.stand * 0.7 && wander.walk > wander.stand * 1.5, wander);
  check('breath runs out, then comes back', !wander.holding && wander.recovered, wander);

  await page.evaluate(() => { game.weapon.breath = 1; });
  await press(L3, 1); await frames(4); g = await gun();
  check('left stick click holds breath while scoped', g.holding && !(await page.evaluate(() => game.input.sprintOn)), g);
  check('heartbeat can be felt', await page.evaluate(() => shakes.length > 0));
  await press(L3, 0);
  const turned = () => page.evaluate(() => { const x = game.input; x.pad.axes = [0, 0, 1, 0]; return x.readActions(game.weapon).turnRate; });
  check('aiming slows down with zoom', Math.abs(await turned() - 3 / 8) < 0.01);
  await press(LT, 0); await page.waitForTimeout(600);
  check('letting go lowers the scope', !(await gun()).scoped && !(await page.isVisible('#scope')));
}

if (part === 'shooting') {
  await press(LT, 1); await page.waitForTimeout(600);
  // Every distance, with the zero set to match (650 m is shot with a held-over crosshair).
  for (const d of [50, 100, 150, 200, 300, 400, 500, 800]) {
    await aim(d); await frames(2);
    await page.evaluate(() => { game.weapon.ammo = 5; game.weapon.job = null; });
    if (d < 100) await page.evaluate(() => { game.weapon.zero = 100; });
    await tap(RT);
    await page.waitForFunction(() => game.bullets.live.length === 0, null, { timeout: 15000 });
    await frames(2);
    const toast = await text('toast');
    check(`hits the ${d} m target`, toast.startsWith(`Hit at ${d} m`), toast);
    if (d === 200) await shot('s2-hit');
    await page.waitForTimeout(300);
  }
  check('firing and hitting both shake', await page.evaluate(() => shakes.some((s) => s.strongMagnitude === 1) && shakes.some((s) => s.duration === 70)));
  check('hit leaves a mark', await page.evaluate(() => game.targets.list[3].marks.length === 1));

  await aim(300, 1.5, 0.8); await frames(2); await page.evaluate(() => { game.weapon.job = null; });
  await tap(RT); await page.waitForFunction(() => game.bullets.live.length === 0, null, { timeout: 15000 }); await frames(2);
  const miss = await text('toast');
  check('a miss is explained', /Missed the 300 m target: 1\.5 m high, (0\.8 m|\d\d cm) right/.test(miss), miss);

  const fall = await page.evaluate(() => { const t = game.targets.list.find((t) => t.distance === 150); t.down = 0; t.takeHit(t.center.clone());
    const shot = () => t.crossing({ ...t.center, x: t.center.x - 5 }, { ...t.center, x: t.center.x + 5 });
    const now = shot(); for (let i = 0; i < 480; i++) t.update(1 / 120); return { now, later: shot() }; });
  check('fallen target cannot be hit, then stands up', fall.now === null && fall.later !== null, fall);

  // A bullet covers about 6 m per step, far more than the thickness of a plate.
  const skipped = await page.evaluate(() => { let missed = 0; const t = game.targets.list[3];
    for (let i = 0; i < 200; i++) { const x = t.center.x - 6 + i * 0.03; const a = { ...t.center, x }, b = { ...t.center, x: x + 5.8 };
      const c = { ...t.center, x: x - 5.8 }; if (t.crossing(a, b) === null && t.crossing(c, a) === null && t.crossing(b, { ...b, x: b.x + 5.8 }) === null) missed++; } return missed; });
  check('fast bullets never slip through a plate', skipped === 0, skipped);

  await page.evaluate(() => { game.weapon.ammo = 5; game.weapon.job = null; });
  await tap(RT); await tap(RT);
  check('bolt must be worked between shots', (await gun()).ammo === 4, await gun());
  await page.evaluate(() => { game.weapon.ammo = 0; game.weapon.job = null; });
  await tap(RT);
  check('empty rifle reloads itself', (await gun()).job === 'reload' && (await text('ammo')) === 'Reloading');
  await page.waitForFunction(() => game.weapon.ammo === 5 && !game.weapon.job, null, { timeout: 30000 });
  await page.evaluate(() => { game.weapon.ammo = 2; });
  await tap(2);
  check('X reloads', (await gun()).job === 'reload');
}

if (part === 'extras') {
  await tap(9);
  for (let i = 0; i < 2; i++) await tap(13);
  await tap(0);
  check('settings opened', (await state()).screen === 'settings');
  const rows = await page.$$eval('#settings-rows [data-nav]', (els) => els.map((e) => e.id));
  for (let i = 0; i < rows.indexOf('set-rumble'); i++) await tap(13);
  check('controller reaches the rumble setting', (await state()).focus === 'set-rumble', await state());
  await tap(13); await page.evaluate(() => { shakes.length = 0; }); await tap(0);
  check('test button shakes the controller', await page.evaluate(() => shakes.length === 1 && shakes[0].strongMagnitude === 1), await text('rumble-result'));
  await tap(12); await tap(14); await tap(13); await tap(0);
  check('strength setting scales the shake', await page.evaluate(() => Math.abs(shakes[1].strongMagnitude - 0.9) < 0.001));
  await page.evaluate(() => { game.settings.set('rumble', 0); }); await tap(0);
  check('off means off', await page.evaluate(() => shakes.length === 2) && (await text('rumble-result')).includes('Off'));
  await shot('s2-settings');
  await tap(1); await shot('s2-pause'); await tap(1);
  check('back in the game', (await state()).playing);

  // Sound: record when each piece is told to start.
  await page.mouse.click(640, 360); await page.waitForTimeout(500);
  const delays = await page.evaluate(() => { const s = game.sound; if (!s.ready) return null; const at = [];
    const tone = s.tone; s.tone = function (t, ...rest) { at.push(t - s.ctx.currentTime); return tone.call(s, t, ...rest); };
    s.ring(343, 0.4, 0); const far = at[0]; at.length = 0; s.ring(34.3, 0.4, 0); const near = at[0]; s.tone = tone; s.shot(); s.bolt(); s.reload(); s.dirt(100, 0); s.heartbeat(); s.dial(); return { far, near }; });
  check('steel sound is delayed by distance', delays && Math.abs(delays.far - 1) < 0.02 && Math.abs(delays.near - 0.1) < 0.02, delays);

  // Mouse and keyboard backup
  check('mouse is captured', await page.evaluate(() => game.input.mouseLocked));
  const shots = (await gun()).ammo;
  await page.mouse.down({ button: 'right' }); await page.waitForTimeout(700);
  check('right mouse scopes in', (await gun()).scoped);
  await page.mouse.wheel(0, -100); await frames(3);
  await page.keyboard.press('ArrowUp'); await frames(3);
  check('wheel zooms and arrow changes the zero', (await gun()).zoom === 8 && (await gun()).zero === 150, await gun());
  await page.mouse.down(); await page.mouse.up(); await frames(3);
  check('left mouse fires', (await gun()).ammo === shots - 1, await gun());
  await page.keyboard.down('Shift'); await frames(3);
  check('Shift holds breath', (await gun()).holding);
  await page.keyboard.up('Shift'); await page.mouse.up({ button: 'right' }); await page.waitForTimeout(500);
  check('releasing lowers the scope', !(await gun()).scoped);

  // Six quick shots must not pile up or throw errors, even aimed at the sky.
  await page.evaluate(() => { game.player.tilt = 1.2; for (let i = 0; i < 9; i++) { game.weapon.ammo = 5; game.weapon.job = null; game.weapon.fire(); } });
  await frames(4);
  check('bullets are limited', await page.evaluate(() => game.bullets.live.length <= 6));
}

await finish();
