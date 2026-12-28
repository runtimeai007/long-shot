// Shared by the automatic checks: a small web server, a hidden browser and a pretend controller.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
export const part = process.argv[2];
const shots = process.argv[3];
const types = { '.jpg': 'image/jpeg', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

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

export const browser = await chromium.launch();
export const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.gameUrl = url;
let problems = [], ignored = null;
export const ignoreProblems = (pattern) => { ignored = pattern; };
page.on('pageerror', (e) => problems.push('error: ' + e.message));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) problems.push(m.type() + ': ' + m.text()); });
page.on('requestfailed', (r) => problems.push('failed: ' + r.url()));
page.on('request', (r) => { if (!r.url().startsWith(url) && !/^(data:|blob:http:\/\/localhost)/.test(r.url())) problems.push('outside request: ' + r.url()); });

await page.addInitScript(() => {
  window.fake = null;
  window.shakes = [];
  navigator.getGamepads = () => [window.fake, null, null, null];
  window.plug = () => { window.fake = { id: 'Pretend Xbox', index: 0, connected: true, mapping: 'standard', vibrationActuator: { playEffect: (kind, o) => { shakes.push(o); return Promise.resolve('complete'); } }, axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; };
  window.press = (i, v) => { window.fake.buttons[i] = { pressed: v > 0, value: v }; };
});

let failed = 0;
export const check = (name, ok, extra = '') => { if (!ok) failed++; console.log((ok ? 'pass  ' : 'FAIL  ') + name + (ok ? '' : '  ' + JSON.stringify(extra))); };
export const frames = (n = 3) => page.evaluate((n) => new Promise((ok) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : ok()); f(); }), n);
export const tap = async (i) => { await page.evaluate((i) => press(i, 1), i); await frames(); await page.evaluate((i) => press(i, 0), i); await frames(); };
export const axes = (a) => page.evaluate((a) => { fake.axes = a; }, a);
export const state = () => page.evaluate(() => ({ screen: game.ui.screen, playing: game.input.playing, pos: { ...game.player.pos },
  turn: game.player.turn, tilt: game.player.tilt, crouch: game.player.crouching, ground: game.player.onGround,
  focus: document.activeElement?.id, notice: document.getElementById('notice').textContent }));
export const shot = async (name) => { if (shots) await page.screenshot({ path: join(shots, name + '.png') }); };

export const openGame = async () => {
  await page.goto(url);
  await page.waitForFunction(() => window.gameReady && game.rifle.loaded && game.drones.loaded);
  await frames(3);
};
// From the start screen of a new player: the menu, then Missions, then the practice range.
export const enterRange = async () => { for (const button of [0, 13, 0]) await tap(button); await goDown('btn-range'); await tap(0); };
// Presses down until that button has the focus
export const goDown = async (id) => { for (let i = 0; i < 12 && await page.evaluate(() => document.activeElement?.id) !== id; i++) await tap(13); };
export const startWithPad = async () => {
  await openGame();
  await page.evaluate(() => plug()); await frames();
  await enterRange();
};

export const finish = async () => {
  if (ignored) problems = problems.filter((p) => !ignored.test(p));
  check('no console errors, warnings or outside requests', problems.length === 0, problems);
  await browser.close();
  server.close();
  console.log(`${part}: ` + (failed ? `${failed} failed` : 'all checks passed'));
  process.exit(failed ? 1 : 0);
};
