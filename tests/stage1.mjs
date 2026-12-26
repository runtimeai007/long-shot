// Automatic checks for stage 1, run by Claude Code with a pretend controller.
// Players do not need this file. To run it: node tests/stage1.mjs PART [folder for screenshots]
// PART is play, menus or devices. The parts are independent, so they can run at the same time.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const part = process.argv[2];
if (!['play', 'menus', 'devices'].includes(part)) { console.error('Choose a part: play, menus or devices'); process.exit(2); }
const shots = process.argv[3];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

// Served from a subfolder, like GitHub Pages does.
const server = createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!path.startsWith('/long-shot/')) throw new Error('outside');
    const file = path.slice('/long-shot/'.length) || 'index.html';
    const data = await readFile(join(root, file));
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }).end(data);
  } catch { res.writeHead(404).end(); }
}).listen(0);
await new Promise((ok) => server.once('listening', ok));
const url = `http://localhost:${server.address().port}/long-shot/`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const problems = [];
page.on('pageerror', (e) => problems.push('error: ' + e.message));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) problems.push(m.type() + ': ' + m.text()); });
page.on('requestfailed', (r) => problems.push('failed: ' + r.url()));
page.on('request', (r) => { if (!r.url().startsWith(url) && !r.url().startsWith('data:')) problems.push('outside request: ' + r.url()); });

await page.addInitScript(() => {
  window.fake = null;
  navigator.getGamepads = () => [window.fake, null, null, null];
  window.plug = () => { window.fake = { id: 'Pretend Xbox', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; };
  window.press = (i, v) => { window.fake.buttons[i] = { pressed: v > 0, value: v }; };
});

let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log((ok ? 'pass  ' : 'FAIL  ') + name + (ok ? '' : '  ' + JSON.stringify(extra))); };
const frames = (n = 3) => page.evaluate((n) => new Promise((ok) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : ok()); f(); }), n);
const tap = async (i) => { await page.evaluate((i) => press(i, 1), i); await frames(); await page.evaluate((i) => press(i, 0), i); await frames(); };
const axes = (a) => page.evaluate((a) => { fake.axes = a; }, a);
const state = () => page.evaluate(() => ({ screen: game.ui.screen, playing: game.input.playing, pos: { ...game.player.pos },
  turn: game.player.turn, tilt: game.player.tilt, crouch: game.player.crouching, ground: game.player.onGround,
  focus: document.activeElement?.id, notice: document.getElementById('notice').textContent }));
const shot = async (name) => { if (shots) await page.screenshot({ path: join(shots, name + '.png') }); };

await page.goto(url);
await page.waitForFunction(() => window.gameReady);
await frames(5);

if (part === 'play') {
  check('says when no controller is found', (await page.textContent('#screen-start .pad-status')).startsWith('No controller found'));
  await shot('1-start');

  await page.evaluate(() => { plug(); press(0, 1); });
  await frames();
  check('waking press does not start the game', (await state()).screen === 'start');
  check('says the controller is connected', (await page.textContent('#screen-start .pad-status')).includes('Press A'));
  await page.evaluate(() => press(0, 0)); await frames();
  await tap(0);
  let s = await state();
  check('A starts the game', s.playing && s.screen === null, s);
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

  let z = (await state()).pos.z;
  await axes([0, -1, 0, 0]); await page.waitForTimeout(500); await axes([0, 0, 0, 0]); await frames();
  check('left stick up walks forward', (await state()).pos.z < z - 0.8);
  await page.evaluate(() => press(0, 1)); await frames(4);
  check('A jumps', (await state()).pos.y > 0.05);
  await page.evaluate(() => press(0, 0)); await page.waitForTimeout(1200);
  check('lands again', (await state()).pos.y === 0);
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
    put(0, 0, 55); go({ moveY: 1, sprint: false }, 6); out.edge = p.pos.z;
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
  check('world edge holds', physics.edge === 60, physics);
  check('sprint is faster', physics.sprint > 1.4, physics);
  await page.waitForTimeout(300);
  await shot('2-play');
}

if (part === 'menus') {
  await page.evaluate(() => plug()); await frames();
  await tap(0);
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
  check('controller test opens', (await state()).screen === 'test');
  for (let i = 0; i < 16; i++) await tap(i);
  await axes([-0.7, 0.6, 0.4, -0.2]); await page.evaluate(() => { press(7, 0.6); press(3, 1); }); await frames();
  await shot('6-test');
  await page.evaluate(() => { press(7, 0); press(3, 0); });
  for (const a of [[1, 0, 0, 0], [-1, 0, 0, 0], [0, 1, 0, 0], [0, -1, 0, 0], [0, 0, 1, 0], [0, 0, -1, 0], [0, 0, 0, 1], [0, 0, 0, -1]]) { await axes(a); await frames(); }
  await axes([0, 0, 0, 0]); await frames();
  check('all buttons and directions get checked', (await page.textContent('#test-progress')) === 'Everything works', await page.textContent('#test-progress'));
  await page.evaluate(() => press(1, 1)); await page.waitForTimeout(1400); await page.evaluate(() => press(1, 0)); await frames();
  check('holding B leaves the test', (await state()).screen === 'pause', await state());
}

if (part === 'devices') {
  await page.evaluate(() => plug()); await frames();
  await tap(0);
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
  const z = (await state()).pos.z;
  await page.keyboard.down('KeyW'); await page.waitForTimeout(400); await page.keyboard.up('KeyW');
  check('keyboard walks', (await state()).pos.z < z - 0.5);

  await page.evaluate(() => { localStorage.setItem('longshot.settings', '{"graphics":"banana","deadZone":99,"mouseSpeed":"x","stickSpeed":2}'); });
  await page.reload(); await page.waitForFunction(() => window.gameReady);
  const v = await page.evaluate(() => game.settings.values);
  check('damaged save is repaired, good values kept', v.graphics === 'medium' && v.deadZone === 0.4 && v.mouseSpeed === 1 && v.stickSpeed === 2, v);
  await page.click('#screen-start'); await frames(5);
  check('click starts', (await state()).playing);
  check('click captures the mouse', await page.evaluate(() => game.input.mouseLocked));
}

check('no console errors, warnings or outside requests', problems.length === 0, problems);
await browser.close();
server.close();
console.log(`${part}: ` + (failed ? `${failed} failed` : 'all checks passed'));
process.exit(failed ? 1 : 0);
