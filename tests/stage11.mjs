// Automatic checks for Wren's moves in The Leap: node tests/stage11.mjs PART [folder for screenshots]
// PART: moves (each one alone) or routine (all of them in a row, with her scarf)
import { part, page, check, shot, finish } from './harness.mjs';

await page.goto(page.gameUrl + 'wren.html?still=1&graphics=medium');
await page.waitForFunction(() => window.showroomReady, null, { timeout: 60000 });
await page.evaluate(async () => {
  const THREE = await import('three'), { acting, wren } = showroom, V = () => new THREE.Vector3(), b = wren.bones;
  const at = (n) => b[n].getWorldPosition(V()), turn = (n) => b[n].getWorldQuaternion(new THREE.Quaternion());
  wren.pose({}); wren.whole.position.set(0, 0.95, 0); wren.whole.quaternion.identity(); wren.whole.updateMatrixWorld(true);
  const rest = Object.fromEntries(['foot_l', 'foot_r', 'ball_l', 'ball_r'].map((n) => [n, at(n).y])), home = Object.fromEntries(Object.keys(b).map((n) => [n, turn(n).invert()]));
  const inside = (n, v) => v.applyQuaternion(home[n]).applyQuaternion(new THREE.Quaternion());
  const joints = ['pelvis', 'spine_03', 'Head', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r'];
  window.look = () => {
    const out = { low: 9, knee: 0, elbow: 0, head: 9, body: 9, broken: false };
    for (const s of ['l', 'r']) {
      const hip = at('thigh_' + s), knee = at('calf_' + s), foot = at('foot_' + s), shoulder = at('upperarm_' + s), elbow = at('lowerarm_' + s), hand = at('hand_' + s);
      // Which way is forward for this thigh and this upper arm right now
      const front = (n) => new THREE.Vector3(0, 0, 1).applyQuaternion(home[n]).applyQuaternion(turn(n));
      out.knee = Math.max(out.knee, foot.clone().sub(knee).normalize().dot(front('thigh_' + s)));
      out.elbow = Math.max(out.elbow, -hand.clone().sub(elbow).normalize().dot(front('upperarm_' + s)));
      out.low = Math.min(out.low, foot.y - rest['foot_' + s], at('ball_' + s).y - rest['ball_' + s]);
      const head = at('Head').add(new THREE.Vector3(0, 0.09, 0).applyQuaternion(turn('Head').multiply(home.Head)));
      const palm = hand.clone().add(hand.clone().sub(elbow).normalize().multiplyScalar(0.08));
      out.head = Math.min(out.head, palm.distanceTo(head), hand.distanceTo(head));
      for (const n of ['pelvis', 'spine_01', 'spine_02', 'spine_03']) out.body = Math.min(out.body, palm.distanceTo(at(n)));
      if (![hip, foot, hand, shoulder].every((p) => Number.isFinite(p.x + p.y + p.z))) out.broken = true;
    }
    out.turns = joints.map(turn); out.feet = [at('foot_l'), at('foot_r')];
    return out;
  };
  window.jump = (a, c) => Math.max(...a.turns.map((q, i) => q.angleTo(c.turns[i]) * 180 / Math.PI));
});

if (part === 'moves') {
  const moves = await page.evaluate(() => {
    const out = {};
    for (const [name, move] of Object.entries(showroom.MOVES)) {
      const r = out[name] = { low: 9, high: -9, knee: 0, elbow: 0, head: 9, body: 9, jump: 0, slide: 0, ground: !!move.ground, loop: !!move.loop }; let before = null, first = null;
      for (let t = 0; t <= move.time * (move.loop ? 2 : 1) + 1e-6; t += 1 / 60) {
        showroom.pose(name, t); const now = look();
        r.low = Math.min(r.low, now.low); r.high = Math.max(r.high, now.low); for (const k of ['knee', 'elbow']) r[k] = Math.max(r[k], now[k]); for (const k of ['head', 'body']) r[k] = Math.min(r[k], now[k]); r.broken ||= now.broken;
        if (before) { const j = jump(before, now); if (j > r.jump) { r.jump = j; r.when = +t.toFixed(2); } }
        first ||= now; if (name === 'edge') r.slide = Math.max(r.slide, now.feet[0].distanceTo(first.feet[0]), now.feet[1].distanceTo(first.feet[1]));
        before = now;
      }
      for (const k in r) if (typeof r[k] === 'number') r[k] = +r[k].toFixed(3);
    }
    return out;
  });
  check('all thirteen moves are there', Object.keys(moves).join() === 'run,stop,edge,leap,flip,drop,fall,turn,dive,sink,swim,surface,tread', Object.keys(moves));
  for (const [name, r] of Object.entries(moves)) {
    check(`${name}: nothing breaks, and no joint jerks`, !r.broken && r.jump < (name === 'run' ? 32 : 24), r)      // a sprinting leg is that fast;
    check(`${name}: knees and elbows only bend the right way`, r.knee < 0.2 && r.elbow < 0.35, r);
    check(`${name}: her hands stay out of her helmet and body`, r.head > 0.17 && r.body > 0.14, r);
    if (r.ground) check(`${name}: her feet never sink into the ground`, r.low > -0.02, r);
  }
  check('she stands on the ground while she stops and looks', moves.stop.high < 0.045 && moves.edge.high < 0.01, [moves.stop, moves.edge]);
  check('her feet do not slide at the edge', moves.edge.slide < 0.005, moves.edge);
}

if (part === 'routine') {
  const r = await page.evaluate(() => {
    const { acting, wren } = showroom, out = { deep: 0, jump: 0, stretch: 0, head: 9, broken: false, moves: [] }; let before = null, last = '';
    acting.routine(0); showroom.flow(1, 0);
    for (let t = 0; t < acting.long - 0.02; t += 1 / 60) {
      acting.routine(t); const now = look(), cut = acting.move !== last && showroom.MOVES[acting.move].cut;
      const wet = acting.move !== last && acting.move === 'surface';                  // the picture goes from under water to above it
      if (acting.move !== last) out.moves.push(acting.move);
      if (before && !cut && !wet) { const j = jump(before, now); if (j > out.jump) { out.jump = j; out.when = `${acting.move} ${acting.time.toFixed(2)}`; } }
      if (cut || wet) showroom.flow(0.5, t); else for (let k = 0; k < 2; k++) wren.blow(1 / 120, t + k / 120, acting.wind, acting.pull, acting.drag);
      // How deep a point of cloth sits inside a leg
      for (const s of wren.strips) for (const [a, size, b] of wren.body) if (b) for (let n = s.cols * 3; n < s.now.length; n += 3) {
        const l = [b.x - a.x, b.y - a.y, b.z - a.z], p = [s.now[n] - a.x, s.now[n + 1] - a.y, s.now[n + 2] - a.z], k = Math.min(1, Math.max(0, (p[0] * l[0] + p[1] * l[1] + p[2] * l[2]) / (l[0] ** 2 + l[1] ** 2 + l[2] ** 2)));
        const d = size - Math.hypot(p[0] - l[0] * k, p[1] - l[1] * k, p[2] - l[2] * k); if (d > out.deep) { out.deep = d; out.deepest = `${acting.move} ${acting.time.toFixed(2)}`; }
      }
      wren.strips.forEach((s, i) => {
        for (let n = 0; n < s.now.length; n += 3) if (!Number.isFinite(s.now[n])) out.broken = true;
        let long = 0; const c = Math.floor(s.cols / 2) * 3, w = s.cols * 3; for (let y = 1; y < s.rows; y++) long += Math.hypot(...[0, 1, 2].map((k) => s.now[y * w + c + k] - s.now[(y - 1) * w + c + k]));
        const much = long / (s.step * (s.rows - 1)); if (much > out.stretch) { out.stretch = much; out.stretched = `${i} in ${acting.move} ${acting.time.toFixed(2)}`; }
      });
      last = acting.move; before = now;
    }
    return out;
  });
  check('she goes through all moves in order', r.moves.join() === 'run,stop,edge,leap,flip,drop,fall,turn,dive,sink,swim,surface,tread', r.moves);
  check('one move flows into the next without a jerk', r.jump < 32, r);
  check('her scarf and coat tails stay whole', !r.broken && r.stretch < 1.35, r);
  check('her legs do not poke through her coat or scarf', r.deep < 0.04, r);
  for (const [name, t, side] of [['stop', 0.45, 60], ['leap', 1, 60], ['fall', 1, 40], ['dive', 2, 60], ['swim', 0.6, 40]]) {
    await page.evaluate(([name, t, side]) => { showroom.pose(name, t); showroom.flow(1.2, t); showroom.view(side, 8, 4.8); showroom.draw(); }, [name, t, side]);
    await shot(`wren-${name}`);
  }
}
await finish();
