// Automatic checks for stage 1, run by Claude Code with a pretend controller.
// Players do not need this file. To run it: node tests/stage1.mjs PART [folder for screenshots]
// PART is play, menus or devices. The parts are independent, so they can run at the same time.
import { part, page, check, frames, tap, axes, state, shot, openGame, enterRange, goDown, finish } from './harness.mjs';

await openGame();

if (part === 'play') {
  check('says when no controller is found', (await page.textContent('#screen-start .pad-status')).startsWith('No controller found'));
  await shot('1-start');

  await page.evaluate(() => { plug(); press(0, 1); });
  await frames();
  check('waking press does not start the game', (await state()).screen === 'start');
  check('says the controller is connected', (await page.textContent('#screen-start .pad-status')).includes('Press A'));
  await page.evaluate(() => press(0, 0)); await frames();
  await tap(0);
  check('A opens the menu', (await state()).screen === 'menu');
  for (const button of [13, 0]) await tap(button);
  await goDown('btn-range'); await tap(0);
  let s = await state();
  check('A starts the practice range', s.playing && s.screen === null, s);
  check('starting does not also jump', s.ground);

  const before = s;
  await axes([0, 0, 0.08, 0.08]); await frames(8);
  s = await state();
  check('dead zone ignores stick drift', s.turn === before.turn && s.tilt === before.tilt);
  await axes([0, 0, 1, 0]); await page.waitForTimeout(300);
  check('right stick turns right', (await state()).turn < before.turn - 0.2);
  await axes([0, 0, 0, -1]); await page.waitForTimeout(300);
  check('right stick up looks up', (await state()).tilt > 0.1);
  await axes([0, 0, 0, 1]); await page.waitForTimeout(3500);
  check('looking down stops at straight down', (await state()).tilt > -1.571);
  await axes([0, 0, 0, 0]);
  await page.evaluate(() => { game.player.turn = 0; game.player.tilt = 0; game.settings.set('invertY', true); });
  await axes([0, 0, 0, -1]); await page.waitForTimeout(250);
  check('inverted aim flips it', (await state()).tilt < -0.05);
  await axes([0, 0, 0, 0]);
  await page.evaluate(() => { game.player.tilt = 0; game.settings.set('invertY', false); });

  const ground = s.pos.y;
  let z = (await state()).pos.z;
  await axes([0, -1, 0, 0]); await page.waitForTimeout(500); await axes([0, 0, 0, 0]); await frames();
  check('left stick up walks forward', (await state()).pos.z < z - 0.8);
  await page.evaluate(() => press(0, 1)); await frames(4);
  check('A jumps', (await state()).pos.y > ground + 0.05);
  await page.evaluate(() => press(0, 0)); await page.waitForTimeout(1200);
  check('lands again', (await state()).pos.y === ground);
  await tap(1); check('B crouches', (await state()).crouch);
  await tap(1); check('B stands up', !(await state()).crouch);

  // Physics checks run directly, so they do not depend on the speed of this computer.
  const physics = await page.evaluate(() => {
    const p = game.player, dt = 1 / 120, out = {};
    const go = (a, secs) => { for (let i = 0; i < secs * 120; i++) p.step({ moveX: 0, moveY: 0, ...a }, dt); };
    const put = (x, y, z) => { Object.assign(p.pos, { x, y, z }); p.speed = { x: 0, y: 0, z: 0 }; p.turn = 0; p.crouching = false; };
    put(8.4, 0, 6); go({ moveY: -1 }, 4); out.wall = p.pos.z;
    put(0, 0, -5); go({ moveY: -1 }, 2); out.step = p.pos.y;
    put(-6, 0, 4); go({ moveY: -1 }, 3); out.bar = p.pos.z;
    put(-6, 0, 4); p.crouching = true; go({ moveY: -1 }, 1.5); out.under = p.pos.z; p.setCrouch(false); out.staysLow = p.crouching;
    go({ moveY: -1 }, 2); out.through = p.pos.z;
    put(0, 0, 80); go({ moveY: 1, sprint: false }, 3); out.edge = p.pos.z;
    put(30, 0, 40); go({ moveY: -1 }, 1); const w = 40 - p.pos.z;
    put(30, 0, 40); go({ moveY: -1, sprint: true }, 1); out.sprint = (40 - p.pos.z) / w;
    put(0, 0, 9); go({}, 0.2);
    return out;
  });
  check('crates block Wren', physics.wall > 2, physics);
  check('low pad can be stepped onto', Math.abs(physics.step - 0.3) < 0.001, physics);
  check('bar blocks standing', physics.bar > 1.5, physics);
  check('bar can be crouched under', physics.under < 1.6 && physics.through < 0, physics);
  check('cannot stand up under the bar', physics.staysLow, physics);
  check('world edge holds', physics.edge === 85, physics);
  check('sprint is faster', physics.sprint > 1.4, physics);
  await page.waitForTimeout(300);
  await shot('2-play');
}

