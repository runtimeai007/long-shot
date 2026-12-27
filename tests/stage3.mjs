// Automatic checks for stage 3: node tests/stage3.mjs PART [folder for screenshots]
// PART is place or missing. The parts are independent, so they can run at the same time.
import { part, page, check, frames, state, shot, startWithPad, finish, ignoreProblems } from './harness.mjs';

if (part === 'place') {
  await startWithPad();
  await page.waitForTimeout(300); await shot('s3-play');

  const seen = await page.evaluate(() => {
    const { bullets, targets, player } = game, V = game.camera.position.constructor, out = [];
    for (const crouch of [0, 1]) for (const t of targets.list) for (const side of t.kind === 'slide' ? [-t.travel, 0, t.travel] : [0]) {
      const z = t.center.z; t.center.z = t.homeZ + side;
      const eye = new V(player.pos.x, player.pos.y + (crouch ? 1.03 : 1.68), player.pos.z);
      const hit = bullets.firstHit(eye, eye.clone().lerp(t.center, 1.01));
      t.center.z = z;
      // From a crouch the wall may be in the way, but the land must not be.
      if (hit?.target !== t && !(crouch && hit?.kind === 'solid')) out.push([t.distance, crouch, hit?.kind]);
    }
    return out;
  });
  check('nothing blocks any target', seen.length === 0, seen);

  const ground = await page.evaluate(() => {
    const { world, player, targets } = game, step = 1 / 120, still = { moveX: 0, moveY: 0 };
    const out = { bases: Math.max(...targets.list.map((t) => Math.abs(world.groundAt(t.center.x, t.center.z)))) };
    // Walk out over the hills and back: feet must stay on the ground the whole way.
    let worst = 0, high = 0, air = 0;
    for (const [x, z, turn] of [[80, 70, 0], [-80, 75, -Math.PI / 2], [-75, -70, Math.PI]]) {
      Object.assign(player.pos, { x, y: world.groundAt(x, z), z }); player.speed = { x: 0, y: 0, z: 0 }; player.turn = turn; player.onGround = true;
      for (let i = 0; i < 120 * 12; i++) {
        player.step({ ...still, moveY: -1, sprint: true }, step);
        const gap = player.pos.y - world.groundAt(player.pos.x, player.pos.z);
        if (gap < -0.001) worst = Math.min(worst, gap);
        if (!player.onGround) air++;
        high = Math.max(high, Math.abs(player.pos.y));
      }
    }
    // A line shot into a hillside must stop on the surface.
    const V = game.camera.position.constructor, a = new V(300, 120, 200), b = new V(700, -50, 700);
    const part = world.groundHit(a, b), p = a.clone().lerp(b, part ?? 0);
    return { ...out, worst, air, high, hill: part === null ? 99 : Math.abs(p.y - world.groundAt(p.x, p.z)) };
  });
  check('target bases stand on flat ground', ground.bases < 0.05, ground);
  check('feet never sink into the ground', ground.worst === 0, ground);
  check('bullets stop on the surface of hills', ground.hill < 0.2, ground);

  // Fewer tiles are drawn through the scope, and the picture is limited to its circle.
  const cost = await page.evaluate(() => {
    const { graphics: g, player, weapon } = game, info = g.renderer.info, count = () => { info.autoReset = false; info.reset(); g.draw(); const n = info.render.triangles; info.autoReset = true; return n; };
    Object.assign(player.pos, { x: 45, y: 0.4, z: 12 }); player.old = { ...player.pos }; player.turn = -Math.PI / 2; player.tilt = 0;
    player.placeCamera(0, { up: 0, side: 0 });
    const all = g.scene.children.length, hip = count();
    weapon.raise = 1; weapon.zoomStep = 1; g.camera.fov = weapon.fov; g.camera.updateProjectionMatrix(); g.setScoped(true);
    const scope = count(), limited = g.composer.renderTarget1.scissorTest; weapon.raise = 0;
    return { all, hip, scope, limited };
  });
  check('less than 300,000 triangles are drawn', cost.hip < 300000, cost);
  check('the scope draws less than the full view', cost.scope < cost.hip && cost.limited, cost);

  for (const name of ['low', 'high', 'medium']) {
    await page.evaluate((n) => game.settings.set('graphics', n), name);
    await frames(3); await shot('s3-' + name);
  }
  check('all graphics settings draw', (await state()).playing);
}

if (part === 'missing') {
  // If models or textures cannot be downloaded, the game must still start.
  await page.route('**/assets/**', (route) => route.abort());
  ignoreProblems(/assets|ERR_FAILED/);
  await page.goto(page.gameUrl);
  await page.waitForFunction(() => window.gameReady, null, { timeout: 30000 });
  await page.click('#screen-start'); await page.click('#btn-missions'); await page.click('#btn-range'); await frames(5);
  check('starts without any model or texture files', (await state()).playing);
}

await finish();
