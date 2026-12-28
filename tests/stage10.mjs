// Automatic checks for The Leap: node tests/stage10.mjs PART [folder for screenshots]
// PART is low, medium or high: every test picture is drawn on that graphics level.
import { part, page, check, shot, finish } from './harness.mjs';

await page.goto(page.gameUrl + `leap.html?still=1&graphics=${part}`);
await page.waitForFunction(() => window.leapReady, null, { timeout: 60000 });
const names = await page.evaluate(() => leap.names);
check('six pictures: the edge, three falls, under water, coming up', names.join() === 'edge,fall,fall2,fall3,deep,surface', names);
for (const name of names) {
  const r = await page.evaluate(async (name) => {
    const { stage, graphics } = leap, info = graphics.renderer.info;
    await leap.show(leap.names.indexOf(name));
    info.autoReset = false;
    leap.draw(0, 0);                                                       // the first time also draws the shadows
    info.reset(); leap.draw(0, 0);
    const out = { triangles: info.render.triangles, calls: info.render.calls };
    // How bright the picture is, and how much of it is burnt white
    const small = document.createElement('canvas'); small.width = 160; small.height = 90;
    const ctx = small.getContext('2d'); ctx.drawImage(graphics.renderer.domElement, 0, 0, 160, 90);
    const d = ctx.getImageData(0, 0, 160, 90).data; let sum = 0, white = 0;
    for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; sum += v; if (v > 245) white++; }
    out.light = sum / (d.length / 4); out.white = white / (d.length / 4);
    // Where Wren is, and how tall she would be on a 1080p screen
    const wren = name === 'deep' ? stage.deep.wren : stage.wren, { camera } = stage; camera.updateMatrixWorld();
    const at = wren.bones.Head.getWorldPosition(wren.whole.position.clone()).project(camera), far = camera.position.distanceTo(wren.whole.position);
    out.at = [at.x, at.y, at.z]; out.tall = 1.8 / far / Math.tan(camera.fov * Math.PI / 360) * 540;
    // The picture must also survive moving on
    for (let i = 1; i <= 20; i++) { stage.update(0.05); stage.place(i * 0.05); }
    leap.draw(0.016, 1);
    out.wild = wren.strips.some((s) => s.now.some((v) => !Number.isFinite(v)));
    return out;
  }, name);
  check(`${name}: under 300,000 triangles and 150 draw calls`, r.triangles < 300000 && r.triangles > 10000 && r.calls < 150, r);
  check(`${name}: neither black nor burnt out`, r.light > 8 && r.light < 150 && r.white < 0.06, r);
  check(`${name}: Wren is in the picture`, Math.abs(r.at[0]) < 0.8 && Math.abs(r.at[1]) < 0.85 && r.at[2] < 1, r);
  if (name === 'fall2') check('fall2: the picked one, and she is easy to see', r.tall > 120 && r.tall < 300, r);
  else if (name.startsWith('fall')) check(`${name}: she is tiny, but can be found`, r.tall > 7 && r.tall < 40, r);
  check(`${name}: her scarf keeps its shape`, !r.wild);
  await shot(`leap-${name}-${part}`);
}
await finish();