if (part === 'menus') {
  await page.evaluate(() => plug()); await frames();
  await enterRange();
  await tap(9); let s = await state();
  check('Menu pauses', s.screen === 'pause' && s.focus === 'btn-resume', s);
  await shot('3-pause');
  await tap(13); await tap(13); await tap(0); s = await state();
  check('controller opens settings', s.screen === 'settings', s);
  const size = () => page.evaluate(() => game.graphics.renderer.domElement.width);
  const medium = await size();
  await tap(15); await frames(5);
  check('high draws at 100%', (await size()) === 1280 && medium === 1088, [medium, await size()]);
  await shot('4-settings-high');
  await tap(14); await tap(14); await frames(5);
  check('low draws at 70%', (await size()) === 896);
  await shot('5-settings-low');
  await tap(13); await tap(0);
  check('FPS counter can be hidden', await page.isHidden('#fps'));
  await tap(0);
  await tap(13); await tap(15);
  check('stick speed changes', (await page.evaluate(() => game.settings.get('stickSpeed'))) === 1.1);
  await tap(1); s = await state();
  check('B goes back', s.screen === 'pause' && s.focus === 'btn-settings', s);

  await tap(12); await tap(0);
  check('controls page opens', (await state()).screen === 'controls'); await tap(0);
  check('controller test opens', (await state()).screen === 'test');
  for (let i = 0; i < 16; i++) await tap(i);
  await axes([-0.7, 0.6, 0.4, -0.2]); await page.evaluate(() => { press(7, 0.6); press(3, 1); }); await frames();
  await shot('6-test');
  await page.evaluate(() => { press(7, 0); press(3, 0); });
  for (const a of [[1, 0, 0, 0], [-1, 0, 0, 0], [0, 1, 0, 0], [0, -1, 0, 0], [0, 0, 1, 0], [0, 0, -1, 0], [0, 0, 0, 1], [0, 0, 0, -1]]) { await axes(a); await frames(); }
  await axes([0, 0, 0, 0]); await frames();
  check('all buttons and directions get checked', (await page.textContent('#test-progress')) === 'Everything works', await page.textContent('#test-progress'));
  await page.evaluate(() => press(1, 1)); await page.waitForFunction(() => game.ui.screen === 'controls', null, { timeout: 15000 }).catch(() => {}); await page.evaluate(() => press(1, 0)); await frames();
  check('holding B leaves the test', (await state()).screen === 'controls', await state());
  await tap(1); check('B leaves the controls page', (await state()).screen === 'pause');
}

if (part === 'devices') {
  await page.evaluate(() => plug()); await frames();
  await enterRange();
  await tap(9); await page.click('#btn-resume'); await frames();
  check('mouse can resume', (await state()).playing);
  await page.evaluate(() => { fake = null; }); await frames(); let s = await state();
  check('unplugging pauses with a message', s.screen === 'pause' && s.notice.includes('disconnected'), s);
  await shot('7-unplugged');
  await page.evaluate(() => plug()); await frames(); s = await state();
  check('plugging back in clears it', s.notice === '' && s.screen === 'pause', s);

  await page.evaluate(() => { fake = null; }); await frames();
  await page.keyboard.press('Escape'); await frames();
  check('Esc resumes', (await state()).playing);
  const x = (await state()).pos.x;
  await page.keyboard.down('KeyW'); await page.waitForTimeout(400); await page.keyboard.up('KeyW');
  check('keyboard walks', (await state()).pos.x > x + 0.5);   // Wren starts facing down the range

  await page.evaluate(() => { localStorage.setItem('longshot.settings', '{"graphics":"banana","deadZone":99,"mouseSpeed":"x","stickSpeed":2}'); });
  await page.reload(); await page.waitForFunction(() => window.gameReady);
  const v = await page.evaluate(() => game.settings.values);
  check('damaged save is repaired, good values kept', v.graphics === 'medium' && v.deadZone === 0.4 && v.mouseSpeed === 1 && v.stickSpeed === 2, v);
  await page.click('#screen-start'); await page.click('#btn-missions'); await page.click('#btn-range'); await frames(5);
  check('click starts', (await state()).playing);
  check('click captures the mouse', await page.evaluate(() => game.input.mouseLocked));
}

await finish();
